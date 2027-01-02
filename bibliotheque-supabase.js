function createSupabaseLibrary() {
  const {db, owner} = compteLecture;
  const bucket = db.storage.from('livres');
  const documentManifest = 'Entre les pages: document découpé v1\n';
  async function rpc(name, args = {}) {
    const {data, error, status} = await db.rpc(name, args);
    if (error) throw Object.assign(new Error(error.message), {status, code: error.code});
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
  // Images du petit livre (histoire du tome) : gardées en pleine qualité dans le stockage, pas dans la fiche.
  // La fiche ne garde qu'une référence « elp-storage:chemin ». Le petit livre ne montre plus que le récit (8 décembre) :
  // les images ne sont donc plus chargées ; elles restent dans le stockage, avec leur référence dans la fiche.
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
      item.src = STORED + path;
    }
    return copy;
  }
  // Les couvertures ne sont plus téléchargées à chaque synchronisation : seulement celles qui manquent
  // sur l'appareil, une seule fois (coverBlob), puis rangées comme fichiers (storage.js).
  const snapshot = () => rpc('elp_snapshot');
  // Synchro légère : l'appareil donne l'empreinte des fiches qu'il a déjà ; seules les fiches nouvelles
  // ou modifiées reviennent, au lieu de toute la bibliothèque.
  const changes = known => rpc('elp_changes', {known});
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
  const driveCut = 'Google a coupé l’accès à ton Drive. Relie-le pour rouvrir tes livres.';
  // Ouvre la page de connexion de Google dans un nouvel onglet ; le lien ne sert qu'une fois.
  async function driveRelink() {
    const {data, error} = await db.functions.invoke('drive-lecture', {body: {action: 'relier'}});
    if (error || !/^https:\/\/accounts\.google\.com\//.test(data?.url || '')) return false;
    driveAccess = null;
    const tab = window.open(data.url, '_blank');
    if (tab) tab.opener = null; else window.location.assign(data.url);
    return true;
  }
  async function driveToken(renew = false) {
    if (!renew && driveAccess && driveAccess.until > Date.now()) return driveAccess.token;
    const {data, error} = await db.functions.invoke('drive-lecture', {body: {}});
    if (error || !data?.token) {
      const said = await error?.context?.clone?.().json().catch(() => null);
      // Google a retiré l'accès (mot de passe changé, accès supprimé…) : attendre n'y changera rien, il faut relier le Drive.
      if (/invalid_grant|pas relié/.test(said?.error || '')) throw Object.assign(new Error(driveCut), {status: 502, relink: true});
      throw Object.assign(new Error('Ton Google Drive ne répond pas pour le moment.'), {status: error?.context?.status ?? 503});
    }
    driveAccess = {token: data.token, until: Date.now() + Math.max(60, Number(data.expiresIn) || 600) * 1000 - 60000};
    return driveAccess.token;
  }
  async function driveFetch(id, range) {
    for (let attempt = 0, renew = false; ; attempt++) {
      let response;
      try {
        const headers = {Authorization: 'Bearer ' + await driveToken(renew)};
        if (range) headers.Range = range;
        renew = false;
        response = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media`, {headers, cache: 'no-store'});
      } catch (error) {
        // Petite coupure : deux nouveaux essais, après une demi-seconde puis une seconde et demie.
        if (attempt < 2 && navigator.onLine && !(error?.status >= 400)) { await new Promise(resolve => setTimeout(resolve, 500 + attempt * 1000)); continue; }
        throw error;
      }
      if (response.status === 401 && attempt === 0) { renew = true; continue; }
      if (response.ok) return response;
      if (attempt < 2 && (response.status === 429 || response.status >= 500)) { await new Promise(resolve => setTimeout(resolve, 500 + attempt * 1000)); continue; }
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
  // Manga : lu par morceaux à la demande, sans attendre le fichier entier. Des blocs de 256 Ko : la première page
  // arrive sans charger ce qui l'entoure ; 48 Mo gardés en mémoire.
  function rangedFile(size, type, fetchRange) {
    const block = 256 * 1024;
    const blocks = new Map();
    const limit = 192;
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
        while (end + 1 < missing.length && missing[end + 1] === missing[end] + 1 && end - k < 31) end++;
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
      // Charge d'avance, en une seule demande, tout ce qui va être lu.
      warm(start, end) {
        return load(Math.floor(start / block), Math.floor((Math.min(end, size) - 1) / block));
      },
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
        if (last - first >= 128) {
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
    // Copie faite d'avance pendant qu'elle lit autre chose : par morceaux, et la liseuse passe devant.
    if (whole && size > 0 && !onProgress) return {file: await aheadFile(archive.id, size, type), version};
    if (whole || !(size > bookDocument.singleUploadBytes) && !(lazy && size > 0)) {
      const blob = await readBody(await driveFetch(archive.id), size, onProgress, type);
      if (size > 0 && blob.size !== size) throw Error('Le fichier reçu de ton Google Drive est incomplet.');
      return {file: new Blob([blob], {type}), version};
    }
    const file = rangedFile(size, type, async (start, end) => {
      reading++;
      try { return await (await driveFetch(archive.id, `bytes=${start}-${end - 1}`)).blob(); }
      finally { reading--; }
    });
    // Le début et la fin (la table des pages d'un CBZ) servent toujours : demandés ensemble, sans attendre.
    void file.warm(0, 1024).catch(() => {});
    void file.warm(Math.max(0, size - 64 * 1024), size).catch(() => {});
    return {file, version};
  }
  // Livre audio : les petites lectures (la table du ZIP, le début d'une piste) par blocs, une piste entière d'une traite.
  // Un très gros morceau arrive par parts de 8 Mo : une coupure n'oblige pas à tout reprendre.
  function driveSound(archive) {
    const size = Number(archive.taille);
    const fetchRange = async (start, end) => {
      const blob = await (await driveFetch(archive.id, `bytes=${start}-${end - 1}`)).blob();
      if (blob.size !== end - start) throw Error('Une partie du fichier est incomplète.');
      return blob;
    };
    const small = rangedFile(size, '', fetchRange);
    return {size, readBytes: (start, end) => small.readBytes(Math.max(0, start), Math.min(size, end)), async readBlob(start, end, onProgress) {
      const parts = [], piece = 8 * 1024 * 1024, stop = Math.min(size, end);
      if (stop - start <= 4 * piece) return fetchRange(start, stop);
      for (let at = start; at < stop; at += piece) { parts.push(await fetchRange(at, Math.min(stop, at + piece))); onProgress?.(Math.min(stop, at + piece) - start, stop - start); }
      return new Blob(parts);
    }};
  }
  // Un téléchargement d'avance qui coupe garde ce qu'il a déjà reçu : la suite reprend là où il s'est arrêté.
  let reading = 0, ahead = null;
  async function aheadFile(id, size, type) {
    if (ahead?.id !== id || ahead.size !== size) ahead = {id, size, done: 0, parts: []};
    const job = ahead, piece = 4 * 1024 * 1024;
    while (job.done < size) {
      while (reading > 0) await new Promise(resolve => setTimeout(resolve, 250));
      const end = Math.min(size, job.done + piece);
      const blob = await (await driveFetch(id, `bytes=${job.done}-${end - 1}`)).blob();
      if (blob.size !== end - job.done) throw Error('Une partie du fichier est incomplète.');
      job.parts.push(blob);
      job.done = end;
    }
    if (ahead === job) ahead = null;
    return new Blob(job.parts, {type});
  }
  // « Ajouter un livre » depuis le Drive : dossiers et fichiers de livres de la lectrice, hors corbeille.
  const driveApi = 'https://www.googleapis.com/drive/v3/files';
  const driveDown = status => Object.assign(new Error('Ton Google Drive ne répond pas pour le moment.'), {status});
  async function driveJson(url, init = {}) {
    for (let attempt = 0; ; attempt++) {
      let response;
      try {
        response = await fetch(url, {...init, cache: 'no-store', headers: {...init.headers, Authorization: 'Bearer ' + await driveToken(attempt > 0)}});
      } catch (error) { throw error?.relink ? error : driveDown(0); }
      if (response.status === 401 && attempt === 0) continue;
      if (!response.ok) throw driveDown(response.status);
      return response.json();
    }
  }
  // Ce fichier a-t-il quitté le Drive (supprimé, ou à la corbeille) ? Dans le doute, non.
  async function driveGone(id) {
    try { return (await driveJson(`${driveApi}/${encodeURIComponent(id)}?fields=trashed`)).trashed === true; }
    catch (error) { return error.status === 404; }
  }
  async function driveList() {
    const kinds = ['application/vnd.google-apps.folder', 'application/epub+zip', 'application/pdf', 'application/zip', 'application/x-cbz',
      'application/vnd.comicbook+zip', 'application/x-zip-compressed', 'application/octet-stream',
      'application/x-cbr', 'application/vnd.comicbook-rar', 'application/x-rar-compressed', 'application/vnd.rar', 'application/x-rar'];
    // Livres audio : un ZIP de pistes, ou un seul fichier (MP3, M4B, M4A) ; le nom du fichier décide ensuite (drive-ajout.js).
    const q = `trashed=false and 'me' in owners and (${kinds.map(kind => `mimeType='${kind}'`).join(' or ')} or mimeType contains 'audio/' or mimeType='video/mp4')`;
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
  const driveFolders = {};
  async function ownFolder(mark, name, parent) {
    if (driveFolders[mark]) return driveFolders[mark];
    const q = `trashed=false and mimeType='application/vnd.google-apps.folder' and appProperties has { key='entreLesPages' and value='${mark}' }`;
    const found = await driveJson(`${driveApi}?${new URLSearchParams({q, fields: 'files(id)', pageSize: '1'})}`);
    driveFolders[mark] = found.files?.[0]?.id || (await driveJson(`${driveApi}?fields=id`, {method: 'POST', headers: {'Content-Type': 'application/json; charset=UTF-8'},
      body: JSON.stringify({name, mimeType: 'application/vnd.google-apps.folder', appProperties: {entreLesPages: mark}, ...(parent ? {parents: [parent]} : {})})})).id;
    return driveFolders[mark];
  }
  const driveAppFolder = () => ownFolder('dossier', 'Entre les pages');
  async function driveUpload(file, {onProgress} = {}) {
    const saved = await driveSend(file, {parents: [await driveAppFolder()]}, onProgress);
    return {lieu: 'google-drive', id: saved.id, nom: saved.name || String(file.name || 'Livre').slice(0, 250), taille: Number(saved.size) || file.size, le: Date.now()};
  }
  // Copies de secours (copie-secours.js) : leur propre dossier, reconnues par une marque ; l'app ne touche qu'aux siennes.
  async function driveCopies() {
    const q = "trashed=false and appProperties has { key='entreLesPages' and value='copie' }";
    const params = new URLSearchParams({q, fields: 'files(id,name,size,createdTime,appProperties)', orderBy: 'createdTime desc', pageSize: '100'});
    return (await driveJson(`${driveApi}?${params}`)).files || [];
  }
  async function driveSaveCopy(blob, name, details) {
    const parent = await ownFolder('copies', 'Copies de secours', await driveAppFolder());
    return driveSend(new File([blob], name, {type: blob.type}), {parents: [parent], appProperties: {...details, entreLesPages: 'copie'}});
  }
  // Mise à la corbeille du Drive, vidée par Google après 30 jours.
  const driveTrashCopy = id => driveJson(`${driveApi}/${encodeURIComponent(id)}?fields=id`, {method: 'PATCH',
    headers: {'Content-Type': 'application/json; charset=UTF-8'}, body: JSON.stringify({trashed: true})});
  async function driveSend(file, details, onProgress) {
    const name = String(file.name || 'Livre').slice(0, 250);
    const type = file.type || driveType({nom: name});
    const boundary = 'entre-les-pages-' + crypto.randomUUID();
    const body = new Blob([
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name, ...details})}\r\n`,
      `--${boundary}\r\nContent-Type: ${type}\r\n\r\n`, file, `\r\n--${boundary}--`]);
    const url = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size,createdTime,sha256Checksum';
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
      return JSON.parse(result.responseText);
    }
  }
  // Numéro de version de la bibliothèque : quelques octets, pour éviter de tout retélécharger.
  async function revision() {
    return rpc('elp_revision');
  }
  return {snapshot,changes,submit,documentFile,driveReady:driveToken,driveRelink,driveFile,driveSound,driveList,driveGone,driveUpload,driveCopies,driveSaveCopy,driveTrashCopy,tidy,coverBlob,revision};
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
