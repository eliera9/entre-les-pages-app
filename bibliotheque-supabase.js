function createSupabaseLibrary() {
  const {db, owner} = compteLecture;
  const bucket = db.storage.from('livres');
  const covers = new Map();
  const documentManifest = 'Entre les pages: document découpé v1\n';
  async function rpc(name, args = {}) {
    const {data, error, status} = await db.rpc(name, args);
    if (error) throw Object.assign(new Error(error.message), {status});
    return data;
  }
  async function upload(path, blob) {
    const {error} = await bucket.upload(path, blob, {contentType: blob.type || 'application/octet-stream', upsert:false});
    if (error && error.statusCode !== '409' && Number(error.status) !== 409 && error.error !== 'Duplicate') throw error;
  }
  async function download(path, range) {
    if (!path?.startsWith(owner + '/')) throw new Error('Fichier indisponible.');
    const {data,error} = await (range ? bucket.download(path, undefined, {headers:{Range:range}}) : bucket.download(path));
    if (error) throw error;
    return data;
  }
  const partPath = (path, index) => `${path}-part-${String(index).padStart(3, '0')}`;

  async function uploadDocument(path, file, onProgress, format) {
    if (file.size > bookDocument.maxBytes) throw Error('Ce fichier dépasse 500 Mo.');
    const header = new TextDecoder().decode(await bookDocument.bytes(file, 0, Math.min(1024, file.size)));
    const type = header.includes('%PDF-') ? bookDocument.mimeTypes.PDF :
      format === 'CBR' || /\.cbr$/i.test(file.name || '') ? bookDocument.mimeTypes.CBR :
      format === 'CBZ' || /\.cbz$/i.test(file.name || '') ? bookDocument.mimeTypes.CBZ : bookDocument.mimeTypes.EPUB;
    onProgress?.(0, file.size);
    if (file.size <= bookDocument.singleUploadBytes) {
      await upload(path, file.slice(0, file.size, type));
      onProgress?.(file.size, file.size);
      return;
    }
    const partSize = bookDocument.partBytes;
    // The existing document path is published only after every immutable part is stored.
    for (let offset = 0, index = 0; offset < file.size; offset += partSize, index++) {
      const end = Math.min(file.size, offset + partSize);
      await upload(partPath(path, index), file.slice(offset, end, type));
      if (end < file.size) onProgress?.(end, file.size);
    }
    const data = JSON.stringify({size: file.size, partSize, type});
    await upload(path, new Blob([documentManifest, data], {type:'application/octet-stream'}));
    onProgress?.(file.size, file.size);
  }

  function documentParts(path, {size, partSize, type}) {
    if (!Number.isSafeInteger(size) || size <= bookDocument.singleUploadBytes || size > bookDocument.maxBytes ||
        partSize !== bookDocument.partBytes || !Object.values(bookDocument.mimeTypes).includes(type)) {
      throw Error('Les informations du fichier sont illisibles.');
    }
    const parts = new Map();
    const fetching = new Map();
    const maxWindow = 1024 * 1024;
    const blockSize = type === bookDocument.mimeTypes.PDF ? 64 * 1024 : maxWindow;
    let acceptsRanges = true;
    let cachedBytes = 0;

    function findPart(cache, index, offset) {
      for (const [key, part] of cache) {
        if (part.index === index && offset >= part.start && offset < part.end) return [key, part];
      }
      return [];
    }

    function keepPart(part) {
      const key = `${part.index}:${part.start}`;
      cachedBytes -= parts.get(key)?.blob.size ?? 0;
      parts.delete(key);
      parts.set(key, part);
      cachedBytes += part.blob.size;
      const limit = acceptsRanges ? 12 * maxWindow : 3 * partSize;
      while (cachedBytes > limit) {
        const [oldest, stored] = parts.entries().next().value;
        cachedBytes -= stored.blob.size;
        parts.delete(oldest);
      }
    }

    function loadPart(index, offset, wanted) {
      const [cachedKey, cached] = findPart(parts, index, offset);
      if (cached) {
        parts.delete(cachedKey);
        parts.set(cachedKey, cached);
        return Promise.resolve(cached);
      }
      const [, pending] = findPart(fetching, index, offset);
      if (pending) return pending.promise;

      const expected = Math.min(partSize, size - index * partSize);
      const start = acceptsRanges ? Math.floor(offset / blockSize) * blockSize : 0;
      const span = Math.ceil((offset - start + wanted) / blockSize) * blockSize;
      const end = acceptsRanges ? Math.min(expected, start + Math.min(span, maxWindow)) : expected;
      const range = acceptsRanges ? `bytes=${start}-${end - 1}` : undefined;
      const key = `${index}:${start}`;
      const promise = download(partPath(path, index), range).then(blob => {
        let part = {index, start, end, blob};
        if (blob?.size !== end - start) {
          if (!range || blob?.size !== expected) throw Error('Une partie du fichier est incomplète.');
          if (acceptsRanges) {
            // Le serveur a renvoyé la partie entière. Les lectures suivantes la partagent.
            acceptsRanges = false;
            parts.clear();
            cachedBytes = 0;
          }
          part = {index, start:0, end:expected, blob};
        }
        keepPart(part);
        return part;
      }).finally(() => fetching.delete(key));
      fetching.set(key, {index, start, end, promise});
      return promise;
    }
    return {
      size, type,
      async readBytes(start, end) {
        if (start < 0 || end < start || end > size) throw Error('La page demandée est indisponible.');
        const bytes = new Uint8Array(end - start);
        let total = 0;
        for (let cursor = start; cursor < end;) {
          const index = Math.floor(cursor / partSize);
          const offset = cursor - index * partSize;
          const part = await loadPart(index, offset, end - cursor);
          const inside = offset - part.start;
          const length = Math.min(part.blob.size - inside, end - cursor);
          bytes.set(new Uint8Array(await part.blob.slice(inside, inside + length).arrayBuffer()), total);
          cursor += length;
          total += length;
        }
        return bytes;
      },
    };
  }
  async function cover(path) {
    if (!covers.has(path)) {
      covers.set(path, download(path).then(blob => new Promise((resolve,reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      })).catch(error => { covers.delete(path); throw error; }));
    }
    return covers.get(path);
  }
  // Images du petit livre (histoire du tome) : gardées en pleine qualité dans le stockage, pas dans la fiche.
  // La fiche ne garde qu'une référence « elp-storage:chemin », remplacée par l'image au chargement.
  const STORED = 'elp-storage:';
  function recapImages(recap) {
    if (!recap || typeof recap !== 'object') return [];
    return [recap.illustrations?.left, recap.illustrations?.right, recap.moment?.art, recap.quote?.art,
      ...(Array.isArray(recap.characters) ? recap.characters : [])].filter(item => item && typeof item.src === 'string');
  }
  async function storeRecapImages(recap) {
    const copy = structuredClone(recap);
    for (const item of recapImages(copy)) {
      const encoded = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+=*)$/.exec(item.src);
      if (!encoded) continue;
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(item.src)));
      const path = owner + '/recap-' + [...digest.slice(0, 16)].map(byte => byte.toString(16).padStart(2, '0')).join('');
      const bytes = Uint8Array.from(atob(encoded[2]), char => char.charCodeAt(0));
      await upload(path, new Blob([bytes], {type: encoded[1]}));
      covers.set(path, Promise.resolve(item.src));
      item.src = STORED + path;
    }
    return copy;
  }
  async function loadRecapImages(recap) {
    await Promise.all(recapImages(recap).map(async item => {
      if (!item.src.startsWith(STORED)) return;
      // Image momentanément introuvable : la référence reste, pour ne jamais perdre l'image au prochain enregistrement.
      try { item.src = await cover(item.src.slice(STORED.length)); } catch {}
    }));
  }
  // Les couvertures ne sont plus téléchargées à chaque synchronisation : seulement celles qui manquent
  // sur l'appareil, une seule fois (coverBlob), puis rangées comme fichiers (storage.js).
  async function snapshot() {
    const result = await rpc('elp_snapshot');
    await Promise.all(result.books.map(async book => {
      if (book.tomeRecap) await loadRecapImages(book.tomeRecap);
    }));
    return result;
  }
  // Synchro légère : l'appareil donne l'empreinte des fiches qu'il a déjà ; seules les fiches nouvelles
  // ou modifiées reviennent (avec les images de leur petit livre), au lieu de toute la bibliothèque.
  async function changes(known) {
    const result = await rpc('elp_changes', {known});
    if (!Array.isArray(result?.books)) return result;
    await Promise.all(result.books.map(async book => {
      if (book.tomeRecap) await loadRecapImages(book.tomeRecap);
    }));
    return result;
  }
  const coverFiles = new Map();
  function coverBlob(path) {
    if (!coverFiles.has(path)) coverFiles.set(path, download(path).catch(error => { coverFiles.delete(path); throw error; }));
    return coverFiles.get(path);
  }
  async function submit(operation, file, onProgress) {
    if (file) await uploadDocument(owner + '/' + operation.requestId, file, onProgress, operation.value?.format);
    const value = {...operation.value};
    if (value.tomeRecap && typeof value.tomeRecap === 'object') value.tomeRecap = await storeRecapImages(value.tomeRecap);
    // Couverture désignée par l'appareil : fichier déjà sur le serveur (chemin) ou image locale à envoyer.
    const stored = value.coverKey ?? globalThis.ElpCovers?.keyOf(value.coverData);
    delete value.coverKey;
    if (typeof value.coverData === 'string' && value.coverData.startsWith('blob:')) delete value.coverData;
    const localBlob = value.coverBlob instanceof Blob ? value.coverBlob : null;
    delete value.coverBlob;
    if (stored && stored.startsWith(owner + '/') && !localBlob) value.coverPath = stored;
    const encoded = typeof value.coverData === 'string' && /^data:(image\/(?:png|jpeg|webp|avif|gif));base64,([\s\S]+)$/.exec(value.coverData);
    if (localBlob) {
      value.coverPath = owner + '/cover-' + operation.requestId;
      await upload(value.coverPath, localBlob);
      coverFiles.set(value.coverPath, Promise.resolve(localBlob));
    } else if (encoded) {
      const bytes = Uint8Array.from(atob(encoded[2]), char => char.charCodeAt(0));
      const blob = new Blob([bytes], {type:encoded[1]});
      value.coverPath = owner + '/cover-' + operation.requestId;
      await upload(value.coverPath, blob);
      coverFiles.set(value.coverPath, Promise.resolve(blob));
      delete value.coverData;
    } else if (typeof value.coverData === 'string' && value.coverData.startsWith('https://')) {
      const {data,error,response} = await db.functions.invoke('catalogue',{body:{action:'cover',params:{url:value.coverData}}});
      if (!error && data instanceof Blob && response?.headers.get('X-Cover-Type')) {
        value.coverPath = owner + '/cover-' + operation.requestId;
        await upload(value.coverPath,new Blob([data],{type:response.headers.get('X-Cover-Type')}));
        delete value.coverData;
      } else value.coverPath = null;
    } else if (Object.hasOwn(value,'coverData')) value.coverPath = null;
    const saved = await rpc('elp_apply', {change:{...operation,value}});
    return saved;
  }
  async function tidy() {
    const paths = await rpc('elp_retired_documents');
    if (paths.length) {
      const {error} = await bucket.remove(paths);
      if (error) throw error;
      paths.forEach(path => covers.delete(path));
    }
  }
  // Lit une réponse en suivant les octets reçus, pour la barre de chargement de la liseuse.
  async function readBody(response, size, onProgress, type) {
    const total = Number(response.headers.get('content-length')) || Number(size) || 0;
    if (!onProgress || !response.body?.getReader) return response.blob();
    const reader = response.body.getReader();
    const chunks = [];
    let loaded = 0;
    onProgress(0, total);
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      onProgress(total ? Math.min(loaded, total) : loaded, total);
    }
    return new Blob(chunks, {type: type || response.headers.get('content-type') || ''});
  }
  // Téléchargement suivi d'un fichier du stockage de l'app ; en cas d'échec, le téléchargement habituel prend le relais.
  async function downloadTracked(path, size, onProgress) {
    if (!path?.startsWith(owner + '/')) throw new Error('Fichier indisponible.');
    let response;
    try {
      const {data, error} = await bucket.createSignedUrl(path, 300);
      if (error || !data?.signedUrl) throw error || Error('Lien indisponible.');
      response = await fetch(data.signedUrl, {cache: 'no-store'});
      if (!response.ok) throw Error('Téléchargement refusé.');
    } catch {
      return download(path);
    }
    return readBody(response, size, onProgress);
  }
  async function documentFile(id, {onProgress, size} = {}) {
    const path = await rpc('elp_document', {book_id:id});
    if (!path) return undefined;
    let file = onProgress ? await downloadTracked(path, size, onProgress) : await download(path);
    if (file.size <= 256) {
      const manifest = await file.text();
      if (manifest.startsWith(documentManifest)) file = documentParts(path, JSON.parse(manifest.slice(documentManifest.length)));
    }
    return {file, version:path.split('/').at(-1)};
  }
  // Fichiers rangés dans Google Drive : l'app les lit directement chez Google, avec un accès de courte durée
  // donné par la fonction drive-lecture (réservée au compte de la bibliothèque).
  let driveAccess;
  async function driveToken(renew = false) {
    if (!renew && driveAccess && driveAccess.until > Date.now()) return driveAccess.token;
    const {data, error} = await db.functions.invoke('drive-lecture', {body: {}});
    if (error || !data?.token) {
      throw Object.assign(new Error('Ton Google Drive ne répond pas pour le moment.'), {status: error?.context?.status ?? 503});
    }
    driveAccess = {token: data.token, until: Date.now() + Math.max(60, Number(data.expiresIn) || 600) * 1000 - 60000};
    return driveAccess.token;
  }
  async function driveFetch(id, range) {
    for (let attempt = 0; ; attempt++) {
      const headers = {Authorization: 'Bearer ' + await driveToken(attempt > 0)};
      if (range) headers.Range = range;
      const response = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media`, {headers, cache: 'no-store'});
      if (response.status === 401 && attempt === 0) continue;
      if (response.ok) return response;
      throw Object.assign(new Error(response.status === 404 ? 'Ce fichier n\'est plus dans ton Google Drive.' : 'Ton Google Drive ne répond pas pour le moment.'), {status: response.status});
    }
  }
  function driveType(archive) {
    const name = String(archive.nom || '');
    if (/\.pdf$/i.test(name)) return bookDocument.mimeTypes.PDF;
    if (/\.cbr$/i.test(name)) return bookDocument.mimeTypes.CBR;
    if (/\.cbz$/i.test(name)) return bookDocument.mimeTypes.CBZ;
    return bookDocument.mimeTypes.EPUB;
  }
  // Gros fichier (manga) : lu par morceaux à la demande, sans attendre le fichier entier.
  function rangedFile(size, type, fetchRange) {
    const block = 1024 * 1024;
    const blocks = new Map();
    const limit = 48;
    function remember(index, promise) {
      blocks.delete(index);
      blocks.set(index, promise);
      while (blocks.size > limit) blocks.delete(blocks.keys().next().value);
    }
    function load(first, last) {
      const missing = [];
      for (let index = first; index <= last; index++) if (!blocks.has(index)) missing.push(index);
      // Les blocs qui manquent et se suivent partent dans une seule demande (8 Mo au plus).
      for (let k = 0; k < missing.length;) {
        let end = k;
        while (end + 1 < missing.length && missing[end + 1] === missing[end] + 1 && end - k < 7) end++;
        const from = missing[k], to = missing[end];
        const start = from * block, stop = Math.min(size, (to + 1) * block);
        const run = fetchRange(start, stop).then(blob => {
          if (blob.size !== stop - start) throw Error('Une partie du fichier est incomplète.');
          return blob;
        });
        for (let index = from; index <= to; index++) {
          const piece = run.then(blob => blob.slice(index * block - start, Math.min(stop, (index + 1) * block) - start));
          piece.catch(() => { if (blocks.get(index) === piece) blocks.delete(index); });
          remember(index, piece);
        }
        k = end + 1;
      }
      const wanted = [];
      for (let index = first; index <= last; index++) {
        const piece = blocks.get(index);
        remember(index, piece);
        wanted.push(piece);
      }
      return Promise.all(wanted);
    }
    return {
      size, type,
      // Petite lecture exacte (en-têtes d'un CBR) : sans charger le bloc d'1 Mo autour, sauf s'il est déjà là.
      async peekBytes(start, end) {
        const first = Math.floor(start / block), last = Math.floor(Math.max(start, end - 1) / block);
        if (end - start > 64 * 1024 || blocks.has(first) && blocks.has(last)) return this.readBytes(start, end);
        if (start < 0 || end < start || end > size) throw Error('La page demandée est indisponible.');
        const blob = await fetchRange(start, end);
        if (blob.size !== end - start) throw Error('Une partie du fichier est incomplète.');
        return new Uint8Array(await blob.arrayBuffer());
      },
      async readBytes(start, end) {
        if (start < 0 || end < start || end > size) throw Error('La page demandée est indisponible.');
        const bytes = new Uint8Array(end - start);
        if (end === start) return bytes;
        const first = Math.floor(start / block), last = Math.floor((end - 1) / block);
        if (last - first >= 32) {
          const blob = await fetchRange(start, end);
          if (blob.size !== end - start) throw Error('Une partie du fichier est incomplète.');
          return new Uint8Array(await blob.arrayBuffer());
        }
        const pieces = await load(first, last);
        for (let index = first; index <= last; index++) {
          const piece = pieces[index - first];
          const from = Math.max(start, index * block), to = Math.min(end, index * block + piece.size);
          bytes.set(new Uint8Array(await piece.slice(from - index * block, to - index * block).arrayBuffer()), from - start);
        }
        return bytes;
      },
    };
  }
  async function driveFile(archive, {whole = false, lazy = false, onProgress} = {}) {
    if (archive?.lieu !== 'google-drive' || !archive.id) return undefined;
    const size = Number(archive.taille);
    const type = driveType(archive);
    const version = 'drive:' + archive.id;
    // lazy : plusieurs tomes choisis d'un coup, lus par morceaux même petits (seulement ce dont l'app a besoin).
    if (whole || !(size > bookDocument.singleUploadBytes) && !(lazy && size > 0)) {
      const blob = await readBody(await driveFetch(archive.id), size, onProgress, type);
      if (size > 0 && blob.size !== size) throw Error('Le fichier reçu de ton Google Drive est incomplet.');
      return {file: new Blob([blob], {type}), version};
    }
    return {file: rangedFile(size, type, (start, end) => driveFetch(archive.id, `bytes=${start}-${end - 1}`).then(response => response.blob())), version};
  }
  // « Ajouter un livre » depuis le Drive : dossiers et fichiers de livres d'Elisa, hors corbeille.
  const driveApi = 'https://www.googleapis.com/drive/v3/files';
  const driveDown = status => Object.assign(new Error('Ton Google Drive ne répond pas pour le moment.'), {status});
  async function driveJson(url, init = {}) {
    for (let attempt = 0; ; attempt++) {
      let response;
      try {
        response = await fetch(url, {...init, cache: 'no-store', headers: {...init.headers, Authorization: 'Bearer ' + await driveToken(attempt > 0)}});
      } catch { throw driveDown(0); }
      if (response.status === 401 && attempt === 0) continue;
      if (!response.ok) throw driveDown(response.status);
      return response.json();
    }
  }
  async function driveList() {
    const kinds = ['application/vnd.google-apps.folder', 'application/epub+zip', 'application/pdf', 'application/zip', 'application/x-cbz',
      'application/vnd.comicbook+zip', 'application/x-zip-compressed', 'application/octet-stream',
      'application/x-cbr', 'application/vnd.comicbook-rar', 'application/x-rar-compressed', 'application/vnd.rar', 'application/x-rar'];
    const q = `trashed=false and 'me' in owners and (${kinds.map(kind => `mimeType='${kind}'`).join(' or ')})`;
    const fields = 'nextPageToken,files(id,name,mimeType,parents,size,createdTime,sha256Checksum,md5Checksum)';
    const [root, files] = await Promise.all([driveJson(`${driveApi}/root?fields=id`), (async () => {
      const all = [];
      let page = '';
      do {
        const params = new URLSearchParams({q, fields, pageSize: '1000', spaces: 'drive'});
        if (page) params.set('pageToken', page);
        const data = await driveJson(`${driveApi}?${params}`);
        all.push(...(data.files || []));
        page = data.nextPageToken || '';
      } while (page);
      return all;
    })()]);
    return {root: root.id, files};
  }
  // Fichier pris sur l'appareil : rangé dans le dossier « Entre les pages » de son Drive, que l'app a créé
  // (l'app ne peut écrire que dans ses propres dossiers).
  let driveFolder;
  async function driveAppFolder() {
    if (driveFolder) return driveFolder;
    const q = "trashed=false and mimeType='application/vnd.google-apps.folder' and appProperties has { key='entreLesPages' and value='dossier' }";
    const found = await driveJson(`${driveApi}?${new URLSearchParams({q, fields: 'files(id)', pageSize: '1'})}`);
    driveFolder = found.files?.[0]?.id || (await driveJson(`${driveApi}?fields=id`, {method: 'POST', headers: {'Content-Type': 'application/json; charset=UTF-8'},
      body: JSON.stringify({name: 'Entre les pages', mimeType: 'application/vnd.google-apps.folder', appProperties: {entreLesPages: 'dossier'}})})).id;
    return driveFolder;
  }
  async function driveUpload(file, {onProgress} = {}) {
    const parent = await driveAppFolder();
    const name = String(file.name || 'Livre').slice(0, 250);
    const type = file.type || driveType({nom: name});
    const boundary = 'entre-les-pages-' + crypto.randomUUID();
    const body = new Blob([
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name, parents: [parent]})}\r\n`,
      `--${boundary}\r\nContent-Type: ${type}\r\n\r\n`, file, `\r\n--${boundary}--`]);
    const url = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size,sha256Checksum';
    for (let attempt = 0; ; attempt++) {
      const token = await driveToken(attempt > 0);
      const result = await new Promise((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open('POST', url);
        request.setRequestHeader('Authorization', 'Bearer ' + token);
        request.setRequestHeader('Content-Type', `multipart/related; boundary=${boundary}`);
        request.upload.onprogress = event => onProgress?.(Math.min(file.size, Math.round(event.loaded * file.size / (event.total || body.size))), file.size);
        request.onload = () => resolve(request);
        request.onerror = () => reject(driveDown(0));
        request.send(body);
      });
      if (result.status === 401 && attempt === 0) continue;
      if (result.status < 200 || result.status >= 300) throw driveDown(result.status);
      const saved = JSON.parse(result.responseText);
      return {lieu: 'google-drive', id: saved.id, nom: saved.name || name, taille: Number(saved.size) || file.size, le: Date.now()};
    }
  }
  // Numéro de version de la bibliothèque : quelques octets, pour éviter de tout retélécharger.
  async function revision() {
    return rpc('elp_revision');
  }
  return {snapshot,changes,submit,documentFile,driveFile,driveList,driveUpload,tidy,coverBlob,revision};
}

// Photo du profil (barre latérale) : rangée dans le stockage sous un nom tiré de l'image ;
// la plus récente est celle affichée, sur tous les appareils.
globalThis.ElpProfilePhoto = {
  async load() {
    const {db, owner} = typeof compteLecture === 'undefined' ? {} : compteLecture;
    if (!db || !owner) return null;
    const bucket = db.storage.from('livres');
    const {data, error} = await bucket.list(owner, {search: 'profile-', limit: 20, sortBy: {column: 'created_at', order: 'desc'}});
    const latest = !error && data?.find(item => item.name.startsWith('profile-'));
    if (!latest) return null;
    if (latest.name.startsWith('profile-none-')) return '';
    const {data: blob, error: failed} = await bucket.download(owner + '/' + latest.name);
    if (failed || !blob) return null;
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  },
  async save(src) {
    const {db, owner} = typeof compteLecture === 'undefined' ? {} : compteLecture;
    if (!db || !owner) return;
    const encoded = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+=*)$/.exec(src);
    if (!encoded) return;
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(src)));
    const path = owner + '/profile-' + [...digest.slice(0, 12)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    const bytes = Uint8Array.from(atob(encoded[2]), char => char.charCodeAt(0));
    const {error} = await db.storage.from('livres').upload(path, new Blob([bytes], {type: encoded[1]}), {contentType: encoded[1], upsert: false});
    if (error && Number(error.statusCode || error.status) !== 409 && error.error !== 'Duplicate') throw error;
  },
  // Retirer la photo : un petit repère « profile-none » plus récent que la dernière photo, pour tous les appareils.
  async remove() {
    const {db, owner} = typeof compteLecture === 'undefined' ? {} : compteLecture;
    if (!db || !owner) return;
    const pixel = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='), char => char.charCodeAt(0));
    const path = owner + '/profile-none-' + Date.now().toString(16) + Math.random().toString(16).slice(2, 8);
    const {error} = await db.storage.from('livres').upload(path, new Blob([pixel], {type: 'image/png'}), {contentType: 'image/png', upsert: false});
    if (error) throw error;
  },
};
