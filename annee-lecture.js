// « Mon année de lecture » : tout se calcule ici, à partir de la bibliothèque, pour l'année demandée.
// Rien n'est écrit à la main : chaque année, les pages se remplissent avec les livres de l'année.
// Mêmes règles que Bilans : une lecture compte à sa date de fin (date notée, sinon date de passage en Lu,
// relectures de l'historique comprises) ; un livre fini sans aucune date compte dans l'année de sa fiche
// mais dans aucun mois ; les mangas (CBZ, CBR ou genre manga) sont comptés à part.
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const norm = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const MANGA_GENRES = new Set(['manga', 'bl', 'kodomo', 'shonen', 'shojo', 'seinen', 'josei', 'yuri', 'boys love', 'manhwa', 'manhua']);
export function isMangaBook(book) {
  if (/^(cbz|cbr)$/i.test(String(book?.format || ''))) return true;
  return (Array.isArray(book?.genres) ? book.genres : []).some(genre => MANGA_GENRES.has(norm(genre)));
}

// ─── les lectures de l'année ────────────────────────────────────────────────
function dateOf(parts, fallback) {
  const year = +parts?.year, month = +parts?.month, day = +parts?.day;
  if (year && month >= 1 && month <= 12) {
    if (day) { const value = new Date(year, month - 1, day); if (value.getMonth() === month - 1 && value.getDate() === day) return {value, precision: 'day'}; }
    return {value: new Date(year, month, 0), precision: 'month'};
  }
  const value = fallback ? new Date(Number(fallback)) : null;
  if (value && !Number.isNaN(+value)) return {value, precision: 'day'};
  if (year) return {value: new Date(year, 11, 31), precision: 'year'};
  return null;
}
function readingsOf(book) {
  const current = book.status === 'Terminé' ? [book] : [];
  const seen = new Set();
  return [...current, ...(Array.isArray(book.readingHistory) ? book.readingHistory : [])].flatMap(record => {
    const undated = record === book && !record.readingEnd?.year && !record.finishedAt;
    // « Date de fin inconnue » cochée : le livre est lu, mais il ne compte dans aucune année (comme Bilans)
    if (undated && book.finishDateUnknown) return [];
    const end = undated ? (book.updatedAt ? {value: new Date(new Date(Number(book.updatedAt)).getFullYear(), 11, 31), precision: 'year'} : null)
      : dateOf(record.readingEnd, record.finishedAt);
    if (!end) return [];
    const key = end.precision + ':' + end.value.toDateString();
    if (seen.has(key)) return [];
    seen.add(key);
    return [{book, end: end.value, precision: end.precision, rating: record === book ? book.rating : record.rating, favorite: !!(record.coupDeCoeur ?? book.coupDeCoeur)}];
  });
}
const listOf = value => (Array.isArray(value) ? value : []).map(item => String(item || '').trim()).filter(Boolean);
const pagesOf = book => { const n = Number(book.pageCount); return Number.isFinite(n) && n > 0 ? n : 0; };
const ratingOf = entry => { const n = Number(entry.rating); return Number.isFinite(n) && n > 0 ? n : 0; };
// La date d'une lecture telle qu'on l'écrit : « 4 septembre », ou le mois seul quand le jour n'est pas noté.
export function dateLabel(entry, {short = false} = {}) {
  if (!entry || entry.precision === 'year') return '';
  const m = entry.end.getMonth(), d = entry.end.getDate(), months = short ? MOIS_COURT : MOIS;
  return entry.precision === 'day' ? `${d === 1 ? '1er' : d} ${months[m]}` : MOIS[m];
}

// ─── classement des genres : mêmes regroupements que Bilans ──────────
// Orthographes proches (faute de frappe, accent, « fell » / « falls ») réunies sur une seule ligne.
const tagKey = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr')
  .replace(/\s*(?:&|\bx\b|\/)\s*/g, ' x ').replace(/[^\p{L}\p{N}x]+/gu, ' ').trim();
const STEMS = {falls: 'fall', fell: 'fall', fallen: 'fall'};
function distance(a, b) {
  const row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { let diagonal = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) { const kept = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1)); diagonal = kept; } }
  return row[b.length];
}
function near(a, b) {
  const x = a.split(' ').map(word => STEMS[word] || word), y = b.split(' ').map(word => STEMS[word] || word);
  return x.length === y.length && x.every((word, i) => word === y[i] || (word.length >= 5 && y[i].length >= 5 && word.slice(0, 2) === y[i].slice(0, 2) && distance(word, y[i]) <= 2));
}
// Un livre compte une fois par étiquette ; le nom affiché est l'orthographe la plus utilisée.
export function rank(entries, tagsOf) {
  const groups = [], groupOf = new Map();
  for (const entry of entries) for (const raw of new Set(tagsOf(entry.book))) {
    const key = tagKey(raw); if (!key) continue;
    let group = groupOf.get(key);
    if (!group) { group = groups.find(g => g.keys.some(k => near(k, key))); if (!group) { group = {keys: [], names: new Map(), books: new Set()}; groups.push(group); } group.keys.push(key); groupOf.set(key, group); }
    group.names.set(raw, (group.names.get(raw) || 0) + 1); group.books.add(entry);
  }
  return groups.map(g => ({name: [...g.names].sort((a, b) => b[1] - a[1])[0][0], count: g.books.size, entries: [...g.books]}))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'));
}

// ─── autrices : une même personne compte une fois, quel que soit l'ordre prénom / nom ─────
// (« McFadden Freida » et « Freida McFadden » sont la même autrice ; le nom affiché est l'écriture la plus utilisée)
const authorKey = name => norm(name).split(' ').filter(Boolean).sort().join(' ');
const authorsOf = book => String(book.author || '').split(/\s*(?:,|&|\bet\b)\s*/).map(a => a.trim()).filter(Boolean);
function byAuthor(entries) {
  const groups = new Map();
  for (const entry of entries) for (const name of new Set(authorsOf(entry.book))) {
    const key = authorKey(name); if (!key) continue;
    const group = groups.get(key) || {names: new Map(), entries: []};
    group.names.set(name, (group.names.get(name) || 0) + 1); group.entries.push(entry); groups.set(key, group);
  }
  return [...groups.values()].map(group => ({name: [...group.names].sort((a, b) => b[1] - a[1])[0][0], count: group.entries.length, entries: group.entries}));
}

// ─── sagas terminées : mêmes règles que la carte de Bilans ─────────────────────
// Tous les tomes (1 à N) sont lus et le dernier tome manquant l'a été dans l'année. N = le plus grand tome connu
// ou le total noté sur les tomes. « Terminée » : la case de la saga d'abord ; sinon le total noté égal aux tomes,
// ou Hardcover (série finie) dans l'app. Une sortie annoncée dans la veille des parutions l'écarte (dans l'app).
const sagaKey = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const volumeOf = value => Number(String(value ?? '').replace(',', '.'));
const seriesOf = book => book.saga || book.series || '';
function finishedSagas(books, year, {isManga = isMangaBook, mangas = false, upcoming = () => false, completed = () => false} = {}) {
  const nameOf = mangas ? (book => book.series || book.saga || '') : seriesOf;
  const pool = books.filter(book => nameOf(book) && (mangas ? isManga(book) : !isManga(book)));
  const readings = pool.flatMap(readingsOf);
  const groups = new Map();
  for (const book of pool) { const key = sagaKey(nameOf(book)); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(book); }
  return [...groups].flatMap(([key, group]) => {
    if (upcoming(key)) return [];
    const known = group.map(book => volumeOf(book.volume)).filter(n => Number.isInteger(n) && n >= 1);
    const declared = Math.max(0, ...group.map(book => Number(book.seriesTotal) || 0));
    const total = Math.max(0, ...known, declared);
    if (total < 2) return [];
    let done = null; const volumes = [];
    for (let n = 1; n <= total; n++) {
      const read = readings.filter(entry => sagaKey(nameOf(entry.book)) === key && volumeOf(entry.book.volume) === n).sort((a, b) => a.end - b.end);
      if (!read.length) return [];
      if (!done || read[0].end > done.end) done = read[0];
      volumes.push(read[0].book);
    }
    if (done.end.getFullYear() !== year) return [];
    const manual = group.map(book => book.sagaFinished).find(value => typeof value === 'boolean');
    const name = nameOf(group[0]), author = volumes[0].author || '';
    const finished = manual ?? ((declared > 0 && declared === total) || !!completed(name, author, total));
    return finished ? [{name, author, total, volumes, done, doneDate: dateLabel(done)}] : [];
  }).sort((a, b) => a.done.end - b.done.end);
}

// ─── sceaux des mangas : les neuf de l'app (fiche manga d'abord dans l'app, sinon les genres de la fiche) ───
export const SEALS = [['kodomo', 'Kodomo', '子供', 'pour les enfants'], ['shonen', 'Shōnen', '少年', 'pour les garçons ados'], ['shojo', 'Shōjo', '少女', 'pour les filles ados'],
  ['seinen', 'Seinen', '青年', 'pour les jeunes hommes adultes'], ['josei', 'Josei', '女性', 'pour les femmes adultes'], ['yuri', 'Yuri', '百合', 'l’amour entre filles'],
  ['boys love', 'Boys’ Love', 'BL', 'l’amour entre garçons'], ['manhwa', 'Manhwa', '만화', 'la BD coréenne, souvent en webtoon'], ['manhua', 'Manhua', '漫画', 'la BD chinoise']];
export const sealFromGenres = book => { for (const tag of [...listOf(book.genres), ...listOf(book.subgenres)]) { const v = norm(tag), key = v === 'bl' || v === 'yaoi' ? 'boys love' : v; const seal = SEALS.find(([k]) => k === key); if (seal) return seal; } return null; };

// ─── profil de lectrice : un seul profil, tiré des genres et du rythme, valable pour toutes les lectrices ───
// Univers : chaque genre (et sous-genre, à moitié) range le livre dans une ou plusieurs familles ; chaque livre pèse son
// nombre de pages (le temps passé dessus). Rythme : pages par jour (vitesse) et écart entre les mois (régularité).
export const FAMILLES = [
  ['romance', /romance|romantic|romantasy|new adult|chick lit|amour|sentimental|erotique|erotica/],
  ['suspense', /thriller|suspense|polar|policier|crime|enquete|mystery|mystere|espionnage|spy|domestic|detective|whodunit|\bnoir\b|true crime/],
  ['tenebres', /dark|horreur|horrifique|horror|gothi|mafia|biker|bratva|yakuza|cartel|epouvante|deadly|zombie|hante|ghost|gore/],
  ['merveilleux', /fantasy|romantasy|fantastique|paranorm|\bcontes?\b|fairy|mytholog|magie|magical|surnaturel|vampire|sorci|loups? garous?|\bfae\b|faes|\bdemons?\b|\banges?\b|litrpg/],
  ['etoiles', /science.?fiction|\bsf\b|dystop|uchronie|anticipation|space|cyberpunk|steampunk|apocalyp|extraterrestre|alien|robot|futur|multivers|voyage dans le temps/],
  ['histoire', /histori|regence|regency|victorien|edouardien|medieva|renaissance|antiquite|guerre|far west|georgien|epoque|saga familiale/],
  ['litterature', /classique|litterature|literary|litteraire|fiction contemporaine|drame|tragedie|poesie|poeme|theatre|coming of age|apprentissage|slice of life|fiction sociale/],
  ['aventure', /aventure|adventure|survie|exploration|expedition|tresor|swashbuckling|pirate/],
  ['douceur', /feel.?good|cozy|comedie|comedy|romcom|tranche de vie|humour|humoristique|satire|parodie/],
  ['reel', /essai|biograph|memoire|temoignage|developpement personnel|documentaire|non.?fiction|feminisme|sante|bien.?etre|philosophie|recit personnel|journal/],
];
// Le catalogue de l'app range chaque genre et sous-genre dans une famille : on s'en sert d'abord, les mots ci-dessus servent pour le reste
export const CATALOGUE_FAMILLES = {5: ['romance'], 6: ['romance'], 7: ['romance', 'tenebres'], 8: ['romance', 'histoire'], 9: ['romance', 'merveilleux'], 10: ['merveilleux'],
  11: ['etoiles'], 12: ['suspense'], 13: ['tenebres'], 14: ['histoire'], 15: ['litterature'], 16: ['aventure'], 17: ['litterature'], 18: ['douceur'], 19: ['romance'],
  20: ['litterature'], 21: ['litterature'], 22: ['reel'], 23: ['reel'], 24: ['reel'], 25: ['suspense', 'reel'], 26: ['reel'], 27: ['reel']};
function catalogueIndex(catalogue) {
  if (!catalogue) return null;
  const index = new Map(), put = (name, groups) => { const k = norm(name), fams = [...new Set(groups.flatMap(g => CATALOGUE_FAMILLES[g] || []))]; if (k && fams.length) index.set(k, [...new Set([...(index.get(k) || []), ...fams])]); };
  for (const genre of catalogue.genres || []) put(genre.name, (genre.groups || []).slice(0, 1));
  for (const [group, list] of Object.entries(catalogue.families || {})) for (const name of list) put(name, [group]);
  return index;
}
const FAM_DEFAULT_PAGES = {roman: 350, manga: 180};
function familiesOf(book, isManga, index) {
  if (isManga(book)) return [['cases', 1]];
  const score = new Map(), add = (tags, w) => { for (const tag of tags) { const v = norm(tag);
    const hit = [...new Set([...(index?.get(v) || []), ...FAMILLES.filter(([, re]) => re.test(v)).map(([k]) => k)])];
    for (const k of hit) score.set(k, (score.get(k) || 0) + w / hit.length); } };
  add(listOf(book.genres), 1); add(listOf(book.subgenres), .5);
  const total = [...score.values()].reduce((a, b) => a + b, 0);
  return total ? [...score].map(([k, v]) => [k, v / total]) : [];
}
function readerProfile(entries, year, {isManga = isMangaBook, today = new Date(), catalogue = null} = {}) {
  const index = catalogueIndex(catalogue), weights = new Map(); let weighed = 0;
  for (const entry of entries) { const fams = familiesOf(entry.book, isManga, index); if (!fams.length) continue;
    const pages = pagesOf(entry.book) || FAM_DEFAULT_PAGES[isManga(entry.book) ? 'manga' : 'roman']; weighed += pages;
    for (const [k, share] of fams) weights.set(k, (weights.get(k) || 0) + pages * share); }
  if (!weighed || entries.length < 3) return null;
  const shares = [...weights].map(([key, w]) => ({key, share: w / weighed})).sort((a, b) => b.share - a.share);
  const top = shares[0], univers = top.share >= .35 ? top.key : 'eclectique';
  // La nuance : le côté qui ne l'emporte pas mais reste fort (suspense et ténèbres ensemble font « une part d'ombre »)
  const group = k => k === 'suspense' || k === 'tenebres' ? 'ombre' : k;
  const groups = new Map(); for (const {key, share} of shares) groups.set(group(key), (groups.get(group(key)) || 0) + share);
  const nuance = univers === 'eclectique' ? null : [...groups].filter(([k]) => k !== group(univers)).sort((a, b) => b[1] - a[1]).find(([, v]) => v >= .2) || null;
  // Le rythme : les pages lues par jour depuis le 1er janvier (jusqu'à aujourd'hui pendant l'année en cours) et l'écart entre les mois
  const ended = today.getFullYear() > year ? 12 : today.getFullYear() < year ? 0 : today.getMonth() + 1;
  const days = today.getFullYear() > year ? (new Date(year, 11, 31) - new Date(year, 0, 0)) / 864e5 : Math.max(1, (today - new Date(year, 0, 0)) / 864e5);
  const allPages = entries.reduce((n, entry) => n + (pagesOf(entry.book) || FAM_DEFAULT_PAGES[isManga(entry.book) ? 'manga' : 'roman']), 0);
  const perDay = allPages / days;
  const months = Array.from({length: ended}, (_, m) => entries.filter(entry => entry.precision !== 'year' && entry.end.getMonth() === m)
    .reduce((n, entry) => n + (pagesOf(entry.book) || FAM_DEFAULT_PAGES[isManga(entry.book) ? 'manga' : 'roman']), 0));
  const mean = months.length ? months.reduce((a, b) => a + b, 0) / months.length : 0;
  const spread = mean ? Math.sqrt(months.reduce((a, b) => a + (b - mean) ** 2, 0) / months.length) / mean : 0;
  const vitesse = perDay >= 80 ? 'devorante' : perDay >= 40 ? 'assidue' : perDay >= 15 ? 'posee' : 'rare';
  const regularite = spread >= .6 ? 'vagues' : 'reguliere';
  const busiest = months.indexOf(Math.max(...months)), calmest = months.indexOf(Math.min(...months));
  return {univers, nuance: nuance ? {key: nuance[0], share: Math.round(100 * nuance[1])} : null, shares: shares.map(x => ({key: x.key, pct: Math.round(100 * x.share)})),
    vitesse, regularite, perDay: Math.round(perDay), spread: Math.round(100 * spread) / 100, months, busiest, calmest};
}

// ─── le récap ────────────────────────────────────────────────────────────────
export function yearRecap(books = [], {year = new Date().getFullYear(), prefs = {}, name = '', isManga = isMangaBook, upcoming, completed, sealOf = sealFromGenres, today = new Date(), catalogue = null} = {}) {
  // Un livre relu la même année compte une fois, à sa première fin (même total que Bilans et l'Accueil).
  const once = new Map();
  for (const entry of books.flatMap(readingsOf)) {
    if (entry.end.getFullYear() !== year) continue;
    const kept = once.get(entry.book);
    if (!kept || entry.end < kept.end) once.set(entry.book, entry);
  }
  const all = [...once.values()]
    .sort((a, b) => a.end - b.end || (Number(a.book.finishedAt) || 0) - (Number(b.book.finishedAt) || 0));
  const romans = all.filter(entry => !isManga(entry.book)), tomes = all.filter(entry => isManga(entry.book));
  const R = romans.length;

  // Page 2 · le mur de couvertures : tous les livres finis dans l'année, romans et tomes
  const mur = {books: all.map(entry => entry.book), total: all.length, romans: R, tomes: tomes.length};

  // Page 3 · le fil de lecture : les huit chiffres des romans
  const pages = romans.reduce((sum, entry) => sum + pagesOf(entry.book), 0);
  const sansPages = romans.filter(entry => !pagesOf(entry.book)).length;
  const hours = Math.round(pages / 60); // estimation : une page par minute (l'appli ne chronomètre pas chaque livre)
  const genres = rank(romans, book => listOf(book.genres));
  const authors = byAuthor(romans);
  const rated = romans.map(ratingOf).filter(Boolean);
  const fil = {
    romans: R, pages, sansPages, favorites: romans.filter(entry => entry.favorite).length,
    hours, days: Math.floor(hours / 24),
    genres: genres.length, topGenre: genres[0]?.name || '',
    authors: authors.length, allDifferent: authors.length > 1 && authors.length === R,
    newReleases: romans.filter(entry => String(entry.book.publicationDate || '').startsWith(String(year))).length,
    rating: rated.length ? Math.round(10 * rated.reduce((a, b) => a + b, 0) / rated.length) / 10 : 0, rated: rated.length,
  };

  // Page 4 · la fleur : l'objectif romans des Réglages
  const goal = Math.max(0, Math.round(Number(prefs.annualReadingGoal) || 0));
  const fleur = {goal, done: R, pct: goal ? Math.round(100 * R / goal) : 0, reached: goal > 0 && R >= goal, extra: Math.max(0, R - goal)};

  // Page 5 · le premier et le dernier roman (lectures datées au moins au mois)
  const dated = romans.filter(entry => entry.precision !== 'year');
  const first = dated[0] || null, last = dated.length > 1 ? dated[dated.length - 1] : null;
  const bout = {
    first, last, firstDate: dateLabel(first), lastDate: dateLabel(last),
    firstMonth: first ? MOIS[first.end.getMonth()] : '', lastMonth: last ? MOIS[last.end.getMonth()] : '',
    between: first && last ? dated.length - 2 : 0, months: first && last ? last.end.getMonth() - first.end.getMonth() : 0,
  };

  // Page 6 · mois par mois, puis le mois record (à égalité : tous les mois du record, le premier en tête)
  const months = MOIS.map((label, m) => ({label, short: MOIS_COURT[m], index: m,
    entries: romans.filter(entry => entry.precision !== 'year' && entry.end.getMonth() === m)}));
  const best = Math.max(0, ...months.map(month => month.entries.length));
  const records = best ? months.filter(month => month.entries.length === best) : [];
  const mois = {months, record: records[0] || null, ties: records.slice(1), count: best, undated: romans.length - dated.length};

  // Page 8 · les genres en tête : jusqu'à 5 selon les lectures
  const genresTop = genres.slice(0, 5).map(({name, count}) => ({name, count}));

  // Page 7 · les coups de cœur : les romans marqués coup de cœur, dans l'ordre où ils ont été finis
  const hearts = romans.filter(entry => entry.favorite);
  const heartMonths = MOIS.map((label, m) => ({label, index: m, count: hearts.filter(entry => entry.precision !== 'year' && entry.end.getMonth() === m).length}));
  const heartBest = Math.max(0, ...heartMonths.map(month => month.count));
  const heartTop = byAuthor(hearts).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'));
  const coeurs = {
    entries: hearts, books: hearts.map(entry => entry.book), count: hearts.length, of: R,
    pct: R ? Math.round(100 * hearts.length / R) : 0,
    first: hearts[0] || null, last: hearts.length > 1 ? hearts[hearts.length - 1] : null,
    month: heartBest > 1 ? heartMonths.find(month => month.count === heartBest) : null,
    author: heartTop[0]?.count > 1 ? heartTop.filter(a => a.count === heartTop[0].count).map(({name, count}) => ({name, count})) : [],
  };

  // Page 9 · l'autrice de l'année (le plus de romans ; à égalité : le plus de coups de cœur, puis la meilleure note
  // moyenne, puis le plus de pages) et les sagas terminées dans l'année
  const ranked = authors.map(group => { const rated2 = group.entries.map(ratingOf).filter(Boolean);
    return {...group, favorites: group.entries.filter(entry => entry.favorite).length, pages: group.entries.reduce((sum, entry) => sum + pagesOf(entry.book), 0),
      rating: rated2.length ? Math.round(10 * rated2.reduce((x, y) => x + y, 0) / rated2.length) / 10 : 0}; })
    .sort((a, b) => b.count - a.count || b.favorites - a.favorites || b.rating - a.rating || b.pages - a.pages || a.name.localeCompare(b.name, 'fr'));
  const lead = ranked[0]?.count >= 2 ? ranked[0] : null;
  const autrice = lead ? {name: lead.name, count: lead.count, entries: lead.entries, books: lead.entries.map(entry => entry.book), favorites: lead.favorites, pages: lead.pages, rating: lead.rating,
    first: lead.entries[0], last: lead.entries[lead.entries.length - 1], firstDate: dateLabel(lead.entries[0]), lastDate: dateLabel(lead.entries[lead.entries.length - 1]),
    ties: ranked.slice(1).filter(group => group.count === lead.count).map(({name, count}) => ({name, count})),
    next: ranked[1] ? {name: ranked[1].name, count: ranked[1].count} : null} : null;
  const sagas = finishedSagas(books, year, {isManga, upcoming, completed});

  // Page 10 · les mangas : tomes de l'année, objectif mangas, séries (la plus lue en tête) et sceaux en tête
  const mangaGoal = Math.max(0, Math.round(Number(prefs.annualMangaGoal) || 0));
  const seriesMap = new Map();
  for (const entry of tomes) { const label = entry.book.series || entry.book.saga || entry.book.title || ''; const key = sagaKey(label);
    const group = seriesMap.get(key) || {name: label, author: entry.book.author || '', entries: []}; group.entries.push(entry); seriesMap.set(key, group); }
  const mangaFinished = finishedSagas(books, year, {isManga, mangas: true, upcoming, completed}), finishedKeys = new Set(mangaFinished.map(x => sagaKey(x.name)));
  const series = [...seriesMap.values()].map(group => ({name: group.name, author: group.author, count: group.entries.length, entries: group.entries,
    pages: group.entries.reduce((n, entry) => n + pagesOf(entry.book), 0), first: group.entries[0], last: group.entries[group.entries.length - 1],
    firstDate: dateLabel(group.entries[0]), lastDate: dateLabel(group.entries[group.entries.length - 1]), finished: finishedKeys.has(sagaKey(group.name)),
    volumes: [...group.entries].sort((a, b) => volumeOf(a.book.volume) - volumeOf(b.book.volume)).map(entry => entry.book),
    total: Math.max(0, ...group.entries.map(entry => Number(entry.book.seriesTotal) || 0)), seal: sealOf(group.entries[0].book),
    favorites: group.entries.filter(entry => entry.favorite).length}))
    .sort((a, b) => b.count - a.count || b.favorites - a.favorites || a.name.localeCompare(b.name, 'fr'));
  const sealCount = new Map(); let unsealed = 0;
  for (const group of series) { if (!group.seal) { unsealed += group.count; continue; } sealCount.set(group.seal[0], (sealCount.get(group.seal[0]) || 0) + group.count); }
  const seals = [...sealCount].map(([key, count]) => { const [, label, kanji, about] = SEALS.find(([k]) => k === key); return {key, name: label, kanji, about, count}; })
    .sort((a, b) => b.count - a.count);
  const mangas = {tomes: tomes.length, goal: mangaGoal, pct: mangaGoal ? Math.round(100 * tomes.length / mangaGoal) : 0, reached: mangaGoal > 0 && tomes.length >= mangaGoal,
    series, seals, unsealed, favorites: tomes.filter(entry => entry.favorite).length, pages: tomes.reduce((n, entry) => n + (Number(entry.book.pageCount) || 0), 0),
    finished: mangaFinished};

  const profil = readerProfile(all, year, {isManga, today, catalogue});

  // Une page sans rien à dire saute toute seule
  const show = {
    ouverture: true, mur: all.length > 0, fil: R > 0, fleur: goal > 0 && R > 0, bout: !!(first && last),
    mois: best > 0, coeurs: hearts.length > 0, genres: genresTop.length > 0, autrice: !!lead || sagas.length > 0, mangas: tomes.length > 0, serie: tomes.length > 0, profil: !!profil,
  };
  return {year, name, entries: all, romans, tomes, mur, fil, fleur, bout, mois, coeurs, genres: genresTop, autrice, sagas, mangas, profil, show,
    goalMangas: {goal: Math.max(0, Math.round(Number(prefs.annualMangaGoal) || 0)), done: tomes.length}};
}
export const monthName = index => MOIS[index];
