// « Mon année de lecture » : ton année de lecture en histoire plein écran, façon Spotify Wrapped,
// construite page par page avec la lectrice (16-19 décembre 2026). Tout se calcule à partir de la bibliothèque,
// chaque année, jusqu'au jour où on l'ouvre. Module chargé seulement quand on ouvre l'histoire.
// Fait à partir de la maquette validée (tools/build-app.py) : la mise en page de chaque page en vient telle quelle.
import * as CALC from './annee-lecture.js?v=lot-5';
import ILLUS from './annee-dessins.js?v=annee-2';

const BASE = new URL('.', import.meta.url);
const CSS_HREF = new URL('./annee-histoire.css?v=annee-2', BASE).href, POLICES_HREF = new URL('./annee-polices.css?v=annee-2', BASE).href;
// Une couverture qui ne se charge pas devient transparente dans l'image (la couverture dessinée reste derrière)
const COVER_BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
// Les 13 pages validées, dans l'ordre ; une page sans rien à dire saute toute seule
const PAGE_ORDER = [0, 7, 1, 6, 10, 11, 13, 12, 14, 15, 16, 17, 18];
const PAGE_SHOW = {0: r => r.show.ouverture, 7: r => r.show.mur, 1: r => r.show.fil, 6: r => r.show.fleur, 10: r => r.show.bout, 11: r => r.show.mois,
  13: r => r.show.coeurs, 12: r => r.show.genres, 14: r => r.show.autrice, 15: r => r.show.mangas, 16: r => r.show.serie, 17: r => r.show.profil, 18: r => r.mur.total > 0};

// L'histoire a-t-elle quelque chose à raconter pour cette année ? (pour la bannière de l'Accueil et « Revoir »)
export function hasYear(books, year, {isManga, today = new Date()} = {}) {
  try { return CALC.yearRecap(books, {year, isManga, today}).mur.total > 0; } catch { return false; }
}

function polices() {
  let link = document.querySelector('link[data-annee-polices]');
  if (!link) {
    link = document.createElement('link'); link.rel = 'stylesheet'; link.dataset.anneePolices = '';
    link.href = new URL('./annee-polices.css?v=annee-2', BASE).href; document.head.append(link);
  }
  return new Promise(ok => { if (link.sheet) ok(); else { link.addEventListener('load', ok, {once: true}); link.addEventListener('error', ok, {once: true}); } })
    .then(() => Promise.all(['1em ElpAnneeInstr', '1em ElpAnneeSans', '1em ElpAnneeSceau'].map(f => document.fonts.load(f).catch(() => null))));
}

// Ouvre l'histoire. options : books, year, prefs ({annualReadingGoal, annualMangaGoal}), catalogue, name, theme ('light' | 'dark'),
// isManga, upcoming(cléDeSaga), completed(nom, autrice, total), sealOf(livre), cover(livre) → adresse de l'image ou rien, today, page, onClose
export async function openYear(options) {
  const {books = [], year = new Date().getFullYear(), prefs = {}, catalogue = null, name = '', theme = 'light', isManga = CALC.isMangaBook,
    upcoming, completed, sealOf, cover = () => null, today = new Date(), page = 0, onClose = null} = options;
  await polices();
  const host = document.createElement('div');
  host.className = 'elp-annee'; host.setAttribute('role', 'dialog'); host.setAttribute('aria-modal', 'true'); host.setAttribute('aria-label', `Ton année ${year}`);
  const R = host.attachShadow({mode: 'open'});
  const sheet = document.createElement('link'); sheet.rel = 'stylesheet'; sheet.href = new URL('./annee-histoire.css?v=annee-2', BASE).href;
  const loaded = new Promise(ok => { sheet.addEventListener('load', ok, {once: true}); sheet.addEventListener('error', ok, {once: true}); });
  R.append(sheet);
  const wrap = document.createElement('template');
  const YEAR = year;
  wrap.innerHTML = `<div class="story" id="story">
  <div class="stage" id="stage">
    <div class="shapes" id="shapes"></div>
    <div class="pages" id="pages"></div>
    <header class="chrome">
      <div class="bars" id="bars"></div>
      <div class="top"><b>Ton année ${YEAR}</b><button class="close" aria-label="Fermer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
    </header>
    <div class="tap"><button id="prev" aria-label="Page précédente"></button><button id="next" aria-label="Page suivante"></button></div>
  </div>
  <div class="arrows"><button id="aprev" aria-label="Page précédente"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button><button id="anext" aria-label="Page suivante"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg></button></div>
</div>`;
  R.append(wrap.content);
  host.style.cssText = 'position:fixed;inset:0;z-index:2147482000;visibility:hidden';
  document.body.append(host);
  await loaded;
  host.style.visibility = 'visible';
  // Pendant l'histoire, la page de l'app derrière ne défile pas
  const scroller = document.documentElement, overflow = scroller.style.overflow;
  scroller.style.overflow = 'hidden';
  const offs = [];
  const ON = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); offs.push(() => target.removeEventListener(type, fn, opts)); };
  let alive = true;
  const api = {host, close: () => CLOSE()};
  function CLOSE() {
    if (!alive) return; alive = false;
    offs.forEach(off => off()); scroller.style.overflow = overflow;
    host.remove(); onClose?.();
  }
  function REVOIR(prev) {
    if (!prev) return;
    CLOSE();
    openYear({...options, year: prev, page: 0, prefs: {}});
  }
  const COVER_OF = book => { try { const src = cover(book); return typeof src === 'string' && /^(blob:|data:image\/|https?:)/.test(src) ? src : null; } catch { return null; } };
  // Les titres, noms et genres s'écrivent dans la page : « < », « > » et « " » deviennent de simples signes, jamais du code.
  const plain = value => typeof value === 'string' ? value.replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”') : Array.isArray(value) ? value.map(plain) : value;
  const safe = books.map(book => ({...book, ...Object.fromEntries(['title', 'author', 'saga', 'series', 'volume', 'publisher', 'genres', 'subgenres', 'tropes'].filter(name => book[name]).map(name => [name, plain(book[name])]))}));
  api.story = run({R, BOOKS: safe, YEAR: year, PREFS: prefs, CATALOGUE: catalogue, NAME: name, THEME_IN: theme === 'dark' ? 'dark' : 'light',
    IS_MANGA: isManga, UPCOMING: upcoming, COMPLETED: completed, SEAL_OF: sealOf, TODAY: today, COVER_OF, START_PAGE: page,
    CLOSE, REVOIR, ON, ALIVE: () => alive});
  return api;
}

function run({R, BOOKS, YEAR, PREFS, CATALOGUE, NAME, THEME_IN, IS_MANGA, UPCOMING, COMPLETED, SEAL_OF, TODAY, COVER_OF, START_PAGE, CLOSE, REVOIR, ON, ALIVE}) {
const ANNEE = {...CALC, isMangaBook: IS_MANGA};
const q = new URLSearchParams('sh=3');  // réglages validés : les autres sont ceux par défaut
// Tout vient du calcul (annee-lecture.js), à partir de la bibliothèque : rien n'est écrit à la main
const RECAP = ANNEE.yearRecap(BOOKS, {year: YEAR, prefs: PREFS, catalogue: CATALOGUE, name: NAME, isManga: IS_MANGA, upcoming: UPCOMING, completed: COMPLETED, sealOf: SEAL_OF, today: TODAY});
const D = {name: NAME, year: RECAP.year, books: RECAP.mur.total, pages: RECAP.fil.pages, cm: Math.round(RECAP.mur.total * 2.6),
  genres: RECAP.genres.slice(0, 3).map(g => [g.name, g.count]), goal: RECAP.fleur.goal,
  daysLeft: Math.max(0, Math.ceil((new Date(RECAP.year, 11, 31) - TODAY) / 864e5)), pile: 0};
// Pages : 0 ouverture, 1 chiffres, 2 genres, 3 portrait, 4 à 6 les trois versions de l'objectif
const STEPS = [0, 2, 6, 14, 3, 3, 3, 1, 1, 1, 4, 5, 7, 6, 8, 9, 10, 11, 12];
// Les livres finis dans l'année, dans l'ordre de lecture (calcul) ; vraie couverture quand la maquette l'a, sinon une couverture dessinée à son titre
const PALS = [['#1b1416', '#4a1622', '#e9c98f'], ['#f2c6d4', '#c9a6e0', '#3d2147'], ['#1d1530', '#3c2a5a', '#d8d0ea'], ['#1f2a24', '#4b3a22', '#f0a75a'], ['#0e1a3a', '#2a3f7a', '#f1d79a'], ['#3a0f1a', '#7a1f33', '#f3d6c4'], ['#f6c7a1', '#e79a8a', '#4a2230'], ['#bfe3d6', '#8fc3c9', '#23394a']];
const ENTRY_KEY = (() => { const seen = new Map(); return RECAP.entries.map(en => { const n = (seen.get(en.book.id) || 0) + 1; seen.set(en.book.id, n); return n > 1 ? `${en.book.id}~${n}` : String(en.book.id); }); })();
const KEY_OF = new Map(RECAP.entries.map((en, i) => [en, ENTRY_KEY[i]]));
const COVERS = RECAP.entries.map((en, i) => { const b = en.book, manga = ANNEE.isMangaBook(b), pal = PALS[[...String(b.title || '')].reduce((h, c) => h + c.charCodeAt(0), 0) % PALS.length];
  return {id: ENTRY_KEY[i], t: b.title || '', a: b.author || '', k: manga ? 'm' : 'r', c1: pal[0], c2: pal[1], c3: pal[2], v: b.volume || '',
    img: COVER_OF(b)}; });
const ROMANS = COVERS.filter(c => c.k === 'r').length, TOMES = COVERS.length - ROMANS;
// Une vraie couverture : l'image, une ombre de dos à gauche et un léger reflet, comme un livre posé.
const realCover = (c, extra = '') => c.img ? `<div class="cv book" data-id="${c.id}" ${extra}><img src="${c.img}" alt="" draggable="false"></div>` : cover(c, extra);
const cover = (c, extra = '') => (extra = extra.includes('style="') ? extra.replace('style="', `style="--a:${c.c1};--b:${c.c2};--t:${c.c3};`) : extra, c.img) ? realCover(c, extra) : c.k === 'r'
  ? `<div class="cv r" data-id="${c.id}" ${extra || `style="--a:${c.c1};--b:${c.c2};--t:${c.c3}"`}><span class="cv-t">${c.t}</span><span class="cv-o">✦</span><span class="cv-a">${c.a}</span></div>`
  : `<div class="cv m" data-id="${c.id}" ${extra || `style="--a:${c.c1};--b:${c.c2};--t:${c.c3}"`}><span class="cv-t">${c.t}</span><span class="cv-v">${c.v}</span><span class="cv-a">${c.a}</span></div>`;
const coverVars = c => `--a:${c.c1};--b:${c.c2};--t:${c.c3}`;
const ORDER = PAGE_ORDER.filter(i => PAGE_SHOW[i](RECAP));
const T = +(q.get('t') || 2), THEME = THEME_IN, BAS = +(q.get('bas') || 9), P3 = +(q.get('p3') ?? 7), FIL = +(q.get('fil') ?? 1), LAY = +(q.get('lay') ?? 2), P4 = +(q.get('p4') ?? 17), P5 = +(q.get('p5') ?? 3), P6 = +(q.get('p6') ?? 4), P7 = +(q.get('p7') ?? 2), P9 = +(q.get('p9') ?? 3), P10 = +(q.get('p10') ?? 3), AFV = +(q.get('af') ?? 1), LSV = +(q.get('ls') ?? 2), MGV = +(q.get('mg') ?? 2), HD = +(q.get('hd') ?? 3), SRV = +(q.get('sr') ?? 2), GRV = +(q.get('gr') ?? 1), BSV = +(q.get('bs') ?? 1), PTV = +(q.get('pt') ?? 1), PFV = +(q.get('pf') ?? 1), EDV = +(q.get('ed') ?? 1), RCV = +(q.get('rc') ?? 1), EX = q.get('ex') === '1';
const story = R.getElementById('story'), stage = R.getElementById('stage'), pagesEl = R.getElementById('pages'), shapesEl = R.getElementById('shapes');
story.dataset.theme = THEME; story.classList.add('t' + T);
if (q.get('k')) story.style.setProperty('--leafk', q.get('k'));
const STAR = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1.5Q12.9 11.1 22.5 12Q12.9 12.9 12 22.5Q11.1 12.9 1.5 12Q11.1 11.1 12 1.5Z"/></svg>';
const fmt = n => Math.round(n).toLocaleString('fr-FR');
const U = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
const DIZ = {2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante', 8: 'quatre-vingt'};
const enLettres = n => { if (n <= 16) return U[n]; if (n < 20) return 'dix-' + U[n - 10]; const d = Math.floor(n / 10), u = n % 10;
  if (d === 7 || d === 9) return (d === 7 ? 'soixante' : 'quatre-vingt') + (u === 1 && d === 7 ? '-et-' : '-') + enLettres(10 + u);
  return DIZ[d] + (u === 0 ? (d === 8 ? 's' : '') : u === 1 && d !== 8 ? '-et-un' : '-' + U[u]); };

let film = q.get('film') ? 0 : null;
const clock = () => film ?? performance.now();
const tweens = [];
function countUp(el, to, dur, at) { const from = to < 30 ? 1 : 0; tweens.push({el, to, from, dur, at}); el.textContent = fmt(from); }
function tick(t) { for (const tw of tweens) { const p = Math.min(1, Math.max(0, (t - tw.at) / tw.dur)); if (tw.fn) { tw.fn(tw.ease ? tw.ease(p) : p); continue; } tw.el.textContent = fmt(tw.from + (tw.to - tw.from) * (1 - Math.pow(1 - p, 4))); } }
(function loop() { if (!ALIVE()) return; if (film === null) tick(performance.now()); requestAnimationFrame(loop); })();

// Couleurs par page : fond, encre, accent, formes
const MOS = {light: ['#f1e4ec', '#4a2a3a', '#8f4b66', '#e6c9d6'], dark: ['#1a1218', '#f8e4f0', '#ff9cbc', '#2e1e2a']};
const GOAL = P4 === 17 ? {light: ['#eedeec', '#3d2440', '#8a4a86', '#e3cbe2'], dark: ['#231a2b', '#f6e6f3', '#e2a8d8', '#3a2a46']} : P4 === 7 || P4 >= 11 ? {light: ['#f2d8e0', '#4a2433', '#a24f6a', '#e7c0ce'], dark: ['#2a1622', '#ffe3ec', '#f29bb4', '#45283a']} : P4 >= 4 ? {light: ['#f6eedf', '#3d2a22', '#a8742f', '#eadbbf'], dark: ['#1f1a25', '#f6ead6', '#e3be78', '#352c3c']} : P4 ? {light: ['#f4e3d7', '#4a2a33', '#b4546f', '#ebd0bf'], dark: ['#2a1a20', '#fbe6ea', '#f29bb4', '#43262f']} : {light: ['#784b5b', '#fbe9ef', '#f6b6c9', '#8c5a6e'], dark: ['#3b1f30', '#ffe4ec', '#ff9cbc', '#56304a']};
const COL = {light: [['#f2d2db', '#5a2a3d', '#8f4b66', '#e8b2c3'], ['#e4d8f2', '#33224d', '#6f4fa3', '#cdbbe9'], ['#f7e7d7', '#4e2b2b', '#b0566e', '#efcdb3'], ['#f6e8ee', '#4a2a3a', '#784b5b', '#e8c4d2'], GOAL.light, GOAL.light, GOAL.light, MOS.light, MOS.light, MOS.light, ['#f0dbe4', '#45243a', '#9a4d72', '#e4c2d3'], ['#e8dcef', '#3a2448', '#7a4f9a', '#d8c6e6'], ['#f3dce5', '#4a2238', '#a3456f', '#e6bfd0'], ['#f7dbe0', '#4c1d2a', '#c23b5c', '#efc1ca'], ['#ecdde9', '#3e2240', '#8d3f7a', '#dcc3d8'], ['#f6e2dd', '#3c1b21', '#c43d3b', '#ecc6c0'], ['#f4dfe2', '#3e1c27', '#b13a57', '#e9c3ca'], ['#efdcea', '#3d2140', '#9b4a8c', '#e2c4dc'], ['#f3dde3', '#4b2333', '#a3466a', '#e8c2cf']],
  dark: [['#2a1521', '#ffdbe6', '#ff9cbc', '#4a2338'], ['#1f1834', '#ece2ff', '#b89cf5', '#352a58'], ['#2b1b1b', '#ffe8dc', '#f2a184', '#4a2c26'], ['#231725', '#f8e4f0', '#e0a3c4', '#3d2540'], GOAL.dark, GOAL.dark, GOAL.dark, MOS.dark, MOS.dark, MOS.dark, ['#27161f', '#fbe4ee', '#f0a6c6', '#43263a'], ['#1e1628', '#efe3fb', '#c6a2f0', '#33264a'], ['#28151f', '#fbe3ee', '#f29ac0', '#46263a'], ['#2b1219', '#ffe3e8', '#ff8fa8', '#4b2230'], ['#211420', '#f7e3f2', '#e59ad0', '#3d2338'], ['#2a1316', '#ffe5df', '#ff8b7e', '#4a2428'], ['#29141c', '#ffe4ea', '#ff90a8', '#48242f'], ['#241526', '#f8e5f4', '#e8a0d8', '#40243f'], ['#26141c', '#ffe3ec', '#f59cc0', '#45243a']]};
// Formes par page : [taille, x, y] en % de la largeur / hauteur de l'histoire ; l'étoile tourne un peu à chaque page
const SH = [
  [[96, 46, -14], [50, -20, 74], [13, 74, 15, 0]],
  [[78, 52, -6], [40, 66, 50], [9, 82, 38, 90]],
  [[90, -40, 84], [38, 70, 6], [8, 84, 14, 180]],
  [[112, 24, 16], [44, -18, 82], [11, 76, 14, 270]],
  [[64, -26, -8], [30, 74, 70], [10, 80, 12, 360]],
  [[70, 50, 66], [36, -12, 4], [9, 84, 13, 360]],
  [[60, 58, -10], [44, -24, 62], [10, 82, 72, 360]],
  [[70, 62, 74], [40, -26, -4], [10, 84, 70, 450]],
  [[70, 62, 74], [40, -26, -4], [10, 84, 70, 450]],
  [[70, 62, 74], [40, -26, -4], [10, 84, 70, 450]],
  [[66, -30, 72], [34, 74, -8], [0, 120, 12, 90]],
  [[58, 70, 74], [38, -22, -6], [0, 120, 12, 90]],
  [[62, -28, 76], [34, 72, -6], [0, 120, 12, 90]],
  [[56, 64, -14], [40, -28, 66], [0, 120, 12, 90]],
  [[58, 68, 58], [40, -26, -10], [0, 120, 12, 90]],
  [[56, 70, 66], [34, -24, -8], [0, 120, 12, 90]],
  [[58, -26, 72], [36, 72, -8], [0, 120, 12, 90]],
  [[60, 64, -12], [38, -24, 72], [0, 120, 12, 90]],
  [[66, -30, -10], [40, 70, 80], [0, 120, 12, 90]],
];
if (P3) SH[1] = {1: [[72, 56, -8], [34, -14, 64], [8, 84, 13, 90]], 2: [[96, 2, 14], [30, 76, 80], [8, 84, 12, 90]], 3: [[84, 46, 26], [40, -20, 72], [9, 84, 12, 90]], 4: [[70, 62, -12], [44, -24, 74], [0, 120, 12, 90]], 5: [[110, -5, 20], [40, 70, 76], [8, 82, 13, 90]], 6: [[60, 64, 20], [46, -26, 60], [8, 84, 10, 90]], 7: [[74, 58, -16], [40, -24, 80], [0, 120, 10, 90]]}[P3];
if (P4) SH[6] = P4 === 17 ? [[58, 66, 66], [34, -18, 4], [0, 120, 12, 90]] : P4 >= 11 ? [[56, 70, 70], [30, -16, 86], [0, 120, 12, 90]] : P4 === 7 ? [[60, 66, 58], [34, -20, 84], [0, 120, 12, 90]] : P4 >= 4 ? [[66, 62, -14], [36, -22, 84], [0, 120, 12, 90]] : [[70, 60, -12], [40, -24, 80], [8, 84, 12, 90]];
const shapeHTML = (i, live) => SH[i].map(([w, x, y, r], k) => `<span class="shape${k === 2 ? ' star' : ''}" ${live ? `data-e style="--d:${[0, 120, 420][k]}ms;` : 'style="'}--w:${w}cqw;--x:${x}cqw;--y:${y}cqh;${k === 1 ? 'opacity:.7;' : ''}">${k === 2 ? STAR : ''}</span>`).join('');

// Le chiffre ouvert : le nombre est découpé dans le papier, avec un fin contour, et le mur défile à travers
function holeBlock({h, fs, x, base, sw, side, line, one, small}) {
  // trois chiffres (100 livres et plus) : le nombre rapetisse un peu et pousse le texte à droite pour rester entier
  if (String(COVERS.length).length > 2) { fs *= .8; x += 12.6; base -= 3.2; side = [side[0] + 11, side[1] - 1.6]; }
  const id = 'h' + (++holeId), N = COVERS.length, num = (attrs) => `<text x="${x}" y="${base}" text-anchor="end" class="hole-num" style="font-size:${fs}px;${attrs.style || ''}" ${attrs.a} data-count="${N}">${N}</text>`;
  return `<div class="hole${small ? ' small' : ''}" ${e(600, `block-size:${h}cqw`)}>
      <svg class="hole-paper" viewBox="0 0 100 ${h}" aria-hidden="true">
        <defs>
          <mask id="${id}m" maskUnits="userSpaceOnUse" x="-5" y="-12" width="110" height="${h + 30}"><rect x="-5" y="-12" width="110" height="${h + 30}" fill="#fff"/>${num({a: `fill="#000" stroke="#000" stroke-width="${sw}" stroke-linejoin="round"`})}</mask>
          <filter id="${id}f" x="-10%" y="-20%" width="120%" height="140%" color-interpolation-filters="sRGB"><feDropShadow dx="0" dy=".4" stdDeviation=".9" flood-color="#140a0f" flood-opacity=".38"/></filter>
        </defs>
        <g filter="url(#${id}f)"><path d="M0 7Q0 0 7 0H93Q100 0 100 7V${h + 20}H0Z" style="fill:var(--pbg)" mask="url(#${id}m)"/></g>
        ${num({a: `fill="none" stroke-width="${sw + .9}" stroke-linejoin="round" mask="url(#${id}m)"`, style: 'stroke:var(--acc)'})}
      </svg>
      <div class="hole-side" style="left:${side[0]}cqw;top:${side[1]}cqw"><b ${e(900)}>livres lus</b><span ${e(980)}><i></i>${ROMANS} romans</span><span ${e(1040)}><i></i>${TOMES} tomes</span></div>
      <p class="line" ${e(1140, `top:${line[0]}cqw;font-size:${line[1]}cqw`)}>Autant de portes.${one ? ' ' : '<br>'}<em>Tu les as toutes poussées.</em></p>
    </div>`;
}
let holeId = 0;
// Les romans de l'année : genre (1 romantasy, 2 mafia romance, 3 murder romance), pages (0 si inconnues), coup de cœur
const GEN = RECAP.genres.map(g => [g.name, g.count]);
const ROMS = RECAP.romans.map(en => { const gi = GEN.findIndex(([n]) => (en.book.genres || []).includes(n));
  return {id: KEY_OF.get(en), t: en.book.title || '', g: gi >= 0 && gi < 3 ? gi + 1 : 3, p: Number(en.book.pageCount) || 0, h: en.favorite ? 1 : 0}; });
const NOTES = Object.fromEntries(RECAP.romans.map(en => [KEY_OF.get(en), Number(en.rating) || 0]));
const AUT = Object.fromEntries(RECAP.romans.map(en => [KEY_OF.get(en), en.book.author || '']));
const PUB = Object.fromEntries(RECAP.romans.map(en => [KEY_OF.get(en), Number(String(en.book.publicationDate || '').slice(0, 4)) || 0]));
const NAUT = RECAP.fil.authors, NNEW = RECAP.fil.newReleases, NGEN = RECAP.fil.genres;
// « surtout la romance psychologique », « surtout le thriller psychologique », « surtout l'urban fantasy »
const leGenre = name => { const g = String(name || '').toLocaleLowerCase('fr'); if (!g) return '';
  return /^[aeiouyéèêh]/.test(g) ? "l'" + g : /^(thriller|polar|roman\b|manga|young|new adult|feel|space|steampunk|cozy|cosy|policier|western|drame|conte\b|récit|essai)/.test(g) ? 'le ' + g : 'la ' + g; };
const GEN_SOUS = `surtout ${leGenre(RECAP.fil.topGenre)}`;
const AUT_SOUS = RECAP.fil.allDifferent ? 'toutes différentes' : RECAP.autrice ? `${RECAP.autrice.name} en tête` : '';

const NOTE = RECAP.fil.rating, NOTE_TXT = NOTE.toFixed(1).replace('.', ',');
const STAR5 = 'M12 2.2l2.9 6.2 6.8.8-5 4.6 1.3 6.7L12 17.2l-6 3.3 1.3-6.7-5-4.6 6.8-.8z';
const stars = () => `<span class="stars"><span class="st-o">${('<svg viewBox="0 0 24 24"><path d="' + STAR5 + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>').repeat(5)}</span><span class="st-f" style="clip-path:inset(0 ${(100 - NOTE / 5 * 100).toFixed(1)}% 0 0)">${('<svg viewBox="0 0 24 24"><path d="' + STAR5 + '" fill="currentColor"/></svg>').repeat(5)}</span></span>`;
const NCDC = ROMS.filter(r => r.h).length, NPAGES = ROMS.reduce((a, r) => a + r.p, 0), NROM = ROMS.length;
// Temps de lecture estimé : l'appli ne chronomètre pas encore, on compte une page par minute
const NHEURES = Math.round(NPAGES / 60);
const cap1 = w => w[0].toUpperCase() + w.slice(1);
// Phrase du fil : le temps passé à lire, dit en jours quand il dépasse une journée
const FILLINE = d => { const j = Math.floor(NHEURES / 24), [dur, acc] = j >= 2 ? [`Plus de ${enLettres(j)} jours entiers`, 'passés'] : j === 1 ? ['Plus d\'une journée entière', 'passée'] : [`Près de ${enLettres(NHEURES)} heures`, 'passées'];
  // une phrase longue (« vingt-quatre jours ») passe à la ligne au bon endroit, sans mot seul sur sa ligne
  return `<p class="line" ${e(d)}>${dur}${dur.length > 28 ? '<br>' : ' '}${acc} ailleurs.<br><em>Personne ne t'a vue partir.</em></p>`; };
const P3LINE = d => `<p class="line" ${e(d)}>${cap1(enLettres(NCDC))} coups de cœur sur ${enLettres(NROM)}.<br><em>Le cœur facile, ou le goût sûr ?</em></p>`;
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.8 4.5 6.6 4.1c2.2-.2 3.9.9 5.4 2.8 1.5-1.9 3.2-3 5.4-2.8 3.8.4 5.7 4.3 4.2 7.7C19.5 16.4 12 21 12 21z"/></svg>';
const HEART_O = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M12 20s-7-4.3-9-8.6C1.6 8.3 3.4 4.9 6.7 4.6c2-.2 3.6.9 5.3 2.9 1.7-2 3.3-3.1 5.3-2.9 3.3.3 5.1 3.7 3.7 6.8C19 15.7 12 20 12 20z"/></svg>';
// Page 3 · trois versions de l'ouverture du chapitre romans
const P3PAGES = {
  // 1 · La pile : tes romans empilés, couleur du genre, cœur sur les coups de cœur ; les compteurs pointent la pile
  1: () => { const known = ROMS.filter(r => r.p), avg = known.reduce((a, r) => a + r.p, 0) / known.length;
    const W = [49, 45, 52, 47, 50, 54, 46, 50, 47], X = [0, 3, -1, 4, 1, -2, 4, 1, 3], R = [-.8, 1.2, 0, -1.5, .9, -.4, 1.6, -1, .6];
    let y = 0; const B = ROMS.map((r, i) => { const t = +((r.p || avg) / 633 * 4.9).toFixed(2), b = {r, i, t, y, w: W[i], x: X[i], rot: R[i]}; y += t; return b; });
    const H = y, top = b => H - b.y - b.t / 2, pick = id => B.find(b => b.r.id === id);
    const books = B.map(b => `<i class="bk g${b.r.g}" data-fly="${b.r.id}" data-rot="${b.rot}" ${e(240 + b.i * 85, `bottom:${b.y.toFixed(2)}cqh;left:${b.x}cqw;width:${b.w}cqw;height:${b.t}cqh;rotate:${b.rot}deg`)}><span>${b.r.t}</span>${b.r.h ? `<em>${HEART}</em>` : ''}</i>`).join('');
    const ann = (b, d, html, cls = '') => `<div class="ann ${cls}" style="top:calc(${top(b).toFixed(2)}cqh - 6cqw);--l:${(59.5 - b.x - b.w - 2).toFixed(2)}cqw"><i class="ann-l" ${e(d)}></i>${html(d)}</div>`;
    return `<div class="ch1 pa content">
    <p class="cap" ${e(0)}>Chapitre un</p>
    <h2 class="chap" ${e(60)}>Tes <span data-count="${NROM}">${NROM}</span> romans</h2>
    <div class="pile-wrap" style="block-size:max(${(H + 1).toFixed(2)}cqh, calc(${top(pick('r1')).toFixed(2)}cqh + 31cqw))">
      <div class="pile" style="block-size:${H.toFixed(2)}cqh">${books}</div>
      ${ann(pick('r9'), 1200, d => `<b data-count="${NPAGES}" ${e(d + 120)}>${fmt(NPAGES)}</b><span ${e(d + 200)}>pages tournées</span>`)}
      ${ann(pick('r4'), 1340, d => `<b ${e(d + 120)}><span data-count="${NCDC}">${NCDC}</span><i class="hrt">${HEART}</i></b><span ${e(d + 200)}>coups de cœur</span>`)}
      ${ann(pick('r1'), 1480, d => `<b ${e(d + 120)} data-count="${GEN.length}">${GEN.length}</b><span ${e(d + 200)}>genres</span><ul ${e(d + 280)}>${GEN.map(([g, n], k) => `<li><i class="sw g${k + 1}"></i>${g} <small>${n}</small></li>`).join('')}</ul>`, 'gen')}
    </div>
    ${P3LINE(1700)}</div>`; },
  // 2 · L'éventail : tes couvertures en main comme des cartes, marque-page couleur du genre, cœur sur les coups de cœur
  2: () => { const n = ROMS.length, step = 3.6;
    const cards = ROMS.map((r, i) => { const a = +((i - (n - 1) / 2) * step).toFixed(2), c = COVERS.find(x => x.id === r.id);
      return `<div class="fcard${i > 4 ? ' rs' : ''}" data-fly="${r.id}" data-rot="${a}" ${e(260 + Math.abs(i - 4) * 70, `--a:${a}deg;rotate:${a}deg;z-index:${10 - Math.abs(i - 4)}`)}><div class="fcard-in${r.h ? ' lift' : ''}"><i class="tab g${r.g}"></i><img src="${c.img}" alt="" draggable="false">${r.h ? `<span class="badge" ${e(1150 + i * 40)}>${HEART}</span>` : ''}</div></div>`; }).join('');
    return `<div class="ch1 pb content">
    <p class="cap" ${e(0)}>Chapitre un</p>
    <h2 class="chap" ${e(60)}>Tes <span data-count="${NROM}">${NROM}</span> romans</h2>
    <div class="fan">${cards}</div>
    <div class="cnt">
      <div ${e(1250)}><b data-count="${NPAGES}">${fmt(NPAGES)}</b><span>pages<br>tournées</span></div>
      <div ${e(1330)}><b data-count="${NGEN}">${NGEN}</b><span>genres</span><p class="dots">${GEN.map((_, k) => `<i class="sw g${k + 1}"></i>`).join('')}</p></div>
      <div ${e(1410)}><b data-count="${NCDC}">${NCDC}</b><span>coups<br>de cœur</span></div>
    </div>
    ${P3LINE(1560)}</div>`; },
  // 4 · L'ex-libris : la page devient l'étiquette d'un livre ancien, cadre double, les infos l'une sous l'autre
  4: () => `<div class="ch1 xl content">
    <div class="xl-box">
      <svg class="xl-o" aria-hidden="true"><rect x="0" y="0" width="100%" height="100%" pathLength="100" ${e(0)}/></svg>
      <svg class="xl-i" aria-hidden="true"><rect x="0" y="0" width="100%" height="100%" pathLength="100" ${e(140)}/></svg>
      ${['tl', 'tr', 'bl', 'br'].map((k, i) => `<i class="xl-c ${k}" ${e(700 + i * 40)}>${STAR}</i>`).join('')}
      <div class="xl-col">
        <p class="cap" ${e(260)}>Chapitre un · Ex-libris</p>
        <div class="xl-hero" ${e(360)}><span class="n" data-count="${NROM}">${NROM}</span><span class="w">romans</span></div>
        <i class="xl-div" ${e(520)}><span></span>${STAR}<span></span></i>
        <div class="xl-it" ${e(600)}><b data-count="${NPAGES}">${fmt(NPAGES)}</b><span>pages tournées</span></div>
        <i class="xl-div" ${e(700)}><span></span>${STAR}<span></span></i>
        <div class="xl-it" ${e(780)}><b><span data-count="${NCDC}">${NCDC}</span><i class="hrt">${HEART}</i></b><span>coups de cœur</span></div>
        <i class="xl-div" ${e(880)}><span></span>${STAR}<span></span></i>
        <div class="xl-row" ${e(960)}>
          <div class="xl-it"><b data-count="${NGEN}">${NGEN}</b><span>genres</span><small>${GEN_SOUS}</small></div>
          <div class="xl-it"><b>${NOTE_TXT}</b><span>note moyenne</span>${stars()}</div>
        </div>
        ${P3LINE(1120)}
      </div>
    </div></div>`,
  // 5 · Le marque-page : un grand marque-page descend sur la page, son pompon se balance, les infos s'y lisent de haut en bas
  5: () => `<div class="ch1 mpg content">
    <div class="mp" ${e(80)}>
      <svg class="mp-body" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="f" d="M0 0H100V100L50 95.5L0 100Z"/><path class="l" d="M3.5 1.6H96.5V96.2L50 91.9L3.5 96.2Z"/></svg>
      <i class="mp-hole"></i>
      <i class="mp-cord"></i><i class="mp-knot"></i>
      <div class="mp-col">
        <p class="cap" ${e(900)}>Chapitre un</p>
        <div class="mp-hero" ${e(960)}><span class="n" data-count="${NROM}">${NROM}</span><span class="w">romans</span></div>
        <div class="mp-it" ${e(1060)}><b data-count="${NPAGES}">${fmt(NPAGES)}</b><span>pages tournées</span></div>
        <div class="mp-it" ${e(1140)}><b><span data-count="${NCDC}">${NCDC}</span><i class="hrt">${HEART}</i></b><span>coups de cœur</span></div>
        <div class="mp-it" ${e(1220)}><b data-count="${NGEN}">${NGEN}</b><span>genres</span><small>${GEN_SOUS}</small></div>
        <div class="mp-it" ${e(1300)}><b>${NOTE_TXT}</b><span>note moyenne</span>${stars()}</div>
      </div>
    </div>
    ${P3LINE(1460)}</div>`,
  // 6 · Le fil de lecture : un ruban descend la page et relie les infos dans l'ordre, une à chaque boucle
  6: () => { const N = [[18, 8], [82, 28], [18, 48], [82, 68], [18, 87]];
    let d = 'M18 8'; for (let i = 1; i < N.length; i++) { const [x1, y1] = N[i - 1], [x2, y2] = N[i], k = (y2 - y1) * .62; d += `C${x1} ${y1 + k} ${x2} ${y2 - k} ${x2} ${y2}`; }
    const at = y => Math.round(200 + 1700 * (y - 6) / 84);
    const items = [
      `<div class="fil-hero"><span class="n" data-count="${NROM}">${NROM}</span><span class="w">romans</span></div>`,
      `<b data-count="${NPAGES}">${fmt(NPAGES)}</b><span>pages tournées</span>`,
      `<b><span data-count="${NCDC}">${NCDC}</span><i class="hrt">${HEART}</i></b><span>coups de cœur</span>`,
      `<b data-count="${NGEN}">${NGEN}</b><span>genres</span><small>${GEN_SOUS}</small>`,
      `<b>${NOTE_TXT}</b><span>note moyenne</span>${stars()}`];
    return `<div class="ch1 fl content">
    <p class="cap" ${e(0)}>Chapitre un · Tes romans</p>
    <div class="fil">
      <svg class="fil-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" ${e(200)}><path class="w" d="${d}"/><path class="c" d="${d}"/></svg>
      ${N.map(([x, y], i) => `<i class="fil-dot" ${e(at(y) - 60, `left:${x}%;top:${y}%`)}></i><div class="fil-it ${x < 50 ? 'r' : 'l'}${i ? '' : ' first'}" ${e(at(y), `top:${y}%;${x < 50 ? `left:calc(${x}% + 6cqw)` : `right:calc(${100 - x}% + 6cqw)`}`)}>${items[i]}</div>`).join('')}
    </div>
    ${P3LINE(2100)}</div>`; },
  // 7 · Le fil de lecture affiné : le tracé est calculé une fois la page posée (prepFil), étoiles aux arrêts
  7: () => { const ys = [8, 20, 32, 44, 56, 68, 80, 92], N = ys.map((y, i) => LAY === 2 ? [i % 2 ? 16 : 5, y] : [i % 2 ? 84 : 16, y]);
    const items = [
      `<div class="fil-hero"><span class="n" data-count="${NROM}">${NROM}</span><span class="w">romans</span></div>`,
      `<b data-count="${NPAGES}">${fmt(NPAGES)}</b><span class="meta"><span>pages</span><span>tournées</span></span>`,
      `<b><span data-count="${NCDC}">${NCDC}</span><i class="hrt">${HEART}</i></b><span class="meta"><span>coups de cœur</span><small>sur ${NROM} romans</small></span>`,
      `<b><span data-count="${NHEURES}">${NHEURES}</span> h</b><span class="meta"><span>de lecture</span><small>environ, d'après tes pages</small></span>`,
      `<b data-count="${NGEN}">${NGEN}</b><span class="meta"><span>genres</span><small>${GEN_SOUS}</small></span>`,
      `<b data-count="${NAUT}">${NAUT}</b><span class="meta"><span>autrices</span>${AUT_SOUS ? `<small>${AUT_SOUS}</small>` : ''}</span>`,
      `<b data-count="${NNEW}">${NNEW}</b><span class="meta"><span>nouveautés</span><small>sorties en ${RECAP.year}</small></span>`,
      `<b>${NOTE_TXT}</b><span class="meta"><span>note moyenne</span>${stars()}</span>`];
    return `<div class="ch1 fl2 fil-v${FIL} lay${LAY} content">
    <p class="cap" ${e(0)}>Ton fil de lecture</p>
    <div class="fil" data-nodes='${JSON.stringify(N)}'>
      <svg class="fil-svg" aria-hidden="true"></svg>
      <i class="fil-bead" data-e></i>
      ${N.map(([x, y], i) => `<i class="fil-star${i ? '' : ' big'}" data-e style="left:${x}%;top:${y}%">${STAR}</i><div class="fil-it ${x < 50 || LAY === 2 ? 'r' : 'l'}${i ? '' : ' first'}" data-e style="top:${y}%;${LAY === 2 ? 'left:26%' : x < 50 ? `left:calc(${x}% + 6cqw)` : `right:calc(${100 - x}% + 6cqw)`}">${items[i]}</div>`).join('')}
    </div>
    ${FILLINE(4700)}</div>`; },
  // 3 · L'affiche : quatre lignes de chiffres géants qui entrent chacune de leur côté
  3: () => { const tot = GEN.reduce((a, [, k]) => a + k, 0);
    return `<div class="ch1 pc content">
    <p class="cap" ${e(0)}>Chapitre un · Tes romans</p>
    <div class="pl from-l" ${e(120)}><div class="in"><span class="n n1" data-count="${NROM}">${NROM}</span><span class="w"><b>romans</b></span></div></div>
    <div class="pl from-r" ${e(260)}><div class="in"><span class="n n2" data-count="${NPAGES}">${fmt(NPAGES)}</span><span class="w"><b>pages</b><small>tournées</small></span></div></div>
    <div class="pl from-l" ${e(400)}><div class="in"><span class="n n3" data-count="${GEN.length}">${GEN.length}</span><span class="w"><b>genres</b><span class="gbar">${GEN.map(([g, k], j) => `<i class="g${j + 1}" style="flex:${k}"></i>`).join('')}</span><small>${GEN_SOUS}</small></span></div></div>
    <div class="pl from-r" ${e(540)}><div class="in"><span class="n n4" data-count="${NCDC}">${NCDC}</span><span class="w"><b>coups de cœur</b><span class="hrow">${[...ROMS].sort((a, b) => b.h - a.h).map(r => `<i class="${r.h ? 'on' : ''}">${r.h ? HEART : HEART_O}</i>`).join('')}</span><small>sur ${NROM} romans</small></span></div></div>
    ${P3LINE(860)}</div>`; },
};
// Page 4 · l'objectif romans, trois versions (?p4=1 à 3)
const OBJ = {goal: D.goal, done: NROM, days: D.daysLeft}; OBJ.left = OBJ.goal - OBJ.done; OBJ.pct = Math.round(100 * OBJ.done / OBJ.goal);
const OBJTXT = (d) => `<div class="ob-hero" ${e(d)}><span class="n" data-count="${OBJ.done}">${OBJ.done}</span><span class="w">sur ${OBJ.goal} romans</span></div>
    <p class="ob-pct" ${e(d + 120)}>rempli à <b data-count="${OBJ.pct}">${OBJ.pct}</b> %</p>
    <div class="ob-stats" ${e(d + 220)}><div><b data-count="${OBJ.left}">${OBJ.left}</b><span>encore à lire</span></div><div><b data-count="${OBJ.days}">${OBJ.days}</b><span>jours restants</span></div></div>`;
const PUFFY = 'M12 1.8c.9 0 1.5 1.6 2.5 4.1.4 1 .8 1.3 1.9 1.4 2.7.2 4.4.3 4.7 1.2.3.9-1 2-3.1 3.7-.8.7-1 1.1-.7 2.1.7 2.6 1.1 4.3.3 4.8-.8.6-2.2-.4-4.5-1.9-.9-.6-1.4-.6-2.3 0-2.3 1.5-3.7 2.5-4.5 1.9-.8-.5-.4-2.2.3-4.8.3-1 .1-1.4-.7-2.1C3 10.5 1.7 9.4 2 8.5c.3-.9 2-1 4.7-1.2 1.1-.1 1.5-.4 1.9-1.4C9.6 3.4 10.2 1.8 12 1.8z';
// Tes succès débloqués en 2026 (romans et défis globaux), dans l'ordre où tu les as gagnés : [nom, icône, rare, mois, détail]
const WINS = []; // pistes non retenues de la page objectif : rien à montrer dans l'app
const NRARE = WINS.filter(w => w[2]).length;
const MOISL = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
// Les mêmes médailles que l'onglet Succès : festonnée avec rubans, ou sceau de cire pour les rares
const GL = {book: '<path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5v13c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z"/><path d="M12 6v13.5"/>', heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  star: '<path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"/>', quill: '<path d="M19 4C11 5 7 10 6 18l-1 2M6 18c5-1 9-5 10-10"/>',
  sunrise: '<path d="M4 17h16M7 17a5 5 0 0 1 10 0M12 5v4M5.6 10.6l2 1.4M18.4 10.6l-2 1.4"/>', calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  run: '<path d="M4 12h12M12 7l5 5-5 5"/><path d="M4 7h4M4 17h4"/>', stack: '<rect x="5" y="15" width="14" height="4" rx="1"/><rect x="6" y="10.5" width="12" height="4" rx="1"/><rect x="7.5" y="6" width="9" height="4" rx="1"/>',
  compass: '<circle cx="12" cy="12" r="8"/><path d="m15 9-2 4.5L9 15l2-4.5z"/>', hearts: '<path d="M10 18s-5.5-3.4-5.5-7.8a3.2 3.2 0 0 1 5.5-2 3.2 3.2 0 0 1 5.5 2"/><path d="M16 21s-4-2.6-4-5.6a2.4 2.4 0 0 1 4-1.6 2.4 2.4 0 0 1 4 1.6c0 3-4 5.6-4 5.6z"/>',
  thread: '<path d="M4 18c3-8 6-8 8-4s5 4 8-4"/><circle cx="4" cy="18" r="1.3"/><circle cx="20" cy="10" r="1.3"/>', bolt: '<path d="M13 3 6 13h5l-1 8 7-10h-5z"/>',
  crown: '<path d="M4 17 5.5 8l4 4L12 6l2.5 6 4-4L20 17z"/><path d="M4 20h16"/>', two: '<rect x="3.5" y="5" width="7.5" height="14" rx="1"/><path d="M3.5 8.5h7.5"/><path d="m13 6.6 5.4-1.3 3.1 13.1-5.4 1.3z"/>'};
const SCALLOP = (() => { let d = ''; const n = 22; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, b = (i - .5) / n * Math.PI * 2; d += (i ? `Q${(40 + Math.cos(b) * 40.6).toFixed(2)} ${(40 + Math.sin(b) * 40.6).toFixed(2)} ` : 'M') + `${(40 + Math.cos(a) * 36).toFixed(2)} ${(40 + Math.sin(a) * 36).toFixed(2)} `; } return d + 'Z'; })();
const WAX = (() => { let d = ''; const n = 40; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, r = 36 + ((i * 53) % 7) / 3.5 - 1; d += (i ? 'L' : 'M') + (40 + Math.cos(a) * r).toFixed(2) + ' ' + (40 + Math.sin(a) * r).toFixed(2) + ' '; } return d + 'Z'; })();
const medalSVG = (glyph, rare, inner = null) => `<svg viewBox="0 0 80 84" aria-hidden="true">${rare
  ? `<path d="${WAX}" fill="var(--acc)" stroke="var(--acc)" stroke-width="1.1"/><circle cx="40" cy="40" r="29" fill="none" stroke="var(--pbg)" stroke-width=".7" opacity=".55"/>`
  : `<path d="M28 70 24 80 30 77 33 81 36 71M52 70 56 80 50 77 47 81 44 71" fill="var(--acc)" opacity=".85"/><path d="${SCALLOP}" fill="var(--mcard)" stroke="var(--acc)" stroke-width="1.1"/><circle cx="40" cy="40" r="30" fill="none" stroke="var(--acc)" stroke-width=".7" stroke-dasharray=".5 2.2" stroke-linecap="round"/>`}${inner ?? `<g transform="translate(22 22) scale(1.5)" fill="none" stroke="${rare ? 'var(--pbg)' : 'var(--acc)'}" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round">${GL[glyph] || GL.star}</g>`}</svg>`;
// Une breloque dorée : médaillon martelé avec le pictogramme gravé ; les rares sont émaillées de rose, cerclées d'or
const charmSVG = (glyph, rare, i) => { const id = 'cg' + i + (rare ? 'r' : '');
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><defs>
    <radialGradient id="${id}" cx="34%" cy="28%" r="78%"><stop offset="0" stop-color="#fff3c4"/><stop offset=".38" stop-color="#e6bd62"/><stop offset=".78" stop-color="#b98a33"/><stop offset="1" stop-color="#8a6420"/></radialGradient>
    <radialGradient id="${id}e" cx="36%" cy="30%" r="80%"><stop offset="0" style="stop-color:color-mix(in srgb, var(--acc) 55%, #fff)"/><stop offset=".6" style="stop-color:var(--acc)"/><stop offset="1" style="stop-color:color-mix(in srgb, var(--acc) 70%, #000)"/></radialGradient></defs>
    <circle cx="20" cy="20" r="18.5" fill="url(#${id})"/>
    <circle cx="20" cy="20" r="18.5" fill="none" stroke="#7a5520" stroke-width=".6" opacity=".55"/>
    <circle cx="20" cy="20" r="15.6" fill="${rare ? `url(#${id}e)` : 'none'}" stroke="#fff1c8" stroke-width=".7" opacity="${rare ? 1 : .55}"/>
    <path d="M9 12.5a12.5 12.5 0 0 1 9.5-5.6" fill="none" stroke="#fffbe6" stroke-width="1.6" stroke-linecap="round" opacity=".75"/>
    <g transform="translate(10.4 10.4) scale(.8)" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><g stroke="${rare ? '#fff1c8' : '#fff3cf'}" transform="translate(.35 .45)" opacity="${rare ? .35 : .8}">${GL[glyph] || GL.star}</g><g stroke="${rare ? '#fff1c8' : '#7a5520'}">${GL[glyph] || GL.star}</g></g></svg>`; };
const OBJTXT2 = (d, small) => `<div class="ob-hero${small ? ' sm' : ''}" ${e(d)}><span class="n" data-count="${OBJ.done}">${OBJ.done}</span><span class="w">romans sur ${OBJ.goal}<small>rempli à ${OBJ.pct} %</small></span></div>`;
const OBJLINE = d => `<p class="line" ${e(d)}>Ton objectif se remplit.<br><em>Un roman après l'autre.</em></p>`;
const P4PAGES = {
  // 1 · La constellation : trente étoiles en arche, les romans lus allumés et reliés à la plume
  1: () => { const n = OBJ.goal, pts = Array.from({length: n}, (_, i) => { const a = Math.PI + .3 - i * (Math.PI + .6) / (n - 1), j = [0, 1.6, -1.2, .8, -1.8, 1.2, -.6][i % 7];
      return [50 + (45 + j * .4) * Math.cos(a), 74 - (64 + j) * Math.sin(a), [1, .78, .9, .7, .85][i % 5]]; });
    return `<div class="ob ob1 content">
    <p class="cap" ${e(0)}>Ton objectif romans</p>
    <div class="cst" data-pts='${JSON.stringify(pts.map(p => p.slice(0, 2)))}' data-done="${OBJ.done}">
      <svg class="cst-svg" aria-hidden="true"></svg>
      ${pts.map(([x, y, sz], i) => `<i class="cst-st${i < OBJ.done ? ' on' : ''}" data-e style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;--s:${sz}">${STAR}</i>`).join('')}
    </div>
    ${OBJTXT(600)}
    <p class="line" ${e(3400)}>${cap1(enLettres(OBJ.done))} étoiles allumées.<br><em>Les autres attendent la nuit.</em></p></div>`; },
  // 2 · La lune : le croissant grandit jusqu'à ta part de l'objectif ; à 100 %, la pleine lune
  2: () => { const k = OBJ.done / OBJ.goal;
    return `<div class="ob ob2 content">
    <p class="cap" ${e(0)}>Ton objectif romans</p>
    <div class="moon" ${e(120)}>
      <svg viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="mclip"><use href="#mlit"/></clipPath><radialGradient id="mgrad" cx="62%" cy="38%" r="70%"><stop offset="0" style="stop-color:var(--moon1)"/><stop offset="1" style="stop-color:var(--moon2)"/></radialGradient></defs>
        <circle class="m-dark" cx="50" cy="50" r="46"/>
        <path id="mlit" class="m-lit" data-phase="${k}" d=""/>
        <g clip-path="url(#mclip)" class="m-crat"><circle cx="72" cy="32" r="6"/><circle cx="80" cy="58" r="4"/><circle cx="66" cy="72" r="7"/><circle cx="86" cy="44" r="2.6"/><circle cx="60" cy="20" r="3"/></g>
        <circle class="m-rim" cx="50" cy="50" r="46"/>
      </svg>
      ${[[6, 10, 1], [88, 4, .7], [94, 70, .9], [2, 78, .6], [16, 44, .5]].map(([x, y, sz], i) => `<i class="m-sp" ${e(1200 + i * 160, `left:${x}%;top:${y}%;--s:${sz}`)}>${STAR}</i>`).join('')}
    </div>
    ${OBJTXT(900)}
    <p class="line" ${e(1500)}>Un premier croissant.<br><em>La pleine lune, ce sera pour ${OBJ.left > OBJ.days ? RECAP.year + 1 : 'le 31'}.</em></p></div>`; },
  // 4 · Le palmarès : l'objectif sur une règle fine, puis tes succès et tes plus belles réussites
  4: () => { const ticks = Array.from({length: OBJ.goal}, (_, i) => `<i class="${i < OBJ.done ? 'on' : ''}${i === OBJ.done - 1 ? ' last' : ''}" ${e(400 + i * 28)}></i>`).join('');
    const best = WINS.filter(w => ['Le grand retour', 'Marathon', 'Cœur d’artichaut', 'D’une traite'].includes(w[0]));
    const bookOf = {'Le grand retour': "L'héritier", 'Marathon': 'Accomplice to the Villain', 'Cœur d’artichaut': 'Winderstone', 'D’une traite': 'Starside'};
    return `<div class="ob ob4 content">
    <p class="cap" ${e(0)}>Ton objectif, tes réussites</p>
    <div class="pa-obj">
      <p class="pa-k" ${e(120)}>Objectif ${D.year} · ${OBJ.goal} romans</p>
      <div class="ob-hero" ${e(200)}><span class="n" data-count="${OBJ.done}">${OBJ.done}</span><span class="w">romans lus</span></div>
      <div class="pa-ruler">${ticks}<span class="pa-a">1</span><span class="pa-b">${OBJ.goal}</span></div>
    </div>
    <i class="pa-div" ${e(1300)}><span></span>${STAR}<span></span></i>
    <div class="pa-wins" ${e(1400)}><span class="n" data-count="${WINS.length}">${WINS.length}</span><span class="w">succès débloqués<small>dont ${NRARE} rares</small></span></div>
    <ul class="pa-list">${best.map((w, i) => `<li ${e(1600 + i * 140)}><span class="md">${medalSVG(w[1], w[2])}</span><span class="tx"><b>${w[0]}</b><small>${MOISL[w[3] - 1]} · ${w[4] || bookOf[w[0]]}</small></span></li>`).join('')}</ul>
    <p class="line" ${e(2300)}>Le compteur dit ${OBJ.done} sur ${OBJ.goal}.<br><em>Tes succès disent le reste.</em></p></div>`; },
  // 5 · La vitrine : ton objectif en grande médaille, et tes dix-sept médailles de l'année
  5: () => `<div class="ob ob5 content">
    <p class="cap" ${e(0)}>Ton objectif, tes réussites</p>
    <div class="vt-big" ${e(120)}>${medalSVG('star', false, `<text x="40" y="45" class="vt-n">${OBJ.done}</text><text x="40" y="56" class="vt-of">SUR ${OBJ.goal}</text>`)}</div>
    <p class="vt-cap" ${e(700)}>romans lus, pour un objectif de ${OBJ.goal}</p>
    <div class="vt-wins" ${e(900)}><span class="n" data-count="${WINS.length}">${WINS.length}</span><span class="w">succès cette année</span></div>
    <div class="vt-grid">${WINS.map((w, i) => `<span class="md${w[2] ? ' rare' : ''}" ${e(1100 + i * 70)}>${medalSVG(w[1], w[2])}</span>`).join('')}</div>
    <p class="vt-note" ${e(2400)}>dont ${NRARE} rares, comme Marathon et D’une traite</p>
    <p class="line" ${e(2600)}>Tu t'étais promis ${enLettres(OBJ.goal)} romans.<br><em>Tu repars avec ${enLettres(WINS.length)} médailles.</em></p></div>`,
  // 6 · La frise : ton année mois par mois, les romans finis sous la ligne, les médailles gagnées au-dessus
  6: () => { const per = Array.from({length: 12}, () => []), books = Array(12).fill(0);
    WINS.forEach(w => per[w[3] - 1].push(w)); [2, 7, 9, 9, 9, 9, 10, 11, 12].forEach(m => books[m - 1]++);
    const best = per.reduce((b, l, i) => l.length > per[b].length ? i : b, 0);
    return `<div class="ob ob6 content">
    <p class="cap" ${e(0)}>Ton objectif, tes réussites</p>
    <div class="ob-hero fr-hero" ${e(120)}><span class="n" data-count="${OBJ.done}">${OBJ.done}</span><span class="w">romans sur ${OBJ.goal}<small>et ${WINS.length} succès en chemin</small></span></div>
    <div class="fr">
      ${per.map((l, m) => `<div class="fr-col${m === best ? ' best' : ''}"><div class="fr-up">${l.map((w, k) => `<span class="md${w[2] ? ' rare' : ''}" ${e(800 + m * 90 + k * 110)}>${medalSVG(w[1], w[2])}</span>`).join('')}</div>
        <span class="fr-m" ${e(400 + m * 40)}>${MOISL[m][0].toUpperCase()}</span>
        <div class="fr-dn">${Array.from({length: books[m]}, (_, k) => `<i ${e(600 + m * 60 + k * 70)}></i>`).join('')}</div></div>`).join('')}
      <i class="fr-line" ${e(300)}></i>
    </div>
    <p class="fr-leg" ${e(2200)}><span><i class="md-dot"></i>un succès</span><span><i class="bk-dot"></i>un roman fini</span></p>
    <p class="line" ${e(2400)}>${cap1(MOISL[best])}, ${enLettres(per[best].length)} succès d'un coup.<br><em>Ton mois le plus brillant.</em></p></div>`; },
  // 7 · Le collier à breloques : une chaîne dorée et une breloque par succès gagné cette année ; ton objectif en dessous
  7: () => `<div class="ob ob7 content">
    <p class="cap" ${e(0)}>Ton objectif, tes réussites</p>
    <div class="brc" data-n="${WINS.length}">
      <svg class="brc-svg" aria-hidden="true"></svg>
      ${WINS.map((w, i) => `<div class="ch${w[2] ? ' rare' : ''}" data-e><div class="ch-sw" data-e><i class="ch-ring"></i><span class="ch-body">${charmSVG(w[1], w[2], i)}</span></div></div>`).join('')}
    </div>
    <div class="ob-hero br-hero" ${e(2600)}><span class="n" data-count="${OBJ.done}">${OBJ.done}</span><span class="w">romans sur ${OBJ.goal}<small>ton objectif ${D.year}</small></span></div>
    <p class="br-wins" ${e(2780)}><b>${WINS.length}</b> breloques gagnées, dont <b>${NRARE}</b> rares</p>
    <p class="line" ${e(3000)}>${cap1(enLettres(WINS.length))} breloques en un an.<br><em>Ton collier commence à tinter.</em></p></div>`,
  // 11 à 16 · six pistes pour un objectif qui se remplit
  11: () => { const lvl = 78 - 74 * OBJ.done / OBJ.goal; let w = ''; for (let x = -100; x <= 200; x += 10) w += `${x === -100 ? 'M' : 'L'}${x} ${(lvl + Math.sin(x / 10 * Math.PI) * 1.4).toFixed(2)}`;
    return `<div class="ob obx ob11 content"><p class="cap" ${e(0)}>Ton objectif romans</p>
    <div class="vis f30" ${e(100)}><svg viewBox="0 0 100 82" aria-hidden="true"><defs><clipPath id="f30c"><text x="50" y="78" class="f30-t">${OBJ.goal}</text></clipPath>
      <linearGradient id="f30g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--hrt2)"/><stop offset="1" style="stop-color:var(--acc)"/></linearGradient></defs>
      <g clip-path="url(#f30c)"><rect width="100" height="82" class="f30-bg"/><g class="f30-liq" data-e style="--d:700ms"><path class="f30-wave" d="${w}L200 90L-100 90Z"/></g></g>
      <text x="50" y="78" class="f30-o">${OBJ.goal}</text>
      <g class="f30-mk" data-e style="--d:2300ms"><path d="M84 ${lvl.toFixed(1)}h9"/><text x="95" y="${(lvl + 1.6).toFixed(1)}">${OBJ.done}</text></g></svg></div>
    ${OBJTXT2(2300)}${OBJLINE(2600)}</div>`; },
  12: () => { const slots = Array.from({length: OBJ.goal}, (_, i) => i < OBJ.done ? `<span class="sl on" ${e(500 + i * 130)}>${realCover(COVERS.filter(c => c.k === 'r')[i] || COVERS[0])}</span>` : `<span class="sl" ${e(300 + i * 12)}></span>`).join('');
    return `<div class="ob obx ob12 content"><p class="cap" ${e(0)}>Ton objectif romans</p>
    <div class="vis cvg">${slots}</div>${OBJTXT2(1800)}${OBJLINE(2100)}</div>`; },
  13: () => { const T = COVERS.filter(c => c.k === 'r').map(c => c.t);
    const row = i => `<li class="${i < OBJ.done ? 'on' : ''}" ${e(i < OBJ.done ? 500 + i * 210 : 300 + i * 10)}><span class="no">${i + 1}</span>${i < OBJ.done ? `<span class="ti">${T[i]}</span><i class="ck">${STAR}</i>` : ''}</li>`;
    return `<div class="ob obx ob13 content"><p class="cap" ${e(0)}>Ta liste de ${OBJ.goal} romans</p>
    <div class="vis lst"><ol>${Array.from({length: 15}, (_, i) => row(i)).join('')}</ol><ol>${Array.from({length: 15}, (_, i) => row(i + 15)).join('')}</ol></div>${OBJTXT2(2600)}${OBJLINE(2900)}</div>`; },
  14: () => { const petals = Array.from({length: OBJ.goal}, (_, i) => `<g transform="rotate(${(i * 360 / OBJ.goal).toFixed(1)} 100 100)"><path class="pt${i < OBJ.done ? ' on' : ''}" d="M100 100C91 80 92 42 100 20C108 42 109 80 100 100Z" ${e(i < OBJ.done ? 600 + i * 150 : 300 + i * 25)}/></g>`).join('');
    return `<div class="ob obx ob14 content"><p class="cap" ${e(0)}>Ton objectif romans</p>
    <div class="vis flw"><svg viewBox="0 0 200 200" aria-hidden="true"><defs><radialGradient id="ptg" gradientUnits="userSpaceOnUse" cx="100" cy="100" r="82"><stop offset=".15" style="stop-color:var(--hrt2)"/><stop offset="1" style="stop-color:var(--acc)"/></radialGradient></defs>${petals}
      <circle cx="100" cy="100" r="17" class="ctr" ${e(400)}/><text x="100" y="108" class="ctr-n" ${e(2000)}>${OBJ.done}</text></svg></div>${OBJTXT2(2200, true)}${OBJLINE(2500)}</div>`; },
  15: () => { const bands = Array.from({length: OBJ.goal}, (_, i) => { const r = 92 - i * 2.75; return `<path class="bd${i < OBJ.done ? ' on' : ''}" d="M${(100 - r).toFixed(2)} 100A${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${(100 + r).toFixed(2)} 100" pathLength="1" style="--k:${i / (OBJ.done - 1 || 1)}" ${e(i < OBJ.done ? 500 + i * 150 : 300 + i * 18)}/>`; }).join('');
    return `<div class="ob obx ob15 content"><p class="cap" ${e(0)}>Ton objectif romans</p>
    <div class="vis arc"><svg viewBox="0 0 200 104" aria-hidden="true">${bands}<text x="100" y="98" class="arc-n" ${e(1800)}>${OBJ.done}</text></svg></div>${OBJTXT2(2000, true)}${OBJLINE(2300)}</div>`; },
  16: () => { const R = COVERS.filter(c => c.k === 'r'), gcol = id => ({r1: 2, r2: 2, r7: 3}[id] || 1), H = [86, 92, 80, 95, 84, 90, 78, 88, 82];
    const shelf = s => Array.from({length: 10}, (_, j) => { const i = s * 10 + j; return i < OBJ.done
      ? `<span class="sp g${gcol(R[i].id)}" ${e(500 + i * 140, `height:${H[i]}%`)}><b>${R[i].t}</b></span>` : `<span class="sp off" ${e(300 + i * 14)}></span>`; }).join('');
    return `<div class="ob obx ob16 content"><p class="cap" ${e(0)}>Ton objectif romans</p>
    <div class="vis shv">${[0, 1, 2].map(s => `<div class="shf">${shelf(s)}</div>`).join('')}</div>${OBJTXT2(2000)}${OBJLINE(2300)}</div>`; },
  // 17 · La fleur, travaillée : un pétale par roman de l'objectif, les pétales lus s'ouvrent en dégradé lilas vers rose
  17: () => { const n = OBJ.goal, petal = 'M100 98C89 83 86.5 52 91.5 32Q100 14 108.5 32C113.5 52 111 83 100 98Z', vein = 'M100 92C99.3 72 99.3 48 100 28';
    const petals = Array.from({length: n}, (_, i) => { const on = i < OBJ.done, a = (i * 360 / n).toFixed(2);
      return `<g transform="rotate(${a} 100 100)">${on
        ? `<g class="pt on" ${e(700 + Math.round(i * Math.min(260, 3000 / Math.max(1, OBJ.done))))}><path d="${petal}" fill="url(#ptg2)"/><path d="${vein}" class="vn"/></g>`
        : `<path class="pt off" d="${petal}" ${e(300 + Math.round(i * Math.min(22, 600 / n)))}/>`}</g>`; }).join('');
    const pollen = Array.from({length: 14}, (_, i) => { const a = i / 14 * Math.PI * 2; return `<circle cx="${(100 + Math.cos(a) * 21.5).toFixed(2)}" cy="${(100 + Math.sin(a) * 21.5).toFixed(2)}" r="${i % 2 ? .9 : 1.3}"/>`; }).join('');
    return `<div class="ob obx ob17${q.get('spl') ? ' spl' : ''} content"><p class="cap" ${e(0)}>Ta fleur de l'année</p>
    <div class="vis flw2"><svg viewBox="0 0 200 200" aria-hidden="true"><defs>
      <linearGradient id="ptg2" gradientUnits="userSpaceOnUse" x1="100" y1="98" x2="100" y2="18"><stop offset="0" style="stop-color:var(--pb)"/><stop offset=".55" style="stop-color:var(--pm)"/><stop offset="1" style="stop-color:var(--pt)"/></linearGradient>
      <radialGradient id="ctg" cx="45%" cy="40%" r="70%"><stop offset="0" style="stop-color:var(--pbg)"/><stop offset="1" style="stop-color:color-mix(in srgb, var(--pb) 35%, var(--pbg))"/></radialGradient></defs>
      <g class="petals">${petals}</g>
      <g class="pol" ${e(500)}>${pollen}</g>
      <circle cx="100" cy="100" r="18" class="ctr2" ${e(400)}/>
      <text x="100" y="109.5" class="ctr2-n" data-count="${OBJ.done}" ${e(700)}>${OBJ.done}</text></svg></div>
    <p class="fl-w" ${e(3200)}>roman${OBJ.done > 1 ? 's' : ''} lu${OBJ.done > 1 ? 's' : ''} sur les ${OBJ.goal} que tu t'étais promis</p>
    <p class="fl-p" ${e(3300)}>rempli à <b>${OBJ.pct}</b> %</p>
    <p class="line" ${e(3500)}>${cap1(enLettres(OBJ.done))} pétale${OBJ.done > 1 ? 's' : ''} ouvert${OBJ.done > 1 ? 's' : ''}<br>sous ta lampe de chevet.<br><em>C'est fou ce qu'on fait pousser la nuit.</em></p></div>`; },
  // 3 · Le bocal : une étoile en papier par roman lu, les graduations jusqu'à l'objectif
  3: () => { const cols = ['var(--j1)', 'var(--j2)', 'var(--j3)', 'var(--j4)', 'var(--j5)'];
    const pile = [[24, 112, -12], [40, 114, 8], [57, 113, -5], [73, 111, 14], [31, 99, 18], [48, 100, -8], [65, 98, 6], [39, 86, -16], [57, 86, 10]].slice(0, Math.min(OBJ.done, 9));
    const lvl = 120 - 92 * OBJ.done / OBJ.goal;
    return `<div class="ob ob3 content">
    <p class="cap" ${e(0)}>Ton objectif romans</p>
    <div class="jar" ${e(100)}>
      <svg viewBox="0 0 100 130" aria-hidden="true">
        <path class="j-body" d="M32 20h36v4c0 3 3 5 9 8 8 4 11 9 11 17v62c0 9-5 14-14 14H26c-9 0-14-5-14-14V49c0-8 3-13 11-17 6-3 9-5 9-8z"/>
        <path class="j-shine" d="M20 52c-1 16-1 36 0 54"/>
        ${[10, 20, 30].map(v => { const y = 120 - 92 * v / OBJ.goal; return `<path class="j-tick" d="M80 ${y.toFixed(1)}h6"/><text class="j-num" x="78" y="${(y + 1.6).toFixed(1)}">${v}</text>`; }).join('')}
        ${pile.map(([x, y, r], i) => `<g class="j-star" ${e(700 + i * 150, `--x:${x}px;--y:${y}px;--r:${r}deg;--c:${cols[i % 5]}`)}><path d="${PUFFY}" transform="translate(-12 -12)"/></g>`).join('')}
        <path class="j-lvl" d="M18 ${lvl.toFixed(1)}h64" ${e(2200)}/>
        <rect class="j-lid" x="28" y="7" width="44" height="12" rx="3"/>
        <path class="j-twine" d="M28 16c10 3 34 3 44 0"/>
      </svg>
    </div>
    ${OBJTXT(1700)}
    <p class="line" ${e(2300)}>${cap1(enLettres(OBJ.done))} étoiles dans le bocal.<br><em>Il reste de la place.</em></p></div>`; },
};
// Page 5 · Ton premier et ton dernier roman de l'année. Dates de fin de lecture (maquette : tes vraies fiches) ; jour 0 = jour inconnu, on garde le mois.
const FIN = Object.fromEntries(RECAP.romans.filter(en => en.precision !== 'year').map(en => [KEY_OF.get(en), [en.end.getMonth() + 1, en.precision === 'day' ? en.end.getDate() : 0]]));
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const RT = ROMS.filter(r => FIN[r.id]);  // déjà dans l'ordre de lecture du calcul
const R1 = RT[0], R9 = RT[RT.length - 1], RMID = RT.slice(1, -1), NMID = RMID.length;
const jour = r => { const [m, d] = FIN[r.id]; return d ? `${d === 1 ? '1er' : d} ${MOIS[m - 1]}` : MOIS[m - 1]; };
const moisDe = r => MOIS[FIN[r.id][0] - 1];
const NMOIS = FIN[R9.id][0] - FIN[R1.id][0];
const cvr = r => COVERS.find(c => c.id === r.id);
const starsAt = v => `<span class="stars"><span class="st-o">${('<svg viewBox="0 0 24 24"><path d="' + STAR5 + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>').repeat(5)}</span><span class="st-f" style="clip-path:inset(0 ${(100 - v / 5 * 100).toFixed(1)}% 0 0)">${('<svg viewBox="0 0 24 24"><path d="' + STAR5 + '" fill="currentColor"/></svg>').repeat(5)}</span></span>`;
const bkIn = r => `<p class="bk-t">${r.t}</p><p class="bk-a">${AUT[r.id]}</p><div class="bk-n">${starsAt(NOTES[r.id])}${r.h ? `<span class="hrt">${HEART}coup de cœur</span>` : ''}</div>`;
const nRom = n => `roman${n > 1 ? 's' : ''}`;
const P5LINE = d => { const t = `${cap1(enLettres(NMOIS))} mois et ${enLettres(NMID)} ${nRom(NMID)}`;
  return `<p class="line" ${e(d)}>${t}${t.length > 26 ? '<br>' : ' '}entre les deux.<br><em>Et toujours pas l'envie d'arrêter.</em></p>`; };
const P5PAGES = {
  // 1 · La bibliothèque : deux étagères, ton premier roman en haut à gauche, ton dernier en bas à droite, les autres en dos serrés entre les deux, dans l'ordre de lecture
  1: () => { const SPC = THEME === 'dark'
      ? [['#c993b6', '#2a1622'], ['#6e3f63', '#f6dbe9'], ['#e7b9cd', '#3a2030'], ['#9c5f8b', '#fbe4ee'], ['#5a3454', '#efd0e2'], ['#d6a1bf', '#331b2b'], ['#84507a', '#fde8f1']]
      : [['#8f4a72', '#fbe6ef'], ['#d9a7bf', '#4a2236'], ['#5e3557', '#f3d7e6'], ['#c4849f', '#fff1f6'], ['#a76289', '#fde9f2'], ['#e8c3d4', '#5a2a43'], ['#734165', '#f6dceb']];
    const hs = [84, 93, 78, 96, 86, 91, 80], ws = [3.6, 3.1, 3.9, 3.3, 3.7, 3, 3.5];
    const cut = Math.ceil(NMID / 2) - (NMID % 2), top = RMID.slice(0, cut), bot = RMID.slice(cut);
    const sp = (r, i, d) => `<i class="sp" ${e(d, `--h:${hs[i % 7]}%;--w:${ws[i % 7]}cqw;--sc:${SPC[i % 7][0]};--st:${SPC[i % 7][1]}`)}><span>${r.t}</span></i>`;
    return `<div class="p5 v1 content">
    <p class="cap" ${e(0)}>Ton premier et ton dernier</p>
    <div class="sh5">
      <div class="shelf top">
        <div class="end" ${e(380)}>${realCover(cvr(R1))}</div>
        <div class="mid">${top.map((r, i) => sp(r, i, 900 + i * 85)).join('')}</div>
        <div class="bk-i" ${e(1150)}><p class="lab"><b>Le premier</b><i>${jour(R1)}</i></p>${bkIn(R1)}</div>
        <i class="plank" ${e(120)}></i>
      </div>
      <div class="shelf bot">
        <div class="bk-i" ${e(2050)}><p class="lab"><b>Le dernier</b><i>${jour(R9)}</i></p>${bkIn(R9)}</div>
        <div class="mid">${bot.map((r, i) => sp(r, i + cut, 1300 + i * 75)).join('')}</div>
        <div class="end" ${e(1700)}>${realCover(cvr(R9))}</div>
        <i class="plank" ${e(240)}></i>
      </div>
      <p class="nb5" ${e(2300)}><b data-count="${NMID}">${NMID}</b><span>${nRom(NMID)} entre les deux</span></p>
    </div>
    ${P5LINE(2650)}</div>`; },
  // 2 · Le livre ouvert : la première page de ton année à gauche, la dernière à droite, un marque-page entre les deux
  2: () => `<div class="p5 v2 content">
    <p class="cap" ${e(0)}>Ton premier et ton dernier</p>
    <div class="bk5">
      <div class="pg l" ${e(120)}><div class="pg-in">
        <p class="lab" ${e(880)}><b>Première page</b><i>${jour(R1)}</i></p>
        <div class="pl" ${e(980)}>${realCover(cvr(R1))}</div>
        <div class="bk-i" ${e(1080)}>${bkIn(R1)}</div>
        <span class="folio" ${e(1160)}>1</span></div></div>
      <div class="pg r" ${e(360)}><div class="pg-in">
        <p class="lab" ${e(1320)}><b>Dernière page</b><i>${jour(R9)}</i></p>
        <div class="pl" ${e(1420)}>${realCover(cvr(R9))}</div>
        <div class="bk-i" ${e(1520)}>${bkIn(R9)}</div>
        <span class="folio" ${e(1600)}>${NROM}</span></div></div>
      <i class="gut" ${e(120)}></i>
      <i class="rib" ${e(1760)}></i>
    </div>
    <p class="nb5" ${e(2200)}><b data-count="${NMID}">${NMID}</b><span>${nRom(NMID)} entre ces deux pages</span></p>
    ${P5LINE(2550)}</div>`,
  // 3 · L'affiche : les deux couvertures en diagonale, les deux mois en très grand derrière, un pointillé de l'une à l'autre
  3: () => `<div class="p5 v3 content">
    <p class="cap" ${e(0)}>D'un bout à l'autre de l'année</p>
    <div class="ps5">
      <span class="gw a" ${e(80)}>${moisDe(R1)}</span>
      <div class="pc a" ${e(300, '--r:-5deg')}>${realCover(cvr(R1))}</div>
      <div class="pi a" ${e(720)}><p class="lab"><b>Le premier</b><i>${jour(R1)}</i></p>${bkIn(R1)}</div>
      <div class="mid3"><svg class="lnk" viewBox="0 0 86 20" aria-hidden="true" ${e(1000)}><path d="M21.5 0C21.5 12 64.5 8 64.5 20"/></svg>
        <p class="mid3-t" ${e(1250)}><b data-count="${NMID}">${NMID}</b><span>${nRom(NMID)} plus tard</span></p></div>
      <div class="pi b" ${e(1800)}><p class="lab"><b>Le dernier</b><i>${jour(R9)}</i></p>${bkIn(R9)}</div>
      <div class="pc b" ${e(1450, '--r:4deg')}>${realCover(cvr(R9))}</div>
      <span class="gw b" ${e(1150)}>${moisDe(R9)}</span>
    </div>
    ${P5LINE(2350)}</div>`,
};
// Page 6 · Ton mois record (romans). Les romans finis chaque mois, d'après les dates de fin de lecture.
const PARMOIS = Array.from({length: 12}, (_, m) => RT.filter(r => FIN[r.id][0] === m + 1));
const MREC = PARMOIS.reduce((b, l, m) => l.length > PARMOIS[b].length ? m : b, 0), NREC = PARMOIS[MREC].length;
const MABR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MINI = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const REC6 = d => `<div class="rec6" ${e(d)}><p class="rec-m">${MOIS[MREC]}</p><p class="rec-n"><b data-count="${NREC}">${NREC}</b><span>${nRom(NREC)} fini${NREC > 1 ? 's' : ''} ce mois-là</span></p></div>`;
const P6LINE = d => `<p class="line" ${e(d)}>${cap1(enLettres(NREC))} ${nRom(NREC)} en ${MOIS[MREC]}.<br><em>Ce mois-là, le reste pouvait attendre.</em></p>`;
// Courbe douce qui ne passe jamais sous la ligne de base (interpolation monotone)
function smoothPath(P) {
  const n = P.length, dx = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = P[i + 1][0] - P[i][0]; m[i] = (P[i + 1][1] - P[i][1]) / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) { if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], h = a * a + b * b; if (h > 9) { const k = 3 / Math.sqrt(h); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; } }
  let d = `M${P[0][0].toFixed(2)} ${P[0][1].toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) { const h = dx[i] / 3;
    d += `C${(P[i][0] + h).toFixed(2)} ${(P[i][1] + t[i] * h).toFixed(2)} ${(P[i + 1][0] - h).toFixed(2)} ${(P[i + 1][1] - t[i + 1] * h).toFixed(2)} ${P[i + 1][0].toFixed(2)} ${P[i + 1][1].toFixed(2)}`; }
  return d;
}
const P6PAGES = {
  // 1 · Le calendrier : douze mois, chacun avec les couvertures des romans finis ce mois-là ; le mois record s'allume à la fin
  1: () => { const order = []; PARMOIS.forEach((l, m) => l.forEach((r, k) => order.push([m, k])));
    const when = (m, k) => 640 + order.findIndex(([a, b]) => a === m && b === k) * 150;
    const tiles = PARMOIS.map((l, m) => { const rec = m === MREC, n = l.length;
      const cvs = l.map((r, k) => realCover(cvr(r), e(when(m, k), `--r:${((k - (n - 1) / 2) * 9).toFixed(1)}deg`))).join('');
      return `<div class="mo${n ? '' : ' empty'}${n > 2 ? ' many' : ''}${rec ? ' rec' : ''}" ${e(120 + m * 35)}>${rec ? `<i class="hl" ${e(2000)}></i><span class="pill" ${e(2150)}>record</span>` : ''}
        <span class="mn" ${rec ? e(2000) : ''}>${MABR[m]}</span><div class="cvs">${cvs}</div>${n ? `<span class="mc" ${rec ? e(2000) : ''}>${n}</span>` : ''}</div>`; }).join('');
    return `<div class="p6 w1 content">
    <p class="cap" ${e(0)}>Ton mois record</p>
    ${REC6(2250)}
    <div class="cal6">${tiles}</div>
    ${P6LINE(2700)}</div>`; },
  // 2 · Les colonnes : une colonne par mois, haute comme le nombre de romans finis ; au-dessus du mois record, ses couvertures en bouquet
  2: () => { const cols = PARMOIS.map((l, m) => { const n = l.length, rec = m === MREC;
      const bar = n ? `<i class="bar${rec ? ' rec' : ''}" ${e(rec ? 1050 : 300 + m * 55, `--v:${n / NREC}`)}></i>` : `<i class="dot" ${e(300 + m * 55)}></i>`;
      const fan = rec ? `<div class="fan">${l.map((r, k) => realCover(cvr(r), e(1650 + k * 90, `--r:${((k - (n - 1) / 2) * 11).toFixed(1)}deg`))).join('')}</div>` : '';
      return `<div class="col6${rec ? ' rec' : ''}">${fan}${n && !rec ? `<span class="nb" ${e(900 + m * 40)}>${n}</span>` : ''}${bar}<span class="ini" ${e(260 + m * 30)}>${MINI[m]}</span></div>`; }).join('');
    return `<div class="p6 w2 content">
    <p class="cap" ${e(0)}>Ton mois record</p>
    ${REC6(2100)}
    <div class="cols6">${cols}</div>
    ${P6LINE(2600)}</div>`; },
  // 3 · Le sommet : la courbe de ton année comme une ligne de montagnes ; chaque mois a sa bosse, haute exactement comme son nombre de romans ; un drapeau sur le mois record
  3: () => { const W = 120, H = 116, B = 106, TOP = 16, xs = i => 6 + i * 108 / 11, v = PARMOIS.map(l => l.length);
    const ridge = (sg, f, lift) => { let d = ''; for (let k = 0; k <= 240; k++) { const x = k / 240 * 11, y = Math.max(0, ...v.map((h, i) => (h * f + (h ? lift : 0)) * Math.exp(-((x - i) ** 2) / (2 * sg * sg))));
      d += `${k ? 'L' : 'M'}${(6 + x * 108 / 11).toFixed(2)} ${(B - y / NREC * (B - TOP)).toFixed(2)}`; } return d; };
    const line = ridge(.8, 1, 0), area = `${line}L${xs(11).toFixed(2)} ${B}L${xs(0).toFixed(2)} ${B}Z`;
    const back = (sg, f, lift) => `${ridge(sg, f, lift)}L${xs(11).toFixed(2)} ${B}L${xs(0).toFixed(2)} ${B}Z`;
    const xp = xs(MREC), yp = TOP;
    return `<div class="p6 w3 content">
    <p class="cap" ${e(0)}>Ton mois record</p>
    ${REC6(2300)}
    <div class="sum6"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <defs><linearGradient id="sa6" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sa-t"/><stop offset="1" class="sa-b"/></linearGradient>
        <linearGradient id="sl6" x1="0" y1="0" x2="1" y2="0"><stop offset="0" class="sl-a"/><stop offset="1" class="sl-b"/></linearGradient></defs>
      <path class="rg r2" d="${back(1.5, .6, .5)}" ${e(200)}/><path class="rg r1" d="${back(1.1, .78, .35)}" ${e(320)}/>
      <g class="crv" ${e(500)}><path class="ar" d="${area}"/><path class="ln" d="${line}"/>
        <circle class="pt rec" cx="${xp.toFixed(2)}" cy="${yp.toFixed(2)}" r="1.5"/></g>
      <path class="drop" d="M${xp.toFixed(2)} ${(yp + 2.4).toFixed(2)}V${B}" ${e(2000)}/>
      <g class="flag" ${e(1950)}><path class="pole" d="M${xp.toFixed(2)} ${(yp - 1.4).toFixed(2)}V${(yp - 15).toFixed(2)}"/><path class="pen" d="M${xp.toFixed(2)} ${(yp - 15).toFixed(2)}L${(xp + 9).toFixed(2)} ${(yp - 12.2).toFixed(2)}L${xp.toFixed(2)} ${(yp - 9.4).toFixed(2)}Z"/></g>
      ${v.map((k, i) => `<text class="ini${i === MREC ? ' rec' : ''}" x="${xs(i).toFixed(2)}" y="${B + 7}" ${e(300 + i * 30)}>${MINI[i]}</text>`).join('')}
    </svg></div>
    ${P6LINE(2750)}</div>`; },
  // 4 · Le fil de l'année puis les colonnes : tes romans défilent mois par mois le long d'un fil, puis tout se range en colonnes et le mois record s'allume (sans couvertures)
  4: () => { const jourCourt = r => { const [m, d] = FIN[r.id]; return d ? `le ${d === 1 ? '1er' : d} ${MABR[m - 1]}` : `en ${MOIS[m - 1]}`; };
    const blocks = PARMOIS.map((l, m) => `<div class="mb6${l.length ? '' : ' empty'}${m === MREC ? ' rec' : ''}">
        <i class="mdot lit"></i><p class="mlab lit">${MOIS[m]}</p>${l.length ? `<span class="mcnt lit">${l.length} ${nRom(l.length)}</span>` : ''}
        ${l.map(r => `<div class="ent lit">${realCover(cvr(r))}<div class="et"><p class="et-t">${r.t}</p><p class="et-d">${jourCourt(r)}</p></div></div>`).join('')}</div>`).join('');
    const cols = PARMOIS.map((l, m) => { const n = l.length, rec = m === MREC;
      return `<div class="col6${rec ? ' rec' : ''}">${n ? `<span class="nb pb" data-r="${rec ? 650 : 380 + m * 40}">${n}</span>` : ''}${n ? `<i class="bar${rec ? ' rec' : ''} pb" data-r="${rec ? 420 : 120 + m * 45}" style="--v:${n / NREC}"></i>` : `<i class="dot pb" data-r="${120 + m * 45}"></i>`}<span class="ini pb" data-r="${80 + m * 25}">${MINI[m]}</span></div>`; }).join('');
    return `<div class="p6 w4 content">
    <p class="cap" ${e(0)}>Ton année, mois par mois</p>
    <div class="st6">
      <div class="tl6w" data-e><div class="tl6" ${e(60)}><div class="tl6-in"><svg class="tl6-svg" aria-hidden="true"></svg>${blocks}</div></div><i class="tl6-bead" ${e(200)}></i></div>
      <div class="ph6"><div class="rec6 pb" data-r="1100"><p class="rec-m"><span class="l1">${MOIS[MREC][0].toUpperCase()}</span>${MOIS[MREC].slice(1)}</p><p class="rec-n"><b data-count="${NREC}">${NREC}</b><span>${nRom(NREC)} dévoré${NREC > 1 ? 's' : ''}, c'est ton record</span></p></div>
        <div class="cols6">${cols}</div></div>
    </div>
    <p class="line pb" data-r="1700">${cap1(enLettres(NREC))} ${nRom(NREC)} en un mois.<br><em>À ce rythme, ta pile a eu peur.</em></p></div>`; },
};
// Page 7 · Tes genres en tête : jusqu'à 5 genres, selon tes lectures (vraies données : romans finis en 2026, un roman compte dans chacun de ses genres)
// Calcul automatique : le même code que l'app (annee-lecture.js), lancé sur ta bibliothèque
const GEN7 = RECAP.genres.map(({name, count}) => [name, count]);
// Pluriel des genres pour la phrase (sinon « n romans en … »)
const PLURIEL = {'romance psychologique': 'romances psychologiques', 'romantic suspense': 'romantic suspenses', 'romantasy': 'romantasys', 'romance contemporaine': 'romances contemporaines', 'thriller psychologique': 'thrillers psychologiques', 'dark romance': 'dark romances'};
const G7MAX = GEN7[0][1];
const P7LINE = d => { const [g, n] = GEN7[0] || ['', 0], pl = PLURIEL[g.toLowerCase()];
  return `<p class="line" ${e(d)}>${cap1(enLettres(n))} ${n > 1 && pl ? pl : `roman${n > 1 ? 's' : ''} en ${g.toLowerCase()}`}.<br><em>Les héros abîmés, c'est ton rayon.</em></p>`; };
// Bulles serrées : chaque genre est un cercle dont la surface suit son nombre de romans ; on les pose un à un au plus près du centre
function packBubbles(vals) {
  const R = vals.map(v => Math.sqrt(v)), P = [], gap = .09 * R[0];
  const ok = (x, y, r) => P.every(([a, b, s]) => Math.hypot(x - a, y - b) >= r + s + gap - 1e-6);
  R.forEach((r, i) => {
    if (!i) { P.push([0, 0, r]); return; }
    let best = null;
    const tryAt = (x, y) => { if (!ok(x, y, r)) return; const d = Math.hypot(x * 1.45, y); if (!best || d < best[2]) best = [x, y, d]; };
    for (const [a, b, s] of P) for (let k = 0; k < 72; k++) { const t = k / 72 * 2 * Math.PI; tryAt(a + (s + r + gap) * Math.cos(t), b + (s + r + gap) * Math.sin(t)); }
    for (let p = 0; p < P.length; p++) for (let q = p + 1; q < P.length; q++) { const [x1, y1, r1] = P[p], [x2, y2, r2] = P[q], d = Math.hypot(x2 - x1, y2 - y1), A = r1 + r + gap, B = r2 + r + gap;
      if (d > A + B || d < Math.abs(A - B)) continue; const l = (A * A - B * B + d * d) / (2 * d), h = Math.sqrt(Math.max(0, A * A - l * l)), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
      tryAt(x1 + ux * l - uy * h, y1 + uy * l + ux * h); tryAt(x1 + ux * l + uy * h, y1 + uy * l - ux * h); }
    P.push([best[0], best[1], r]); });
  return P;
}
const P7PAGES = {
  // 1 · Les rayons : un rayon de librairie par genre, avec autant de livres que de romans lus
  1: () => { const SPC = THEME === 'dark' ? ['#f29ac0', '#c97aa3', '#e8b6cd', '#9e5a83', '#f6c9dc', '#b86d95', '#7d4467'] : ['#a3456f', '#d58fae', '#6e2f52', '#e3b3c8', '#8a3d63', '#c7799c', '#5a2744'];
    const hs = [86, 94, 80, 98, 88, 92, 84, 96, 82, 90, 87, 95, 81, 93, 85, 97, 83, 91, 89];
    const rows = GEN7.map(([g, n], i) => `<div class="ry${i ? '' : ' first'}">
        <p class="ry-l" ${e(180 + i * 260)}><span class="ry-r">N° ${i + 1}</span><span class="ry-g">${g}</span><b class="ry-n" data-count="${n}">${n}</b></p>
        <div class="ry-s">${Array.from({length: n}, (_, k) => `<i class="sp7" ${e(300 + i * 260 + k * 28, `--h:${hs[(k + i * 3) % hs.length]}%;--c:${SPC[(k * 3 + i) % SPC.length]}`)}></i>`).join('')}</div>
        <i class="ry-p" ${e(140 + i * 260)}></i></div>`).join('');
    return `<div class="p7 x1 content">
    <p class="cap" ${e(0)}>Tes genres en tête</p>
    <div class="rys" style="--max:${G7MAX}">${rows}</div>
    ${P7LINE(1900)}</div>`; },
  // 2 · Le classement : de grands numéros, le nom du genre et un ruban qui s'étire selon le nombre de romans
  2: () => { const rows = GEN7.map(([g, n], i) => `<div class="cl${i ? '' : ' first'}" ${e(200 + i * 220)}>
        <span class="cl-r">${i + 1}</span>
        <div class="cl-b"><p class="cl-g">${g}</p><div class="cl-t"><i class="cl-rb" ${e(380 + i * 220, `--w:${(n / G7MAX * 100).toFixed(1)}%`)}></i><b class="cl-n" data-count="${n}">${n}</b></div></div></div>`).join('');
    return `<div class="p7 x2 content">
    <p class="cap" ${e(0)}>Tes genres en tête</p>
    <div class="cls">${rows}</div>
    ${P7LINE(1800)}</div>`; },
  // 3 · Les bulles : un cercle par genre, sa surface suit le nombre de romans ; le plus gros au centre
  3: () => { const P = packBubbles(GEN7.map(([, n]) => n));
    const x0 = Math.min(...P.map(([x, , r]) => x - r)), x1 = Math.max(...P.map(([x, , r]) => x + r)), y0 = Math.min(...P.map(([, y, r]) => y - r)), y1 = Math.max(...P.map(([, y, r]) => y + r));
    const W = x1 - x0, H = y1 - y0;
    const bub = P.map(([x, y, r], i) => { const [g, n] = GEN7[i];
      return `<div class="bb${i ? '' : ' first'}" ${e(250 + i * 170, `left:${((x - r - x0) / W * 100).toFixed(2)}%;top:${((y - r - y0) / H * 100).toFixed(2)}%;width:${(2 * r / W * 100).toFixed(2)}%;--bw:${(2 * r / W).toFixed(4)}`)}>
        <b class="bb-n" data-count="${n}">${n}</b><span class="bb-g">${g}</span></div>`; }).join('');
    return `<div class="p7 x3 content">
    <p class="cap" ${e(0)}>Tes genres en tête</p>
    <div class="bbs" style="aspect-ratio:${(W / H).toFixed(4)};--bbw:min(94cqw, ${(58 * W / H).toFixed(2)}cqh);inline-size:var(--bbw)">${bub}</div>
    ${P7LINE(1500)}</div>`; },
};
// Page 7 · Tes coups de cœur : les romans marqués coup de cœur dans l'année, dans l'ordre où tu les as finis
// (maquette : couvertures prises sur le web en attendant celles de l'app, qui sont privées)
const CZ = RECAP.coeurs, CZB = CZ.books, CZN = CZ.count;
const czCover = (b, extra = '', cls = '') => `<div class="cv book${cls}" ${extra}><img src="${cvSrc(b)}" alt="" draggable="false"></div>`;
// « presque un roman sur deux », « un roman sur trois », « plus d'un roman sur quatre »…
const parmi = (n, R) => { if (!n || !R) return ''; if (n === R) return 'tous tes romans'; const k = Math.round(R / n);
  if (k <= 1) return 'presque tous tes romans'; return `${n * k < R ? 'presque ' : n * k > R ? "plus d'" : ''}un roman sur ${enLettres(k)}`; };
const CZSTAT = d => `<div class="cz-st" ${e(d)}><b class="cz-n" data-count="${CZN}">${CZN}</b><div class="cz-t"><p class="cz-u">coup${CZN > 1 ? 's' : ''} de cœur</p><p class="cz-s">sur ${CZ.of} romans,<br>${parmi(CZN, CZ.of)}</p></div></div>`;
// Deux repères en plus, seulement s'ils disent quelque chose : le mois aux plus de coups de cœur, et les plumes qui en ont eu le plus
const G9 = +(q.get('g') ?? 1), INF = +(q.get('inf') ?? 0);
const CZMB = CZ.month ? CZ.entries.filter(x => x.precision !== 'year' && x.end.getMonth() === CZ.month.index).map(x => x.book) : [];
const CZAB = CZ.author.length ? CZB.filter(b => CZ.author.some(a => String(b.author || '').toLowerCase().includes(a.name.toLowerCase()))) : [];
const CZFACTS = d => { const f = [];
  if (CZ.month) f.push({k: 'Mois le plus amoureux', v: cap1(CZ.month.label), u: `${CZ.month.count} coups de cœur`, books: CZMB});
  if (CZ.author.length && CZ.author.length <= 2) f.push({k: CZ.author.length > 1 ? 'Plumes de cœur' : 'Plume de cœur', v: CZ.author.map(a => a.name).join(' et '), u: `${CZ.author[0].count} livres${CZ.author.length > 1 ? ', à égalité' : ''}`, books: CZAB});
  if (!f.length) return '';
  // 1 · Les étiquettes : deux étiquettes en papier, percées et nouées, comme pendues à la guirlande
  if (INF === 1) return `<div class="cz-tg" ${e(d)}>${f.map(({k, v, u}, i) => `<div class="tg" style="--r:${i ? 2.4 : -2.6}deg"><i class="tg-h"></i><p class="cz-fk">${k}</p><p class="cz-fv">${v}</p><p class="cz-fu">${u}</p></div>`).join('')}</div>`;
  // 2 · En toutes lettres : deux phrases courtes, sans cadre, séparées par une petite étoile
  if (INF === 2) { const lines = [];
    if (CZ.month) lines.push(`Ton mois le plus amoureux : <em>${CZ.month.label}</em>, avec ${CZ.month.count} coups de cœur.`);
    if (CZ.author.length && CZ.author.length <= 2) lines.push(`${CZ.author.length > 1 ? 'Tes plumes de cœur' : 'Ta plume de cœur'} : ${CZ.author.map(a => `<em>${a.name}</em>`).join(' et ')}, ${CZ.author.length > 1 ? `à égalité avec ${CZ.author[0].count} livres` : `${CZ.author[0].count} livres`}.`);
    return `<div class="cz-tl" ${e(d)}>${lines.map(l => `<p>${l}</p>`).join(`<i class="cz-st8">${STAR}</i>`)}</div>`; }
  // 3 · Avec leurs couvertures : chaque repère montre ses livres en petit éventail
  if (INF === 3) return `<div class="cz-fc${f.length > 1 ? '' : ' one'}" ${e(d)}>${f.map(({k, v, u, books}) => `<div><div class="fan9">${books.slice(0, 6).map((b, j, a) => czCover(b, `style="--r:${((j - (a.length - 1) / 2) * 7).toFixed(1)}deg;z-index:${j}"`)).join('')}</div><p class="cz-fk">${k}</p><p class="cz-fv">${v}</p><p class="cz-fu">${u}</p></div>`).join('')}</div>`;
  return `<div class="cz-f${f.length > 1 ? '' : ' one'}" ${e(d)}>${f.map(({k, v, u}) => `<div><p class="cz-fk">${k}</p><p class="cz-fv">${v}</p><p class="cz-fu">${u}</p></div>`).join('')}</div>`; };
// « vingt-neuf », « vingt et une » : le nombre au féminin devant « fois »
const czFois = n => n === 1 ? 'une' : enLettres(n).replace(/(^|-)un$/, '$1une');
const P9LINE = d => { const w = cap1(czFois(CZN)); return `<p class="line" ${e(d)}>${w} fois, tu as dit<br><span class="nw">« juste un chapitre »</span>.<br><em>${w} fois, c'était faux.</em></p>`; };
// Le cœur : une grille de couvertures découpée en cœur. On cherche la grille la plus serrée qui offre autant de places
// que de coups de cœur, en gardant les places les plus pleines (symétriques, deux par deux). Le fond du cœur comble les bords.
const HEART_D = 'M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.8 4.5 6.6 4.1c2.2-.2 3.9.9 5.4 2.8 1.5-1.9 3.2-3 5.4-2.8 3.8.4 5.7 4.3 4.2 7.7C19.5 16.4 12 21 12 21z';
const HB = [1.15, 4.05, 21.7, 17];
const HEART_MASK = `url('data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${HB.join(' ')}" preserveAspectRatio="none"><path d="${HEART_D}"/></svg>`)}')`;
function heartGrid(n) {
  const ctx = document.createElement('canvas').getContext('2d'), P = new Path2D(HEART_D), [X0, Y0, W, H] = HB;
  for (let cols = 2; cols < 40; cols++) {
    const cw = W / cols, ch = cw * 1.5, rows = Math.ceil(H / ch), oy = Y0 + (H - rows * ch) / 2 + ch * .12, cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { let inn = 0;
      for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) if (ctx.isPointInPath(P, X0 + (c + (i + .5) / 5) * cw, oy + (r + (j + .5) / 7) * ch)) inn++;
      if (inn / 35 >= .3) cells.push({c, r, cov: inn / 35}); }
    if (cells.length < n) continue;
    const keep = [...cells].sort((a, b) => b.cov - a.cov || b.r - a.r), mid = c => 2 * c === cols - 1;
    while (keep.length > n) { const last = keep[keep.length - 1];
      if (mid(last.c)) { keep.pop(); continue; }
      if (keep.length - n >= 2) { const t = keep.findIndex(p => p.r === last.r && p.c === cols - 1 - last.c); keep.pop(); if (t >= 0) keep.splice(t, 1); continue; }
      const m = keep.map((p, i) => [p, i]).filter(([p]) => mid(p.c)).pop(); if (!m) break; keep.splice(m[1], 1); }
    if (keep.length !== n) continue;
    return {w: cw / W, h: ch / H, cells: keep.map(({c, r}) => ({x: (c * cw) / W, y: (oy - Y0 + r * ch) / H, c, r}))
      .sort((a, b) => b.r - a.r || Math.abs(a.c - (cols - 1) / 2) - Math.abs(b.c - (cols - 1) / 2))};
  }
  return {w: .3, h: .3, cells: Array.from({length: n}, () => ({x: .35, y: .35}))};
}
const P9PAGES = {
  // 1 · Le cœur : tes coups de cœur se posent un à un, de la pointe vers le haut, dans l'ordre de l'année ; puis il bat
  1: () => { const G = heartGrid(CZN), last = 280 + 1500;
    const covers = G.cells.map(({x, y}, k) => czCover(CZB[k], e(Math.round(280 + 1500 * Math.pow(k / Math.max(1, CZN - 1), .85)), `left:${(x * 100).toFixed(2)}%;top:${(y * 100).toFixed(2)}%`))).join('');
    return `<div class="p9 z1 content">
    <p class="cap" ${e(0)}>Tes coups de cœur, un à un</p>
    <div class="hzw"><div class="hz" style="--ar:${(HB[2] / HB[3]).toFixed(4)};--cw:${(G.w * 100).toFixed(3)}%;--ch:${(G.h * 100).toFixed(3)}%">
      <i class="hz-glow" ${e(200)}></i><div class="hz-beat" ${e(last + 700)}><div class="hz-m" style="-webkit-mask-image:${HEART_MASK};mask-image:${HEART_MASK}"><i class="hz-bg" ${e(120)}></i>${covers}</div></div></div></div>
    ${CZSTAT(last + 250)}
    ${CZFACTS(last + 550)}
    ${P9LINE(last + 900)}</div>`; },
  // 2 · Le manège : tes coups de cœur en cercle, qui arrivent en tournant puis continuent doucement
  2: () => { const cw = 17, rr = Math.max(28, CZN * (cw + 1.2) / (2 * Math.PI));
    const items = CZB.map((b, k) => `<div class="rg-c" style="--a:${(k * 360 / CZN).toFixed(2)}deg">${czCover(b, e(150 + Math.min(1300, k * 45)))}${czCover(b, e(150 + Math.min(1300, k * 45)), ' back')}</div>`).join('');
    return `<div class="p9 z2 content">
    <p class="cap" ${e(0)}>Tes coups de cœur, un à un</p>
    <div class="rg" style="--cw:calc(var(--u) * ${cw});--rr:calc(var(--u) * ${rr.toFixed(1)});--idle:${3100 + 260}ms">
      <i class="rg-glow" ${e(100)}></i><i class="rg-floor" ${e(300)}></i>
      <div class="rg-tilt"><div class="rg-in" ${e(0)}><div class="rg-spin">${items}</div></div></div></div>
    ${CZSTAT(1900)}
    ${CZFACTS(2200)}
    ${P9LINE(2500)}</div>`; },
  // 3 · La guirlande, en trois façons à comparer (G9 = 1 la brise, 2 le défilé, 3 le fil de l'année)
  3: () => {
    const R3 = [-4, 3, -2, 5, -3, 2, 4, -5, 1], rowsOf = (n, per) => { const r = Math.max(1, Math.ceil(n / per)); return Array.from({length: r}, (_, i) => Math.floor(n / r) + (i < n % r ? 1 : 0)); };
    const hang = (b, d, sway) => `<div class="gs" style="${sway}"><div class="gd" ${e(d)}><i class="pin"></i>${czCover(b)}</div></div>`;
    let body = '', end = 0;
    if (G9 === 2) {
      // 2 · Le défilé : trois fils de grandes couvertures qui glissent lentement, chacun dans son sens ; tous les coups de cœur passent à l'écran
      const sizes = rowsOf(CZN, CZN <= 6 ? 6 : Math.ceil(CZN / 3)), cw = 19, sp = 23; let k0 = 0;
      body = `<div class="gls g2" style="--cw:calc(var(--u) * ${cw})">${sizes.map((m, i) => { const loop = m >= 5, n = loop ? 2 * m : m, W = n * sp;
        const xs = Array.from({length: n}, (_, j) => j * sp + sp / 2);
        const path = 'M0 0' + [...xs, W].map((x, j) => { const p = j ? xs[j - 1] : 0; return `Q${((p + x) / 2).toFixed(1)} 3.4 ${x.toFixed(1)} 0`; }).join('');
        const items = xs.map((x, j) => `<div class="gi" style="--x:calc(var(--u) * ${x});--y:0px;--r:${R3[(j + i * 2) % R3.length]}deg">${hang(CZB[k0 + (j % m)], 380 + i * 220 + Math.min(j, 7) * 85, `--sw:${(3.6 + ((j * 7 + i * 3) % 5) * .35).toFixed(2)}s;--idle:${1900 + j * 90}ms`)}</div>`).join('');
        k0 += m;
        return `<div class="gl"><div class="tr${loop ? ' loop' : ''}${i % 2 ? ' rev' : ''}" style="inline-size:calc(var(--u) * ${W});--dur:${(m * sp / 4.5).toFixed(1)}s;--idle:2300ms"><svg viewBox="0 0 ${W} 4" aria-hidden="true" ${e(150 + i * 220)}><path d="${path}"/></svg>${items}</div></div>`; }).join('')}</div>`;
      end = 380 + sizes.length * 220 + 7 * 85;
    } else if (G9 === 3) {
      // 3 · Le fil de l'année : un seul fil qui serpente de haut en bas ; une perle le trace, et chaque coup de cœur se pince au passage, dans l'ordre de l'année
      const S = stage.getBoundingClientRect(), W = S.width, Hs = S.height, u = Math.min(W / 100, (W / Hs >= .52 ? .31 : .385) * Hs / 100);
      const sizes = rowsOf(CZN, 8), cw = 13 * u, sag = 3 * u, P = cw * 1.5 + sag + 4 * u, xL = .1 * W, xR = .9 * W, top = 1.6 * u, r = P / 2;
      const H = top + (sizes.length - 1) * P + sag + cw * 1.5 + 3 * u;
      let d = '', len = 0; const segs = []; const pts = [];
      sizes.forEach((m, i) => { const y = top + i * P, ltr = i % 2 === 0, xa = i === 0 ? (ltr ? -.06 * W : 1.06 * W) : (ltr ? xL : xR), xb = i === sizes.length - 1 ? (ltr ? 1.06 * W : -.06 * W) : (ltr ? xR : xL);
        if (i === 0) d += `M${xa.toFixed(1)} ${y.toFixed(1)}`;
        d += `Q${((xa + xb) / 2).toFixed(1)} ${(y + 2 * sag).toFixed(1)} ${xb.toFixed(1)} ${y.toFixed(1)}`;
        // longueur de la rangée, mesurée en petits pas ; chaque couverture prend sa place régulière entre xL et xR
        const at = t => [xa + (xb - xa) * t, y + 4 * sag * t * (1 - t)]; let acc = 0, prev = at(0); const L = [[0, 0]];
        for (let s2 = 1; s2 <= 80; s2++) { const p2 = at(s2 / 80); acc += Math.hypot(p2[0] - prev[0], p2[1] - prev[1]); prev = p2; L.push([s2 / 80, acc]); }
        for (let j = 0; j < m; j++) { const x = ltr ? xL + (j + .5) * (xR - xL) / m : xR - (j + .5) * (xR - xL) / m, t = (x - xa) / (xb - xa), [, yy] = at(t);
          const near2 = L.reduce((a2, c2) => Math.abs(c2[0] - t) < Math.abs(a2[0] - t) ? c2 : a2); pts.push({x, y: yy, dist: len + near2[1], row: i, j}); }
        len += acc;
        if (i < sizes.length - 1) { d += `A${r.toFixed(1)} ${r.toFixed(1)} 0 0 ${ltr ? 1 : 0} ${xb.toFixed(1)} ${(y + P).toFixed(1)}`; len += Math.PI * r; } });
      const speed = .42, t0 = 500, dur = len / speed;
      const items = pts.map(({x, y, dist, row, j}, k) => { const at = Math.round(t0 + dist / speed - 120);
        return `<div class="gi" style="--x:${x.toFixed(1)}px;--y:${y.toFixed(1)}px;--r:${R3[(j + row * 2) % R3.length]}deg">${hang(CZB[k], at, `--sw:${(3.4 + ((j * 7 + row * 3) % 5) * .35).toFixed(2)}s;--idle:${at + 1300}ms`)}</div>`; }).join('');
      body = `<div class="gls g3" style="block-size:${H.toFixed(0)}px;--cw:${cw.toFixed(1)}px;--glen:${dur.toFixed(0)}ms">
        <svg viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}" aria-hidden="true"><path pathLength="1" d="${d}" ${e(t0)}/></svg>
        <i class="bead" ${e(t0, `offset-path:path('${d}')`)}></i>${items}</div>`;
      end = t0 + dur;
    } else {
      // 1 · La brise : quatre fils, des couvertures plus grandes qui se frôlent ; elles tombent une à une, puis une brise passe de temps en temps
      const sizes = rowsOf(CZN, 8), cw = 14, sag = 3.5; let k = 0;
      body = `<div class="gls g1" style="--cw:calc(var(--u) * ${cw});--sag:calc(var(--u) * ${sag});--gap:calc(var(--u) * 1.2)">${sizes.map((m, i) => {
        const items = Array.from({length: m}, (_, j) => { const x = m === 1 ? 50 : 9 + j * 82 / (m - 1) + (i % 2 ? 2 : -2) * (m > 1), t = (x + 4) / 108, y = 4 * sag * t * (1 - t), dd = 420 + i * 200 + j * 75;
          return `<div class="gi" style="--x:${x.toFixed(2)}%;--y:calc(var(--u) * ${y.toFixed(2)});--r:${R3[(j + i * 2) % R3.length]}deg;z-index:${j % 2 ? 1 : 2}">${hang(CZB[k++], dd, `--idle:${Math.round(2600 + x * 16 + i * 140)}ms`)}</div>`; }).join('');
        return `<div class="gl"><svg viewBox="0 0 100 ${sag * 1.4}" preserveAspectRatio="none" aria-hidden="true" ${e(150 + i * 200)}><path d="M-4 0Q50 ${2 * sag} 104 0"/></svg>${items}</div>`; }).join('')}</div>`;
      end = 420 + sizes.length * 200 + 8 * 75;
    }
    return `<div class="p9 z3 content">
    <p class="cap" ${e(0)}>Tes coups de cœur, un à un</p>
    ${body}
    ${CZSTAT(Math.round(end + 300))}
    ${CZFACTS(Math.round(end + 600))}
    ${P9LINE(Math.round(end + 900))}</div>`; },
};
// Page 9 · Ton autrice de l'année et tes sagas terminées (calcul automatique : RECAP.autrice et RECAP.sagas)
const AU = RECAP.autrice, SG = RECAP.sagas, SGT = SG.reduce((n, x) => n + x.total, 0);
const auLines = name => { const i = name.lastIndexOf(' '); return i > 0 ? [name.slice(0, i), name.slice(i + 1)] : [name]; };
const auSpan = () => AU.firstDate && AU.lastDate && AU.first.end.getMonth() === AU.last.end.getMonth() ? `en ${MOIS[AU.first.end.getMonth()]}` : AU.firstDate && AU.lastDate ? `de ${AU.first.precision === 'day' ? 'mi-' : ''}${MOIS[AU.first.end.getMonth()]} à ${MOIS[AU.last.end.getMonth()]}` : '';
const P10CAP = () => `<p class="cap" ${e(0)}>Celle que tu as le plus lue</p>`;
const P10LINE = d => `<p class="line" ${e(d)}>${cap1(enLettres(SGT))} tomes, ${enLettres(SG.length)} fins.<br><em>Aucun cliffhanger ne t'a échappé.</em></p>`;
const sgPile = (x, d) => `<div class="sg-p" ${e(d, `--n:${x.volumes.length}`)}>${x.volumes.map((b, j) => czCover(b, `style="--j:${j}"`)).join('')}</div>`;
const sgText = x => `<p class="sg-n">${x.name}</p><p class="sg-m">${x.total} tomes${x.doneDate ? `<br>fin ${onDate(x.doneDate)}` : ''}</p>`;
const P10PAGES = {
  // 1 · La page de titre : son nom en grand comme sur la page de titre d'un livre, ses romans en éventail ; dessous, tes sagas terminées en petites piles
  1: () => { const L = auLines(AU.name), fs = Math.min(17, 88 / (Math.max(...L.map(l => l.length)) * .46));
    const fan = AU.books.map((b, i, a) => czCover(b, e(520 + i * 90, `--r:${((i - (a.length - 1) / 2) * 8).toFixed(1)}deg;--i:${(i - (a.length - 1) / 2).toFixed(1)}`))).join('');
    const sg = SG.slice(0, 6).map((x, i) => `<div class="sg">${sgPile(x, 1250 + i * 130)}<div class="sg-t" ${e(1330 + i * 130)}>${sgText(x)}</div></div>`).join('');
    return `<div class="p10 a1 content">
    ${P10CAP()}
    <h2 class="au-name" style="--fs:${fs.toFixed(2)}cqw">${L.map((l, i) => `<span ${e(80 + i * 140)}>${l}</span>`).join('')}</h2>
    <p class="au-sub" ${e(380)}><b data-count="${AU.count}">${AU.count}</b> romans, ${auSpan()}</p>
    <div class="au-fan">${fan}</div>
    <p class="sg-h" ${e(1150)}><i>${STAR}</i>Tes sagas terminées<i>${STAR}</i></p>
    <div class="sgs">${sg}</div>
    ${P10LINE(2200)}</div>`; },
  // 2 · Le rayon : ses romans debout sur une étagère avec une plaque à son nom ; dessous, deux étagères pour tes sagas, chacune entre deux serre-livres
  2: () => { const books = AU.books.map((b, i) => czCover(b, e(420 + i * 80, `--r:${[-2, 1.5, -1, 2, -1.5, 1][i % 6]}deg`))).join('');
    const rows = [SG.slice(0, 2), SG.slice(2, 4), SG.slice(4, 6)].filter(r => r.length);
    const shelf = (r, k) => `<div class="rk"><div class="rk-b">${r.map((x, i) => `<div class="rk-g" ${e(1200 + k * 300 + i * 140)}><i class="be"></i>${x.volumes.map(b => czCover(b)).join('')}<i class="be r"></i><p class="rk-n">${x.name}</p></div>`).join('')}</div><i class="rk-p" ${e(1100 + k * 300)}></i></div>`;
    return `<div class="p10 a2 content">
    ${P10CAP()}
    <div class="rk au"><div class="rk-b">${books}</div><i class="rk-p" ${e(300)}></i><p class="plq" ${e(1000)}><span>${AU.name}</span><b><b data-count="${AU.count}">${AU.count}</b> romans · ${auSpan()}</b></p></div>
    <p class="sg-h" ${e(1050)}>Tes sagas terminées <b>${SG.length} sagas · ${SGT} tomes</b></p>
    ${rows.map(shelf).join('')}
    ${P10LINE(2300)}</div>`; },
  // 3 · L'affiche, avec trois façons de montrer l'autrice (AFV) et trois façons de montrer les sagas (LSV) à comparer
  3: () => {
    const note = String(AU.rating).replace('.', ','), stats = [AU.favorites ? `${AU.favorites} coup${AU.favorites > 1 ? 's' : ''} de cœur` : '', AU.pages ? `${fmt(AU.pages)} pages` : '', AU.rating ? `${note} ${STAR}` : ''].filter(Boolean);
    let aff;
    if (AFV === 2) {
      // 2 · La une : ses couvertures en collage, son nom en grand sur un bandeau, comme une couverture de magazine
      const L = auLines(AU.name);
      aff = `<div class="af2"><div class="un-g" ${e(0)}>${AU.books.slice(0, 6).map((b, i) => czCover(b, e(60 + i * 70, `--r:${[-5, 3, -2, 4, -4, 2][i]}deg`))).join('')}</div>
        <div class="un-b" ${e(600)}><p class="un-n">${L.map(l => `<span>${l}</span>`).join(' ')}</p><p class="un-u"><b data-count="${AU.count}">${AU.count}</b> romans · ${auSpan()}</p></div>
        <span class="un-s" ${e(900)}><b>N° 1</b>de ton année</span></div>`;
    } else if (AFV === 3) {
      // 3 · Le sceau : un grand sceau rond au centre, une phrase qui tourne tout autour, ses couvertures en arc derrière
      const ring = `Autrice de l’année · ${RECAP.year} · `.repeat(2);
      aff = `<div class="af3"><div class="sc-arc">${AU.books.slice(0, 6).map((b, i, a) => czCover(b, e(80 + i * 80, `--a:${((i - (a.length - 1) / 2) * 24).toFixed(1)}deg`))).join('')}</div>
        <div class="sc" ${e(550)}><svg class="sc-t" viewBox="0 0 200 200" aria-hidden="true"><defs><path id="scp" d="M100 100m-82 0a82 82 0 1 1 164 0a82 82 0 1 1 -164 0"/></defs><text><textPath href="#scp" textLength="510">${ring}</textPath></text></svg>
          <div class="sc-in"><b class="sc-c" data-count="${AU.count}">${AU.count}</b><span>romans</span></div></div>
        <p class="sc-n" ${e(850)}>${AU.name}</p><p class="sc-u" ${e(950)}>${auSpan()}${stats.length ? ' · ' + stats.slice(0, 2).join(' · ') : ''}</p></div>`;
    } else {
      // 1 · Le cartouche : ses couvertures plus grandes défilent derrière ; le cartouche donne aussi ses coups de cœur, ses pages et sa note
      const strip = [...AU.books, ...AU.books, ...AU.books, ...AU.books].map(b => czCover(b)).join('');
      aff = `<div class="af"><div class="af-s" ${e(0)}><div class="af-t">${strip}</div></div>
        <div class="af-b" ${e(450)}><p class="af-k">Autrice de l'année</p><p class="af-n">${AU.name}</p><p class="af-u"><b data-count="${AU.count}">${AU.count}</b> romans · ${auSpan()}</p>${stats.length ? `<p class="af-x">${stats.map(t => `<span>${t}</span>`).join('')}</p>` : ''}</div></div>`;
    }
    const sg = SG.slice(0, 6); let list;
    if (LSV === 2) {
      // 2 · Les piles : une pile de tomes par saga, posée en grille, avec un petit ruban « terminée »
      list = `<div class="pl9">${sg.map((x, i) => `<div class="pl" ${e(1100 + i * 120)}><div class="pl-c" style="--n:${x.volumes.length}">${x.volumes.map((b, j) => czCover(b, `style="--j:${j}"`)).join('')}<span class="pl-r">Fin</span></div><p class="sg-n">${x.name}</p><p class="sg-m">${x.total} tomes</p></div>`).join('')}</div>`;
    } else if (LSV === 3) {
      // 3 · Les rubans : un ruban par saga, ses tomes posés dessus, le bout du ruban marqué « Fin »
      list = `<div class="rb9">${sg.map((x, i) => `<div class="rbn${i % 2 ? ' alt' : ''}" ${e(1100 + i * 120)}><div class="rbn-c">${x.volumes.map(b => czCover(b)).join('')}</div><div class="rbn-t"><p class="sg-n">${x.name}</p><p class="sg-m">${x.author} · ${x.total} tomes</p></div><span class="rbn-f">Fin</span></div>`).join('')}</div>`;
    } else {
      // 1 · La liste : comme avant, avec des couvertures plus grandes
      list = `<div class="hrs">${sg.map((x, i) => `<div class="hr" ${e(1100 + i * 130)}><div class="hr-c">${x.volumes.map((b, j) => czCover(b, `style="--j:${j}"`)).join('')}</div><div class="hr-t"><p class="sg-n">${x.name}</p><p class="sg-m">${x.author} · ${x.total} tomes</p></div><span class="fin" ${e(1300 + i * 130)}>Fin</span></div>`).join('')}</div>`;
    }
    return `<div class="p10 a3 content">
    ${P10CAP()}
    ${aff}
    <p class="sg-h" ${e(950)}>Tes sagas terminées <b>${SG.length} · ${SGT} tomes</b></p>
    ${list}
    ${P10LINE(2200)}</div>`; },
};
// ─── Page 10 · Tes mangas : tomes, objectif, séries, sceau en tête (MGV = 1 l'étagère, 2 le sceau, 3 la planche) ───
// ex=1 : exemple à plusieurs séries, calculé par le même moteur (tes vraies données + 19 tomes inventés)
function exempleMangas() {
  const add = (serie, n, genre, cov, author, m0) => Array.from({length: n}, (_, i) => ({id: `ex-${cov}-${i + 1}`, exCover: `ex-${cov}`, title: `${serie} ${i + 1}`, author, format: 'CBZ', series: serie, volume: String(i + 1), genres: [genre], pageCount: 190, status: 'Terminé',
    readingEnd: {day: String(2 + (i * 7) % 26), month: String(m0 + Math.floor(i / 3)), year: '2026'}}));
  const books = [...(BOOKS), ...add("Yona, princesse de l'aube", 9, 'Shōjo', 'yona', 'Mizuho Kusanagi', 2), ...add('Solo Leveling', 6, 'Manhwa', 'solo', 'Chugong', 5), ...add('Hunter × Hunter', 4, 'Shōnen', 'hxh', 'Yoshihiro Togashi', 8)];
  return ANNEE.yearRecap(books, {year: 2026, prefs: {annualReadingGoal: 70, annualMangaGoal: 60}}).mangas;
}
const MGD = EX ? exempleMangas() : RECAP.mangas;
// Couverture d'un tome : la vraie quand la maquette l'a ; sinon une couverture dessinée à son titre (dans l'app, toujours la vraie)
const cvDrawn = b => { const pal = PALS[[...String(b.title || '')].reduce((h, c) => h + c.charCodeAt(0), 0) % PALS.length], t = String(b.series || b.saga || b.title || '').replace(/[<&>"]/g, ''), v = b.volume ? String(b.volume) : '';
  const words = t.split(' '), lines = []; for (const w of words) { const l = lines[lines.length - 1]; if (l && (l + ' ' + w).length <= 12) lines[lines.length - 1] = l + ' ' + w; else lines.push(w); }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${pal[0]}"/><stop offset="1" stop-color="${pal[1]}"/></linearGradient></defs><rect width="200" height="300" fill="url(#g)"/><rect x="12" y="12" width="176" height="276" fill="none" stroke="${pal[2]}" stroke-opacity=".5"/>${lines.slice(0, 4).map((l, i) => `<text x="100" y="${120 + (i - (Math.min(4, lines.length) - 1) / 2) * 30}" text-anchor="middle" font-family="Georgia, serif" font-size="25" fill="${pal[2]}">${l}</text>`).join('')}${v ? `<text x="100" y="250" text-anchor="middle" font-family="Georgia, serif" font-size="44" fill="${pal[2]}">${v}</text>` : ''}</svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg); };
const cvSrc = b => COVER_OF(b) || cvDrawn(b);
const MGCAP = () => `<p class="cap" ${e(0)}>Ton année en mangas</p>`;
const MGLINE = d => `<p class="line" ${e(d)}>Tu ouvres tes livres par la fin.<br><em>Et tu as raison.</em></p>`;
// Le haut de la version 2, trois façons de montrer tes tomes et ton objectif (HD = 1 le pinceau, 2 le bandeau, 3 le cercle)
const mgPct = () => Math.min(100, MGD.pct), mgSer = () => `${MGD.series.length} ${serieMot(MGD.series.length)}`;
const mgObj = () => !MGD.goal ? 'cette année' : MGD.reached ? `objectif de ${MGD.goal} atteint` : `de ton objectif de ${MGD.goal}`;
const BR = 'M6 16c46-7 96-8 150-5s104 4 138 -1';
const MG2HEAD = {
  // 1 · Le pinceau : le chiffre seul au centre, un trait de pinceau épais dessous, le pourcentage posé au bout du trait
  1: () => `<div class="h2a"><p class="mg-n" ${e(80)}><b data-count="${MGD.tomes}">${MGD.tomes}</b></p><p class="mg-t" ${e(180)}>${tomesMot(MGD.tomes)} lus · <span>${mgSer()}</span></p>
    ${MGD.goal ? `<div class="brush big" ${e(320)}><span class="br-p" ${e(1250, `left:${mgPct()}%`)}>${MGD.pct}&nbsp;%</span><svg viewBox="0 0 300 30" aria-hidden="true"><path class="br-bg" d="${BR}"/><path class="br-f" pathLength="100" ${e(420, `--p:${mgPct()}`)} d="${BR}"/></svg>
    <p class="br-e"><span>0</span><span>Objectif ${MGD.goal}</span></p></div>` : ''}</div>`,
  // 2 · Le bandeau : la bande de papier qu'on met autour des mangas neufs ; le rouge la remplit de droite à gauche, comme on lit
  2: () => { const inner = `<p class="obi-n"><b data-count="${MGD.tomes}">${MGD.tomes}</b></p><div class="obi-u"><p class="obi-t">${tomesMot(MGD.tomes)} lus</p><p class="obi-g">${MGD.goal ? `<b>${MGD.pct}&nbsp;%</b>${mgObj()}` : mgSer()}</p></div>`;
    return `<div class="obi" ${e(120)}><div class="obi-a">${inner}</div><div class="obi-b" ${e(520, `--p:${MGD.goal ? mgPct() : 0}`)}>${inner}</div></div>
    <p class="obi-s" ${e(1300)}>${mgSer()}${MGD.goal && !MGD.reached ? ` · encore ${MGD.goal - MGD.tomes} ${tomesMot(MGD.goal - MGD.tomes)} pour tes ${MGD.goal}` : ''}</p>`; },
  // 3 · Le cercle : un cercle tracé au pinceau (ensō) autour du chiffre, fermé à la hauteur de ton objectif
  3: () => `<div class="enso" ${e(60)}><svg viewBox="0 0 200 200" aria-hidden="true"><defs><filter id="ens" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="3.2"/></filter></defs>
      <circle class="en-bg" cx="100" cy="100" r="84"/><path class="en-f" filter="url(#ens)" pathLength="100" ${e(300, `--p:${MGD.goal ? mgPct() : 100}`)} d="M58 172A84 84 0 1 1 100 184A84 84 0 0 1 58 172"/></svg>
      <div class="en-in"><p class="mg-n"><b data-count="${MGD.tomes}">${MGD.tomes}</b></p><p class="mg-t">${tomesMot(MGD.tomes)} lus</p></div></div>
    <p class="en-u" ${e(1350)}>${MGD.goal ? `<b>${MGD.pct}&nbsp;%</b> ${mgObj()} · ` : ''}${mgSer()}</p>`,
};
// Le sceau (hanko) : ses caractères en colonne, à l'encre rouge
const hanko = (s, extra = '', cls = '') => `<span class="hk${cls}" ${extra}><span class="hk-k">${[...s.kanji].map(c => `<i>${c}</i>`).join('')}</span></span>`;
const mgGoal = () => !MGD.goal ? `en ${MGD.series.length > 1 ? `${MGD.series.length} séries` : 'une série'}` : MGD.reached ? `objectif de ${MGD.goal} atteint` : `sur ton objectif de ${MGD.goal}`;
const tomesMot = n => n > 1 ? 'tomes' : 'tome';
const serieMot = n => n > 1 ? 'séries' : 'série';
// Les séries en petit : couverture du premier tome lu, nom, nombre de tomes (trois au plus, puis « et N autres »)
const mgSeries = (d, max = 3) => { const s = MGD.series.slice(0, max), rest = MGD.series.length - s.length;
  return `<div class="mg-ls">${s.map((x, i) => `<p class="mg-l" ${e(d + i * 90)}><img src="${cvSrc(x.volumes[0])}" alt=""><span class="mg-ln">${x.name}</span><b>${x.count}</b></p>`).join('')}${rest > 0 ? `<p class="mg-more" ${e(d + s.length * 90)}>et ${rest} autre${rest > 1 ? 's' : ''} ${serieMot(rest)}</p>` : ''}</div>`; };

const MGPAGES = {
  // 1 · L'étagère : chaque tome lu debout sur une étagère, rangé par série ; les places vides vont jusqu'à ton objectif
  1: () => {
    const lus = MGD.series.flatMap(s => s.volumes), N = Math.max(lus.length, MGD.goal || 0), per = Math.max(20, Math.ceil(N / 3)), rows = Math.ceil(N / per);
    const slots = Array.from({length: rows * per}, (_, i) => i < lus.length ? lus[i] : i < N ? 'vide' : null);
    const spine = (b, i) => b === 'vide' ? `<i class="sp gh" ${e(1500, '')}></i>` : b ? `<i class="sp" ${e(420 + i * 16, `--c:url(${cvSrc(b)})`)}><b>${b.volume || ''}</b></i>` : '<i class="sp no"></i>';
    const shelves = Array.from({length: rows}, (_, r) => `<div class="shr"><div class="shb">${slots.slice(r * per, r * per + per).map((b, k) => spine(b, r * per + k)).join('')}</div><i class="shp" ${e(300 + r * 90)}></i></div>`).join('');
    const top = MGD.seals[0];
    return `<div class="mg mg1 content">
    ${MGCAP()}
    <div class="mg1-h">
      <div class="mg1-c"><p class="mg-n" ${e(80)}><b data-count="${MGD.tomes}">${MGD.tomes}</b></p><p class="mg-t" ${e(200)}>${tomesMot(MGD.tomes)}</p><p class="mg-g" ${e(280)}>${mgGoal()}${MGD.goal ? ` · <b>${MGD.pct} %</b>` : ''}</p></div>
      ${top ? `<div class="mg1-s">${hanko(top, e(1900))}<p class="mg-sl" ${e(2050)}><b>${top.name}</b> en tête</p></div>` : ''}
    </div>
    <div class="shv" style="--per:${per};--rows:${rows}">${shelves}${MGD.goal && !MGD.reached ? `<p class="gl-f" ${e(1600)}>Objectif ${MGD.goal}</p>` : ''}</div>
    ${mgSeries(2150)}
    ${MGLINE(2500)}</div>`; },

  // 2 · Le sceau : un grand sceau rouge posé sur les couvertures de tes séries ; au-dessus, tes tomes et ton objectif au pinceau
  2: () => {
    const top = MGD.seals[0], others = MGD.seals.slice(1, 4), covs = MGD.series.slice(0, 3).map(s => s.volumes[s.volumes.length - 1]);
    const fan = covs.map((b, i, a) => `<div class="cv book" ${e(500 + i * 90, `--r:${((i - (a.length - 1) / 2) * 14 + (a.length === 1 ? -6 : 0)).toFixed(1)}deg;--x:${((i - (a.length - 1) / 2) * 15).toFixed(1)}cqw`)}><img src="${cvSrc(b)}" alt=""></div>`).join('');
    return `<div class="mg mg2 content">
    ${MGCAP()}
    ${MG2HEAD[HD]()}
    <div class="mg2-mid"><div class="mg2-st"><div class="mg2-fan">${fan}</div>${top ? hanko(top, e(1250), ' big') : ''}</div>
    ${top ? `<p class="mg2-n" ${e(1500)}>${top.name}</p><p class="mg2-a" ${e(1580)}>${top.about} · ${top.count} ${tomesMot(top.count)} sur ${MGD.tomes}</p>` : ''}
    ${others.length ? `<div class="mg2-o">${others.map((s, i) => `<p ${e(1750 + i * 110)}>${hanko(s, '', ' sm')}<span class="mg2-ot"><b>${s.name}</b>${s.count} ${tomesMot(s.count)}</span></p>`).join('')}</div>` : ''}</div>
    ${MGLINE(2300)}</div>`; },

  // 3 · La planche : une page de manga, cases lues de droite à gauche ; tes tomes, ton sceau, ton objectif, tes séries
  3: () => {
    const top = MGD.seals[0], s0 = MGD.series[0], pick = s0.volumes.length > 4 ? [0, Math.round((s0.volumes.length - 1) / 3), Math.round(2 * (s0.volumes.length - 1) / 3), s0.volumes.length - 1].map(i => s0.volumes[i]) : s0.volumes;
    const strip = MGD.series.length > 1 ? MGD.series.slice(0, 4).map(s => s.volumes[0]) : pick;
    const dots = Math.min(100, MGD.pct);
    return `<div class="mg mg3 content">
    ${MGCAP()}
    <div class="pl3">
      <div class="pn pa" ${e(150)}><i class="speed"></i><p class="pa-k">Cette année</p><p class="mg-n"><b data-count="${MGD.tomes}">${MGD.tomes}</b></p><p class="pa-t">${tomesMot(MGD.tomes)}</p></div>
      <div class="pn pb" ${e(650)}>${top ? `${hanko(top, e(1050))}<p class="pb-t"><b>${top.name}</b>en tête</p>` : ''}</div>
      <div class="pn pc" ${e(900)}>${MGD.goal ? `<div class="gauge"><i ${e(1200, `--p:${dots}`)}></i></div><p class="pc-t"><b>${MGD.pct} %</b>de ton objectif<br>de ${MGD.goal} tomes</p>` : `<p class="pc-t"><b>${MGD.series.length}</b>${serieMot(MGD.series.length)}</p>`}</div>
      <div class="pn pd" ${e(1250)}><div class="pd-c">${strip.map((b, i) => `<div class="cv book" ${e(1450 + i * 90, `--r:${[-5, 3, -3, 5][i % 4]}deg`)}><img src="${cvSrc(b)}" alt=""></div>`).join('')}</div>
        <p class="pd-t" ${e(1700)}>${MGD.series.length > 1 ? `${MGD.series.length} séries, <b>${s0.name}</b>&nbsp;en tête` : `1 série : <b>${s0.name}</b>`}</p></div>
    </div>
    <div class="bub" ${e(2100)}><svg class="bub-s" viewBox="0 -10 200 106" preserveAspectRatio="none" aria-hidden="true"><path d="M66 17 L44 -6 L86 14.4 A96 40 0 1 1 66 17 Z"/></svg>${MGLINE(2150).replace(/<p class="line"[^>]*>/, '<p class="line">')}</div></div>`; },
};

// ─── Page 11 · Ta série de l'année et tes séries bouclées (SRV = 1 l'éventail, 2 la collection, 3 la cascade) ───
// ex=1 : exemple inventé où la série de l'année n'est pas finie (Tokyo Revengers 1 à 18 sur 31) et une autre série est bouclée
function exempleSerie() {
  const all = BOOKS, isTR = b => (b.series || b.saga) === 'Tokyo Revengers';
  const tr = all.filter(b => isTR(b) && +b.volume <= 18).map(({readingHistory, finishedAt, sagaFinished, ...b}) => ({...b, seriesTotal: 31,
    readingEnd: {day: String(2 + (+b.volume * 5) % 26), month: String(3 + Math.floor((+b.volume - 1) / 3)), year: '2026'}}));
  const add = (serie, n, genre, cov, author, m0, extra = {}) => Array.from({length: n}, (_, i) => ({id: `ex-${cov}-${i + 1}`, exCover: `ex-${cov}`, title: `${serie} ${i + 1}`, author, format: 'CBZ', series: serie, volume: String(i + 1), genres: [genre], pageCount: 190, status: 'Terminé',
    readingEnd: {day: String(2 + (i * 7) % 26), month: String(m0 + Math.floor(i / 3)), year: '2026'}, ...extra}));
  const books = [...all.filter(b => !isTR(b)), ...tr, ...add("Yona, princesse de l'aube", 9, 'Shōjo', 'yona', 'Mizuho Kusanagi', 2), ...add('Solo Leveling', 6, 'Manhwa', 'solo', 'Chugong', 5),
    ...add('Naruto : Sasuke Retsuden', 2, 'Shōnen', 'sasuke', 'Jun Esaka, Shingo Kimura', 10, {seriesTotal: 2, sagaFinished: true}), ...add('Hunter × Hunter', 4, 'Shōnen', 'hxh', 'Yoshihiro Togashi', 8)];
  return ANNEE.yearRecap(books, {year: 2026, prefs: {annualReadingGoal: 70, annualMangaGoal: 60}}).mangas;
}
const SRD = EX ? exempleSerie() : RECAP.mangas, SR = SRD.series[0];
const srKey = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const SRO = SRD.finished.filter(x => srKey(x.name) !== srKey(SR.name));
const KAN = {kanji: '完'};
// « du 12 au 13 décembre », « du 3 mai au 20 juin », « le 4 mars », « de mai à juin »
const onDate = label => /^\d/.test(label) ? `le ${label}` : `en ${label}`; // « le 12 juin », ou « en juin » quand le jour n'est pas noté
function srSpan(s) { const a = s.first, b = s.last; if (!a || a.precision === 'year') return '';
  if (a === b || (a.end.toDateString() === b.end.toDateString())) return a.precision === 'day' ? `le ${s.firstDate}` : `en ${s.firstDate}`;
  if (a.precision === 'day' && b.precision === 'day') return a.end.getMonth() === b.end.getMonth() ? `du ${a.end.getDate() === 1 ? '1er' : a.end.getDate()} au ${s.lastDate}` : `du ${s.firstDate} au ${s.lastDate}`;
  return a.end.getMonth() === b.end.getMonth() ? `en ${MOIS[a.end.getMonth()]}` : `de ${MOIS[a.end.getMonth()]} à ${MOIS[b.end.getMonth()]}`; }
const srVol = b => +String(b.volume || '').replace(',', '.') || 0;
const SRCAP = () => `<p class="cap" ${e(0)}>Ta collection de l'année</p>`;
const SRLINE = d => SR.finished ? `<p class="line" ${e(d)}>Du tome ${srVol(SR.volumes[0])} au tome ${srVol(SR.volumes[SR.volumes.length - 1])}.<br><em>Tu n'as rien lâché.</em></p>`
  : `<p class="line" ${e(d)}>${cap1(enLettres(SR.count))} tome${SR.count > 1 ? 's' : ''} cette année.<br><em>La suite t'attend.</em></p>`;
const srStats = (cls = '') => `<p class="sr-st${cls}"><span><b>${SR.count}</b> ${tomesMot(SR.count)}${SR.total > SR.count ? ` sur ${SR.total}` : ''}</span>${SR.pages ? `<span><b>${fmt(SR.pages)}</b> pages</span>` : ''}${srSpan(SR) ? `<span>${srSpan(SR)}</span>` : ''}</p>`;
const srSeal = () => SR.seal ? `<span class="sr-sl">${hanko({kanji: SR.seal[2]}, '', ' xs')}${SR.seal[1]}</span>` : '';
const srDone = d => SR.finished ? `<p class="sr-done" ${e(d)}>${hanko(KAN, '', ' xs')}Bouclée ${SR.lastDate ? onDate(SR.lastDate) : 'cette année'}</p>` : '';
// Les autres séries bouclées dans l'année (trois au plus)
const srOthers = d => !SRO.length ? '' : `<div class="sr-o"><p class="sr-oh" ${e(d)}>${SR.finished ? 'Tes autres séries bouclées' : SRO.length > 1 ? 'Tes séries bouclées' : 'Ta série bouclée'}</p>
  ${SRO.slice(0, 3).map((x, i) => `<div class="sr-or" ${e(d + 120 + i * 120)}><div class="sr-oc" style="--n:${Math.min(3, x.volumes.length)}">${x.volumes.slice(-3).map((b, j) => `<img src="${cvSrc(b)}" alt="" style="--j:${j}">`).join('')}</div>
    <div class="sr-ot"><p class="sr-on">${x.name}</p><p class="sr-om">${x.total} tomes · bouclée ${x.doneDate ? onDate(x.doneDate) : 'cette année'}</p></div>${hanko(KAN, '', ' xs')}</div>`).join('')}</div>`;

// Page 11, version 2 : trois grilles (GRV = 1 les cases, 2 l'album, 3 le rayon) et trois bas (BSV = 1 le compteur, 2 le ruban, 3 le sommaire)
const SRGRID = {
  1: slots => { const tab = slots.length <= 32 ? 8 : 10, cols = slots.length <= 35 && !SRO.length ? 7 : tab;
    return `<div class="cl-g" style="--cols:${cols};--cols-t:${tab}">${slots.map((s, i) => s.b ? `<div class="cl" ${e(300 + i * 22)}><img src="${cvSrc(s.b)}" alt=""><b>${s.v}</b></div>` : `<div class="cl gh" ${e(1100)}><b>${s.v}</b></div>`).join('')}</div>`; },
  2: slots => { const cols = slots.length <= 24 ? 6 : slots.length <= 35 && !SRO.length ? 7 : 8;
    return `<div class="alb" ${e(200, `--cols:${cols}`)}>${slots.map((s, i) => `<div class="al-s"><span class="al-n">${s.v}</span>${s.b ? `<div class="al-v" ${e(380 + i * 30, `--r:${[-3, 2, -1.5, 3, -2.5, 1.5, -1, 2.5][i % 8]}deg`)}><img src="${cvSrc(s.b)}" alt=""></div>` : ''}</div>`).join('')}</div>`; },
  3: slots => { const per = slots.length > 12 ? Math.ceil(slots.length / 2) : slots.length, rows = [slots.slice(0, per), slots.slice(per)].filter(r => r.length);
    return `<div class="ry" style="--per:${per}">${rows.map((r, k) => `<div class="ry-r"><div class="ry-b">${r.map((s, i) => s.b ? `<i class="sp" ${e(320 + (k * per + i) * 20, `--c:url(${cvSrc(s.b)})`)}><b>${s.v}</b></i>` : `<i class="sp gh" ${e(1100)}><b>${s.v}</b></i>`).join('')}</div><i class="shp" ${e(250 + k * 90)}></i></div>`).join('')}</div>`; },
};
const SRBOT = {
  // 1 · Le compteur : « 31 / 31 » en grand, « la série entière », pages et dates, le tampon 完
  1: () => `<div class="sr2-c" ${e(1250)}><p class="sr2-n"><b data-count="${SR.count}">${SR.count}</b>${SR.total ? `<span>/ ${SR.total}</span>` : ''}</p><p class="sr2-t">${SR.finished ? 'la série entière' : `${tomesMot(SR.count)} lus cette année`}<br><span>${[SR.pages ? `${fmt(SR.pages)} pages` : '', srSpan(SR)].filter(Boolean).join(' · ')}</span></p>${SR.finished ? hanko(KAN, e(1700), ' kan') : ''}</div>`,
  // 2 · Le ruban : un ruban d'un bord à l'autre, « Collection complète » et le tampon ; dessous, deux chiffres et les dates
  2: () => `<div class="rbx" ${e(1250)}><p class="rbx-t">${SR.finished ? 'Collection complète' : `${SR.count} ${tomesMot(SR.count)}${SR.total ? ` sur ${SR.total}` : ''} cette année`}</p>${SR.finished ? hanko(KAN, e(1650), ' kan inv') : ''}</div>
    <div class="rbx-s" ${e(1500)}><p><b data-count="${SR.count}">${SR.count}</b>${SR.total ? `${tomesMot(SR.count)} sur ${SR.total}` : tomesMot(SR.count)}</p>${SR.pages ? `<p><b>${fmt(SR.pages)}</b>pages</p>` : ''}</div>${srSpan(SR) ? `<p class="rbx-d" ${e(1600)}>Lus ${srSpan(SR)}</p>` : ''}`,
  // 3 · Le sommaire : une carte à double filet, les chiffres en lignes avec des points de conduite, comme une table des matières
  3: () => { const rows = [['Tomes lus', `${SR.count}${SR.total ? ` / ${SR.total}` : ''}`], SR.pages ? ['Pages', fmt(SR.pages)] : null, srSpan(SR) ? ['Lus', srSpan(SR)] : null, SR.finished && SR.lastDate ? ['Bouclée', onDate(SR.lastDate)] : null].filter(Boolean);
    return `<div class="smm" ${e(1250)}>${SR.finished ? hanko(KAN, e(1650), ' kan') : ''}<div class="smm-l">${rows.map(([k, v]) => `<p><span>${k}</span><i></i><b>${v}</b></p>`).join('')}</div></div>`; },
};
const SRPAGES = {
  // 1 · L'éventail : tous les tomes lus de la série en arc de cercle, comme une main de cartes ; dessous, la série et ses chiffres
  1: () => { const vols = SR.volumes, n = vols.length, pick = n > 31 ? Array.from({length: 31}, (_, i) => vols[Math.round(i * (n - 1) / 30)]) : vols, k = pick.length;
    const spread = Math.min(76, (k - 1) * 13);
    const fan = pick.map((b, i) => `<div class="cv book" ${e(250 + i * 28, `--a:${(k > 1 ? -spread / 2 + i * spread / (k - 1) : 0).toFixed(2)}deg`)}><img src="${cvSrc(b)}" alt=""></div>`).join('');
    return `<div class="sr sr1 content${SRO.length ? ' has-o' : ''}">
    ${SRCAP()}
    <div class="sr-mid"><div class="sr1-fan">${fan}${SR.finished ? hanko(KAN, e(1500), ' kan') : ''}</div>
    <h2 class="sr-n" ${e(1150)}>${SR.name}</h2><p class="sr-a" ${e(1230)}>${SR.author}${SR.seal ? ' · ' : ''}${srSeal()}</p>
    <div ${e(1330)}>${srStats()}</div>${SRO.length ? '' : srDone(1650)}${srOthers(1700)}</div>
    ${SRLINE(2300)}</div>`; },
  // 2 · La collection : chaque tome de la série a sa place, dans l'ordre ; à comparer, la grille (GRV) et le bas (BSV)
  2: () => { const read = new Map(SR.volumes.map(b => [srVol(b), b])), full = SR.total && SR.total <= 60, n = full ? SR.total : SR.count;
    const slots = Array.from({length: n}, (_, i) => full ? {v: i + 1, b: read.get(i + 1) || null} : {v: srVol(SR.volumes[i]), b: SR.volumes[i]});
    return `<div class="sr sr2 gr${GRV} bs${BSV} content${SRO.length ? ' has-o' : ''}">
    ${SRCAP()}
    <div class="sr-mid"><h2 class="sr-n" ${e(90)}>${SR.name}</h2><p class="sr-a" ${e(170)}>${SR.author}${SR.seal ? ' · ' : ''}${srSeal()}</p>
    ${SRGRID[GRV](slots)}
    ${SRBOT[BSV]()}
    ${srOthers(1800)}</div>
    ${SRLINE(2300)}</div>`; },
  // 3 · La cascade : les tomes lus en diagonale, du premier en haut au dernier en bas, avec leur date à chaque bout
  3: () => { const vols = SR.volumes, n = vols.length, k = Math.min(n, 31), pick = n > 31 ? Array.from({length: 31}, (_, i) => vols[Math.round(i * (n - 1) / 30)]) : vols;
    const cells = pick.map((b, i) => `<div class="cv book" ${e(260 + i * 34, `--i:${i};--k:${Math.max(1, k - 1)}`)}><img src="${cvSrc(b)}" alt=""></div>`).join('');
    const f = SR.first, l = SR.last;
    return `<div class="sr sr3 content${SRO.length ? ' has-o' : ''}">
    ${SRCAP()}
    <div class="sr-mid"><div class="cas">${cells}
      <p class="cas-a" ${e(400)}><b>Tome ${srVol(pick[0])}</b>${f && f.precision !== 'year' ? SR.firstDate : ''}</p>
      ${k > 1 ? `<p class="cas-b" ${e(260 + k * 34 + 200)}><b>Tome ${srVol(pick[k - 1])}</b>${l && l.precision !== 'year' ? SR.lastDate : ''}</p>` : ''}
      ${SR.finished ? hanko(KAN, e(260 + k * 34 + 450), ' kan') : ''}</div>
    <h2 class="sr-n" ${e(1500)}>${SR.name}</h2><p class="sr-a" ${e(1580)}>${SR.author}${SR.seal ? ' · ' : ''}${srSeal()}</p>
    <div ${e(1660)}>${srStats()}</div>${srOthers(1800)}</div>
    ${SRLINE(2300)}</div>`; },
};

// ─── Page 12 · Ton profil de lectrice : un seul profil, tiré de tes genres et de ton rythme (PFV = 1 l'emblème, 2 l'agate, 3 l'aura) ───
const PERSONAS = {devorante: {vagues: ["L'insomniaque", 'insomniaque'], reguliere: ["L'infatigable", 'infatigable']}, assidue: {vagues: ['La passionnée', 'passionnee'], reguliere: ['La fidèle', 'fidele']},
  posee: {vagues: ['La vagabonde', 'vagabonde'], reguliere: ["L'épicurienne", 'epicurienne']}, rare: {vagues: ['La flâneuse', 'flaneuse'], reguliere: ['La contemplative', 'contemplative']}};
const UNIVERS = {romance: 'romantique', suspense: 'du suspense', tenebres: 'des ténèbres', merveilleux: 'des royaumes', etoiles: 'des étoiles', histoire: "d'autrefois",
  litterature: 'des belles lettres', aventure: 'des grands espaces', douceur: 'des jours doux', reel: 'du réel', cases: 'des cases', eclectique: 'aux mille rayons'};
const NUANCES = {ombre: "avec une part d'ombre", romance: 'avec un cœur tendre', merveilleux: 'avec une part de magie', etoiles: 'avec la tête dans les étoiles',
  histoire: "avec un pied dans l'histoire", litterature: 'avec un faible pour les belles lettres', aventure: "avec un goût d'aventure", douceur: 'avec un fond de douceur', reel: 'avec les pieds sur terre', cases: 'avec une double vie en mangas'};
const UNIV_LABEL = {ombre: 'Suspense et dark', romance: 'Romance', suspense: 'Suspense', tenebres: 'Dark et horreur', merveilleux: 'Fantasy', etoiles: 'Science-fiction', histoire: 'Historique', litterature: 'Littérature',
  aventure: 'Aventure', douceur: 'Feel-good', reel: 'Essais et vécu', cases: 'Mangas'};
const UNIV_ICON = {romance: 'Heart', suspense: 'KeyRound', tenebres: 'Moon', merveilleux: 'Crown', etoiles: 'Orbit', histoire: 'Hourglass', litterature: 'Feather', aventure: 'Compass',
  douceur: 'Coffee', reel: 'Leaf', cases: 'PanelsTopLeft', eclectique: 'Shapes', ombre: 'Moon'};
const UNIV_COL = {light: {romance: '#d9578a', suspense: '#5a4a9c', tenebres: '#3b2342', merveilleux: '#9a55c8', etoiles: '#5d78cf', histoire: '#b9844f', litterature: '#8d6a9c', aventure: '#3f9a83', douceur: '#e99a55', reel: '#6f9562', cases: '#cf453f'},
  dark: {romance: '#ff8fb5', suspense: '#a89af0', tenebres: '#c59ad0', merveilleux: '#d39bf5', etoiles: '#9fb4ff', histoire: '#e7b680', litterature: '#cdb0dc', aventure: '#84d6bd', douceur: '#ffc48d', reel: '#acd39d', cases: '#ff8a7e'}};
const PF_LINES = {insomniaque: `Tu éteins la lumière quand le livre est fini.<br><em>Pas avant.</em>`, infatigable: `Un livre fini, un autre ouvert.<br><em>Toute l'année.</em>`,
  passionnee: `Quand une histoire te prend,<br><em>elle ne te lâche plus.</em>`, fidele: `Un peu chaque jour.<br><em>Ton marque-page ne prend jamais la poussière.</em>`,
  vagabonde: `Tu lis au gré des saisons.<br><em>Tes livres savent t'attendre.</em>`, epicurienne: `Tu prends ton temps.<br><em>Chaque page compte.</em>`,
  flaneuse: `Tu lis quand l'envie te prend.<br><em>Et elle revient toujours.</em>`, contemplative: `Peu de livres,<br><em>mais ils restent longtemps avec toi.</em>`};
// Les dessins de la lectrice (illus/illus.js) ; l'icône Lucide reste en secours tant qu'un dessin manque
const illSvg = name => { const g = (ILLUS || {})[name]; return g ? `<svg class="ill" viewBox="0 0 1000 1000" fill="currentColor" aria-hidden="true">${g}</svg>` : ''; };
const univArt = k => illSvg(k === 'ombre' ? 'univers-tenebres' : 'univers-' + k) || lucideSvg(UNIV_ICON[k]);
const motifArt = p => illSvg('motif-' + p);
const lucideSvg = (name, cls = '') => { const node = (window.lucide?.icons || {})[name] || []; return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${node.map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('')}</svg>`; };
// ex=1 : une autre lectrice inventée, pour voir le profil changer
function exempleProfil() { const book = o => ({status: 'Terminé', format: 'EPUB', ...o}), end = (m, d) => ({readingEnd: {year: '2026', month: String(m), day: String(d)}});
  const books = [...Array.from({length: 34}, (_, i) => book({title: 'F' + i, genres: ['Fantasy'], pageCount: 500, ...end([6, 7, 8, 7, 8, 12][i % 6], 1 + i % 27)})),
    ...Array.from({length: 14}, (_, i) => book({title: 'R' + i, genres: ['Romance contemporaine'], pageCount: 320, ...end(1 + (i % 12), 3)}))];
  return ANNEE.yearRecap(books, {year: 2026, catalogue: CATALOGUE}).profil; }
const PF = EX ? exempleProfil() : RECAP.profil;
const PFP = PERSONAS[PF.vitesse][PF.regularite], PFU = UNIVERS[PF.univers], PFN = PF.nuance ? NUANCES[PF.nuance.key] : '';
const pfCol = k => UNIV_COL[THEME][k === 'ombre' ? 'suspense' : k] || '#999';
const pfMerged = () => { if (PF.univers === 'suspense' || PF.univers === 'tenebres') return PF.shares; const o = PF.shares.filter(x => x.key === 'suspense' || x.key === 'tenebres'); if (o.length < 2) return PF.shares;
  return [...PF.shares.filter(x => !o.includes(x)), {key: 'ombre', pct: o.reduce((n, x) => n + x.pct, 0)}].sort((a, b) => b.pct - a.pct); };
const pfShares = () => { const top = pfMerged().filter(x => x.pct >= 4).slice(0, 4), rest = 100 - top.reduce((n, x) => n + x.pct, 0); return rest > 0 ? [...top, {key: 'autres', pct: rest}] : top; };
const pfMean = () => Math.round(PF.months.reduce((a, b) => a + b, 0) / Math.max(1, PF.months.length));
const pfRythme = () => PF.regularite === 'vagues' ? `${PF.perDay} pages par jour, par vagues : pic en ${MOIS[PF.busiest]}, creux en ${MOIS[PF.calmest]}` : `${PF.perDay} pages par jour, à peu près autant chaque mois`;
const PFCAP = () => `<p class="cap" ${e(0)}>Ton profil de lectrice</p>`;
const PFLINE = d => `<p class="line" ${e(d)}>${PF_LINES[PFP[1]]}</p>`;
const pfName = (d, cls = '') => `<h2 class="pf-n${cls}" ${e(d)}><span>${PFP[0]}</span><span>${PFU}</span></h2>${PFN ? `<p class="pf-nu" ${e(d + 120)}>${PFN}</p>` : ''}`;
const pfBar = d => `<div class="pf-bar" ${e(d)}>${pfShares().map(x => `<i style="flex:${x.pct};background:${x.key === 'autres' ? 'color-mix(in oklab, var(--pink) 18%, transparent)' : pfCol(x.key)}"></i>`).join('')}</div>
  <p class="pf-leg" ${e(d + 80)}>${pfShares().filter(x => x.key !== 'autres').map(x => `<span><i style="background:${pfCol(x.key)}"></i>${UNIV_LABEL[x.key]} ${x.pct} %</span>`).join('')}</p>`;
const pfPulse = d => { const max = Math.max(1, ...PF.months); return `<div class="pf-pulse" ${e(d)}>${PF.months.map((v, m) => `<span class="${m === PF.busiest ? 'hi' : m === PF.calmest ? 'lo' : ''}"><i style="--h:${(100 * v / max).toFixed(1)}%"></i><b>${MOIS[m][0].toUpperCase()}</b></span>`).join('')}</div>`; };

// L'emblème : le glyphe de ton univers au centre, ton rythme en anneau (vagues ou points réguliers), ta vitesse en rayons, ta nuance en petit médaillon
function pfEmblem() {
  const C = 100, waves = PF.regularite === 'vagues', amp = Math.min(7, 3 + PF.spread * 4), rays = {devorante: 36, assidue: 24, posee: 14, rare: 8}[PF.vitesse];
  const ring = waves ? `<path class="em-w" d="${Array.from({length: 241}, (_, i) => { const a = i / 240 * 2 * Math.PI, r = 78 + amp * Math.sin(12 * a); return `${i ? 'L' : 'M'}${(C + r * Math.cos(a)).toFixed(2)} ${(C + r * Math.sin(a)).toFixed(2)}`; }).join('')}Z"/>`
    : Array.from({length: 60}, (_, i) => { const a = i / 60 * 2 * Math.PI; return `<circle class="em-d" cx="${(C + 78 * Math.cos(a)).toFixed(2)}" cy="${(C + 78 * Math.sin(a)).toFixed(2)}" r="1.5"/>`; }).join('');
  const rayLines = Array.from({length: rays}, (_, i) => { const a = i / rays * 2 * Math.PI - Math.PI / 2; return `<line x1="${(C + 58 * Math.cos(a)).toFixed(2)}" y1="${(C + 58 * Math.sin(a)).toFixed(2)}" x2="${(C + 66 * Math.cos(a)).toFixed(2)}" y2="${(C + 66 * Math.sin(a)).toFixed(2)}"/>`; }).join('');
  const txt = `${PFP[0]} ${PFU} · ${RECAP.year} · `.toUpperCase();
  // médaillons au bas de l'anneau : ta façon de lire à gauche, ta nuance à droite (seule au centre s'il n'y a pas de nuance)
  const at = deg => { const a = deg * Math.PI / 180; return `--x:${(50 + 42 * Math.sin(a)).toFixed(1)}%;--y:${(50 + 42 * Math.cos(a)).toFixed(1)}%`; };
  const meds = PF.nuance ? `<span class="em-md mo" ${e(900, at(-40))}>${motifArt(PFP[1])}</span><span class="em-md nu" ${e(1050, at(40))}>${univArt(PF.nuance.key)}</span>`
    : `<span class="em-md mo" ${e(900, at(0))}>${motifArt(PFP[1])}</span>`;
  return `<div class="em ed${EDV}" ${e(120)}><svg viewBox="0 0 200 200" aria-hidden="true"><defs><path id="emp" d="M100 100m-91 0a91 91 0 1 1 182 0a91 91 0 1 1 -182 0"/></defs>
    <g class="em-t"><text><textPath href="#emp" textLength="566">${txt.repeat(Math.max(1, Math.round(70 / txt.length)))}</textPath></text></g>
    <g class="em-ring">${ring}</g><g class="em-r">${rayLines}</g><circle class="em-c" cx="100" cy="100" r="52"/></svg>
    <span class="em-g">${univArt(PF.univers)}</span>${meds}</div>`;
}
// L'agate : tes 12 mois dessinent une forme unique (plus tu lis un mois, plus elle s'étire), colorée par couches selon tes univers
function pfAgate() {
  const max = Math.max(1, ...PF.months), n = PF.months.length || 1, pts = Array.from({length: 12}, (_, m) => { const v = m < n ? PF.months[m] / max : 0, a = m / 12 * 2 * Math.PI - Math.PI / 2, r = 36 + 56 * Math.sqrt(v); return [100 + r * Math.cos(a), 100 + r * Math.sin(a)]; });
  const spline = s => { const P = pts.map(([x, y]) => [100 + (x - 100) * s, 100 + (y - 100) * s]); let d = `M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`;
    for (let i = 0; i < 12; i++) { const p0 = P[(i + 11) % 12], p1 = P[i], p2 = P[(i + 1) % 12], p3 = P[(i + 2) % 12], t = .5 / 3;
      d += `C${(p1[0] + (p2[0] - p0[0]) * t).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) * t).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) * t).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) * t).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`; }
    return d + 'Z'; };
  const layers = pfShares(); let cum = 0;
  const paths = layers.map((x, i) => { const s = Math.sqrt(Math.max(.04, 1 - cum / 100)); cum += x.pct; return `<path class="ag-l" ${e(200 + i * 160, `--s:${s.toFixed(3)}`)} d="${spline(s)}" fill="${x.key === 'autres' ? 'var(--ag-rest)' : pfCol(x.key)}"/>`; }).join('');
  const labels = Array.from({length: 12}, (_, m) => { const a = m / 12 * 2 * Math.PI - Math.PI / 2; return `<text x="${(100 + 98 * Math.cos(a)).toFixed(1)}" y="${(100 + 98 * Math.sin(a) + 3).toFixed(1)}" class="${m === PF.busiest ? 'hi' : ''}">${MOIS[m][0].toUpperCase()}</text>`; }).join('');
  return `<div class="ag" ${e(80)}><svg viewBox="-6 -6 212 212" aria-hidden="true">${labels}<g class="ag-g">${paths}</g><path class="ag-o" d="${spline(1)}"/></svg></div>`;
}
// L'aura : tes univers en halos de couleur qui se mêlent, chacun à sa taille ; ton nom posé dessus
function pfAura() { const xs = [[50, 42], [28, 66], [72, 70], [36, 26], [70, 30]];
  return `<div class="au" ${e(80)}>${pfShares().filter(x => x.key !== 'autres').map((x, i) => `<i class="au-b" style="--c:${pfCol(x.key)};--x:${xs[i][0]}%;--y:${xs[i][1]}%;--s:${(38 + 62 * Math.sqrt(x.pct / 100)).toFixed(0)}%;--t:${(9 + i * 2.3).toFixed(1)}s;--k:${i}"></i>`).join('')}<div class="au-in">${pfName(500, ' on')}</div></div>`; }

const PFPAGES = {
  1: () => `<div class="pf pf1 content">${PFCAP()}<div class="pf-mid">${pfEmblem()}${pfName(700)}
    <div class="pf-why">${pfBar(1100)}${pfPulse(1300)}<p class="pf-ry" ${e(1400)}>${pfRythme()}</p></div></div>${PFLINE(1900)}</div>`,
  2: () => `<div class="pf pf2 content">${PFCAP()}<div class="pf-mid">${pfAgate()}${pfName(1100)}
    <div class="pf-why"><p class="pf-leg big" ${e(1400)}>${pfShares().filter(x => x.key !== 'autres').map(x => `<span><i style="background:${pfCol(x.key)}"></i>${UNIV_LABEL[x.key]} ${x.pct} %</span>`).join('')}</p><p class="pf-ry" ${e(1500)}>${pfRythme()}</p></div></div>${PFLINE(1900)}</div>`,
  3: () => `<div class="pf pf3 content">${PFCAP()}<div class="pf-mid">${pfAura()}
    <div class="pf-why">${pfBar(1000)}${pfPulse(1200)}<p class="pf-ry" ${e(1300)}>${pfRythme()}</p></div></div>${PFLINE(1800)}</div>`,
};


// ─── Page 13 · Ta carte récap : toute l'année sur une page, à partager (RCV = 1 le palmarès, 2 l'affiche, 3 le fil) ───
const RCD = (() => { const R = RECAP, m = R.mangas, s0 = m.series[0];
  return {books: R.mur.total, romans: R.mur.romans, tomes: R.mur.tomes, pages: R.fil.pages + (m.pages || 0), hearts: R.coeurs.count,
    goal: R.fleur.goal, done: R.fleur.done, month: R.mois.record ? R.mois.record.label : '', monthN: R.mois.count,
    genres: R.genres.map(g => g.name), author: R.autrice ? R.autrice.name : '', authorN: R.autrice ? R.autrice.count : 0,
    sagas: R.sagas.length, serie: s0 ? s0.name : '', serieN: s0 ? s0.count : 0,
    covers: R.mur.books.map(COVER_OF).filter(Boolean),
    hcovers: R.coeurs.books.map(COVER_OF).filter(Boolean).length ? R.coeurs.books.map(COVER_OF).filter(Boolean) : R.coeurs.books.map(cvSrc)}; })();
const RC_PREV = (() => { try { return ANNEE.yearRecap(BOOKS, {year: RECAP.year - 1, isManga: IS_MANGA, today: TODAY}).mur.total > 0 ? RECAP.year - 1 : 0; } catch { return 0; } })();
const rcCap = s => s.charAt(0).toUpperCase() + s.slice(1);
const rcMots = n => n === 100 ? 'cent' : n > 100 && n < 200 ? 'cent ' + enLettres(n - 100) : n < 100 ? enLettres(n) : fmt(n);
const RC_LINE = d => `<p class="line rc-line" ${e(d)}>Une année entière entre les pages.<br><em>Rendez-vous en ${RECAP.year + 1}.</em></p>`;
const RC_CAP = () => `<p class="cap" ${e(0)}>Ta carte de lectrice ${RECAP.year}</p>`;
const rcAct = d => `<div class="rc-act" ${e(d)}><span class="rc-b1">${lucideSvg('Share')}Partager</span>${RC_PREV ? `<span class="rc-b2">${lucideSvg('History')}Revoir ${RC_PREV}</span>` : ''}</div>`;
// le sceau : le dessin de ton univers sur le disque de la page (le même que l'emblème de la page 12)
const rcSeal = (cls, d) => `<span class="rc-seal ${cls}" ${e(d)}>${univArt(PF.univers)}</span>`;
const rcName = () => `<span>${PFP[0]}</span> <em>${PFU}</em>`;
const RC_FORTS = () => [[RCD.author && "Autrice de l'année", RCD.author, RCD.authorN + ' romans'], [RCD.serie && "Série de l'année", RCD.serie, RCD.serieN + ' tomes'],
  [RCD.month && 'Mois record', rcCap(RCD.month), RCD.monthN + ' romans'], [RCD.goal && 'Objectif', `${RCD.done} sur ${RCD.goal}`, 'romans promis'],
  [RCD.sagas && 'Sagas terminées', String(RCD.sagas), RCD.sagas > 1 ? 'bouclées' : 'bouclée']].filter(x => x[0]);

const RCPAGES = {
  // 1 · Le palmarès : ton profil en tête, trois grands chiffres, tes genres et tes temps forts en deux colonnes, tes coups de cœur en bas
  1: () => `<div class="rc rc1 content">${RC_CAP()}
    <div class="r1-head">${rcSeal('r1-seal', 160)}<div class="r1-who"><p class="r1-k" ${e(260)}>${D.name} · ${RECAP.year}</p><h2 class="r1-n" ${e(320)}>${rcName()}</h2>${PFN ? `<p class="r1-nu" ${e(380)}>${PFN}</p>` : ''}</div></div>
    <div class="r1-big">${[[RCD.books, 'livres lus'], [RCD.pages, 'pages tournées'], [RCD.hearts, 'coups de cœur']].map(([n, l], i) => `<p ${e(520 + i * 110)}><b data-count="${n}">${fmt(n)}</b><span>${l}</span></p>`).join('')}</div>
    <div class="r1-cols"><div><p class="r1-h" ${e(860)}>Tes genres en tête</p><ol>${RCD.genres.map((g, i) => `<li ${e(920 + i * 70)}><i>${i + 1}</i><span>${g}</span></li>`).join('')}</ol></div>
      <div><p class="r1-h" ${e(900)}>Tes temps forts</p><dl>${RC_FORTS().map(([k, v, s], i) => `<div ${e(960 + i * 70)}><dt>${k}</dt><dd>${v}<small>${s}</small></dd></div>`).join('')}</dl></div></div>
    ${!RCD.hcovers.length ? '' : `<div class="r1-cvs" ${e(1300)}><p class="r1-h">Tes coups de cœur</p><div class="r1-row">${RCD.hcovers.slice(0, 9).map((src, i) => `<div class="cv book" ${e(1360 + i * 60, `--i:${i};--ty:${(Math.abs(i - 4) * .5).toFixed(1)}cqw`)}><img src="${src}" alt=""></div>`).join('')}</div></div>`}
    ${RC_LINE(1800)}${rcAct(2100)}</div>`,

  // 2 · L'affiche : « 20 26 » en géant, rempli de toutes tes couvertures de l'année ; ton profil en sceau, tes chiffres en générique d'affiche
  2: () => { const W = 860, H = 900, cw = 104, ch = 156, cols = 12, rows = 9, list = RCD.covers.length ? RCD.covers : ['covers/r1.jpg'];
    const imgs = Array.from({length: cols * rows}, (_, k) => { const c = k % cols, r = Math.floor(k / cols), x = -190 + c * (cw + 2) + (r % 2) * 53, y = -150 + r * (ch + 2);
      return `<image href="${list[k % list.length]}" x="${x}" y="${y}" width="${cw}" height="${ch}" preserveAspectRatio="xMidYMid slice" class="r2-i" style="--k:${(k * 37) % (cols * rows)}"/>`; }).join('');
    const digits = cls => `<text x="${W / 2}" y="420" text-anchor="middle" class="${cls}">${String(RECAP.year).slice(0, 2)}</text><text x="${W / 2}" y="${H - 18}" text-anchor="middle" class="${cls}">${String(RECAP.year).slice(2)}</text>`;
    const ring = `${PFP[0]} ${PFU} · ${RECAP.year} · `.toUpperCase();
    const bill = [[[fmt(RCD.books), 'livres'], [fmt(RCD.romans), 'romans'], [fmt(RCD.tomes), 'tomes'], [fmt(RCD.pages), 'pages']],
      [[fmt(RCD.hearts), 'coups de cœur'], RCD.goal ? [`${RCD.done} sur ${RCD.goal}`, 'promis'] : null, RCD.month ? [RCD.month, `${RCD.monthN} romans`] : null],
      [RCD.genres[0] ? ['genre en tête', RCD.genres[0], 1] : null, RCD.author ? ["autrice de l'année", RCD.author, 1] : null],
      [RCD.serie ? ["série de l'année", RCD.serie, 1] : null, RCD.sagas ? [String(RCD.sagas), 'sagas terminées'] : null]].map(l => l.filter(Boolean)).filter(l => l.length);
    return `<div class="rc rc2 content">${RC_CAP()}
    <div class="r2-poster" ${e(80)}><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><mask id="r2m" maskUnits="userSpaceOnUse" x="-60" y="-60" width="${W + 120}" height="${H + 120}">${digits('r2-d')}</mask></defs>
      <g mask="url(#r2m)"><rect width="${W}" height="${H}" class="r2-bg"/><g transform="rotate(-9 ${W / 2} ${H / 2})">${imgs}</g><rect width="${W}" height="${H}" class="r2-tint"/></g>${digits('r2-o')}</svg>
      <span class="r2-stk" ${e(1500)}><svg viewBox="0 0 100 100" aria-hidden="true"><defs><path id="r2p" d="M50 50m-42 0a42 42 0 1 1 84 0a42 42 0 1 1 -84 0"/></defs><text><textPath href="#r2p" textLength="262">${ring.repeat(Math.max(1, Math.round(44 / ring.length)))}</textPath></text></svg>${rcSeal('r2-seal', 0)}</span></div>
    <p class="r2-by" ${e(1100)}>${D.name}</p><h2 class="r2-n" ${e(1180)}>${rcName()}${PFN ? `<small>${PFN}</small>` : ''}</h2>
    <div class="r2-bill">${bill.map((l, i) => `<p ${e(1700 + i * 120)}>${l.map(([a, b, lab]) => lab ? `<span><small>${a}</small> <b>${b}</b></span>` : `<span><b>${a}</b> <small>${b}</small></span>`).join(' <i>·</i> ')}</p>`).join('')}</div>
    ${RC_LINE(2300)}${rcAct(2500)}</div>`; },

  // 3 · Le fil de l'année : le fil de la page 3 revient et relie toute l'histoire, page après page, jusqu'à ton profil
  3: () => { const stops = [[fmt(RCD.books), 'livres lus', `${RCD.romans} romans · ${RCD.tomes} tomes`], [fmt(RCD.pages), 'pages tournées'], RCD.goal ? [`${RCD.done} sur ${RCD.goal}`, 'romans promis'] : null,
      RCD.month ? [rcCap(RCD.month), 'ton mois record', `${RCD.monthN} romans`] : null, [fmt(RCD.hearts), 'coups de cœur'], RCD.genres[0] ? [RCD.genres[0], 'ton genre en tête'] : null,
      RCD.author ? [RCD.author, "ton autrice de l'année", `${RCD.authorN} romans`] : null, RCD.sagas ? [String(RCD.sagas), 'sagas terminées'] : null,
      RCD.serie ? [RCD.serie, "ta série de l'année", `${RCD.serieN} tomes`] : null].filter(Boolean);
    const n = stops.length, X = t => 50 + 9 * Math.sin(t * Math.PI * 2.5), path = Array.from({length: 121}, (_, i) => { const t = i / 120; return `${i ? 'L' : 'M'}${X(t).toFixed(2)} ${(t * 100).toFixed(2)}`; }).join('');
    const ts = stops.map((_, i) => (i + .5) / n);
    return `<div class="rc rc3 content">${RC_CAP()}
    <div class="r3-map"><svg class="r3-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="r3g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--r3a)"/><stop offset="1" stop-color="var(--acc)"/></linearGradient></defs>
      <path d="${path}" class="r3-p" pathLength="1"/></svg>
      ${stops.map(([v, l, s], i) => { const t = ts[i], left = i % 2 === 0, d = 300 + Math.round(t * 3200);
        return `<i class="r3-star" ${e(d, `left:${X(t).toFixed(2)}%;top:${(t * 100).toFixed(2)}%`)}>${STAR}</i><div class="r3-s ${left ? 'l' : 'r'}" ${e(d + 120, `--x:${X(t).toFixed(2)}%;top:${(t * 100).toFixed(2)}%`)}><b>${v}</b><span>${l}</span>${s ? `<small>${s}</small>` : ''}</div>`; }).join('')}</div>
    <div class="r3-end">${rcSeal('r3-seal', 3600)}<div><h2 class="r3-n" ${e(3750)}>${rcName()}</h2>${PFN ? `<p class="r3-nu" ${e(3850)}>${PFN}</p>` : ''}</div></div>
    ${rcAct(4200)}</div>`; },
};

const e = (d, extra = '') => `data-e style="--d:${d}ms;${extra}"`;
const PAGES = [
  () => `<div class="p0 content">
    <p class="cap" ${e(0)}>${D.name}, ton année de lecture</p>
    <p class="giant"><span ${e(60, '--y:70px')}>${String(RECAP.year).slice(0, 2)}</span><span ${e(170, '--y:70px')}>${String(RECAP.year).slice(2)}</span></p>
    <p class="line" ${e(420)}>Tu as dit « encore un chapitre »<br>plus souvent que tu ne le crois.<br><em>On a compté.</em></p>
    <p class="hint" ${e(700)}>Touche pour commencer</p></div>`,
  () => P3 ? P3PAGES[P3]() : `<div class="p1 content">
    <p class="cap" ${e(0)}>Cette année, tu as lu</p>
    <div class="hero"><p class="giant" ${e(60, '--y:80px')} data-count="${D.books}">${D.books}</p><p class="unit" ${e(200)}>livres</p></div>
    <p class="chip" ${e(320)}><b data-count="${D.pages}">${fmt(D.pages)}</b> pages tournées</p>
    <p class="line" ${e(460)}>Empilés, ils montent à ${D.cm} cm.<br><em>L'étagère du haut tremble déjà.</em></p>
    <div class="spines">${[[7, 30, 'acc'], [5.5, 38, 'shape'], [7.5, 26, 'pink'], [8.5, 40, 'acc'], [6, 33, 'shape'], [7.5, 36, 'pink'], [5.5, 28, 'acc'], [8, 35, 'shape'], [6.5, 24, 'pink']].map(([w, h, c], i) => `<i ${e(520 + [0, 45, 85, 120, 150, 175, 195, 210, 220][i], `--w:${w}cqw;--h:${h}cqw;--c:var(--${c})`)}></i>`).join('')}</div></div>`,
  () => `<div class="p2 content">
    <p class="cap" ${e(0)}>Tes genres en tête</p>
    <div class="bars-g">${D.genres.map(([g, n], i) => `<div class="bar-g" ${e(80 + [0, 130, 220][i], `--w:${100 * n / D.genres[0][1]}%;--c:${['var(--acc)', 'var(--pink)', 'var(--shape)'][i]};--t:${['var(--pbg)', 'var(--pbg)', 'var(--pink)'][i]}`)}><small>N° ${i + 1}</small><b>${g}</b><span>${n}</span></div>`).join('')}</div>
    <p class="line" ${e(520)}>La romantasy rafle tout :<br>deux livres sur trois.<br><em>Les royaumes magiques ont trouvé leur reine.</em></p></div>`,
  () => `<div class="p3 content">
    <p class="cap" ${e(0)}>Ton année en un titre</p>
    <div class="card" ${e(80)}>
      <p class="cap"><span>N° ${D.year}</span><span>${D.name}</span></p>
      <h2>Amoureuse<br><em>des vilains</em></h2>
      <div class="chips">${D.tags.map(t => `<span>${t}</span>`).join('')}</div>
      <div class="stats">${D.stats.map(([n, t]) => `<div><b>${n}</b><small>${t}</small></div>`).join('')}</div>
    </div>
    <p class="line" ${e(560)}>Tu tombes amoureuse lentement,<br><em>et toujours du mauvais côté.</em></p></div>`,
  // 4 · Objectif, version « L'anneau »
  () => { const v = Math.round(100 * D.books / D.goal); return `<div class="po content">
    <p class="cap" ${e(0)}>Ton objectif ${D.year}</p>
    <div class="ring" ${e(40, '--enter:pop;--y:30px')}><svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="44"/><circle class="val" ${e(180, `--v:${v * 2.765}`)} cx="50" cy="50" r="44" pathLength="276.5"/></svg>
      <div class="in"><p class="giant" data-count="${D.books}">${D.books}</p><small>sur ${D.goal} livres</small></div></div>
    <div class="duo"><span class="chip" ${e(420)}>Rempli à ${v} %</span><span class="chip ghost" ${e(480)}>Encore ${D.goal - D.books} livres</span></div>
    <p class="line" ${e(620)}>Le reste dort dans ta pile.<br><em>Il n'attend qu'un signe de toi.</em></p></div>`; },
  // 5 · Objectif, version « L'étagère »
  () => { const cols = ['acc', 'pink', 'shape']; const hs = [70, 86, 62, 92, 76, 66, 88, 72, 80, 64]; let k = 0;
    const rows = [0, 1, 2].map(r => `<div class="row">${Array.from({length: 10}, (_, c) => { const n = r * 10 + c, full = n < D.books, h = hs[(n * 7) % 10];
      const d = full ? 200 + n * 55 : 700 + (n - D.books) * 12; return `<i class="slot${full ? '' : ' empty'}" ${e(d, `--h:${h}%;--c:var(--${cols[n % 3]})`)}></i>`; }).join('')}</div>`).join('');
    return `<div class="po content">
    <p class="cap" ${e(0)}>Ton objectif ${D.year}</p>
    <div class="score"><p class="giant" ${e(60, '--y:60px')} data-count="${D.books}">${D.books}</p><em ${e(160)}>sur ${D.goal} livres</em></div>
    <div class="shelf">${rows}</div>
    <p class="line" ${e(900)}>${D.goal - D.books} places libres sur l'étagère.<br><em>Ta pile a déjà des idées.</em></p></div>`; },
  // 6 · Objectif : nouvelles versions (P4) ou l'ancien ticket
  () => P4 ? P4PAGES[P4]() : (() => { const v = Math.round(100 * D.books / D.goal); const bars = Array.from({length: 34}, (_, i) => `<i style="--w:${[.4, .8, .3, 1.1, .5, .3, .9, .4][(i * 5) % 8]}cqw"></i>`).join('');
    return `<div class="po content">
    <p class="cap" ${e(0)}>Ton objectif ${D.year}</p>
    <div class="ticket" ${e(80)}>
      <h3>Entre les pages</h3><p class="no">Ticket n° ${D.year} · ${D.name}</p>
      <p class="l" ${e(700)}><span>Objectif</span><i></i><b>${D.goal} livres</b></p>
      <p class="l" ${e(780)}><span>Livres lus</span><i></i><b>${D.books}</b></p>
      <p class="l" ${e(860)}><span>Encore à lire</span><i></i><b>${D.goal - D.books}</b></p>
      <p class="l" ${e(940)}><span>Jours restants</span><i></i><b>${D.daysLeft}</b></p>
      <p class="l tot" ${e(1060)}><span>Rempli à</span><i></i><b>${v} %</b></p>
      <p class="bye">Merci de ta lecture,<br>à l'année prochaine ✦</p>
      <div class="code">${bars}</div>
    </div>
    <p class="line" ${e(1300, 'text-align:center')}>Le compte n'y est pas encore.<br><em>Il reste ${D.daysLeft} jours pour le changer.</em></p></div>`; })(),
  // 7 · Mosaïque, version « Le mur qui défile » (travaillée) : chaque colonne fait défiler ses propres livres, les 21 passent
  () => { const n = 5, cols = Array.from({length: n}, (_, c) => COVERS.filter((_, i) => i % n === c));
    const html = cols.map((list, c) => `<div class="colw" ${e(40 + [0, 160, 70, 230, 120][c], `--from:${c % 2 ? '-' : ''}50cqh`)}><div class="col" style="--dur:${[30, 24, 34, 27, 31][c]}s;--dirn:${c % 2 ? 'reverse' : 'normal'}">${list.concat(list, list).map(x => cover(x)).join('')}</div></div>`).join('');
    const N = COVERS.length;
    // Le bas de la page : 1 la carte (actuelle), 2 les étiquettes collées, 3 le bandeau, 4 la vitre
    const BOTTOM = {
      1: () => `<div class="sheet" ${e(700)}>
      <div class="count2"><span class="giant" data-count="${N}">${N}</span><p><b>livres lus</b><small>${ROMANS} romans · ${TOMES} tomes</small></p></div>
      <p class="line" ${e(1000)}>Autant de portes.<br><em>Tu les as toutes poussées.</em></p>
    </div>`,
      2: () => `<div class="stk">
      <div class="stk-top">
        <div class="stk-tags"><span class="stk-tag" ${e(960, '--r:-4deg')}>${ROMANS} romans</span><span class="stk-tag" ${e(1040, '--r:3deg')}>${TOMES} tomes</span></div>
        <div class="stk-round" ${e(700)}><span class="giant" data-count="${N}">${N}</span><b>livres lus</b></div>
      </div>
      <p class="stk-line"><span class="strip" ${e(1160, '--r:-1.5deg')}>Autant de portes.</span><span class="strip" ${e(1240, '--r:1deg')}><em>Tu les as toutes poussées.</em></span></p>
    </div>`,
      3: () => `<div class="band" ${e(650)}>
      <div class="count2"><span class="giant" data-count="${N}">${N}</span><p><b>livres lus</b><small>${ROMANS} romans · ${TOMES} tomes</small></p></div>
      <p class="line" ${e(1080)}>Autant de portes.<br><em>Tu les as toutes poussées.</em></p>
    </div>`,
      // 5 · Le chiffre ouvert : le 21 est découpé dans le papier, le mur continue de défiler à travers
      5: () => holeBlock({h: 94, fs: 72, x: 55, base: 62.5, sw: 2.6, side: [61, 39], line: [70, 6.8]}),
      // 8 · Le chiffre ouvert, un peu plus bas
      8: () => holeBlock({h: 82, fs: 62, x: 48.5, base: 54.2, sw: 2.6, side: [54.5, 32.5], line: [60.7, 6.2]}),
      // 9 · Le chiffre ouvert, bien plus bas : la phrase sur une ligne
      9: () => holeBlock({h: 64, fs: 50, x: 40.7, base: 44.3, sw: 2.3, side: [46, 23.6], line: [50.4, 5.7], one: true, small: true}),
      // 6 · La page du livre : une page qui tombe sur le mur, le 21 en lettrine
      6: () => `<div class="leaf" ${e(560)}>
      <div class="leaf-in">
        <p class="leaf-head" ${e(1300)}>Tes couvertures</p>
        <p class="leaf-body" ${e(1360)}><span class="leaf-drop" data-count="${N}">${N}</span>livres lus cette année : ${enLettres(ROMANS)} romans et ${enLettres(TOMES)} tomes. Autant de portes. <em>Tu les as toutes poussées.</em></p>
        <p class="leaf-folio" ${e(1540)}>2</p>
        <i class="leaf-shade" ${e(560)}></i>
      </div>
      <i class="leaf-ear"></i>
    </div>`,
      // 7 · Les portes : deux de tes couvertures s'ouvrent comme des portes qu'on pousse
      7: () => { const L = COVERS.find(c => c.id === 'r7'), R = COVERS.find(c => c.id === 'r9');
        return `<div class="door" ${e(500)}>
      <div class="door-room">
        <span class="door-glow" ${e(1150)}></span>
        <p class="door-n" ${e(1250)}><span class="giant" data-count="${N}">${N}</span></p>
        <b ${e(1330)}>livres lus</b>
        <small ${e(1400)}>${ROMANS} romans · ${TOMES} tomes</small>
        <p class="line" ${e(1520)}>Autant de portes.<br><em>Tu les as toutes poussées.</em></p>
      </div>
      <div class="door-leaf l" ${e(950)}><img src="${L.img}" alt="" draggable="false"><i class="door-knob"></i><i class="door-dim" ${e(950)}></i></div>
      <div class="door-leaf r" ${e(1010)}><img src="${R.img}" alt="" draggable="false"><i class="door-knob"></i><i class="door-dim" ${e(1010)}></i></div>
    </div>`; },
      4: () => `<div class="glass" ${e(650)}>
      <div class="gl-row"><span class="giant" data-count="${N}">${N}</span><div class="gl-side"><b>livres lus</b><span><i></i>${ROMANS} romans</span><span><i></i>${TOMES} tomes</span></div></div>
      <p class="line" ${e(1050)}>Autant de portes.<br><em>Tu les as toutes poussées.</em></p>
    </div>`,
    };
    return `<div class="pm pm2 content">
    <div class="wall2">${html}</div><div class="shade"></div>
    ${BOTTOM[BAS]()}</div>`; },
  // 8 · Mosaïque, version « La pluie de couvertures »
  () => { const n = 30, list = Array.from({length: n}, (_, i) => COVERS[i % COVERS.length]);
    const cells = list.map((c, i) => { const d = 140 + Math.round(1500 * (1 - Math.pow(1 - i / n, 1.8))); return cover(c, `data-e style="--d:${d}ms;--r:${[-8, 6, -4, 9, -6][i % 5]}deg;${coverVars(c)}"`); }).join('');
    return `<div class="pm content">
    <div class="grid drift">${cells}</div><div class="veil"></div>
    <p class="cap" ${e(0)}>Cette année, entre tes mains</p>
    <div class="bottom"><div class="duo"><span class="chip" ${e(1500)}>9 romans</span><span class="chip ghost" ${e(1560)}>17 tomes</span></div>
    <p class="line" ${e(1660)}>26 couvertures, 26 portes.<br><em>Tu les as toutes poussées.</em></p></div></div>`; },
  // 9 · Mosaïque, version « Le zoom »
  () => { const n = 30, list = Array.from({length: n}, (_, i) => COVERS[i % COVERS.length]);
    const cells = list.map((c, i) => { const x = i % 5, y = Math.floor(i / 5), dist = Math.hypot(x, y); return cover(c, i ? `data-e style="--d:${380 + Math.round(dist * 150)}ms;${coverVars(c)}"` : `style="${coverVars(c)}"`); }).join('');
    return `<div class="pm content">
    <div class="grid zoom">${cells}</div><div class="veil"></div>
    <p class="cap" ${e(0)}>Cette année, entre tes mains</p>
    <div class="bottom"><div class="duo"><span class="chip" ${e(1700)}>9 romans</span><span class="chip ghost" ${e(1760)}>17 tomes</span></div>
    <p class="line" ${e(1860)}>26 couvertures, 26 portes.<br><em>Tu les as toutes poussées.</em></p></div></div>`; },
  // 10 · Page 5 : ton premier et ton dernier roman (P5 = 1 serre-livres, 2 livre ouvert, 3 affiche)
  () => P5PAGES[P5](),
  // 11 · Page 6 : ton mois record (P6 = 1 calendrier, 2 colonnes, 3 sommet)
  () => P6PAGES[P6](),
  // 12 · Page 8 : tes genres en tête (P7 = 1 rayons, 2 classement, 3 bulles)
  () => P7PAGES[P7](),
  // 13 · Page 7 : tes coups de cœur, juste avant les genres (P9 = 1 le cœur, 2 le manège, 3 la guirlande)
  () => P9PAGES[P9](),
  // 14 · Page 9 : ton autrice de l'année et tes sagas terminées (P10 = 1 la page de titre, 2 le rayon, 3 l'affiche)
  () => P10PAGES[P10](),
  // 15 · Page 10 : tes mangas (MGV = 1 l'étagère, 2 le sceau, 3 la planche ; ex=1 exemple à plusieurs séries)
  () => MGPAGES[MGV](),
  // 16 · Page 11 : ta série de l'année et tes séries bouclées (SRV = 1 l'éventail, 2 la collection, 3 la cascade ; ex=1 exemple d'une série en cours)
  () => SRPAGES[SRV](),
  // 17 · Page 12 : ton profil de lectrice
  () => PFPAGES[PFV](),
  // 18 · Page 13 : ta carte récap (RCV = 1 le palmarès, 2 l'affiche, 3 le fil)
  () => RCPAGES[RCV]()
];

const bars = R.getElementById('bars');
bars.innerHTML = ORDER.map(() => '<i></i>').join('');
const setBars = i => [...bars.children].forEach((b, k) => b.style.setProperty('--f', k <= ORDER.indexOf(i) ? 1 : 0));
function paint(target, i) {
  const [bg, ink, acc, shape] = COL[THEME][i];
  target.style.setProperty('--pbg', bg); target.style.setProperty('--pink', ink); target.style.setProperty('--acc', acc); target.style.setProperty('--shape', shape);
  target.style.setProperty('--acc2', THEME === 'light' ? '#f4b7c8' : acc);
}
function themeStage(i) {
  const [bg, ink] = COL[THEME][i];
  stage.style.setProperty('--ink', ink);
  if (T === 2) { stage.style.setProperty('--sbg', bg); story.style.setProperty('--sbg-full', bg); paint(shapesEl, i); }
  story.style.setProperty('--amb', shade(bg, THEME === 'light' ? -.12 : -.35));
}
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(Math.max(0, Math.min(255, v + v * k))).toString(16).padStart(2, '0')).join(''); }
function moveShapes(i, first) {
  if (first) { shapesEl.innerHTML = shapeHTML(i, true); shapesEl.querySelectorAll('[data-e]').forEach(n => n.style.setProperty('--d', (parseFloat(n.style.getPropertyValue('--d')) || 0) + 80 + 'ms')); shapesEl.classList.add('go'); return; }
  [...shapesEl.children].forEach((s, k) => { const [w, x, y, r] = SH[i][k]; s.style.setProperty('--w', w + 'cqw'); s.style.setProperty('--x', x + 'cqw'); s.style.setProperty('--y', y + 'cqh'); if (k === 2) s.querySelector('svg').style.transform = `rotate(${r}deg)`; });
}
let index = -1, current = null;
function build(i) {
  const page = document.createElement('section');
  page.className = 'page';
  page.innerHTML = (T === 2 ? '' : shapeHTML(i, true)) + PAGES[i]();
  paint(page, i);
  return page;
}
function start(page, delay) {
  page.classList.add('go');
  page.querySelectorAll('[data-e]').forEach(n => n.style.setProperty('--d', (parseFloat(n.style.getPropertyValue('--d')) || 0) + delay + 'ms'));
  page.querySelectorAll('[data-count]').forEach(n => { const host = n.closest('[data-e]'); countUp(n, +n.dataset.count, 1300, clock() + (parseFloat(host?.style.getPropertyValue('--d')) || delay) + 60); });
  page.querySelectorAll('[data-phase]').forEach(n => { const k = +n.dataset.phase, host = n.closest('[data-e]'), set = v => n.setAttribute('d', crescent(v)); set(0);
    tweens.push({fn: p => set(k * p), ease: p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2, dur: 2200, at: clock() + (parseFloat(host?.style.getPropertyValue('--d')) || delay) + 500}); });
}
// La partie éclairée de la lune pour une fraction k (0 nouvelle lune, 1 pleine lune), dans un carré 100 × 100
function crescent(k) { const r = 46, rx = (r * Math.abs(1 - 2 * k)).toFixed(2);
  return `M50 4A${r} ${r} 0 0 1 50 96A${rx} ${r} 0 0 ${k > .5 ? 1 : 0} 50 4Z`; }
// L'ancien contenu part vite, vers le haut ; il ne se met jamais en travers du nouveau.
function exitContent(old, dir) {
  for (const n of old.querySelectorAll('.content > *')) n.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: `translateY(${-dir * 3}cqh)`}], {duration: 240, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'both'});
}
function show(n, dir = 1, tap = null) {
  if (n < 0 || n >= ORDER.length || n === index) return;
  const i = ORDER[n];
  const old = current, page = build(i), first = index === -1;
  index = n; current = page; setBars(i); themeStage(i);
  if (T === 2) moveShapes(i, first);
  pagesEl.append(page);
  prepFil(page); prepCst(page); prepBrc(page); prepTl6(page);
  if (first) { start(page, 80); return; }
  const opts = {fill: 'both'};
  if (T === 1) {
    // 1 · Le rond qui s'ouvre depuis le doigt ; l'ancienne page recule.
    const [x, y] = tap || [80, 56];
    exitContent(old, dir);
    page.animate([{clipPath: `circle(0% at ${x}% ${y}%)`}, {clipPath: `circle(150% at ${x}% ${y}%)`}], {duration: 760, easing: 'cubic-bezier(.65,0,.35,1)', delay: 80, ...opts}).finished.then(() => old.remove(), () => {});
    old.animate([{transform: 'none'}, {transform: 'scale(.94)'}], {duration: 840, easing: 'cubic-bezier(.65,0,.35,1)', ...opts});
    start(page, 380);
  } else if (T === 2) {
    // 2 · Les formes voyagent vers leur nouvelle place, la couleur coule, les mots changent.
    // De la mosaïque aux chiffres : tes romans quittent le mur et deviennent les dos de livres.
    if (dir > 0 && old.querySelector('.pm') && page.querySelector('.spines, [data-fly]')) flyToSpines(old, page);
    exitContent(old, dir);
    Promise.all(old.getAnimations({subtree: true}).filter(x => isFinite(x.effect?.getComputedTiming?.().endTime ?? Infinity)).map(x => x.finished.catch(() => {}))).then(() => old.remove());
    start(page, 260);
  } else {
    // 3 · L'affiche suivante monte par-dessus, l'ancienne s'efface vers le haut.
    exitContent(old, dir);
    const t = {duration: 720, easing: 'cubic-bezier(.32,.72,0,1)', ...opts};
    if (dir > 0) {
      page.animate([{transform: 'translateY(100%)'}, {transform: 'none'}], t);
      old.animate([{transform: 'none'}, {transform: 'translateY(-22%) scale(.96)'}], t).finished.then(() => old.remove(), () => {});
    } else {
      pagesEl.insertBefore(page, old);
      page.animate([{transform: 'translateY(-22%) scale(.96)'}, {transform: 'none'}], t);
      old.animate([{transform: 'none'}, {transform: 'translateY(100%)'}], t).finished.then(() => old.remove(), () => {});
    }
    start(page, 300);
  }
}
let filId = 0;
// Le fil : un tracé en S passant par les arrêts. Plume : épaisseur qui varie comme une plume biseautée, dégradé violet vers rose.
// Fil d'or : un fil fin et régulier. Une perle suit la pointe du tracé ; chaque étoile et chaque info s'allument quand elle passe.
function prepBrc(page) {
  const b = page.querySelector('.brc'); if (!b) return;
  const W = b.clientWidth, H = b.clientHeight, u = W / 100, top = -6 * u, sag = Math.min(76 * u, H * .66), x0 = -4 * u, x1 = W + 4 * u;
  const yAt = x => { const t = (x - x0) / (x1 - x0); return top + sag * (1 - Math.pow(2 * t - 1, 2)); };
  const slope = x => { const t = (x - x0) / (x1 - x0); return sag * -4 * (2 * t - 1) / (x1 - x0); };
  // les maillons : un ovale de face, un trait de profil, en alternance
  let links = '', len = 0, k = 0, step = 2.15 * u, x = x0;
  while (x < x1) { const y = yAt(x), a = Math.atan(slope(x)) * 180 / Math.PI;
    links += k % 2 ? `<rect x="${(x - 1.15 * u).toFixed(1)}" y="${(y - .32 * u).toFixed(1)}" width="${(2.3 * u).toFixed(1)}" height="${(.64 * u).toFixed(1)}" rx="${(.32 * u).toFixed(1)}" transform="rotate(${a.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" class="lk e"/>`
      : `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(1.3 * u).toFixed(1)}" ry="${(.78 * u).toFixed(1)}" transform="rotate(${a.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" class="lk f"/>`;
    x += step / Math.sqrt(1 + slope(x) ** 2); k++; }
  const svg = b.querySelector('.brc-svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `<defs><linearGradient id="brg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7dc94"/><stop offset=".5" stop-color="#c9973e"/><stop offset="1" stop-color="#8a6420"/></linearGradient></defs><g class="chain" data-e>${links}</g>`;
  svg.querySelector('.chain').style.setProperty('--d', '120ms');
  const ch = [...b.querySelectorAll('.ch')], n = ch.length;
  // les breloques sont réparties à intervalles égaux le long de la chaîne, sur sa partie basse
  const S = []; let acc = 0, px = x0, py = yAt(x0); for (let q = 0; q <= 400; q++) { const xx = x0 + (x1 - x0) * q / 400, yy = yAt(xx); acc += Math.hypot(xx - px, yy - py); S.push([xx, acc]); px = xx; py = yy; }
  const at = f => { const target = acc * f; return (S.find(([, l]) => l >= target) || S[S.length - 1])[0]; };
  ch.forEach((c, i) => { const cx = at(.17 + .66 * i / (n - 1)), cy = yAt(cx), drop = i % 2 ? 11 * u : 2.4 * u;
    c.style.left = cx + 'px'; c.style.top = cy + 'px'; c.style.setProperty('--drop', drop + 'px'); c.style.setProperty('--sz', (c.classList.contains('rare') ? 13.6 : 12.2) * u + 'px');
    const d = 700 + i * 105; c.style.setProperty('--d', d + 'ms'); c.querySelector('.ch-sw').style.setProperty('--d', d + 380 + 'ms');
    c.querySelector('.ch-sw').style.setProperty('--sw', (i % 3 === 0 ? 14 : i % 3 === 1 ? -12 : 10) + 'deg'); });
}
function prepCst(page) {
  const c = page.querySelector('.cst'); if (!c) return;
  const W = c.clientWidth, H = c.clientHeight, done = +c.dataset.done, P = JSON.parse(c.dataset.pts).map(([x, y]) => [x / 100 * W, y / 100 * H]).slice(0, done);
  let d = `M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`, len = [0];
  for (let i = 1; i < P.length; i++) { const p0 = P[i - 2] || P[i - 1], p1 = P[i - 1], p2 = P[i], p3 = P[i + 1] || P[i];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1.map(v => v.toFixed(1)).join(' ')} ${c2.map(v => v.toFixed(1)).join(' ')} ${p2.map(v => v.toFixed(1)).join(' ')}`; len.push(len[i - 1] + Math.hypot(p2[0] - p1[0], p2[1] - p1[1])); }
  const svg = c.querySelector('.cst-svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `<defs><linearGradient id="cstg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0"><stop offset="0" style="stop-color:var(--acc)"/><stop offset="1" style="stop-color:var(--pink)"/></linearGradient></defs><path class="cst-line" data-e d="${d}" pathLength="1"/>`;
  const DUR = 2400, START = 400, L = len[len.length - 1] || 1;
  svg.querySelector('.cst-line').style.setProperty('--d', START + 'ms'); c.style.setProperty('--cdur', DUR + 'ms');
  c.querySelectorAll('.cst-st').forEach((st, i) => st.style.setProperty('--d', (i < done ? START + DUR * len[i] / L - 80 : START + DUR + 200 + (i - done) * 45) + 'ms'));
}
// Page 6 · le fil de l'année : la longueur du défilement dépend du nombre de mois et de romans, on la mesure une fois la page posée
function prepTl6(page) {
  const st = page.querySelector('.w4 .st6'); if (!st) return;
  const vp = st.querySelector('.tl6'), inn = st.querySelector('.tl6-in'), svg = st.querySelector('.tl6-svg');
  const VH = vp.clientHeight, W = inn.clientWidth, BEAD = Math.round(VH * .34);
  const blocks = [...inn.querySelectorAll('.mb6')], last = blocks[blocks.length - 1];
  const END = last.offsetTop + 4, H = inn.scrollHeight;
  // vitesse calme et constante, quel que soit le nombre de romans : chaque livre reste quelques secondes à l'écran (la lectrice : « plus long, qu'on voit bien les livres »)
  // (vitesse comptée pour la largeur d'un téléphone : sur tablette, où tout est plus grand, le fil dure le même temps)
  // au plus 20 secondes (la lectrice, 18 décembre : « réduis-le à 20 secondes ») ; une année plus courte garde la vitesse calme et dure moins
  const SPEED = .17 * W / 336, DUR = Math.max(3600, Math.min(20000, Math.round(END / SPEED))), START = 350;
  const x = Math.round(W * .075);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
  const id = 'tl6g' + (++filId);
  svg.innerHTML = `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${END}"><stop offset="0" style="stop-color:var(--g2)"/><stop offset="1" style="stop-color:var(--g1)"/></linearGradient></defs>
    <path class="th-off" d="M${x} 0V${H}"/><path class="th-on" d="M${x} 0V${H}" pathLength="1" stroke="url(#${id})" data-e/>`;
  inn.style.setProperty('--y0', BEAD + 'px'); inn.style.setProperty('--y1', (BEAD - END) + 'px');
  inn.setAttribute('data-e', ''); inn.style.setProperty('--d', START + 'ms'); inn.style.setProperty('--sdur', DUR + 'ms');
  const on = svg.querySelector('.th-on'); on.style.setProperty('--o1', (1 - END / H).toFixed(4)); on.style.setProperty('--d', START + 'ms'); on.style.setProperty('--sdur', DUR + 'ms');
  const bead = st.querySelector('.tl6-bead'); bead.style.left = (x - bead.offsetWidth / 2 + vp.offsetLeft) + 'px'; bead.style.top = (vp.offsetTop + BEAD - bead.offsetHeight / 2) + 'px';
  // chaque mois et chaque roman s'allume quand la perle passe dessus
  inn.querySelectorAll('.lit').forEach(n => { let y = 0, el = n; while (el && el !== inn) { y += el.offsetTop; el = el.offsetParent; }
    n.setAttribute('data-e', ''); n.style.setProperty('--d', Math.round(START + Math.max(0, Math.min(1, (y - 6) / END)) * DUR) + 'ms'); });
  // puis le fil s'efface et tout se range en colonnes
  const T = START + DUR + 350;
  st.querySelector('.tl6w').style.setProperty('--d', T + 'ms');
  page.querySelectorAll('.pb').forEach(n => { n.setAttribute('data-e', ''); n.style.setProperty('--d', T + 300 + +n.dataset.r + 'ms'); });
}
function prepFil(page) {
  const fil = page.querySelector('.fl2 .fil'); if (!fil) return;
  const W = fil.clientWidth, H = fil.clientHeight, id = 'fil' + (++filId), gold = FIL === 2;
  const P = JSON.parse(fil.dataset.nodes).map(([x, y]) => [x / 100 * W, y / 100 * H]);
  const segs = []; for (let i = 1; i < P.length; i++) { const [x1, y1] = P[i - 1], [x2, y2] = P[i], k = (y2 - y1) * (LAY === 2 ? .55 : .7); segs.push([[x1, y1], [x1, y1 + k], [x2, y2 - k], [x2, y2]]); }
  const bez = (s, t) => { const u = 1 - t; return [0, 1].map(j => u * u * u * s[0][j] + 3 * u * u * t * s[1][j] + 3 * u * t * t * s[2][j] + t * t * t * s[3][j]); };
  const pts = [], cum = [0], at = [0];
  segs.forEach((sg, si) => { for (let k = si ? 1 : 0; k <= 80; k++) { const p = bez(sg, k / 80); if (pts.length) cum.push(cum[cum.length - 1] + Math.hypot(p[0] - pts[pts.length - 1][0], p[1] - pts[pts.length - 1][1])); pts.push(p); } at.push(cum[cum.length - 1]); });
  const L = cum[cum.length - 1], u = W / 100, nib = -38 * Math.PI / 180, wmin = gold ? .32 * u : .26 * u, wmax = gold ? .42 * u : 1.25 * u;
  const L1 = [], R1 = [];
  pts.forEach((p, k) => { const a = pts[Math.min(k + 1, pts.length - 1)], b = pts[Math.max(k - 1, 0)], th = Math.atan2(a[1] - b[1], a[0] - b[0]);
    const taper = Math.min(1, cum[k] / (6 * u), (L - cum[k]) / (6 * u)) * .7 + .3, w = (wmin + (wmax - wmin) * Math.abs(Math.sin(th - nib))) * taper / 2;
    const nx = -Math.sin(th), ny = Math.cos(th); L1.push([p[0] + nx * w, p[1] + ny * w]); R1.push([p[0] - nx * w, p[1] - ny * w]); });
  const f = v => v.toFixed(1), ribbon = 'M' + L1.map(q => f(q[0]) + ' ' + f(q[1])).join('L') + 'L' + R1.reverse().map(q => f(q[0]) + ' ' + f(q[1])).join('L') + 'Z';
  const center = 'M' + segs.map((sg, i) => (i ? '' : f(sg[0][0]) + ' ' + f(sg[0][1])) + 'C' + sg.slice(1).map(q => f(q[0]) + ' ' + f(q[1])).join(' ')).join('');
  const svg = fil.querySelector('.fil-svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `<defs><linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}">${gold ? '<stop offset="0" style="stop-color:var(--gold1)"/><stop offset="1" style="stop-color:var(--gold2)"/>' : '<stop offset="0" style="stop-color:var(--acc)"/><stop offset="1" style="stop-color:var(--hrt)"/>'}</linearGradient>
    <mask id="${id}m" maskUnits="userSpaceOnUse" x="-20" y="-20" width="${W + 40}" height="${H + 40}"><path class="fil-m" data-e d="${center}" pathLength="1"/></mask></defs>
    <path d="${ribbon}" fill="url(#${id}g)" mask="url(#${id}m)"/>`;
  const DUR = 4400, START = 300, ease = t => { // même courbe que le tracé : cubic-bezier(.45,0,.4,1), inversée par échantillonnage
    const bx = s => 3 * (1 - s) * (1 - s) * s * .45 + 3 * (1 - s) * s * s * .4 + s * s * s, by = s => 3 * (1 - s) * s * s + s * s * s;
    let lo = 0, hi = 1; for (let n = 0; n < 30; n++) { const m = (lo + hi) / 2; by(m) < t ? lo = m : hi = m; } return bx((lo + hi) / 2); };
  fil.style.setProperty('--fdur', DUR + 'ms');
  svg.querySelector('.fil-m').style.setProperty('--d', START + 'ms');
  const bead = fil.querySelector('.fil-bead'); bead.style.offsetPath = `path('${center}')`; bead.style.setProperty('--d', START + 'ms');
  const stars = fil.querySelectorAll('.fil-star'), its = fil.querySelectorAll('.fil-it');
  at.forEach((len, i) => { const t = Math.round(START + DUR * ease(len / L)); stars[i].style.setProperty('--d', Math.max(0, t - 120) + 'ms'); its[i].style.setProperty('--d', t + 'ms'); });
}
function flyToSpines(old, page) {
  const st = stage.getBoundingClientRect(), tilt = old.querySelector('.wall2') ? -7 : old.querySelector('.wall') ? -8 : 0, rotated = tilt !== 0;
  const flyT = [...page.querySelectorAll('[data-fly]')], spines = flyT.length ? flyT : [...page.querySelectorAll('.spines i')], keepCover = !!page.querySelector('.fan');
  COVERS.filter(c => c.k === 'r').forEach((c, k) => {
    const target = flyT.length ? flyT.find(t => t.dataset.fly === c.id) : spines[k];
    let best = null, bd = Infinity;
    for (const el of old.querySelectorAll(`.cv[data-id="${c.id}"]`)) {
      const r = el.getBoundingClientRect(), cx = r.left + r.width / 2 - st.left, cy = r.top + r.height / 2 - st.top;
      const d = Math.hypot(cx - st.width / 2, cy - st.height * .45);
      if (d < bd) { bd = d; best = {el, cx, cy, w: rotated ? el.offsetWidth : r.width, h: rotated ? el.offsetHeight : r.height}; }
    }
    if (!best || !target) return;
    const t = (target.querySelector('.fcard-in') || target).getBoundingClientRect(), tx = t.left - st.left + t.width / 2, ty = t.top - st.top + t.height / 2;
    const tw = flyT.length ? target.offsetWidth : t.width, th = flyT.length ? target.offsetHeight : t.height, trot = +(target.dataset.rot || 0);
    const clone = best.el.cloneNode(true);
    clone.classList.add('fly'); clone.removeAttribute('data-e');
    clone.style.cssText = `${coverVars(c)};--fs:${getComputedStyle(best.el).fontSize};width:${best.w}px;height:${best.h}px;--sp:${getComputedStyle(target).backgroundColor}`;
    if (!keepCover) clone.insertAdjacentHTML('beforeend', '<span class="tint"></span>');
    else clone.style.zIndex = 6 + (+getComputedStyle(target).zIndex || 0);
    stage.append(clone);
    best.el.style.visibility = 'hidden';
    const delay = k * 55, dur = 1050, swap = keepCover ? 8 * 55 + dur : delay + dur;
    clone.animate([{transform: `translate(${best.cx - best.w / 2}px, ${best.cy - best.h / 2}px) rotate(${tilt}deg)`, borderRadius: '1.2cqw'},
      {transform: `translate(${tx - best.w / 2}px, ${ty - best.h / 2}px) rotate(${trot}deg) scale(${tw / best.w}, ${th / best.h})`, borderRadius: keepCover ? '1.2cqw' : '1.4cqw 1.4cqw .6cqw .6cqw'}],
      {duration: dur, delay, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'both'});
    if (!keepCover) {
      clone.querySelector('.tint').animate([{opacity: 0}, {opacity: 0, offset: .3}, {opacity: 1}], {duration: dur, delay, easing: 'ease', fill: 'both'});
      [...clone.children].filter(n => !n.classList.contains('tint')).forEach(n => n.animate([{opacity: 1}, {opacity: 0}], {duration: 300, delay: delay + 150, fill: 'both'}));
    }
    clone.animate([{opacity: 1}, {opacity: 0}], {duration: 160, delay: swap, fill: 'forwards'}).finished.then(() => clone.remove(), () => {});
    // le vrai dos de livre apparaît à l'arrivée
    target.style.setProperty('--enter', 'fade'); target.style.setProperty('--dur', '160ms');
    target.style.setProperty('--d', `${swap - 260 - 40}ms`);
  });
}
const pos = ev => { const r = stage.getBoundingClientRect(); return [((ev.clientX - r.left) / r.width * 100).toFixed(1), ((ev.clientY - r.top) / r.height * 100).toFixed(1)]; };
R.getElementById('next').addEventListener('click', ev => show(index + 1, 1, pos(ev)));
R.getElementById('prev').addEventListener('click', ev => show(index - 1, -1, pos(ev)));
R.getElementById('anext').addEventListener('click', () => show(index + 1, 1));
R.getElementById('aprev').addEventListener('click', () => show(index - 1, -1));
ON(window, 'keydown', ev => { if (xsOpenNow()) return; if (ev.key === 'ArrowRight') show(index + 1, 1); if (ev.key === 'ArrowLeft') show(index - 1, -1); if (ev.key === 'Escape') CLOSE(); });
// Fermer l'histoire : la croix du haut
R.querySelector('.top .close').addEventListener('click', () => CLOSE());

// ─── Partage ─────────────────────────────────────────────────────────────────────────────────
// sh = 1 « page par page » : un bouton sur chaque page ouvre le volet avec l'image de cette page.
// sh = 2 « tout à la fin » : le bouton « Partager » sous la carte ouvre le volet avec toutes les pages, à choisir.
// sh = 3 « les deux » (choix de la lectrice, 19 décembre) : le bouton sur chaque page, et le choix des pages sous la carte.
//   Sur la carte, pas de bouton en haut : le « Partager » sous la carte suffit (choix B de la lectrice, 19 décembre) ; shc = 1 le garde.
// xh = la ligne du haut de l'image : 1 comme l'histoire (barres), 2 la ligne (deux bouts), 3 au centre, 4 = 1 et 3 (choix de la lectrice).
// Chaque image : la page posée dans un cadre story (9:16) hors de l'écran, tout à sa place finale, en 1080 × 1920.
const SHV = +(q.get('sh') ?? 0);
const PAGE_NAME = {0: "L'ouverture", 7: 'Tes couvertures', 1: 'Ton fil de lecture', 6: "Ta fleur de l'année", 10: "D'un bout à l'autre", 11: 'Mois par mois', 13: 'Tes coups de cœur', 12: 'Tes genres en tête', 14: 'Celle que tu as le plus lue', 15: 'Ton année en mangas', 16: "Ta collection de l'année", 17: 'Ton profil de lectrice', 18: 'Ta carte de lectrice'};
const XW = 405, XH = 720, XSCALE = 1080 / XW;
const shots = new Map();
let shotQueue = Promise.resolve();
const pageNo = i => ORDER.indexOf(i) + 1;
function pageShot(i) {
  if (!shots.has(i)) { const job = shotQueue.then(() => renderShot(i)); shotQueue = job.catch(() => {}); shots.set(i, job); }
  return shots.get(i);
}
const XH_V = +(q.get('xh') ?? 4);  // 4 validé par la lectrice le 19 décembre (« Je valide »)
// La ligne du haut de l'image, à la place des barres et de la croix de l'histoire
function sigHTML(i) {
  if (XH_V === 1) return `<div class="xp-sig xh1"><div class="bars">${[...bars.children].map((_, k) => `<i style="--f:${k <= ORDER.indexOf(i) ? 1 : 0}"></i>`).join('')}</div>
    <div class="xp-row"><b>Mon année de lecture · ${RECAP.year}</b><span>${STAR}Entre les pages</span></div></div>`;
  if (XH_V === 3) return `<div class="xp-sig xh3"><i class="xp-fl"></i><b>${STAR}Entre les pages · ${RECAP.year}${STAR}</b><i class="xp-fl"></i></div>`;
  // 4 = 1 et 3 (choix de la lectrice, 19 décembre) : les petites barres, puis la ligne centrée entre deux filets
  if (XH_V === 4) return `<div class="xp-sig xh4"><div class="bars">${[...bars.children].map((_, k) => `<i style="--f:${k <= ORDER.indexOf(i) ? 1 : 0}"></i>`).join('')}</div>
    <div class="xh3"><i class="xp-fl"></i><b>${STAR}Entre les pages · ${RECAP.year}${STAR}</b><i class="xp-fl"></i></div></div>`;
  return `<div class="xp-sig"><div class="xp-row"><b>Mon année de lecture · ${RECAP.year}</b><span>${STAR}Entre les pages</span></div></div>`;
}
async function renderShot(i) {
  const [bg, ink] = COL[THEME][i];
  const box = document.createElement('div');
  box.className = 'xp t' + T; box.dataset.theme = THEME;
  box.innerHTML = `<div class="xp-stage" style="--sbg:${bg};--ink:${ink}">${T === 2 ? `<div class="shapes go">${shapeHTML(i, true)}</div>` : ''}<div class="pages"></div>
    ${sigHTML(i)}</div>`;
  const st = box.firstElementChild; paint(st, i);
  const page = build(i);
  st.querySelector('.pages').append(page);
  R.append(box);
  try {
    prepFil(page); prepCst(page); prepBrc(page); prepTl6(page);
    page.classList.add('go');
    page.querySelectorAll('[data-count]').forEach(n => { n.textContent = fmt(+n.dataset.count); });
    page.querySelectorAll('[data-phase]').forEach(n => n.setAttribute('d', crescent(+n.dataset.phase)));
    page.querySelectorAll('.rc-act, .hint').forEach(n => n.remove()); // les boutons et « Touche pour commencer » ne vont pas dans l'image
    // les couvertures hors du cadre (le mur qui défile en a deux fois plus) ne partent pas dans l'image : plus rapide
    const R = st.getBoundingClientRect();
    box.querySelectorAll('img').forEach(im => { const r = im.getBoundingClientRect(); if (r.right < R.left || r.left > R.right || r.bottom < R.top || r.top > R.bottom) im.remove(); });
    await Promise.all([...box.querySelectorAll('img')].map(im => im.complete ? null : new Promise(r => { im.onload = im.onerror = r; })));
    await document.fonts.ready;
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const blob = await snapOwn(st, bg);
    return {blob, url: URL.createObjectURL(blob), name: `mon-annee-${RECAP.year}-page-${String(pageNo(i)).padStart(2, '0')}.png`};
  } finally { box.remove(); }
}

// La photo : la page clonée dans une image SVG (polices et couvertures comprises), puis dessinée en 1080 × 1920.
// Safari décode les couvertures d'une telle image avec un temps de retard : on redessine trois fois, à 120 ms d'écart.
const IS_WEBKIT = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|FxiOS|Edg|Android/.test(navigator.userAgent);
let ownCss = null;
const asData = async url => { const r = await fetch(url); if (!r.ok) throw new Error('image ' + r.status); const b = await r.blob(); return await new Promise((ok, ko) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = ko; f.readAsDataURL(b); }); };
// La feuille de style de l'histoire, ses polices intégrées, pour l'image (une image SVG ne charge rien de l'extérieur)
function exportCss() {
  return ownCss ||= (async () => {
    const [css, polices] = await Promise.all([CSS_HREF, POLICES_HREF].map(u => fetch(u).then(r => r.text())));
    let faces = polices;
    for (const m of [...polices.matchAll(/url\("(\.\/fonts\/[^"]+)"\)/g)]) faces = faces.replace(m[0], `url("${await asData(new URL(m[1], POLICES_HREF).href)}")`);
    return faces + '\n' + css.replaceAll(':host', '.xp-host') + '\n.xp { position: static !important; }';
  })();
}
// Une image (couverture) recopiée en JPEG dans l'image de partage, à la taille utile ; les couvertures d'un
// autre site passent en « crossOrigin » (sinon la toile refuse de les lire) ; en cas d'échec, rien.
const inlined = new Map();
function inlineImage(url, width) {
  const w = Math.max(160, Math.min(900, Math.round(width)));
  const key = url + '|' + w;
  if (!inlined.has(key)) inlined.set(key, (async () => {
    const im = new Image();
    if (!/^(blob:|data:)/.test(url) && new URL(url).origin !== new URL(document.baseURI).origin) im.crossOrigin = 'anonymous';
    im.decoding = 'async'; im.src = url;
    await im.decode();
    const k = Math.min(1, w / (im.naturalWidth || w)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((im.naturalWidth || w) * k)); c.height = Math.max(1, Math.round((im.naturalHeight || w * 1.5) * k));
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .9);
  })().catch(() => null));
  return inlined.get(key);
}
// Le navigateur zoome-t-il deux fois les mesures « cqw » dans un bloc zoomé (Safari) ? On le mesure une fois.
let CQ_ZOOM = 0;
function cqZoom() {
  if (CQ_ZOOM) return CQ_ZOOM;
  CQ_ZOOM = 1;
  try {
    const outer = document.createElement('div'); outer.style.cssText = `position:fixed;left:-9999px;top:0;zoom:${XSCALE};width:100px;visibility:hidden;pointer-events:none`;
    const box = document.createElement('div'); box.style.cssText = 'container-type:inline-size;width:100px';
    const cq = document.createElement('div'); cq.style.cssText = 'width:10cqw;height:1px';
    const px = document.createElement('div'); px.style.cssText = 'width:10px;height:1px';
    box.append(cq, px); outer.append(box); R.append(outer);
    const r = cq.getBoundingClientRect().width / px.getBoundingClientRect().width;
    outer.remove();
    if (isFinite(r) && r > 0 && Math.abs(r - 1) > .05) CQ_ZOOM = r;
  } catch {}
  return CQ_ZOOM;
}
const cqDiv = (t, k) => t.replace(/(-?(?:\d+\.?\d*|\.\d+))(cqw|cqh|cqi|cqb|cqmin|cqmax)\b/g, (m, n, u) => `calc(${n}${u} / ${k})`);
// Safari zoomé oublie aussi « aspect-ratio » : la taille de ces blocs est recopiée telle qu'on la voit
function bakeRatio(src, dst) {
  const a = [src, ...src.querySelectorAll('*')], b = [dst, ...dst.querySelectorAll('*')];
  a.forEach((el, i) => {
    const d = b[i];
    if (!(el instanceof HTMLElement) || !d?.style) return;
    const r = getComputedStyle(el).aspectRatio;
    if (!r || r === 'auto') return;
    d.style.setProperty('width', el.offsetWidth + 'px', 'important'); d.style.setProperty('height', el.offsetHeight + 'px', 'important');
    d.style.setProperty('aspect-ratio', 'auto', 'important');
  });
}
// Fige chaque animation de la page dans son état final, directement sur la copie : Safari dessine mal
// une animation arrêtée dans une image (ombres décalées, chiffres coupés)
function bakeAnims(src, dst) {
  const a = [src, ...src.querySelectorAll('*')], b = [dst, ...dst.querySelectorAll('*')];
  const skip = new Set(['offset', 'easing', 'composite', 'computedOffset']);
  a.forEach((el, i) => {
    const d = b[i];
    if (!d || !d.style || !el.getAnimations) return;
    const anims = el.getAnimations().filter(an => !an.effect?.pseudoElement);
    if (!anims.length) return;
    const cs = getComputedStyle(el), props = new Set();
    anims.forEach(an => (an.effect?.getKeyframes?.() || []).forEach(k => Object.keys(k).forEach(q => { if (!skip.has(q)) props.add(q.startsWith('--') ? q : q.replace(/[A-Z]/g, m => '-' + m.toLowerCase())); })));
    props.forEach(q => { const v = cs.getPropertyValue(q); if (v) d.style.setProperty(q, v, 'important'); });
    d.style.setProperty('animation', 'none', 'important');
    d.style.setProperty('transition', 'none', 'important');
  });
}
async function snapOwn(st, bg) {
  const css = await exportCss();
  const wrap = st.parentElement.cloneNode(false); wrap.classList.add('xp-host');
  const clone = st.cloneNode(true); wrap.append(clone);
  bakeAnims(st, clone);
  // Les couvertures passent par une toile (l'app n'autorise pas à « télécharger » ses adresses blob: ni les sites des couvertures)
  const srcImgs = [...st.querySelectorAll('img')];
  await Promise.all([...clone.querySelectorAll('img')].map(async (im, k) => {
    const url = im.getAttribute('src') || '';
    if (!url || url.startsWith('data:')) return;
    const w = (srcImgs[k]?.offsetWidth || 120) * XSCALE * 1.3;
    im.setAttribute('src', (await inlineImage(new URL(url, document.baseURI).href, w)) || COVER_BLANK);
  }));
  await Promise.all([...clone.querySelectorAll('image')].map(async im => {
    const h = im.getAttribute('href') || '';
    if (!h || h.startsWith('data:')) return;
    const data = await inlineImage(new URL(h, document.baseURI).href, 720);
    if (data) im.setAttribute('href', data); else im.remove();
  }));
  const style = document.createElement('style'); style.textContent = css;
  // La page est dessinée directement à la taille de l'image (zoom) : Safari place mal les ombres quand on agrandit
  // une image faite de HTML. Safari zoome deux fois les mesures en « cqw », on les ramène alors à la bonne taille.
  const k = cqZoom();
  if (k !== 1) { bakeRatio(st, clone); style.textContent = cqDiv(css, k); clone.querySelectorAll('[style]').forEach(e => e.setAttribute('style', cqDiv(e.getAttribute('style'), k))); }
  const W = Math.round(XW * XSCALE), H = Math.round(XH * XSCALE);
  const root = document.createElement('div'); root.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  root.setAttribute('style', `zoom:${XSCALE};width:${XW}px;height:${XH}px;overflow:hidden`); root.append(style, wrap);
  const xml = new XMLSerializer().serializeToString(root);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="${W}" height="${H}">${xml}</foreignObject></svg>`;
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode().catch(() => new Promise(r => { img.onload = img.onerror = r; }));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), draw = () => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.drawImage(img, 0, 0, W, H); };
  draw();
  if (IS_WEBKIT) for (let k = 0; k < 3; k++) { await new Promise(r => setTimeout(r, 120)); draw(); }
  return new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error('image vide')), 'image/png'));
}
let xsLayer = null, xsFrom = null;
const xsOpenNow = () => xsLayer?.hasAttribute('data-open');
function xsLayerEl() {
  if (xsLayer) return xsLayer;
  xsLayer = document.createElement('div'); xsLayer.className = 'xs-layer';
  xsLayer.innerHTML = `<div class="xs-shade"></div><section class="xs-sheet" role="dialog" aria-modal="true" aria-labelledby="xs-t" tabindex="-1">
    <header class="xs-head"><i class="xs-grip"></i><button class="xs-x" aria-label="Fermer">${lucideSvg('X')}</button><p class="xs-cap"></p><h2 class="xs-title" id="xs-t"></h2></header>
    <div class="xs-body"></div><footer class="xs-foot"></footer></section>`;
  story.append(xsLayer);
  xsLayer.querySelector('.xs-shade').addEventListener('click', xsClose);
  xsLayer.querySelector('.xs-x').addEventListener('click', xsClose);
  ON(window, 'keydown', ev => { if (ev.key === 'Escape' && xsOpenNow()) { ev.stopImmediatePropagation(); xsClose(); } }, true);
  // glisser le haut du volet vers le bas pour le fermer (un petit coup rapide suffit)
  const sheet = xsLayer.querySelector('.xs-sheet'), head = xsLayer.querySelector('.xs-head');
  let y0 = null, t0 = 0, dy = 0;
  head.addEventListener('pointerdown', ev => { if (y0 !== null || ev.target.closest('.xs-x')) return; y0 = ev.clientY; t0 = performance.now(); dy = 0; head.setPointerCapture(ev.pointerId); sheet.classList.add('dragging'); });
  head.addEventListener('pointermove', ev => { if (y0 === null) return; dy = ev.clientY - y0; sheet.style.setProperty('--drag', (dy > 0 ? dy : -Math.sqrt(-dy) * 2) + 'px'); });
  const end = () => { if (y0 === null) return; const v = dy / Math.max(1, performance.now() - t0); y0 = null; sheet.classList.remove('dragging');
    if (dy > sheet.offsetHeight * .3 || v > .11) xsClose(); else sheet.style.setProperty('--drag', '0px'); };
  head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
  return xsLayer;
}
// xe = le haut du volet : 1 le nom de la page en grand (petit « Partager la page 4 » au-dessus), 2 « Partager » en grand, 3 à gauche
const XE_V = +(q.get('xe') ?? 1);
function xsShow(i, cap, title, sub) {
  const L = xsLayerEl(); paint(L, i); L.classList.add('xe' + XE_V);
  if (XE_V === 2) { cap = sub; title = 'Partager'; }
  L.querySelector('.xs-cap').textContent = cap; L.querySelector('.xs-title').innerHTML = title;
  L.querySelector('.xs-sheet').style.setProperty('--drag', '0px');
  xsFrom = document.activeElement;
  L.classList.remove('closing'); L.setAttribute('data-open', '');
  requestAnimationFrame(() => L.querySelector('.xs-sheet').focus({preventScroll: true}));
  return L;
}
function xsClose() {
  if (!xsOpenNow()) return;
  const sheet = xsLayer.querySelector('.xs-sheet');
  xsLayer.classList.add('closing'); xsLayer.removeAttribute('data-open'); sheet.style.setProperty('--drag', '0px');
  sheet.addEventListener('transitionend', () => xsLayer.classList.remove('closing'), {once: true});
  xsFrom?.focus?.({preventScroll: true});
}
const buttons = n => `<button class="xs-save" disabled>${lucideSvg('Download')}Enregistrer</button><button class="xs-go" disabled>${lucideSvg('Share')}<span>Partager</span></button>`;
// Partager : la feuille de partage du téléphone (Instagram, Messages, Photos…) ; sinon l'image est enregistrée
function xsShare(list) {
  const files = list.map(s => new File([s.blob], s.name, {type: 'image/png'}));
  if (navigator.canShare && navigator.canShare({files})) navigator.share({files}).catch(err => { if (err.name !== 'AbortError') xsSave(list); });
  else xsSave(list);
}
function xsSave(list, btn) {
  list.forEach((s, k) => setTimeout(() => { const a = document.createElement('a'); a.href = s.url; a.download = s.name; document.body.append(a); a.click(); a.remove(); }, k * 300));
  if (btn) { const old = btn.innerHTML; btn.innerHTML = `${lucideSvg('Check')}${list.length > 1 ? 'Enregistrées' : 'Enregistrée'}`; setTimeout(() => { btn.innerHTML = old; }, 1800); }
}

// Piste 1 · la page qu'on regarde
function xsPage(i) {
  const L = xsShow(i, `Partager la page ${pageNo(i)}`, PAGE_NAME[i], `Page ${pageNo(i)} · ${PAGE_NAME[i]}`);
  L.querySelector('.xs-body').innerHTML = `<figure class="xs-prev"><img alt="L'image de la page ${PAGE_NAME[i]}"><span class="xs-wait"></span></figure><p class="xs-note">Format story · 1080 × 1920</p>`;
  L.querySelector('.xs-foot').innerHTML = buttons(1);
  const fig = L.querySelector('.xs-prev'), img = fig.querySelector('img'), go = L.querySelector('.xs-go'), save = L.querySelector('.xs-save');
  let ready = null;
  go.addEventListener('click', () => ready && xsShare([ready]));
  save.addEventListener('click', () => ready && xsSave([ready], save));
  pageShot(i).then(s => { ready = s; img.src = s.url; return img.decode().catch(() => {}); }).then(() => { fig.classList.add('ready'); go.disabled = save.disabled = false; });
}

// Piste 2 · toutes les pages, à choisir ; la page d'où l'on vient est déjà choisie
function xsAll(from = ORDER[index]) {
  const L = xsShow(from, 'Partager ton année', 'Choisis tes pages', 'Choisis tes pages');
  L.querySelector('.xs-body').innerHTML = `<div class="xs-rail">${ORDER.map(i => `<button class="xs-th" data-i="${i}" aria-pressed="${i === from}"><span class="xs-im"><img alt=""><span class="xs-wait"></span><i class="xs-ck">${lucideSvg('Check')}</i></span><small>Page ${pageNo(i)}</small><b>${PAGE_NAME[i]}</b></button>`).join('')}</div>
    <div class="xs-tools"><span class="xs-count"></span><button class="xs-all">Tout choisir</button></div>`;
  L.querySelector('.xs-foot').innerHTML = buttons(2);
  const rail = L.querySelector('.xs-rail'), ths = [...rail.children], go = L.querySelector('.xs-go'), save = L.querySelector('.xs-save'), all = L.querySelector('.xs-all');
  const done = new Map();
  const picked = () => ths.filter(t => t.getAttribute('aria-pressed') === 'true').map(t => +t.dataset.i);
  const sync = () => { const p = picked(), n = p.length, ok = n > 0 && p.every(i => done.has(i));
    L.querySelector('.xs-count').textContent = n ? `${n} page${n > 1 ? 's' : ''} choisie${n > 1 ? 's' : ''} · format story` : 'Aucune page choisie';
    go.querySelector('span').textContent = n > 1 ? `Partager les ${n}` : 'Partager';
    go.disabled = save.disabled = !ok; all.textContent = n === ths.length ? 'Tout retirer' : 'Tout choisir'; };
  ths.forEach(t => t.addEventListener('click', () => { t.setAttribute('aria-pressed', t.getAttribute('aria-pressed') !== 'true'); sync(); }));
  all.addEventListener('click', () => { const on = picked().length !== ths.length; ths.forEach(t => t.setAttribute('aria-pressed', on)); sync(); });
  go.addEventListener('click', () => xsShare(picked().map(i => done.get(i))));
  save.addEventListener('click', () => xsSave(picked().map(i => done.get(i)), save));
  sync();
  // la page d'où l'on vient d'abord, puis ses voisines (celles qu'on voit dans la rangée), de plus en plus loin
  const at = ORDER.indexOf(from);
  [...ORDER].sort((a, b) => Math.abs(ORDER.indexOf(a) - at) - Math.abs(ORDER.indexOf(b) - at)).forEach(i => pageShot(i).then(s => { const t = ths.find(x => +x.dataset.i === i), im = t.querySelector('.xs-im'), img = im.querySelector('img');
    img.src = s.url; img.decode().catch(() => {}).then(() => { im.classList.add('ready'); done.set(i, s); sync(); }); }));
  requestAnimationFrame(() => { const t = ths.find(x => +x.dataset.i === from); rail.scrollLeft = t.offsetLeft - rail.clientWidth + t.offsetWidth + 20; });
}

if (SHV) {
  story.classList.add('sh-on');
  if (SHV === 1 || SHV === 3) {
    const close = R.querySelector('.top .close'), wrap = document.createElement('span');
    wrap.className = 'top-r'; close.before(wrap);
    wrap.innerHTML = `<button class="share-b" aria-label="Partager cette page">${lucideSvg('Share')}</button>`; wrap.append(close);
    wrap.querySelector('.share-b').addEventListener('click', () => xsPage(ORDER[index]));
  }
  // le bouton « Partager » sous la carte (page 13), qui est sous la zone de toucher de l'histoire
  stage.addEventListener('click', ev => {
    const hit = sel => { const b = current?.querySelector(sel); if (!b) return false; const r = b.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; };
    if (hit('.rc-b2')) { ev.stopPropagation(); ev.preventDefault(); REVOIR(RC_PREV); return; }
    if (!hit('.rc-b1')) return;
    ev.stopPropagation(); ev.preventDefault();
    SHV === 1 ? xsPage(18) : xsAll(18);
  }, true);
}
if (SHV === 3 && q.get('shc') !== '1') {
  // la page affichée, pour cacher le bouton du haut sur la carte
  story.classList.add('sh-nocarte');
  const base = show;
  show = function (...a) { const out = base.apply(this, a); story.dataset.pg = ORDER[index]; return out; };
}
show(Math.max(0, Math.min(ORDER.length - 1, START_PAGE)));
return {show: n => show(n), get index() { return index; }, ORDER, RECAP, xsPage, xsAll, pageShot, renderShot, xsClose, xsOpenNow};
}
