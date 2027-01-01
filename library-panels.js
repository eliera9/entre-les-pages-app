// Ma bibliothèque : les fenêtres « Filtres » et « Trier par », adaptées à chaque onglet (Tous, Pile, Lus ; romans, mangas).
// Répartition et dessin choisis par la lectrice le 28 décembre 2026. Découverte garde ses propres fenêtres (app.js).
import {NOIRCEUR, SPICE, ENVIES, SAISONS, enviesOf, saisonsOf} from './promesse.js?v=envies-1';

const TABS = {all: 1, pile: 2, finished: 4};
const PARTS = ['Le livre', 'L’ambiance', 'Ma lecture'];
const ICONS = {
  genre: 'M4 5c4-1 6 0 8 2 2-2 4-3 8-2v12c-4-1-6 0-8 2-2-2-4-3-8-2zM12 7v12M5 3h3',
  subgenre: 'M4 8h10l6 6-6 6-10-10zM7 8V5h9l6 6m-14 0h.1',
  trope: 'M12 3l1.7 6.3L20 11l-6.3 1.7L12 19l-1.7-6.3L4 11l6.3-1.7zM19 4h4m-2-2v4',
  author: 'M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6',
  saga: 'M5 4h4v16H5zM9 6h4v14H9zM14 6l4-1 3 14-4 1z',
  page: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  moon: 'M19 14.5A8 8 0 1 1 10 4.5a6.5 6.5 0 0 0 9 10z',
  flame: 'M12 3c1 4 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 1.5 1.5 2 2 2 .8-2.5 0-5 1-8.5z',
  face: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M9 10v.1M15 10v.1M8.5 14c2 2.5 5 2.5 7 0',
  leaf: 'M5 19C5 10 10 5 19 5c0 9-5 14-14 14zM5 19l8-8',
  heart: 'M12 20C9 17.4 3 13.8 3 8.6c0-4.5 6-5.4 9-1.7 3-3.7 9-2.8 9 1.7 0 5.2-6 8.8-9 11.4Z',
  status: 'M7 3h10v18l-5-4-5 4z',
  star: 'M12 3l2.5 5.8 6.2.7-4.6 4.1 1.3 6.2L12 16.5l-5.4 3.3 1.3-6.2-4.6-4.1 6.2-.7Z',
  pen: 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  seal: 'M5 5h14v14H5zM9 9h6M12 9v7M9.5 13h5',
  steps: 'M4 19h5v-4h5v-4h5V7',
  letters: 'M4 18L8 6l4 12M5.5 14h5M15 7h5l-5 10h5',
  plus: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 8.5v7M8.5 12h7',
  hourglass: 'M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9',
  done: 'M5 4h14v16H5zM8.5 12l2.5 2.5 4.5-5',
  headphones: 'M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3',
  dice: 'M5 5h14v14H5zM9 9v.1M15 15v.1M12 12v.1M15 9v.1M9 15v.1',
  shrink: 'M4 7h16M4 12h10M4 17h5',
  grow: 'M4 7h5M4 12h10M4 17h16',
};
// [critère, nom, dessin, partie, onglets des romans, onglets des mangas] : 1 = Tous, 2 = Pile, 4 = Lus.
const FILTERS = [
  // Une seule pastille, « Livres audio » (choix de la lectrice, 1er janvier 2027).
  ['audio', 'Lire ou écouter', 'headphones', 0, 7, 0],
  ['genre', 'Genre', 'genre', 0, 7, 7],
  ['subgenre', 'Sous-genre', 'subgenre', 0, 7, 0],
  ['trope', 'Tropes', 'trope', 0, 7, 0],
  ['author', 'Autrice ou auteur', 'author', 0, 7, 7],
  ['type', 'Type de manga', 'seal', 0, 0, 7],
  ['form', 'Saga ou livre seul', 'saga', 0, 7, 0],
  ['complete', 'Série complète ou à compléter', 'saga', 0, 0, 7],
  ['length', 'Nombre de pages', 'page', 0, 7, 0],
  ['dark', 'Côté sombre', 'moon', 1, 7, 0],
  ['spice', 'Ça chauffe', 'flame', 1, 7, 0],
  ['mood', 'Mon envie du moment', 'face', 1, 3, 0],
  ['season', 'Saison', 'leaf', 1, 7, 0],
  ['heart', 'Coups de cœur', 'heart', 2, 5, 5],
  ['status', 'Statut de lecture', 'status', 2, 1, 1],
  ['progress', 'Où j’en suis dans la série', 'steps', 2, 0, 7],
  ['priority', 'Priorité de lecture', 'star', 2, 3, 3],
  ['rating', 'Ma note', 'pen', 2, 5, 5],
  ['year', 'Année de lecture', 'calendar', 2, 5, 5],
];
const SORTS = [
  ['title', 'Titre A–Z', 'letters', 0, 7, 7],
  ['author', 'Autrice ou auteur A–Z', 'author', 0, 7, 7],
  ['release', 'Date de sortie', 'calendar', 0, 7, 5],
  ['pages', 'Du plus court au plus long', 'page', 0, 7, 0],
  ['longest', 'Plus longues séries d’abord', 'grow', 0, 0, 5],
  ['dark', 'Du plus doux au plus sombre', 'moon', 1, 7, 0],
  ['spice', 'Du moins au plus spicy', 'flame', 1, 7, 0],
  ['added', 'Derniers ajouts', 'plus', 2, 7, 7],
  ['oldest', 'Les plus anciens de ma pile', 'hourglass', 2, 3, 0],
  ['priority', 'Priorité de lecture', 'star', 2, 3, 3],
  ['read', 'Date de lecture', 'done', 2, 5, 5],
  ['rating', 'Ma note', 'pen', 2, 5, 0],
  ['started', {romans: 'Sagas commencées d’abord', mangas: 'Séries commencées d’abord'}, 'saga', 2, 5, 5],
  ['remaining', 'Moins de tomes à lire d’abord', 'shrink', 2, 0, 3],
  ['random', 'Au hasard', 'dice', 2, 7, 0],
];
const offered = (list, tab, kind) => list.filter(row => row[kind === 'mangas' ? 5 : 4] & (TABS[tab] || 0));
const SEARCHED = {genre: 'un genre', subgenre: 'un sous-genre', trope: 'un trope', author: 'un nom'};
const HEART = 'Seulement mes coups de cœur';
const RATINGS = ['5 étoiles', '4 et 4,5 étoiles', '3 et 3,5 étoiles', 'Moins de 3 étoiles'];
const LENGTHS = ['Moins de 300 pages', '300 à 500 pages', 'Plus de 500 pages'];
const FORMS = ['Une saga', 'Un livre seul'];
const PROGRESS = {'À lire': 'Pas commencée', 'En cours': 'Commencée', 'Terminé': 'Finie'};
const COMPLETE = ['Série complète', 'Il manque des tomes'];
const LABELS = {status: {'Terminé': 'Lu'}, priority: {'En premier': 'En priorité'}};
const AUDIO = 'Livres audio';
const EMPTY = {audio: 'Aucun livre audio ici pour l’instant.', heart: 'Aucun coup de cœur ici pour l’instant.', rating: 'Aucune note ici pour l’instant.', type: 'Aucun type indiqué pour l’instant. Il se choisit dans la fiche de la série.'};
const words = list => list.map(row => row[1]);
const level = value => value === null || value === undefined || value === '' ? NaN : Number(value);

// tools : ce que l'app sait déjà faire (books, key, sagaGroup, sagaKey, total, finishedAt, statuses…).
export function createLibraryPanels(tools) {
  const {key} = tools;
  // Deux façons d'écrire la même autrice ne font qu'un choix.
  const idOf = (kind, value) => kind === 'author' ? tools.person(value) : key(value);
  let seed = Math.random();
  let memo = {at: 0, size: -1, series: new Map()};
  // Où elle en est dans chaque saga ou série ; recalculé au plus deux fois par seconde.
  function series(book) {
    if (!tools.sagaGroup(book)) return null;
    const books = tools.books(), now = performance.now();
    if (memo.size !== books.length || now - memo.at > 500) memo = {at: now, size: books.length, series: new Map()};
    const id = tools.sagaKey(book);
    let found = memo.series.get(id);
    if (found) return found;
    const manga = (() => { try { return globalThis.ElpMangaSerie?.mangaContext?.(book, books) || null; } catch { return null; } })();
    const facts = manga && globalThis.ElpMangaSerie.seriesFacts?.(manga);
    const volumes = manga ? [...manga.numbered, ...manga.extras] : books.filter(other => tools.sagaGroup(other) && tools.sagaKey(other) === id);
    const read = volumes.filter(other => other.status === 'Terminé');
    const total = manga ? manga.total : Math.max(volumes.length, tools.total(tools.sagaGroup(book), volumes) || 0);
    const finished = volumes.length > 0 && read.length === volumes.length && (read.length >= total || volumes.some(other => other.sagaFinished));
    const started = read.length > 0 || volumes.some(other => other.status === 'En cours');
    const owned = manga ? manga.numbered.length : volumes.length;
    found = {total, read: manga ? manga.read.length : read.length, owned, seal: manga?.seal?.[0] || '',
      rating: facts?.rating || 0, heart: facts?.coupDeCoeur === true,
      status: manga ? manga.status : finished ? 'Terminé' : started ? 'En cours' : 'À lire',
      lastRead: Math.max(0, ...read.map(tools.finishedAt))};
    memo.series.set(id, found);
    return found;
  }

  const read = {
    genre: book => book.genres || [], subgenre: book => book.subgenres || [], trope: book => book.tropes || [],
    author: book => [book.author], status: book => [book.status], priority: book => [book.readingPriority],
    heart: book => book.coupDeCoeur || tools.isManga(book) && series(book)?.heart ? [HEART] : [],
    type: book => [series(book)?.seal],
    audio: book => globalThis.ElpEcoutes?.hasAudio(book) ? [AUDIO] : [],
    form: book => [FORMS[tools.sagaGroup(book) ? 0 : 1]],
    complete: book => { const found = series(book); return found?.total ? [COMPLETE[found.owned >= found.total ? 0 : 1]] : []; },
    progress: book => [PROGRESS[series(book)?.status]],
    length: book => { const pages = Number(book.pageCount); return pages > 0 ? [LENGTHS[pages < 300 ? 0 : pages <= 500 ? 1 : 2]] : []; },
    dark: book => [NOIRCEUR.find(([value]) => value === level(book.promesse?.noirceur))?.[1]],
    spice: book => [SPICE.find(([value]) => value === level(book.promesse?.spice))?.[1]],
    mood: book => ENVIES.filter(([id]) => enviesOf(book).includes(id)).map(row => row[1]),
    season: book => SAISONS.filter(([id]) => saisonsOf(book).includes(id)).map(row => row[1]),
    rating: book => { const note = Number(book.rating) || (tools.isManga(book) && book.status === 'Terminé' ? series(book)?.rating : 0) || 0; return note > 0 ? [RATINGS[note >= 5 ? 0 : note >= 4 ? 1 : note >= 3 ? 2 : 3]] : []; },
    year: book => { const time = book.status === 'Terminé' ? tools.finishedAt(book) : 0; return time ? [String(new Date(time).getFullYear())] : []; },
  };
  const values = (book, kind) => (read[kind]?.(book) || []).filter(Boolean);
  const ORDER = {status: () => tools.statuses, priority: () => ['En premier', 'Bientôt', 'Plus tard'], rating: () => RATINGS, length: () => LENGTHS, form: () => FORMS,
    complete: () => COMPLETE, progress: () => Object.values(PROGRESS), dark: () => words(NOIRCEUR), spice: () => words(SPICE), mood: () => words(ENVIES), season: () => words(SAISONS)};
  // Les choix d'un critère dans l'onglet ouvert, avec leur nombre de livres ; « Slow burn » et « slow burn » ne font qu'un.
  function choices(kind, books) {
    const found = new Map();
    for (const book of books) for (const id of new Set(values(book, kind).map(value => idOf(kind, value)))) {
      const label = values(book, kind).find(value => idOf(kind, value) === id);
      const entry = found.get(id) || {id, count: 0, names: new Map()};
      entry.count++;
      entry.names.set(label, (entry.names.get(label) || 0) + 1);
      found.set(id, entry);
    }
    const list = [...found.values()].map(entry => ({id: entry.id, count: entry.count, value: [...entry.names].sort((a, b) => b[1] - a[1])[0][0]}));
    const order = ORDER[kind]?.().map(key);
    if (order) return list.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    if (kind === 'year') return list.sort((a, b) => Number(b.value) - Number(a.value));
    return list.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'fr'));
  }
  const matches = (book, filters) => Object.entries(filters).every(([kind, wanted]) => !wanted?.length || !read[kind]
    || kind === 'heart' && values(book, kind).length > 0 || wanted.some(label => values(book, kind).some(value => idOf(kind, value) === idOf(kind, label))));

  // Rang d'un livre ou d'une saga pour un tri : le plus petit d'abord, Infinity à la fin. null : tri déjà connu de l'app.
  const average = (list, get) => { const known = list.map(get).filter(Number.isFinite); return known.length ? known.reduce((sum, value) => sum + value, 0) / known.length : Infinity; };
  const ranks = {
    pages: ({volumes}) => average(volumes, book => Number(book.pageCount) > 0 ? Number(book.pageCount) : NaN),
    dark: ({volumes}) => average(volumes, book => level(book.promesse?.noirceur)),
    spice: ({volumes}) => average(volumes, book => level(book.promesse?.spice)),
    rating: ({volumes}) => { const note = average(volumes, book => Number(book.rating) > 0 ? Number(book.rating) : NaN); return note === Infinity ? note : -note; },
    oldest: ({volumes}) => Math.min(...volumes.filter(book => book.status === 'À lire').map(book => Number(book.addedAt ?? book.updatedAt) || Infinity)),
    started: ({first}) => { const found = series(first); return found?.status === 'En cours' ? -found.lastRead : Infinity; },
    longest: ({first}) => -(series(first)?.total || 1),
    remaining: ({first, volumes}) => { const found = series(first), left = found ? found.total - found.read : volumes.filter(book => book.status !== 'Terminé').length; return left > 0 ? left : Infinity; },
    random: ({first}) => { let sum = Math.floor(seed * 1e9); for (const letter of String(first.id)) sum = Math.imul(sum ^ letter.charCodeAt(0), 16777619); return sum >>> 0; },
  };
  const rank = id => ranks[id] || null;

  // ---------- Les deux fenêtres ----------
  const make = (tag, className = '', text = '') => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const press = (className, text = '') => { const node = make('button', className + ' cursor-interaction', text); node.type = 'button'; return node; };
  const medallion = name => { const node = make('span', 'library-medallion'); node.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`; return node; };
  const nameOf = (row, kind) => typeof row[1] === 'string' ? row[1] : row[1][kind];
  function sheet(title, id) {
    const dialog = make('dialog', 'library-sheet library-panel');
    dialog.setAttribute('aria-labelledby', id);
    const heading = make('h2', '', title), rows = make('div', 'library-sheet-rows'), grip = make('div', 'library-sheet-grip');
    heading.id = id;
    grip.setAttribute('aria-hidden', 'true');
    dialog.append(grip, heading, rows);
    dialog.addEventListener('click', event => { if (event.target === dialog && event.clientY < dialog.getBoundingClientRect().top) dialog.close(); });
    // Le clavier du téléphone ne cache pas la recherche : la fenêtre se pose au-dessus.
    const fit = () => {
      const view = window.visualViewport;
      const hidden = view && dialog.open ? Math.max(0, innerHeight - view.height - view.offsetTop) : 0;
      dialog.toggleAttribute('data-keyboard', hidden > 80);
      dialog.style.setProperty('--panel-low', (hidden > 80 ? hidden : 0) + 'px');
      dialog.style.setProperty('--panel-high', view ? view.height + 'px' : '100dvh');
    };
    window.visualViewport?.addEventListener('resize', fit);
    window.visualViewport?.addEventListener('scroll', fit);
    dialog.addEventListener('close', () => { fit(); if (!dialog.open) tools.closed(); });
    tools.host.append(dialog);
    return {dialog, rows};
  }
  function parts(rows, list, draw) {
    rows.replaceChildren();
    PARTS.forEach((part, index) => {
      const inside = list.filter(row => row[3] === index);
      if (!inside.length) return;
      const group = make('section', 'library-panel-part');
      const heading = make('h3', '', part);
      group.append(heading, ...inside.map(draw));
      rows.append(group);
    });
    rows.scrollTop = 0;
  }

  let filterSheet, sortSheet;
  function openFilters({tab, kind, filters, books, onApply}) {
    if (!filterSheet) {
      filterSheet = sheet('Filtres', 'library-panel-filters');
      const footer = make('div', 'library-sheet-footer');
      filterSheet.reset = press('', 'Effacer les filtres');
      filterSheet.apply = press('library-panel-apply');
      footer.append(filterSheet.reset, filterSheet.apply);
      filterSheet.dialog.append(footer);
    }
    const {dialog, rows, reset, apply} = filterSheet;
    const list = offered(FILTERS, tab, kind);
    const draft = Object.fromEntries(list.map(([id]) => [id, [...(filters[id] || [])]]));
    const lines = new Map();
    let openLine = '';
    function count() {
      const total = Object.values(draft).reduce((sum, chosen) => sum + chosen.length, 0);
      apply.textContent = total ? `Appliquer · ${total}` : 'Appliquer';
      reset.disabled = !total;
      for (const [id, line] of lines) {
        const chosen = draft[id].length;
        line.badge.hidden = !chosen;
        line.badge.textContent = chosen || '';
        line.button.setAttribute('aria-label', line.name + (chosen ? `, ${chosen} ${chosen > 1 ? 'choix cochés' : 'choix coché'}` : ''));
      }
    }
    function pills(id, all, query = '') {
      const chosen = new Set(draft[id].map(value => idOf(id, value)));
      const long = SEARCHED[id] && all.length > 10;
      const wanted = key(query).replace(/[-']/g, ' ');
      const shown = !long ? all : wanted ? all.filter(choice => id === 'author' ? idOf(id, query).split(' ').every(word => choice.id.includes(word)) : choice.id.replace(/[-']/g, ' ').includes(wanted)).slice(0, 30)
        : [...all.filter(choice => chosen.has(choice.id)), ...all.filter(choice => !chosen.has(choice.id)).slice(0, 8)];
      const box = make('div', 'library-panel-pills');
      box.append(...shown.map(choice => {
        const pill = press('library-panel-pill', LABELS[id]?.[choice.value] ?? choice.value);
        pill.append(make('small', '', String(choice.count)));
        pill.setAttribute('aria-pressed', String(chosen.has(choice.id)));
        pill.addEventListener('click', () => {
          const on = pill.getAttribute('aria-pressed') !== 'true';
          draft[id] = on ? [...draft[id], choice.value] : draft[id].filter(value => idOf(id, value) !== choice.id);
          pill.setAttribute('aria-pressed', String(on));
          count();
        });
        return pill;
      }));
      if (!shown.length) box.append(make('p', '', long ? 'Rien à ce nom.' : EMPTY[id] || 'Aucun choix pour l’instant.'));
      return box;
    }
    function unfold(id) {
      const line = lines.get(id);
      const all = choices(id, books);
      for (const value of draft[id]) if (!all.some(choice => choice.id === idOf(id, value))) all.push({id: idOf(id, value), value, count: 0});
      line.panel.replaceChildren();
      if (SEARCHED[id] && all.length > 10) {
        const field = make('input', 'library-panel-search');
        field.type = 'text';
        field.autocomplete = 'off';
        field.enterKeyHint = 'search';
        field.placeholder = `Chercher ${SEARCHED[id]}…`;
        field.setAttribute('aria-label', `Chercher ${SEARCHED[id]} parmi ${all.length}`);
        field.addEventListener('input', () => line.panel.lastChild.replaceWith(pills(id, all, field.value.trim())));
        field.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); field.blur(); } });
        line.panel.append(field);
      }
      line.panel.append(pills(id, all));
    }
    function toggle(id) {
      const next = openLine === id ? '' : id;
      for (const [name, line] of lines) {
        const open = name === next;
        line.button.setAttribute('aria-expanded', String(open));
        line.panel.hidden = !open;
        if (!open) line.panel.replaceChildren();
      }
      openLine = next;
      if (!next) return;
      unfold(next);
      const {button, panel} = lines.get(next);
      const low = panel.getBoundingClientRect().bottom - rows.getBoundingClientRect().bottom;
      const high = button.getBoundingClientRect().top - rows.getBoundingClientRect().top;
      if (high < 0) rows.scrollTop += high;
      else if (low > 0) rows.scrollTop += Math.min(low + 8, high);
    }
    parts(rows, list, row => {
      const [id, , symbol] = row, name = nameOf(row, kind);
      const button = press('library-panel-line');
      const panel = make('div', 'library-panel-choices');
      const badge = make('span', 'library-panel-badge'), chevron = make('span', 'library-chevron');
      badge.setAttribute('aria-hidden', 'true');
      chevron.setAttribute('aria-hidden', 'true');
      panel.id = `library-panel-${id}`;
      panel.hidden = true;
      button.setAttribute('aria-controls', panel.id);
      button.setAttribute('aria-expanded', 'false');
      button.append(medallion(symbol), make('span', '', name), badge, chevron);
      button.addEventListener('click', () => toggle(id));
      lines.set(id, {button, panel, badge, name});
      const block = make('div', 'library-panel-block');
      block.append(button, panel);
      return block;
    });
    reset.onclick = () => { for (const id of Object.keys(draft)) draft[id] = []; if (openLine) unfold(openLine); count(); };
    apply.onclick = () => { dialog.close(); onApply(draft); };
    count();
    dialog.showModal();
    rows.scrollTop = 0;
  }
  function openSort({tab, kind, current, onPick}) {
    sortSheet ||= sheet('Trier par', 'library-panel-sort');
    const {dialog, rows} = sortSheet;
    parts(rows, offered(SORTS, tab, kind), row => {
      const button = press('library-panel-line');
      button.setAttribute('aria-pressed', String(row[0] === current));
      button.append(medallion(row[2]), make('span', '', nameOf(row, kind)));
      button.addEventListener('click', () => { if (row[0] === 'random') seed = Math.random(); dialog.close(); onPick(row[0]); });
      return button;
    });
    dialog.showModal();
    const active = rows.querySelector('[aria-pressed="true"]');
    if (active && active.offsetTop + active.offsetHeight > rows.scrollTop + rows.clientHeight) active.scrollIntoView({block: 'center'});
    active?.focus({preventScroll: true});
  }
  return {
    filters: (tab, kind) => offered(FILTERS, tab, kind).map(row => row[0]),
    sorts: (tab, kind) => offered(SORTS, tab, kind).map(row => row[0]),
    matches, rank, openFilters, openSort,
  };
}
// Critères ajoutés à ceux de l'app, pour le nom et l'enregistrement d'un filtre.
export const EXTRA_KINDS = ['audio', 'type', 'form', 'complete', 'length', 'dark', 'spice', 'mood', 'season', 'progress', 'rating', 'year'];
globalThis.ElpLibraryPanels = {createLibraryPanels, EXTRA_KINDS};
