function createReadingStorage(excludedBooks) {
  const accountKey = 'entre-les-pages-library-account';
  const backend = createSupabaseLibrary();
  const identity = compteLecture.owner;
  const listeners = new Set();
  const networkUnavailable = error => !navigator.onLine || error?.name === 'TypeError' || error?.name === 'AbortError';
  // Serveur injoignable ou qui refuse (forfait dépassé, panne, trop de demandes) : la synchro attend, sans rien oublier.
  const serverDown = error => Boolean(error?.unavailable) || [0, 402, 408, 425, 429].includes(error?.status) || error?.status >= 500;
  let restingUntil = 0;
  let checkedAt = 0;   // dernière fois où cet appareil était à jour avec le serveur (voir freshen)
  let device;
  let account;
  let initial;
  let lastSnapshot;
  let remoteOnly;
  let syncing;
  let timer;
  let suspended = false;
  // Réglages propres à chaque appareil : jamais envoyés. Tous les autres sont les mêmes partout.
  const LOCAL_ONLY = ['activeLibraryTab'];
  let preferencesChecked = false;
  let documentsChecked = false;
  const backup = typeof createLibraryBackup === 'function' ? createLibraryBackup({backend, getDevice: () => remoteOnly ? null : device,
    allowed: () => navigator.onLine && !suspended && !compteLecture.deviceOnly && !document.hidden}) : null;

  function remember(value) {
    try {
      if (value) localStorage.setItem(accountKey, value);
      else localStorage.removeItem(accountKey);
    } catch { /* Browser settings may disallow local storage. */ }
  }

  function remembered() {
    try {
      const value = localStorage.getItem(accountKey);
      return /^[a-f\d]{64}$/.test(value ?? '') ? value : null;
    } catch { return null; }
  }

  function checked(value) {
    if (!/^[a-f\d]{64}$/.test(value?.account ?? '') || !Number.isSafeInteger(value.revision) || !Array.isArray(value.books) || !Array.isArray(value.folders)) {
      throw new Error('Réponse de la bibliothèque indisponible.');
    }
    return value;
  }

  // Synchro légère (elp_changes) : l'appareil donne l'empreinte de chaque fiche qu'il a déjà et ne reçoit
  // que les fiches nouvelles ou modifiées. Si le serveur ne la connaît pas encore, retour à la bibliothèque complète.
  const hashesKey = 'library-sync-hashes';
  let lightSync = true;
  async function legacySnapshot() {
    return checked(await backend.snapshot());
  }
  async function lightChanges(known) {
    if (!lightSync || typeof backend.changes !== 'function') return null;
    try {
      const value = await backend.changes(known);
      if (!/^[a-f\d]{64}$/.test(value?.account ?? '') || !Number.isSafeInteger(value.revision) || !Array.isArray(value.books) ||
          !value.hashes || typeof value.hashes !== 'object' || !Array.isArray(value.removed)) {
        throw new Error('Réponse de la bibliothèque indisponible.');
      }
      return value;
    } catch (error) {
      if (error?.status !== 404) throw error;
      lightSync = false;
      return null;
    }
  }

  // Bibliothèque complète : pour un appareil qui n'a encore rien.
  async function snapshot() {
    const value = await lightChanges({books: {}, parts: {}});
    if (!value) return legacySnapshot();
    return checked({...value, folders: value.folders ?? [], preferences: value.preferences ?? {}});
  }

  // Ce qui a changé depuis la dernière synchro, ajouté à ce que l'appareil a déjà : le résultat a la même forme
  // que la bibliothèque complète, pour être rangé de la même façon.
  async function pull({withPreferences = false} = {}) {
    if (!device || remoteOnly || !account || !lightSync) return snapshot();
    const [library, saved] = await Promise.all([device.load(), device.loadMetadata(hashesKey).catch(() => null)]);
    const same = saved?.account === account;
    const onDevice = new Set(library.books.map(book => book.id));
    const books = {};
    if (same && saved.books && typeof saved.books === 'object') {
      for (const [id, hash] of Object.entries(saved.books)) if (onDevice.has(id) && typeof hash === 'string') books[id] = hash;
    }
    const parts = {};
    if (same && !withPreferences && typeof saved.parts?.preferences === 'string') parts.preferences = saved.parts.preferences;
    if (same && library.folders?.length && typeof saved.parts?.folders === 'string') parts.folders = saved.parts.folders;
    const value = await lightChanges({books, parts});
    if (!value) return legacySnapshot();
    const removed = new Set(value.removed);
    const changed = new Set(value.books.map(book => book.id));
    const kept = library.books.filter(book => books[book.id] && !removed.has(book.id) && !changed.has(book.id));
    const hashes = Object.fromEntries(Object.entries(books).filter(([id]) => !removed.has(id) && !changed.has(id)));
    return checked({
      account: value.account,
      revision: value.revision,
      books: [...kept, ...value.books],
      changed,
      late: changed.size + removed.size,
      folders: value.folders ?? library.folders ?? [],
      preferences: value.preferences ?? null,
      hashes: {...hashes, ...value.hashes},
      parts: value.parts,
    });
  }

  // Empreintes de ce que l'appareil vient de ranger : la prochaine synchro ne demandera que la suite.
  async function rememberHashes(remote, target = device) {
    if (!target || !remote?.hashes || !remote.parts) return;
    await target.putMetadata(hashesKey, {account: remote.account, books: remote.hashes, parts: remote.parts}).catch(() => {});
  }

  function notify(mode, library) {
    for (const listener of listeners) listener(mode, library);
  }

  async function connect(remote) {
    if (account && account !== remote.account) {
      remember(null);
      suspended = true;
      window.location.reload();
      throw new Error('La session de la bibliothèque a changé.');
    }
    if (account && device) return;
    const nextDevice = createLibraryStorage(`app-lecture-${remote.account}`, true);
    account = remote.account;
    remember(account);
    try {
      await ensureCovers(nextDevice, remote);
      if (await nextDevice.applyRemote(remote)) await rememberHashes(remote, nextDevice);
    } catch {
      remoteOnly = await withCoverUrls(remote);
      device = undefined;
      return;
    }
    remoteOnly = undefined;
    device = nextDevice;

  }

  async function matchingDeviceAccount() {
    const previous = remembered();
    if (!previous || !identity) return null;
    // Lecture sans connexion : la bibliothèque de l'appareil a déjà été vérifiée à l'ouverture.
    if (compteLecture.deviceOnly) return previous;
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity));
    const current = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2,'0')).join('');
    return current === previous ? previous : null;
  }

  // Avant le lot 2, les dessins des petits livres étaient rangés en texte dans les fiches de l'appareil (environ 36 Mo).
  // Ces fiches sont redemandées une fois au serveur, qui garde les dessins à part ; la fiche n'en a plus que l'adresse.
  async function dropInlineRecaps(target, library) {
    const inline = recap => [recap?.illustrations?.left, recap?.illustrations?.right, recap?.moment?.art, recap?.quote?.art,
      ...(Array.isArray(recap?.characters) ? recap.characters : [])].some(item => typeof item?.src === 'string' && item.src.startsWith('data:'));
    const ids = library.books.filter(book => inline(book.tomeRecap)).map(book => book.id);
    if (!ids.length) return false;
    const saved = await target.loadMetadata(hashesKey).catch(() => null);
    if (!saved?.books) return false;
    for (const id of ids) delete saved.books[id];
    await target.putMetadata(hashesKey, saved).catch(() => {});
    return true;
  }

  async function open() {
    const cachedAccount = await matchingDeviceAccount();
    if (cachedAccount) {
      try {
        const cachedDevice = createLibraryStorage('app-lecture-' + cachedAccount, true);
        const cachedLibrary = await cachedDevice.load();
        if (Number.isSafeInteger(cachedLibrary.revision)) {
          account = cachedAccount;
          device = cachedDevice;
          lastSnapshot = await dropInlineRecaps(cachedDevice, cachedLibrary) ? -1 : cachedLibrary.revision;
          verifiedAt = await cachedDevice.loadMetadata('library-verified-at').catch(() => 0);
          if (navigator.onLine) schedule();
          setTimeout(healCovers, 1500);
          return cachedLibrary;
        }
      } catch { /* The remote snapshot remains available when device storage fails. */ }
    }
    let remote;
    if (navigator.onLine) {
      try { remote = await snapshot(); } catch (error) {
        if (error.status === 401 && remembered()) {
          remember(null);
          throw error;
        }
      }
    }
    if (remote) await connect(remote);
    else {
      if (!cachedAccount) throw new Error('Connecte cet appareil une première fois avec Internet.');
      account = cachedAccount;
      device = createLibraryStorage('app-lecture-' + account, true);
    }
    const library = remoteOnly ? {...remoteOnly, preferences: remoteOnly.preferences ?? {}} : await device.load();
    lastSnapshot = library.revision;
    if (remote || navigator.onLine) schedule();
    return library;
  }

  function load() {
    initial ??= open().catch(error => {
      initial = null;
      throw error;
    });
    return initial;
  }

  function schedule(delay = 160) {
    if (suspended) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      // Une synchro se termine : ce changement, arrivé trop tard pour elle, part juste après (sinon il attendait le suivant).
      if (syncing) void syncing.finally(() => { if (!timer) schedule(0); });
      else void synchronize();
      timer = undefined;
    }, delay);
  }

  // Une fois par jour, toute la bibliothèque est comparée à celle du serveur (empreintes seulement).
  let verifiedAt = 0;
  async function rememberVerified() {
    verifiedAt = Date.now();
    await device?.putMetadata('library-verified-at', verifiedAt).catch(() => {});
  }
  let readingTimer, readingSince = 0;
  function scheduleReading() {
    if (suspended) return;
    readingSince ||= Date.now();
    clearTimeout(readingTimer);
    readingTimer = setTimeout(sendReading, Math.max(0, Math.min(4000, readingSince + 20000 - Date.now())));
  }
  function sendReading() {
    clearTimeout(readingTimer);
    readingTimer = undefined;
    readingSince = 0;
    void synchronize();
  }

  // known : la version du serveur sur laquelle ce changement s'appuie. Si l'autre appareil a écrit entre-temps, le serveur
  // ne prend rien (supabase/deux-appareils.sql) : on relit, on repose le changement, on renvoie.
  async function submit(operation, file, onProgress, known) {
    const guarded = Number.isSafeInteger(known) && !file && (operation.type === 'patch' || operation.type === 'preferences');
    const saved = await backend.submit(guarded ? {...operation, known} : operation, file, onProgress);
    if (saved?.stale) throw staleError();
    return saved;
  }
  const staleError = () => Object.assign(new Error('La bibliothèque a changé sur un autre appareil.'), {stale: true});

  // Avant d'envoyer, ce qu'elle a changé est reposé sur ce que le serveur a maintenant (lot 3) : un avis, une série ou une
  // annotation écrits sur l'autre appareil restent. « server » garde l'état du serveur au fil des envois (rien = inchangé).
  const mergedPreferences = ['mangaSeries', 'succes', 'hiddenTags', 'yearGoals', 'filterNames'];
  const readingFields = ['readingPosition', 'lastReadingAt', 'progress', 'chapter', 'status', 'readingStart', 'readingEnd', 'finishedAt',
    'finishDateUnknown', 'readingHistory', 'readingPriority'];
  function rebase(operation, server) {
    const base = operation.base ?? (operation.type === 'preferences' ? {} : null);   // réglages en attente d'avant le lot 3
    if (!base) return operation;
    const {merge, mergeField, same, difference, annotations} = ElpFusion;
    const value = {...operation.value};
    if (operation.type === 'preferences') {
      const theirs = server?.preferences;
      for (const key of Object.keys(value)) {
        if (!theirs || !(key in theirs)) continue;
        if (mergedPreferences.includes(key)) value[key] = merge(base[key], value[key], theirs[key]);
        // L'appareil n'avait pas encore ce réglage (données effacées par le navigateur) : celui du serveur reste.
        else if (key in base && base[key] === undefined) delete value[key];
      }
      return {...operation, value};
    }
    if (operation.type !== 'patch') return operation;
    const theirs = server?.books.get(operation.id);
    const latest = !(Number(theirs?.updatedAt) > Number(value.updatedAt));
    if (!latest) delete value.updatedAt;
    // Le statut, les dates et la page vont ensemble : si l'autre appareil a changé le statut après elle, le sien reste entier.
    const page = Number.isFinite(operation.readingBase);   // page tournée : déjà réglée par settleReadings
    if (theirs && !latest && !page && 'status' in base && !same(theirs.status, base.status)) for (const key of readingFields) delete value[key];
    for (const key of Object.keys(base)) {
      if (!(key in value) || page && readingFields.includes(key) || key === 'readerReperes' || key === 'bookmarkMap') continue;
      if (key === 'readerAnnotations') {
        const chapters = Object.entries(value[key] || {}).map(([chapter, entry]) => {
          const before = annotations(chapter, base[key]?.[chapter]), now = theirs ? annotations(chapter, theirs[key]?.[chapter]) : before;
          return [chapter, difference(now, merge(before, annotations(chapter, entry), now, latest))];
        }).filter(([, entry]) => entry === null || Object.keys(entry).length);
        if (chapters.length) value[key] = Object.fromEntries(chapters);
        else delete value[key];
        continue;
      }
      const now = theirs ? theirs[key] : base[key], next = mergeField(key, base[key], value[key], now, latest);
      if (same(next, now)) delete value[key];
      else value[key] = key === 'readingPosition' ? next : difference(now, next);
    }
    return {...operation, value};
  }
  // Envoi accepté : l'état connu du serveur avance, pour le changement suivant de la même file.
  function advance(server, {type, id, value}, revision) {
    if (server) server.revision = revision;
    if (type === 'preferences' && server?.preferences) server.preferences = {...server.preferences, ...value};
    if (type === 'patch' && server?.books.has(id)) server.books.set(id, applied(server.books.get(id), value));
  }
  // Même règle que le serveur (elp.merge_patch) : champ par champ, null retire, la position est remplacée d'un bloc.
  function applied(target, patch) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return patch;
    const result = target && typeof target === 'object' && !Array.isArray(target) ? {...target} : {};
    for (const [key, value] of Object.entries(patch)) {
      if (value === null) delete result[key];
      else if (value !== undefined) result[key] = key === 'readingPosition' ? value : applied(result[key], value);
    }
    return result;
  }

  // Refus définitif : le serveur a compris la demande et n'en veut pas (donnée invalide, trop grosse). Une panne, une
  // coupure ou une session expirée n'en sont pas : là, on attend et on réessaie comme avant.
  const refused = error => !serverDown(error) && (error?.status === 413 || ['413', '415'].includes(String(error?.statusCode)) ||
    error?.status >= 400 && error.status < 500 && /^2[23]/.test(String(error.code || '')));
  const refusals = new Map();
  // Un envoi refusé deux fois de suite est mis de côté, avec ceux qui en dépendent ; la suite de la file part.
  async function deliver(operation, attempt) {
    try {
      const result = await attempt(operation);
      refusals.delete(operation.requestId);
      return result;
    } catch (error) {
      if (!refused(error)) throw error;
      if (/^Couverture indisponible/.test(error.message) && operation.value && !operation.value.coverBlob) {
        // Couverture disparue du serveur : l'image gardée sur l'appareil est renvoyée ; sans elle, la fiche part quand même.
        const {coverKey, coverPath, ...value} = operation.value;
        const blob = await device.getCover(coverKey || coverPath).catch(() => null);
        if (blob) value.coverBlob = blob;
        return deliver({...operation, value}, attempt);
      }
      const times = (refusals.get(operation.requestId) || 0) + 1;
      refusals.set(operation.requestId, times);
      if (times < 2) throw error;
      const created = operation.type === 'book' || operation.type === 'migration' || operation.type === 'folder';
      const ids = (await device.pending()).filter(item => item.requestId === operation.requestId || created && item.id === operation.id).map(item => item.requestId);
      const title = operation.value?.title || operation.value?.name || (await device.getBook(operation.id).catch(() => null))?.title || '';
      await device.setAside(ids, error.message, title);
      await forgetHashes([operation]);   // la fiche de l'appareil redevient celle du serveur ; le changement refusé est à part
      notify('aside');
      return undefined;
    }
  }

  async function send(waiting, server) {
    let operation = rebase(waiting, server);
    const file = operation.hasFile ? await device.pendingFile(operation.requestId) : undefined;
    if (operation.hasFile && !file) {
      if (!(await device.pending()).some(item => item.requestId === operation.requestId)) return;
      // Le fichier n'est plus sur l'appareil : la fiche part sans lui, au lieu de tout bloquer.
      operation = {...operation, hasFile: false};
    }
    const {readingBase, readingOwn, base, ...change} = await withCoverFile(operation);
    const saved = await submit(change, file, undefined, server?.revision);
    const upToDate = !server || !saved.again && saved.revision === server.revision + 1;
    advance(server, operation, saved.revision);
    await acknowledged(operation, saved, file?.size > bookDocument.singleUploadBytes);
    // Envoi enregistré, mais l'autre appareil a écrit avant (ou une réponse s'était perdue) : on relit avant d'envoyer la suite.
    if (!upToDate) throw staleError();
    return saved.outcome;
  }

  // Le numéro de version de l'appareil n'avance que s'il n'a rien manqué : sinon, app fermée avant la réception,
  // il se croirait à jour sans les livres ajoutés ailleurs.
  async function acknowledged(operation, answer, keepDocument = false) {
    const next = !answer.again && answer.revision === lastSnapshot + 1;
    if (next) lastSnapshot = answer.revision;
    await device.acknowledge(operation.requestId, Math.max(0, Number(lastSnapshot) || 0), keepDocument);
    return next;
  }

  // Changements simples (page lue, note, statut, réglage) alors que rien n'a bougé sur le serveur : ils partent seuls,
  // sans relire ni réécrire toute la bibliothèque. Rend false s'il faut quand même une synchro complète.
  const heavyFields = ['coverData', 'coverKey', 'coverPath', 'folderIds', 'tomeRecap'];
  const simple = operation => operation.type === 'preferences' ||
    (operation.type === 'patch' && !operation.hasFile && !heavyFields.some(name => Object.hasOwn(operation.value || {}, name)));
  // Ces fiches changent sur le serveur : elles seront redemandées à la prochaine synchro complète.
  async function forgetHashes(operations) {
    const saved = await device.loadMetadata(hashesKey).catch(() => null);
    if (saved?.account !== account || !saved.books) return false;
    for (const {type, id} of operations) {
      if (type !== 'preferences') delete saved.books[id];
      else if (saved.parts) delete saved.parts.preferences;
    }
    await device.putMetadata(hashesKey, saved);
    return true;
  }
  async function sendAlone(waiting) {
    if (!await forgetHashes(waiting)) return false;
    for (const operation of waiting) {
      if (suspended) return true;
      if (!(await device.pending()).some(item => item.requestId === operation.requestId)) continue;
      const contiguous = await deliver(operation, async item => {
        const {readingBase, readingOwn, base, ...change} = rebase(item);
        return acknowledged(item, await submit(change, undefined, undefined, lastSnapshot));
      }).catch(error => { if (error.stale) return false; throw error; });
      if (!contiguous) return false;   // un autre appareil a écrit entre-temps, ou ce changement a été mis de côté
    }
    return true;
  }

  // Le même livre lu sur deux appareils depuis la dernière synchro : la lecture la plus récente gagne ; si cet appareil
  // était en retard quand elle a tourné la page, c'est la page la plus avancée. Le reste de la fiche part toujours.
  const readingOnly = value => Object.keys(value || {}).every(name => ['readingPosition', 'lastReadingAt', 'progress', 'chapter', 'updatedAt'].includes(name));
  const keptReadings = new Map();   // livre → lecture de l'autre appareil déjà gardée, jusqu'à ce que l'appareil la reçoive
  const finishedReading = book => book?.status === 'Terminé' || book?.status === 'Lu';
  function settleReadings(pending, remote) {
    const settled = new Map(), mine = new Map();
    for (const operation of pending) {
      if (operation.type !== 'patch' || !operation.value?.readingPosition || !operation.value.lastReadingAt || !Number.isFinite(operation.readingBase)) continue;
      if (!mine.has(operation.id)) mine.set(operation.id, {base: Infinity, own: new Set(), operations: []});
      const reading = mine.get(operation.id);
      reading.base = Math.min(reading.base, operation.readingBase);
      for (const at of [...(operation.readingOwn || []), operation.value.lastReadingAt]) reading.own.add(Number(at));
      reading.operations.push(operation);
    }
    if (!mine.size) return settled;
    const theirs = new Map(remote.books.filter(book => mine.has(book.id) && (!remote.changed || remote.changed.has(book.id))).map(book => [book.id, book]));
    for (const [id, {base, own, operations}] of mine) {
      const book = theirs.get(id), at = Math.max(Number(book?.lastReadingAt) || 0, finishedReading(book) ? Number(book.finishedAt) || 0 : 0);
      // Rien lu ailleurs depuis : la page de cet appareil part telle quelle.
      if (!at || own.has(at) || (at <= base && keptReadings.get(id) !== at)) continue;
      for (const operation of operations) {
        const value = operation.value;
        if (finishedReading(value) && !finishedReading(book)) continue;
        const further = finishedReading(book) || (Number(book.readingPosition?.percent) || 0) > (Number(value.readingPosition.percent) || 0);
        if (Number(value.lastReadingAt) > at && !further) continue;
        settled.set(operation.requestId, {...operation, value: Object.fromEntries(Object.entries(value).filter(([field]) => !readingFields.includes(field)))});
        keptReadings.set(id, at);
      }
    }
    return settled;
  }

  // Une nouvelle couverture est rangée sur l'appareil sous une clé « local:… » : on retrouve l'image pour l'envoyer.
  async function withCoverFile(operation) {
    const key = operation.value?.coverKey;
    if (typeof key !== 'string' || !key.startsWith('local:')) return operation;
    const value = {...operation.value};
    const blob = await device.getCover(key);
    if (blob) value.coverBlob = blob;
    else delete value.coverKey;
    return {...operation, value};
  }

  // Couvertures des livres du serveur qui manquent sur l'appareil : téléchargées une seule fois, puis rangées.
  // Une couverture absente du serveur est laissée de côté : elle ne doit pas empêcher la bibliothèque d'arriver.
  async function ensureCovers(target, remote) {
    const gone = error => error?.status === 404 || String(error?.statusCode) === '404';
    const paths = [...new Set(remote.books.map(book => book.coverPath).filter(Boolean))];
    const missing = await target.missingCovers(paths);
    for (let index = 0; index < missing.length; index += 4) {
      await Promise.all(missing.slice(index, index + 4).map(async path => {
        const blob = await backend.coverBlob(path).catch(error => { if (gone(error)) return null; throw error; });
        if (blob) await target.putCover(path, blob);
      }));
    }
  }

  // Filet de sécurité : une fiche dont la couverture manque sur l'appareil la retrouve sur le serveur.
  let healing;
  function healCovers() {
    if (!device || !navigator.onLine || healing) return;
    const keys = device.missingCoverKeys().filter(key => !key.startsWith('local:'));
    if (!keys.length) return;
    healing = (async () => {
      for (const key of keys) {
        try { await device.putCover(key, await backend.coverBlob(key)); } catch { /* Nouvel essai à la prochaine synchronisation. */ }
      }
      notify('synced', await device.load());
    })().finally(() => { healing = undefined; });
  }

  // Sans stockage sur l'appareil : les couvertures sont affichées depuis la mémoire.
  async function withCoverUrls(remote) {
    await Promise.all(remote.books.map(async book => {
      if (!book.coverPath) return;
      try { book.coverData = ElpCovers.known(book.coverPath) || ElpCovers.url(book.coverPath, await backend.coverBlob(book.coverPath)); } catch {}
    }));
    return remote;
  }

  function synchronize({force = false} = {}) {
    if ((!device && !remoteOnly) || suspended) return Promise.resolve();
    if (!navigator.onLine) {
      notify('offline');
      return Promise.resolve();
    }
    // Lecture sans connexion, ou serveur qui vient de refuser : pas de demande pour rien.
    if (compteLecture.deviceOnly) {
      notify('unavailable');
      return Promise.resolve();
    }
    if (!force && Date.now() < restingUntil) return Promise.resolve();
    syncing ??= (async () => {
      // Rien à envoyer : on demande d'abord le numéro de version (quelques octets) ;
      // s'il a changé, seules les fiches modifiées sont téléchargées (synchro légère).
      // Une fois par ouverture, tant que les réglages n'ont jamais été partagés : la bibliothèque complète est relue.
      const shareCheck = !preferencesChecked && device && !(await device.loadMetadata('preferences-shared').catch(() => true));
      const waiting = device && account && !remoteOnly && !shareCheck ? await device.pending() : null;
      const verified = Date.now() - (Number(verifiedAt) || 0) < 864e5;
      if (verified && waiting?.every(simple)) {
        const current = await backend.revision().catch(() => null);
        if (Number.isSafeInteger(current) && current === lastSnapshot && (!waiting.length || await sendAlone(waiting))) {
          if (waiting.length && (await device.pending()).length) schedule();
          restingUntil = 0;
          checkedAt = Date.now();
          notify('synced');
          backup?.soon();
          healCovers();
          if (!documentsChecked) { documentsChecked = true; void tidyDocuments(); }
          return;
        }
      }
      const before = lastSnapshot;
      let remote = await pull({withPreferences: shareCheck});
      await connect(remote);
      if (remoteOnly) {
        remoteOnly = await withCoverUrls(remote);
        notify('online-only', {...remote, preferences: remote.preferences ?? {}});
        return;
      }
      // Premier passage avec le partage des réglages : si le serveur n'en a encore aucun, ceux de l'appareil partent.
      if (!preferencesChecked) preferencesChecked = remote.preferences && typeof remote.preferences === 'object' ? 'now' : true;
      if (preferencesChecked === 'now') {
        preferencesChecked = true;
        if (!Object.keys(remote.preferences).length) {
          const legacy = await device.loadMetadata('reader-profile').catch(() => null);
          const local = await device.loadMetadata('library').catch(() => null);
          if (legacy && !local?.readerProfile) await device.putPreferences({readerProfile: legacy}, LOCAL_ONLY);
          await device.sharePreferences(LOCAL_ONLY);
        }
        await device.putMetadata('preferences-shared', true).catch(() => {});
      }

      const pending = await device.pending();
      if (!pending.length && lastSnapshot === remote.revision && !remote.late) {
        checkedAt = Date.now();
        await rememberVerified();
        notify('synced');
        backup?.soon();
        healCovers();
        if (!documentsChecked) { documentsChecked = true; void tidyDocuments(); }
        return;
      }
      let arrangementConflict = false;
      const settled = settleReadings(pending, remote);
      const server = {revision: remote.revision, preferences: remote.preferences || null,
        books: new Map(remote.books.filter(book => !remote.changed || remote.changed.has(book.id)).map(book => [book.id, book]))};
      for (const operation of pending) {
        if (suspended) return;
        if ((await device.pending()).some(item => item.requestId === operation.requestId) && await deliver(settled.get(operation.requestId) ?? operation, item => send(item, server))) {
          arrangementConflict = true;
        }
      }
      if (pending.length) { remote = await pull(); void backend.tidy().catch(() => {}); }
      if (remote.account !== account) throw Object.assign(new Error('La session a changé.'), {status: 401, otherAccount: true});
      await ensureCovers(device, remote);
      const applied = await device.applyRemote(remote);
      if (!applied) { schedule(); return; }
      await rememberHashes(remote);
      restingUntil = 0;
      checkedAt = Date.now();
      keptReadings.clear();
      await rememberVerified();
      const changed = before !== remote.revision || Boolean(remote.late);
      lastSnapshot = remote.revision;
      notify('synced', changed ? await device.load() : undefined);
      backup?.soon();
      if (arrangementConflict) notify('arrangement-conflict');
      if (changed || !documentsChecked) { documentsChecked = true; void tidyDocuments(); }
    })().catch(error => {
      if (error.stale) { schedule(60); return; }
      const down = serverDown(error);
      // Une session refusée une fois ne fait pas oublier la bibliothèque de l'appareil : seul un autre compte le fait.
      if (error.status === 401 && error.otherAccount) remember(null);
      notify(networkUnavailable(error) ? 'offline' : down ? 'unavailable' : 'pending');
      // Serveur indisponible : nouvel essai dans une minute, pas toutes les 12 secondes.
      if (down) restingUntil = Date.now() + 60000;
      if (navigator.onLine && !error.otherAccount) schedule(down || error.status === 401 ? 60000 : 12000);
    }).finally(() => { syncing = undefined; });
    return syncing;
  }

  async function writeOnline(method, args, onProgress) {
    const call = (type, id, value, file) => submit({type, id, value, requestId: crypto.randomUUID(), hasFile: Boolean(file)}, file);
    const [item, data, folderId] = args;
    if (method === 'renameFolder' || method === 'moveBook') {
      const rename = method === 'renameFolder';
      const result = await call(rename ? 'folder-rename' : 'book-move', item,
        rename ? {name: data, nameKey: folderId} : {from: data, to: folderId});
      remoteOnly = await withCoverUrls(await snapshot());
      const updated = rename ? {folders: remoteOnly.folders} : {book: remoteOnly.books.find(book => book.id === item)};
      return {...updated, outcome: result.outcome};
    }
    if (method === 'createFolder') {
      if (remoteOnly.folders.some(folder => folder.parent === item.parent && folder.nameKey === item.nameKey)) {
        return {created: false, folders: remoteOnly.folders};
      }
      await call('folder', item.id, {...item, artIndex: remoteOnly.folders.length});
      remoteOnly = await withCoverUrls(await snapshot());
      return {created: remoteOnly.folders.some(folder => folder.id === item.id), folders: remoteOnly.folders};
    }
    if (method === 'removeSelection') {
      await submit({type: 'remove-selection', id: data, value: item, requestId: data});
      remoteOnly = await withCoverUrls(await snapshot());
      return remoteOnly;
    }
    if (method === 'removeBook') {
      await call('delete', item);
      remoteOnly = await withCoverUrls(await snapshot());
      return;
    }
    const id = method === 'putBook' ? item.id : item;
    const existing = remoteOnly.books.find(book => book.id === id);
    if (method === 'putBook') {
      await uploadBook(item, data, folderId, existing, onProgress);
    } else {
      if (!existing) throw new Error('Ce livre est indisponible.');
      await call('patch', id, {...data, updatedAt: Date.now()});
    }
    remoteOnly = await withCoverUrls(await snapshot());
    const saved = remoteOnly.books.find(book => book.id === id);
    if (!saved) throw new Error('Ce livre est indisponible.');
    return saved;
  }

  function uploadBook(book, file, folderId, existing, onProgress) {
    const folders = new Set([...(existing?.folderIds ?? []), ...(book.folderIds ?? [])]);
    if (folderId) folders.add(folderId);
    return submit({type: existing ? 'patch' : 'book', id: book.id, requestId: crypto.randomUUID(),
      value: {...book, folderIds: [...folders]}, hasFile: Boolean(file)}, file, onProgress);
  }

  async function saveLargeBookOnline([book, file, folderId], quotaError, onProgress) {
    await synchronize();
    if (!device || (await device.pending()).length) throw quotaError;
    const before = await snapshot();
    if (before.account !== account) throw new Error('La session de la bibliothèque a changé.');
    await uploadBook(book, file, folderId, before.books.find(item => item.id === book.id), onProgress);
    const remote = await pull();
    if (remote.account !== account) throw new Error('La session de la bibliothèque a changé.');
    const saved = remote.books.find(item => item.id === book.id);
    if (!saved) throw new Error('Ce livre est indisponible.');
    if (await device.applyRemote(remote).catch(() => false)) await rememberHashes(remote);
    return saved;
  }

  // Nouveau fichier : un livre choisi dans le Drive y reste (la fiche est seulement reliée), un fichier de l'appareil
  // est d'abord rangé dans le Drive. Hors connexion, ou si le Drive ne répond pas, il passe par le stockage de l'app.
  async function toDrive([book, file, folderId], onProgress) {
    const picked = file?.driveArchive;
    if (picked) return {args: [{...book, archive: picked}, null, folderId], copy: file instanceof Blob ? file : null};
    if (!(file instanceof Blob) || book?.hasDocument || !account || !navigator.onLine) return {args: [book, file, folderId]};
    try {
      const archive = await backend.driveUpload(file, {onProgress});
      return {args: [{...book, archive}, null, folderId], copy: file};
    } catch {
      return {args: [book, file, folderId]};
    }
  }

  async function write(method, args, onProgress) {
    // Un fichier choisi dans le Drive y reste (relié, sans copie) : la limite de 500 Mo ne compte que pour un envoi.
    if (method === 'putBook' && args[1]?.size > bookDocument.maxBytes && !args[1]?.driveArchive) throw new Error('Ce fichier dépasse 500 Mo.');
    let copy;
    if (method === 'putBook') ({args, copy} = await toDrive(args, onProgress));
    if (remoteOnly) return writeOnline(method, args, onProgress);
    try {
      const result = await device[method](...args);
      // Le fichier vient d'être lu : gardé tout de suite sur l'appareil s'il fait partie des livres gardés à l'avance.
      if (copy && keptAhead(args[0])) await device.keepDocument(args[0].id, fileRevision(args[0]), copy, {finished: false}).catch(() => {});
      // Une page tournée est enregistrée tout de suite sur l'appareil ; elle part 4 secondes après la dernière (20 au plus).
      if (method === 'patchBook' && readingOnly(args[1])) { scheduleReading(); return result; }
      schedule();
      if (method === 'patchBook' || method === 'putBook') void tidyDocuments();
      return result;
    } catch (error) {
      if (error?.name !== 'QuotaExceededError' || method !== 'putBook' || !(args[1]?.size > bookDocument.singleUploadBytes) ||
          !navigator.onLine || !account) throw error;
      const saved = await saveLargeBookOnline(args, error, onProgress);
      schedule();
      return saved;
    }
  }

  async function putPreferences(patch, seen) {
    if (remoteOnly) {
      const shared = Object.fromEntries(Object.entries(patch).filter(([key]) => !LOCAL_ONLY.includes(key)));
      remoteOnly.preferences = {...remoteOnly.preferences, ...shared};
      if (Object.keys(shared).length) await submit({type: 'preferences', id: 'preferences', value: shared, requestId: crypto.randomUUID(), hasFile: false});
      return;
    }
    // Appareil jamais synchronisé (bibliothèque effacée par le navigateur, ouverte sans serveur) : ses réglages de départ
    // restent ici. La première synchro reprend ceux du compte, ou envoie ceux-ci si le compte n'en a aucun.
    const fresh = !(await device.loadMetadata('preferences-shared').catch(() => true));
    await device.putPreferences(patch, fresh ? Object.keys(patch) : LOCAL_ONLY, seen);
    schedule();
  }

  // Fichier d'un livre : dans le stockage de l'app (hasDocument) ou rangé dans Google Drive (archive).
  const inDrive = book => book?.archive?.lieu === 'google-drive' && Boolean(book.archive.id);
  const fileRevision = book => book?.hasDocument ? book.documentRevision : inDrive(book) ? 'drive:' + book.archive.id : undefined;
  const finished = book => ['Terminé', 'Lu'].includes(book?.status);
  // Gardés à l'avance sur l'appareil : les livres en cours et ceux en tête de pile.
  const keptAhead = book => !finished(book) && (book?.status === 'En cours' || book?.readingPriority === 'En premier');
  // Chapitres en scan (choix de la lectrice, 20 déc.) : le chapitre qui suit celui qu'elle lit est gardé aussi, pour s'ouvrir
  // tout de suite à la fin du précédent.
  function nextChapters(books) {
    const key = book => String(book.saga || book.series || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
      .replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '');
    const bySeries = new Map();
    for (const book of books) {
      if (!(Number(book.scanChapter) > 0)) continue;
      if (!bySeries.has(key(book))) bySeries.set(key(book), []);
      bySeries.get(key(book)).push(book);
    }
    const ids = new Set();
    for (const list of bySeries.values()) {
      list.sort((a, b) => Number(a.scanChapter) - Number(b.scanChapter));
      const reached = Math.max(0, ...list.filter(book => finished(book) || book.status === 'En cours').map(book => Number(book.scanChapter)));
      const next = reached && list.find(book => Number(book.scanChapter) > reached && !finished(book));
      if (next) ids.add(next.id);
    }
    return ids;
  }

  // onProgress(reçu, total) suit le téléchargement quand le fichier n'est pas encore sur l'appareil.
  async function getDocument(id, {onProgress} = {}) {
    const book = remoteOnly ? remoteOnly.books.find(item => item.id === id) : await device.getBook(id);
    const revision = fileRevision(book);
    if (!revision) return undefined;
    const kept = await device?.keptDocument(id, revision).catch(() => undefined);
    if (kept) {
      void device.touchDocument(id, {openedAt: Date.now(), ...(finished(book) ? {finished: true} : {})}).catch(() => {});
      return kept;
    }
    if (book.hasDocument) {
      const cached = await device?.cachedDocument(id, revision);
      if (cached) return cached;
      // La clé de la version reste utilisable pendant la transition vers la copie hors ligne.
      const pending = revision ? await device?.pendingFile(revision) : undefined;
      if (pending) {
        if (pending.size <= bookDocument.singleUploadBytes) await device.cacheDocument(id, revision, pending).catch(() => {});
        return pending;
      }
    }
    if (!navigator.onLine) throw new Error('Ouvre ce livre une première fois avec Internet pour pouvoir le lire hors connexion.');
    let document;
    try {
      const size = Number(book.archive?.taille) || 0;
      onProgress?.(0, size);
      document = book.hasDocument ? await backend.documentFile(id, {onProgress, size}) : await backend.driveFile(book.archive, {onProgress, lazy: /\.cb[zr]$/i.test(book.archive.nom || '')});
      if (!document) return undefined;
    } catch (error) {
      if (networkUnavailable(error)) throw new Error(navigator.onLine ? 'La connexion s’est coupée pendant le téléchargement.' : 'Ce livre doit être ouvert avec Internet avant de pouvoir être lu hors connexion.');
      if (error.status === 404 && book.hasDocument) return undefined;
      throw error;
    }
    const {file} = document;
    if (file instanceof Blob && device) {
      await device.keepDocument(id, revision, file, {openedAt: Date.now(), finished: finished(book)}).catch(() => {});
      void tidyDocuments();
    }
    return file;
  }

  // Range les copies sur l'appareil : garde les livres en cours, ceux en tête de pile et le dernier ouvert,
  // retire la copie d'un livre passé en Lu, puis télécharge à l'avance ce qui manque, un livre à la fois.
  let tidying;
  let tidyAgain = false;
  // Après un échec, le livre attend avant d'être redemandé : 30 s, 1 min, 2 min… 30 min au plus (6 h si la place manque).
  const resting = new Map();
  let restTimer;
  function rest(id, error) {
    const full = error?.name === 'QuotaExceededError';
    const times = (resting.get(id)?.times ?? 0) + 1;
    const wait = full ? 6 * 3600e3 : Math.min(30 * 60e3, 30e3 * 2 ** (times - 1));
    resting.set(id, {times, until: Date.now() + wait});
    if (full) return;
    clearTimeout(restTimer);
    restTimer = setTimeout(() => { void tidyDocuments(); }, wait + 500);
  }
  function tidyDocuments() {
    if (!device || remoteOnly || suspended) return Promise.resolve();
    if (tidying) { tidyAgain = true; return tidying; }
    tidying = (async () => {
      do {
        tidyAgain = false;
        const books = await device.documentStates();
        const byId = new Map(books.map(book => [book.id, book]));
        const following = nextChapters(books);
        const ahead = book => keptAhead(book) || following.has(book.id);
        const kept = await device.keptDocuments();
        const lastOpened = Object.entries(kept).filter(([, entry]) => entry.openedAt)
          .sort((a, b) => b[1].openedAt - a[1].openedAt)[0]?.[0];
        const drop = Object.entries(kept).filter(([id, entry]) => {
          const book = byId.get(id);
          if (!book || fileRevision(book) !== entry.revision) return true;
          // Passé en Lu depuis qu'il est sur l'appareil : sa copie est retirée (« Relire » la reprend).
          if (finished(book) && !entry.finished) return true;
          return !ahead(book) && id !== lastOpened;
        }).map(([id]) => id);
        // L'ancienne copie unique d'un livre lu part aussi.
        const old = await device.loadMetadata('library-sync-offline-document').catch(() => null);
        if (old?.id && finished(byId.get(old.id)) && !drop.includes(old.id)) drop.push(old.id);
        if (drop.length) await device.dropDocuments(drop);
        const have = drop.length ? await device.keptDocuments() : kept;
        for (const book of books) {
          if (suspended || !navigator.onLine) break;
          const revision = fileRevision(book);
          if (!ahead(book) || !revision || have[book.id]?.revision === revision) continue;
          if (resting.get(book.id)?.until > Date.now()) continue;
          try {
            const document = book.hasDocument ? await backend.documentFile(book.id) : await backend.driveFile(book.archive, {whole: true});
            if (document?.file instanceof Blob) await device.keepDocument(book.id, revision, document.file, {finished: false});
            resting.delete(book.id);
          } catch (error) {
            rest(book.id, error);
            // Réseau coupé, place manquante ou Drive qui refuse : inutile d'essayer les livres suivants maintenant.
            if (error?.name === 'QuotaExceededError' || networkUnavailable(error) || !book.hasDocument && error?.status !== 404) break;
          }
        }
      } while (tidyAgain && !suspended);
    })().catch(() => {}).finally(() => { tidying = undefined; });
    return tidying;
  }

  setInterval(() => { if (!document.hidden && navigator.onLine && !suspended) void synchronize(); }, 30000);
  window.addEventListener('online', () => { for (const wait of resting.values()) if (wait.until < Date.now() + 3600e3) wait.until = 0; void synchronize({force: true}); void tidyDocuments(); });
  window.addEventListener('elp:session-renouvelee', () => { if (restingUntil) void synchronize({force: true}); });
  window.addEventListener('offline', () => notify('offline'));
  window.addEventListener('focus', () => { void synchronize(); });
  window.addEventListener('pagehide', () => { if (readingTimer) sendReading(); });
  window.addEventListener('storage', event => {
    if (event.key !== accountKey || !account || event.newValue === account) return;
    suspended = true;
    clearTimeout(timer);
    window.location.reload();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void synchronize();
    else if (readingTimer) sendReading();   // app mise en arrière-plan : la page part tout de suite
  });

  return {
    load,
    putBook: (book, file, folderId, onProgress) => write('putBook', [book, file, folderId], onProgress),
    patchBook: (...args) => write('patchBook', args),
    removeBook: (...args) => write('removeBook', args),
    removeSelection: (selection, requestId) => write('removeSelection', [selection, requestId]),
    createFolder: (...args) => write('createFolder', args),
    renameFolder: (...args) => write('renameFolder', args),
    moveBook: (...args) => write('moveBook', args),
    putPreferences,
    // Google Drive pour « Ajouter un livre » : liste des dossiers et livres, lecture d'un fichier choisi.
    drive: {
      get ready() { return Boolean(account) && !suspended; },
      list: () => backend.driveList(),
      gone: id => backend.driveGone(id),
      relink: () => backend.driveRelink(),
      file: (archive, options) => backend.driveFile(archive, options),
      sound: archive => backend.driveSound(archive),
    },
    // Outils de la liseuse (épinglés, dernières couleurs) : partagés comme les autres réglages.
    async getReaderProfile() {
      const preferences = device ? await device.loadMetadata('library') : remoteOnly?.preferences;
      return preferences?.readerProfile ?? (device ? await device.loadMetadata('reader-profile') : null) ?? null;
    },
    putReaderProfile: value => putPreferences({readerProfile: value}),
    // Liseuse refermée : la dernière page part tout de suite, pour l'autre appareil.
    flushReading() { if (readingTimer) sendReading(); },
    // L'accès au Drive est demandé d'avance (une seconde environ) : le livre n'a plus à l'attendre.
    warmDrive() {
      if (navigator.onLine && !suspended && account && !compteLecture.deviceOnly) void backend.driveReady?.().catch(() => {});
    },
    // Avant d'ouvrir un livre : on attend la page lue sur l'autre appareil, 2,5 s au plus, et seulement
    // si la dernière vérification date d'il y a plus de 40 secondes (app qu'on vient de rouvrir).
    freshen(limit = 2500) {
      if (!navigator.onLine || suspended || !device || compteLecture.deviceOnly || Date.now() - checkedAt < 40000) return Promise.resolve();
      return Promise.race([synchronize(), new Promise(resolve => setTimeout(resolve, limit))]);
    },
    // Changements refusés par le serveur, gardés sur cet appareil (Réglages › Compte).
    aside: () => device?.aside().catch(() => []) ?? Promise.resolve([]),
    async clearAside(retry) {
      await device?.clearAside(retry);
      refusals.clear();
      if (retry) await synchronize({force: true});
    },
    // Dernière copie de secours dans le Drive : {at, books}, ou rien.
    backupState: () => backup?.state() ?? Promise.resolve(null),
    // Bouton ↻ du Compte : relance la synchronisation tout de suite.
    syncNow: () => synchronize({force: true}),
    // Livre gardé sur l'appareil pour la lecture hors connexion (le dernier ouvert).
    offlineBook: () => device?.loadMetadata('library-sync-offline-document') ?? Promise.resolve(null),
    getDocument,
    subscribe(listener) {
      listeners.add(listener);
      if (!navigator.onLine) listener('offline');
      else if (compteLecture.deviceOnly) listener('unavailable');
      else if (remoteOnly) listener('online-only');
    },
    endSession() {
      suspended = true;
      clearTimeout(timer);
      remember(null);
    },
  };
}
