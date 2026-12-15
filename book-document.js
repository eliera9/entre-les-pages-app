const bookDocument = (() => {
  const MiB = 1024 * 1024;
  const maxBytes = 500 * MiB;
  const singleUploadBytes = 50 * MiB;
  const partBytes = 8 * MiB;
  const mimeTypes = {
    PDF: 'application/pdf',
    CBZ: 'application/zip',
    EPUB: 'application/epub+zip',
  };
  const fingerprints = new WeakMap();
  let zipModule;

  function size(file) {
    return file.size ?? file.byteLength;
  }

  async function bytes(file, start = 0, end = size(file)) {
    if (file instanceof Uint8Array) return file.slice(start, end);
    if (file.readBytes) return file.readBytes(start, end);
    return new Uint8Array(await file.slice(start, end).arrayBuffer());
  }

  async function fingerprint(file) {
    // Fichier choisi dans Google Drive : son empreinte est donnée par le Drive, sans relire tout le fichier.
    if (file.knownFingerprint) return file.knownFingerprint;
    if (fingerprints.has(file)) return fingerprints.get(file);
    const pending = (async () => {
      let digest;
      if (file.size <= 100 * MiB) {
        digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
      } else {
        // Files above the former import limit use a hash of the ordered part hashes.
        const label = new TextEncoder().encode('Entre les pages: SHA-256 by part\n');
        const parts = new Uint8Array(label.length + 32 * Math.ceil(file.size / partBytes));
        parts.set(label);
        for (let offset = 0, position = label.length; offset < file.size; offset += partBytes, position += 32) {
          const part = await bytes(file, offset, Math.min(offset + partBytes, file.size));
          const hash = await crypto.subtle.digest('SHA-256', part);
          parts.set(new Uint8Array(hash), position);
        }
        digest = await crypto.subtle.digest('SHA-256', parts);
      }
      return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    })();
    fingerprints.set(file, pending);
    try { return await pending; }
    catch (error) { fingerprints.delete(file); throw error; }
  }

  async function openPdf(pdf, file, options, track) {
    const length = size(file);
    if (length <= singleUploadBytes) {
      const task = pdf.getDocument({...options, data: await bytes(file)});
      track(task);
      return task.promise;
    }
    let task;
    let failure;
    let stopped = false;
    const queue = [];
    let busy = 0;
    class DocumentRanges extends pdf.PDFDataRangeTransport {
      requestDataRange(start, end) {
        queue.push({start,end});
        this.nextRange();
      }
      nextRange() {
        if (stopped || busy >= 4 || !queue.length) return;
        const {start,end} = queue.shift();
        busy++;
        void bytes(file, start, end).then(data => {
          if (stopped) return;
          if (data.byteLength !== end - start) throw Error('Une partie du fichier PDF est incomplète.');
          this.onDataRange(start, data);
        }).catch(error => {
          if (stopped) return;
          stopped = true;
          failure = error;
          void task.destroy().catch(() => {});
        }).finally(() => { busy--; this.nextRange(); });
      }
      abort() { stopped = true; queue.length = 0; }
    }
    task = pdf.getDocument({...options, range: new DocumentRanges(length), rangeChunkSize: 64 * 1024,
      disableAutoFetch: true, disableStream: true});
    track(task);
    try { return await task.promise; }
    catch (error) { throw failure ?? error; }
  }

  async function openZip(file) {
    zipModule ??= import('./vendor/zip-reader.min.js').catch(error => { zipModule = undefined; throw error; });
    await zipModule;
    const {Reader, ZipReader} = globalThis.zip;
    class DocumentReader extends Reader {
      constructor() {
        super();
        this.size = size(file);
      }
      readUint8Array(index, length) { return bytes(file, index, Math.min(this.size, index + length)); }
    }
    const archive = new ZipReader(new DocumentReader(), {useWebWorkers: false});
    const entries = new Map();
    for await (const entry of archive.getEntriesGenerator()) {
      if (!entry.directory) entries.set(entry.filename,entry);
      if (entries.size>25000) throw Error('Trop de ressources dans ce livre.');
    }
    return {
      names: [...entries.keys()],
      async readEntry(path, limit) {
        const entry = entries.get(path);
        if (!entry) return null;
        const length = entry.uncompressedSize;
        if (!Number.isSafeInteger(length) || length < 0 || length > limit || entry.compressedSize > limit + 64 * 1024) {
          throw Error('Cette ressource du livre est trop volumineuse pour la liseuse.');
        }
        const result = new Uint8Array(length);
        let offset = 0;
        const output = new WritableStream({
          write(data) {
            if (offset + data.byteLength > length) throw Error('Une ressource du livre est illisible.');
            result.set(data, offset);
            offset += data.byteLength;
          },
        });
        await entry.getData(output, {checkSignature: true});
        if (offset !== length) throw Error('Une ressource du livre est incomplète.');
        return result;
      },
    };
  }

  // La recherche en ligne ne conditionne jamais la lecture des pages.
  function bounded(operation, delay = 20000, message = "L’ouverture a pris trop de temps. Réessaie avec un fichier téléchargé sur l’appareil.") {
    let timer;
    return Promise.race([operation, new Promise((_, reject) => {
      timer = setTimeout(() => reject(Object.assign(Error(message), {name:'TimeoutError'})), delay);
    })]).finally(() => clearTimeout(timer));
  }

  function identify(name) {
    const stem = String(name || '').replace(/\.(?:pdf|epub|cbz)$/i,'').replace(/@\S+.*$/,'')
      .replace(/[_]+/g,' ').replace(/\s*\(\d+\)\s*$/,'').trim();
    const part = /^(.*?)\s*(?:[-–—]\s*)?(?:#|\b(?:t(?:ome)?|vol(?:ume)?)\.?)[ .-]*0*(\d{1,4}(?:[.,]\d+)?)\b(?:\s+[^#]*)?$/i.exec(stem);
    if (!part || !part[1].trim() || /\b(?:hs|hors.s.rie|coffret|intégrale|omnibus|character book|side stories)\b/i.test(stem)) return {title:stem};
    const series=part[1].replace(/-+/g," ").trim();
    return {title:series, series, volume:part[2].replace(',','.')};
  }

  async function comicArchive(file) {
    const zip = await openZip(file);
    const order = new Intl.Collator('fr', {numeric:true, sensitivity:'base'});
    const names = zip.names.filter(name => !/(^|[\\/])(?:\.|__MACOSX[\\/])/i.test(name) &&
      /\.(?:jpe?g|png|webp|gif)$/i.test(name)).sort(order.compare);
    if (!names.length) throw Error('Aucune page JPEG, PNG, GIF ou WebP dans ce CBZ.');
    const info = {type:'CBZ', pageCount:names.length};
    const xml = zip.names.find(name => /(^|\/)ComicInfo\.xml$/i.test(name) && !name.startsWith('__MACOSX/'));
    if (xml && typeof DOMParser !== 'undefined') {
      try {
        const raw = new TextDecoder().decode(await zip.readEntry(xml, 512 * 1024));
        if (!/<!DOCTYPE/i.test(raw)) {
          const doc = new DOMParser().parseFromString(raw,'application/xml');
          if (doc.documentElement.localName === 'ComicInfo') {
            const field = (tag, n=200) => doc.getElementsByTagName(tag)[0]?.textContent?.trim().slice(0,n) || '';
            info.series = field('Series');
            const title = field('Title');
            info.title = info.series || (/^(?:(?:tome|t|vol\.?)\s*)?\d+$/i.test(title) ? '' : title);
            info.volume = /^\d{1,4}(?:[.,]\d+)?$/.test(field('Number')) ? field('Number') : '';
            info.author = field('Writer') || field('Penciller');
            info.publisher = field('Publisher');
            info.isbn = field('GTIN').replace(/[- ]/g,'') || field('ISBN').replace(/[- ]/g,'');
            info.language = field('LanguageISO',12);
            const summary = field('Summary',4500);
            if (summary && (/^fr\b/i.test(info.language) || /\b(?:les|aux|une|dans|pour|qui|des)\b/i.test(summary))) {
              info.summary = summary;
              info.summarySource = 'ComicInfo';
            }
            info.subjects = field('Genre',500).split(/[,;|]/).map(s=>s.trim()).filter(Boolean);
          }
        }
      } catch { /* La notice est facultative. */ }
    }
    return {info, image:index=>zip.readEntry(names[index], 32 * MiB)};
  }

  // PDF constitués de planches JPEG pleine page (export SumatraPDF).
  // Lire l'index puis un seul groupe image/ressources/contenu/page.
  // Toute autre structure, rotation, transformation ou couche de texte passe par PDF.js.
  async function scannedPdf(file, header) {
    const ascii = new TextDecoder('latin1');
    const text = data => ascii.decode(data);
    if (!text(header).includes('1 0 obj\n<</Type/Catalog/Pages 2 0 R>>\nendobj\n\n2 0 obj\n<</Type/Pages/Count ') ||
        typeof DecompressionStream !== 'function') return;
    const length = size(file), start = Math.max(0,length-256*1024);
    const end = text(await bytes(file,start,length));
    const trailer = /\ntrailer\n<<\/Size (\d+)\/Info<<\/Producer\(SumatraPDF [\d.]+\)>>\/Root 1 0 R>>\nstartxref\n(\d+)\n%%EOF\s*$/.exec(end);
    if (!trailer) return;
    const count = (Number(trailer[1])-3)/4, xref = Number(trailer[2]);
    if (!Number.isInteger(count) || count<1 || count>2500 || xref<start) return;
    const lines = end.slice(xref-start,trailer.index).trim().split('\n');
    if (lines[0]!=='xref' || lines[1]!=='0 '+trailer[1] || lines.length!==2+Number(trailer[1])) return;
    const offsets = [0];
    for (const line of lines.slice(3)) {
      if (!/^\d{10} 00000 n\s*$/.test(line)) return;
      const at = Number(line.slice(0,10));
      if (at<=offsets.at(-1) || at>=xref) return;
      offsets.push(at);
    }
    offsets.push(xref);
    if (offsets[3]>65536) return;
    const tree = text(await bytes(file,offsets[2],offsets[3]));
    const kids = Array.from({length:count},(_,n)=>(4*n+6)+' 0 R').join(' ');
    if (tree!=='2 0 obj\n<</Type/Pages/Count '+count+'/Kids['+kids+']>>\nendobj\n\n') return;
    async function image(index) {
      const id = 3+4*index, base = offsets[id], limit = offsets[id+4]-base;
      if (!Number.isSafeInteger(limit) || limit>32*MiB || offsets[id+4]-offsets[id+1]>1500) return;
      const group = await bytes(file, base, base+limit);
      const object = i => group.subarray(offsets[id+i]-base,offsets[id+i+1]-base);
      const head = /^(\d+) 0 obj\n<<\/Filter\/DCTDecode\/Type\/XObject\/Subtype\/Image\/BitsPerComponent 8\/Width (\d+)\/Height (\d+)\/ColorSpace\/Device(?:RGB|Gray)\/Length (\d+)>>\nstream\n/.exec(text(object(0).subarray(0,256)));
      const page = /^(\d+) 0 obj\n<<\/Type\/Page\/MediaBox\[0 0 ([\d.]+) ([\d.]+)\]\/Rotate 0\/Resources (\d+) 0 R\/Contents (\d+) 0 R\/Parent 2 0 R>>\nendobj\s*$/.exec(text(object(3)));
      const stream = /^(\d+) 0 obj\n<<\/Length (\d+)\/Filter\/FlateDecode>>\nstream\n/.exec(text(object(2)));
      if (!head || !page || !stream || +head[1]!==id || +page[1]!==id+3 || +page[4]!==id+1 ||
          +page[5]!==id+2 || +stream[1]!==id+2 || +stream[2]>256 ||
          text(object(1)).trim()!==(id+1)+' 0 obj\n<</XObject<</Img'+id+' '+id+' 0 R>>>>\nendobj') return;
      const jpeg = object(0).subarray(head[0].length,head[0].length + Number(head[4]));
      if (jpeg.length!==+head[4] || jpeg[0]!==255 || jpeg[1]!==216 || jpeg.at(-2)!==255 || jpeg.at(-1)!==217) return;
      const source = object(2).subarray(stream[0].length,stream[0].length + Number(stream[2]));
      const ops = text(await new Response(new Blob([source]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
      const w = page[2], h = page[3];
      if (ops.trim()!=='1 0 0 -1 -0 '+h+' cm\n'+w+' 0 0 -'+h+' 0 '+h+' cm\n/Img'+id+' Do') return;
      return jpeg;
    }
    return {info:{type:'PDF',pageCount:count}, image};
  }

  async function imagePages(file, format, header, engine, track) {
    const source = format==='CBZ' ? await comicArchive(file) :
      format==='PDF' ? await scannedPdf(file,header).catch(()=>null) : null;
    if (!source) return null;
    let fallback;
    async function page(index, edge, wrap) {
      let canvas;
      try {
        const data = await source.image(index);
        if (data) canvas = await engine.imageCanvas(data,edge);
      } catch (error) { if (format==='CBZ') throw error; }
      if (!canvas) {
        if (format!=='PDF') throw Error('Cette planche du CBZ est illisible.');
        fallback ??= engine.fromPdf(file,track);
        const pdf=await fallback;
        return engine.renderPage(pdf.document,index+1,edge,()=>{},wrap ? {TextLayer:pdf.TextLayer} : null);
      }
      if (!wrap) return canvas;
      const result = document.createElement('div');
      result.className='pdf-page';
      result.style.setProperty('--pdf-ratio',String(canvas.width/canvas.height));
      result.append(canvas);
      return result;
    }
    return {info:source.info, count:source.info.pageCount, label:'Page', outline:[],
      cover:()=>bounded(page(0,900,false)), preview:n=>bounded(page(n,240,false)), read:n=>bounded(page(n,1800,true))};
  }

  return {bounded, identify, imagePages, bytes, size, fingerprint, maxBytes, singleUploadBytes, partBytes, mimeTypes, openPdf, openZip};
})();
