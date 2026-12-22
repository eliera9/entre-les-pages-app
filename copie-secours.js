// Copie de secours de la bibliothèque (lot 3, 22 déc.) : une fois par jour, toutes les fiches, notes, avis, dates, dossiers
// et réglages partent dans son Google Drive (« Entre les pages › Copies de secours »). Le serveur gratuit n'en garde aucune.
// Seuls les textes : les fichiers des livres sont déjà dans le Drive, les couvertures restent dans l'app.
const ElpCopies = globalThis.ElpCopies ||= {
  WAIT: 20000,
  KEEP_DAYS: 10,
  KEEP_MONTHS: 12,
  // Copies à retirer : on garde les 10 dernières, puis une par mois pendant un an, et toujours celles qui ont nettement plus
  // de livres que la dernière (si des livres disparaissaient, la copie d'avant ne serait pas perdue).
  expired(copies) {
    const books = copy => Number(copy.appProperties?.livres) || 0;
    const sorted = [...copies].sort((a, b) => Date.parse(b.createdTime) - Date.parse(a.createdTime));
    const months = new Set(), latest = books(sorted[0] || {});
    return sorted.filter((copy, index) => {
      const month = String(copy.createdTime).slice(0, 7), first = !months.has(month);
      if (index < ElpCopies.KEEP_DAYS) { months.add(month); return false; }
      if (books(copy) > latest * 1.1) return false;
      if (first && months.size < ElpCopies.KEEP_MONTHS) { months.add(month); return false; }
      return true;
    });
  },
  async build({books, folders, preferences, revision}, now = new Date()) {
    const head = JSON.stringify({format: 'entre-les-pages/copie-de-secours', version: 1, le: now.toISOString(), revision, nombre: books.length,
      dossiers: folders, reglages: preferences});
    const parts = [head.slice(0, -1), ',"livres":['];
    // Quelques fiches à la fois : la page qu'elle lit ou fait défiler ne se fige pas.
    for (let index = 0; index < books.length; index += 25) {
      parts.push((index ? ',' : '') + books.slice(index, index + 25).map(book => JSON.stringify(book)).join(','));
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    const text = new Blob([...parts, ']}'], {type: 'application/json'});
    if (typeof CompressionStream !== 'function') return {blob: text, extension: 'json'};
    return {blob: new Blob([await new Response(text.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()], {type: 'application/gzip'}), extension: 'json.gz'};
  },
};

function createLibraryBackup({backend, getDevice, allowed}) {
  const key = 'library-backup', every = 20 * 3600e3;
  let timer, running, nextTry = 0;
  const hex = bytes => Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join('');

  // Appelée après chaque synchro réussie ; la copie part 20 secondes plus tard, une fois par jour, sur un seul appareil.
  function soon() {
    if (timer || running || Date.now() < nextTry) return;
    timer = setTimeout(() => {
      timer = undefined;
      running = run().catch(() => { nextTry = Date.now() + 3600e3; }).finally(() => { running = undefined; });
    }, ElpCopies.WAIT);
  }

  async function run() {
    const device = getDevice();
    if (!device || !allowed()) return;
    const last = await device.loadMetadata(key);
    if (Date.now() - (Number(last?.checkedAt) || 0) < every) { nextTry = last.checkedAt + every; return; }
    const library = await device.backupContents();
    if (!library.books.length || library.waiting || !Number.isSafeInteger(library.revision)) { nextTry = Date.now() + 60e3; return; }
    const remember = async (at, books) => {
      const checkedAt = Date.now();
      await device.putMetadata(key, {at, books, checkedAt});
      nextTry = checkedAt + every;
    };
    const copies = await backend.driveCopies(), newest = copies[0];
    // Déjà faite aujourd'hui par l'autre appareil, ou rien de changé depuis la dernière.
    if (newest && (Date.now() - Date.parse(newest.createdTime) < every || newest.appProperties?.revision === String(library.revision))) {
      await remember(Date.parse(newest.createdTime), Number(newest.appProperties?.livres) || library.books.length);
      return;
    }
    const now = new Date();
    const {blob, extension} = await ElpCopies.build(library, now);
    const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(part => String(part).padStart(2, '0')).join('-');
    const saved = await backend.driveSaveCopy(blob, `Copie Entre les pages ${day}.${extension}`, {revision: String(library.revision), livres: String(library.books.length)});
    const digest = hex(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()));
    if (Number(saved.size) !== blob.size || saved.sha256Checksum && saved.sha256Checksum !== digest) throw Error('Copie de secours incomplète.');
    await remember(now.getTime(), library.books.length);
    const all = [{...saved, createdTime: saved.createdTime || now.toISOString(), appProperties: {livres: String(library.books.length)}}, ...copies];
    for (const copy of ElpCopies.expired(all)) await backend.driveTrashCopy(copy.id).catch(() => {});
  }

  return {soon, state: () => getDevice()?.loadMetadata(key).catch(() => null) ?? Promise.resolve(null)};
}
