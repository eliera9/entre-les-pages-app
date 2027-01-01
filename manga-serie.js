// Fiche d'une série de manga : tous les tomes sur une seule fiche (validée avec la lectrice le 15 décembre).
// Les tomes restent des livres de la bibliothèque ; ce qui concerne toute la série (résumé, sceau, nombre de tomes,
// arcs, avis, tomes marquants) est rangé dans les réglages partagés, sous « mangaSeries ».
import {detailStatuses} from './promesse-form.js?v=ecoutes-1';

const make = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
};
const svg = (body, box = '0 0 32 32') => `<svg viewBox="${box}" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const SPARKLE = '<svg class="pal-tags-star" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round" aria-hidden="true"><path d="m8 1 1.8 5.2L15 8l-5.2 1.8L8 15 6.2 9.8 1 8l5.2-1.8Z"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const MONTHS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];

// Les neuf sceaux : le genre en langage manga, avec à qui la série s'adresse.
export const SEALS = [
  ['Kodomo', '子供', 'pour les enfants'],
  ['Shōnen', '少年', 'pour les garçons ados'],
  ['Shōjo', '少女', 'pour les filles ados'],
  ['Seinen', '青年', 'pour les jeunes hommes adultes'],
  ['Josei', '女性', 'pour les femmes adultes'],
  ['Yuri', '百合', 'l’amour entre filles'],
  ['Boys’ Love', 'BL', 'l’amour entre garçons'],
  ['Manhwa', '만화', 'la BD coréenne, souvent en webtoon'],
  ['Manhua', '漫画', 'la BD chinoise'],
];
const norm = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export function sealOf(value) {
  const wanted = norm(value);
  if (!wanted) return null;
  return SEALS.find(([name]) => norm(name) === wanted) || (wanted === 'bl' || wanted === 'yaoi' ? SEALS[6] : null);
}
// Webtoon : rangé avec les mangas (choix de la lectrice, 18 déc.).
const MANGA_GENRES = new Set(['manga', ...SEALS.map(([name]) => norm(name)), 'bl', 'webtoon']);
export function isManga(book) {
  if (/^(cbz|cbr)$/i.test(String(book?.format || ''))) return true;
  return (Array.isArray(book?.genres) ? book.genres : []).some(genre => MANGA_GENRES.has(norm(genre)));
}
export const seriesName = book => String(book?.saga || book?.series || '').trim();
export const seriesKey = name => norm(name);
const volumeOf = book => {
  const value = Number(String(book?.volume ?? '').replace(',', '.'));
  return Number.isFinite(value) ? value : NaN;
};
const isRead = book => book?.status === 'Terminé' || book?.status === 'Lu';
// Chapitre en scan (choix de la lectrice, 20 déc.) : un livre de la série, avec son numéro de chapitre et sans tome.
// Il se lit comme un tome, mais ne compte jamais comme un tome (mosaïque, progression, Bilans).
export const chapterOf = book => {
  const value = Number(String(book?.scanChapter ?? '').replace(',', '.'));
  return Number.isFinite(value) && value > 0 ? value : 0;
};
export const isScanChapter = book => chapterOf(book) > 0;
// Le découpage de la série (quels chapitres dans quel tome), trouvé par la fonction « mangas » (action « decoupage »).
// Un tome prend la place de ses chapitres en scan : où en est-elle dans ce tome (range = {from, to}) ?
// {done:true} si elle a tout lu ; sinon {chapter, page de départ dans ce chapitre} ; null si elle n'a rien commencé.
export function chapterResume(chapters, range) {
  const done = book => book?.status === 'Terminé' || book?.status === 'Lu';
  const list = [...chapters].sort((a, b) => chapterOf(a) - chapterOf(b));
  if (!list.some(book => done(book) || book.status === 'En cours')) return null;
  const from = Number(range?.from) || Math.ceil(chapterOf(list[0])), to = Number(range?.to) || Math.floor(chapterOf(list.at(-1)));
  const current = list.filter(book => book.status === 'En cours').sort((a, b) => (Number(b.lastReadingAt) || 0) - (Number(a.lastReadingAt) || 0))[0];
  const find = n => list.find(book => chapterOf(book) === n);
  let chapter = current ? chapterOf(current) : 0;
  // Un chapitre du tome qu'elle n'a pas (ou pas lu) : c'est là qu'elle reprend, le tome n'est pas « Lu ».
  for (let n = from; !chapter && n <= to; n++) if (!done(find(n))) chapter = n;
  if (!chapter) return {done: true};
  return {done: false, chapter, from, to, current, before: list.filter(book => chapterOf(book) < chapter)};
}
export function chapterTome(data, n) {
  const volumes = Array.isArray(data?.chapterTomes?.volumes) ? data.chapterTomes.volumes : [];
  return volumes.find(item => Number(item.from) <= n && n <= Number(item.to))?.tome || 0;
}

// Le découpage, demandé à la fonction « mangas » (Wikipédia) et rangé avec la série ; redemandé au plus une fois par jour.
const decoupages = new Map();
export function refreshChapterTomes(name) {
  const key = seriesKey(name);
  const known = seriesData(name).chapterTomes || null;
  if (!key || known && Date.now() - (Number(known.checkedAt) || 0) < 864e5) return Promise.resolve(known);
  if (decoupages.has(key)) return decoupages.get(key);
  const db = typeof compteLecture !== 'undefined' ? compteLecture.db : null;
  if (!db || !navigator.onLine) return Promise.resolve(known);
  const timeout = new Promise((_, fail) => setTimeout(() => fail(new Error('timeout')), 20000));
  const job = Promise.race([db.functions.invoke('mangas', {body: {action: 'decoupage', params: {title: name}}}), timeout])
    .then(({data, error}) => {
      if (error || data?.failed) return known;
      const volumes = (Array.isArray(data?.volumes) ? data.volumes : [])
        .map(item => ({tome: Number(item.tome), from: Number(item.from), to: Number(item.to)}))
        .filter(item => item.tome > 0 && item.from > 0 && item.to >= item.from);
      const later = data?.later && Number(data.later.from) > 0 ? {from: Number(data.later.from), to: Number(data.later.to) || Number(data.later.from)} : null;
      // Rien de trouvé : le découpage déjà connu reste ; la date évite de redemander avant demain.
      const value = volumes.length ? {volumes, later, source: data.source || null, checkedAt: Date.now()} : {...(known || {volumes: []}), checkedAt: Date.now()};
      saveSeries(seriesData(name).name || name, {chapterTomes: value});
      return value;
    })
    .catch(() => known)
    .finally(() => decoupages.delete(key));
  decoupages.set(key, job);
  return job;
}

function store() {
  const value = globalThis.ElpSharedPreferences?.get('mangaSeries');
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}
export function seriesData(name) {
  const data = store()[seriesKey(name)];
  return data && typeof data === 'object' ? data : {};
}
export function saveSeries(name, patch) {
  const all = {...store()};
  const key = seriesKey(name);
  all[key] = {...(all[key] || {}), ...patch, name};
  globalThis.ElpSharedPreferences?.put('mangaSeries', all);
  return all[key];
}

// Tout ce que la fiche sait d'une série, calculé à partir de ses tomes et de ce qui est rangé pour elle.
export function mangaContext(book, books = []) {
  if (!book || !isManga(book)) return null;
  const name = seriesName(book);
  if (!name) return null;
  const key = seriesKey(name);
  const volumes = books.filter(other => other && seriesKey(seriesName(other)) === key);
  if (!volumes.some(other => other.id === book.id)) volumes.push(book);
  const chapters = volumes.filter(isScanChapter).sort((a, b) => chapterOf(a) - chapterOf(b));
  const numbered = volumes.filter(other => !isScanChapter(other) && Number.isInteger(volumeOf(other)) && volumeOf(other) > 0)
    .sort((a, b) => volumeOf(a) - volumeOf(b));
  const extras = volumes.filter(other => !numbered.includes(other) && !isScanChapter(other));
  const data = seriesData(name);
  const highest = numbered.length ? volumeOf(numbered.at(-1)) : 0;
  const total = Math.max(Number(data.tomes) || 0, ...volumes.filter(other => !isScanChapter(other)).map(other => Number(other.seriesTotal) || 0), highest);
  const reading = [...numbered, ...chapters].filter(other => other.status === 'En cours')
    .sort((a, b) => (Number(b.lastReadingAt) || 0) - (Number(a.lastReadingAt) || 0))[0] || null;
  const read = numbered.filter(isRead);
  const allOwnedRead = numbered.length > 0 && read.length === numbered.length;
  const chaptersRead = chapters.filter(isRead);
  // Lue : tous les tomes de la série sont lus (et ses chapitres en scan). Des tomes lus et d'autres pas encore : en cours.
  // Une série faite seulement de chapitres est lue quand tous ceux qu'elle a le sont.
  const onlyChapters = !numbered.length && chapters.length > 0;
  const status = reading ? 'En cours' : (onlyChapters || allOwnedRead && numbered.length >= total) && chaptersRead.length === chapters.length ? 'Terminé'
    : read.length || chaptersRead.length ? 'En cours' : 'À lire';
  const nextUnread = numbered.find(other => !isRead(other)) || chapters.find(other => !isRead(other)) || null;
  const current = status === 'En cours' ? reading || nextUnread || read.at(-1) || null : null;
  const representative = status === 'En cours' ? current : status === 'Terminé' ? numbered[0] || chapters[0] : nextUnread || numbered[0] || book;
  const seal = sealOf(data.seal) || volumes.flatMap(other => [...(other.genres || []), ...(other.subgenres || [])]).map(sealOf).find(Boolean) || null;
  return {name, key, volumes, numbered, extras, chapters, data, total, status, current, representative: representative || book, read, seal};
}

// Le tome le plus adapté pour ouvrir la fiche d'une série depuis la bibliothèque.
// all : toute la bibliothèque, pour compter aussi les chapitres en scan cachés de la liste (le chapitre en cours ouvre la fiche).
export function seriesEntry(volumes, all = volumes) {
  const first = volumes.find(isManga);
  return first ? mangaContext(first, all)?.representative || first : null;
}

function dateParts(value) {
  if (typeof value === 'number' && value > 0) {
    const date = new Date(value);
    return {day: date.getDate(), month: date.getMonth() + 1, year: date.getFullYear()};
  }
  const iso = typeof value === 'string' && value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const parts = iso ? {year: iso[1], month: iso[2], day: iso[3]} : (value && typeof value === 'object' ? value : null);
  if (!parts || parts.unknown) return null;
  const day = Number(parts.day), month = Number(parts.month), year = Number(parts.year);
  return month >= 1 && month <= 12 ? {day: day > 0 ? day : 0, month, year: year > 0 ? year : 0} : null;
}
const stamp = parts => parts ? new Date(parts.year || 2000, parts.month - 1, parts.day || 1).getTime() : NaN;
function dateText(parts) {
  if (!parts) return '';
  const yearText = parts.year && parts.year !== new Date().getFullYear() ? ' ' + parts.year : '';
  return parts.day ? `${parts.day === 1 ? '1er' : parts.day} ${MONTHS[parts.month - 1]}${yearText}` : MONTHS[parts.month - 1] + yearText;
}
// Début et fin de la série : ce qui est rangé pour elle, sinon le premier début et la dernière fin de ses tomes.
export function seriesDates(ctx) {
  const starts = ctx.volumes.map(book => dateParts(book.readingStart)).filter(Boolean);
  const ends = ctx.volumes.filter(isRead).map(book => dateParts(book.readingEnd) || dateParts(book.finishedAt)).filter(Boolean);
  const start = dateParts(ctx.data.startedAt) || starts.sort((a, b) => stamp(a) - stamp(b))[0] || null;
  const end = ctx.status === 'Terminé' ? dateParts(ctx.data.finishedAt) || ends.sort((a, b) => stamp(b) - stamp(a))[0] || null : null;
  return {start, end};
}
function spanText(start, end) {
  if (!start?.day || !end?.day) return '';
  const days = Math.round((stamp(end) - stamp(start)) / 864e5) + 1;
  if (!(days > 0)) return '';
  if (days < 60) return days === 1 ? '1 jour' : days + ' jours';
  const months = Math.round(days / 30.4);
  return months < 24 ? months + ' mois' : Math.round(months / 12) + ' ans';
}

// La note, le coup de cœur et les dates de la série, pour la carte « Relire la série ».
export function seriesFacts(ctx) {
  const {start, end} = seriesDates(ctx);
  const ratings = ctx.numbered.map(book => Number(book.rating)).filter(value => value > 0 && value <= 5);
  const rating = Number(ctx.data.rating) > 0 ? Number(ctx.data.rating) : ratings.length ? Math.round(ratings.reduce((a, b) => a + b, 0) / ratings.length * 2) / 2 : null;
  const favorite = typeof ctx.data.favorite === 'boolean' ? ctx.data.favorite : ctx.numbered.some(book => book.coupDeCoeur === true);
  const author = ctx.data.author || ctx.numbered.find(book => book.author)?.author || '';
  return {title: ctx.name, author, rating, coupDeCoeur: favorite, readingStart: start, readingEnd: end, status: ctx.status};
}
export const finishedText = ctx => {
  const {end} = seriesDates(ctx);
  if (!end) return 'Série lue';
  return (end.day ? 'Finie le ' : 'Finie en ') + dateText(end);
};

// La pastille au-dessus des onglets, pour le tome ouvert : ce qui s'écrit dedans.
export function pillText(ctx, book) {
  if (isScanChapter(book)) return chapterPill(ctx, book);
  const n = volumeOf(book);
  const tome = Number.isInteger(n) && n > 0 ? 'Tome ' + n : String(book.volume || 'Hors-série');
  const next = Number.isInteger(n) ? ctx.numbered.find(other => volumeOf(other) === n + 1) || null : null;
  const hasNext = Number.isInteger(n) && n < ctx.total;
  if (book.status === 'En cours') {
    const percent = Math.max(0, Math.min(100, Math.round(Number(book.progress) || 0)));
    return {mode: 'reading', action: 'Reprendre · ' + tome, left: `Encore ${100 - percent} %` + (hasNext ? ` · puis le tome ${n + 1}` : ''), next, nextNumber: hasNext ? n + 1 : null};
  }
  if (ctx.status === 'Terminé' && book === ctx.numbered[0]) return {mode: 'finished', action: 'Relire la série', left: finishedText(ctx)};
  if (isRead(book)) return {mode: 'finished-tome', action: 'Relire · ' + tome, left: 'Tome lu'};
  const unread = ctx.total ? ctx.total - ctx.read.length : 0;
  if (ctx.status === 'À lire') return {mode: 'pile', action: 'Commencer · ' + tome, left: unread > 1 ? unread + ' tomes à lire' : unread === 1 ? '1 tome à lire' : ''};
  return {mode: 'pile', action: 'Lire · ' + tome, left: ctx.total ? `Tome ${n} sur ${ctx.total}` : ''};
}

// Pastille d'un chapitre en scan : « Reprendre · Chapitre 90 », puis le chapitre suivant s'il est là.
function chapterPill(ctx, book) {
  const n = chapterOf(book);
  const name = 'Chapitre ' + n;
  const next = ctx.chapters.find(other => chapterOf(other) > n) || null;
  const nextName = next ? 'chapitre ' + chapterOf(next) : '';
  if (book.status === 'En cours') {
    const percent = Math.max(0, Math.min(100, Math.round(Number(book.progress) || 0)));
    return {mode: 'reading', action: 'Reprendre · ' + name, left: `Encore ${100 - percent} %` + (next ? ` · puis le ${nextName}` : ''),
      next, nextNumber: next ? chapterOf(next) : null, nextLabel: next ? `Passer au ${nextName} ›` : ''};
  }
  if (isRead(book)) return {mode: 'finished-tome', action: 'Relire · ' + name, left: 'Chapitre lu'};
  const unread = ctx.chapters.filter(other => !isRead(other)).length;
  return {mode: 'pile', action: (ctx.status === 'À lire' ? 'Commencer · ' : 'Lire · ') + name,
    left: unread > 1 ? unread + ' chapitres à lire' : unread === 1 ? '1 chapitre à lire' : ''};
}
// Le tome où l'on en est, pour les arcs : celui du tome en cours, ou du chapitre en cours (d'après le découpage),
// sinon le tome qui suit le dernier tome lu.
function reachedTome(ctx) {
  if (ctx.status === 'Terminé') return Infinity;
  if (ctx.status === 'À lire') return 0;
  const current = ctx.current;
  if (current && isScanChapter(current)) {
    const highest = ctx.read.length ? Math.max(...ctx.read.map(volumeOf)) : 0;
    return chapterTome(ctx.data, chapterOf(current)) || highest + 1;
  }
  return volumeOf(current) || 0;
}

function illustratedHeading(label, illustration) {
  const heading = make('h2');
  const group = make('span', 'ep-illustrated-heading');
  const art = make('span', 'ep-heading-art ep-heading-art-' + illustration);
  art.setAttribute('aria-hidden', 'true');
  group.append(art, make('span', '', label));
  heading.append(group);
  return heading;
}
// Titre d'une partie au trait, comme « Ma progression » sur la fiche d'un roman.
function artHeading(label, body) {
  const heading = make('h2');
  heading.innerHTML = svg(body);
  heading.append(document.createTextNode(label));
  return heading;
}
function sparkTitle(label) {
  const title = make('p', 'elp-manga-subtitle');
  title.innerHTML = SPARKLE;
  title.append(label);
  return title;
}

function coverNode(book, className) {
  const box = make('span', className);
  if (book?.coverData) {
    const image = make('img');
    image.alt = '';
    image.loading = 'lazy';
    image.src = book.coverData;
    box.append(image);
  } else box.append(make('span', 'elp-tome-number', String(volumeOf(book) || '')));
  return box;
}

// Les arcs de la série : petits onglets « Arc 1 ✦ Arc 2… », un arc à la fois dans une carte.
function arcsBlock(ctx) {
  const arcs = (Array.isArray(ctx.data.arcs) ? ctx.data.arcs : []).filter(arc => arc && (arc.name || arc.text));
  if (!arcs.length) return null;
  const reached = reachedTome(ctx);
  const stateOf = arc => {
    const from = Number(arc.from) || 0, to = Number(arc.to) || from;
    if (to < reached) return 'read';
    if (from <= reached && reached <= to) return 'current';
    return 'future';
  };
  const box = make('section', 'elp-arcs');
  box.append(sparkTitle('Les arcs'));
  const tabs = make('nav', 'elp-arc-tabs');
  tabs.setAttribute('aria-label', 'Les arcs de la série');
  const card = make('div', 'elp-arc-card');
  card.setAttribute('aria-live', 'polite');
  let selected = arcs.findIndex(arc => stateOf(arc) === 'current');
  if (selected < 0) selected = Math.max(0, arcs.map(stateOf).lastIndexOf('read'));
  const shown = new Set();
  function show(index) {
    selected = index;
    const arc = arcs[index];
    const state = stateOf(arc);
    const from = Number(arc.from) || 0, to = Number(arc.to) || from;
    const veiled = state === 'future' && !shown.has(index);
    card.dataset.state = state;
    card.toggleAttribute('data-veiled', veiled);
    const range = from && to && from !== to ? `Tomes ${from} à ${to}` : from ? `Tome ${from}` : '';
    const where = state === 'current' && ctx.current ? (isScanChapter(ctx.current) ? ` · tu en es au chapitre ${chapterOf(ctx.current)}` : ` · tu en es au tome ${volumeOf(ctx.current)}`) : '';
    card.replaceChildren(make('b', 'elp-arc-name', arc.name || `Arc ${index + 1}`), make('small', 'elp-arc-range', range + where),
      make('p', 'elp-arc-text', arc.text || ''));
    if (veiled) {
      const reveal = make('button', 'elp-arc-reveal cursor-interaction', 'Toucher pour lire');
      reveal.type = 'button';
      reveal.addEventListener('click', () => { shown.add(index); show(index); });
      card.append(reveal);
    }
    for (const button of tabs.querySelectorAll('button')) {
      if (Number(button.dataset.arc) === index) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
  }
  arcs.forEach((arc, index) => {
    if (index) {
      const star = make('span', '', '✦');
      star.setAttribute('aria-hidden', 'true');
      tabs.append(star);
    }
    const button = make('button', 'cursor-interaction', 'Arc ' + (index + 1));
    button.type = 'button';
    button.dataset.arc = String(index);
    button.dataset.state = stateOf(arc);
    button.addEventListener('click', () => show(index));
    tabs.append(button);
  });
  box.append(tabs, card);
  show(selected);
  requestAnimationFrame(() => tabs.querySelector('[aria-current]')?.scrollIntoView?.({block: 'nearest', inline: 'center'}));
  return box;
}

function summaryPart(ctx) {
  const part = make('section', 'pal-detail-part elp-manga-resume');
  part.dataset.detailPart = 'resume';
  part.append(illustratedHeading('Résumé', 'resume'));
  const first = ctx.numbered[0];
  const text = String(ctx.data.summary || first?.summary || '').trim();
  if (text) {
    // Une première ligne courte est l'accroche : elle passe en italique.
    const cut = text.indexOf('\n');
    const head = cut > 0 ? text.slice(0, cut).trim() : '';
    const hook = head && head.length <= 110 && (head.match(/[.!?…]/g) || []).length <= 2;
    if (hook) part.append(make('p', 'pal-summary-hook', head), make('p', 'pal-detail-summary', text.slice(cut + 1).trim()));
    else part.append(make('p', 'pal-detail-summary', text));
    const source = ctx.data.summarySource;
    if (source?.publisher) part.append(make('p', 'elp-manga-source', `Résumé de l’éditeur ${source.publisher}, tome ${source.tome || 1}`));
  } else part.append(make('p', 'elp-manga-empty', 'Aucun résumé confirmé pour cette série.'));
  const arcs = arcsBlock(ctx);
  if (arcs) part.append(arcs);
  return part;
}

function progressPart(ctx) {
  const part = make('section', 'pal-detail-part ongoing-progress elp-manga-progress');
  part.dataset.detailPart = 'progression';
  // Série faite seulement de chapitres en scan : tout se compte en chapitres.
  const inChapters = !ctx.numbered.length && ctx.chapters.length > 0;
  const one = inChapters ? 'chapitre' : 'tome';
  const total = inChapters ? ctx.chapters.length : Math.max(ctx.total, ctx.numbered.length) || 1;
  const done = inChapters ? ctx.chapters.filter(isRead).length : ctx.read.length;
  const current = ctx.current;
  const percent = current?.status === 'En cours' ? Math.max(0, Math.min(100, Math.round(Number(current.progress) || 0))) : 0;
  // Un chapitre en cours ne fait pas avancer l'anneau des tomes.
  const ratio = ctx.status === 'Terminé' ? 1 : Math.min(1, (done + (isScanChapter(current) && !inChapters ? 0 : percent / 100)) / total);
  const ring = make('div', 'elp-ring');
  const r = 42, length = 2 * Math.PI * r;
  ring.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="elp-ring-track" cx="50" cy="50" r="${r}"/>`
    + `<circle class="elp-ring-fill" cx="50" cy="50" r="${r}" stroke-dasharray="${(length * ratio).toFixed(1)} ${length.toFixed(1)}"/></svg>`;
  const center = make('span', 'elp-ring-center');
  center.append(make('b', '', String(done)), make('small', '', 'sur ' + total));
  ring.append(center);
  ring.setAttribute('role', 'img');
  ring.setAttribute('aria-label', `${done} ${one}s lus sur ${total}`);
  const {start, end} = seriesDates(ctx);
  const lines = [];
  if (ctx.status === 'Terminé') {
    lines.push(['Commencée', dateText(start) || '?'], ['Finie', dateText(end) || '?']);
    const span = spanText(start, end);
    if (span) lines.push(['Lue en', span]);
  } else {
    lines.push(['En cours', current ? `${isScanChapter(current) ? 'Chapitre ' + chapterOf(current) : 'Tome ' + volumeOf(current)} · ${percent} %` : '?'], ['Commencée', dateText(start) || '?']);
    const left = total - done;
    lines.push(['Il reste', left > 1 ? `${left} ${one}s` : left === 1 ? '1 ' + one : 'aucun ' + one]);
  }
  const facts = make('dl', 'elp-ring-facts');
  for (const [label, value] of lines) facts.append(make('dt', '', label), make('dd', '', value));
  const box = make('div', 'elp-ring-box');
  box.append(ring, facts);
  part.append(artHeading('Ma progression', '<path d="M16 4l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/>'), box);
  return part;
}

function tomesPart(ctx, actions) {
  const part = make('section', 'pal-detail-part elp-manga-tomes');
  part.dataset.detailPart = 'tomes';
  const grid = make('div', 'elp-tome-grid');
  const byNumber = new Map(ctx.numbered.map(book => [volumeOf(book), book]));
  const total = Math.max(ctx.total, ctx.numbered.length ? volumeOf(ctx.numbered.at(-1)) : 0);
  let missing = 0;
  const cell = (book, label, number) => {
    const button = make('button', 'elp-tome cursor-interaction');
    button.type = 'button';
    if (book) {
      button.append(coverNode(book, 'elp-tome-cover'));
      if (isRead(book)) {
        const mark = make('span', 'elp-tome-check');
        mark.innerHTML = CHECK;
        button.append(mark);
        button.dataset.state = 'read';
      }
      if (book.status === 'En cours') {
        button.dataset.state = 'current';
        const bar = make('span', 'elp-tome-bar');
        const fill = make('i');
        fill.style.width = Math.max(2, Math.min(100, Number(book.progress) || 0)) + '%';
        bar.append(fill);
        button.append(bar);
      }
      button.setAttribute('aria-label', `${label}, ${isRead(book) ? 'lu' : book.status === 'En cours' ? 'en cours' : 'à lire'} : ouvrir`);
      button.addEventListener('click', () => actions.readTome?.(book));
    } else {
      missing++;
      button.classList.add('is-missing');
      const box = make('span', 'elp-tome-cover');
      box.append(make('span', 'elp-tome-number', String(number)), make('span', 'elp-tome-plus', '+'));
      button.append(box);
      button.setAttribute('aria-label', `${label}, pas dans ma bibliothèque : ajouter`);
      button.addEventListener('click', () => actions.addTome?.(number));
    }
    button.append(make('span', 'elp-tome-label', label));
    return button;
  };
  for (let number = 1; number <= total; number++) grid.append(cell(byNumber.get(number), 'Tome ' + number, number));
  for (const book of ctx.extras) grid.append(cell(book, String(book.volume || 'Hors-série'), 0));
  const legend = make('p', 'elp-tome-legend');
  const mark = make('span', 'elp-legend-check');
  mark.innerHTML = CHECK;
  legend.append(mark, ' lu');
  if (missing) legend.append(make('span', 'elp-legend-missing'), ' pas dans ma bibliothèque');
  part.append(artHeading('Les tomes', '<path d="M5 7h5v19H5zM10 9h5v17h-5zM16.5 8.2l4.6-1.3 5 17.6-4.6 1.3z"/><path d="M5 11h5M10 13h5" opacity=".7"/>'), grid, legend);
  return part;
}

// Onglet « Chapitres » (choix de la lectrice, 20 déc. : 2b « Mosaïque par tome ») : les chapitres en scan, rangés sous le tome
// qui les contient quand l'app connaît le découpage (G1), sinon tous à la suite après le dernier tome (G2).
function chapterGroups(ctx) {
  const known = Array.isArray(ctx.data?.chapterTomes?.volumes) && ctx.data.chapterTomes.volumes.length > 0;
  const highestOwned = ctx.numbered.length ? volumeOf(ctx.numbered.at(-1)) : 0;
  if (!known) return [{tome: 0, title: highestOwned ? `Après le tome ${highestOwned}` : 'Les chapitres', list: ctx.chapters}];
  const lastMapped = Math.max(...ctx.data.chapterTomes.volumes.map(item => Number(item.to) || 0));
  const groups = new Map();
  for (const chapter of ctx.chapters) {
    const n = chapterOf(chapter);
    const tome = chapterTome(ctx.data, n);
    const key = tome ? 'tome:' + tome : n > lastMapped ? 'later' : 'other';
    if (!groups.has(key)) groups.set(key, {tome, title: tome ? 'Tome ' + tome : n > lastMapped ? 'Pas encore en tome' : 'Autres chapitres', list: []});
    groups.get(key).list.push(chapter);
  }
  const rank = group => group.tome || (group.title === 'Autres chapitres' ? 1e6 : 1e7);
  return [...groups.values()].sort((a, b) => rank(a) - rank(b));
}
function chapterRange(list) {
  const first = chapterOf(list[0]), last = chapterOf(list.at(-1));
  return list.length === 1 ? `Chapitre ${first}` : `Chapitres ${first} à ${last}`;
}
function chaptersPart(ctx, actions) {
  if (!ctx.chapters.length) return null;
  const part = make('section', 'pal-detail-part elp-manga-tomes elp-manga-chapters');
  part.dataset.detailPart = 'chapitres';
  part.append(artHeading('Les chapitres', '<path d="M8 5h12l4 4v18H8z"/><path d="M20 5v4h4M12 14h8M12 18h8M12 22h5" opacity=".75"/>'));
  const owned = new Set(ctx.numbered.map(volumeOf));
  for (const group of chapterGroups(ctx)) {
    const head = make('div', 'elp-chapter-group');
    head.append(make('b', '', group.title));
    let sub = chapterRange(group.list);
    if (group.tome && group.tome <= ctx.total) {
      const when = actions.tomeRelease?.(group.tome) || '';
      sub += when ? ' · ' + when : owned.has(group.tome) ? ' · dans ta bibliothèque' : ' · paru en France';
    }
    head.append(make('i', '', sub));
    if (group.tome && group.tome <= ctx.total && !owned.has(group.tome) && actions.addTome) {
      const add = make('button', 'elp-chapter-add cursor-interaction', '＋ Ajouter le tome');
      add.type = 'button';
      add.setAttribute('aria-label', `Ajouter le tome ${group.tome}`);
      add.addEventListener('click', () => actions.addTome(group.tome));
      head.append(add);
    }
    const grid = make('div', 'elp-tome-grid');
    for (const chapter of group.list) {
      const n = chapterOf(chapter);
      const button = make('button', 'elp-tome cursor-interaction');
      button.type = 'button';
      button.append(coverNode(chapter, 'elp-tome-cover'));
      if (!chapter.coverData) button.querySelector('.elp-tome-number').textContent = String(n);
      if (isRead(chapter)) {
        const mark = make('span', 'elp-tome-check');
        mark.innerHTML = CHECK;
        button.append(mark);
        button.dataset.state = 'read';
      }
      if (chapter.status === 'En cours') {
        button.dataset.state = 'current';
        const bar = make('span', 'elp-tome-bar');
        const fill = make('i');
        fill.style.width = Math.max(2, Math.min(100, Number(chapter.progress) || 0)) + '%';
        bar.append(fill);
        button.append(bar);
      }
      button.append(make('span', 'elp-tome-label', 'Ch. ' + n));
      button.setAttribute('aria-label', `Chapitre ${n}, ${isRead(chapter) ? 'lu' : chapter.status === 'En cours' ? 'en cours' : 'à lire'} : ouvrir`);
      button.addEventListener('click', () => actions.readTome?.(chapter));
      grid.append(button);
    }
    part.append(head, grid);
  }
  const legend = make('p', 'elp-tome-legend');
  const mark = make('span', 'elp-legend-check');
  mark.innerHTML = CHECK;
  legend.append(mark, ' lu');
  part.append(legend);
  return part;
}

function reviewPart(ctx) {
  const review = String(ctx.data.review || '').trim();
  const spoilers = String(ctx.data.spoilers || '').trim();
  const marked = (Array.isArray(ctx.data.marquants) ? ctx.data.marquants : []).filter(item => item && Number(item.tome) > 0).slice(0, 3);
  if (!review && !spoilers && !marked.length) return null;
  const part = make('section', 'pal-detail-part elp-manga-review');
  part.dataset.detailPart = 'avis';
  part.append(illustratedHeading('Mon avis', 'avis'));
  if (review || spoilers) {
    const card = make('div', 'pal-opinion-card');
    if (review) card.append(make('p', 'pal-detail-summary', review));
    if (spoilers) {
      const heading = make('p', 'pal-spoiler-heading');
      const sign = make('span', '', '⚠︎');
      sign.setAttribute('aria-hidden', 'true');
      heading.append(sign, ' Spoilers');
      const veil = make('div', 'pal-spoiler-veil');
      veil.dataset.hidden = '';
      const text = make('p', 'pal-detail-summary', spoilers);
      text.setAttribute('aria-hidden', 'true');
      const show = make('button', 'pal-spoiler-show', 'Afficher les spoilers');
      show.type = 'button';
      show.addEventListener('click', () => { delete veil.dataset.hidden; text.removeAttribute('aria-hidden'); show.remove(); });
      veil.append(text, show);
      card.append(heading, veil);
    }
    part.append(card);
  }
  if (marked.length) {
    const byNumber = new Map(ctx.numbered.map(book => [volumeOf(book), book]));
    const list = make('div', 'elp-marked');
    for (const item of marked) {
      const book = byNumber.get(Number(item.tome));
      const one = make('figure', 'elp-marked-item');
      one.append(coverNode(book || {volume: item.tome}, 'elp-tome-cover'));
      const caption = make('figcaption');
      caption.append(make('b', '', 'Tome ' + item.tome));
      if (item.phrase) caption.append(make('span', '', item.phrase));
      one.append(caption);
      list.append(one);
    }
    const title = make('p', 'elp-marked-title');
    title.innerHTML = SPARKLE;
    title.append('Mes tomes marquants');
    part.append(title, list);
  }
  return part;
}

// L'en-tête et les onglets de la fiche : même disposition que la fiche d'un roman.
export function renderMangaDetail(root, book, ctx, actions = {}) {
  const hero = make('div', 'pal-detail-hero elp-manga-hero');
  const meta = make('div', 'pal-detail-meta');
  const first = ctx.numbered[0] || book;
  const cover = make('img', 'pal-detail-cover');
  cover.alt = ctx.name;
  if (first.coverData) cover.src = first.coverData; else cover.hidden = true;
  hero.append(cover, meta);
  const title = make('div', 'pal-detail-title');
  title.append(make('h1', '', ctx.name));
  meta.append(title);
  const author = ctx.data.author || first.author || book.author;
  if (author) meta.append(make('div', 'pal-detail-author', 'par ' + author));
  if (ctx.seal) {
    const [name, kanji, phrase] = ctx.seal;
    const seal = make('div', 'elp-seal');
    const mark = make('span', 'elp-seal-mark' + (/^[A-Z]/.test(kanji) ? ' is-latin' : ''), kanji);
    mark.setAttribute('aria-hidden', 'true');
    const copy = make('span', 'elp-seal-copy');
    copy.append(make('b', '', name), make('em', '', phrase));
    seal.append(mark, copy);
    meta.append(seal);
  }
  const controls = make('div', 'pal-detail-controls pal-detail-box');
  const statusRow = make('div', 'pal-detail-status pal-row');
  statusRow.append(make('span', 'pal-row-label', 'Statut'));
  const disclosure = make('details');
  const selected = detailStatuses.find(item => item.value === ctx.status) || detailStatuses[0];
  const trigger = make('summary');
  trigger.innerHTML = selected.art;
  trigger.append(make('span', '', selected.label));
  trigger.dataset.palStatusTrigger = '';
  trigger.setAttribute('aria-label', 'Statut de la série : ' + selected.label);
  const menu = make('div', 'pal-detail-status-menu');
  menu.setAttribute('role', 'group');
  menu.setAttribute('aria-label', 'Statut de la série');
  for (const item of detailStatuses) {
    const option = make('button');
    option.type = 'button';
    option.innerHTML = item.art;
    option.append(make('span', '', item.label));
    option.setAttribute('aria-pressed', String(item === selected));
    option.addEventListener('click', () => {
      disclosure.open = false;
      trigger.focus();
      if (item !== selected) actions.setSeriesStatus?.(item.value);
    });
    menu.append(option);
  }
  disclosure.append(trigger, menu);
  disclosure.addEventListener('focusout', event => {
    if (event.relatedTarget && !disclosure.contains(event.relatedTarget)) disclosure.open = false;
  });
  disclosure.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !disclosure.open) return;
    event.preventDefault();
    disclosure.open = false;
    trigger.focus();
  });
  statusRow.append(disclosure);
  const tomesRow = make('div', 'pal-row elp-tomes-row');
  const extra = ctx.extras.length;
  const total = ctx.total || ctx.numbered.length;
  const inChapters = !total && ctx.chapters.length > 0;
  tomesRow.append(make('span', 'pal-row-label', inChapters ? 'Chapitres' : 'Tomes'),
    make('span', 'pal-row-value', String(inChapters ? ctx.chapters.length : total) + (extra ? ` · ${extra} hors-série` : '')));
  controls.append(statusRow, tomesRow);
  meta.append(controls);
  root.replaceChildren(hero, summaryPart(ctx));
  if (ctx.status !== 'À lire') root.append(progressPart(ctx));
  if (!inChapters || extra) root.append(tomesPart(ctx, actions));
  const chapters = chaptersPart(ctx, actions);
  if (chapters) {
    root.append(chapters);
    // Le découpage arrive (ou change) : l'onglet se redessine à sa place, sans toucher au reste de la fiche.
    const before = JSON.stringify(ctx.data?.chapterTomes?.volumes || []);
    refreshChapterTomes(ctx.name).then(found => {
      if (!chapters.isConnected || JSON.stringify(found?.volumes || []) === before) return;
      const fresh = chaptersPart({...ctx, data: seriesData(ctx.name)}, actions);
      if (fresh) { fresh.hidden = chapters.hidden; chapters.replaceWith(fresh); }
    });
  }
  if (ctx.status === 'Terminé') {
    const review = reviewPart(ctx);
    if (review) root.append(review);
  }
}

// ---------- Webtoon sans fichier : une seule fiche, comptée en chapitres (choix de la lectrice, 19 déc. : « Comme un manga ») ----------
// Le sceau sous l'auteur, « Chapitres » sous le statut, l'anneau de progression en chapitres ; onglets Résumé, Progression, Avis.
export const isSoloWebtoon = book => (Array.isArray(book?.genres) ? book.genres : []).some(genre => norm(genre) === 'webtoon') && !seriesName(book);
export function webtoonChapter(book) {
  const position = book?.readingPosition;
  if (position?.unit === 'chapter' && Number(position.value) > 0) return Math.round(Number(position.value));
  if (Number(position?.chapter) > 0) return Math.round(Number(position.chapter));
  if (Number(book?.chapter) > 0) return Math.round(Number(book.chapter));
  const total = Number(book?.chapters) || 0;
  return total && Number(book?.progress) > 0 ? Math.max(1, Math.round(total * Number(book.progress) / 100)) : 0;
}
// L'avis garde ses spoilers à la fin, après une ligne « ⚠️ Spoilers ».
function splitOpinion(text) {
  const lines = String(text || '').split('\n');
  const at = lines.findIndex(line => /^\s*(?:\u26a0\ufe0f?|\u26a0\ufe0e)?\s*spoilers?\s*:?\s*$/iu.test(line));
  if (at < 0) return {review: String(text || '').trim(), spoilers: ''};
  return {review: lines.slice(0, at).join('\n').trim(), spoilers: lines.slice(at + 1).join('\n').trim()};
}
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
export function renderWebtoonDetail(root, book, actions = {}) {
  const read = isRead(book);
  const status = read ? 'Terminé' : book.status === 'En cours' ? 'En cours' : 'À lire';
  const total = Number(book.chapters) || 0;
  const hero = make('div', 'pal-detail-hero elp-manga-hero');
  const meta = make('div', 'pal-detail-meta');
  const cover = make('img', 'pal-detail-cover');
  cover.alt = book.title || '';
  if (book.coverData) cover.src = book.coverData; else cover.hidden = true;
  hero.append(cover, meta);
  const title = make('div', 'pal-detail-title');
  title.append(make('h1', '', book.title || ''));
  meta.append(title);
  if (book.author) meta.append(make('div', 'pal-detail-author', 'par ' + book.author));
  const seal = [...(book.subgenres || []), ...(book.genres || [])].map(sealOf).find(Boolean);
  if (seal) {
    const [name, kanji, phrase] = seal;
    const box = make('div', 'elp-seal');
    const mark = make('span', 'elp-seal-mark' + (/^[A-Z]/.test(kanji) ? ' is-latin' : ''), kanji);
    mark.setAttribute('aria-hidden', 'true');
    const copy = make('span', 'elp-seal-copy');
    copy.append(make('b', '', name), make('em', '', phrase));
    box.append(mark, copy);
    meta.append(box);
  }
  const controls = make('div', 'pal-detail-controls pal-detail-box');
  const statusRow = make('div', 'pal-detail-status pal-row');
  statusRow.append(make('span', 'pal-row-label', 'Statut'));
  const disclosure = make('details');
  const selected = detailStatuses.find(item => item.value === status) || detailStatuses[0];
  const trigger = make('summary');
  trigger.innerHTML = selected.art;
  trigger.append(make('span', '', selected.label));
  trigger.dataset.palStatusTrigger = '';
  trigger.setAttribute('aria-label', 'Statut : ' + selected.label);
  const menu = make('div', 'pal-detail-status-menu');
  menu.setAttribute('role', 'group');
  menu.setAttribute('aria-label', 'Statuts de lecture');
  for (const item of detailStatuses) {
    const option = make('button');
    option.type = 'button';
    option.innerHTML = item.art;
    option.append(make('span', '', item.label));
    option.setAttribute('aria-pressed', String(item === selected));
    option.addEventListener('click', () => {
      disclosure.open = false;
      trigger.focus();
      if (item !== selected) actions.setStatus?.(item.value);
    });
    menu.append(option);
  }
  disclosure.append(trigger, menu);
  disclosure.addEventListener('focusout', event => {
    if (event.relatedTarget && !disclosure.contains(event.relatedTarget)) disclosure.open = false;
  });
  disclosure.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !disclosure.open) return;
    event.preventDefault();
    disclosure.open = false;
    trigger.focus();
  });
  statusRow.append(disclosure);
  controls.append(statusRow);
  if (total) {
    const row = make('div', 'pal-row elp-tomes-row');
    row.append(make('span', 'pal-row-label', 'Chapitres'), make('span', 'pal-row-value', String(total) + (book.completed ? ' · terminé' : '')));
    controls.append(row);
  }
  meta.append(controls);
  // Résumé : celui de la fiche, sinon une invitation à l'écrire avec le crayon.
  const summary = make('section', 'pal-detail-part elp-manga-resume');
  summary.dataset.detailPart = 'resume';
  summary.append(illustratedHeading('Résumé', 'resume'));
  const text = String(book.summary || '').trim();
  if (text) {
    const cut = text.indexOf('\n');
    const head = cut > 0 ? text.slice(0, cut).trim() : '';
    const hook = head && head.length <= 110 && (head.match(/[.!?…]/g) || []).length <= 2;
    if (hook) summary.append(make('p', 'pal-summary-hook', head), make('p', 'pal-detail-summary', text.slice(cut + 1).trim()));
    else summary.append(make('p', 'pal-detail-summary', text));
  } else summary.append(make('p', 'elp-manga-empty', 'Aucun résumé pour ce webtoon. Tu peux l’écrire avec le crayon.'));
  root.replaceChildren(hero, summary);
  if (status !== 'À lire') root.append(progressWebtoon(book, status, total));
  if (status === 'Terminé') {
    const sheet = book.readingSheet;
    const {review, spoilers} = splitOpinion((typeof sheet === 'string' ? sheet : sheet?.text) ?? book.readingOpinion ?? '');
    const part = reviewPart({data: {review, spoilers}, numbered: []});
    if (part) root.append(part);
  }
}
function progressWebtoon(book, status, total) {
  const part = make('section', 'pal-detail-part ongoing-progress elp-manga-progress');
  part.dataset.detailPart = 'progression';
  const chapter = webtoonChapter(book);
  const done = status === 'Terminé' ? total || chapter : chapter;
  const percent = total ? Math.max(0, Math.min(100, Math.round(100 * chapter / total))) : Math.round(Number(book.progress) || 0);
  const ratio = status === 'Terminé' ? 1 : total ? Math.min(1, chapter / total) : 0;
  const ring = make('div', 'elp-ring');
  const r = 42, length = 2 * Math.PI * r;
  ring.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="elp-ring-track" cx="50" cy="50" r="${r}"/>`
    + `<circle class="elp-ring-fill" cx="50" cy="50" r="${r}" stroke-dasharray="${(length * ratio).toFixed(1)} ${length.toFixed(1)}"/></svg>`;
  const center = make('span', 'elp-ring-center');
  center.append(make('b', '', String(done || 0)), make('small', '', total ? 'sur ' + total : 'chapitres'));
  ring.append(center);
  ring.setAttribute('role', 'img');
  ring.setAttribute('aria-label', total ? `${done} chapitres lus sur ${total}` : `${done} chapitres lus`);
  const start = dateParts(book.readingStart);
  const end = dateParts(book.readingEnd) || dateParts(book.finishedAt);
  const lines = [];
  if (status === 'Terminé') {
    lines.push(['Commencé', dateText(start) || '?'], ['Fini', dateText(end) || '?']);
    const span = spanText(start, end);
    if (span) lines.push(['Lu en', span]);
  } else {
    lines.push(['En cours', chapter ? `Chapitre ${chapter}${total ? ` · ${percent} %` : ''}` : '?'], ['Commencé', dateText(start) || '?']);
    if (total) {
      const left = Math.max(0, total - chapter);
      lines.push(['Il reste', left ? plural(left, 'chapitre', 'chapitres') : 'aucun chapitre paru']);
    }
  }
  const facts = make('dl', 'elp-ring-facts');
  for (const [label, value] of lines) facts.append(make('dt', '', label), make('dd', '', value));
  const box = make('div', 'elp-ring-box');
  box.append(ring, facts);
  part.append(artHeading('Ma progression', '<path d="M16 4l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/>'), box);
  return part;
}
