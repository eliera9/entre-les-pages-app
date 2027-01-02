/* Couvertures : rangées comme fichiers (Blob) dans la réserve « covers », pas en texte dans les fiches.
   Les fiches gardent seulement « coverKey » ; à l'affichage, coverData devient une adresse blob: courte.
   Clé = chemin du fichier sur le serveur (immuable) ou « local:… » pour une couverture pas encore envoyée. */
const ElpCovers = globalThis.ElpCovers ||= (() => {
  const byKey = new Map();
  const byUrl = new Map();
  return {
    url(key, blob) {
      const known = byKey.get(key);
      if (known) return known.url;
      if (!(blob instanceof Blob)) return undefined;
      const url = URL.createObjectURL(blob);
      byKey.set(key, {url, blob});
      byUrl.set(url, key);
      return url;
    },
    known: key => byKey.get(key)?.url,
    keyOf: url => byUrl.get(url),
    blobOf: url => byKey.get(byUrl.get(url))?.blob,
    isUrl: value => typeof value === 'string' && value.startsWith('blob:'),
  };
})();
function coverBytesFromData(data) {
  const match = /^data:([^;,]*)(;base64)?,([\s\S]*)$/.exec(data);
  if (!match) return null;
  const type = match[1] || 'image/png';
  const text = match[2] ? atob(match[3]) : decodeURIComponent(match[3]);
  const bytes = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index++) bytes[index] = text.charCodeAt(index) & 255;
  return {type, bytes, blob: new Blob([bytes], {type})};
}
// Valeur rangée dans « covers » : le fichier tel quel, ou ses octets quand le navigateur refuse
// les fichiers dans sa base (Safari en navigation privée).
function coverFromStore(value) {
  if (value instanceof Blob) return value;
  if (value && value.bytes) return new Blob([value.bytes], {type: value.type || 'image/png'});
  return null;
}

// Deux appareils qui changent la même fiche (lot 3, 22 déc.) : on compare ce que l'appareil connaissait avant (base),
// ce qu'elle vient de changer (mine) et ce qui est rangé maintenant (theirs). Seul ce qu'elle a changé est remplacé.
const ElpFusion = globalThis.ElpFusion ||= (() => {
  const plain = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Blob);
  // Comparaison sans tenir compte de l'ordre des champs (le serveur les range autrement) ; un champ vide = pas de champ.
  function print(value) {
    if (Array.isArray(value)) return '[' + value.map(print).join(',') + ']';
    if (!plain(value)) return JSON.stringify(value ?? null);
    return '{' + Object.keys(value).filter(key => value[key] !== undefined && value[key] !== null).sort()
      .map(key => JSON.stringify(key) + ':' + print(value[key])).join(',') + '}';
  }
  const same = (a, b) => a === b || print(a) === print(b);
  const simple = list => list.every(item => item === null || typeof item !== 'object');
  const named = list => list.every(item => plain(item) && typeof item.id === 'string') && new Set(list.map(item => item.id)).size === list.length;
  // Listes : on garde ce qu'elle a mis, on ajoute ce qui est arrivé d'ailleurs, on retire ce qui a été retiré ailleurs.
  function lists(base, mine, theirs, mineWins, key) {
    const before = new Map(base.map(item => [key(item), item])), now = new Map(theirs.map(item => [key(item), item]));
    const own = new Set(mine.map(key)), result = [];
    for (const item of mine) {
      const id = key(item), known = before.has(id);
      if (known && !now.has(id) && same(item, before.get(id))) continue;
      result.push(now.has(id) ? merge(before.get(id), item, now.get(id), mineWins) : item);
    }
    for (const item of theirs) if (!own.has(key(item)) && !before.has(key(item))) result.push(item);
    return result;
  }
  // Ces champs se lisent d'un bloc : une date ou une page ne se compose pas d'un jour d'ici et d'un mois de là-bas.
  const whole = new Set(['readingPosition', 'readingStart', 'readingEnd', 'readingHistory', 'readingJournal', 'range',
    // Livre audio : ses pistes, et l'endroit de la voix (une piste d'ici et une seconde de là-bas ne vont pas ensemble).
    'audio', 'place']);
  function mergeField(name, base, mine, theirs, mineWins = true) {
    if (!whole.has(name)) return merge(base, mine, theirs, mineWins);
    return same(theirs, base) ? mine : same(mine, base) ? theirs : mineWins ? mine : theirs;
  }
  function merge(base, mine, theirs, mineWins = true) {
    if (same(mine, theirs) || same(theirs, base)) return mine;
    if (same(mine, base)) return theirs;
    if (plain(mine) && plain(theirs)) {
      const before = plain(base) ? base : {}, result = {};
      for (const key of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
        const value = mergeField(key, before[key], mine[key], theirs[key], mineWins);
        if (value !== undefined) result[key] = value;
      }
      return result;
    }
    if (Array.isArray(mine) && Array.isArray(theirs)) {
      const before = Array.isArray(base) ? base : [];
      if ([before, mine, theirs].every(simple)) return lists(before, mine, theirs, mineWins, item => JSON.stringify(item));
      if ([before, mine, theirs].every(named)) return lists(before, mine, theirs, mineWins, item => item.id);
    }
    return mineWins ? mine : theirs;
  }
  // Ce qu'il faut envoyer pour passer de « from » à « to » : le serveur fusionne champ par champ, null retire un champ.
  function difference(from, to) {
    if (!plain(from) || !plain(to)) return to ?? null;
    const patch = {};
    for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) if (!same(from[key], to[key])) patch[key] = difference(from[key], to[key]);
    return patch;
  }
  // Annotations d'un chapitre : celles d'avant qui n'ont pas d'identifiant en reçoivent un, le même partout (reader.js).
  function annotations(key, entry) {
    if (!plain(entry)) return entry;
    const copy = structuredClone(entry);
    [...(copy.annotations || []), ...(copy.placement || []), ...(copy.note ? [copy.note] : [])]
      .forEach((item, index) => { if (item && typeof item === 'object') item.id ??= 'legacy-' + key + '-' + index; });
    return copy;
  }
  return {same, merge, mergeField, difference, annotations};
})();

function createLibraryStorage(databaseName = 'app-lecture', sync = false) {
  const retryDelays = [120, 360];
  const transientErrors = new Set(['AbortError', 'InvalidStateError', 'UnknownError']);
  let database;
  let opening;
  let openedOnce = false;
  let writeQueue = Promise.resolve();
  let coverMode;

  function open() {
    if (database) return Promise.resolve(database);
    if (opening) return opening;
    opening = new Promise((resolve, reject) => {
      const indexedDb = globalThis.indexedDB;
      if (!indexedDb) throw new DOMException('Le stockage de ce navigateur est indisponible.', 'NotSupportedError');
      const request = indexedDb.open(databaseName, 2);
      let settled = false;
      let blocked = false;
      const deadline = setTimeout(() => {
        fail(new DOMException('L’ouverture du stockage a pris trop de temps.', blocked ? 'StorageBlockedError' : 'TimeoutError'));
      }, 5000);

      function finish() {
        settled = true;
        clearTimeout(deadline);
      }

      function fail(error) {
        if (settled) return;
        finish();
        reject(error);
      }

      request.onblocked = () => { blocked = true; };
      request.onupgradeneeded = () => {
        if (settled || openedOnce) {
          request.transaction.abort();
          fail(new DOMException('Le stockage a été réinitialisé pendant l’ouverture de la bibliothèque.', 'StorageResetError'));
          return;
        }
        const db = request.result;
        if (!db.objectStoreNames.contains('books')) db.createObjectStore('books', {keyPath: 'id'});
        for (const name of ['documents', 'preferences', 'covers']) if (!db.objectStoreNames.contains(name)) db.createObjectStore(name);
      };
      request.onsuccess = () => {
        const db = request.result;
        if (settled) {
          db.close();
          return;
        }
        const ready = () => {
          finish();
          database = db;
          openedOnce = true;
          db.onclose = () => { if (database === db) database = undefined; };
          db.onversionchange = () => {
            if (database === db) database = undefined;
            db.close();
          };
          resolve(db);
        };
        if (coverMode) { ready(); return; }
        // Le navigateur accepte-t-il de ranger des fichiers dans sa base ? Sinon, les octets.
        try {
          const probe = db.transaction(['covers'], 'readwrite');
          probe.objectStore('covers').put(new Blob(['x'], {type: 'text/plain'}), '__essai');
          probe.oncomplete = () => {
            coverMode = 'blob';
            try { db.transaction(['covers'], 'readwrite').objectStore('covers').delete('__essai'); } catch {}
            ready();
          };
          probe.onabort = () => { coverMode = 'bytes'; ready(); };
        } catch {
          coverMode = 'bytes';
          ready();
        }
      };
      request.onerror = () => fail(request.error);
    }).finally(() => { opening = undefined; });
    return opening;
  }

  function runTransaction(db, stores, mode, operation) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(stores, mode);
      let failure;
      let requestError;
      let result;
      tx.onabort = () => reject(failure || tx.error || requestError || new Error('L’opération a été interrompue.'));
      tx.onerror = event => { requestError ||= event.target.error; };
      tx.oncomplete = () => resolve(result);
      try {
        result = operation(tx);
      } catch (error) {
        failure = error;
        tx.abort();
      }
    });
  }

  async function attemptTransaction(stores, mode, operation) {
    for (let attempt = 0; ; attempt += 1) {
      let db;
      let readResult;
      try {
        db = await open();
        readResult = await runTransaction(db, stores, mode, operation);
      } catch (error) {
        if (db && database === db && ['InvalidStateError', 'UnknownError'].includes(error?.name)) {
          database = undefined;
          db.close();
        }
        if (!transientErrors.has(error?.name) || attempt === retryDelays.length) throw error;
        await new Promise(resolve => setTimeout(resolve, retryDelays[attempt]));
        continue;
      }
      return typeof readResult === 'function' ? readResult() : undefined;
    }
  }

  function transaction(stores, mode, operation) {
    const pending = writeQueue.then(() => attemptTransaction(stores, mode, operation));
    if (mode === 'readwrite') writeQueue = pending.catch(() => {});
    return pending;
  }

  const preferencesKey = 'library-sync-outbox';
  const offlineKey = 'library-sync-offline-document';
  const revisionKey = 'library-sync-revision';
  const asideKey = 'library-sync-aside';
  const pendingFileKey = id => `library-sync-file:${id}`;
  const cachedFileKey = entry => entry.key ?? entry.id;
  // Fichiers gardés sur l'appareil, un par livre : livres en cours, en tête de pile, et le dernier ouvert.
  const keptKey = 'library-kept-documents';
  const keptFileKey = id => `library-kept-file:${id}`;
  const withJournal = stores => sync ? [...new Set([...stores, 'preferences'])] : stores;

  function removeCachedDocument(tx, ids) {
    const preferences = tx.objectStore('preferences');
    const cached = preferences.get(offlineKey);
    cached.onsuccess = () => {
      if (!ids.has(cached.result?.id)) return;
      tx.objectStore('documents').delete(cachedFileKey(cached.result));
      preferences.delete(offlineKey);
    };
    const kept = preferences.get(keptKey);
    kept.onsuccess = () => {
      const next = {...(kept.result || {})};
      const removed = Object.keys(next).filter(id => ids.has(id));
      if (!removed.length) return;
      for (const id of removed) {
        delete next[id];
        tx.objectStore('documents').delete(keptFileKey(id));
      }
      preferences.put(next, keptKey);
    };
  }

  const readingKeys = new Set(['readingPosition', 'lastReadingAt', 'progress', 'chapter', 'updatedAt']);
  const onlyReading = value => Object.keys(value || {}).every(name => readingKeys.has(name));
  function record(tx, change, file) {
    const preferences = tx.objectStore('preferences');
    const lookup = preferences.get(preferencesKey);
    lookup.onsuccess = () => {
      let pending = lookup.result ?? [];
      // Réglages : un seul envoi en attente, qui regroupe tous les changements pas encore partis.
      if (change.type === 'preferences') {
        const earlier = pending.filter(op => op.type === 'preferences');
        pending = pending.filter(op => op.type !== 'preferences');
        change = {...change, value: Object.assign({}, ...earlier.map(op => op.value), change.value),
          base: Object.assign({}, change.base, ...earlier.slice().reverse().map(op => Object.fromEntries(Object.keys(op.value).map(key => [key, op.base ? op.base[key] : null]))))};
      }
      // Pages tournées d'un même livre : un seul envoi en attente, avec la dernière (la première base et leurs dates restent connues).
      if (change.type === 'patch' && change.readingBase !== undefined && onlyReading(change.value)) {
        const others = pending.filter(op => op.id === change.id);
        const earlier = others.slice(others.findLastIndex(op => !(op.type === 'patch' && op.readingBase !== undefined && onlyReading(op.value))) + 1);
        if (earlier.length) {
          pending = pending.filter(op => !earlier.includes(op));
          change = {...change, value: Object.assign({}, ...earlier.map(op => op.value), change.value),
            readingBase: Math.min(change.readingBase, ...earlier.map(op => op.readingBase)),
            readingOwn: earlier.flatMap(op => [...(op.readingOwn || []), Number(op.value.lastReadingAt)]).slice(-40)};
        }
      }
      if (change.type === 'delete' || change.type === 'remove-selection') {
        const removed = new Set(change.type === 'delete' ? [change.id] : change.value.books);
        pending = pending.filter(op => {
          if (!removed.has(op.id) || !['book', 'patch', 'migration', 'delete'].includes(op.type)) return true;
          if (op.hasFile) tx.objectStore('documents').delete(pendingFileKey(op.requestId));
          return false;
        });
      }
      if (file) tx.objectStore('documents').put(file, pendingFileKey(change.requestId));
      preferences.put([...pending, change], preferencesKey);
    };
  }

  // Fiche à enregistrer sans couverture en texte : une nouvelle image (data:) est rangée dans « covers »
  // sous une clé « local:… » ; une adresse blob: connue garde sa clé ; une adresse https ou '' retire la clé.
  const convertedCovers = new Map();
  function storeCover(next, covers, previous) {
    const stored = {...next};
    const value = next?.coverData;
    if (ElpCovers.isUrl(value)) {
      const key = ElpCovers.keyOf(value);
      if (key) stored.coverKey = key;
      delete stored.coverData;
    } else if (typeof value === 'string' && value.startsWith('data:image/') && convertedCovers.has(value)) {
      // Image déjà rangée pendant cette session (ancienne couverture en texte encore en mémoire dans l'app).
      stored.coverKey = convertedCovers.get(value);
      delete stored.coverData;
    } else if (typeof value === 'string' && value.startsWith('data:image/')) {
      const parsed = coverBytesFromData(value);
      if (parsed) {
        const blob = parsed.blob;
        // Même image que la fiche à l'ancien format : rangée sous le chemin du serveur, rien à renvoyer.
        const legacy = previous?.coverData === value;
        const key = legacy && previous.coverPath ? previous.coverPath : 'local:' + crypto.randomUUID();
        if (legacy) convertedCovers.set(value, key);
        covers.put(coverMode === 'blob' ? blob : {type: parsed.type, bytes: parsed.bytes.buffer}, key);
        ElpCovers.url(key, blob);
        stored.coverKey = key;
        delete stored.coverData;
      }
    } else if (next && Object.hasOwn(next, 'coverData')) delete stored.coverKey;
    return stored;
  }
  // Fiche pour l'app : la couverture redevient une adresse d'affichage.
  function withCover(record) {
    if (!record?.coverKey) return record;
    const url = ElpCovers.known(record.coverKey);
    return url ? {...record, coverData: url} : record;
  }
  // Ce qui part au serveur : jamais d'adresse blob: ; la clé suffit, l'image est retrouvée à l'envoi.
  function journalCover(value, stored, previous, cover) {
    const sent = {...value};
    delete sent.coverKey;
    if (ElpCovers.isUrl(sent.coverData) || (typeof sent.coverData === 'string' && sent.coverData.startsWith('data:image/') && stored.coverKey)) delete sent.coverData;
    const unchanged = previous && (previous.coverKey === stored.coverKey || (typeof cover === 'string' && previous.coverData === cover));
    if (stored.coverKey && !unchanged) sent.coverKey = stored.coverKey;
    return sent;
  }
  // Lecture des couvertures rangées pour une liste de fiches, dans la même transaction.
  function readCovers(tx, records) {
    const covers = tx.objectStore('covers');
    for (const record of records) {
      const key = record?.coverKey;
      if (!key || ElpCovers.known(key)) continue;
      const request = covers.get(key);
      request.onsuccess = () => {
        const blob = coverFromStore(request.result);
        if (blob) ElpCovers.url(key, blob);
        else missing.add(key);
      };
    }
  }
  // Clés de couverture introuvables sur l'appareil : la synchronisation les retélécharge.
  const missing = new Set();

  // Conversion unique des fiches à l'ancien format (couverture en texte) : une fiche à la fois,
  // quand l'app est au repos, sans rien envoyer au serveur.
  let migrating = false;
  function scheduleCoverMigration() {
    if (migrating) return;
    migrating = true;
    const step = () => transaction(['books', 'covers'], 'readwrite', tx => {
      const store = tx.objectStore('books');
      const cursor = store.openCursor();
      let done = true;
      cursor.onsuccess = () => {
        const current = cursor.result;
        if (!current) return;
        const book = current.value;
        if (typeof book.coverData === 'string' && book.coverData.startsWith('data:image/')) {
          const stored = storeCover(book, tx.objectStore('covers'), book);
          current.update(stored);
          done = false;
          return;
        }
        current.continue();
      };
      return () => done;
    }).then(done => {
      if (done) { migrating = false; return; }
      if (globalThis.requestIdleCallback) requestIdleCallback(() => step(), {timeout: 2000});
      else setTimeout(step, 60);
    }).catch(() => { migrating = false; });
    setTimeout(step, 1200);
  }

  // Ce que l'appareil avait avant, pour les champs envoyés (library-sync.js, rebase). Les couvertures ont leur propre chemin.
  const baseOf = (value, previous) => Object.fromEntries(Object.keys(value).filter(key => key !== 'updatedAt' && !key.startsWith('cover'))
    .map(key => [key, previous?.[key]]));

  function changedBookFields(previous, updated) {
    return Object.fromEntries(Object.entries(updated).filter(([key, value]) => key !== 'id' &&
      JSON.stringify(value) !== JSON.stringify(previous[key])));
  }

  return {
    load() {
      return transaction(['books', 'preferences', 'covers'], 'readonly', tx => {
        const books = tx.objectStore('books').getAll();
        books.onsuccess = () => readCovers(tx, books.result);
        const preferences = tx.objectStore('preferences').get('library');
        const folders = tx.objectStore('preferences').get('folders');
        const revision = tx.objectStore('preferences').get(revisionKey);
        return () => {
          if (books.result.some(book => typeof book.coverData === 'string' && book.coverData.startsWith('data:image/'))) scheduleCoverMigration();
          return {books: books.result.map(withCover), preferences: preferences.result || {}, folders: folders.result || [], revision: revision.result};
        };
      });
    },
    putBook(book, file, folderId, migrating = false) {
      const stores = withJournal(file ? ['books', 'documents', 'covers'] : ['books', 'covers']);
      const requestId = sync ? crypto.randomUUID() : null;
      return transaction(stores, 'readwrite', tx => {
        const books = tx.objectStore('books');
        const lookup = books.get(book.id);
        let updated;
        lookup.onsuccess = () => {
          const ids = new Set([...(lookup.result?.folderIds ?? []), ...(book.folderIds ?? [])]);
          if (folderId) ids.add(folderId);
          updated = ids.size ? {...book, folderIds: [...ids]} : book;
          if (file && sync) updated = {...updated, hasDocument: true, documentRevision: requestId};
          const cover = updated.coverData;
          updated = storeCover(updated, tx.objectStore('covers'), lookup.result);
          books.put(updated);
          if (sync) {
            const type = migrating ? 'migration' : lookup.result ? 'patch' : 'book';
            const value = journalCover(type === 'patch' ? changedBookFields(lookup.result, updated) : updated, updated, type === 'patch' ? lookup.result : null, cover);
            if (file || Object.keys(value).length) {
              record(tx, {requestId, type, id: book.id, value, hasFile: Boolean(file), legacyFile: migrating && Boolean(file),
                ...(type === 'patch' ? {base: baseOf(value, lookup.result)} : {})}, migrating ? undefined : file);
            }
          } else if (file) tx.objectStore('documents').put(file, book.id);
        };
        return () => withCover(updated);
      });
    },
    getBook(id) {
      return transaction(['books', 'covers'], 'readonly', tx => {
        const book = tx.objectStore('books').get(id);
        book.onsuccess = () => readCovers(tx, [book.result]);
        return () => withCover(book.result);
      });
    },
    getCover(key) {
      return transaction(['covers'], 'readonly', tx => {
        const request = tx.objectStore('covers').get(key);
        return () => coverFromStore(request.result);
      });
    },
    missingCoverKeys() {
      return [...missing];
    },
    // Couvertures du serveur pas encore rangées sur l'appareil.
    missingCovers(keys) {
      return transaction(['covers'], 'readonly', tx => {
        const request = tx.objectStore('covers').getAllKeys();
        return () => { const have = new Set(request.result); return keys.filter(key => !have.has(key)); };
      });
    },
    async putCover(key, blob) {
      await open();
      const value = coverMode === 'blob' ? blob : {type: blob.type, bytes: await blob.arrayBuffer()};
      return transaction(['covers'], 'readwrite', tx => {
        tx.objectStore('covers').put(value, key);
        return () => { missing.delete(key); return ElpCovers.url(key, blob); };
      });
    },
    getDocument(id) {
      return transaction(['documents'], 'readonly', tx => {
        const file = tx.objectStore('documents').get(id);
        return () => file.result;
      });
    },
    // seen : ce que l'écran affichait pour ces champs (formulaire ouvert, liseuse). Si l'autre appareil a changé la fiche
    // entre-temps, seul ce qu'elle a vraiment modifié est remplacé.
    patchBook(id, changes, seen = null) {
      const requestId = sync ? crypto.randomUUID() : null;
      return transaction(withJournal(['books', 'covers']), 'readwrite', tx => {
        const store = tx.objectStore('books');
        const lookup = store.get(id);
        let updated;
        lookup.onsuccess = () => {
          if (!lookup.result) { tx.abort(); return; }
          const previous = lookup.result;
          changes = {...changes};
          for (const key of Object.keys(seen || {})) {
            if (!(key in changes)) continue;
            if (key !== 'readerAnnotations') { changes[key] = ElpFusion.mergeField(key, seen[key], changes[key], previous[key]); continue; }
            changes[key] = Object.fromEntries(Object.entries(changes[key]).map(([chapter, entry]) => [chapter, ElpFusion.merge(
              ElpFusion.annotations(chapter, seen[key]?.[chapter]), ElpFusion.annotations(chapter, entry), ElpFusion.annotations(chapter, previous[key]?.[chapter]))]));
          }
          updated = {...previous, ...changes, updatedAt: Date.now()};
          if (changes.bookmarkMap) {
            updated.bookmarkMap = {...previous.bookmarkMap, ...changes.bookmarkMap};
            for (const key of Object.keys(updated.bookmarkMap)) if (!updated.bookmarkMap[key]) delete updated.bookmarkMap[key];
          }
          for (const key of ['readerAnnotations', 'readerReperes']) {
            if (changes[key]) updated[key] = {...previous[key], ...changes[key]};
          }
          const cover = updated.coverData;
          updated = storeCover(updated, tx.objectStore('covers'), previous);
          store.put(updated);
          if (!sync) return;
          // Seuls les champs vraiment différents partent : une fiche enregistrée sans rien toucher n'efface plus rien ailleurs.
          const maps = ['readerAnnotations', 'readerReperes', 'bookmarkMap'];
          const reading = changes.readingPosition && changes.lastReadingAt;
          const sent = Object.fromEntries(Object.entries(changes).filter(([key, value]) => key !== 'updatedAt' && value !== undefined &&
            (maps.includes(key) || reading && readingKeys.has(key) || !ElpFusion.same(value, previous[key]))));
          const value = journalCover(sent, updated, previous, cover);
          if (!Object.keys(value).length) return;
          const base = baseOf(value, previous);
          for (const key of maps) if (base[key]) base[key] = Object.fromEntries(Object.keys(value[key]).map(part => [part, base[key][part]]));
          // readingBase : la lecture que cet appareil connaissait avant celle-ci (library-sync.js, settleReadings).
          record(tx, {requestId, type: 'patch', id, value: {...value, updatedAt: updated.updatedAt}, ...(onlyReading(value) ? {} : {base}),
            ...(reading ? {readingBase: Math.max(Number(previous.lastReadingAt) || 0, Number(previous.finishedAt) || 0)} : {})});
        };
        return () => withCover(updated);
      });
    },
    removeBook(id) {
      const requestId = sync ? crypto.randomUUID() : null;
      return transaction(withJournal(['books', 'documents']), 'readwrite', tx => {
        tx.objectStore('books').delete(id);
        tx.objectStore('documents').delete(id);
        if (sync) {
          removeCachedDocument(tx, new Set([id]));
          record(tx, {requestId, type: 'delete', id});
        }
      });
    },
    removeSelection(selection, requestId = sync ? crypto.randomUUID() : null) {
      const removedBooks = new Set(selection.books);
      const removedFolders = new Set(selection.folders);
      return transaction(['books', 'documents', 'preferences'], 'readwrite', tx => {
        const books = tx.objectStore('books');
        const documents = tx.objectStore('documents');
        const preferences = tx.objectStore('preferences');
        const existingFolders = preferences.get('folders');
        const existingBooks = books.getAll();
        removeCachedDocument(tx, removedBooks);
        let library;
        existingBooks.onsuccess = () => {
          const folders = existingFolders.result ?? [];
          // Every nested folder is removed together with its selected ancestor.
          let size;
          do {
            size = removedFolders.size;
            for (const folder of folders) if (removedFolders.has(folder.parent)) removedFolders.add(folder.id);
          } while (size !== removedFolders.size);
          const remainingFolders = folders.filter(folder => !removedFolders.has(folder.id));
          const remainingBooks = [];
          for (const book of existingBooks.result) {
            if (removedBooks.has(book.id)) {
              books.delete(book.id);
              documents.delete(book.id);
              continue;
            }
            const ids = book.folderIds?.filter(id => !removedFolders.has(id));
            const kept = ids?.length !== book.folderIds?.length ? {...book, folderIds: ids} : book;
            if (kept !== book) books.put(kept);
            remainingBooks.push(kept);
          }
          preferences.put(remainingFolders, 'folders');
          if (sync) record(tx, {requestId, type: 'remove-selection', id: requestId, value: selection});
          library = {books: remainingBooks.map(withCover), folders: remainingFolders};
        };
        return () => library;
      });
    },
    createFolder(folder) {
      const requestId = sync ? crypto.randomUUID() : null;
      return transaction(['preferences'], 'readwrite', tx => {
        const preferences = tx.objectStore('preferences');
        const lookup = preferences.get('folders');
        let result;
        lookup.onsuccess = () => {
          const folders = lookup.result || [];
          const taken = folders.some(item => item.parent === folder.parent && item.nameKey === folder.nameKey);
          if (!taken) {
            const entry = {...folder, artIndex: folders.length};
            folders.push(entry);
            preferences.put(folders, 'folders');
            if (sync) record(tx, {requestId, type: 'folder', id: folder.id, value: entry});
          }
          result = {folders, created: !taken};
        };
        return () => result;
      });
    },
    renameFolder(id, name, nameKey) {
      const requestId = sync ? crypto.randomUUID() : null;
      return transaction(['preferences'], 'readwrite', tx => {
        const preferences = tx.objectStore('preferences');
        const lookup = preferences.get('folders');
        let result;
        lookup.onsuccess = () => {
          const folders = lookup.result ?? [];
          const index = folders.findIndex(folder => folder.id === id);
          const folder = folders[index];
          if (!folder) { result = {outcome: 'missing', folders}; return; }
          if (folders.some(item => item.id !== id && item.parent === folder.parent && item.nameKey === nameKey)) {
            result = {outcome: 'duplicate', folders};
            return;
          }
          folders[index] = {...folder, name, nameKey};
          preferences.put(folders, 'folders');
          if (sync) record(tx, {requestId, type: 'folder-rename', id, value: {name, nameKey}});
          result = {folders};
        };
        return () => result;
      });
    },
    moveBook(id, from, to) {
      const requestId = sync ? crypto.randomUUID() : null;
      return transaction(['books', 'preferences'], 'readwrite', tx => {
        const books = tx.objectStore('books');
        const book = books.get(id);
        const folders = tx.objectStore('preferences').get('folders');
        let result;
        function move() {
          if (book.readyState !== 'done' || folders.readyState !== 'done') return;
          if (!book.result || (to && !(folders.result ?? []).some(folder => folder.id === to))) {
            result = {outcome: 'missing'};
            return;
          }
          const ids = new Set(book.result.folderIds ?? []);
          if (from && !ids.has(from) && (!to || !ids.has(to))) {
            result = {outcome: 'moved'};
            return;
          }
          if (from) ids.delete(from);
          if (to) ids.add(to);
          const updated = {...book.result, folderIds: [...ids]};
          books.put(updated);
          if (sync) record(tx, {requestId, type: 'book-move', id, value: {from, to}});
          result = {book: withCover(updated)};
        }
        book.onsuccess = folders.onsuccess = move;
        return () => result;
      });
    },
    // Réglages : rangés sur l'appareil ; ceux qui changent partent aussi au serveur (sauf ceux propres à l'appareil).
    // seen : ce que l'app avait en mémoire ; une série ou un défi arrivé entre-temps de l'autre appareil reste en place.
    putPreferences(patch, localOnly = [], seen = null) {
      return transaction(withJournal(['preferences']), 'readwrite', tx => {
        const store = tx.objectStore('preferences');
        const lookup = store.get('library');
        lookup.onsuccess = () => {
          const current = lookup.result || {};
          const shared = {}, base = {};
          patch = {...patch};
          for (const [key, value] of Object.entries(patch)) {
            if (seen && key in seen) patch[key] = ElpFusion.merge(seen[key], value, current[key]);
            if (localOnly.includes(key) || JSON.stringify(current[key]) === JSON.stringify(patch[key])) continue;
            shared[key] = patch[key];
            base[key] = current[key];
          }
          store.put({...current, ...patch}, 'library');
          if (sync && Object.keys(shared).length) record(tx, structuredClone({requestId: crypto.randomUUID(), type: 'preferences', id: 'preferences', value: shared, base}));
        };
      });
    },
    // Première fois avec le partage des réglages : tous ceux de l'appareil partent au serveur.
    sharePreferences(localOnly = []) {
      return transaction(withJournal(['preferences']), 'readwrite', tx => {
        const lookup = tx.objectStore('preferences').get('library');
        lookup.onsuccess = () => {
          const shared = Object.fromEntries(Object.entries(lookup.result || {}).filter(([key]) => !localOnly.includes(key)));
          if (sync && Object.keys(shared).length) record(tx, {requestId: crypto.randomUUID(), type: 'preferences', id: 'preferences', value: structuredClone(shared)});
        };
      });
    },
    // Tout ce que l'appareil a, dans un seul état, pour la copie de secours (sans les images ni ce qui est propre à l'appareil).
    backupContents() {
      return transaction(['books', 'preferences'], 'readonly', tx => {
        const books = tx.objectStore('books').getAll();
        const preferences = tx.objectStore('preferences');
        const [library, folders, revision, waiting] = ['library', 'folders', revisionKey, preferencesKey].map(name => preferences.get(name));
        return () => ({
          books: books.result.map(({coverKey, coverData, ...book}) => typeof coverData === 'string' && coverData.startsWith('https://') ? {...book, coverData} : book),
          preferences: library.result || {}, folders: folders.result || [], revision: revision.result, waiting: waiting.result?.length || 0,
        });
      });
    },
    // Changement refusé par le serveur : sorti de la file pour ne pas bloquer les suivants, et gardé sur l'appareil.
    setAside(ids, reason, title = '') {
      return transaction(['preferences'], 'readwrite', tx => {
        const store = tx.objectStore('preferences');
        const waiting = store.get(preferencesKey), aside = store.get(asideKey);
        aside.onsuccess = () => {
          const pending = waiting.result ?? [], moved = pending.filter(op => ids.includes(op.requestId));
          store.put(pending.filter(op => !ids.includes(op.requestId)), preferencesKey);
          store.put([...(aside.result ?? []), ...moved.map(operation => ({operation, reason, title, at: Date.now()}))], asideKey);
        };
      });
    },
    aside() {
      return transaction(['preferences'], 'readonly', tx => {
        const request = tx.objectStore('preferences').get(asideKey);
        return () => request.result ?? [];
      });
    },
    // retry : les changements mis de côté repartent ; sinon ils sont oubliés, avec leur fichier.
    clearAside(retry) {
      return transaction(['preferences', 'documents'], 'readwrite', tx => {
        const store = tx.objectStore('preferences');
        const waiting = store.get(preferencesKey), aside = store.get(asideKey);
        aside.onsuccess = () => {
          const operations = (aside.result ?? []).map(item => item.operation);
          if (retry) store.put([...operations, ...(waiting.result ?? [])], preferencesKey);
          else for (const operation of operations) if (operation.hasFile) tx.objectStore('documents').delete(pendingFileKey(operation.requestId));
          store.delete(asideKey);
        };
      });
    },
    loadMetadata(key) {
      return transaction(['preferences'], 'readonly', tx => {
        const request = tx.objectStore('preferences').get(key);
        return () => request.result;
      });
    },
    putMetadata(key, value) {
      return transaction(['preferences'], 'readwrite', tx => { tx.objectStore('preferences').put(value, key); });
    },
    pending() {
      return transaction(['preferences'], 'readonly', tx => {
        const request = tx.objectStore('preferences').get(preferencesKey);
        return () => request.result ?? [];
      });
    },
    pendingFile(requestId) {
      return transaction(['documents'], 'readonly', tx => {
        const request = tx.objectStore('documents').get(pendingFileKey(requestId));
        return () => request.result;
      });
    },
    acknowledge(requestId, revision, keepDocument = false) {
      return transaction(['preferences', 'documents'], 'readwrite', tx => {
        const preferences = tx.objectStore('preferences');
        const documents = tx.objectStore('documents');
        const request = preferences.get(preferencesKey);
        const current = preferences.get(revisionKey);
        request.onsuccess = () => {
          const pending = request.result ?? [];
          const operation = pending.find(op => op.requestId === requestId);
          if (!operation) return;
          preferences.put(pending.filter(op => op.requestId !== requestId), preferencesKey);
          const key = pendingFileKey(requestId);
          if (keepDocument && operation.hasFile) {
            // Le fichier déjà stocké devient la copie hors ligne dans la même transaction.
            const cached = preferences.get(offlineKey);
            cached.onsuccess = () => {
              if (cached.result && cachedFileKey(cached.result) !== key) documents.delete(cachedFileKey(cached.result));
              preferences.put({id: operation.id, revision: requestId, key}, offlineKey);
            };
          } else {
            documents.delete(key);
          }
        };
        current.onsuccess = () => preferences.put(Math.max(current.result ?? 0, revision), revisionKey);
      });
    },
    cachedDocument(id, revision) {
      return transaction(['documents', 'preferences'], 'readonly', tx => {
        const current = tx.objectStore('preferences').get(offlineKey);
        let file;
        current.onsuccess = () => {
          if (current.result?.id === id && current.result.revision === revision) {
            file = tx.objectStore('documents').get(cachedFileKey(current.result));
          }
        };
        return () => file?.result;
      });
    },
    keptDocument(id, revision) {
      return transaction(['documents', 'preferences'], 'readonly', tx => {
        const kept = tx.objectStore('preferences').get(keptKey);
        let file;
        kept.onsuccess = () => {
          if (revision && kept.result?.[id]?.revision === revision) file = tx.objectStore('documents').get(keptFileKey(id));
        };
        return () => file?.result;
      });
    },
    keptDocuments() {
      return transaction(['preferences'], 'readonly', tx => {
        const kept = tx.objectStore('preferences').get(keptKey);
        return () => kept.result || {};
      });
    },
    keepDocument(id, revision, file, details = {}) {
      return transaction(['documents', 'preferences'], 'readwrite', tx => {
        const preferences = tx.objectStore('preferences');
        const kept = preferences.get(keptKey);
        kept.onsuccess = () => {
          tx.objectStore('documents').put(file, keptFileKey(id));
          preferences.put({...(kept.result || {}), [id]: {...details, revision, size: file.size, savedAt: Date.now()}}, keptKey);
        };
      });
    },
    touchDocument(id, details = {}) {
      return transaction(['preferences'], 'readwrite', tx => {
        const preferences = tx.objectStore('preferences');
        const kept = preferences.get(keptKey);
        kept.onsuccess = () => {
          if (!kept.result?.[id]) return;
          preferences.put({...kept.result, [id]: {...kept.result[id], ...details}}, keptKey);
        };
      });
    },
    dropDocuments(ids) {
      return transaction(['documents', 'preferences'], 'readwrite', tx => removeCachedDocument(tx, new Set(ids)));
    },
    // État léger des livres, pour choisir les fichiers à garder sans relire les couvertures.
    documentStates() {
      return transaction(['books'], 'readonly', tx => {
        const books = tx.objectStore('books').getAll();
        return () => books.result.map(({id, status, readingPriority, hasDocument, documentRevision, archive, saga, series, scanChapter}) =>
          ({id, status, readingPriority, hasDocument, documentRevision, archive, saga, series, scanChapter}));
      });
    },
    cacheDocument(id, revision, file) {
      return transaction(['documents', 'preferences'], 'readwrite', tx => {
        const preferences = tx.objectStore('preferences');
        const documents = tx.objectStore('documents');
        const current = preferences.get(offlineKey);
        current.onsuccess = () => {
          if (current.result && cachedFileKey(current.result) !== id) documents.delete(cachedFileKey(current.result));
          documents.put(file, id);
          preferences.put({id, revision}, offlineKey);
        };
      });
    },
    // changed : les fiches vraiment reçues du serveur ; les autres sont déjà sur l'appareil et ne sont pas réécrites.
    applyRemote({books, folders, revision, preferences: remotePreferences, changed = null}) {
      return transaction(['books', 'preferences', 'documents', 'covers'], 'readwrite', tx => {
        const preferences = tx.objectStore('preferences');
        const pending = preferences.get(preferencesKey);
        const currentRevision = preferences.get(revisionKey);
        const cached = preferences.get(offlineKey);
        let applied = false;
        currentRevision.onsuccess = () => {
          if (pending.result?.length || (currentRevision.result ?? 0) > revision) return;
          const store = tx.objectStore('books');
          if (changed) {
            const wanted = new Set(books.map(book => book.id));
            const present = store.getAllKeys();
            present.onsuccess = () => { for (const id of present.result) if (!wanted.has(id)) store.delete(id); };
          } else store.clear();
          const kept = new Set();
          for (const book of books) {
            if (changed && !changed.has(book.id)) {
              const key = book.coverPath || book.coverKey;
              if (key) kept.add(key);
              continue;
            }
            const stored = {...book};
            delete stored.coverKey;
            if (stored.coverPath) {
              stored.coverKey = stored.coverPath;
              if (typeof stored.coverData === 'string' && (stored.coverData.startsWith('data:image/') || ElpCovers.isUrl(stored.coverData))) delete stored.coverData;
              kept.add(stored.coverKey);
            }
            store.put(stored);
          }
          // Couvertures qui ne servent plus à aucune fiche : retirées de l'appareil.
          const covers = tx.objectStore('covers');
          const keys = covers.getAllKeys();
          keys.onsuccess = () => { for (const key of keys.result) if (!kept.has(key)) covers.delete(key); };
          preferences.put(folders, 'folders');
          preferences.put(revision, revisionKey);
          // Réglages venus du serveur (changés sur un autre appareil) : ils remplacent ceux de l'appareil.
          if (remotePreferences && typeof remotePreferences === 'object' && !Array.isArray(remotePreferences) && Object.keys(remotePreferences).length) {
            const local = preferences.get('library');
            local.onsuccess = () => preferences.put({...(local.result || {}), ...remotePreferences}, 'library');
          }
          cached.onsuccess = () => {
            const current = cached.result;
            if (current && !books.some(book => book.id === current.id && book.documentRevision === current.revision)) {
              tx.objectStore('documents').delete(cachedFileKey(current));
              preferences.delete(offlineKey);
            }
          };
          applied = true;
        };
        return () => applied;
      });
    },
  };
}
