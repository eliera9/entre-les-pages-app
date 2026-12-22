const bookDocument = (() => {
  const MiB = 1024 * 1024;
  const maxBytes = 500 * MiB;
  const singleUploadBytes = 50 * MiB;
  const partBytes = 8 * MiB;
  const mimeTypes = {
    PDF: 'application/pdf',
    CBZ: 'application/zip',
    CBR: 'application/vnd.comicbook-rar',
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
        // Toute la page d'un coup : le lecteur ZIP la demanderait par petits bouts, l'un après l'autre.
        await file.warm?.(entry.offset, entry.offset + 512 + 2 * entry.rawFilename.length + entry.compressedSize);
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
      // Le début d'une image (32 Ko, assez pour ses dimensions), sans télécharger la page entière.
      async readHead(path) {
        const entry = entries.get(path);
        if (!entry || entry.encrypted || typeof file.peekBytes !== 'function') return null;
        const data = await file.peekBytes(entry.offset, Math.min(size(file), entry.offset + 48 * 1024));
        const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
        if (data.length < 30 || view.getUint32(0, true) !== 0x04034b50) return null;
        const start = 30 + view.getUint16(26, true) + view.getUint16(28, true);
        const body = data.subarray(start, start + entry.compressedSize);
        if (entry.compressionMethod === 0) return body;
        if (entry.compressionMethod !== 8 || typeof DecompressionStream !== 'function') return null;
        const reader = new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        const parts = [];
        let total = 0;
        try {
          while (total < 32 * 1024) {
            const {done, value} = await reader.read();
            if (done) break;
            parts.push(value); total += value.length;
          }
          void reader.cancel().catch(() => {});
        } catch { /* Début seulement : la suite manque, c'est normal. */ }
        const head = new Uint8Array(total);
        let at = 0;
        for (const part of parts) { head.set(part, at); at += part.length; }
        return head;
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
    const found = readName(name);
    if (found.series || !/\.cb[zr]$/i.test(String(name || ''))) return found;
    // CBZ et CBR pas reconnus : les mentions d'équipe, de langue ou d'édition sont mises de côté (« … Chapitre 212 VF »,
    // « … v07 (2021) (Digital) », « [Team] … »), « v07 » vaut un tome, « c212 » et « scan 1090 » un chapitre.
    const plain = String(name).replace(/\.cb[zr]$/i,'').replace(/@\S+.*$/,'').replace(/_+/g,' ')
      .replace(/\[[^\]]*\]|\([^)]*\)/g,' ')
      .replace(/(\d)\s*v\d$/i,'$1').replace(/(?:[\s.\-–—]+(?:v\.?o\.?s?t?(?:fr)?|v\.?f\.?|fr(?:ench|ançais)?|hd|hq|fin|end|digital|scans?|webrip|cb[zr]|notag))+\s*$/iu,'')
      .replace(/([\s.\-–—])v(?:ol)?\.?\s*0*(\d{1,3})(?=\s*$|\s+[-–—])/iu,'$1T$2').replace(/([\s.\-–—])(?:c|scans?)\.?\s*0*(\d{1,4}(?:[.,]\d+)?)(?=\s*$|\s+[-–—])/iu,'$1Ch $2')
      .replace(/((?:ch(?:ap(?:itre|ter)?)?)\.?\s*\d{1,4}(?:[.,]\d+)?)\s+\p{L}.*$/iu,'$1').replace(/^(.+\s[-–—]\s*\d{1,3})\s+[-–—]\s.+$/u,'$1').replace(/\s+/g,' ').trim();
    const again = plain && readName((/\s/.test(plain) ? plain : plain.replace(/\.(?=\D|T\d)/g,' ')) + '.cbz');
    return again?.series ? again : found;
  }
  function readName(name) {
    const stem = String(name || '').replace(/\.(?:pdf|epub|cbz|cbr)$/i,'').replace(/@\S+.*$/,'')
      .replace(/[_]+/g,' ').replace(/\s*\(\d+\)\s*$/,'').trim();
    // Chapitre en scan (« L’Atelier des Sorciers Ch 89 », « … - Chapitre 95 », « … Chap.12 ») : la série et le numéro
    // du chapitre, jamais un tome. Le mot doit être séparé du nom (« Punch 5 » reste le tome 5 de « Punch »).
    if (!/\.epub$/i.test(String(name || ''))) {
      // Un tome devant le chapitre (« Frieren T3 Ch 21 ») n'est lu qu'avec son mot : « Kaiju No 8 - Chap 101 » reste la série « Kaiju No 8 ».
      const scan = /^(.*?\p{L}.*?)(?:[\s\-–—.:]+(?:t(?:ome)?|vol(?:ume)?)\.?\s*0*(\d{1,4}))?[\s\-–—.:]+(?:ch(?:ap(?:itre|ter)?)?|chapitre|chapter|[ée]p(?:isode)?)\.?\s*0*(\d{1,4}(?:[.,]\d+)?)(?:\s*[-–—:]\s.*)?$/iu.exec(stem);
      if (scan && scan[1].trim() && !/\b(?:hs|hors.s.rie|coffret|intégrale|omnibus)\b/i.test(stem)) {
        const series = scan[1].replace(/-+/g,' ').replace(/[\s.:–—]+$/,'').trim();
        return {title:series, series, volume:'', chapter:scan[3].replace(',','.'), ...(scan[2] ? {chapterTome:scan[2]} : {})};
      }
    }
    // CBZ et CBR : « Solo Leveling - 01 » ou « Solo Leveling 01 » donnent aussi la série et le tome.
    const comic = /\.cb[zr]$/i.test(String(name || '')) && /^(.*\p{L}.*?)\s*[-–—]?\s+0*(\d{1,4})$|^(.*\p{L}.*?)\s*[-–—]\s*0*(\d{1,4})$/u.exec(stem);
    const part = /^(.*?)\s*(?:[-–—]\s*)?(?:#|\b(?:t(?:ome)?|vol(?:ume)?)\.?)[ .-]*0*(\d{1,4}(?:[.,]\d+)?)\b(?:\s+[^#]*)?$/i.exec(stem) ||
      (comic && [comic[0], comic[1] ?? comic[3], comic[2] ?? comic[4]]);
    if (!part || !part[1].trim() || /\b(?:hs|hors.s.rie|coffret|intégrale|omnibus|character book|side stories)\b/i.test(stem)) return {title:stem};
    const series=part[1].replace(/-+/g," ").trim();
    // « Chapitre 5.cbz » : un numéro sans nom de série.
    if (/^(?:chapitre|chapter|chap|ch|tome|vol|volume|scans?|[ée]pisode|ep)$/iu.test(series)) return {title:stem};
    return {title:series, series, volume:part[2].replace(',','.')};
  }

  // CBR : archive RAR (format 4 ou 5). Contrairement au ZIP, il n'y a pas de table des fichiers à la fin :
  // l'app repère une seule fois où commence chaque image en sautant d'un en-tête à l'autre, puis garde ce
  // repérage avec la fiche (rarIndex). Chaque page se lit ensuite seule : ses octets sont recopiés dans
  // une petite archive qui ne contient qu'elle, que le décodeur unRAR (vendor/unrar.*) décompresse.
  const RAR4 = [0x52,0x61,0x72,0x21,0x1a,0x07,0x00];
  const RAR5 = [0x52,0x61,0x72,0x21,0x1a,0x07,0x01,0x00];
  const rarFailure = {
    volume: 'Ce CBR est coupé en plusieurs fichiers : l’app ne sait pas le lire.',
    password: 'Ce CBR est protégé par un mot de passe.',
    solid: 'Ce CBR est compressé d’un seul bloc : l’app ne peut pas le lire page par page.',
    broken: 'Ce CBR est abîmé ou incomplet.',
  };
  let crcTable;
  function crc32(data) {
    crcTable ??= Array.from({length:256}, (_, n) => {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      return c >>> 0;
    });
    let crc = 0xffffffff;
    for (const byte of data) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }
  // Début et fin de la petite archive d'une page : signature, en-tête d'archive vide, fin d'archive.
  function rarFrame(kind) {
    const block = (body, crcBytes) => {
      const out = new Uint8Array(crcBytes + body.length);
      const crc = crc32(body);
      out[0] = crc & 0xff; out[1] = crc >>> 8 & 0xff;
      if (crcBytes === 4) { out[2] = crc >>> 16 & 0xff; out[3] = crc >>> 24; }
      out.set(body, crcBytes);
      return out;
    };
    const join = (...parts) => {
      const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
      parts.reduce((at, part) => (out.set(part, at), at + part.length), 0);
      return out;
    };
    if (kind === 5) return {head: join(RAR5, block([3,1,0,0], 4)), end: block([3,5,0,0], 4)};
    return {head: join(RAR4, block([0x73,0,0,13,0,0,0,0,0,0,0], 2)), end: block([0x7b,0,0x40,7,0], 2)};
  }
  const u16 = (data, at) => data[at] | data[at + 1] << 8;
  const u32 = (data, at) => (data[at] | data[at + 1] << 8 | data[at + 2] << 16 | data[at + 3] << 24) >>> 0;
  function vint(data, state) {
    let value = 0;
    for (let shift = 0; shift < 70; shift += 7) {
      if (state.at >= data.length) throw Error(rarFailure.broken);
      const byte = data[state.at++];
      value += (byte & 0x7f) * 2 ** shift;
      if (!(byte & 0x80)) return value;
    }
    throw Error(rarFailure.broken);
  }
  // Nom d'un fichier dans un RAR 4 : UTF-8, ou ASCII suivi d'une version Unicode encodée par RAR.
  function rar4Name(raw, unicode) {
    const zero = raw.indexOf(0);
    if (!unicode) return new TextDecoder('latin1').decode(raw);
    if (zero < 0) return new TextDecoder().decode(raw);
    const ascii = raw.subarray(0, zero), encoded = raw.subarray(zero + 1), out = [];
    let at = 0, flags = 0, bits = 0;
    const high = encoded[at++] ?? 0;
    while (at < encoded.length && out.length < 1024) {
      if (!bits) { flags = encoded[at++]; bits = 8; }
      const mode = flags >> 6;
      if (mode === 0) out.push(encoded[at++]);
      else if (mode === 1) out.push(encoded[at++] + (high << 8));
      else if (mode === 2) { out.push(encoded[at] + (encoded[at + 1] << 8)); at += 2; }
      else {
        let length = encoded[at++];
        const correction = length & 0x80 ? encoded[at++] : null;
        for (length = (length & 0x7f) + 2; length > 0 && out.length < ascii.length; length--) {
          const index = out.length;
          out.push(correction === null ? ascii[index] : ((ascii[index] + correction) & 0xff) + (high << 8));
        }
      }
      flags = flags << 2 & 0xff;
      bits -= 2;
    }
    return String.fromCharCode(...out.filter(code => Number.isInteger(code)));
  }
  const rarPeek = (file, start, end) => file.peekBytes ? file.peekBytes(start, end) : bytes(file, start, end);

  // En-tête d'un bloc : {kind, type, name, headerLength, dataLength, file, directory, solid, split, password}.
  function rarBlock(kind, data) {
    if (kind === 4) {
      if (data.length < 7) throw Error(rarFailure.broken);
      const type = data[2], flags = u16(data, 3), headerLength = u16(data, 5);
      if (headerLength < 7) throw Error(rarFailure.broken);
      const block = {type, headerLength, dataLength: flags & 0x8000 ? u32(data, 7) : 0};
      if (type !== 0x74 || data.length < Math.min(headerLength, 32)) return block;
      if (headerLength < 32) throw Error(rarFailure.broken);
      let nameAt = 32;
      block.dataLength = u32(data, 7);
      block.size = u32(data, 11);
      if (flags & 0x100) {
        block.dataLength += u32(data, 32) * 2 ** 32;
        block.size += u32(data, 36) * 2 ** 32;
        nameAt = 40;
      }
      const nameEnd = nameAt + u16(data, 26);
      if (nameEnd > headerLength) throw Error(rarFailure.broken);
      return {...block, file: true, needs: nameEnd, name: data.length >= nameEnd ? rar4Name(data.subarray(nameAt, nameEnd), flags & 0x200) : '',
        directory: (flags & 0xe0) === 0xe0, solid: Boolean(flags & 0x10), split: Boolean(flags & 0x03), password: Boolean(flags & 0x04)};
    }
    const state = {at: 4};
    const size = vint(data, state);
    const headerLength = state.at + size;
    if (data.length < headerLength) return {headerLength, partial: true};
    const type = vint(data, state), flags = vint(data, state);
    const extra = flags & 0x01 ? vint(data, state) : 0;
    const block = {type: type === 2 ? 0x74 : type, headerLength, dataLength: flags & 0x02 ? vint(data, state) : 0};
    if (type === 1) block.archiveFlags = vint(data, state);
    if (type !== 2) return block;
    const fileFlags = vint(data, state);
    block.size = vint(data, state);
    vint(data, state);
    if (fileFlags & 0x02) state.at += 4;
    if (fileFlags & 0x04) state.at += 4;
    const compression = vint(data, state);
    vint(data, state);
    const nameLength = vint(data, state);
    block.name = new TextDecoder().decode(data.subarray(state.at, state.at + nameLength));
    // Zone « extra » : type 1, fichier chiffré ; type 5, renvoi vers un autre fichier (lien, copie identique).
    let password = false, redirect = 0, target = '';
    for (const area = {at: headerLength - extra}; extra && area.at < headerLength;) {
      const length = vint(data, area), next = area.at + length;
      const record = vint(data, area);
      if (record === 1) password = true;
      if (record === 5) {
        redirect = vint(data, area);
        vint(data, area);
        const size = vint(data, area);
        target = new TextDecoder().decode(data.subarray(area.at, area.at + size));
      }
      area.at = next;
    }
    return {...block, file: true, directory: Boolean(fileFlags & 0x01), solid: Boolean(compression & 0x40),
      split: Boolean(flags & 0x18), password, redirect, target};
  }

  // first : on s'arrête après les premières images (true : une seule ; un nombre : autant d'images),
  // de quoi trouver la couverture d'un tome sans repérer tout le fichier.
  const cutMark = '#incomplet';
  async function rarIndex(file, {onProgress, signal, first: firstImage = false} = {}) {
    const limit = firstImage === true ? 1 : Math.max(0, Math.floor(Number(firstImage) || 0));
    const total = size(file);
    const head = await rarPeek(file, 0, Math.min(total, 64));
    const kind = RAR5.every((byte, i) => head[i] === byte) ? 5 : RAR4.every((byte, i) => head[i] === byte) ? 4 : 0;
    if (!kind) throw Error(rarFailure.broken);
    const entries = [];
    let at = kind === 5 ? 8 : 7, first = true, read = 0;
    while (at < total) {
      if (signal?.aborted) throw signal.reason ?? Object.assign(Error('Annulé'), {name:'AbortError'});
      let data = await rarPeek(file, at, Math.min(total, at + 512));
      let block = rarBlock(kind, data);
      if ((block.partial || block.needs > data.length) && at + block.headerLength <= total) {
        data = await rarPeek(file, at, at + block.headerLength);
        block = rarBlock(kind, data);
      }
      if (block.partial || at + block.headerLength + block.dataLength > total) {
        // Fin de fichier sans bloc de fin : on garde ce qui est entier, avec une marque pour que la liseuse le dise.
        if (entries.length) { if (!limit) entries.push([cutMark, at, 0, 0]); break; }
        throw Error(rarFailure.broken);
      }
      if (first) {
        if (kind === 5 && block.type === 4) throw Error(rarFailure.password);
        if (kind === 4 ? block.type !== 0x73 : block.type !== 1) throw Error(rarFailure.broken);
        const flags = kind === 4 ? u16(data, 3) : block.archiveFlags;
        if (flags & 0x01) throw Error(rarFailure.volume);
        if (kind === 4 && flags & 0x80) throw Error(rarFailure.password);
        if (kind === 4 ? flags & 0x08 : flags & 0x04) throw Error(rarFailure.solid);
        first = false;
      } else if (kind === 5 && block.type === 4) {
        throw Error(rarFailure.password);
      } else if (block.file && !block.directory) {
        if (block.split) throw Error(rarFailure.volume);
        if (block.password) throw Error(rarFailure.password);
        if (block.solid) throw Error(rarFailure.solid);
        if (/\.(?:jpe?g|png|webp|gif)$|(?:^|[\\/])ComicInfo\.xml$/i.test(block.name)) {
          // Copie identique d'une page déjà rangée (RAR 5) : on lit la page d'origine.
          const same = block.redirect === 4 || block.redirect === 5 ?
            entries.find(([name]) => name.replace(/\\/g, '/') === block.target.replace(/\\/g, '/')) : null;
          if (same) entries.push([block.name, same[1], same[2], block.size, same[4] || same[0]]);
          else if (!block.redirect) entries.push([block.name, at, block.headerLength + block.dataLength, block.size]);
          if (entries.length > 25000) throw Error('Trop de ressources dans ce livre.');
          if (limit && entries.filter(([name]) => !/ComicInfo\.xml$/i.test(name)).length >= limit) break;
        }
      } else if (block.type === (kind === 4 ? 0x7b : 5)) break;
      at += block.headerLength + block.dataLength;
      if (++read % 4 === 0) onProgress?.(Math.min(1, at / total));
    }
    onProgress?.(1);
    return {v:1, kind, size:total, entries};
  }

  let rarWorker, rarModule, rarBinary, rarJob = 0;
  const rarJobs = new Map();
  async function rarDecodeHere(data) {
    rarModule ??= import('./vendor/unrar.min.mjs').catch(error => { rarModule = undefined; throw error; });
    rarBinary ??= fetch(new URL('vendor/unrar.wasm', document.baseURI)).then(response => {
      if (!response.ok) throw Error('Le lecteur de CBR est indisponible.');
      return response.arrayBuffer();
    }).catch(error => { rarBinary = undefined; throw error; });
    const {createExtractorFromData} = await rarModule;
    const extractor = await createExtractorFromData({wasmBinary: await rarBinary, data});
    // La liste est lue jusqu'au bout : c'est ce qui referme l'archive dans le décodeur.
    const image = [...extractor.extract().files].find(entry => !entry.fileHeader.flags.directory && entry.extraction);
    if (!image) throw Error('Cette planche du CBR est illisible.');
    return image.extraction;
  }
  function rarDecode(data) {
    if (rarWorker === undefined) {
      try {
        rarWorker = new Worker('rar-worker.js?v=cbr-1', {type:'module'});
        rarWorker.addEventListener('message', event => {
          const job = rarJobs.get(event.data?.id);
          if (!job) return;
          rarJobs.delete(event.data.id);
          if (event.data.error) job.reject(Error(event.data.error === 'password' ? rarFailure.password : 'Cette planche du CBR est illisible.'));
          else job.resolve(event.data.bytes);
        });
        rarWorker.addEventListener('error', () => {
          // Navigateur sans « module worker » : la décompression se fait sur la page.
          rarWorker = null;
          for (const [id, job] of rarJobs) { rarJobs.delete(id); rarDecodeHere(job.data).then(job.resolve, job.reject); }
        });
      } catch { rarWorker = null; }
    }
    if (!rarWorker) return rarDecodeHere(data);
    return new Promise((resolve, reject) => {
      const id = ++rarJob;
      rarJobs.set(id, {data, resolve, reject});
      rarWorker.postMessage({id, data});
    });
  }

  async function openRar(file, {index, onIndex, onProgress, signal, first = false} = {}) {
    const total = size(file);
    let saved = first ? null : index?.v === 1 && index.size === total && Array.isArray(index.entries) && index.entries.length ? index : null;
    if (saved) {
      // Repérage gardé avec la fiche : on vérifie qu'il correspond bien à ce fichier.
      const [name, at, length] = saved.entries[0];
      const block = await rarPeek(file, at, Math.min(total, at + Math.min(length, 1024))).then(data => rarBlock(saved.kind, data)).catch(() => null);
      if (!block?.file || block.name !== name) saved = null;
    }
    if (!saved) {
      saved = await rarIndex(file, {onProgress, signal, first});
      // Un repérage arrêté à la première image n'est jamais gardé avec la fiche.
      if (!first) onIndex?.(saved);
    }
    const frame = rarFrame(saved.kind);
    const entries = new Map(saved.entries.map(([name, at, length, unpacked, source]) => [name, {at, length, unpacked, source: source || name}]));
    return {
      names: [...entries.keys()],
      index: saved,
      async readEntry(path, limit) {
        const entry = entries.get(path);
        if (!entry) return null;
        if (!(entry.unpacked <= limit) || entry.length > limit + 64 * 1024) throw Error('Cette ressource du livre est trop volumineuse pour la liseuse.');
        const block = await bytes(file, entry.at, entry.at + entry.length);
        if (rarBlock(saved.kind, block).name !== entry.source) throw Error(rarFailure.broken);
        const data = new Uint8Array(frame.head.length + block.length + frame.end.length);
        data.set(frame.head);
        data.set(block, frame.head.length);
        data.set(frame.end, frame.head.length + block.length);
        const result = await rarDecode(data);
        if (result.length !== entry.unpacked) throw Error('Une ressource du livre est incomplète.');
        return result;
      },
    };
  }

  async function comicArchive(file, format = 'CBZ', options = {}) {
    const zip = format === 'CBR' ? await openRar(file, options) : await openZip(file);
    const order = new Intl.Collator('fr', {numeric:true, sensitivity:'base'});
    // CBR : « chap_157.jpg » (titre du chapitre) passe avant « chap_157_p_01.jpg ».
    const stem = name => name.replace(/\.[^.\\/]+$/, '');
    const compare = format === 'CBR' ? (a, b) => order.compare(stem(a), stem(b)) || order.compare(a, b) : order.compare;
    const names = zip.names.filter(name => !/(^|[\\/])(?:\.|__MACOSX[\\/])/i.test(name) &&
      /\.(?:jpe?g|png|webp|gif)$/i.test(name)).sort(compare);
    if (!names.length) throw Error(`Aucune page JPEG, PNG, GIF ou WebP dans ce ${format}.`);
    const info = {type:format, pageCount:names.length};
    if (zip.index) info.rarIndex = zip.index;
    const xml = zip.names.find(name => /(^|[\\/])ComicInfo\.xml$/i.test(name) && !/^__MACOSX[\\/]/.test(name));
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
    return {info, names, image:index=>zip.readEntry(names[index], 32 * MiB), head:index=>zip.readHead?.(names[index]) ?? null};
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

  async function imagePages(file, format, header, engine, track, options = {}) {
    const source = format==='CBZ' || format==='CBR' ? await comicArchive(file, format, options) :
      format==='PDF' ? await scannedPdf(file,header).catch(()=>null) : null;
    if (!source) return null;
    let fallback;
    async function page(index, edge, wrap) {
      let canvas;
      try {
        const data = await source.image(index);
        if (data) canvas = await engine.imageCanvas(data,edge);
      } catch (error) { if (format!=='PDF') throw error; }
      if (!canvas) {
        if (format!=='PDF') throw Error(`Cette planche du ${format} est illisible.`);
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
    // La page suivante est préparée pendant qu'elle lit celle-ci : elle s'affiche dès qu'elle tourne.
    let next = null;
    return {info:source.info, count:source.info.pageCount, label:'Page', outline:[], names:source.names,
      image:n=>bounded(source.image(n), 60000), head:n=>bounded(Promise.resolve(source.head?.(n) ?? null), 20000),
      cover:()=>bounded(page(0,900,false)), preview:n=>bounded(page(n,240,false)),
      read(n) {
        const ready = next?.n === n ? next.page : null;
        next = null;
        return ready ?? bounded(page(n,1800,true));
      },
      prepare(n) {
        if (n < 0 || n >= source.info.pageCount || next?.n === n || format === 'PDF') return;
        const job = next = {n, page:bounded(page(n,1800,true), 60000)};
        job.page.catch(() => { if (next === job) next = null; });
      }};
  }

  return {bounded, identify, imagePages, bytes, size, fingerprint, maxBytes, singleUploadBytes, partBytes, mimeTypes, openPdf, openZip};
})();
