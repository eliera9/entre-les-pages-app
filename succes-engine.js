// Page Succès : le calcul des badges et des défis à partir des livres (déc. 2026).
// Tout est rétroactif : les lectures passées comptent, avec leurs vraies dates (readingEnd, sinon le jour où la lecture a été finie dans l'app).
// Romans et mangas ont chacun leurs badges et leurs défis ; les défis globaux comptent les deux.
import {enviesOf, saisonsOf} from './promesse.js?v=envies-1';

const MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const norm = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const num = value => { const n = Number(String(value ?? '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const plural = (n, one, many) => `${n.toLocaleString('fr-FR')} ${n > 1 ? many : one}`;

// Une date de lecture : {y, m, d} (m ou d à 0 quand on ne les connaît pas).
function dateOf(value) {
  if (!value || typeof value !== 'object') return null;
  const y = Number(value.year), m = Number(value.month) || 0, d = Number(value.day) || 0;
  if (!Number.isInteger(y) || y < 1900) return null;
  return {y, m: m >= 1 && m <= 12 ? m : 0, d: d >= 1 && d <= 31 ? d : 0};
}
const keyOf = date => date ? date.y * 10000 + date.m * 100 + date.d : 0;
const monthIndex = date => date.y * 12 + (date.m - 1);
export function dateLabel(date, {withDay = true} = {}) {
  if (!date) return '';
  if (!date.m) return String(date.y);
  return withDay && date.d ? `${date.d === 1 ? '1er' : date.d} ${MOIS[date.m - 1]} ${date.y}` : `${MOIS[date.m - 1]} ${date.y}`;
}
const fromTime = time => { const t = new Date(time); return {y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate()}; };
const toTime = date => new Date(date.y, (date.m || 1) - 1, date.d || 1).getTime();
const daysBetween = (a, b) => Math.round((toTime(b) - toTime(a)) / 86400000);
// La fin d'une lecture, comme dans les bilans : la date notée, sinon le jour où le livre a été fini dans l'app.
function endOf(book) {
  const noted = dateOf(book.readingEnd);
  if (noted && noted.m) return noted;
  const time = Number(book.finishedAt);
  return time > 0 ? fromTime(time) : noted;
}

// Les familles : « defis » porte le nom du côté choisi (Défis romans, Défis mangas).
import './ecoutes.js';
const audio = globalThis.ElpEcoutes;
export const FAMILIES = [['lis', 'Ce que je lis'], ['ecoute', 'Ce que j’écoute'], ['facon', 'Ma façon de lire'], ['defis', 'Défis à relever'], ['global', 'Défis globaux']];
export const familyLabel = (family, kind) => family === 'defis' ? (kind === 'mangas' ? 'Défis mangas' : 'Défis romans') : (FAMILIES.find(([id]) => id === family)?.[1] || '');
const NOIRCEUR = ['Doux', 'Tendre', 'Nuancé', 'Sombre', 'Dark'];
const SPICE = ['Pas de spice', 'Une étincelle', 'Tiède', 'Ça chauffe', 'Brûlant', 'Incendie'];
const ENVIES = [['blottir','Me blottir'],['rire','Rire'],['pleurer','Pleurer un bon coup'],['amour','Tomber amoureuse'],['brule','Que ça brûle'],['frissons','Frissonner'],['sombre','Du sombre'],['evasion',"M'évader"],['retournee','Être retournée']];
const QUATRE = [['hiver','Hiver'],['printemps','Printemps'],['ete','Été'],['automne','Automne']];
const ARTICLES = /^(?:l['’]\s*|(?:le|la|les|un|une|the|a|an)\s+)/i;

// Les neuf sceaux des mangas (mêmes noms que la fiche série).
export const SEALS = [['kodomo', 'Kodomo', '子供'], ['shonen', 'Shōnen', '少年'], ['shojo', 'Shōjo', '少女'], ['seinen', 'Seinen', '青年'], ['josei', 'Josei', '女性'],
  ['yuri', 'Yuri', '百合'], ['boys love', 'Boys’ Love', 'BL'], ['manhwa', 'Manhwa', '만화'], ['manhua', 'Manhua', '漫画']];
const sealKey = value => { const v = norm(value); if (v === 'bl' || v === 'yaoi') return 'boys love'; return SEALS.some(([key]) => key === v) ? v : ''; };
// Même règle que la bibliothèque : format CBZ/CBR, ou un genre manga (sceaux compris).
const MANGA_GENRES = new Set(['manga', 'bl', 'webtoon', ...SEALS.map(([key]) => key)]);
export function isMangaBook(book) {
  if (/^(cbz|cbr)$/i.test(String(book?.format || ''))) return true;
  return (Array.isArray(book?.genres) ? book.genres : []).some(genre => MANGA_GENRES.has(norm(genre)));
}
// La clé d'une série, écrite comme dans la fiche série (pour retrouver ce qui est rangé pour elle).
const mangaKey = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Les saisons du bingo et des rendez-vous.
const SEASONS = [['hiver', "de l'hiver", [12, 1, 2]], ['printemps', 'du printemps', [3, 4, 5]], ['ete', "de l'été", [6, 7, 8]], ['automne', "de l'automne", [9, 10, 11]]];
function seasonOf(date) {
  const found = SEASONS.find(([, , months]) => months.includes(date.m));
  const year = date.m === 12 ? date.y + 1 : date.y; // l'hiver 2027 commence en décembre 2026
  return {id: found[0], label: found[1], year, key: `${found[0]}-${year}`};
}
const RENDEZ_VOUS = {
  12: ['Au coin du feu', 'Finir un livre Noël ou Me blottir avant le 31 décembre', book => has(book, {envies: ['blottir'], saisons: ['noel']})],
  2: ['Le cœur battant', 'Finir un livre Saint-Valentin ou Tomber amoureuse avant la fin de février', book => has(book, {envies: ['amour'], saisons: ['saint-valentin']})],
  7: ['À la plage', 'Finir un livre Été avant le 31 juillet', book => has(book, {saisons: ['ete']})],
  8: ['À la plage', 'Finir un livre Été avant le 31 août', book => has(book, {saisons: ['ete']})],
  9: ['La rentrée', 'Finir un livre Rentrée avant le 30 septembre', book => has(book, {saisons: ['rentree']}) || /academia|campus|universit/i.test(String(book.genres) + String(book.subgenres))],
  10: ['Les frissons', 'Finir un livre Halloween ou Frissonner avant le 31 octobre', book => has(book, {envies: ['frissons'], saisons: ['halloween']}) || /thriller|suspense|murder|horreur|polar/i.test(String(book.genres))],
};
function has(book, {envies = [], saisons = []}) {
  const e = enviesOf(book), s = saisonsOf(book);
  return envies.some(id => e.includes(id)) || saisons.some(id => s.includes(id));
}

// Tirage stable (même grille sur tous les appareils pour une même saison).
function seeded(text) {
  let h = 2166136261;
  for (const ch of text) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
}
function pick(list, count, seed) {
  const rand = seeded(seed), pool = [...list], out = [];
  while (pool.length && out.length < count) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return out;
}

function classifyEpoque(text) {
  const value = norm(text);
  if (!value) return '';
  if (/monde imaginaire|fantastique|fantasy|royaume|empire/.test(value)) return 'imaginaire';
  if (/de nos jours|contemporaine|aujourd hui/.test(value)) return 'present';
  return 'autre';
}
const firstLetter = title => { const t = String(title || '').trim().replace(ARTICLES, ''); const c = norm(t).charAt(0).toUpperCase(); return /[A-Z]/.test(c) ? c : ''; };

// ─── le calcul ────────────────────────────────────────────────────────────────
// Une fiche abîmée (champ vide, mauvais type) ne doit pas bloquer le calcul : chaque livre est remis au propre.
const textOf = value => typeof value === 'string' ? value : typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
const listOf = value => (Array.isArray(value) ? value : [value]).filter(item => typeof item === 'string' && item.trim());
const objectOf = value => value && typeof value === 'object' && !Array.isArray(value) ? value : null;
function cleanBook(book, index) {
  const promesse = objectOf(book.promesse);
  return {
    ...book,
    id: textOf(book.id) || `livre-${index}`, title: textOf(book.title), author: textOf(book.author), status: textOf(book.status),
    genres: listOf(book.genres), subgenres: listOf(book.subgenres), tropes: listOf(book.tropes), epoque: textOf(book.epoque),
    saga: textOf(book.saga), sagaRelation: textOf(book.sagaRelation), spinOffOf: textOf(book.spinOffOf),
    readingPriority: textOf(book.readingPriority), publicationDate: textOf(book.publicationDate),
    readingEnd: objectOf(book.readingEnd), readingStart: objectOf(book.readingStart),
    promesse: promesse && {...promesse, envies: listOf(promesse.envies), saisons: listOf(promesse.saisons)},
    tomeRecap: objectOf(book.tomeRecap), readerAnnotations: objectOf(book.readerAnnotations) || (Array.isArray(book.readerAnnotations) ? book.readerAnnotations : null),
    readingOpinion: textOf(book.readingOpinion),
  };
}

// Toutes les lectures finies d'un livre : celle de sa fiche, et celles d'avant une relecture (readingHistory).
// Une même fin notée deux fois ne compte qu'une fois.
function readingsOf(book, i) {
  const past = (Array.isArray(book.readingHistory) ? book.readingHistory : []).filter(item => item && typeof item === 'object');
  const seen = new Set();
  return [...(book.status === 'Terminé' ? [book] : []), ...past].map(record => ({book, date: endOf(record), start: dateOf(record.readingStart), at: Number(record.finishedAt) || 0, i}))
    .filter(item => item.date && !seen.has(keyOf(item.date)) && seen.add(keyOf(item.date)));
}
const hasRead = book => book.status === 'Terminé' || readingsOf(book, 0).length > 0;
const byDate = (a, b) => keyOf(a.date) - keyOf(b.date) || a.at - b.at || a.i - b.i;

// Les lectures d'un côté de la bibliothèque. F : chaque livre une fois, à sa première lecture (relire un livre ne retire donc aucun badge) ;
// dated : toutes les lectures qui ont un mois, relectures comprises, pour ce qui se joue mois par mois.
function scopeOf(list) {
  const read = list.filter(hasRead);
  const readings = read.flatMap(readingsOf).sort(byDate);
  const first = new Set();
  const F = readings.filter(item => !first.has(item.book) && first.add(item.book));
  return {books: list, read, F, pile: list.filter(book => book.status === 'À lire'), dated: readings.filter(item => item.date.m)};
}
// « Le prochain » : le plus avancé, badge pas encore gagné ou étape suivante (secrets non trouvés exclus).
export function nextOf(badges) {
  const candidates = badges.filter(b => b.next && !(b.secret && !b.won) && b.next.need > 1 && b.next.have > 0);
  return candidates.sort((a, b) => b.next.have / b.next.need - a.next.have / a.next.need)[0] || null;
}

export function computeSuccesses(allBooks = [], {now = new Date(), prefs = {}, isManga = isMangaBook, mangaSeries = {}, discoveries = []} = {}) {
  const today = {y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate()};
  if (!prefs || typeof prefs !== 'object') prefs = {};
  const cleaned = (Array.isArray(allBooks) ? allBooks : []).filter(book => book && typeof book === 'object' && !book.deleted).map(cleanBook);
  const mangaTest = book => { try { return Boolean(isManga(book)); } catch { return isMangaBook(book); } };
  // Trois côtés : les romans, les mangas, et tout ensemble pour les défis globaux.
  const ALL = scopeOf(cleaned), R = scopeOf(cleaned.filter(book => !mangaTest(book))), M = scopeOf(cleaned.filter(mangaTest));
  // Grilles du bingo et défis du mois déjà tirés : gardés tels quels, un ajout de livres ne les change plus (déc. 2026).
  const kept = objectOf(prefs.tirages) || {};
  const keptGrids = objectOf(kept.bingo) || {}, keptMonths = objectOf(kept.mois) || {};
  const draws = {bingo: {}, mois: {}};
  const monthKey = (side, y, m) => `${side}-${y}-${String(m).padStart(2, '0')}`;
  // Le modèle tiré pour ce mois s'il est gardé, sinon celui du calcul (gardé à son tour pour le mois en cours).
  function monthDraw(side, y, m, templates, idOf, fresh) {
    const key = monthKey(side, y, m);
    const known = templates.find(t => idOf(t) === keptMonths[key]);
    if (known) return known;
    const drawn = fresh();
    if (y === today.y && m === today.m) draws.mois[key] = idOf(drawn);
    return drawn;
  }
  const height = Number(prefs.height) > 100 && Number(prefs.height) < 230 ? Number(prefs.height) : 165;
  const badges = [], challenges = [];
  let scope = 'romans';
  const push = b => { b.scope = scope; if (scope === 'global') b.family = 'global'; badges.push(b); return b; };
  const pushChallenge = c => { c.scope = scope; challenges.push(c); };
  const ref = item => item ? {id: item.book.id, title: item.book.title} : null;
  const pagesOf = book => Number(book.pageCount) || Number(book.promesse?.pages) || 0;
  // Paliers sur une suite : chaque élément fait monter la valeur.
  function tiered(def, values, thresholds, labels, booksThatCount) {
    let value = 0;
    const tiers = thresholds.map((threshold, i) => ({label: labels[i], threshold, at: null, book: null}));
    for (const {item, add} of values) {
      value += add;
      for (const tier of tiers) if (!tier.at && value >= tier.threshold) { tier.at = item.date; tier.book = ref(item); }
    }
    return {...def, kind: 'tiers', tiers, value, books: booksThatCount};
  }
  // Palier atteint par une valeur qui peut aussi redescendre (la meilleure série, le meilleur mois…).
  function bestOf(def, steps, thresholds, labels, current, booksThatCount) {
    const tiers = thresholds.map((threshold, i) => ({label: labels[i], threshold, at: null, book: null}));
    let best = 0;
    for (const {item, value} of steps) {
      best = Math.max(best, value);
      for (const tier of tiers) if (!tier.at && value >= tier.threshold) { tier.at = item.date; tier.book = ref(item); }
    }
    return {...def, kind: 'tiers', tiers, value: best, current, books: booksThatCount};
  }
  function single(def, item, progress = null, booksThatCount = []) {
    return {...def, kind: 'single', tiers: [{label: def.name, threshold: 1, at: item?.date || null, book: ref(item)}], value: item ? 1 : 0, progress, books: booksThatCount};
  }
  function checklist(def, entries) {
    // entries : [{id, label, first: item|null, count}]
    const done = entries.filter(entry => entry.first);
    const last = done.length === entries.length ? done.reduce((a, b) => keyOf(a.first.date) >= keyOf(b.first.date) ? a : b) : null;
    return {...def, kind: 'checklist', items: entries.map(({id, label, first, count}) => ({id, label, done: Boolean(first), count, book: ref(first)})),
      tiers: [{label: def.name, threshold: entries.length, at: last?.first.date || null, book: ref(last?.first)}], value: done.length, need: entries.length,
      books: [...new Set(entries.flatMap(entry => entry.items || []))]};
  }
  const idsOf = items => [...items].reverse().map(item => item.book.id);

  // ── Romans
  scope = 'romans';
  {
    const {books, read, F, pile, dated} = R;
    // ── Ce que je lis
    push(tiered({id: 'tourne-pages', family: 'lis', name: 'Tourne-pages', glyph: 'book', rule: 'Des livres lus'},
      F.map(item => ({item, add: 1})), [1, 10, 25, 50, 100, 250], ['1 livre', '10 livres', '25 livres', '50 livres', '100 livres', '250 livres'], idsOf(F)));
    {
      const cm = value => value >= 100 ? `${(value / 100).toLocaleString('fr-FR', {maximumFractionDigits: 2})} m` : `${Math.round(value)} cm`;
      const b = tiered({id: 'pile', family: 'lis', name: 'La pile qui monte', glyph: 'stack', rule: 'Tes pages lues, empilées'},
        F.map(item => ({item, add: Math.max(0, ...audio.readings(item.book).filter(audio.endOf).map(reading => audio.pagesRead(reading, pagesOf(item.book))))})), [2000, 10000, 20000, height * 200, 50000], ['10 cm', '50 cm', '1 m', cm(height), '2,50 m'], idsOf(F));
      b.unit = 'pages'; b.display = pages => cm(pages / 200);
      push(b);
    }
    const big = min => F.filter(item => pagesOf(item.book) >= min);
    push(single({id: 'pave', family: 'lis', name: 'Le pavé', glyph: 'brick', rule: 'Finir un livre de 700 pages ou plus'}, big(700)[0], null, idsOf(big(700))));
    push(single({id: 'parpaing', family: 'lis', name: 'Le parpaing', glyph: 'brick', secret: true, hint: 'Plus lourd qu’un pavé…', rule: 'Finir un livre de 1 000 pages ou plus'}, big(1000)[0], null, idsOf(big(1000))));

    // Sagas
    const sagas = new Map();
    for (const item of F) {
      const key = norm(item.book.saga);
      if (!key) continue;
      if (!sagas.has(key)) sagas.set(key, {name: item.book.saga, items: []});
      sagas.get(key).items.push(item);
    }
    const allSagaBooks = key => books.filter(book => norm(book.saga) === key);
    const finishedSagas = [];
    for (const [key, saga] of sagas) {
      const group = allSagaBooks(key);
      const manual = group.map(book => book.sagaFinished).find(value => typeof value === 'boolean');
      const declared = Math.max(0, ...group.map(book => Number(book.seriesTotal) || 0));
      const volumes = new Set(saga.items.map(item => num(item.book.volume)).filter(n => Number.isInteger(n) && n >= 1));
      const auto = declared >= 2 && Array.from({length: declared}, (_, i) => i + 1).every(n => volumes.has(n));
      if (manual ?? auto) finishedSagas.push({name: saga.name, item: saga.items[saga.items.length - 1]});
    }
    finishedSagas.sort((a, b) => keyOf(a.item.date) - keyOf(b.item.date));
    // ── Ce que j'écoute (dix badges gardés par la lectrice le 1er janvier 2027)
    {
      // Chaque livre une fois, à sa première lecture écoutée (il a pu être lu avant, ou relu depuis).
      const once = new Set();
      const all = F.flatMap(({book, i}) => audio.readings(book).filter(reading => audio.endOf(reading) && audio.listened(reading))
        .map(reading => ({book, date: audio.endOf(reading), at: Number(reading.finishedAt) || 0, i, reading}))).sort(byDate).filter(item => !once.has(item.book) && once.add(item.book));
      const part = item => audio.share(item.reading), whole = all.filter(item => part(item) >= .9), most = all.filter(item => part(item) >= .5);
      push(single({id: 'premiere-ecoute', family: 'ecoute', name: 'Première écoute', glyph: 'casque', rule: 'Écouter un livre jusqu’au bout'}, whole[0], null, idsOf(whole)));
      // Les heures s'ajoutent jour après jour, même quand le livre n'est pas fini.
      const sessions = books.flatMap((book, i) => audio.readings(book).flatMap(audio.sessions).map(s => ({...s, item: {book, date: s.date, at: 0, i}}))).sort((a, b) => byDate(a.item, b.item));
      const hours = tiered({id: 'tout-ouie', family: 'ecoute', name: 'Tout ouïe', glyph: 'oreille', rule: 'Tes heures d’écoute'},
        sessions.map(s => ({item: s.item, add: s.minutes / 60})), [10, 50, 100, 250], ['10 heures', '50 heures', '100 heures', '250 heures'], idsOf(all));
      hours.value = Math.floor(hours.value + 1e-6); hours.unit = 'heures';
      push(hours);
      push(Object.assign(tiered({id: 'raconte-encore', family: 'ecoute', name: 'Raconte encore', glyph: 'bulle', rule: 'Des livres écoutés'},
        most.map(item => ({item, add: 1})), [5, 10, 25, 50], ['5 livres', '10 livres', '25 livres', '50 livres'], idsOf(most)), {unit: 'écoutés'}));
      const both = all.filter(item => part(item) < .9);
      push(single({id: 'yeux-oreilles', family: 'ecoute', name: 'Les yeux et les oreilles', glyph: 'oeil', rule: 'Finir un livre que tu as lu et écouté'}, both[0], null, idsOf(both)));
      const long = whole.filter(item => audio.duration(item.reading) > 1200);
      push(single({id: 'vingt-heures', family: 'ecoute', name: 'Vingt heures plus tard', glyph: 'hourglass', rule: 'Finir un livre audio de plus de 20 heures'}, long[0], null, idsOf(long)));
      // Ce que l'app mesure elle-même : la minuterie, une journée d'écoute, le mode voiture.
      const heard = books.flatMap(audio.readings), listening = reading => objectOf(reading.listening) || {};
      const evenings = [...new Set(heard.flatMap(reading => listOf(listening(reading).timer)))].filter(audio.dayOf).sort();
      const onDay = key => key ? {book: sessions.find(s => s.key === key)?.item.book || {id: '', title: ''}, date: audio.dayOf(key)} : null;
      push(single({id: 'marchand-de-sable', family: 'ecoute', name: 'Marchand de sable', glyph: 'moon', rule: 'Dix soirs avec la minuterie'}, onDay(evenings[9]), {have: Math.min(evenings.length, 10), need: 10}));
      const bestDay = entries => { const days = new Map(); for (const [key, minutes] of entries) days.set(key, (days.get(key) || 0) + minutes); return [...days].sort((a, b) => a[0] < b[0] ? -1 : 1); };
      const full = bestDay(sessions.filter(s => s.inApp).map(s => [s.key, s.minutes]));
      const top = days => Math.max(0, ...days.map(([, minutes]) => minutes));
      push(single({id: 'casque-visse', family: 'ecoute', name: 'Le casque vissé sur la tête', glyph: 'tete', rule: 'Cinq heures d’écoute dans la même journée'}, onDay(full.find(([, minutes]) => minutes >= 300)?.[0]), {have: Math.min(5, Math.floor(top(full) / 60)), need: 5}));
      const road = bestDay(heard.flatMap(reading => Object.entries(objectOf(listening(reading).car) || {}).filter(([key, value]) => audio.dayOf(key) && Number(value) > 0).map(([key, value]) => [key, Number(value)])));
      push(single({id: 'grand-detour', family: 'ecoute', name: 'Le grand détour', glyph: 'voiture', rule: 'Deux heures en mode voiture dans la même journée'}, onDay(road.find(([, minutes]) => minutes >= 120)?.[0]), {have: Math.min(2, Math.floor(top(road) / 60)), need: 2}));
      {
        const voices = new Map();
        let won = null, best = 0;
        for (const item of most) for (const voice of new Set(listOf(listening(item.reading).voices).map(norm))) { const n = (voices.get(voice) || 0) + 1; voices.set(voice, n); best = Math.max(best, n); if (n === 3 && !won) won = item; }
        push(single({id: 'voix-preferee', family: 'ecoute', name: 'Voix préférée', glyph: 'micro', rule: 'Trois livres lus par la même voix'}, won, {have: Math.min(best, 3), need: 3}));
      }
      const sagasHeard = finishedSagas.filter(saga => { const items = sagas.get(norm(saga.name)).items; return items.length > 1 && items.every(item => whole.some(other => other.book === item.book)); });
      push(single({id: 'saga-oreille', family: 'ecoute', name: 'Une saga dans l’oreille', glyph: 'volumes', rule: 'Écouter tous les tomes d’une saga'}, sagasHeard[0]?.item, null, sagasHeard.map(saga => saga.item.book.id)));
    }
    {
      const b = tiered({id: 'mot-de-la-fin', family: 'lis', name: 'Le mot de la fin', glyph: 'ribbon', rule: 'Finir une saga entière'},
        finishedSagas.map(saga => ({item: saga.item, add: 1})), [1, 3, 5, 10], ['1 saga', '3 sagas', '5 sagas', '10 sagas'], finishedSagas.map(saga => saga.item.book.id).reverse());
      b.unit = 'sagas'; b.names = finishedSagas.map(saga => saga.name);
      push(b);
    }
    {
      let first = null, best = 0;
      const counts = new Map();
      for (const item of F) { const key = norm(item.book.saga); if (!key) continue; const n = (counts.get(key) || 0) + 1; counts.set(key, n); best = Math.max(best, n); if (n === 5 && !first) first = item; }
      push(single({id: 'fidele', family: 'lis', name: 'Fidèle au poste', glyph: 'bookmark', rule: 'Lire 5 tomes d’une même saga'}, first, {have: Math.min(best, 5), need: 5}));
    }
    {
      let first = null, run = 0, best = 0, prev = '';
      for (const item of F) { const key = norm(item.book.saga); run = key && key === prev ? run + 1 : key ? 1 : 0; prev = key; best = Math.max(best, run); if (run === 3 && !first) first = item; }
      push(single({id: 'marathon', family: 'lis', name: 'Marathon', glyph: 'run', rule: 'Enchaîner 3 tomes d’une même saga sans autre livre entre'}, first, {have: Math.min(best, 3), need: 3}));
    }
    {
      const side = F.filter(item => /^(spin|prequelle|pr[ée]quelle|hors|nouvelle)/i.test(String(item.book.sagaRelation || '')) || String(item.book.spinOffOf || '').trim());
      push(single({id: 'pas-de-cote', family: 'lis', name: 'Le pas de côté', glyph: 'branch', rule: 'Lire un spin-off, une préquelle ou un hors-série'}, side[0], null, idsOf(side)));
    }
    {
      const seen = new Set(), steps = [];
      for (const item of F) { const genre = norm(item.book.genres?.[0]); if (genre && !seen.has(genre)) { seen.add(genre); steps.push({item, add: 1}); } }
      const b = tiered({id: 'passe-frontieres', family: 'lis', name: 'Passe-frontières', glyph: 'compass', rule: 'Lire des genres différents'}, steps, [3, 5, 10, 15], ['3 genres', '5 genres', '10 genres', '15 genres'], steps.map(step => step.item.book.id).reverse());
      b.unit = 'genres';
      push(b);
    }
    const firstWith = test => { const items = F.filter(item => test(item.book)); return {first: items[0] || null, count: items.length, items: idsOf(items)}; };
    push(checklist({id: 'roue-des-envies', family: 'lis', name: 'La roue des envies', glyph: 'wheel', rule: 'Au moins un livre de chacune des 9 envies'},
      ENVIES.map(([id, label]) => ({id, label, ...firstWith(book => enviesOf(book).includes(id))}))));
    push(checklist({id: 'quatre-saisons', family: 'lis', name: 'Les quatre saisons', glyph: 'leaf', rule: 'Un livre pour l’hiver, le printemps, l’été et l’automne'},
      QUATRE.map(([id, label]) => ({id, label, ...firstWith(book => saisonsOf(book).includes(id))}))));
    push(checklist({id: 'lunes', family: 'lis', name: 'Toutes les lunes', glyph: 'moon', rule: 'Un livre fini à chaque niveau du côté sombre, de Doux à Dark'},
      NOIRCEUR.map((label, i) => ({id: String(i + 1), label, ...firstWith(book => Number(book.promesse?.noirceur) === i + 1)}))));
    push(checklist({id: 'glacon', family: 'lis', name: 'Du glaçon à l’incendie', glyph: 'flame', rule: 'Un livre de chaque niveau de Ça chauffe'},
      SPICE.map((label, i) => ({id: String(i), label, ...firstWith(book => book.promesse && book.promesse.spice !== undefined && book.promesse.spice !== null && book.promesse.spice !== '' && Number(book.promesse.spice) === i)}))));
    push(checklist({id: 'voyageuse', family: 'lis', name: 'Voyageuse du temps', glyph: 'hourglass', rule: 'Un monde imaginaire, une autre époque et un livre de nos jours'},
      [['imaginaire', 'Un monde imaginaire'], ['autre', 'Une autre époque'], ['present', 'De nos jours']].map(([id, label]) => ({id, label, ...firstWith(book => classifyEpoque(book.epoque) === id)}))));
    const hearts = F.filter(item => item.book.coupDeCoeur === true);
    push(single({id: 'premier-battement', family: 'lis', name: 'Premier battement', glyph: 'heart', rule: 'Ton premier coup de cœur'}, hearts[0], null, idsOf(hearts)));
    push(tiered({id: 'artichaut', family: 'lis', name: 'Cœur d’artichaut', glyph: 'hearts', rule: 'Des coups de cœur'},
      hearts.map(item => ({item, add: 1})), [5, 10, 25, 50], ['5 coups de cœur', '10 coups de cœur', '25 coups de cœur', '50 coups de cœur'], idsOf(hearts)));
    const fives = F.filter(item => Number(item.book.rating) >= 5);
    push(single({id: 'cinq-etoiles', family: 'lis', name: 'Cinq étoiles', glyph: 'star', rule: 'Donner 5 / 5 à un livre'}, fives[0], null, idsOf(fives)));
    const harsh = F.filter(item => Number(item.book.rating) > 0 && Number(item.book.rating) <= 2.5);
    push(single({id: 'dent-dure', family: 'lis', name: 'La dent dure', glyph: 'fang', secret: true, hint: 'Un livre qui t’a déçue…', rule: 'Donner 2,5 / 5 ou moins'}, harsh[0], null, idsOf(harsh)));
    {
      const counts = new Map(), steps = [];
      let best = 0, bestName = '';
      for (const item of F) {
        const key = norm(item.book.author);
        if (!key) continue;
        const n = (counts.get(key) || 0) + 1; counts.set(key, n);
        if (n > best) { best = n; bestName = item.book.author; }
        steps.push({item, value: n});
      }
      const b = bestOf({id: 'inconditionnelle', family: 'lis', name: 'Inconditionnelle', glyph: 'quill', rule: 'Des livres d’une même autrice'}, steps, [3, 5, 10], ['3 livres', '5 livres', '10 livres'], best,
        idsOf(F.filter(item => norm(item.book.author) === norm(bestName))));
      b.unit = 'livres'; b.leader = bestName;
      push(b);
    }

    // ── Ma façon de lire
    {
      const months = new Map();
      for (const item of dated) { const k = monthIndex(item.date); if (!months.has(k)) months.set(k, item); }
      const steps = [];
      let run = 0, prev = null;
      for (const [k, item] of [...months.entries()].sort((a, b) => a[0] - b[0])) { run = prev !== null && k === prev + 1 ? run + 1 : 1; prev = k; steps.push({item, value: run}); }
      const thisMonth = monthIndex(today);
      let current = 0;
      for (let k = months.has(thisMonth) ? thisMonth : thisMonth - 1; months.has(k); k--) current++;
      const b = bestOf({id: 'fil-rouge', family: 'facon', name: 'Fil rouge', glyph: 'thread', rule: 'Au moins un livre fini chaque mois, plusieurs mois de suite'}, steps, [3, 6, 12], ['3 mois', '6 mois', '12 mois'], current, []);
      b.unit = 'mois';
      push(b);
    }
    {
      const counts = new Map(), steps = [];
      let best = {n: 0, date: null};
      for (const item of dated) { const k = monthIndex(item.date); const n = (counts.get(k) || 0) + 1; counts.set(k, n); steps.push({item, value: n}); if (n > best.n) best = {n, date: item.date}; }
      const b = bestOf({id: 'mois-record', family: 'facon', name: 'Mois record', glyph: 'calendar', rule: 'Beaucoup de livres finis dans un même mois'}, steps, [5, 10, 15], ['5 livres', '10 livres', '15 livres'], best.n, []);
      b.unit = 'livres'; b.record = best;
      push(b);
    }
    const fullDates = F.filter(item => item.start && item.start.m && item.start.d && item.date.m && item.date.d);
    const fast = fullDates.filter(item => { const days = daysBetween(item.start, item.date); return days >= 0 && days <= 7; });
    push(single({id: 'une-traite', family: 'facon', name: 'D’une traite', glyph: 'bolt', rule: 'Finir un livre en 7 jours ou moins'}, fast[0], null, idsOf(fast)));
    const night = fullDates.filter(item => daysBetween(item.start, item.date) === 0);
    push(single({id: 'nuit-blanche', family: 'facon', name: 'Nuit blanche', glyph: 'moon', secret: true, hint: 'Une nuit suffit…', rule: 'Commencer et finir un livre le même jour'}, night[0], null, idsOf(night)));
    {
      let back = null;
      for (let i = 1; i < dated.length; i++) if (monthIndex(dated[i].date) - monthIndex(dated[i - 1].date) >= 3) { back = dated[i]; break; }
      push(single({id: 'grand-retour', family: 'facon', name: 'Le grand retour', glyph: 'sunrise', secret: true, hint: 'Après une longue pause…', rule: 'Finir un livre après 2 mois sans lecture terminée'}, back));
    }
    const opinions = F.filter(item => String(item.book.readingOpinion || '').trim());
    push(tiered({id: 'plume', family: 'facon', name: 'Plume', glyph: 'quill', rule: 'Des avis écrits'}, opinions.map(item => ({item, add: 1})), [1, 10, 25, 50], ['1 avis', '10 avis', '25 avis', '50 avis'], idsOf(opinions)));
    const recaps = F.filter(item => String(item.book.tomeRecap?.text || '').trim());
    push(tiered({id: 'precedemment', family: 'facon', name: 'Précédemment…', glyph: 'book', rule: 'Des petits livres terminés'}, recaps.map(item => ({item, add: 1})), [1, 10, 25, 50], ['1 petit livre', '10 petits livres', '25 petits livres', '50 petits livres'], idsOf(recaps)));
    {
      const notes = books.reduce((sum, book) => sum + Object.values(book.readerAnnotations || {}).filter(note => note && !note.deleted).length, 0);
      const tiers = [10, 50, 100].map((threshold, i) => ({label: ['10 notes', '50 notes', '100 notes'][i], threshold, at: notes >= threshold ? today : null, book: null, undated: true}));
      push({id: 'gardienne', family: 'facon', name: 'Gardienne des pages', glyph: 'bookmark', rule: 'Surligner ou annoter dans la liseuse', kind: 'tiers', tiers, value: notes, unit: 'notes', books: []});
    }
    const top = F.filter(item => item.book.readingPriority === 'En premier');
    push(single({id: 'tete-de-pile', family: 'facon', name: 'Tête de pile', glyph: 'crown', rule: 'Finir un livre mis En tête de ta pile'}, top[0], null, idsOf(top)));
    {
      const added = books.map(book => Number(book.addedAt)).filter(Boolean);
      const start = added.length ? fromTime(Math.min(...added)) : today;
      let won = null;
      for (let k = monthIndex(start); k < monthIndex(today); k++) {
        const y = Math.floor(k / 12), m = k % 12 + 1;
        const finished = dated.filter(item => item.date.y === y && item.date.m === m);
        const adds = books.filter(book => { const t = book.addedAt && fromTime(book.addedAt); return t && t.y === y && t.m === m; }).length;
        if (finished.length > adds) { won = finished[finished.length - 1]; break; }
      }
      const nowFinished = dated.filter(item => item.date.y === today.y && item.date.m === today.m).length;
      const nowAdded = books.filter(book => { const t = book.addedAt && fromTime(book.addedAt); return t && t.y === today.y && t.m === today.m; }).length;
      push(single({id: 'pile-fond', family: 'facon', name: 'La pile fond', glyph: 'stack', rule: 'Un mois où tu finis plus de livres que tu n’en ajoutes'}, won, {text: `Ce mois-ci : ${plural(nowFinished, 'livre fini', 'livres finis')}, ${plural(nowAdded, 'ajouté', 'ajoutés')}`}));
    }
    const forgotten = F.filter(item => item.book.addedAt && toTime(item.date) - Number(item.book.addedAt) > 183 * 86400000);
    push(single({id: 'tresor-oublie', family: 'facon', name: 'Trésor oublié', glyph: 'gem', rule: 'Finir un livre resté plus de 6 mois dans ta pile'}, forgotten[0], null, idsOf(forgotten)));
    const picks = Array.isArray(prefs.quizPicks) ? prefs.quizPicks.filter(p => p && typeof p === 'object' && p.id) : [];
    const fromQuiz = F.filter(item => picks.some(p => p.id === item.book.id && toTime(item.date) >= (p.at || 0) - 86400000));
    push(single({id: 'quiz', family: 'facon', name: 'Le quiz avait raison', glyph: 'dice', rule: 'Finir un livre proposé par le quiz'}, fromQuiz[0], null, idsOf(fromQuiz)));

    // ── Défis romans
    {
      // Bingo : 9 tropes tirés parmi ceux de ta bibliothèque (au moins 2 livres), une grille par saison.
      const freq = new Map();
      for (const book of [...pile, ...read]) for (const trope of book.tropes || []) { const k = norm(trope); if (!k) continue; const e = freq.get(k) || {label: trope, n: 0}; e.n++; freq.set(k, e); }
      const pool = [...freq.entries()].filter(([, e]) => e.n >= 2).sort((a, b) => a[0].localeCompare(b[0]));
      const gridFor = key => {
        const known = textOf(keptGrids[key]).split('\n').filter(Boolean);
        if (known.length === 9) return known.map(label => ({key: norm(label), label}));
        const grid = pick(pool, 9, 'bingo-' + key).map(([k, e]) => ({key: k, label: e.label}));
        if (grid.length === 9) draws.bingo[key] = grid.map(cell => cell.label).join('\n');
        return grid;
      };
      const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
      const bySeason = new Map();
      for (const item of dated) { const s = seasonOf(item.date); if (!bySeason.has(s.key)) bySeason.set(s.key, []); bySeason.get(s.key).push(item); }
      const tiers = [{label: 'Une ligne', threshold: 1, at: null, book: null}, {label: 'La grille pleine', threshold: 2, at: null, book: null}];
      const evaluate = (key, items) => {
        const grid = gridFor(key), ticked = new Array(9).fill(null);
        for (const item of items) {
          const mine = new Set((item.book.tropes || []).map(norm));
          grid.forEach((cell, i) => { if (!ticked[i] && mine.has(cell.key)) ticked[i] = item; });
          const lines = LINES.filter(line => line.every(i => ticked[i])).length;
          if (lines && !tiers[0].at) { tiers[0].at = item.date; tiers[0].book = ref(item); }
          if (ticked.every(Boolean) && !tiers[1].at) { tiers[1].at = item.date; tiers[1].book = ref(item); }
        }
        return {grid, ticked};
      };
      for (const [key, items] of [...bySeason.entries()].sort()) evaluate(key, items);
      const season = seasonOf(today);
      const {grid, ticked} = evaluate(season.key, bySeason.get(season.key) || []);
      const lines = LINES.filter(line => line.every(i => ticked[i])).length;
      push({id: 'bingo', family: 'defis', name: 'Bingo des tropes', glyph: 'grid', rule: 'Une grille de 9 tropes par saison : une ligne, puis la grille pleine', kind: 'tiers', tiers, value: tiers.filter(t => t.at).length, books: []});
      const missing = grid.filter((cell, i) => !ticked[i]).map(cell => cell.key);
      // Moins de 9 tropes dans la bibliothèque : pas de grille à proposer pour l'instant.
      if (grid.length === 9) pushChallenge({id: 'bingo', kind: 'bingo', badge: 'bingo', kicker: `Bingo ${season.label}`, name: 'Bingo des tropes', rule: 'Chaque livre fini cette saison coche ses tropes',
        cells: grid.map((cell, i) => ({label: cell.label, done: Boolean(ticked[i]), book: ref(ticked[i])})), have: ticked.filter(Boolean).length, need: 9, lines,
        books: [...new Set(ticked.filter(Boolean).map(item => item.book.id))],
        suggestions: pile.filter(book => (book.tropes || []).some(t => missing.includes(norm(t)))).map(book => book.id)});
    }
    {
      let lift = null;
      for (let i = 1; i < F.length; i++) {
        const a = enviesOf(F[i - 1].book), b = enviesOf(F[i].book);
        if ((a.includes('sombre') && b.includes('blottir')) || (a.includes('blottir') && b.includes('sombre'))) { lift = F[i]; break; }
      }
      push(single({id: 'ascenseur', family: 'defis', name: 'Ascenseur émotionnel', glyph: 'lift', rule: 'Finir un livre Me blottir juste après un livre Du sombre, ou l’inverse'}, lift));
    }
    {
      const letters = new Map();
      for (const item of F) { const l = firstLetter(item.book.title); if (l && !letters.has(l)) letters.set(l, item); }
      const ALPHA = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
      const done = ALPHA.filter(l => letters.has(l));
      const last = done.length === 26 ? [...letters.values()].sort((a, b) => keyOf(b.date) - keyOf(a.date))[0] : null;
      push({id: 'abecedaire', family: 'defis', name: 'Abécédaire', glyph: 'abc', rule: 'Un livre fini pour chaque lettre, d’après la première lettre du titre', kind: 'single',
        tiers: [{label: 'Abécédaire', threshold: 26, at: last?.date || null, book: ref(last)}], value: done.length ? (last ? 1 : 0) : 0, progress: {have: done.length, need: 26}, books: idsOf([...letters.values()].sort((a, b) => keyOf(a.date) - keyOf(b.date)))});
      const missing = ALPHA.filter(l => !letters.has(l));
      pushChallenge({id: 'abecedaire', kind: 'abecedaire', badge: 'abecedaire', kicker: 'Au long cours', name: 'Abécédaire', rule: 'Un livre fini pour chaque lettre, d’après la première lettre du titre',
        letters: ALPHA.map(l => ({letter: l, done: letters.has(l), book: ref(letters.get(l))})), have: done.length, need: 26, missing,
        books: idsOf([...letters.values()].sort((a, b) => keyOf(a.date) - keyOf(b.date))),
        suggestions: missing.map(l => ({letter: l, books: pile.filter(book => firstLetter(book.title) === l).map(book => book.id)}))});
    }
    {
      // Défi du mois : tiré parmi des modèles qui ont au moins un livre possible dans ta pile.
      const TEMPLATES = [
        ['tete', 'En tête de ma pile', 'Finir un livre mis En tête de ta pile', book => book.readingPriority === 'En premier'],
        ['pave', 'Un pavé ce mois-ci', 'Finir un livre de 600 pages ou plus', book => pagesOf(book) >= 600],
        ['court', 'Un livre court', 'Finir un livre de moins de 400 pages', book => pagesOf(book) > 0 && pagesOf(book) < 400],
        ['sortie', 'Une sortie de l’année', 'Finir un livre paru cette année', (book, y) => String(book.publicationDate || '').startsWith(String(y))],
        ['suite', 'La suite d’une saga', 'Finir le tome suivant d’une saga commencée', book => { const key = norm(book.saga); if (!key) return false; const v = num(book.volume); return read.some(other => norm(other.saga) === key && num(other.volume) === v - 1); }],
      ];
      const monthTemplate = (y, m) => { const usable = TEMPLATES.filter(t => pile.some(book => t[3](book, y)) || y * 12 + m < monthIndex(today) + 1); const list = usable.length ? usable : TEMPLATES; return monthDraw('romans', y, m, TEMPLATES, t => t[0], () => list[(y * 12 + m) % list.length]); };
      let won = null;
      for (const item of dated) { const t = monthTemplate(item.date.y, item.date.m); if (t[3](item.book, item.date.y)) { won = item; break; } }
      push(single({id: 'defi-du-mois', family: 'defis', name: 'Le défi du mois', glyph: 'calendar', rule: 'Chaque mois, un petit défi tiré de ta pile'}, won));
      const t = monthTemplate(today.y, today.m);
      const done = dated.filter(item => item.date.y === today.y && item.date.m === today.m && t[3](item.book, today.y));
      const end = new Date(today.y, today.m, 0);
      pushChallenge({id: 'defi-du-mois', kind: 'mois', badge: 'defi-du-mois', kicker: 'Défi du mois', name: t[1], rule: t[2], have: done.length ? 1 : 0, need: 1,
        daysLeft: Math.max(0, Math.ceil((end - now) / 86400000)), books: idsOf(done), suggestions: pile.filter(book => t[3](book, today.y)).map(book => book.id)});
    }
    {
      const seen = new Set();
      let out = null;
      F.forEach((item, i) => { const genre = norm(item.book.genres?.[0]); if (!genre) return; if (i >= 10 && !seen.has(genre) && !out) out = item; seen.add(genre); });
      push(single({id: 'hors-zone', family: 'defis', name: 'Hors de ma zone', glyph: 'compass', rule: 'Finir un livre d’un genre que tu n’avais jamais lu'}, out));
    }
    {
      const random = picks.filter(p => p.random);
      const doneRandom = random.filter(p => F.some(item => item.book.id === p.id));
      const third = doneRandom.length >= 3 ? F.filter(item => doneRandom.some(p => p.id === item.book.id))[2] : null;
      push(single({id: 'hasard', family: 'defis', name: 'Le hasard fait bien les choses', glyph: 'dice', rule: 'Laisser le quiz choisir au hasard 3 fois et lire ses 3 livres'}, third, {have: Math.min(doneRandom.length, 3), need: 3}));
    }
  }

  // ── Défis globaux : romans et mangas comptent ensemble
  scope = 'global';
  {
    const {F, pile, dated} = ALL;
    {
      const won = dated.filter(item => RENDEZ_VOUS[item.date.m]?.[2](item.book));
      push(single({id: 'rendez-vous', family: 'defis', name: 'Les rendez-vous de l’année', glyph: 'calendar', rule: 'Un rendez-vous par saison, à regagner chaque année'}, won[0], null, idsOf(won)));
      const month = RENDEZ_VOUS[today.m] ? today.m : [2, 7, 8, 9, 10, 12].find(m => m > today.m) || 12;
      const [name, rule, test] = RENDEZ_VOUS[month];
      const done = dated.filter(item => item.date.y === today.y && item.date.m === month && test(item.book));
      const end = new Date(today.y, month, 0);
      pushChallenge({id: 'rendez-vous', kind: 'rendez-vous', badge: 'rendez-vous', kicker: `Rendez-vous de ${MOIS[month - 1]}`, name, rule, have: done.length ? 1 : 0, need: 1,
        daysLeft: month === today.m ? Math.max(0, Math.ceil((end - now) / 86400000)) : null, books: idsOf(done), suggestions: pile.filter(test).map(book => book.id)});
    }
    {
      const fresh = F.filter(item => { const p = String(item.book.publicationDate || '').match(/^(\d{4})-(\d{2})/); return p && Number(p[1]) === item.date.y && Number(p[2]) === item.date.m; });
      push(single({id: 'a-peine-sorti', family: 'defis', name: 'À peine sorti', glyph: 'seed', rule: 'Finir un livre le mois de sa sortie'}, fresh[0], null, idsOf(fresh)));
    }
    {
      // Un roman et un manga finis dans le même mois.
      const months = new Map(), steps = [];
      for (const item of dated) {
        const k = monthIndex(item.date);
        const seen = months.get(k) || {roman: false, manga: false, both: false};
        if (mangaTest(item.book)) seen.manga = true; else seen.roman = true;
        months.set(k, seen);
        if (seen.roman && seen.manga && !seen.both) { seen.both = true; steps.push({item, add: 1}); }
      }
      const b = tiered({id: 'deux-mondes', family: 'global', name: 'Entre deux mondes', glyph: 'two', rule: 'Finir un roman et un manga dans le même mois'},
        steps, [1, 3, 6, 12], ['1 mois', '3 mois', '6 mois', '12 mois'], steps.map(step => step.item.book.id).reverse());
      b.unit = 'mois';
      push(b);
    }
    {
      const own = (Array.isArray(prefs.challenges) ? prefs.challenges : []).filter(c => c && c.id);
      let firstDone = null;
      for (const c of own) {
        const start = c.start ? fromTime(c.start) : null;
        const until = c.until ? fromTime(c.until) : null;
        const inside = dated.filter(item => (!start || keyOf(item.date) >= keyOf(start)) && (!until || keyOf(item.date) <= keyOf(until)));
        const match = inside.filter(item => {
          const book = item.book;
          if (c.scope === 'pile' && !(Number(book.addedAt) && (!c.start || Number(book.addedAt) <= c.start))) return false;
          if (c.kind === 'saga') return norm(book.saga) === norm(c.saga);
          if (c.kind === 'genre') return (book.genres || []).some(g => norm(g) === norm(c.genre));
          if (c.kind === 'list') return (c.bookIds || []).includes(book.id);
          return true;
        });
        const value = c.kind === 'pages' ? match.reduce((s, item) => s + pagesOf(item.book), 0) : match.length;
        const need = c.kind === 'list' ? (c.bookIds || []).length : c.kind === 'saga' ? Math.max(1, Number(c.count) || 1) : Math.max(1, Number(c.count) || 1);
        let reached = null, sum = 0;
        for (const item of match) { sum += c.kind === 'pages' ? pagesOf(item.book) : 1; if (sum >= need) { reached = item; break; } }
        if (reached && (!firstDone || keyOf(reached.date) < keyOf(firstDone.date))) firstDone = reached;
        pushChallenge({id: c.id, kind: 'perso', own: true, kicker: 'Mon défi', name: c.name || 'Mon défi', rule: c.summary || '', have: Math.min(value, need), need, unit: c.kind === 'pages' ? 'pages' : 'livres', done: Boolean(reached),
          daysLeft: until ? Math.max(0, Math.ceil((toTime(until) + 86400000 - now) / 86400000)) : null, books: idsOf(match),
          suggestions: pile.filter(book => c.kind === 'saga' ? norm(book.saga) === norm(c.saga) : c.kind === 'genre' ? (book.genres || []).some(g => norm(g) === norm(c.genre)) : c.kind === 'list' ? (c.bookIds || []).includes(book.id) : true).map(book => book.id)});
      }
      push(single({id: 'mes-defis', family: 'defis', name: 'Mes propres défis', glyph: 'seed', rule: 'Réussir un défi que tu as créé'}, firstDone));
    }
    {
      const first = F[0];
      const anniversary = first && first.date.m ? {y: first.date.y + 1, m: first.date.m, d: first.date.d} : null;
      const won = anniversary && keyOf(anniversary) <= keyOf(today) ? {date: anniversary, book: first.book} : null;
      push(single({id: 'un-an', family: 'defis', name: 'Un an entre les pages', glyph: 'cake', rule: 'L’anniversaire de ton premier livre lu'}, won));
    }
  }

  // ── Mangas : des tomes et des séries
  scope = 'mangas';
  {
    const {books, F, pile, dated} = M;
    const volumeOf = book => num(book.volume);
    const todayIso = `${today.y}-${String(today.m).padStart(2, '0')}-${String(today.d).padStart(2, '0')}`;
    const found = (Array.isArray(discoveries) ? discoveries : []).filter(item => item && typeof item === 'object' && (item.saga || item.series));
    const store = mangaSeries && typeof mangaSeries === 'object' && !Array.isArray(mangaSeries) ? mangaSeries : {};
    // Chaque série : ses tomes, ce qui est rangé pour elle (nombre de tomes, sceau, coup de cœur, note, avis) et ses sorties annoncées.
    const series = new Map();
    for (const book of books) {
      const name = String(book.saga || book.series || '').trim();
      const key = mangaKey(name);
      if (!key) continue;
      if (!series.has(key)) series.set(key, {key, name, volumes: [], items: []});
      series.get(key).volumes.push(book);
    }
    const seriesOf = book => series.get(mangaKey(book.saga || book.series)) || null;
    for (const item of F) seriesOf(item.book)?.items.push(item);
    for (const s of series.values()) {
      const data = store[s.key] && typeof store[s.key] === 'object' ? store[s.key] : {};
      s.data = data;
      const owned = s.volumes.map(volumeOf).filter(n => Number.isInteger(n) && n >= 1);
      const coming = found.filter(item => mangaKey(item.saga || item.series) === s.key);
      const comingNumbers = coming.map(item => num(item.volume)).filter(n => Number.isInteger(n) && n >= 1);
      s.declared = Math.max(0, Number(data.tomes) || 0, ...s.volumes.map(book => Number(book.seriesTotal) || 0));
      s.total = Math.max(0, s.declared, ...owned, ...comingNumbers);
      // Une sortie annoncée (date à venir dans la veille des parutions) : la série n'est pas terminée.
      s.announced = coming.some(item => String(item.publicationDate || item.date || '') > todayIso);
      s.readNumbers = new Set(s.volumes.filter(hasRead).map(volumeOf).filter(n => Number.isInteger(n) && n >= 1));
      // Bouclée : le nombre de tomes est connu, rien n'est annoncé, et tous les tomes sont lus.
      s.finished = s.declared >= 2 && !s.announced && Array.from({length: s.total}, (_, i) => i + 1).every(n => s.readNumbers.has(n));
      s.first = s.items[0] || null;
      s.last = s.items[s.items.length - 1] || null;
      s.seal = sealKey(data.seal) || s.volumes.flatMap(book => [...book.genres, ...book.subgenres]).map(sealKey).find(Boolean) || '';
      s.author = String(typeof data.author === 'string' && data.author.trim() ? data.author : s.volumes.find(book => book.author)?.author || '').trim();
      s.favorite = typeof data.favorite === 'boolean' ? data.favorite : s.volumes.some(book => book.coupDeCoeur === true);
      s.rating = Number(data.rating) > 0 ? Number(data.rating) : 0;
    }
    const list = [...series.values()];
    const sealOfBook = book => seriesOf(book)?.seal || [...book.genres, ...book.subgenres].map(sealKey).find(Boolean) || '';
    const finished = list.filter(s => s.finished && s.last).sort((a, b) => keyOf(a.last.date) - keyOf(b.last.date));

    // Ce que je lis
    push(Object.assign(tiered({id: 'm-tomes', family: 'lis', name: 'Tome après tome', glyph: 'volumes', rule: 'Des tomes lus'},
      F.map(item => ({item, add: 1})), [1, 10, 25, 50, 100, 250], ['1 tome', '10 tomes', '25 tomes', '50 tomes', '100 tomes', '250 tomes'], idsOf(F)), {unit: 'tomes'}));
    push(Object.assign(tiered({id: 'm-series', family: 'lis', name: 'Séries bouclées', glyph: 'ribbon', rule: 'Lire tous les tomes d’une série terminée'},
      finished.map(s => ({item: s.last, add: 1})), [1, 3, 5, 10], ['1 série', '3 séries', '5 séries', '10 séries'], finished.map(s => s.last.book.id).reverse()),
    {unit: 'séries', names: finished.map(s => s.name)}));
    {
      const started = new Set(), steps = [];
      for (const item of F) { const s = seriesOf(item.book); if (s && !started.has(s.key)) { started.add(s.key); steps.push({item, add: 1}); } }
      push(Object.assign(tiered({id: 'm-premiers', family: 'lis', name: 'Nouvelles séries', glyph: 'seed', rule: 'Commencer des séries différentes'},
        steps, [1, 5, 10, 25], ['1 série', '5 séries', '10 séries', '25 séries'], steps.map(step => step.item.book.id).reverse()), {unit: 'séries'}));
    }
    {
      let first = null, best = 0;
      const counts = new Map();
      for (const item of F) { const s = seriesOf(item.book); if (!s) continue; const n = (counts.get(s.key) || 0) + 1; counts.set(s.key, n); best = Math.max(best, n); if (n === 10 && !first) first = item; }
      push(single({id: 'm-fidele', family: 'lis', name: 'Fidèle à la série', glyph: 'bookmark', rule: 'Lire 10 tomes d’une même série'}, first, {have: Math.min(best, 10), need: 10}));
    }
    {
      let first = null, run = 0, best = 0, prev = '';
      for (const item of F) { const key = seriesOf(item.book)?.key || ''; run = key && key === prev ? run + 1 : key ? 1 : 0; prev = key; best = Math.max(best, run); if (run === 5 && !first) first = item; }
      push(single({id: 'm-rafale', family: 'lis', name: 'Tomes en rafale', glyph: 'run', rule: 'Enchaîner 5 tomes d’une même série sans autre manga entre'}, first, {have: Math.min(best, 5), need: 5}));
    }
    const longer = min => finished.filter(s => s.total >= min);
    push(single({id: 'm-fresque', family: 'lis', name: 'La fresque', glyph: 'brick', rule: 'Boucler une série terminée de 20 tomes ou plus'}, longer(20)[0]?.last, null, longer(20).map(s => s.last.book.id).reverse()));
    push(single({id: 'm-epopee', family: 'lis', name: 'L’épopée', glyph: 'brick', secret: true, hint: 'Plus longue qu’une fresque…', rule: 'Boucler une série terminée de 50 tomes ou plus'}, longer(50)[0]?.last, null, longer(50).map(s => s.last.book.id).reverse()));
    {
      const bonus = F.filter(item => {
        const text = String(item.book.volume ?? '').trim(), n = volumeOf(item.book);
        return (text && !(Number.isInteger(n) && n >= 1)) || /hors|sp[ée]cial|bonus|guide|artbook|fanbook|spin/i.test(`${text} ${item.book.sagaRelation}`) || Boolean(String(item.book.spinOffOf || '').trim());
      });
      push(single({id: 'm-bonus', family: 'lis', name: 'Le tome bonus', glyph: 'branch', rule: 'Lire un hors-série, un tome spécial ou un spin-off'}, bonus[0], null, idsOf(bonus)));
    }
    {
      const hearts = list.filter(s => s.favorite && s.last).map(s => ({s, item: s.items.find(item => item.book.coupDeCoeur === true) || s.last}))
        .sort((a, b) => keyOf(a.item.date) - keyOf(b.item.date));
      push(Object.assign(tiered({id: 'm-coup-de-foudre', family: 'lis', name: 'Coup de foudre', glyph: 'heart', rule: 'Des séries coup de cœur'},
        hearts.map(h => ({item: h.item, add: 1})), [1, 3, 5, 10], ['1 série', '3 séries', '5 séries', '10 séries'], hearts.map(h => h.item.book.id).reverse()),
      {unit: 'séries', names: hearts.map(h => h.s.name)}));
    }
    {
      const seriesRated = (item, test) => { const s = seriesOf(item.book); return Boolean(s && s.rating && test(s.rating) && item === s.last); };
      const top = F.filter(item => Number(item.book.rating) >= 5 || seriesRated(item, r => r >= 5));
      push(single({id: 'm-chef-doeuvre', family: 'lis', name: 'Chef-d’œuvre', glyph: 'star', rule: 'Donner 5 / 5 à un tome ou à une série'}, top[0], null, idsOf(top)));
      const low = F.filter(item => (Number(item.book.rating) > 0 && Number(item.book.rating) <= 2.5) || seriesRated(item, r => r <= 2.5));
      push(single({id: 'm-dent-dure', family: 'lis', name: 'Pas pour moi', glyph: 'fang', secret: true, hint: 'Une série qui ne t’a pas plu…', rule: 'Donner 2,5 / 5 ou moins à un tome ou à une série'}, low[0], null, idsOf(low)));
    }
    {
      // Plusieurs séries d'un même mangaka : chaque série compte une fois, au premier tome lu.
      const perAuthor = new Map(), counted = new Set(), steps = [];
      let best = 0, bestKey = '', bestName = '';
      for (const item of F) {
        const s = seriesOf(item.book);
        const author = s?.author || item.book.author;
        const key = norm(author), id = s?.key || item.book.id;
        if (!key || counted.has(id)) continue;
        counted.add(id);
        const n = (perAuthor.get(key) || 0) + 1; perAuthor.set(key, n);
        if (n > best) { best = n; bestKey = key; bestName = author; }
        steps.push({item, value: n, key});
      }
      const b = bestOf({id: 'm-mangaka', family: 'lis', name: 'Fan d’un mangaka', glyph: 'brush', rule: 'Lire plusieurs séries d’un même mangaka'}, steps, [2, 3, 5], ['2 séries', '3 séries', '5 séries'], best,
        steps.filter(step => step.key === bestKey).map(step => step.item.book.id).reverse());
      b.unit = 'séries'; b.leader = bestName;
      push(b);
    }

    // Ma façon de lire
    {
      const months = new Map();
      for (const item of dated) { const k = monthIndex(item.date); if (!months.has(k)) months.set(k, item); }
      const steps = [];
      let run = 0, prev = null;
      for (const [k, item] of [...months.entries()].sort((a, b) => a[0] - b[0])) { run = prev !== null && k === prev + 1 ? run + 1 : 1; prev = k; steps.push({item, value: run}); }
      const thisMonth = monthIndex(today);
      let current = 0;
      for (let k = months.has(thisMonth) ? thisMonth : thisMonth - 1; months.has(k); k--) current++;
      const b = bestOf({id: 'm-fil-rouge', family: 'facon', name: 'Un tome par mois', glyph: 'thread', rule: 'Au moins un tome fini chaque mois, plusieurs mois de suite'}, steps, [3, 6, 12], ['3 mois', '6 mois', '12 mois'], current, []);
      b.unit = 'mois';
      push(b);
    }
    {
      const counts = new Map(), steps = [];
      let best = {n: 0, date: null};
      for (const item of dated) { const k = monthIndex(item.date); const n = (counts.get(k) || 0) + 1; counts.set(k, n); steps.push({item, value: n}); if (n > best.n) best = {n, date: item.date}; }
      const b = bestOf({id: 'm-mois-record', family: 'facon', name: 'Mois en rafale', glyph: 'calendar', rule: 'Beaucoup de tomes finis dans un même mois'}, steps, [10, 20, 30], ['10 tomes', '20 tomes', '30 tomes'], best.n, []);
      b.unit = 'tomes'; b.record = best;
      push(b);
    }
    {
      const days = new Map();
      let first = null, best = 0;
      for (const item of dated) { if (!item.date.d) continue; const k = keyOf(item.date); const n = (days.get(k) || 0) + 1; days.set(k, n); best = Math.max(best, n); if (n === 3 && !first) first = item; }
      push(single({id: 'm-soiree', family: 'facon', name: 'Soirée manga', glyph: 'moon', rule: 'Finir 3 tomes le même jour'}, first, {have: Math.min(best, 3), need: 3}));
    }
    {
      const fast = finished.filter(s => {
        const end = s.last.date;
        if (!end.m || !end.d) return false;
        const starts = s.volumes.map(book => dateOf(book.readingStart)).filter(d => d && d.m && d.d);
        const ends = s.items.map(item => item.date).filter(d => d.m && d.d);
        const begin = [...starts, ...ends].sort((a, b) => keyOf(a) - keyOf(b))[0];
        const days = begin ? daysBetween(begin, end) : -1;
        return days >= 0 && days <= 30;
      });
      push(single({id: 'm-express', family: 'facon', name: 'Série express', glyph: 'bolt', rule: 'Boucler une série en 30 jours ou moins'}, fast[0]?.last, null, fast.map(s => s.last.book.id).reverse()));
    }
    {
      let back = null;
      for (const s of list) {
        const items = s.items.filter(item => item.date.m);
        for (let i = 1; i < items.length; i++) {
          if (monthIndex(items[i].date) - monthIndex(items[i - 1].date) >= 6) { if (!back || keyOf(items[i].date) < keyOf(back.date)) back = items[i]; break; }
        }
      }
      push(single({id: 'm-retrouvailles', family: 'facon', name: 'Les retrouvailles', glyph: 'sunrise', secret: true, hint: 'Une série laissée de côté…', rule: 'Reprendre une série après 6 mois sans en lire un tome'}, back));
    }
    const firstPicks = F.filter(item => item.book.readingPriority === 'En premier');
    push(single({id: 'm-tete-de-pile', family: 'facon', name: 'En tête de pile', glyph: 'crown', rule: 'Finir un tome mis En tête de ta pile'}, firstPicks[0], null, idsOf(firstPicks)));
    {
      const added = books.map(book => Number(book.addedAt)).filter(Boolean);
      const start = added.length ? fromTime(Math.min(...added)) : today;
      let won = null;
      for (let k = monthIndex(start); k < monthIndex(today); k++) {
        const y = Math.floor(k / 12), m = k % 12 + 1;
        const finishedHere = dated.filter(item => item.date.y === y && item.date.m === m);
        const adds = books.filter(book => { const t = book.addedAt && fromTime(book.addedAt); return t && t.y === y && t.m === m; }).length;
        if (finishedHere.length > adds) { won = finishedHere[finishedHere.length - 1]; break; }
      }
      const nowFinished = dated.filter(item => item.date.y === today.y && item.date.m === today.m).length;
      const nowAdded = books.filter(book => { const t = book.addedAt && fromTime(book.addedAt); return t && t.y === today.y && t.m === today.m; }).length;
      push(single({id: 'm-pile-fond', family: 'facon', name: 'La pile s’allège', glyph: 'stack', rule: 'Un mois où tu finis plus de tomes que tu n’en ajoutes'}, won, {text: `Ce mois-ci : ${plural(nowFinished, 'tome fini', 'tomes finis')}, ${plural(nowAdded, 'ajouté', 'ajoutés')}`}));
    }
    const forgotten = F.filter(item => item.book.addedAt && toTime(item.date) - Number(item.book.addedAt) > 183 * 86400000);
    push(single({id: 'm-oublie', family: 'facon', name: 'Tome oublié', glyph: 'gem', rule: 'Finir un tome resté plus de 6 mois dans ta pile'}, forgotten[0], null, idsOf(forgotten)));
    {
      const steps = F.filter(item => String(item.book.readingOpinion || '').trim()).map(item => ({item, add: 1}));
      for (const s of list) if (typeof s.data.review === 'string' && s.data.review.trim() && s.last) steps.push({item: s.last, add: 1});
      steps.sort((a, b) => keyOf(a.item.date) - keyOf(b.item.date));
      push(Object.assign(tiered({id: 'm-plume', family: 'facon', name: 'La plume et le pinceau', glyph: 'quill', rule: 'Des avis écrits sur tes tomes ou tes séries'},
        steps, [1, 5, 10, 25], ['1 avis', '5 avis', '10 avis', '25 avis'], [...new Set(steps.map(step => step.item.book.id))].reverse()), {unit: 'avis'}));
    }

    // Défis mangas
    {
      // Défi du mois : tiré parmi des modèles qui ont au moins un tome possible dans ta pile.
      const readBefore = (s, n, item) => Boolean(s && s.items.some(other => other !== item && volumeOf(other.book) === n && keyOf(other.date) <= keyOf(item.date)));
      const TEMPLATES = [
        {id: 'nouvelle', name: 'Une nouvelle série', rule: 'Lire le tome 1 d’une série jamais commencée',
          pile: book => volumeOf(book) === 1 && !seriesOf(book)?.readNumbers.size,
          done: item => volumeOf(item.book) === 1 && !seriesOf(item.book)?.items.some(other => other !== item && keyOf(other.date) < keyOf(item.date))},
        {id: 'suite', name: 'La suite d’une série', rule: 'Lire le tome suivant d’une série commencée',
          pile: book => { const n = volumeOf(book); return Number.isInteger(n) && n > 1 && Boolean(seriesOf(book)?.readNumbers.has(n - 1)); },
          done: item => { const n = volumeOf(item.book); return Number.isInteger(n) && n > 1 && readBefore(seriesOf(item.book), n - 1, item); }},
        {id: 'boucler', name: 'Boucler une série', rule: 'Lire le dernier tome d’une série terminée',
          pile: book => { const s = seriesOf(book); return Boolean(s && s.declared >= 2 && !s.announced && volumeOf(book) === s.total); },
          done: item => { const s = seriesOf(item.book); return Boolean(s && s.declared >= 2 && volumeOf(item.book) === s.total); }},
        {id: 'cinq', name: 'Cinq tomes ce mois-ci', rule: 'Finir 5 tomes avant la fin du mois', need: 5, pile: () => true, done: () => true},
        {id: 'tete', name: 'En tête de ma pile', rule: 'Finir un tome mis En tête de ta pile', pile: book => book.readingPriority === 'En premier', done: item => item.book.readingPriority === 'En premier'},
      ];
      const monthTemplate = (y, m) => { const usable = TEMPLATES.filter(t => pile.some(book => t.pile(book)) || y * 12 + m < monthIndex(today) + 1); const choices = usable.length ? usable : TEMPLATES; return monthDraw('mangas', y, m, TEMPLATES, t => t.id, () => choices[(y * 12 + m) % choices.length]); };
      const byMonth = new Map();
      for (const item of dated) { const k = monthIndex(item.date); if (!byMonth.has(k)) byMonth.set(k, []); byMonth.get(k).push(item); }
      let won = null;
      for (const [k, items] of [...byMonth.entries()].sort((a, b) => a[0] - b[0])) {
        const t = monthTemplate(Math.floor(k / 12), k % 12 + 1), need = t.need || 1;
        const ok = items.filter(item => t.done(item));
        if (ok.length >= need) { won = ok[need - 1]; break; }
      }
      push(single({id: 'm-defi-du-mois', family: 'defis', name: 'Le défi du mois', glyph: 'calendar', rule: 'Chaque mois, un petit défi tiré de ta pile de mangas'}, won));
      const t = monthTemplate(today.y, today.m), need = t.need || 1;
      const done = dated.filter(item => item.date.y === today.y && item.date.m === today.m && t.done(item));
      const end = new Date(today.y, today.m, 0);
      const startedFirst = book => seriesOf(book)?.readNumbers.size ? 0 : 1;
      pushChallenge({id: 'm-defi-du-mois', kind: 'mois', badge: 'm-defi-du-mois', kicker: 'Défi du mois', name: t.name, rule: t.rule, have: Math.min(done.length, need), need,
        daysLeft: Math.max(0, Math.ceil((end - now) / 86400000)), books: idsOf(done),
        suggestions: pile.filter(book => t.pile(book)).sort((a, b) => startedFirst(a) - startedFirst(b) || (volumeOf(a) || 0) - (volumeOf(b) || 0)).map(book => book.id)});
    }
    {
      // Le tour des sceaux : un manga lu pour chacun des neuf sceaux.
      const firstBySeal = new Map(), steps = [];
      for (const item of F) { const seal = sealOfBook(item.book); if (seal && !firstBySeal.has(seal)) { firstBySeal.set(seal, item); steps.push({item, add: 1}); } }
      const b = tiered({id: 'm-sceaux', family: 'defis', name: 'Le tour des sceaux', glyph: 'seal', rule: 'Lire un manga de chacun des neuf sceaux'},
        steps, [3, 6, 9], ['3 sceaux', '6 sceaux', 'Les 9 sceaux'], steps.map(step => step.item.book.id).reverse());
      b.unit = 'sceaux'; b.names = steps.map(step => SEALS.find(([key]) => key === sealOfBook(step.item.book))?.[1]).filter(Boolean);
      push(b);
      const missing = SEALS.filter(([key]) => !firstBySeal.has(key));
      pushChallenge({id: 'm-sceaux', kind: 'sceaux', badge: 'm-sceaux', kicker: 'Au long cours', name: 'Le tour des sceaux', rule: 'Un manga lu pour chacun des neuf sceaux',
        seals: SEALS.map(([key, label, kanji]) => ({key, label, kanji, done: firstBySeal.has(key), book: ref(firstBySeal.get(key))})), have: firstBySeal.size, need: SEALS.length,
        missing: missing.map(([, label]) => label), books: steps.map(step => step.item.book.id).reverse(),
        suggestions: pile.filter(book => missing.some(([key]) => key === sealOfBook(book))).map(book => book.id)});
    }
    {
      const seen = new Set();
      let out = null;
      F.forEach((item, i) => { const seal = sealOfBook(item.book); if (!seal) return; if (i >= 10 && !seen.has(seal) && !out) out = item; seen.add(seal); });
      push(single({id: 'm-hors-zone', family: 'defis', name: 'Sceau inconnu', glyph: 'compass', rule: 'Après 10 tomes lus, finir un manga d’un sceau que tu n’avais jamais lu'}, out));
    }
  }

  // ── Ce qui se lit partout : gagné, palier suivant, rareté.
  for (const b of badges) {
    b.earned = b.tiers.filter(t => t.at).length;
    b.won = b.earned > 0;
    b.complete = b.earned === b.tiers.length;
    b.lastTier = b.tiers.length - 1;
    // Grande carte : le dernier palier, un secret, un badge à un seul niveau.
    b.tiers.forEach((tier, i) => { tier.rare = b.secret || b.tiers.length === 1 || i === b.tiers.length - 1; });
    const next = b.tiers.find(t => !t.at);
    if (next) {
      if (b.kind === 'checklist') b.next = {label: b.name, have: b.value, need: b.need};
      else if (b.kind === 'tiers') b.next = {label: next.label, have: Math.min(b.value, next.threshold), need: next.threshold};
      else if (b.progress?.need) b.next = {label: b.name, have: b.progress.have, need: b.progress.need};
      else b.next = {label: b.name, have: 0, need: 1};
    }
  }
  const won = badges.filter(b => b.won).length;
  // Chaque palier gagné, du plus ancien au plus récent : sert à la fête et à la carte de bienvenue.
  const events = badges.flatMap(b => b.tiers.map((tier, index) => ({badge: b.id, scope: b.scope, index, at: tier.at, book: tier.book, rare: tier.rare, key: `${b.id}:${index}`})).filter(e => e.at))
    .sort((a, b) => keyOf(a.at) - keyOf(b.at));
  return {badges, challenges, won, total: badges.length, next: nextOf(badges), events, finished: {romans: R.read.length, mangas: M.read.length}, height, draws};
}
