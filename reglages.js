// Réglages (déc. 2026) : un sommaire en trois encadrés (Mes réglages, Mes listes, Mon compte),
// puis une page par rubrique : Auteurs suivis, Filtres enregistrés, Genres et tropes, Compte (et ses Nouveautés).
function mountSettings(host, o) {
  const state = o.state;
  state.page ??= 'home';
  const stroke = (paths, width = 1.1) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
  const ICON = {
    moon: stroke('<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>'),
    book: stroke('<path d="M3 6h6a3 3 0 0 1 3 3v10a2 2 0 0 0-2-2H3zM21 6h-6a3 3 0 0 0-3 3v10a2 2 0 0 1 2-2h7z"/>'),
    feather: stroke('<path d="M5.1 19.2 16.7 7.3M7.5 16.8C5.7 11.8 11 5.1 18.8 4.8 18.7 12.3 13.5 18.1 7.5 16.8Z"/><path d="M12.5 11.5 12.2 8.7M15 9 17.3 9.3"/>'),
    filter: stroke('<path d="M4 6h16M7 12h10M10 18h4"/>'),
    user: stroke('<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1.2-3.6 3.8-5.4 7-5.4s5.8 1.8 7 5.4"/>'),
    sync: stroke('<path d="M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>'),
    cloud: stroke('<path d="M7.2 18h9.9a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.2 9.7 4.2 4.2 0 0 0 7.2 18z"/>'),
    device: stroke('<rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M10.5 18h3"/>'),
    star: stroke('<path d="M12 3.5 13.6 10l6.4 2-6.4 2L12 20.5 10.4 14 4 12l6.4-2Z"/>'),
    out: stroke('<path d="m16 17 5-5-5-5M21 12H9M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>'),
    sun: stroke('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>', 1.2),
    knobMoon: stroke('<path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z"/>', 1.2),
    dots: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><circle cx="6" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/></svg>',
    pen: stroke('<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>', 1.4),
    trash: stroke('<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>', 1.4),
    badge: stroke('<path d="M3 6h6a3 3 0 0 1 3 3v10a2 2 0 0 0-2-2H3zM21 6h-6a3 3 0 0 0-3 3v10a2 2 0 0 1 2-2h7z"/>', 1.5),
    minus: stroke('<path d="M6 12h12"/>', 1.5),
    plus: stroke('<path d="M12 6v12M6 12h12"/>', 1.5),
    tag: stroke('<path d="M3.5 12.3V4.5a1 1 0 0 1 1-1h7.8l8.2 8.2a1.4 1.4 0 0 1 0 2l-6.8 6.8a1.4 1.4 0 0 1-2 0z"/><circle cx="8" cy="8" r="1.4"/>'),
    swap: stroke('<path d="M4 8h14l-3-3M20 16H6l3 3"/>', 1.4),
    hide: stroke('<path d="m7 7 10 10m0-10L7 17"/>', 1.4),
    search: stroke('<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4.5 4.5"/>', 1.4),
    folder: stroke('<path d="M3.5 7.5a2 2 0 0 1 2-2h3.8l2 2h7.2a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'),
    chev: stroke('<path d="m9.5 6.5 5.5 5.5-5.5 5.5"/>', 1.6),
  };
  const node = (parent, tag, className, text) => {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (text != null) item.textContent = text;
    parent?.append(item);
    return item;
  };
  const pressable = (parent, className, label, action) => {
    const item = node(parent, 'button', className + ' cursor-interaction');
    item.type = 'button';
    if (label) item.setAttribute('aria-label', label);
    item.addEventListener('click', action);
    return item;
  };
  const medal = (parent, icon) => { const item = node(parent, 'span', 'rg-medal'); item.innerHTML = ICON[icon]; item.setAttribute('aria-hidden', 'true'); return item; };
  const chevron = parent => node(parent, 'span', 'rg-chevron', '›').setAttribute('aria-hidden', 'true');
  const TITLES = {home: 'Réglages', authors: 'Auteurs suivis', filters: 'Filtres enregistrés', tags: 'Genres et tropes', folders: 'Mes dossiers', account: 'Compte', news: 'Nouveautés'};
  const PARENT = {authors: 'home', filters: 'home', tags: 'home', folders: 'home', account: 'home', news: 'account'};

  const page = node(null, 'div', 'rg');
  const bubble = node(null, 'div', 'rg-undo');
  bubble.setAttribute('role', 'status');
  bubble.hidden = true;
  const bubbleText = node(bubble, 'span');
  const bubbleUndo = pressable(bubble, 'rg-undo-button', '', () => {});
  bubbleUndo.textContent = 'Annuler';
  let bubbleTimer = 0;
  function offerUndo(text, undo) {
    clearTimeout(bubbleTimer);
    bubbleText.textContent = text;
    bubble.hidden = false;
    bubbleUndo.hidden = !undo;
    bubbleUndo.onclick = () => { clearTimeout(bubbleTimer); bubble.hidden = true; undo(); };
    bubbleTimer = setTimeout(() => { bubble.hidden = true; }, 5000);
  }
  host.append(page, bubble);

  function header(title) {
    const head = node(page, 'header', 'rg-head');
    node(head, 'h2', '', title);
    node(head, 'span', 'rg-star', '✦').setAttribute('aria-hidden', 'true');
  }
  const caption = (text, count) => {
    const line = node(page, 'p', 'rg-cap');
    node(line, 'span', '', text);
    if (count != null) node(line, 'span', 'rg-cap-count', count);
    return line;
  };

  function homePage() {
    caption('Mes réglages');
    const mine = node(page, 'div', 'rg-card');
    const look = node(mine, 'div', 'rg-row');
    medal(look, 'moon');
    const lookText = node(look, 'span', 'rg-text');
    node(lookText, 'span', 'rg-label', 'Apparence');
    node(lookText, 'span', 'rg-hint', 'Clair ou Nuit');
    const word = node(look, 'span', 'rg-night', 'Nuit');
    word.setAttribute('aria-hidden', 'true');
    const toggle = pressable(look, 'rg-switch', 'Mode Nuit', () => { o.setTheme(!o.dark()); paint(); });
    toggle.setAttribute('role', 'switch');
    const knob = node(toggle, 'span', 'rg-knob');
    const paint = () => {
      toggle.setAttribute('aria-checked', String(o.dark()));
      knob.innerHTML = o.dark() ? ICON.knobMoon : ICON.sun;
    };
    paint();
    word.addEventListener('click', () => toggle.click());

    const reading = node(mine, 'div', 'rg-row');
    medal(reading, 'book');
    const readingText = node(reading, 'span', 'rg-text');
    node(readingText, 'span', 'rg-label', 'Lecture').id = 'rg-goal-label';
    node(readingText, 'span', 'rg-hint', 'Objectif de l’année');
    const stepper = node(reading, 'span', 'rg-stepper');
    stepper.setAttribute('role', 'group');
    stepper.setAttribute('aria-labelledby', 'rg-goal-label');
    const less = pressable(stepper, 'rg-step', 'Un livre de moins', () => change(-1));
    less.innerHTML = ICON.minus;
    const value = node(stepper, 'output', 'rg-goal', String(o.goal()));
    value.setAttribute('aria-live', 'polite');
    value.setAttribute('aria-label', `${o.goal()} livres cette année`);
    const more = pressable(stepper, 'rg-step', 'Un livre de plus', () => change(1));
    more.innerHTML = ICON.plus;
    const refresh = () => {
      const goal = o.goal();
      value.textContent = String(goal);
      value.setAttribute('aria-label', `${goal} livres cette année`);
      less.disabled = goal <= 1;
    };
    refresh();
    function change(step) {
      const next = Math.min(999, Math.max(1, o.goal() + step));
      if (next === o.goal()) return;
      o.setGoal(next).catch(() => {}).finally(refresh);
      refresh();
    }

    caption('Mes listes');
    const lists = node(page, 'div', 'rg-card');
    const authors = o.authorCount();
    const filters = o.filters().length;
    link(lists, 'feather', 'Auteurs suivis', authors ? String(authors) : '', 'authors');
    link(lists, 'filter', 'Filtres enregistrés', filters ? String(filters) : '', 'filters');
    if (o.tags) link(lists, 'tag', 'Genres et tropes', String(o.tags.total()), 'tags');
    if (o.folders) link(lists, 'folder', 'Mes dossiers', String(o.folders.list().length || ''), 'folders');
    caption('Mon compte');
    link(node(page, 'div', 'rg-card'), 'user', 'Compte', '', 'account');
  }
  function link(parent, icon, label, count, target) {
    const row = pressable(parent, 'rg-row rg-link', '', () => go(target, row));
    row.dataset.rgOpen = target;
    medal(row, icon);
    node(row, 'span', 'rg-label rg-grow', label);
    if (count) node(row, 'span', 'rg-value', count);
    chevron(row);
    return row;
  }

  function authorsPage() {
    page.append(o.authors());
  }

  // Filtres enregistrés : une ligne par filtre (toucher l'applique), ⋯ ouvre Renommer et Supprimer ; renommer se fait sur place.
  let renaming = -1;
  function filtersPage() {
    const list = o.filters();
    caption('Mes filtres', list.length ? String(list.length) : '');
    if (!list.length) {
      node(page, 'p', 'rg-empty', 'Aucun filtre enregistré.');
    } else {
      const card = node(page, 'div', 'rg-card');
      list.forEach((entry, index) => card.append(filterRow(entry, index)));
    }
    node(page, 'p', 'rg-help', 'Pour en ajouter un, filtre ta bibliothèque puis touche « Enregistrer ce filtre ».');
  }
  function filterRow(entry, index) {
    const row = node(null, 'div', 'rg-row rg-filter');
    if (renaming === index) {
      medal(row, 'filter');
      const form = node(row, 'form', 'rg-rename');
      const field = node(form, 'input', 'rg-rename-field');
      Object.assign(field, {value: entry.name || entry.label, maxLength: 60, enterKeyHint: 'done', autocomplete: 'off'});
      field.setAttribute('aria-label', 'Nom du filtre');
      const save = node(form, 'button', 'rg-rename-save cursor-interaction', 'OK');
      save.type = 'submit';
      let done = false;
      const finish = keep => {
        if (done) return;
        done = true;
        renaming = -1;
        if (keep) o.renameFilter(index, field.value.trim());
        render();
        page.querySelectorAll('.rg-filter-open')[index]?.focus({preventScroll: true});
      };
      form.addEventListener('submit', event => { event.preventDefault(); finish(true); });
      field.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); finish(false); } });
      field.addEventListener('blur', () => setTimeout(() => finish(true), 120));
      requestAnimationFrame(() => { field.focus(); field.select(); });
      return row;
    }
    const open = pressable(row, 'rg-filter-open', '', () => o.applyFilter(index));
    medal(open, 'filter');
    const text = node(open, 'span', 'rg-text');
    node(text, 'span', 'rg-label', entry.name || entry.label);
    node(text, 'span', 'rg-hint', entry.name ? entry.label : 'Toucher pour l’appliquer');
    const more = pressable(row, 'rg-round', `Options du filtre ${entry.name || entry.label}`, () => toggleMenu());
    more.innerHTML = ICON.dots;
    more.setAttribute('aria-haspopup', 'menu');
    more.setAttribute('aria-expanded', 'false');
    const menu = node(row, 'div', 'rg-menu');
    menu.setAttribute('role', 'menu');
    menu.hidden = true;
    const rename = pressable(menu, 'rg-menu-item', '', () => { closeMenu(); renaming = index; render(); });
    rename.setAttribute('role', 'menuitem');
    rename.innerHTML = ICON.pen + '<span>Renommer</span>';
    const remove = pressable(menu, 'rg-menu-item', '', () => {
      closeMenu();
      const restore = o.removeFilter(index);
      render();
      offerUndo('Filtre supprimé', () => { restore(); render(); });
    });
    remove.setAttribute('role', 'menuitem');
    remove.innerHTML = ICON.trash + '<span>Supprimer</span>';
    const outside = event => { if (!row.contains(event.target)) closeMenu(); };
    const escape = event => { if (event.key === 'Escape') { closeMenu(); more.focus(); } };
    function toggleMenu() { menu.hidden ? openMenu() : closeMenu(); }
    function openMenu() {
      menu.hidden = false;
      more.setAttribute('aria-expanded', 'true');
      document.addEventListener('pointerdown', outside, true);
      document.addEventListener('keydown', escape);
      rename.focus({preventScroll: true});
    }
    function closeMenu() {
      menu.hidden = true;
      more.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape);
    }
    return row;
  }

  // Genres et tropes (choix de la lectrice, 17 déc.) : Genres, Sous-genres, Tropes et Retirés ; sur chaque ligne ⇄ Remplacer par…
  // et ✕ Supprimer des propositions (ses fiches gardent l'étiquette) ; dans Retirés, « Remettre ».
  const TAG_TABS = [['genres', 'Genres'], ['subgenres', 'Sous-genres'], ['tropes', 'Tropes'], ['off', 'Retirés']];
  const TAG_ONE = {genres: 'genre', subgenres: 'sous-genre', tropes: 'trope'};
  const TAG_TITLE = {genres: 'Genre', subgenres: 'Sous-genre', tropes: 'Trope'};
  const fiches = n => n > 1 ? `${n} fiches` : n === 1 ? '1 fiche' : 'Sur aucune fiche';
  let fillTags = null;
  function tagsPage() {
    const t = o.tags;
    state.tagTab ??= 'tropes';
    const tabs = node(page, 'div', 'rg-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Genres, sous-genres, tropes et étiquettes retirées');
    const tabButtons = TAG_TABS.map(([id, label]) => {
      const tab = pressable(tabs, '', '', () => { state.tagTab = id; field.value = ''; fillTags(); });
      tab.setAttribute('role', 'tab');
      tab.dataset.tagTab = id;
      node(tab, 'span', '', label);
      node(tab, 'i');
      return tab;
    });
    tabs.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const index = TAG_TABS.findIndex(([id]) => id === state.tagTab);
      state.tagTab = TAG_TABS[(index + (event.key === 'ArrowLeft' ? -1 : 1) + TAG_TABS.length) % TAG_TABS.length][0];
      fillTags();
      tabs.querySelector('[aria-selected="true"]')?.focus();
    });
    const find = node(page, 'label', 'rg-find');
    find.insertAdjacentHTML('afterbegin', ICON.search);
    const field = node(find, 'input');
    Object.assign(field, {type: 'search', autocomplete: 'off', enterKeyHint: 'search'});
    const list = node(page, 'div', 'rg-tag-list');
    const notify = (text, undo) => undo ? offerUndo(text, undo) : offerUndo(text, () => {});
    field.addEventListener('input', () => fillTags(true));
    fillTags = (keepFocus = false) => {
      if (!list.isConnected) return;
      const tab = state.tagTab;
      const hidden = t.hidden();
      for (const button of tabButtons) {
        const id = button.dataset.tagTab, on = id === tab;
        button.setAttribute('aria-selected', String(on));
        button.tabIndex = on ? 0 : -1;
        button.lastChild.textContent = String(id === 'off' ? hidden.length : t.visibleEntries(id).length);
      }
      const placeholder = tab === 'off' ? 'Chercher dans les retirés' : 'Chercher un ' + TAG_ONE[tab];
      field.placeholder = placeholder;
      field.setAttribute('aria-label', placeholder);
      const term = t.key(field.value);
      list.replaceChildren();
      if (tab === 'off') {
        const rows = hidden.filter(entry => t.key(entry.label).includes(term));
        if (!rows.length) {
          node(list, 'p', 'rg-empty', hidden.length ? 'Aucune étiquette retirée ne correspond.' : 'Rien de retiré pour l’instant. Les étiquettes que tu supprimes des propositions arrivent ici.');
          return;
        }
        const card = node(list, 'div', 'rg-card');
        for (const entry of rows) {
          const row = node(card, 'div', 'rg-row rg-tag rg-off');
          const text = node(row, 'span', 'rg-text');
          node(text, 'span', 'rg-label', entry.label);
          node(text, 'span', 'rg-hint', `${TAG_TITLE[entry.field]} · ${fiches(entry.count)}`);
          const back = pressable(row, 'rg-back', `Proposer de nouveau ${entry.label}`, () => {
            const undo = t.unhide(entry.field, entry.label);
            fillTags();
            notify(`«\u00a0${entry.label}\u00a0» est de nouveau proposé.`, () => { undo(); fillTags(); });
          });
          back.textContent = 'Remettre';
        }
        return;
      }
      const rows = t.visibleEntries(tab).filter(entry => entry.key.includes(term));
      if (!rows.length) {
        node(list, 'p', 'rg-empty', term ? 'Aucun ' + TAG_ONE[tab] + ' ne correspond.' : 'Aucun ' + TAG_ONE[tab] + ' sur tes fiches.');
        return;
      }
      const card = node(list, 'div', 'rg-card');
      for (const entry of rows) {
        const row = node(card, 'div', 'rg-row rg-tag');
        const text = node(row, 'span', 'rg-text');
        node(text, 'span', 'rg-label', entry.label);
        node(text, 'span', 'rg-hint', fiches(entry.count));
        const swap = pressable(row, 'rg-round', `Remplacer ${entry.label} par…`, () => t.replace(tab, entry.label, {notify, onReplaced: () => fillTags()}));
        swap.innerHTML = ICON.swap;
        const hide = pressable(row, 'rg-round', `Supprimer ${entry.label} des propositions`, () => {
          const undo = t.hide(tab, entry.label);
          fillTags();
          notify(`«\u00a0${entry.label}\u00a0» n’est plus proposé.${entry.count > 1 ? ` Tes ${entry.count} fiches le gardent.` : entry.count === 1 ? ' Ta fiche le garde.' : ''}`, () => { undo(); fillTags(); });
        });
        hide.innerHTML = ICON.hide;
      }
      if (keepFocus) field.focus({preventScroll: true});
    };
    fillTags();
  }

  // Mes dossiers (choix de la lectrice, 17 déc.) : tout l'arbre, même les dossiers vides (en pâle), avec une croix par dossier.
  // Un dossier qui contient des livres ou des sous-dossiers : elle choisit d'abord où les ranger. En haut, un bouton
  // pour supprimer d'un coup tous les dossiers vides (aucun livre dedans ni dans leurs sous-dossiers).
  const openFolders = new Set();
  let foldersOpened = false;
  const books = n => n > 1 ? `${n} livres` : n === 1 ? '1 livre' : 'Vide';
  const subs = n => n > 1 ? `${n} sous-dossiers` : '1 sous-dossier';
  function folderTools() {
    const all = o.folders.list();
    const byId = new Map(all.map(entry => [entry.id, entry]));
    const ordered = list => list.slice().sort((a, b) => (b.total > 0) - (a.total > 0) || a.order - b.order);
    const below = id => byId.get(id).children.flatMap(child => [byId.get(child), ...below(child)]);
    const path = entry => { const names = []; let up = entry.parent && byId.get(entry.parent); while (up) { names.unshift(up.name); up = up.parent && byId.get(up.parent); } return names.join(' › '); };
    return {all, byId, ordered, below, path};
  }
  function foldersPage() {
    const {all, byId, ordered} = folderTools();
    const empties = all.filter(entry => entry.total === 0);
    if (empties.length) {
      const card = node(page, 'div', 'rg-card');
      const clean = pressable(card, 'rg-row rg-link', '', () => askEmptyFolders());
      clean.dataset.rgClean = '';
      medal(clean, 'trash');
      const text = node(clean, 'span', 'rg-text');
      node(text, 'span', 'rg-label', empties.length > 1 ? `Supprimer les ${empties.length} dossiers vides` : 'Supprimer le dossier vide');
      node(text, 'span', 'rg-hint', 'Sans aucun livre, sous-dossiers compris');
      chevron(clean);
    }
    const roots = ordered(all.filter(entry => !entry.parent));
    if (!foldersOpened) { foldersOpened = true; roots.forEach(root => { if (root.total && root.children.length) openFolders.add(root.id); }); }
    caption('Dossiers maîtres', String(roots.length));
    if (!roots.length) { node(page, 'p', 'rg-empty', 'Aucun dossier pour l’instant.'); return; }
    const card = node(page, 'div', 'rg-card rg-tree');
    const draw = (entry, depth) => {
      const row = node(card, 'div', 'rg-row rg-folder' + (entry.total ? '' : ' rg-folder-empty'));
      row.style.setProperty('--depth', String(depth));
      const has = entry.children.length, open = openFolders.has(entry.id);
      const twist = pressable(row, 'rg-twist', has ? `${open ? 'Fermer' : 'Ouvrir'} ${entry.name}` : '', () => {
        open ? openFolders.delete(entry.id) : openFolders.add(entry.id);
        render();
        page.querySelector(`[data-folder-twist="${CSS.escape(entry.id)}"]`)?.focus({preventScroll: true});
      });
      twist.dataset.folderTwist = entry.id;
      twist.innerHTML = ICON.chev;
      if (has) twist.setAttribute('aria-expanded', String(open));
      else { twist.disabled = true; twist.tabIndex = -1; twist.setAttribute('aria-hidden', 'true'); }
      const mark = node(row, 'span', 'rg-folder-icon');
      mark.innerHTML = ICON.folder;
      mark.setAttribute('aria-hidden', 'true');
      const text = node(row, 'span', 'rg-text');
      node(text, 'span', 'rg-label', entry.name);
      node(text, 'span', 'rg-hint', books(entry.total) + (has ? ' · ' + subs(entry.children.length) : ''));
      const remove = pressable(row, 'rg-round', `Supprimer le dossier ${entry.name}`, () => askDeleteFolder(entry.id));
      remove.innerHTML = ICON.hide;
      if (has && open) ordered(entry.children.map(id => byId.get(id))).forEach(child => draw(child, depth + 1));
    };
    roots.forEach(root => draw(root, 0));
    if (empties.length) node(page, 'p', 'rg-help', 'Les dossiers vides sont en pâle : ta bibliothèque ne les montre pas, mais ils apparaissent quand tu ranges un livre.');
  }
  const sheetActions = (sheet, body, buttons, sticky) => {
    const row = sheet.el(body, 'div', 'et-actions' + (sticky ? ' et-actions-stick' : ''));
    buttons.forEach(([label, action, main], index) => {
      const button = sheet.press(row, 'et-button' + (main ? ' et-main' : ''), label, action);
      if (index === 0) button.dataset.etFocus = '';
    });
  };
  async function runFolderWork(work, done) {
    o.folders.sheet.close();
    try { await work(); render(); offerUndo(done, null); }
    catch { render(); offerUndo('La suppression n’a pas pu être enregistrée. Réessaie.', null); }
  }
  function askEmptyFolders() {
    const {all, byId, path} = folderTools();
    const empties = all.filter(entry => entry.total === 0);
    const tops = empties.filter(entry => !entry.parent || byId.get(entry.parent).total > 0);
    const sheet = o.folders.sheet;
    sheet.open(body => {
      sheet.title(body, empties.length > 1 ? `Supprimer les ${empties.length} dossiers vides ?` : 'Supprimer le dossier vide ?');
      sheet.el(body, 'p', 'et-text', 'Aucun livre n’est dedans ni dans leurs sous-dossiers.');
      const list = sheet.el(body, 'ul', 'et-folder-list');
      for (const entry of empties) {
        const item = sheet.el(list, 'li', '', entry.name);
        if (entry.parent) sheet.el(item, 'small', '', path(entry));
      }
      sheetActions(sheet, body, [
        [empties.length > 1 ? `Supprimer les ${empties.length} dossiers` : 'Supprimer le dossier', () => runFolderWork(() => o.folders.removeEmpty(tops.map(entry => entry.id)),
          empties.length > 1 ? `${empties.length} dossiers vides supprimés.` : 'Dossier vide supprimé.'), true],
        ['Garder', () => sheet.close()],
      ], true);
    });
  }
  function askDeleteFolder(id) {
    const {byId, below, path, ordered} = folderTools();
    const entry = byId.get(id);
    if (!entry) return;
    const sheet = o.folders.sheet;
    const inside = below(id);
    if (!entry.total) {
      sheet.open(body => {
        sheet.title(body, `Supprimer «\u00a0${entry.name}\u00a0» ?`);
        sheet.el(body, 'p', 'et-text', inside.length ? `Ce dossier et ${inside.length > 1 ? `ses ${inside.length} sous-dossiers sont vides` : 'son sous-dossier sont vides'}.` : 'Ce dossier est vide.');
        sheetActions(sheet, body, [
          ['Supprimer le dossier', () => runFolderWork(() => o.folders.remove(id, null), `«\u00a0${entry.name}\u00a0» supprimé.`), true],
          ['Garder', () => sheet.close()],
        ]);
      });
      return;
    }
    const children = entry.children.map(child => byId.get(child));
    const content = [entry.total ? books(entry.total) : '', children.length === 1 ? `le sous-dossier «\u00a0${children[0].name}\u00a0»` : children.length ? subs(children.length) : '']
      .filter(Boolean).join(' et ');
    const excluded = new Set([id, ...inside.map(item => item.id)]);
    const rank = new Map();
    const walk = list => ordered(list).forEach(item => { rank.set(item.id, rank.size); walk(item.children.map(child => byId.get(child))); });
    walk([...byId.values()].filter(item => !item.parent));
    const choices = [...byId.values()].filter(item => !excluded.has(item.id));
    const parent = entry.parent && byId.get(entry.parent);
    const option = (list, target) => {
      const button = sheet.press(list, 'et-option', '', () => confirm(target));
      const name = sheet.el(button, 'span', 'et-option-name', target ? target.name : 'Hors dossier');
      const where = target ? path(target) : children.length ? 'Les sous-dossiers deviennent des dossiers maîtres' : 'Les livres restent dans ta bibliothèque';
      if (where) sheet.el(name, 'small', '', where);
      if (target) sheet.el(button, 'span', 'et-option-count', books(target.total));
    };
    function choose() {
      sheet.open(body => {
        sheet.title(body, `Supprimer «\u00a0${entry.name}\u00a0»`);
        sheet.el(body, 'p', 'et-text', `Il contient ${content}. Où ${entry.total + children.length > 1 ? 'les' : 'le'} ranger avant de le supprimer ?`);
        const search = sheet.el(body, 'label', 'et-search');
        search.insertAdjacentHTML('afterbegin', ICON.search);
        const field = sheet.el(search, 'input');
        Object.assign(field, {type: 'search', placeholder: 'Chercher un dossier', autocomplete: 'off', enterKeyHint: 'search'});
        field.setAttribute('aria-label', 'Chercher un dossier');
        const first = sheet.el(body, 'div');
        sheet.el(first, 'p', 'et-group', parent ? 'Le dossier du dessus' : 'Tout en haut');
        option(sheet.el(first, 'div', 'et-options'), parent || null);
        const allTitle = sheet.el(body, 'p', 'et-group', 'Tous tes dossiers');
        const list = sheet.el(body, 'div', 'et-options');
        const fill = () => {
          const term = o.tags?.key?.(field.value) ?? field.value.trim().toLowerCase();
          first.hidden = !!term;
          allTitle.textContent = term ? 'Résultats' : 'Tous tes dossiers';
          list.replaceChildren();
          const found = choices.filter(item => (!term && item !== parent) || (term && (o.tags?.key?.(item.name) ?? item.name.toLowerCase()).includes(term)));
          found.sort((a, b) => rank.get(a.id) - rank.get(b.id));
          found.forEach(item => option(list, item));
          if (parent && !term) option(list, null);
          if (!list.childElementCount) sheet.el(list, 'p', 'et-empty', 'Aucun dossier ne correspond.');
        };
        field.addEventListener('input', fill);
        fill();
      });
    }
    function confirm(target) {
      sheet.open(body => {
        sheet.title(body, `Supprimer «\u00a0${entry.name}\u00a0» ?`);
        const what = content.charAt(0).toUpperCase() + content.slice(1);
        const loose = [entry.direct ? `${entry.direct > 1 ? `ses ${entry.direct} livres rangés directement dedans seront` : 'son livre rangé directement dedans sera'} sans dossier (toujours dans ta bibliothèque)` : '',
          children.length ? `${children.length > 1 ? 'ses sous-dossiers deviendront des dossiers maîtres' : 'son sous-dossier deviendra un dossier maître'}, avec leurs livres` : ''].filter(Boolean).join(' et ');
        const same = text => (o.tags?.key?.(text) ?? text.toLocaleLowerCase('fr'));
        const shared = target ? children.filter(child => target.children.some(c => same(byId.get(c).name) === same(child.name))).length : 0;
        sheet.el(body, 'p', 'et-text', target
          ? `${what} ${entry.total + children.length > 1 ? 'iront' : 'ira'} dans «\u00a0${target.name}\u00a0»${shared > 1 ? ` (${shared} sous-dossiers du même nom déjà là sont réutilisés)` : shared ? ' (un sous-dossier du même nom déjà là est réutilisé)' : ''}, puis «\u00a0${entry.name}\u00a0» sera supprimé.`
          : `${loose.charAt(0).toUpperCase() + loose.slice(1)}, puis «\u00a0${entry.name}\u00a0» sera supprimé.`);
        sheetActions(sheet, body, [
          ['Ranger et supprimer', () => runFolderWork(() => o.folders.remove(id, target ? target.id : null),
            target ? `«\u00a0${entry.name}\u00a0» supprimé, ${content} rangé${entry.total + children.length > 1 ? 's' : ''} dans «\u00a0${target.name}\u00a0».`
              : `«\u00a0${entry.name}\u00a0» supprimé${children.length ? `, ${children.length > 1 ? 'ses sous-dossiers sont devenus des dossiers maîtres' : 'son sous-dossier est devenu un dossier maître'}` : ', ses livres restent dans ta bibliothèque'}.`), true],
          ['Choisir un autre dossier', choose],
          ['Garder', () => sheet.close()],
        ]);
      });
    }
    choose();
  }

  // Compte : la carte à bandeau (photo, prénom, e-mail, depuis quand, chiffres), puis l'appareil, puis la déconnexion.
  function accountPage() {
    const info = o.account();
    const card = node(page, 'div', 'rg-card rg-id');
    node(card, 'div', 'rg-band').setAttribute('aria-hidden', 'true');
    const who = node(card, 'div', 'rg-who');
    const photo = pressable(who, 'rg-photo', 'Changer ma photo', () => o.changePhoto());
    const avatar = node(photo, 'span', 'rg-avatar');
    if (info.photo) { const image = node(avatar, 'img'); image.src = info.photo; image.alt = ''; }
    else avatar.textContent = (info.name || 'E').charAt(0).toLocaleUpperCase('fr');
    const badge = node(photo, 'span', 'rg-badge');
    badge.innerHTML = ICON.badge;
    node(who, 'span', 'rg-name', info.name || '');
    if (info.email) node(who, 'span', 'rg-mail', info.email);
    if (info.since) {
      const since = node(who, 'span', 'rg-since');
      since.append('Entre les pages');
      node(since, 'i', '', '✦').setAttribute('aria-hidden', 'true');
      since.append('depuis le ' + info.since);
    }
    const stats = node(card, 'div', 'rg-stats');
    for (const [key, count, label, aria] of [
      ['all', info.counts.all, info.counts.all > 1 ? 'livres' : 'livre', 'Tous mes livres'],
      ['finished', info.counts.finished, info.counts.finished > 1 ? 'terminés' : 'terminé', 'Mes livres lus'],
      ['pile', info.counts.pile, 'à lire', 'Ma pile à lire'],
    ]) {
      const stat = pressable(stats, 'rg-stat', `${count} · ${aria}`, () => o.openList(key));
      node(stat, 'b', '', String(count));
      node(stat, 'small', '', label);
    }

    caption('Mon appareil');
    const device = node(page, 'div', 'rg-card');
    const sync = node(device, 'div', 'rg-row');
    medal(sync, 'sync');
    node(sync, 'span', 'rg-label rg-grow', 'Synchro');
    const syncValue = node(sync, 'span', 'rg-value rg-sync');
    syncValue.setAttribute('role', 'status');
    const syncDot = node(syncValue, 'span', 'rg-dot');
    syncDot.setAttribute('aria-hidden', 'true');
    const syncText = node(syncValue, 'span', '', '');
    const showSync = () => { const now = o.syncState(); syncDot.dataset.state = now.state; syncText.textContent = now.text; };
    showSync();
    const again = pressable(sync, 'rg-round rg-again', 'Synchroniser maintenant', async () => {
      if (again.getAttribute('aria-busy') === 'true') return;
      again.setAttribute('aria-busy', 'true');
      try { await o.syncNow(); } catch {} finally { again.setAttribute('aria-busy', 'false'); showSync(); }
    });
    again.setAttribute('aria-busy', 'false');
    again.innerHTML = ICON.sync;

    // Changements refusés par le serveur (lot 3) : gardés sur cet appareil, visibles seulement s'il y en a.
    const refused = pressable(device, 'rg-row rg-link', '', () => asidePage());
    refused.hidden = true;
    medal(refused, 'sync');
    const refusedText = node(refused, 'span', 'rg-text rg-grow');
    const refusedLabel = node(refusedText, 'span', 'rg-label');
    node(refusedText, 'span', 'rg-hint', 'Touche pour voir et réessayer');
    chevron(refused);
    o.aside().then(list => {
      refusedLabel.textContent = list.length > 1 ? `${list.length} changements en attente` : '1 changement en attente';
      refused.hidden = !list.length;
    });

    const copy = node(device, 'div', 'rg-row');
    medal(copy, 'cloud');
    const copyText = node(copy, 'span', 'rg-text rg-grow');
    node(copyText, 'span', 'rg-label', 'Copie de secours');
    node(copyText, 'span', 'rg-hint', 'Une fois par jour, dans ton Drive');
    const copyValue = node(copy, 'span', 'rg-value', '');
    o.backupState().then(last => { copyValue.textContent = dayLabel(last?.at); });

    const space = node(device, 'div', 'rg-row');
    medal(space, 'device');
    const spaceText = node(space, 'span', 'rg-text rg-grow');
    node(spaceText, 'span', 'rg-label', 'Livres sur cet appareil');
    const spaceHint = node(spaceText, 'span', 'rg-hint');
    const spaceValue = node(space, 'span', 'rg-value');
    o.deviceSpace().then(({used, offline}) => {
      spaceValue.textContent = used;
      spaceHint.textContent = offline ? 'Prêt hors connexion : ' + offline : 'Aucun livre gardé hors connexion';
    }).catch(() => { spaceHint.textContent = ''; });

    const version = pressable(device, 'rg-row rg-link', '', () => go('news', version));
    version.dataset.rgOpen = 'news';
    medal(version, 'star');
    node(version, 'span', 'rg-label rg-grow', 'Version');
    node(version, 'span', 'rg-value', info.version);
    chevron(version);

    const out = node(page, 'div', 'rg-card rg-out');
    const leave = pressable(out, 'rg-row rg-link', '', () => o.logout(leave));
    medal(leave, 'out');
    // Lecture sans connexion : la même ligne ramène à la page de connexion, sans rien effacer.
    node(leave, 'span', 'rg-label rg-grow', o.deviceOnly?.() ? 'Se connecter' : 'Se déconnecter');

    const motto = node(page, 'p', 'rg-motto');
    node(motto, 'i', '', '✦').setAttribute('aria-hidden', 'true');
    motto.append('« Entre les pages, je suis chez moi. »');
    accountSync = showSync;
  }
  let accountSync = null;
  const dayLabel = at => {
    if (!at) return 'Pas encore';
    const date = new Date(at), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5);
    return days <= 0 ? 'Aujourd’hui' : days === 1 ? 'Hier' : 'Le ' + date.toLocaleDateString('fr-FR', {day: 'numeric', month: 'long'}).replace(/^1 /, '1er ');
  };
  // Ce que contient un changement mis de côté, en mots : « avis, note ».
  const FIELDS = {title: 'titre', author: 'auteur', summary: 'résumé', readingOpinion: 'avis', readingSheet: 'avis', rating: 'note', coupDeCoeur: 'coup de cœur', status: 'statut',
    readingPosition: 'page', progress: 'page', readingEnd: 'date de fin', readingStart: 'date de début', readerAnnotations: 'annotations', readerReperes: 'repères', bookmarkMap: 'marque-pages',
    genres: 'genres', subgenres: 'sous-genres', tropes: 'tropes', promesse: 'promesse', mangaSeries: 'fiche de série', succes: 'succès', folderIds: 'dossiers', coverKey: 'couverture'};
  const asideWhat = ({operation}) => ({book: 'nouveau livre', migration: 'nouveau livre', folder: 'nouveau dossier', 'folder-rename': 'nom du dossier', 'book-move': 'rangement', delete: 'suppression',
    'remove-selection': 'suppression'})[operation.type] || [...new Set(Object.keys(operation.value || {}).map(key => FIELDS[key]).filter(Boolean))].slice(0, 4).join(', ') || 'réglages';
  async function asidePage() {
    const list = await o.aside(), sheet = o.folders.sheet;
    if (!list.length) { render(); return; }
    sheet.open(body => {
      sheet.title(body, list.length > 1 ? `${list.length} changements en attente` : '1 changement en attente');
      sheet.el(body, 'p', 'et-text', list.length > 1 ? 'Le serveur les a refusés. Ils sont gardés sur cet appareil et ne bloquent pas le reste.'
        : 'Le serveur l’a refusé. Il est gardé sur cet appareil et ne bloque pas le reste.');
      for (const item of list.slice(0, 6)) sheet.el(body, 'p', 'et-text', `${item.title ? `«\u00a0${item.title}\u00a0» · ` : ''}${asideWhat(item)}`);
      if (list.length > 6) sheet.el(body, 'p', 'et-text', `et ${list.length - 6} de plus`);
      const close = async retry => {
        sheet.close();
        await o.clearAside(retry).catch(() => {});
        render();
        const left = retry ? (await o.aside()).length : 0;
        offerUndo(!retry ? list.length > 1 ? 'Changements oubliés.' : 'Changement oublié.' : left ? 'Toujours refusé. Rien n’est perdu, c’est gardé ici.' : 'C’est enregistré.', null);
      };
      sheetActions(sheet, body, [
        ['Réessayer', () => close(true), true],
        [list.length > 1 ? 'Oublier ces changements' : 'Oublier ce changement', () => close(false)],
      ]);
    });
  }

  function newsPage() {
    for (const release of o.news()) {
      caption(release.date);
      const card = node(page, 'div', 'rg-card rg-news');
      for (const [title, text] of release.items) {
        const item = node(card, 'div', 'rg-news-item');
        node(item, 'span', 'rg-label', title);
        node(item, 'span', 'rg-hint', text);
      }
    }
  }

  function render() {
    accountSync = null;
    page.replaceChildren();
    page.dataset.rgPage = state.page;
    header(TITLES[state.page]);
    fillTags = null;
    ({home: homePage, authors: authorsPage, filters: filtersPage, tags: tagsPage, folders: foldersPage, account: accountPage, news: newsPage})[state.page]();
  }
  function go(target, from) {
    state.from = from?.dataset.rgOpen || '';
    state.page = target;
    bubble.hidden = true;
    render();
    window.scrollTo({top: 0, behavior: 'instant'});
    o.onPage?.();
    page.querySelector('h2')?.setAttribute('tabindex', '-1');
    page.querySelector('h2')?.focus({preventScroll: true});
  }
  function back() {
    const from = state.page;
    state.page = PARENT[from] || 'home';
    bubble.hidden = true;
    render();
    window.scrollTo({top: 0, behavior: 'instant'});
    o.onPage?.();
    page.querySelector(`[data-rg-open="${from}"]`)?.focus({preventScroll: true});
  }
  render();
  return {
    get page() { return state.page; },
    back,
    refresh() {
      if (!page.isConnected || renaming !== -1) return;
      if (state.page === 'account' && accountSync) { accountSync(); return; }
      if (state.page === 'authors') return;
      if (state.page === 'tags') { fillTags?.(page.contains(document.activeElement) && document.activeElement?.type === 'search'); return; }
      if (page.contains(document.activeElement) && state.page !== 'home') return;
      const focused = document.activeElement?.closest?.('[data-rg-open]')?.dataset.rgOpen;
      render();
      if (focused) page.querySelector(`[data-rg-open="${focused}"]`)?.focus({preventScroll: true});
    },
    sync() { accountSync?.(); },
    redraw() { if (page.isConnected && renaming === -1 && state.page === 'account') render(); },
  };
}
