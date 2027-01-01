// Genres, sous-genres et tropes (17 déc. 2026, choix de la lectrice) :
// - « Supprimer des propositions » : l'étiquette n'est plus proposée quand elle remplit une fiche (suggestions, recherche,
//   remplissage automatique) ; les fiches qui l'ont déjà la gardent. Liste partagée entre ses appareils (réglage hiddenTags).
// - « Remplacer par… » : pour les doublons, les fiches de l'une passent sur l'autre. L'app propose d'abord la plus proche,
//   « Choisir une autre » ouvre la liste (celles qui lui ressemblent en premier, puis toutes, avec la recherche).
// - Dans Réglages : page « Genres et tropes » (Genres, Sous-genres, Tropes, Retirés). Sur une fiche : appui long sur une pastille.
const ETIQ_FIELDS = ['genres', 'subgenres', 'tropes'];
const ETIQ_WORDS = {
  genres: {one: 'genre', many: 'genres', tab: 'Genres', title: 'Genre'},
  subgenres: {one: 'sous-genre', many: 'sous-genres', tab: 'Sous-genres', title: 'Sous-genre'},
  tropes: {one: 'trope', many: 'tropes', tab: 'Tropes', title: 'Trope'},
};
const etiqFiches = n => n > 1 ? `${n} fiches` : n === 1 ? '1 fiche' : 'aucune fiche';
const etiqKeep = n => n > 1 ? ` Tes ${n} fiches le gardent.` : n === 1 ? ' Ta fiche le garde.' : '';

function createTagStore({books, saveBook, shared, onChange}) {
  const key = bookTagKey;
  const read = () => {
    const value = shared.get('hiddenTags');
    return Object.fromEntries(ETIQ_FIELDS.map(field => [field,
      Array.isArray(value?.[field]) ? uniqueBookTags(value[field].filter(item => typeof item === 'string' && item.trim())) : []]));
  };
  const hiddenKeys = field => new Set((read()[field] || []).map(key));
  const write = next => { shared.put('hiddenTags', next); onChange?.('hidden'); };
  // Ses étiquettes telles qu'elles sont sur ses fiches : l'orthographe la plus utilisée, et le nombre de fiches.
  function entries(field) {
    const found = new Map();
    for (const book of books()) {
      const values = Array.isArray(book[field]) ? book[field] : [];
      for (const value of uniqueBookTags(values.filter(item => typeof item === 'string' && item.trim()))) {
        const id = key(value);
        const entry = found.get(id) || {key: id, count: 0, spellings: new Map()};
        entry.count++;
        entry.spellings.set(value.trim(), (entry.spellings.get(value.trim()) || 0) + 1);
        found.set(id, entry);
      }
    }
    return [...found.values()].map(entry => ({key: entry.key, count: entry.count,
      label: [...entry.spellings].sort((a, b) => b[1] - a[1])[0][0]}))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'fr'));
  }
  const count = (field, label) => entries(field).find(entry => entry.key === key(label))?.count || 0;
  const isHidden = (field, label) => hiddenKeys(field).has(key(label));
  const visible = (field, labels) => { const hidden = hiddenKeys(field); return hidden.size ? labels.filter(label => !hidden.has(key(label))) : labels; };
  function hide(field, label) {
    const next = read();
    if (!next[field].some(item => key(item) === key(label))) next[field].unshift(label.trim());
    write(next);
    return () => unhide(field, label);
  }
  function unhide(field, label) {
    const next = read();
    next[field] = next[field].filter(item => key(item) !== key(label));
    write(next);
    return () => hide(field, label);
  }
  const hidden = () => { const now = read(); return ETIQ_FIELDS.flatMap(field => now[field].map(label => ({field, label, count: count(field, label)}))); };
  // « Ça lui ressemble » : mêmes mots (x, ×, & et / comptent pour rien), puis la plus utilisée.
  const STOP = new Set(['x', 'and', 'to', 'the', 'of', 'de', 'et', 'a', 'le', 'la', 'les', 'du', 'des']);
  const words = text => text.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/g, 'oe')
    .replace(/[×&/]/g, ' ').replace(/confort/g, 'comfort').split(/[^a-z0-9]+/).filter(word => word && !STOP.has(word))
    .map(word => word.length > 4 ? word.replace(/(?:es|s|e)$/, '') : word);
  function alike(field, label, limit = 3) {
    const mine = new Set(words(label));
    if (!mine.size) return [];
    const hiddenSet = hiddenKeys(field);
    return entries(field).filter(entry => entry.key !== key(label) && !hiddenSet.has(entry.key)).map(entry => {
      const theirs = words(entry.label);
      const shared = new Set(theirs.filter(word => mine.has(word))).size;
      return {...entry, score: shared / Math.max(mine.size, new Set(theirs).size)};
    }).filter(entry => entry.score >= .5).sort((a, b) => b.score - a.score || b.count - a.count).slice(0, limit);
  }
  const choices = (field, label) => { const hiddenSet = hiddenKeys(field); return entries(field).filter(entry => entry.key !== key(label) && !hiddenSet.has(entry.key)); };
  // Remplacer sur toutes ses fiches. Rend une fonction qui remet tout comme avant.
  async function replace(field, from, to) {
    const old = key(from);
    if (!old || old === key(to)) return async () => {};
    const touched = [];
    for (const book of books()) {
      const values = Array.isArray(book[field]) ? book[field] : [];
      if (!values.some(value => key(value) === old)) continue;
      touched.push([book, values.slice(), uniqueBookTags(values.map(value => key(value) === old ? to : value))]);
    }
    for (const [book, , next] of touched) await saveBook(book, {[field]: next});
    onChange?.('replace', field);
    return async () => {
      for (const [book, previous] of touched) await saveBook(book, {[field]: previous});
      onChange?.('replace', field);
    };
  }
  return {entries, count, isHidden, visible, hide, unhide, hidden, alike, choices, replace,
    hiddenKeys, total: () => ETIQ_FIELDS.reduce((sum, field) => sum + visible(field, entries(field).map(entry => entry.label)).length, 0)};
}

// Volets et menus, montés dans la bibliothèque (pour ses couleurs, en Clair comme en Nuit).
function createTagUi(root) {
  const el = (parent, tag, className, text) => {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (text != null) item.textContent = text;
    parent?.append(item);
    return item;
  };
  const press = (parent, className, text, action) => {
    const item = el(parent, 'button', className + ' cursor-interaction', text);
    item.type = 'button';
    item.addEventListener('click', action);
    return item;
  };
  const svg = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
  const ICON = {
    swap: svg('<path d="M4 8h14l-3-3M20 16H6l3 3"/>'),
    hide: svg('<path d="m7 7 10 10m0-10L7 17"/>'),
    minus: svg('<path d="M6 12h12"/>'),
    search: svg('<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4.5 4.5"/>'),
    open: svg('<path d="M3 6h6a3 3 0 0 1 3 3v10a2 2 0 0 0-2-2H3zM21 6h-6a3 3 0 0 0-3 3v10a2 2 0 0 1 2-2h7z"/>'),
    trash: svg('<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>'),
  };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Volet du bas (comme Mon Drive) : toute la largeur, hauteur qui suit le contenu, colonne au milieu sur tablette.
  const sheet = el(root, 'dialog', 'et-sheet');
  sheet.setAttribute('aria-labelledby', 'et-sheet-title');
  const sheetIn = el(sheet, 'div', 'et-sheet-in');
  el(sheetIn, 'span', 'et-grip').setAttribute('aria-hidden', 'true');
  const sheetClose = press(sheetIn, 'et-x', '', () => closeSheet());
  sheetClose.setAttribute('aria-label', 'Fermer le volet');
  sheetClose.innerHTML = svg('<path d="m7 7 10 10m0-10L7 17"/>');
  const sheetBody = el(sheetIn, 'div', 'et-sheet-body');
  let afterClose = null;
  sheet.addEventListener('click', event => { if (event.target === sheet) closeSheet(); });
  sheet.addEventListener('cancel', event => { event.preventDefault(); closeSheet(); });
  function openSheet(build) {
    sheetBody.replaceChildren();
    build(sheetBody);
    sheetIn.scrollTop = 0;
    if (!sheet.open) {
      sheet.showModal();
      sheet.dataset.open = '';
      if (!reduced()) sheet.animate([{transform: 'translateY(100%)'}, {transform: 'none'}], {duration: 300, easing: 'cubic-bezier(.32,.72,0,1)'});
    }
    (sheetBody.querySelector('[data-et-focus]') || sheetBody.querySelector('h3'))?.focus({preventScroll: true});
  }
  function closeSheet(then) {
    if (!sheet.open) { then?.(); return; }
    const done = () => { sheet.close(); sheet.style.transform = ''; delete sheet.dataset.open; const next = afterClose; afterClose = null; next?.(); then?.(); };
    if (reduced()) { done(); return; }
    // La sortie garde sa dernière image jusqu'à la fermeture, puis s'efface : la prochaine ouverture repart de zéro.
    // Tiré du doigt, il repart de là où elle l'a lâché.
    const leave = sheet.animate([{transform: sheet.style.transform || 'none'}, {transform: 'translateY(100%)'}], {duration: 220, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards'});
    const end = () => { done(); leave.cancel(); };
    leave.finished.then(end, end);
  }
  function title(parent, text) {
    const head = el(parent, 'h3', 'et-title', text);
    head.id = 'et-sheet-title';
    head.tabIndex = -1;
    return head;
  }

  // Petit menu posé sous la pastille (appui long).
  const menu = el(root, 'dialog', 'et-menu');
  menu.addEventListener('click', event => { if (event.target === menu) closeMenu(); });
  menu.addEventListener('cancel', event => { event.preventDefault(); closeMenu(); });
  let menuAnchor = null;
  function closeMenu() {
    if (menu.open) menu.close();
    menuAnchor?.classList.remove('et-held');
    menuAnchor?.focus?.({preventScroll: true});
    menuAnchor = null;
  }
  function openMenu(anchor, items) {
    menu.replaceChildren();
    const list = el(menu, 'div', 'et-menu-list');
    list.setAttribute('role', 'menu');
    for (const item of items) {
      const button = press(list, 'et-menu-item', '', () => { closeMenu(); item.action(); });
      button.setAttribute('role', 'menuitem');
      button.innerHTML = ICON[item.icon] + '<span></span>';
      button.querySelector('span').textContent = item.label;
    }
    menuAnchor = anchor;
    anchor.classList.add('et-held');
    menu.showModal();
    const box = anchor.getBoundingClientRect(), width = menu.offsetWidth, height = menu.offsetHeight;
    const left = Math.max(10, Math.min(box.left, innerWidth - width - 10));
    const below = box.bottom + 8 + height <= innerHeight - 10;
    menu.style.left = left + 'px';
    menu.style.top = (below ? box.bottom + 8 : Math.max(10, box.top - height - 8)) + 'px';
    menu.style.transformOrigin = `${Math.round(box.left + box.width / 2 - left)}px ${below ? 'top' : 'bottom'}`;
    if (!reduced()) menu.animate([{opacity: 0, transform: 'scale(.95)'}, {opacity: 1, transform: 'none'}], {duration: 170, easing: 'cubic-bezier(.23,1,.32,1)'});
    list.querySelector('button')?.focus({preventScroll: true});
  }

  // Bulle « Annuler » : dans le volet ouvert (une fiche), sinon dans la page.
  function toastIn(near) {
    let bubble = null, timer = 0;
    // Le volet est retenu tout de suite : la pastille, elle, est redessinée entre-temps.
    const sheetHost = near?.closest?.('dialog[open]') || null;
    return (text, undo) => {
      const host = sheetHost?.open ? sheetHost : root;
      if (!bubble || bubble.parentElement !== host) {
        bubble?.remove();
        bubble = el(host, 'div', 'et-toast');
        bubble.setAttribute('role', 'status');
        el(bubble, 'span');
        press(bubble, 'et-toast-undo', 'Annuler', () => {});
      }
      bubble.classList.toggle('et-toast-in-sheet', host !== root);
      bubble.firstChild.textContent = text;
      bubble.lastChild.hidden = !undo;
      bubble.lastChild.onclick = () => { clearTimeout(timer); bubble.hidden = true; undo?.(); };
      bubble.hidden = false;
      clearTimeout(timer);
      timer = setTimeout(() => { if (bubble) bubble.hidden = true; }, 5000);
    };
  }

  // Remplacer : la plus proche d'abord (« Remplacer par … ? »), « Choisir une autre » ouvre la liste.
  function replaceFlow(store, field, label, {notify, onReplaced}) {
    const words = ETIQ_WORDS[field];
    const from = store.count(field, label);
    const apply = async to => {
      closeSheet();
      let undo;
      try { undo = await store.replace(field, label, to); } catch { notify('Le remplacement n’a pas pu être enregistré. Réessaie.'); return; }
      onReplaced?.(to);
      notify(`«\u00a0${label}\u00a0» remplacé par «\u00a0${to}\u00a0»${from ? ' sur ' + etiqFiches(from) : ''}.`, async () => {
        try { await undo(); onReplaced?.(label, true); } catch {}
      });
    };
    const buttons = (parent, okText, ok, extra) => {
      const row = el(parent, 'div', 'et-actions');
      press(row, 'et-button et-main', okText, ok).dataset.etFocus = '';
      if (extra) press(row, 'et-button', extra[0], extra[1]);
      press(row, 'et-button', 'Garder comme avant', () => closeSheet());
    };
    const okLabel = from ? 'Remplacer sur ' + etiqFiches(from) : 'Remplacer';
    function confirm(to) {
      const total = store.count(field, to) + from;
      openSheet(body => {
        title(body, `Remplacer «\u00a0${label}\u00a0» par «\u00a0${to}\u00a0» ?`);
        el(body, 'p', 'et-text', from
          ? `${from > 1 ? 'Sur tes ' + etiqFiches(from) : 'Sur ta fiche'}, «\u00a0${label}\u00a0» devient «\u00a0${to}\u00a0», qui passera à ${etiqFiches(total)}.`
          : `«\u00a0${label}\u00a0» n’est encore sur aucune de tes fiches.`);
        buttons(body, okLabel, () => apply(to));
      });
    }
    function chooser() {
      openSheet(body => {
        title(body, `Remplacer «\u00a0${label}\u00a0» par…`);
        const search = el(body, 'label', 'et-search');
        search.insertAdjacentHTML('afterbegin', ICON.search);
        const input = el(search, 'input');
        Object.assign(input, {type: 'search', placeholder: 'Chercher un ' + words.one, autocomplete: 'off', enterKeyHint: 'search'});
        input.setAttribute('aria-label', 'Chercher un ' + words.one);
        const near = store.alike(field, label);
        const nearBox = el(body, 'div');
        if (near.length) {
          el(nearBox, 'p', 'et-group', 'Ça lui ressemble');
          const list = el(nearBox, 'div', 'et-options');
          near.forEach(entry => option(list, entry));
        }
        const allTitle = el(body, 'p', 'et-group', 'Tous tes ' + words.many);
        const all = el(body, 'div', 'et-options');
        const everyone = store.choices(field, label);
        const nearKeys = new Set(near.map(entry => entry.key));
        const fill = () => {
          const term = bookTagKey(input.value);
          nearBox.hidden = !!term;
          allTitle.textContent = term ? 'Résultats' : 'Tous tes ' + words.many;
          all.replaceChildren();
          const list = everyone.filter(entry => term ? entry.key.includes(term) : !nearKeys.has(entry.key));
          list.forEach(entry => option(all, entry));
          if (!list.length) el(all, 'p', 'et-empty', 'Aucun ' + words.one + ' ne correspond.');
        };
        input.addEventListener('input', fill);
        fill();
      });
    }
    function option(parent, entry) {
      const button = press(parent, 'et-option', '', () => confirm(entry.label));
      el(button, 'span', 'et-option-name', entry.label);
      el(button, 'span', 'et-option-count', etiqFiches(entry.count));
    }
    // La plus proche n'est proposée d'emblée que si elle est au moins aussi utilisée (on garde la plus courante) ;
    // sinon la liste s'ouvre directement, avec « Ça lui ressemble » en premier.
    const best = store.alike(field, label, 1)[0];
    if (!best || best.count < from) { chooser(); return; }
    openSheet(body => {
      title(body, `Remplacer «\u00a0${label}\u00a0» par «\u00a0${best.label}\u00a0» ?`);
      el(body, 'p', 'et-text', from
        ? `«\u00a0${label}\u00a0» est sur ${etiqFiches(from)}. «\u00a0${best.label}\u00a0», sur ${etiqFiches(best.count)}, passerait à ${etiqFiches(best.count + from)}.`
        : `«\u00a0${best.label}\u00a0» est sur ${etiqFiches(best.count)}.`);
      buttons(body, okLabel, () => apply(best.label), ['Choisir une autre', chooser]);
    });
  }

  // Appui long (ou clic droit) sur une pastille : le petit menu. Le toucher simple garde son rôle.
  function hold(container, selector, onHold) {
    let timer = 0, start = null, fired = false;
    const cancel = () => { clearTimeout(timer); start = null; };
    container.addEventListener('pointerdown', event => {
      fired = false;
      const chip = event.target.closest(selector);
      if (!chip || event.button > 0 || chip.dataset.etNoHold != null) return;
      start = {x: event.clientX, y: event.clientY};
      clearTimeout(timer);
      timer = setTimeout(() => { fired = true; start = null; navigator.vibrate?.(8); onHold(chip); }, 480);
    });
    container.addEventListener('pointermove', event => { if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) cancel(); });
    container.addEventListener('pointerup', cancel);
    container.addEventListener('pointercancel', cancel);
    container.addEventListener('contextmenu', event => {
      const chip = event.target.closest(selector);
      if (!chip || chip.dataset.etNoHold != null) return;
      event.preventDefault();
      if (!fired) { cancel(); fired = true; onHold(chip); }
    });
    container.addEventListener('click', event => {
      if (!fired || !event.target.closest(selector)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      fired = false;
    }, true);
  }

  // Le menu d'une pastille de fiche : Retirer de ce livre, Supprimer des propositions, Remplacer par…
  function chipMenu(store, anchor, {field, label, onBook, removeFromBook, onReplaced, refresh}) {
    const notify = toastIn(anchor);
    const items = [];
    if (onBook) items.push({icon: 'minus', label: 'Retirer de ce livre', action: removeFromBook});
    items.push({icon: 'hide', label: 'Supprimer des propositions', action: () => {
      const fiches = store.count(field, label);
      const undo = store.hide(field, label);
      refresh?.();
      notify(`«\u00a0${label}\u00a0» n’est plus proposé.${etiqKeep(fiches)}`, () => { undo(); refresh?.(); });
    }});
    items.push({icon: 'swap', label: 'Remplacer par…', action: () => replaceFlow(store, field, label, {notify, onReplaced})});
    openMenu(anchor, items);
  }

  // Le même volet sert aussi à Mes dossiers (Réglages).
  return {replaceFlow, hold, chipMenu, toastIn, closeSheet, ICON, menu: openMenu, sheet: {open: openSheet, close: closeSheet, title, el, press, onClose: fn => { afterClose = fn; }}};
}
