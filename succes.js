// Page Succès : badges, défis, fiches, petite fête et accès (déc. 2026).
import {computeSuccesses, dateLabel, familyLabel, nextOf} from './succes-engine.js?v=ecoutes-1';

// Petits dessins au trait en attendant les dessins de la lectrice (viewBox 24).
const G = {
  book: '<path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5v13c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z"/><path d="M12 6v13.5"/>',
  stack: '<rect x="5" y="15" width="14" height="4" rx="1"/><rect x="6" y="10.5" width="12" height="4" rx="1"/><rect x="7.5" y="6" width="9" height="4" rx="1"/>',
  brick: '<rect x="5" y="4" width="14" height="16" rx="1.5"/><path d="M8 4v16M5 8h3"/>',
  ribbon: '<path d="M6 4h12v16l-6-4-6 4z"/>',
  bookmark: '<path d="M7 3h10v18l-5-3.5L7 21z"/><path d="M10 8h4"/>',
  run: '<path d="M4 12h12M12 7l5 5-5 5"/><path d="M4 7h4M4 17h4"/>',
  branch: '<path d="M7 20V4M7 12c0-4 4-5 10-5M14 4l3 3-3 3"/>',
  compass: '<circle cx="12" cy="12" r="8"/><path d="m15 9-2 4.5L9 15l2-4.5z"/>',
  wheel: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 4v5.5M12 14.5V20M4 12h5.5M14.5 12H20M6.4 6.4l4 4M13.6 13.6l4 4M17.6 6.4l-4 4M10.4 13.6l-4 4"/>',
  leaf: '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19 13 11"/>',
  moon: '<path d="M17 15.5A7 7 0 0 1 9.5 6a7 7 0 1 0 7.5 9.5z"/>',
  flame: '<path d="M12 21c-4 0-6-2.6-6-5.6 0-3.4 3-5 3-8.4 2 1 3 3 3 5 1-1 1.5-2.4 1.5-3.6 2.3 1.6 4.5 4.3 4.5 7 0 3-2 5.6-6 5.6z"/>',
  hourglass: '<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  hearts: '<path d="M10 18s-5.5-3.4-5.5-7.8a3.2 3.2 0 0 1 5.5-2 3.2 3.2 0 0 1 5.5 2"/><path d="M16 21s-4-2.6-4-5.6a2.4 2.4 0 0 1 4-1.6 2.4 2.4 0 0 1 4 1.6c0 3-4 5.6-4 5.6z"/>',
  star: '<path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"/>',
  fang: '<path d="M5 7h14l-2 3-2 6-3-5-3 5-2-6z"/>',
  quill: '<path d="M19 4C11 5 7 10 6 18l-1 2M6 18c5-1 9-5 10-10"/>',
  thread: '<path d="M4 18c3-8 6-8 8-4s5 4 8-4"/><circle cx="4" cy="18" r="1.3"/><circle cx="20" cy="10" r="1.3"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  bolt: '<path d="M13 3 6 13h5l-1 8 7-10h-5z"/>',
  sunrise: '<path d="M4 17h16M7 17a5 5 0 0 1 10 0M12 5v4M5.6 10.6l2 1.4M18.4 10.6l-2 1.4"/>',
  crown: '<path d="M4 17 5.5 8l4 4L12 6l2.5 6 4-4L20 17z"/><path d="M4 20h16"/>',
  gem: '<path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18M9 4l3 16M15 4l-3 16"/>',
  dice: '<rect x="5" y="5" width="14" height="14" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="15" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/>',
  cake: '<path d="M5 20V12h14v8M5 15c2 1 3 1 4.5 0s3-1 4.5 0 3 1 5 0M12 12V8M12 5.5v.5"/>',
  grid: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16"/>',
  abc: '<path d="M4 18 7.5 7l3.5 11M5.2 14.5h4.6M14 7v11h3a2.6 2.6 0 0 0 0-5.3h-3M14 12.7h2.6a2.4 2.4 0 0 0 0-4.7H14"/>',
  lift: '<path d="M7 20V4M17 4v16M4 7l3-3 3 3M14 17l3 3 3-3"/>',
  seed: '<path d="M12 20v-6M12 14c-4 0-6-3-6-7 4 0 6 3 6 7zM12 14c0-4 2-7 6-7 0 4-2 7-6 7z"/>',
  q: '<path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1 1-1 1.7v.5"/><circle cx="12" cy="17" r=".6"/>',
  spark: '<path d="M12 3.5Q12.8 11.2 20.5 12Q12.8 12.8 12 20.5Q11.2 12.8 3.5 12Q11.2 11.2 12 3.5Z"/>',
  // Mangas et défis globaux (provisoires aussi).
  volumes: '<rect x="4.5" y="4" width="4" height="16" rx=".8"/><rect x="9.5" y="4" width="4" height="16" rx=".8"/><path d="m15.2 5.3 3.6-1 3.8 14.6-3.6 1z"/><path d="M4.5 7.5h4M9.5 7.5h4"/>',
  seal: '<circle cx="12" cy="12" r="8"/><rect x="8.6" y="8.6" width="6.8" height="6.8" rx="1"/><path d="M12 8.6v6.8M8.6 12h3.4"/>',
  two: '<rect x="3.5" y="5" width="7.5" height="14" rx="1"/><path d="M3.5 8.5h7.5"/><path d="m13 6.6 5.4-1.3 3.1 13.1-5.4 1.3z"/>',
  // Ce que j'écoute.
  casque: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
  oreille: '<path d="M6.5 9a6 6 0 0 1 12 0c0 5.2-5.2 5.6-5.2 9.2a3.3 3.3 0 0 1-6.5.8"/><path d="M15 9.2a2.5 2.5 0 0 0-5 0v.9a1.9 1.9 0 1 1 0 3.8"/>',
  bulle: '<path d="M20.5 11.5a8 7.3 0 0 1-11.6 6.5L4 19.5l1.6-4A8 7.3 0 1 1 20.5 11.5z"/><path d="M9 10.3v2.4M12.5 8.5v6M16 10.3v2.4"/>',
  oeil: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  tete: '<circle cx="12" cy="13" r="6.8"/><path d="M4 12.5a8 8 0 0 1 16 0"/><rect x="2.7" y="11.5" width="3" height="5" rx="1.3"/><rect x="18.3" y="11.5" width="3" height="5" rx="1.3"/><path d="M9.7 15.3a3.2 3.2 0 0 0 4.6 0M9.8 12v.1M14.2 12v.1"/>',
  voiture: '<path d="M3.5 16.5v-4l2-5.2a1.8 1.8 0 0 1 1.7-1.1h9.6a1.8 1.8 0 0 1 1.7 1.1l2 5.2v4a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1zM3.8 12h16.4M6 17.5v1.7M18 17.5v1.7M7 14.7h1.5M15.5 14.7H17"/>',
  micro: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"/>',
  brush: '<path d="M19.5 4.5 11 13"/><path d="M11 13c-2.2-.3-4 1.2-4 3.4 0 1.4-.9 2.4-2.5 3.1 3.6.8 7.6-.4 7.9-3.7.1-1-.4-2-1.4-2.8z"/>',
};
const SPARK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" aria-hidden="true">${G.spark}</svg>`;

// Médaille festonnée (paliers) et sceau de cire (dernier palier, secret, badge à un seul niveau).
const scallop = (() => { let d = ''; const n = 22; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, b = (i - .5) / n * Math.PI * 2; d += (i ? `Q${(40 + Math.cos(b) * 40.6).toFixed(2)} ${(40 + Math.sin(b) * 40.6).toFixed(2)} ` : 'M') + `${(40 + Math.cos(a) * 36).toFixed(2)} ${(40 + Math.sin(a) * 36).toFixed(2)} `; } return d + 'Z'; })();
const seal = (() => { let d = ''; const n = 40; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, r = 36 + ((i * 53) % 7) / 3.5 - 1; d += (i ? 'L' : 'M') + (40 + Math.cos(a) * r).toFixed(2) + ' ' + (40 + Math.sin(a) * r).toFixed(2) + ' '; } return d + 'Z'; })();
const RIBBONS = '<path d="M28 70 24 80 30 77 33 81 36 71M52 70 56 80 50 77 47 81 44 71" fill="var(--sx-accent)" opacity=".85"/>';
function medalState(b) {
  if (!b.won) return b.secret ? 'secret' : 'off';
  return b.secret || b.tiers.length === 1 || b.complete ? 'rare' : 'won';
}
function medal(b, size = 72, state = medalState(b)) {
  const glyph = state === 'secret' ? G.q : (G[b.glyph] || G.star);
  const frame = state === 'rare'
    ? `<path d="${seal}" fill="var(--sx-accent)" stroke="var(--sx-accent)" stroke-width="1.1"/><circle cx="40" cy="40" r="29" fill="none" stroke="var(--sx-on-accent)" stroke-width=".7" opacity=".55"/>`
    : state === 'won'
      ? `${RIBBONS}<path d="${scallop}" fill="var(--sx-card)" stroke="var(--sx-accent)" stroke-width="1.1"/><circle cx="40" cy="40" r="30" fill="none" stroke="var(--sx-accent)" stroke-width=".7" stroke-dasharray=".5 2.2" stroke-linecap="round"/>`
      : `<path d="${scallop}" fill="none" stroke="var(--sx-accent)" stroke-width="1.1" stroke-dasharray="2.5 3" opacity=".7"/>`;
  const ink = state === 'rare' ? 'var(--sx-on-accent)' : 'var(--sx-accent)';
  const fade = state === 'off' ? ' opacity=".5"' : '';
  return `<svg class="sx-medal" viewBox="0 0 80 80" width="${size}" height="${size}" style="width:${size}px;height:${size}px" aria-hidden="true">${frame}<g transform="translate(22 22) scale(1.5)" fill="none" stroke="${ink}" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"${fade}>${glyph}</g></svg>`;
}
const RAYS = `<svg class="sx-rays" viewBox="0 0 300 300" aria-hidden="true">${Array.from({length: 24}, (_, i) => `<line x1="150" y1="40" x2="150" y2="${i % 2 ? 62 : 72}" transform="rotate(${i * 15} 150 150)"/>`).join('')}</svg>`;
const sparkles = n => Array.from({length: n}, (_, i) => { const a = i / n * 6.283 + .3, r = 96 + (i * 37) % 30; return `<span class="sx-sparkle" style="--x:${(Math.cos(a) * r).toFixed(0)}px;--y:${(Math.sin(a) * r * .8).toFixed(0)}px;--s:${9 + (i * 7) % 8}px;--d:${(i * 90) % 700}ms">✦</span>`; }).join('');

const nf = new Intl.NumberFormat('fr-FR');
const esc = value => String(value ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const plural = (n, one, many) => `${nf.format(n)} ${n > 1 ? many : one}`;
const when = date => date ? (date.d ? `le ${dateLabel(date)}` : `en ${dateLabel(date)}`) : '';
function el(tag, className = '', text = '') { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; }
function button(className, html, onClick, label) { const b = el('button', className); b.type = 'button'; b.innerHTML = html; if (label) b.setAttribute('aria-label', label); if (onClick) b.addEventListener('click', onClick); return b; }
const tablet = () => matchMedia('(min-width: 700px)').matches;

export function createSucces({root, books, cover, openBook, prefs, openPage, quiet = () => false, now = () => new Date(),
  kind = () => 'romans', setKind = null, isManga = null, discoveries = () => []}) {
  const read = () => { const value = prefs.get('succes'); return value && typeof value === 'object' ? value : {}; };
  const save = patch => prefs.put('succes', {...read(), ...patch});
  let cache = null, cacheKey = '';
  // Empreinte courte d'un texte (ce qui est rangé pour les séries, la veille des parutions) pour savoir s'il faut recalculer.
  const print = value => { const text = JSON.stringify(value ?? null); let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return text.length + '.' + (h >>> 0).toString(36); };
  function result() {
    const list = books();
    const series = prefs.get('mangaSeries') || {};
    let found = [];
    try { found = discoveries() || []; } catch { found = []; }
    const watch = Array.isArray(found) ? found.map(item => [item?.saga || item?.series || '', item?.volume || '', item?.publicationDate || item?.date || '']) : [];
    const key = list.length + ':' + list.reduce((s, b) => s + (Number(b.updatedAt) || 0), 0) + ':' + JSON.stringify([read().challenges || [], read().tirages || {}]) + ':' + (read().height || '') + ':' + (read().quizPicks || []).length + ':' + now().toDateString() + ':' + print(series) + ':' + print(watch);
    if (!cache || key !== cacheKey) { cache = computeSuccesses(list, {now: now(), prefs: read(), mangaSeries: series, discoveries: found, ...(isManga ? {isManga} : {})}); cacheKey = key; }
    return cache;
  }
  // Le côté choisi (Romans ou Mangas) : ses badges, ses défis, et les défis globaux.
  const currentKind = () => { try { return kind() === 'mangas' ? 'mangas' : 'romans'; } catch { return 'romans'; } };
  function view(r = result(), side = currentKind()) {
    const badges = r.badges.filter(b => b.scope === side || b.scope === 'global');
    const challenges = r.challenges.filter(c => c.scope === side || c.scope === 'global');
    const won = badges.filter(b => b.won).length;
    return {...r, side, badges, challenges, won, total: badges.length, next: nextOf(badges)};
  }
  const byId = id => books().find(book => book.id === id);
  const badgeById = id => result().badges.find(b => b.id === id);

  // ── texte des valeurs
  function valueLine(b) {
    const v = b.value;
    switch (b.id) {
      case 'tourne-pages': return `${plural(v, 'livre lu', 'livres lus')}`;
      case 'tout-ouie': return plural(v, 'heure d’écoute', 'heures d’écoute');
      case 'raconte-encore': return plural(v, 'livre écouté', 'livres écoutés');
      case 'm-tomes': return plural(v, 'tome lu', 'tomes lus');
      case 'm-series': return v ? `${plural(v, 'série bouclée', 'séries bouclées')} : ${esc(b.names.join(', '))}` : 'Aucune série bouclée pour l’instant';
      case 'm-premiers': return plural(v, 'série commencée', 'séries commencées');
      case 'm-coup-de-foudre': return v ? `${plural(v, 'série coup de cœur', 'séries coup de cœur')} : ${esc(b.names.join(', '))}` : '';
      case 'm-mangaka': return v ? `${plural(v, 'série', 'séries')} de ${esc(b.leader)}` : '';
      case 'm-fil-rouge': return b.current ? `${plural(b.current, 'mois', 'mois')} de suite en ce moment` : 'Pas de mois de suite en ce moment';
      case 'm-mois-record': return b.record?.n ? `Ton record : ${plural(b.record.n, 'tome', 'tomes')} en ${dateLabel(b.record.date, {withDay: false})}` : '';
      case 'm-plume': return plural(v, 'avis écrit', 'avis écrits');
      case 'm-sceaux': return v ? `${plural(v, 'sceau lu', 'sceaux lus')} : ${esc(b.names.join(', '))}` : '';
      case 'deux-mondes': return plural(v, 'mois avec un roman et un manga', 'mois avec un roman et un manga');
      case 'pile': return `${nf.format(v)} pages, environ <b>${b.display(v)}</b>`;
      case 'mot-de-la-fin': return v ? `${plural(v, 'saga finie', 'sagas finies')} : ${esc(b.names.join(', '))}` : 'Aucune saga finie pour l’instant';
      case 'passe-frontieres': return plural(v, 'genre lu', 'genres lus');
      case 'artichaut': return plural(v, 'coup de cœur', 'coups de cœur');
      case 'inconditionnelle': return v ? `${plural(v, 'livre', 'livres')} de ${esc(b.leader)}` : '';
      case 'fil-rouge': return b.current ? `${plural(b.current, 'mois', 'mois')} de suite en ce moment` : 'Pas de mois de suite en ce moment';
      case 'mois-record': return b.record?.n ? `Ton record : ${plural(b.record.n, 'livre', 'livres')} en ${dateLabel(b.record.date, {withDay: false})}` : '';
      case 'plume': return plural(v, 'avis écrit', 'avis écrits');
      case 'precedemment': return plural(v, 'petit livre', 'petits livres');
      case 'gardienne': return plural(v, 'note', 'notes');
      default: return '';
    }
  }
  function remaining(b, have, need) {
    const left = need - have;
    if (b.id === 'pile') return `Encore ${plural(left, 'page', 'pages')}`;
    const unit = {sagas: ['saga', 'sagas'], genres: ['genre', 'genres'], mois: ['mois', 'mois'], notes: ['note', 'notes'], tomes: ['tome', 'tomes'], 'séries': ['série', 'séries'], sceaux: ['sceau', 'sceaux'], avis: ['avis', 'avis'], heures: ['heure', 'heures'], 'écoutés': ['livre', 'livres']}[b.unit] || (['artichaut'].includes(b.id) ? ['coup de cœur', 'coups de cœur'] : ['plume'].includes(b.id) ? ['avis', 'avis'] : ['precedemment'].includes(b.id) ? ['petit livre', 'petits livres'] : ['livre', 'livres']);
    return `Encore ${plural(left, unit[0], unit[1])}`;
  }
  function progressText(b) {
    if (!b.next || (b.secret && !b.won)) return '';
    if (b.id === 'pile') return `${b.display(b.value)} / ${b.next.label}`;
    if (b.next.need <= 1) return '';
    return `${nf.format(b.next.have)} / ${nf.format(b.next.need)}`;
  }

  // ── une tuile de badge
  function tile(b, {small = false} = {}) {
    const t = button('sx-badge' + (b.won ? '' : ' sx-off'), '', () => openSheet(b), '');
    if (b.secret && !b.won) {
      t.innerHTML = `${medal(b, small ? 58 : 72)}<span class="sx-name">Badge secret</span><span class="sx-hint">« ${esc(b.hint)} »</span>`;
      t.setAttribute('aria-label', `Badge secret, indice : ${b.hint}`);
      return t;
    }
    const stars = b.kind === 'tiers' && b.tiers.length > 1 ? `<span class="sx-tiers" aria-hidden="true">${'✦'.repeat(b.earned)}${'✧'.repeat(b.tiers.length - b.earned)}</span>` : '<span class="sx-tiers"></span>';
    const text = progressText(b);
    const ratio = b.next && b.next.need ? Math.min(1, b.next.have / b.next.need) : 0;
    t.innerHTML = `${medal(b, small ? 58 : 72)}<span class="sx-name">${esc(b.name)}</span>${stars}${text && !b.complete ? `<span class="sx-pg">${text}</span><span class="sx-bar"><i style="inline-size:${(ratio * 100).toFixed(0)}%"></i></span>` : ''}`;
    t.setAttribute('aria-label', `${b.name}${b.won ? ', gagné' : ', à gagner'}${text ? ', ' + text : ''}`);
    return t;
  }
  const sortWonFirst = list => [...list].sort((a, b) => (b.won - a.won));

  // ── la page
  let page = {tab: 'badges', family: null, filter: 'won'};
  let mountedIn = null, navigate = null;
  // « Tout voir » : la page de la famille. La flèche de la barre du haut ramène à Mes succès.
  function openFamily(fam) { page.family = fam; page.filter = 'won'; renderPage(mountedIn, page); window.scrollTo({top: 0, behavior: 'instant'}); navigate?.(); mountedIn.querySelector('h2')?.focus({preventScroll: true}); }
  function back() {
    if (!page.family) return false;
    page.family = null;
    renderPage(mountedIn, page); window.scrollTo({top: 0, behavior: 'instant'}); navigate?.();
    mountedIn.querySelector('h2')?.focus({preventScroll: true});
    return true;
  }
  function renderPage(container, state = page, hooks = {}) {
    page = state;
    if (!page.tab) Object.assign(page, {tab: 'badges', family: null, filter: 'won'});
    mountedIn = container;
    if (hooks.onNavigate) navigate = hooks.onNavigate;
    const r = view();
    container.replaceChildren();
    const wrap = el('div', 'sx-page');
    wrap.dataset.side = r.side;
    container.append(wrap);
    if (page.family) return renderFamily(wrap, r);
    const h = el('h2', 'sx-title', 'Mes succès'); h.tabIndex = -1; wrap.append(h);
    wrap.append(hero(r));
    const tabs = el('div', 'sx-tabs'); tabs.setAttribute('role', 'tablist');
    for (const [id, label] of [['badges', 'Badges'], ['defis', 'Défis']]) {
      const b = button('sx-tab', label, () => { page.tab = id; renderPage(container, page); container.querySelector(`.sx-tab[aria-selected="true"]`)?.focus({preventScroll: true}); });
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(page.tab === id));
      tabs.append(b);
    }
    wrap.append(tabs);
    if (page.tab === 'badges') {
      for (const fam of ['lis', 'ecoute', 'facon']) {
        const list = r.badges.filter(b => b.family === fam);
        if (!list.length) continue;
        const label = familyLabel(fam, r.side);
        wrap.append(rowSection(label, `${list.filter(b => b.won).length} sur ${list.length}`, sortWonFirst(list).map(b => tile(b)), () => openFamily(fam)));
      }
    } else renderChallenges(wrap, r);
  }
  function hero(r) {
    const box = el('section', 'sx-hero');
    const pct = r.total ? r.won / r.total : 0, rad = 42, c = 2 * Math.PI * rad;
    box.innerHTML = `<div class="sx-ring"><svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="${rad}" class="sx-ring-track"/><circle cx="48" cy="48" r="${rad}" class="sx-ring-value" stroke-dasharray="${(c * pct).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 48 48)"/></svg><span><b>${r.won}</b><small>sur ${r.total}</small></span></div>`;
    const copy = el('div', 'sx-hero-copy');
    const n = r.next;
    if (n) {
      const ratio = Math.min(1, n.next.have / n.next.need);
      const sub = n.id === 'pile' ? `Palier ${n.next.label} : encore ${plural(n.next.need - n.next.have, 'page', 'pages')}`
        : n.kind === 'checklist' ? `Il te manque : ${n.items.filter(i => !i.done).map(i => i.label).join(', ')}`
          : n.kind === 'tiers' ? `Palier ${n.next.label} : ${remaining(n, n.next.have, n.next.need).toLowerCase()}` : n.rule;
      const amount = n.id === 'pile' ? `${n.display(n.value)} sur ${n.next.label}` : `${nf.format(n.next.have)} sur ${nf.format(n.next.need)}`;
      copy.innerHTML = `<p class="sx-kicker">Le prochain</p><h3>${esc(n.name)}</h3><p class="sx-sub">${esc(sub)}</p><span class="sx-bar sx-bar-wide"><i style="inline-size:${(ratio * 100).toFixed(0)}%"></i></span><p class="sx-amount">${amount}</p>`;
      const go = button('sx-hero-go', '', () => openSheet(n), `Le prochain : ${n.name}`);
      box.append(go);
    } else copy.innerHTML = `<p class="sx-kicker">Mes succès</p><h3>${plural(r.won, 'badge gagné', 'badges gagnés')}</h3>`;
    box.append(copy);
    return box;
  }
  function rowSection(title, count, items, seeAll) {
    const sec = el('section', 'sx-sec');
    const head = el('div', 'sx-head');
    head.innerHTML = `<h3>${esc(title)}</h3><span class="sx-count">${esc(count)}</span>`;
    if (seeAll) head.append(button('sx-see-all', 'Tout voir ›', seeAll, `Tout voir : ${title}`));
    const row = el('div', 'sx-row');
    row.append(...items);
    sec.append(head, row);
    return sec;
  }
  function renderFamily(wrap, r) {
    const fam = page.family, label = familyLabel(fam, r.side);
    const list = r.badges.filter(b => b.family === fam);
    const h = el('h2', 'sx-title sx-title-family', label); h.tabIndex = -1; wrap.append(h);
    wrap.append(el('p', 'sx-caption', `${plural(list.filter(b => b.won).length, 'badge', 'badges')} sur ${list.length}`));
    const groups = {won: list.filter(b => b.won), todo: list.filter(b => !b.won && !b.secret), secret: list.filter(b => b.secret && !b.won)};
    const chips = el('div', 'sx-chips');
    for (const [id, name] of [['won', 'Gagnés'], ['todo', 'À gagner'], ['secret', 'Secrets']]) {
      const c = button('sx-chip', `${name} · ${groups[id].length}`, () => { page.filter = id; renderPage(mountedIn, page); mountedIn.querySelector('.sx-chip[aria-pressed="true"]')?.focus({preventScroll: true}); });
      c.setAttribute('aria-pressed', String(page.filter === id));
      chips.append(c);
    }
    wrap.append(chips);
    const grid = el('div', 'sx-grid');
    const shown = groups[page.filter] || [];
    if (shown.length) grid.append(...shown.map(b => tile(b, {small: true})));
    else grid.append(el('p', 'sx-empty', page.filter === 'secret' ? 'Tous les secrets de cette famille sont trouvés.' : page.filter === 'todo' ? 'Tout est gagné ici.' : 'Pas encore de badge gagné ici.'));
    wrap.append(grid);
  }

  // ── défis
  // Ordre des cartes : ce qui finit bientôt d'abord, puis les défis au long cours, puis les tiens.
  const CARD_ORDER = ['rendez-vous', 'mois', 'bingo', 'sceaux', 'abecedaire', 'perso'];
  function renderChallenges(wrap, r) {
    const cards = r.challenges.filter(c => !(c.own && c.done))
      .sort((a, b) => CARD_ORDER.indexOf(a.kind) - CARD_ORDER.indexOf(b.kind)).map(c => challengeCard(c));
    const running = rowSection('En cours', String(cards.length), cards, null);
    running.querySelector('.sx-row').classList.add('sx-row-cards');
    wrap.append(running);
    for (const fam of ['defis', 'global']) {
      const list = r.badges.filter(b => b.family === fam);
      const section = rowSection(familyLabel(fam, r.side), `${plural(list.filter(b => b.won).length, 'gagné', 'gagnés')}`, sortWonFirst(list).map(b => tile(b)), () => openFamily(fam));
      if (fam === 'global') section.querySelector('.sx-head').after(el('p', 'sx-sec-note', 'Romans et mangas comptent ensemble'));
      wrap.append(section);
    }
    const own = el('section', 'sx-sec');
    const box = el('div', 'sx-own');
    const done = r.challenges.filter(c => c.own && c.done).length;
    box.innerHTML = `<div><h4>Mes propres défis</h4><p>${done ? plural(done, 'défi réussi', 'défis réussis') + ' · ' : ''}Un objectif, une date</p></div>`;
    box.append(button('sx-button sx-outline', 'Créer', () => openCreate()));
    own.append(box);
    wrap.append(own);
  }
  function challengeCard(c) {
    const card = button('sx-card', '', () => openChallenge(c), `${c.kicker} : ${c.name}`);
    let body = '';
    if (c.kind === 'bingo') body = `<span class="sx-bingo">${c.cells.map(x => `<span class="${x.done ? 'on' : ''}">${esc(x.label)}</span>`).join('')}</span>`;
    else if (c.kind === 'abecedaire') body = `<span class="sx-abc">${c.letters.map(l => `<span class="${l.done ? 'on' : ''}">${l.letter}</span>`).join('')}</span>`;
    else if (c.kind === 'sceaux') body = `<span class="sx-seals">${c.seals.map(x => `<span class="${x.done ? 'on' : ''}${/^[A-Z]/.test(x.kanji) ? ' latin' : ''}" title="${esc(x.label)}">${esc(x.kanji)}</span>`).join('')}</span>`;
    else body = `<span class="sx-card-rule">${esc(c.rule)}</span>`;
    const meta = c.kind === 'bingo' ? `${c.have} sur 9${c.lines ? ` · ${plural(c.lines, 'ligne', 'lignes')}` : ''}` : c.kind === 'abecedaire' ? `${c.have} lettres sur 26` : c.kind === 'sceaux' ? `${c.have} sceaux sur ${c.need}` : c.unit === 'pages' ? `${nf.format(c.have)} sur ${nf.format(c.need)} pages` : `${c.have} sur ${c.need}`;
    const days = c.daysLeft !== null && c.daysLeft !== undefined ? `<span>${plural(c.daysLeft, 'jour', 'jours')}</span>` : '';
    const bar = c.kind === 'bingo' || c.kind === 'abecedaire' || c.kind === 'sceaux' ? '' : `<span class="sx-bar sx-bar-wide"><i style="inline-size:${Math.max(4, c.have / c.need * 100).toFixed(0)}%"></i></span>`;
    card.innerHTML = `<span class="sx-kicker">${esc(c.kicker)}</span><span class="sx-card-name">${esc(c.name)}</span>${body}<span class="sx-card-meta"><span>${meta}</span>${days}</span>${bar}`;
    return card;
  }

  // ── la fiche qui monte du bas
  let sheetOpen = null;
  // Ouvrir un livre depuis une fiche : la fiche se ferme d'abord.
  const goBook = book => { sheetOpen?.(true); openBook(book); };
  function sheet(build, label) {
    sheetOpen?.(true);
    const over = el('div', 'sx-over');
    const panel = el('section', 'sx-sheet');
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', label);
    panel.tabIndex = -1;
    const grab = el('div', 'sx-grab'); grab.setAttribute('aria-hidden', 'true');
    const inner = el('div', 'sx-sheet-inner');
    panel.append(grab, inner);
    build(inner);
    const opener = document.activeElement;
    root.append(over, panel);
    requestAnimationFrame(() => { over.dataset.open = ''; panel.dataset.open = ''; });
    panel.focus({preventScroll: true});
    const close = (instant = false) => {
      if (!panel.isConnected) return;
      sheetOpen = null;
      document.removeEventListener('keydown', key);
      if (instant) { over.remove(); panel.remove(); return; }
      delete over.dataset.open; delete panel.dataset.open;
      panel.style.transform = '';
      setTimeout(() => { over.remove(); panel.remove(); }, 320);
      opener?.focus?.({preventScroll: true});
    };
    const key = event => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    over.addEventListener('click', () => close());
    // Glisser vers le bas pour fermer (la fiche suit le doigt).
    let y0 = null, t0 = 0, dy = 0;
    grab.addEventListener('pointerdown', event => { y0 = event.clientY; t0 = Date.now(); dy = 0; grab.setPointerCapture(event.pointerId); panel.style.transition = 'none'; });
    grab.addEventListener('pointermove', event => { if (y0 === null) return; dy = Math.max(0, event.clientY - y0); panel.style.transform = `translateY(${dy}px)`; });
    const end = () => { if (y0 === null) return; y0 = null; panel.style.transition = ''; if (dy > 120 || dy / Math.max(1, Date.now() - t0) > .11) close(); else panel.style.transform = ''; };
    grab.addEventListener('pointerup', end); grab.addEventListener('pointercancel', end);
    sheetOpen = close;
    return close;
  }
  function coversBlock(parent, ids, title = 'Les livres qui comptent', countText = null) {
    const list = ids.map(byId).filter(Boolean);
    if (!list.length) return;
    const head = el('div', 'sx-head sx-head-small');
    head.innerHTML = `<h3>${esc(title)}</h3><span class="sx-count">${esc(countText ?? String(list.length))}</span>`;
    const row = el('div', 'sx-covers');
    const max = tablet() ? 5 : 3;
    const draw = all => {
      row.replaceChildren();
      for (const book of all ? list : list.slice(0, max)) {
        const b = button('sx-cover', '', () => goBook(book), book.title);
        const art = el('span', 'sx-cover-art');
        try { art.append(cover(book)); } catch {}
        b.append(art, el('small', '', book.title));
        const end = shortEnd(book);
        if (end) b.append(el('em', '', end));
        row.append(b);
      }
      if (!all && list.length > max) row.append(button('sx-more', `+ ${list.length - max}`, () => { row.classList.add('sx-covers-all'); draw(true); }, `Voir les ${list.length} livres`));
    };
    draw(false);
    parent.append(head, row);
  }
  // Date de fin sous la couverture : « 3 déc. », l'année seulement si ce n'est pas celle en cours.
  function shortEnd(book) {
    const y = +book.readingEnd?.year, m = +book.readingEnd?.month, d = +book.readingEnd?.day;
    if (!y || !m) return '';
    const month = new Intl.DateTimeFormat('fr-FR', {month: 'short'}).format(new Date(y, m - 1, 1));
    const year = y === now().getFullYear() ? '' : ` ${y}`;
    return d ? `${d} ${month}${year}` : `${month}${year || ' ' + y}`;
  }
  function frise(parent, steps) {
    const ol = el('ol', 'sx-frise');
    for (const s of steps) {
      const li = el('li', s.done ? 'on' : s.current ? 'cur' : '');
      li.innerHTML = `<span class="sx-dot" aria-hidden="true">${s.done ? '✦' : ''}</span><span><b>${esc(s.label)}</b>${s.sub ? `<small>${s.sub}</small>` : ''}${s.ratio !== undefined ? `<span class="sx-bar sx-bar-wide"><i style="inline-size:${(s.ratio * 100).toFixed(0)}%"></i></span>` : ''}</span>`;
      ol.append(li);
    }
    parent.append(ol);
  }
  function openSheet(b) {
    sheet(inner => {
      if (b.secret && !b.won) {
        inner.innerHTML = `${medal(b, 84)}<h3>Badge secret</h3><p class="sx-hint-big">« ${esc(b.hint)} »</p><p class="sx-note">Il se dévoile le jour où tu le gagnes.</p>`;
        return;
      }
      inner.innerHTML = `${medal(b, 84)}<h3>${esc(b.name)}</h3><p class="sx-rule">${esc(b.rule)}</p>`;
      const line = valueLine(b);
      if (line) inner.append(Object.assign(el('p', 'sx-value'), {innerHTML: line}));
      if (b.kind === 'tiers') {
        let currentSet = false;
        frise(inner, b.tiers.map(t => {
          if (t.at || t.undated && t.at) return {label: t.label, done: true, sub: t.book ? `Gagné ${when(t.at)} avec <i>${esc(t.book.title)}</i>` : `Gagné ${when(t.at)}`};
          if (!currentSet) { currentSet = true; const have = Math.min(b.value, t.threshold); return {label: t.label, current: true, sub: remaining(b, have, t.threshold), ratio: have / t.threshold}; }
          return {label: t.label};
        }));
      } else if (b.kind === 'checklist') {
        const have = b.items.filter(i => i.done).length;
        inner.append(Object.assign(el('p', 'sx-amount sx-center'), {textContent: `${have} sur ${b.items.length}`}), Object.assign(el('span', 'sx-bar sx-bar-mid'), {innerHTML: `<i style="inline-size:${(have / b.items.length * 100).toFixed(0)}%"></i>`}));
        frise(inner, b.items.map(i => ({label: i.label, done: i.done, current: !i.done, sub: i.done ? plural(i.count, 'livre', 'livres') : 'Il te manque celui-là'})));
      } else if (b.won) {
        const t = b.tiers[0];
        inner.append(Object.assign(el('p', 'sx-when'), {innerHTML: t.book ? `Gagné ${when(t.at)} avec <i>${esc(t.book.title)}</i>` : `Gagné ${when(t.at)}`}));
      } else if (b.progress?.need) {
        inner.append(Object.assign(el('p', 'sx-amount sx-center'), {textContent: `${b.progress.have} sur ${b.progress.need}`}), Object.assign(el('span', 'sx-bar sx-bar-mid'), {innerHTML: `<i style="inline-size:${(b.progress.have / b.progress.need * 100).toFixed(0)}%"></i>`}));
      } else if (b.progress?.text) inner.append(el('p', 'sx-when', b.progress.text));
      else inner.append(el('p', 'sx-note', 'Pas encore gagné'));
      coversBlock(inner, b.books || []);
    }, b.secret && !b.won ? 'Badge secret' : b.name);
  }
  function openChallenge(c) {
    const b = c.badge ? badgeById(c.badge) : null;
    sheet(inner => {
      const m = b ? medal(b, 78) : medal({glyph: 'seed', won: c.done, tiers: [{}], complete: c.done}, 78);
      inner.innerHTML = `${m}<p class="sx-kicker sx-center">${esc(c.kicker)}</p><h3>${esc(c.name)}</h3><p class="sx-rule">${esc(c.rule)}</p>`;
      const amount = c.kind === 'abecedaire' ? `${c.have} lettres sur 26` : c.kind === 'sceaux' ? `${c.have} sceaux sur ${c.need}` : c.kind === 'bingo' ? `${c.have} cases sur 9${c.lines ? ` · ${plural(c.lines, 'ligne', 'lignes')}` : ''}` : c.unit === 'pages' ? `${nf.format(c.have)} pages sur ${nf.format(c.need)}` : `${c.have} sur ${c.need}`;
      inner.append(Object.assign(el('p', 'sx-amount sx-center'), {textContent: amount + (c.daysLeft !== null && c.daysLeft !== undefined ? ` · ${plural(c.daysLeft, 'jour', 'jours')} restants` : '')}), Object.assign(el('span', 'sx-bar sx-bar-mid'), {innerHTML: `<i style="inline-size:${Math.max(3, c.have / c.need * 100).toFixed(0)}%"></i>`}));
      if (c.kind === 'abecedaire') {
        inner.append(Object.assign(el('div', 'sx-abc-big'), {innerHTML: c.letters.map(l => `<span class="${l.done ? 'on' : ''}" title="${esc(l.book?.title || '')}">${l.letter}</span>`).join('')}));
        if (c.missing.length) inner.append(el('p', 'sx-miss', `Il te manque : ${c.missing.join(', ')}`));
      }
      if (c.kind === 'sceaux') {
        inner.append(Object.assign(el('div', 'sx-seals-big'), {innerHTML: c.seals.map(x => `<span class="${x.done ? 'on' : ''}" title="${esc(x.book?.title || '')}"><b class="${/^[A-Z]/.test(x.kanji) ? 'latin' : ''}">${esc(x.kanji)}</b><small>${esc(x.label)}</small></span>`).join('')}));
        if (c.missing.length) inner.append(el('p', 'sx-miss', `Il te manque : ${c.missing.join(', ')}`));
      }
      if (c.kind === 'bingo') {
        inner.append(Object.assign(el('div', 'sx-bingo-big'), {innerHTML: c.cells.map(x => `<span class="${x.done ? 'on' : ''}">${esc(x.label)}</span>`).join('')}));
        const miss = c.cells.filter(x => !x.done).map(x => x.label);
        if (miss.length) inner.append(el('p', 'sx-miss', `Il te manque : ${miss.join(', ')}`));
      }
      // Pour finir, dans ta pile
      if (c.kind === 'abecedaire') {
        const withBooks = c.suggestions.filter(s => s.books.length);
        const without = c.suggestions.filter(s => !s.books.length).map(s => s.letter);
        if (c.missing.length) {
          const head = el('div', 'sx-head sx-head-small'); head.innerHTML = '<h3>Pour finir, dans ta pile</h3>';
          const list = el('div', 'sx-sugg');
          for (const s of withBooks) {
            const titles = s.books.map(byId).filter(Boolean);
            const row = el('div', 'sx-sugg-row');
            row.innerHTML = `<b>${s.letter}</b>`;
            const span = el('span');
            titles.slice(0, 3).forEach((book, i) => { if (i) span.append(' · '); const a = button('sx-link', esc(book.title), () => goBook(book)); span.append(a); });
            if (titles.length > 3) span.append(Object.assign(el('em'), {textContent: ` + ${titles.length - 3}`}));
            row.append(span); list.append(row);
          }
          if (without.length) list.append(el('p', 'sx-miss sx-left', `${without.join(', ')} : aucun livre dans ta pile pour l’instant`));
          inner.append(head, list);
        }
      } else if (!c.done && c.suggestions?.length) coversBlock(inner, c.suggestions, 'Pour finir, dans ta pile');
      coversBlock(inner, c.books || []);
      if (c.own) {
        const remove = button('sx-link sx-remove', 'Retirer ce défi', () => { save({challenges: (read().challenges || []).filter(x => x.id !== c.id)}); sheetOpen?.(); refreshPage(); });
        inner.append(remove);
      }
    }, c.name);
  }
  function refreshPage() { if (mountedIn?.isConnected) renderPage(mountedIn, page); }

  // ── créer un défi : des idées, puis une question par écran
  function openCreate() {
    const r = result();
    const list = books();
    const pile = list.filter(b => b.status === 'À lire');
    const readBooks = list.filter(b => b.status === 'Terminé');
    const key = v => String(v || '').trim().toLocaleLowerCase('fr');
    const sagasOpen = [...new Set(list.filter(b => b.saga && pile.some(p => key(p.saga) === key(b.saga)) && readBooks.some(x => key(x.saga) === key(b.saga))).map(b => b.saga))];
    const genreCount = new Map();
    for (const b of readBooks) for (const g of (b.genres || []).slice(0, 1)) genreCount.set(g, (genreCount.get(g) || 0) + 1);
    const pileGenres = [...new Set(pile.flatMap(b => (b.genres || []).slice(0, 1)))].sort((a, b) => (genreCount.get(a) || 0) - (genreCount.get(b) || 0));
    const today = now();
    const endYear = new Date(today.getFullYear(), 11, 31, 23, 59).getTime();
    const draft = {kind: 'books', count: 5, scope: 'all', until: endYear, untilKind: 'year', name: ''};
    const ideas = [
      sagasOpen[0] && {glyph: 'thread', title: 'Finir une saga', sub: `Ex. ${sagasOpen[0]}`, set: {kind: 'saga', saga: sagasOpen[0], count: pile.filter(p => key(p.saga) === key(sagasOpen[0])).length || 1, untilKind: 'none', until: null}},
      {glyph: 'stack', title: '5 livres de ma pile', sub: 'Avant la fin de l’année', set: {kind: 'books', count: 5, scope: 'pile', untilKind: 'year', until: endYear}},
      {glyph: 'calendar', title: 'Un livre par mois', sub: `Toute l’année ${today.getFullYear() + 1}`, set: {kind: 'books', count: 12, scope: 'all', untilKind: 'date', until: new Date(today.getFullYear() + 1, 11, 31, 23, 59).getTime(), start: new Date(today.getFullYear() + 1, 0, 1).getTime()}},
      pileGenres[0] && {glyph: 'compass', title: 'Un genre que je lis peu', sub: `Ex. ${pileGenres[0]}`, set: {kind: 'genre', genre: pileGenres[0], count: 1, untilKind: 'none', until: null}},
      {glyph: 'bookmark', title: 'Ma liste à moi', sub: 'Je choisis les livres un par un', set: {kind: 'list', bookIds: [], untilKind: 'none', until: null}},
    ].filter(Boolean);
    const layer = el('section', 'sx-create');
    layer.setAttribute('role', 'dialog'); layer.setAttribute('aria-modal', 'true'); layer.setAttribute('aria-label', 'Créer mon défi');
    const opener = document.activeElement;
    root.append(layer);
    requestAnimationFrame(() => { layer.dataset.open = ''; });
    let step = 0, fromIdea = '';
    const close = () => { delete layer.dataset.open; setTimeout(() => layer.remove(), 260); document.removeEventListener('keydown', esc_); opener?.focus?.({preventScroll: true}); };
    const esc_ = event => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', esc_);
    const option = (glyph, title, sub, on, onPick, chevron = false) => {
      const b = button('sx-kind' + (on ? ' on' : ''), `${medal({glyph, won: on, tiers: [{}, {}], complete: false}, 44, on ? 'won' : 'off')}<span><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${chevron ? '<em aria-hidden="true">›</em>' : ''}`, onPick);
      b.setAttribute('aria-pressed', String(Boolean(on)));
      return b;
    };
    const summary = () => {
      const until = draft.until ? `avant le ${dateLabel({y: new Date(draft.until).getFullYear(), m: new Date(draft.until).getMonth() + 1, d: new Date(draft.until).getDate()})}` : 'sans date limite';
      if (draft.kind === 'pages') return `Lire ${nf.format(draft.count)} pages ${until}`;
      if (draft.kind === 'saga') return `Finir ${plural(draft.count, 'tome', 'tomes')} de ${draft.saga} ${until}`;
      if (draft.kind === 'genre') return `Finir ${plural(draft.count, 'livre', 'livres')} ${draft.genre} ${until}`;
      if (draft.kind === 'list') return `Finir ${plural((draft.bookIds || []).length, 'livre choisi', 'livres choisis')} ${until}`;
      return `Finir ${plural(draft.count, 'livre', 'livres')}${draft.scope === 'pile' ? ' de ta pile à lire' : ''} ${until}`;
    };
    const defaultName = () => draft.kind === 'saga' ? `Finir ${draft.saga}` : draft.kind === 'genre' ? `Un ${draft.genre}` : draft.kind === 'list' ? 'Ma liste à moi' : draft.kind === 'pages' ? `${nf.format(draft.count)} pages` : `${draft.count} livres${draft.scope === 'pile' ? ' de ma pile' : ''}`;
    function draw() {
      layer.replaceChildren();
      const bar = el('div', 'sx-create-top');
      bar.append(button('sx-round', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="m15 5-7 7 7 7"/></svg>', () => { if (step === 0) close(); else { step--; draw(); } }, step === 0 ? 'Fermer' : 'Étape précédente'), Object.assign(el('h2'), {textContent: 'Créer mon défi'}), el('span'));
      const body = el('div', 'sx-create-body');
      layer.append(bar, body);
      const next = (label = 'Suivant', ok = true) => { const b = button('sx-button', label, () => { if (!ok) return; step++; draw(); }); if (!ok) b.disabled = true; return b; };
      const dots = n => Object.assign(el('div', 'sx-steps'), {innerHTML: `${[1, 2, 3, 4].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}<span>Étape ${n} sur 4</span>`});
      const from = () => fromIdea ? Object.assign(el('p', 'sx-from'), {textContent: `✦ D’après l’idée « ${fromIdea} »`}) : '';
      if (step === 0) {
        body.append(Object.assign(el('h3', 'sx-create-title'), {textContent: 'Des idées pour commencer'}), el('p', 'sx-miss sx-left', 'Touche une idée pour la reprendre, tu pourras tout changer'));
        const list_ = el('div', 'sx-kinds');
        for (const idea of ideas) list_.append(option(idea.glyph, idea.title, idea.sub, false, () => { Object.assign(draft, {scope: 'all', start: null}, idea.set); fromIdea = idea.title; step = 1; draw(); }, true));
        body.append(list_, button('sx-button sx-outline sx-wide', 'Partir de zéro', () => { fromIdea = ''; step = 1; draw(); }));
      }
      if (step === 1) {
        body.append(dots(1), from(), Object.assign(el('h3', 'sx-create-title'), {textContent: 'Ton défi, c’est…'}));
        const kinds = el('div', 'sx-kinds');
        for (const [kind, glyph, title, sub] of [['books', 'book', 'Lire des livres', 'Un nombre de livres'], ['pages', 'stack', 'Lire des pages', 'Un nombre de pages'], ['saga', 'thread', 'Finir une saga', 'Une de tes sagas en cours'], ['genre', 'compass', 'Un genre', 'Un genre ou un thème'], ['list', 'bookmark', 'Des livres que je choisis', 'Une petite liste rien qu’à toi']]) {
          if (kind === 'saga' && !sagasOpen.length) continue;
          kinds.append(option(glyph, title, sub, draft.kind === kind, () => { draft.kind = kind; if (kind === 'pages' && draft.count < 100) draft.count = 2000; if (kind === 'books' && draft.count > 100) draft.count = 5; if (kind === 'saga' && !draft.saga) draft.saga = sagasOpen[0]; if (kind === 'genre' && !draft.genre) draft.genre = pileGenres[0] || ''; draw(); }));
        }
        body.append(kinds, next());
      }
      if (step === 2) {
        body.append(dots(2), from());
        if (draft.kind === 'books' || draft.kind === 'pages') {
          const pages = draft.kind === 'pages';
          body.append(Object.assign(el('h3', 'sx-create-title'), {textContent: pages ? 'Combien de pages ?' : 'Combien de livres ?'}));
          const stepper = el('div', 'sx-stepper');
          const value = el('b', '', nf.format(draft.count));
          const bump = d => { draft.count = Math.max(pages ? 100 : 1, draft.count + d); value.textContent = nf.format(draft.count); };
          stepper.append(button('sx-round', '−', () => bump(pages ? -500 : -1), 'Moins'), value, button('sx-round', '+', () => bump(pages ? 500 : 1), 'Plus'), el('em', '', pages ? 'pages' : 'livres'));
          body.append(stepper);
          if (!pages) {
            body.append(el('p', 'sx-label', 'Lesquels comptent'));
            const k = el('div', 'sx-kinds');
            k.append(option('book', 'Tous les livres', 'Tout ce que tu finis', draft.scope !== 'pile', () => { draft.scope = 'all'; draw(); }), option('stack', 'Seulement ma pile', 'Les livres déjà dans ta pile à lire', draft.scope === 'pile', () => { draft.scope = 'pile'; draw(); }));
            body.append(k);
          }
          body.append(next());
        } else if (draft.kind === 'saga') {
          body.append(Object.assign(el('h3', 'sx-create-title'), {textContent: 'Quelle saga ?'}));
          const k = el('div', 'sx-kinds');
          for (const s of sagasOpen) { const left = pile.filter(p => key(p.saga) === key(s)).length; k.append(option('thread', s, plural(left, 'tome dans ta pile', 'tomes dans ta pile'), draft.saga === s, () => { draft.saga = s; draft.count = left || 1; draw(); })); }
          body.append(k, next());
        } else if (draft.kind === 'genre') {
          body.append(Object.assign(el('h3', 'sx-create-title'), {textContent: 'Quel genre ?'}));
          const chips = el('div', 'sx-chips sx-chips-left');
          for (const g of pileGenres) { const c = button('sx-chip', esc(g), () => { draft.genre = g; draw(); }); c.setAttribute('aria-pressed', String(draft.genre === g)); chips.append(c); }
          const stepper = el('div', 'sx-stepper');
          const value = el('b', '', String(draft.count));
          stepper.append(button('sx-round', '−', () => { draft.count = Math.max(1, draft.count - 1); value.textContent = String(draft.count); }, 'Moins'), value, button('sx-round', '+', () => { draft.count++; value.textContent = String(draft.count); }, 'Plus'), el('em', '', 'livres'));
          body.append(chips, el('p', 'sx-label', 'Combien'), stepper, next('Suivant', Boolean(draft.genre)));
        } else {
          body.append(Object.assign(el('h3', 'sx-create-title'), {textContent: 'Quels livres ?'}), el('p', 'sx-miss sx-left', 'Choisis dans ta pile à lire'));
          const k = el('div', 'sx-pick');
          draft.bookIds ||= [];
          for (const book of pile) {
            const on = draft.bookIds.includes(book.id);
            const b = button('sx-pick-row' + (on ? ' on' : ''), `<span class="sx-check" aria-hidden="true">${on ? '✓' : ''}</span><span><b>${esc(book.title)}</b><small>${esc(book.author || '')}</small></span>`, () => { draft.bookIds = on ? draft.bookIds.filter(id => id !== book.id) : [...draft.bookIds, book.id]; draw(); });
            b.setAttribute('aria-pressed', String(on));
            k.append(b);
          }
          body.append(k, next(`Suivant · ${plural(draft.bookIds.length, 'livre', 'livres')}`, draft.bookIds.length > 0));
        }
      }
      if (step === 3) {
        body.append(dots(3), from(), Object.assign(el('h3', 'sx-create-title'), {textContent: 'Jusqu’à quand ?'}));
        const endMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59).getTime();
        const lab = t => dateLabel({y: new Date(t).getFullYear(), m: new Date(t).getMonth() + 1, d: new Date(t).getDate()});
        const k = el('div', 'sx-kinds');
        k.append(
          option('calendar', 'Fin du mois', lab(endMonth), draft.untilKind === 'month', () => { Object.assign(draft, {untilKind: 'month', until: endMonth}); draw(); }),
          option('calendar', 'Fin de l’année', lab(endYear), draft.untilKind === 'year', () => { Object.assign(draft, {untilKind: 'year', until: endYear}); draw(); }),
          option('calendar', 'Une date', draft.untilKind === 'date' && draft.until ? lab(draft.until) : 'Tu choisis le jour', draft.untilKind === 'date', () => { draft.untilKind = 'date'; draw(); body.querySelector('.sx-date')?.focus(); }),
          option('thread', 'Sans date', 'Tu prends ton temps', draft.untilKind === 'none', () => { Object.assign(draft, {untilKind: 'none', until: null}); draw(); }));
        body.append(k);
        if (draft.untilKind === 'date') {
          const input = el('input', 'sx-date'); input.type = 'date';
          if (draft.until) input.value = new Date(draft.until - new Date(draft.until).getTimezoneOffset() * 60000).toISOString().slice(0, 10);
          input.addEventListener('change', () => { const [y, m, d] = input.value.split('-').map(Number); if (y) draft.until = new Date(y, m - 1, d, 23, 59).getTime(); });
          body.append(input);
        }
        body.append(next());
      }
      if (step === 4) {
        if (!draft.name) draft.name = defaultName();
        body.append(dots(4), Object.assign(el('h3', 'sx-create-title'), {textContent: 'Ton défi'}));
        const box = el('div', 'sx-recap');
        box.innerHTML = medal({glyph: {books: 'book', pages: 'stack', saga: 'thread', genre: 'compass', list: 'bookmark'}[draft.kind], won: true, tiers: [{}, {}], complete: false}, 84, 'won');
        const name = el('input', 'sx-name-input'); name.value = draft.name; name.setAttribute('aria-label', 'Nom du défi');
        name.addEventListener('input', () => { draft.name = name.value; });
        box.append(name, el('small', '', 'Touche le nom pour le changer'), Object.assign(el('p'), {textContent: summary()}));
        body.append(box);
        const create = button('sx-button', 'Créer mon défi', () => {
          const item = {id: 'd' + Date.now().toString(36), name: (draft.name || defaultName()).trim(), kind: draft.kind, count: draft.kind === 'list' ? (draft.bookIds || []).length : draft.count, scope: draft.scope, saga: draft.saga, genre: draft.genre, bookIds: draft.bookIds, start: draft.start || Date.now(), until: draft.until || null, summary: summary()};
          save({challenges: [...(read().challenges || []), item]});
          close();
          page.tab = 'defis';
          refreshPage();
        });
        body.append(create, button('sx-link sx-center', 'Revenir en arrière', () => { step = 3; draw(); }));
      }
      layer.querySelector('h3, .sx-kind, button')?.focus?.({preventScroll: true});
    }
    draw();
  }

  // ── la petite fête
  const toastBox = () => root.querySelector('.sx-toasts') || root.appendChild(el('div', 'sx-toasts'));
  function toast(html, onOpen) {
    const t = button('sx-toast', html, () => { hide(); onOpen?.(); });
    t.setAttribute('role', 'status');
    toastBox().append(t);
    requestAnimationFrame(() => requestAnimationFrame(() => { t.dataset.open = ''; }));
    let timer = setTimeout(hide, 4500);
    t.addEventListener('pointerenter', () => clearTimeout(timer));
    t.addEventListener('pointerleave', () => { timer = setTimeout(hide, 2500); });
    function hide() { clearTimeout(timer); delete t.dataset.open; setTimeout(() => t.remove(), 420); }
  }
  function bigCard(build, label) {
    const over = el('div', 'sx-over sx-over-center');
    const card = el('section', 'sx-celebrate');
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', label); card.tabIndex = -1;
    const close = () => { delete over.dataset.open; delete card.dataset.open; setTimeout(() => { over.remove(); card.remove(); }, 260); document.removeEventListener('keydown', key); };
    const key = event => { if (event.key === 'Escape') close(); };
    build(card, close);
    root.append(over, card);
    requestAnimationFrame(() => { over.dataset.open = ''; card.dataset.open = ''; card.focus({preventScroll: true}); });
    over.addEventListener('click', close);
    document.addEventListener('keydown', key);
    return close;
  }
  // Un badge manga s'ouvre côté Mangas, un badge roman côté Romans (les défis globaux restent où tu es).
  const showSide = side => { if ((side === 'romans' || side === 'mangas') && side !== currentKind()) setKind?.(side); };
  const goToBadge = b => { showSide(b.scope); openPage?.(); setTimeout(() => openSheet(b), 380); };
  const newLabel = (b, word = 'badge') => `Nouveau ${word}${b.scope === 'mangas' ? ' manga' : ''}`;
  function celebrateOne(e) {
    const b = badgeById(e.badge);
    if (!b) return;
    const tier = b.tiers[e.index];
    if (!e.rare) {
      toast(`${medal(b, 44)}<span><b>${b.tiers.length > 1 ? `${newLabel(b, 'palier')} : ${esc(b.name)}` : `${newLabel(b)} : ${esc(b.name)}`}</b><small>${esc(b.tiers.length > 1 ? tier.label : b.rule)} · voir</small></span>`, () => goToBadge(b));
      return;
    }
    const kicker = b.secret ? 'Badge secret trouvé' : b.tiers.length > 1 ? 'Palier rare' : newLabel(b);
    const sub = b.tiers.length > 1 ? tier.label : b.secret ? `« ${b.hint} »` : '';
    const steps = b.tiers.length > 1 ? `<div class="sx-mini-frise">${b.tiers.map((t, i) => `<span class="${i <= e.index ? 'on' : ''}">${esc(t.label)}</span>`).join('<i></i>')}</div>` : '';
    bigCard((card, close) => {
      card.innerHTML = `<p class="sx-kicker">✦ ${kicker} ✦</p><div class="sx-halo">${sparkles(8)}${RAYS}${medal(b, 132)}</div><h3>${esc(b.name)}</h3>${sub ? `<p class="sx-sub">${esc(sub)}</p>` : ''}<p class="sx-note">${esc(b.rule)}${tier.book ? ` · avec <i>${esc(tier.book.title)}</i>` : ''}</p>${steps}`;
      const actions = el('div', 'sx-actions');
      actions.append(button('sx-button', 'Voir le badge', () => { close(); goToBadge(b); }), button('sx-link', 'Continuer', close));
      card.append(actions);
    }, `${kicker} : ${b.name}`);
  }
  function celebrateMany(list) {
    const items = list.map(e => ({e, b: badgeById(e.badge)})).filter(x => x.b);
    if (!items.length) return;
    if (!items.some(x => x.e.rare)) {
      const sides = new Set(items.map(x => x.b.scope).filter(side => side !== 'global'));
      toast(`<span class="sx-stack3">${items.slice(0, 3).map(x => medal(x.b, 34)).join('')}</span><span><b>${plural(items.length, 'nouveau badge', 'nouveaux badges')}</b><small>${esc(items.map(x => x.b.name).join(', '))} · voir</small></span>`, () => { if (sides.size === 1) showSide([...sides][0]); openPage?.(); });
      return;
    }
    bigCard((card, close) => {
      card.innerHTML = `<p class="sx-kicker">✦ ${plural(items.length, 'nouveau badge', 'nouveaux badges')} ✦</p><div class="sx-halo sx-halo-low">${sparkles(8)}${RAYS}<div class="sx-trio">${items.slice(0, 3).map((x, i) => medal(x.b, i === 1 ? 96 : 72)).join('')}</div></div><div class="sx-trio-names">${items.slice(0, 3).map(x => `<span><b>${esc(x.b.name)}</b><small>${esc(x.b.secret ? 'Secret trouvé' : x.b.tiers.length > 1 ? x.b.tiers[x.e.index].label : 'Nouveau badge')}</small></span>`).join('')}</div>${items.length > 3 ? `<p class="sx-note">et ${plural(items.length - 3, 'autre', 'autres')}</p>` : ''}`;
      const actions = el('div', 'sx-actions');
      const sides = new Set(items.map(x => x.b.scope).filter(side => side !== 'global'));
      actions.append(button('sx-button', 'Voir mes succès', () => { close(); if (sides.size === 1) showSide([...sides][0]); openPage?.(); }), button('sx-link', 'Continuer', close));
      card.append(actions);
    }, 'Nouveaux badges');
  }
  function welcome(r) {
    const recent = [...new Map([...r.events].reverse().map(e => [e.badge, e])).values()].slice(0, 6).map(e => badgeById(e.badge)).filter(Boolean);
    bigCard((card, close) => {
      const with_ = [r.finished.romans ? plural(r.finished.romans, 'livre lu', 'livres lus') : '', r.finished.mangas ? plural(r.finished.mangas, 'tome de manga', 'tomes de manga') : ''].filter(Boolean).join(' et tes ');
      card.innerHTML = `<p class="sx-kicker">✦ Tes lectures comptent déjà ✦</p><div class="sx-halo sx-halo-low">${sparkles(8)}${RAYS}<div class="sx-six">${recent.map(b => medal(b, 58)).join('')}</div></div><h3>${plural(r.won, 'badge', 'badges')}</h3><p class="sx-sub">gagnés avec tes ${with_}</p><p class="sx-note">Tout ce que tu as lu avant compte, avec ses vraies dates.</p>`;
      const actions = el('div', 'sx-actions');
      actions.append(button('sx-button', 'Découvrir mes succès', () => { close(); openPage?.(); }), button('sx-link', 'Plus tard', close));
      card.append(actions);
    }, 'Tes lectures comptent déjà');
  }
  // Une seule fois, quand les mangas ont reçu leurs propres succès : ce qu'ils ont déjà gagné, sans une pluie de petites fêtes.
  function welcomeMangas(r) {
    const won = r.badges.filter(b => b.scope === 'mangas' && b.won);
    const recent = [...new Map([...r.events].reverse().filter(e => e.scope === 'mangas').map(e => [e.badge, e])).values()].slice(0, 6).map(e => badgeById(e.badge)).filter(Boolean);
    bigCard((card, close) => {
      card.innerHTML = `<p class="sx-kicker">✦ Tes mangas ont leurs succès ✦</p><div class="sx-halo sx-halo-low">${sparkles(8)}${RAYS}<div class="sx-six">${recent.map(b => medal(b, 58)).join('')}</div></div><h3>${plural(won.length, 'badge manga', 'badges mangas')}</h3><p class="sx-sub">gagnés avec tes ${plural(r.finished.mangas, 'tome lu', 'tomes lus')}</p><p class="sx-note">Romans et mangas ont maintenant chacun leurs badges et leurs défis. Les défis globaux comptent les deux.</p>`;
      const actions = el('div', 'sx-actions');
      actions.append(button('sx-button', 'Voir mes succès mangas', () => { close(); showSide('mangas'); openPage?.(); }), button('sx-link', 'Plus tard', close));
      card.append(actions);
    }, 'Tes mangas ont leurs succès');
  }
  // Compare les paliers gagnés à ceux déjà vus (gardés sur le compte, pareil sur tous les appareils).
  let checking = null;
  function check() {
    clearTimeout(checking);
    checking = setTimeout(function run() {
      // Pendant la fiche de fin de lecture, la fête attend qu'elle soit fermée.
      if (quiet()) { checking = setTimeout(run, 1500); return; }
      try { celebrateNew(); } catch {}
    }, 700);
  }
  // La grille du bingo et le défi du mois tirés aujourd'hui sont gardés avec ses succès, partagés entre ses appareils.
  function keepDraws({bingo = {}, mois = {}} = {}) {
    if (!Object.keys(bingo).length && !Object.keys(mois).length) return;
    const kept = read().tirages || {};
    save({tirages: {bingo: {...bingo, ...(kept.bingo || {})}, mois: {...mois, ...(kept.mois || {})}}});
  }
  function celebrateNew() {
    {
      const list = books();
      if (!list.some(b => b.status === 'Terminé')) return;
      const r = result();
      keepDraws(r.draws);
      const state = read();
      const keys = r.events.map(e => e.key);
      if (!state.welcomed) {
        save({welcomed: true, mangasWelcomed: true, seen: keys});
        if (r.won) welcome(r);
        return;
      }
      // Passage aux succès séparés : tout ce qui est déjà gagné est rangé comme vu, et une seule carte montre les badges mangas.
      if (!state.mangasWelcomed) {
        save({mangasWelcomed: true, seen: [...new Set([...(state.seen || []), ...keys])]});
        if (r.badges.some(b => b.scope === 'mangas' && b.won)) welcomeMangas(r);
        return;
      }
      const seen = new Set(state.seen || []);
      const fresh = r.events.filter(e => !seen.has(e.key));
      if (!fresh.length) return;
      save({seen: [...seen, ...fresh.map(e => e.key)]});
      // Un même badge qui passe deux paliers d'un coup : on garde le plus haut.
      const top = [...new Map(fresh.map(e => [e.badge, e])).values()];
      if (top.length === 1) celebrateOne(top[0]); else celebrateMany(top);
    }
  }

  // ── accès : pastille du profil et petite ligne de l'Objectif
  // Sans précision : tous les badges (pastille du profil). Avec « romans » ou « mangas » : ce côté et les défis globaux.
  function summary(side) {
    const r = result();
    if (side !== 'romans' && side !== 'mangas') return {won: r.won, total: r.total};
    const v = view(r, side);
    return {won: v.won, total: v.total};
  }
  function recordQuiz(ids, random = false) {
    const picks = (read().quizPicks || []).filter(p => !ids.includes(p.id));
    save({quizPicks: [...picks, ...ids.map(id => ({id, at: Date.now(), random}))].slice(-60)});
  }
  return {renderPage, summary, check, back, get inFamily() { return Boolean(page.family && mountedIn?.isConnected); }, openSheet: id => { const b = badgeById(id); if (b) openSheet(b); }, recordQuiz, icon: SPARK};
}
