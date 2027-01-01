// Each entry records a completed reading before a new one starts.
// keepReading:false (« Non, je ne l'ai pas lu ») : la lecture terminée n'est pas gardée, elle ne compte plus dans les bilans.
function readingStatusChange(book, status, now = new Date(), {keepReading = true} = {}) {
  const changes = {status, updatedAt: now.getTime()};
  if (book.status === status) return changes;
  if (status === 'Terminé') {
    const dated = book.status === 'En cours';
    Object.assign(changes, {
      readingEnd: dated ? {day:String(now.getDate()),month:String(now.getMonth()+1),year:String(now.getFullYear())} : null,
      finishedAt: dated ? now.getTime() : null, finishDateUnknown: !dated, progress:100
    });
  } else if (book.status === 'Terminé') {
    const completed = {readingStart:book.readingStart, readingEnd:book.readingEnd,
      finishedAt:book.finishedAt || (book.finishDateUnknown ? null : book.updatedAt),
      rating:book.rating, readingPosition:book.readingPosition};
    // Un livre écouté : l'écoute reste avec la lecture finie, la nouvelle lecture repart de zéro (voir ecoutes.js).
    if (book.listening && typeof ElpEcoutes === 'object') {completed.listening = book.listening; changes.listening = ElpEcoutes.restart(book);}
    Object.assign(changes,{readingHistory:keepReading ? [...(book.readingHistory || []),completed] : [...(book.readingHistory || [])],
      finishedAt:null, readingEnd:null, finishDateUnknown:false, readingStart:null,
      readingPosition:null, progress:0, chapter:null});
  }
  // Passer un livre « En cours » : la lecture commence aujourd'hui (une relecture repart aussi d'aujourd'hui).
  if (status === 'En cours' && (book.status === 'Terminé' || !book.readingStart)) {
    changes.readingStart = {day:String(now.getDate()),month:String(now.getMonth()+1),year:String(now.getFullYear())};
  }
  return changes;
}
// Relecture en cours : le livre a déjà été lu en entier, il compte toujours dans les tomes lus de sa saga.
const isReread = book => book?.status === 'En cours' && Boolean(book.readingHistory?.length);
function finishedInYear(book, year) {
  function matches(entry) {
    if (entry.readingEnd?.year) return Number(entry.readingEnd.year) === year;
    return !!entry.finishedAt && new Date(entry.finishedAt).getFullYear() === year;
  }
  if (book.readingHistory?.some(matches)) return true;
  return book.status === 'Terminé' && matches({...book,finishedAt:book.finishedAt || (!book.finishDateUnknown && book.updatedAt)});
}

// Place d’un livre dans sa saga : tome, préquelle, tome intermédiaire, spin-off, nouvelle liée ou hors-série.
const sagaPlaces = {tome:'Tome', intermediaire:'Tome intermédiaire', prequelle:'Préquelle', spin:'Spin-off', nouvelle:'Nouvelle liée', hors:'Hors-série'};
function sagaPlace(book) {
  if (Object.hasOwn(sagaPlaces, book?.sagaRelation ?? '')) return book.sagaRelation;
  return String(book?.spinOffOf ?? '').trim() ? 'spin' : 'tome';
}
function sagaName(book) {
  return String(book?.saga || book?.series || (sagaPlace(book) === 'spin' ? book?.spinOffOf : '') || '').trim();
}
// Un spin-off (une préquelle, une nouvelle liée, un hors-série, un tome intermédiaire) peut venir d'un livre unique, qui n'a pas de saga :
// les deux forment alors une saga au nom de ce livre. S'il porte le titre d'un tome, il rejoint la saga de ce tome.
// Le lien se fait à l'affichage, avec le titre et l'auteur ; rien n'est écrit dans les fiches.
const sagaLinks = (() => {
  let library = () => [], links = null;
  const plain = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const people = author => String(author || '').split(/\s*[,;&/]\s*|\s+(?:et|and)\s+/).map(plain).filter(Boolean);
  const comic = book => /^cb[zr]$/i.test(String(book.format || '')) || (book.genres || []).some(genre => /manga|webtoon|manhwa|manhua/i.test(genre));
  const beside = book => sagaPlace(book) !== 'tome';
  function build() {
    links = new Map();
    // Refait à la prochaine lecture, une fois l'action en cours terminée.
    queueMicrotask(() => { links = null; });
    const books = library(), apart = books.filter(book => beside(book) && sagaName(book) && !comic(book));
    if (!apart.length) return;
    const tomes = new Set(books.filter(book => !beside(book) && sagaName(book)).map(book => plain(sagaName(book))));
    const titles = new Map();
    for (const book of books) if (!comic(book)) titles.set(plain(book.title), [...titles.get(plain(book.title)) || [], book]);
    for (const book of apart) {
      const name = plain(sagaName(book)), authors = people(book.author);
      if (!name || tomes.has(name)) continue;
      const origin = (titles.get(name) || []).find(other => other !== book && people(other.author).some(author => authors.includes(author)));
      if (!origin) continue;
      const saga = sagaName(origin);
      if (!saga) links.set(origin.id, {name: origin.title, origin: true});
      links.set(book.id, {name: saga || origin.title, origin: false});
    }
  }
  return {
    use(list) { library = list; links = null; },
    of(book) { if (!links) build(); return links.get(book?.id); },
  };
})();
// Nom de la saga sous lequel un livre est rangé, et « ce livre est-il à l'origine de sa saga ? ».
const sagaGroup = book => sagaLinks.of(book)?.name || sagaName(book);
const isSagaOrigin = book => Boolean(sagaLinks.of(book)?.origin);
// Libellé court : « Tome 2 », « Tome 1,5 », « Préquelle », « Spin-off », « Nouvelle », « Hors-série ».
function sagaPlaceLabel(book) {
  // Chapitre en scan (choix de la lectrice, 20 déc.) : « Chapitre 90 ».
  if (Number(book?.scanChapter) > 0) return 'Chapitre ' + String(book.scanChapter).replace('.', ',');
  const place = sagaPlace(book);
  const volume = String(book?.volume ?? '').trim().replace('.', ',');
  if (place === 'tome' || place === 'intermediaire') return volume ? (/^(?:tome|volume|hors[- ]série)\b/i.test(volume) ? volume : 'Tome ' + volume) : '';
  return {prequelle:'Préquelle', spin:'Spin-off', nouvelle:'Nouvelle', hors:'Hors-série'}[place];
}
// Ligne complète : « Les Couronnes de cendre · Tome 2 » ou « Préquelle de Les Couronnes de cendre ».
function sagaLine(book) {
  const saga = sagaName(book), place = sagaPlace(book);
  if (place === 'tome' || place === 'intermediaire') return [saga, sagaPlaceLabel(book)].filter(Boolean).join(' · ');
  const lead = {prequelle:'Préquelle de ', spin:'Spin-off de ', nouvelle:'Nouvelle liée à ', hors:'Hors-série de '}[place];
  return saga ? lead + saga : sagaPlaces[place];
}
// « avant le tome 2 », « avant la préquelle »…
function beforeSagaPlace(book) {
  const place = sagaPlace(book);
  if (place === 'tome' || place === 'intermediaire') {
    const label = sagaPlaceLabel(book);
    return label ? 'avant le ' + label.charAt(0).toLowerCase() + label.slice(1) : 'avant ce livre';
  }
  return {prequelle:'avant la préquelle', spin:'avant le spin-off', nouvelle:'avant la nouvelle', hors:'avant le hors-série'}[place];
}

// Meilleur ordre de lecture d’une saga :
// 1. l’ordre prouvé par une source de la veille de Découverte (position) ;
// 2. le numéro du tome (tome intermédiaire compris : 1,5 entre 1 et 2) ;
// 3. pour une préquelle, une nouvelle, un spin-off ou un hors-série sans numéro : sa date de parution,
//    placée après le dernier tome paru avant lui ; sans date, après les tomes.
function sagaReadingOrder(books, lookup) {
  const number = value => {
    const parsed = Number(String(value ?? '').trim().replace(',', '.'));
    return String(value ?? '').trim() !== '' && Number.isFinite(parsed) ? parsed : null;
  };
  const day = value => {
    const match = String(value ?? '').match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/);
    return match ? Number(match[1]) * 10000 + Number(match[2] || 12) * 100 + Number(match[3] || 28) : null;
  };
  const entries = books.map(book => {
    const place = sagaPlace(book);
    let found = null;
    try { found = lookup?.(book) || null; } catch { found = null; }
    // Le livre unique d'où viennent les autres passe en premier.
    const own = isSagaOrigin(book) ? 1 : place === 'tome' || place === 'intermediaire' ? number(book.volume) : null;
    return {book, place, key: own, sourced: number(found?.position), date: day(book.publicationDate || found?.date)};
  });
  // Une source range parfois un spin-off comme le tome 1 de sa propre série : un numéro déjà pris ne compte pas.
  const taken = new Set(entries.map(entry => entry.key).filter(key => key != null));
  for (const entry of entries) if (entry.key == null && !taken.has(entry.sourced)) entry.key = entry.sourced;
  const numbered = entries.filter(entry => entry.key != null);
  const dated = numbered.filter(entry => entry.date != null).sort((a, b) => a.date - b.date);
  const first = numbered.length ? Math.min(...numbered.map(entry => entry.key)) : 1;
  const last = numbered.length ? Math.max(...numbered.map(entry => entry.key)) : 0;
  let extra = 0;
  for (const entry of entries) {
    if (entry.key != null) continue;
    if (entry.date != null && dated.length) {
      const before = dated.filter(other => other.date <= entry.date);
      entry.key = before.length ? Math.max(...before.map(other => other.key)) + 0.9 : first - 0.5;
      entry.key += (entry.date % 100000) / 1e9;
    } else entry.key = last + 1 + (extra++) / 100;
  }
  const order = new Map(entries.map(entry => [entry.book, entry.key]));
  return {
    key: book => order.get(book) ?? Infinity,
    sorted: () => [...entries].sort((a, b) => a.key - b.key || (a.date ?? 0) - (b.date ?? 0)).map(entry => entry.book),
  };
}
