// « Ajouter un livre » sans fichier (choix de la lectrice, 18 décembre, doc projet claude/ajouter-lecture-sans-fichier.md) :
// onglets « Avec un fichier » / « Sans fichier » sous l'interrupteur Roman | Manga | Webtoon.
// Roman : la recherche papier qui existait déjà (titre, auteur ou ISBN). Manga : une série cherchée dans Apple Books,
// puis « Toute la série », « Jusqu'au tome… » (le tome suivant en cours, les autres dans la pile) ou « Choisir les tomes »
// (couvertures ; un tome touché montre son résumé de l'éditeur dans le volet du bas). Webtoon : cherché sur MangaUpdates,
// une seule fiche comptée en chapitres. Le fichier pourra être relié plus tard (« Ajouter le fichier » de la fiche).
// Visuel revu avec la lectrice le 18 déc. au soir (maquettes « page par page » et « la série en détail ») : barre comme la
// recherche de la bibliothèque, résultats en lignes, retour par la flèche du haut, dates au jour, au mois ou à l'année.
(() => {
  const LOUPE = '<svg class="sf-loupe" aria-hidden="true" width="22" height="22" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="7"/><path d="m17.5 18.5 5 5"/><path d="M8.5 11.5a4 4 0 0 1 3-3"/><path d="M22 4.5l.8 1.6 1.6.8-1.6.8-.8 1.6-.8-1.6-1.6-.8 1.6-.8zM5 3.5l.5 1 1 .5-1 .5-.5 1-.5-1-1-.5 1-.5z"/></svg>';
  const CLEAR = '<svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const BACK = '<svg class="navigation-icon" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>';
  const BADGE = {
    lu: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    cours: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M3 5.5c3-1 6-1 9 1 3-2 6-2 9-1V19c-3-1-6-1-9 1-3-2-6-2-9-1z"/></svg>',
    pile: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>',
  };
  const STATUS = {lu: 'Terminé', cours: 'En cours', pile: 'À lire'};
  const LABEL = {lu: 'Lu', cours: 'En cours', pile: 'À lire', '': 'Rien'};
  const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const norm = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[’']/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim();
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };
  const press = (parent, className, text, action) => {
    const button = make('button', 'cursor-interaction' + (className ? ' ' + className : ''), text);
    button.type = 'button';
    if (action) button.addEventListener('click', action);
    parent.append(button);
    return button;
  };
  const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
  const volumeOf = book => Number(String(book?.volume ?? '').replace(',', '.'));
  const seriesOf = book => String(book?.saga || book?.series || '').trim();
  const artwork = url => {
    const big = globalThis.BookMetadata?.coverUrl?.(url);
    return big || String(url || '').replace(/\/\d+x\d+(bb)?\.(jpe?g|png)$/i, '/600x900bb.$2');
  };
  // Texte d'une description HTML (Apple Books) : DOMParser ne charge ni image ni script.
  const plainText = html => {
    const text = new DOMParser().parseFromString(String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n'), 'text/html').body.textContent || '';
    return text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  };
  // « Tokyo Revengers - Tome 12 », « One Piece T03 », « Solo Leveling, Vol. 2 » → nom de la série et numéro.
  function tomeOf(name) {
    const text = String(name || '').replace(/\s+/g, ' ').trim();
    const found = /^(.*?\p{L}.*?)[\s,–—:.(-]*\b(?:tome|t|vol(?:ume)?)\.?\s*0*(\d{1,3})\b\)?(?:\s*[-–—:].*)?$/iu.exec(text);
    return found ? {series: found[1].replace(/[\s,–—:-]+$/, '').trim(), number: Number(found[2])} : null;
  }
  // « 1, 2, 3, 5 » → « Tomes 1 à 3 et 5 ».
  function rangeText(numbers) {
    if (!numbers.length) return '';
    if (numbers.length === 1) return 'Tome ' + numbers[0];
    const runs = [];
    for (const n of numbers) {
      const last = runs.at(-1);
      if (last && n === last[1] + 1) last[1] = n;
      else runs.push([n, n]);
    }
    const parts = runs.map(([a, b]) => a === b ? String(a) : b === a + 1 ? `${a}, ${b}` : `${a} à ${b}`);
    return 'Tomes ' + (parts.length > 1 ? parts.slice(0, -1).join(', ') + ' et ' + parts.at(-1) : parts[0]);
  }
  // compteLecture est une constante du script de connexion (pas une propriété de window).
  const db = () => (typeof compteLecture !== 'undefined' ? compteLecture : globalThis.compteLecture)?.db;
  async function invoke(action, params, signal) {
    const client = db();
    if (!client || !navigator.onLine) throw new Error('hors ligne');
    const {data, error} = await client.functions.invoke('mangas', {body: {action, params}, signal});
    if (error) throw error;
    return data || {};
  }

  // Séries de mangas dans Apple Books (la boutique française) : un résultat par série, avec ses tomes, leurs couvertures
  // et leur description (repli quand l'éditeur ne donne pas le résumé d'un tome).
  async function mangaSeries(q, signal) {
    const params = new URLSearchParams({term: q, country: 'fr', media: 'ebook', entity: 'ebook', limit: '200'});
    const response = await fetch('https://itunes.apple.com/search?' + params, {credentials: 'omit', referrerPolicy: 'no-referrer', signal});
    if (!response.ok) throw new Error('Apple Books ' + response.status);
    const rows = (await response.json())?.results;
    const groups = new Map();
    for (const row of Array.isArray(rows) ? rows : []) {
      const part = tomeOf(row?.trackName);
      if (!part || !(part.number > 0) || part.number > 999 || !part.series) continue;
      const genres = (row.genres || []).join(' ');
      const id = norm(part.series);
      if (!id) continue;
      const group = groups.get(id) || {key: id, name: part.series, author: '', tomes: new Map(), texts: new Map(), manga: false};
      group.manga ||= /mang|bd|comic|bande/i.test(genres);
      if (!group.author && row.artistName) group.author = String(row.artistName).trim();
      if (!group.tomes.has(part.number) && row.artworkUrl100) group.tomes.set(part.number, artwork(row.artworkUrl100));
      else if (!group.tomes.has(part.number)) group.tomes.set(part.number, '');
      if (!group.texts.has(part.number) && row.description) group.texts.set(part.number, String(row.description).slice(0, 6000));
      groups.set(id, group);
    }
    const wanted = norm(q);
    const score = group => (group.key === wanted ? 4 : group.key.startsWith(wanted) ? 3 : group.key.includes(wanted) ? 2 : 0) + (group.manga ? 2 : 0);
    return [...groups.values()].filter(group => group.manga || group.tomes.size > 1)
      .map(group => ({...group, max: Math.max(...group.tomes.keys())}))
      .sort((a, b) => score(b) - score(a) || b.tomes.size - a.tomes.size).slice(0, 12);
  }

  function mount(ctx) {
    const {stage, signal, manga, pageQuestion, paper, fileChoice, showStep, saveTomes, libraryBooks, drawBook, folderId, step, linkTo} = ctx;
    if (!manga?.seg || !paper || linkTo) return null;
    const volet = () => globalThis.ElpVolet;

    // ---------- Roman | Manga | Webtoon, puis « Avec un fichier » / « Sans fichier » ----------
    const box = make('div', 'sf-switches');
    pageQuestion.after(box);
    box.append(manga.seg);
    const tabs = make('div', 'sf-tabs');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', 'Avec ou sans fichier');
    const withFile = press(tabs, 'sf-tab', 'Avec un fichier', () => setTab('file'));
    const noFile = press(tabs, 'sf-tab', 'Sans fichier', () => setTab('none'));
    box.append(tabs);
    let tab = 'file';
    function setTab(next) {
      if (tab === next) return;
      tab = next;
      if (tab === 'none' && step() === 'digital') showStep('paper');
      else if (tab === 'file' && step() === 'paper') showStep('digital');
      sync();
      (tab === 'none' ? activeSearch() : null)?.focus({preventScroll: true});
    }
    const kind = () => manga.kind();

    // Retour aux résultats (choix R1) : la flèche prend la place de la maison dans la barre du haut, comme dans les fiches.
    const home = stage.querySelector('[data-add-home]');
    const navBack = make('button', 'ep-icon-button cursor-interaction sf-nav-back');
    navBack.type = 'button';
    navBack.hidden = true;
    navBack.setAttribute('aria-label', 'Revenir aux résultats');
    navBack.innerHTML = BACK;
    home?.before(navBack);
    // Un roman touché se referme en le touchant encore : la flèche fait la même chose (revue du 19 déc., page 3).
    const chosenRoman = () => kind() === 'roman' ? paper.querySelector('.ep-result[aria-expanded="true"]') : null;
    navBack.addEventListener('click', () => {
      const roman = chosenRoman();
      if (roman) {
        roman.click();
        paper.querySelector('.ep-paper-search .ep-search-input')?.focus({preventScroll: true});
        return;
      }
      const block = kind() === 'webtoon' ? webtoonBlock : mangaBlock;
      closeDetail(block);
      block.querySelector('.ep-search-input')?.focus({preventScroll: true});
    });

    function sync() {
      const now = step();
      box.hidden = !(now === 'paper' || (now === 'digital' && !fileChoice.hidden));
      withFile.setAttribute('aria-pressed', String(tab === 'file'));
      noFile.setAttribute('aria-pressed', String(tab === 'none'));
      paper.dataset.sfKind = kind();
      mangaBlock.hidden = kind() !== 'manga';
      webtoonBlock.hidden = kind() !== 'webtoon';
      stage.toggleAttribute('data-sans-fichier', now === 'paper');
      const block = kind() === 'manga' ? mangaBlock : kind() === 'webtoon' ? webtoonBlock : null;
      const open = now === 'paper' && (block ? !block.querySelector('.sf-detail').hidden : Boolean(chosenRoman()));
      navBack.hidden = !open;
      if (home) home.hidden = open;
    }
    const watch = new MutationObserver(sync);
    watch.observe(stage, {attributes: true, attributeFilter: ['data-step', 'data-kind']});
    watch.observe(fileChoice, {attributes: true, attributeFilter: ['hidden']});
    watch.observe(paper, {subtree: true, attributes: true, attributeFilter: ['aria-expanded']});
    signal.addEventListener('abort', () => { watch.disconnect(); navBack.remove(); if (home) home.hidden = false; }, {once: true});

    // Le titre de la recherche papier est remplacé par les onglets.
    const paperTitle = paper.querySelector(':scope > h3');
    if (paperTitle) paperTitle.hidden = true;

    const library = () => libraryBooks?.() || [];
    const isCurrent = () => !signal.aborted;

    // Barre de recherche (choix C) : la même pilule que la recherche de la bibliothèque, avec un rond pour effacer.
    function clearButton(field, input, onClear) {
      const clear = make('button', 'cursor-interaction sf-clear');
      clear.type = 'button';
      clear.setAttribute('aria-label', 'Effacer la recherche');
      clear.innerHTML = CLEAR;
      clear.hidden = !input.value;
      clear.addEventListener('click', () => { input.value = ''; clear.hidden = true; onClear(); input.focus({preventScroll: true}); });
      input.addEventListener('input', () => { clear.hidden = !input.value; });
      field.append(clear);
    }
    function searchField(block, placeholder, onSearch) {
      const form = make('form', 'sf-search-form');
      form.setAttribute('role', 'search');
      const label = make('label', 'ep-search-field sf-search');
      label.insertAdjacentHTML('afterbegin', LOUPE);
      const input = make('input', 'ep-search-input');
      Object.assign(input, {type: 'search', maxLength: 120, placeholder, enterKeyHint: 'search', autocomplete: 'off'});
      input.setAttribute('aria-label', placeholder);
      label.append(input);
      form.append(label);
      clearButton(label, input, () => onSearch(''));
      block.append(form);
      let timer = 0;
      input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => onSearch(input.value.trim()), 420); });
      form.addEventListener('submit', event => { event.preventDefault(); clearTimeout(timer); onSearch(input.value.trim()); input.blur(); });
      signal.addEventListener('abort', () => clearTimeout(timer), {once: true});
      return input;
    }
    // La recherche papier des romans prend la même pilule.
    const paperField = paper.querySelector('.ep-paper-search .ep-search-field');
    const paperInput = paperField?.querySelector('.ep-search-input');
    if (paperField && paperInput && !paperField.querySelector('.sf-loupe')) {
      paperField.insertAdjacentHTML('afterbegin', LOUPE);
      clearButton(paperField, paperInput, () => paperInput.dispatchEvent(new Event('input', {bubbles: true})));
    }
    const activeSearch = () => kind() === 'manga' ? mangaInput : kind() === 'webtoon' ? webtoonInput : paperInput;

    // Une ligne de résultat (choix B) : petite couverture, titre, auteur et infos, étiquette à droite.
    function resultRow(list, {title, cover, sub, tag, tagKind, label}, action) {
      const item = make('li');
      const button = press(item, 'ep-result sf-result sf-row', '', action);
      const art = drawBook({title, coverData: cover || ''}, false).querySelector('.ep-cover');
      const thumb = make('span', 'sf-row-cover');
      if (art) thumb.append(art);
      const copy = make('span', 'sf-row-copy');
      copy.append(make('span', 'sf-row-title', title), make('span', 'sf-row-sub', sub));
      button.append(thumb, copy, make('span', 'sf-tag' + (tagKind ? ' is-' + tagKind : ''), tag));
      button.setAttribute('aria-label', label);
      list.append(item);
      return button;
    }

    // Dates (choix D3) : les pastilles, et « Choisir une date » ouvre le jour, le mois et l'année, chacun facultatif.
    // Chaque case ouvre un menu déroulant comme les dates de lecture de l'app (revue du 19 déc., page 6, zone 4).
    let openedList = null;
    function closeList(focus = false) {
      if (!openedList) return;
      const {button, list} = openedList;
      openedList = null;
      list.hidden = true;
      button.setAttribute('aria-expanded', 'false');
      if (focus) button.focus({preventScroll: true});
    }
    function openList(button, list, options, current, onPick) {
      if (openedList?.list === list) { closeList(); return; }
      closeList();
      list.replaceChildren(...[['', 'Laisser vide'], ...options].map(([value, label]) => {
        const option = make('button', 'ep-picker-option cursor-interaction', label);
        option.type = 'button';
        option.setAttribute('aria-pressed', String(value === current));
        option.addEventListener('click', () => { closeList(true); onPick(value); });
        return option;
      }));
      list.hidden = false;
      openedList = {button, list};
      button.setAttribute('aria-expanded', 'true');
      // Comme l'app : le menu s'ouvre dessous, ou dessus quand il y a plus de place.
      const anchor = button.getBoundingClientRect();
      const below = window.innerHeight - anchor.bottom - 8;
      const above = anchor.top - 8;
      list.style.maxBlockSize = '';
      const up = list.offsetHeight > below && above > below;
      list.dataset.side = up ? 'above' : 'below';
      list.style.maxBlockSize = Math.max(44, Math.min(205, up ? above : below)) + 'px';
      list.querySelector('[aria-pressed="true"]')?.scrollIntoView({block: 'nearest'});
    }
    stage.addEventListener('pointerdown', event => {
      if (openedList && !openedList.button.contains(event.target) && !openedList.list.contains(event.target)) closeList();
    }, {signal});
    stage.addEventListener('keydown', event => {
      if (!openedList) return;
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeList(true); return; }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      const options = [...openedList.list.children];
      const now = options.indexOf(document.activeElement);
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
        : now === -1 ? options.findIndex(option => option.getAttribute('aria-pressed') === 'true')
        : (now + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
      options[Math.max(0, next)]?.focus();
    }, {signal, capture: true});
    window.addEventListener('resize', () => closeList(), {signal});
    function dateChoice(parent, title, choices, initial) {
      const wrap = make('div', 'sf-date');
      wrap.append(make('p', 'sf-label', title));
      const row = make('div', 'sf-chips');
      wrap.append(row);
      const boxes = make('div', 'sf-boxes');
      wrap.append(boxes);
      const date = {day: '', month: '', year: ''};
      const names = {day: 'Jour', month: 'Mois', year: 'Année'};
      const parts = {};
      for (const part of ['day', 'month', 'year']) {
        const holder = make('div', 'ep-picker sf-box-picker');
        boxes.append(holder);
        const list = make('div', 'ep-picker-list');
        list.setAttribute('role', 'group');
        list.setAttribute('aria-label', `${title.replace(/\s*\?$/, '')} : ${names[part].toLowerCase()}`);
        list.hidden = true;
        const button = press(holder, 'sf-box', '', () => {
          const now = new Date().getFullYear();
          const days = new Date(Number(date.year) || 2000, Number(date.month) || 1, 0).getDate();
          const options = part === 'day' ? Array.from({length: date.month ? days : 31}, (_, i) => [String(i + 1), String(i + 1)])
            : part === 'month' ? MONTHS.map((name, i) => [String(i + 1), name])
            : Array.from({length: now - 1949}, (_, i) => [String(now - i), String(now - i)]);
          openList(button, list, options, date[part], value => {
            date[part] = value;
            const longest = new Date(Number(date.year) || 2000, Number(date.month) || 1, 0).getDate();
            if (date.month && Number(date.day) > longest) date.day = '';
            draw();
          });
        });
        button.setAttribute('aria-expanded', 'false');
        button.append(make('span', 'sf-box-name', names[part]), make('span', 'sf-box-value'), make('span', 'ep-picker-chevron'));
        button.lastChild.setAttribute('aria-hidden', 'true');
        holder.append(list);
        parts[part] = button;
      }
      let value = initial;
      const buttons = choices.map(([key, label]) => {
        const button = press(row, 'sf-chip', label, () => { value = key; draw(); });
        button.dataset.choice = key;
        return button;
      });
      function draw() {
        for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.choice === value));
        boxes.hidden = value !== 'date';
        if (boxes.hidden && openedList && boxes.contains(openedList.list)) closeList();
        for (const [part, button] of Object.entries(parts)) {
          const v = date[part];
          const shown = part === 'month' && v ? MONTHS[v - 1] : v;
          button.querySelector('.sf-box-value').textContent = shown || '—';
          button.toggleAttribute('data-empty', !v);
          button.setAttribute('aria-label', `${names[part]} : ${shown || 'vide'}`);
        }
      }
      draw();
      parent.append(wrap);
      return {
        // {day, month, year} comme les dates de lecture de l'app (chaque partie peut rester vide), ou null.
        parts() {
          const now = new Date();
          if (value === 'month') return {day: '', month: String(now.getMonth() + 1), year: String(now.getFullYear())};
          if (value === 'date' && date.year) return {day: date.month ? date.day : '', month: date.month, year: date.year};
          return null;
        },
        wrap,
      };
    }

    // Le détail (série ou webtoon) s'ouvre sous la barre, qui reste là ; les résultats se cachent.
    function closeDetail(block) {
      const detail = block.querySelector('.sf-detail');
      detail.hidden = true;
      detail.replaceChildren();
      block.querySelector('.sf-results').hidden = !block.querySelector('.sf-results').children.length;
      pageQuestion.textContent = manga.question();
      sync();
    }
    function detailHead(detail, {cover, title, lines, chip}) {
      const head = make('div', 'sf-head');
      const art = drawBook({title, coverData: cover || ''}, false).querySelector('.ep-cover');
      if (art) head.append(art);
      const copy = make('div', 'sf-head-copy');
      copy.append(make('p', 'sf-name', title));
      // Une ligne par entrée, même vide : elle se remplit quand la fiche de la série arrive.
      for (const line of lines) copy.append(make('p', 'sf-sub', line || ''));
      if (chip) copy.append(make('span', 'sf-chip-info', chip));
      head.append(copy);
      detail.append(head);
      return copy;
    }
    // Sur tablette, l'en-tête à gauche et le reste à droite (revue du 19 déc. : « Deux colonnes »).
    // Sur téléphone, la colonne ne change rien : tout reste l'un sous l'autre.
    function columns(detail) {
      const col = make('div', 'sf-col');
      col.append(...[...detail.children].filter(el => !el.classList.contains('sf-head')));
      detail.append(col);
    }
    function showDetail(block) {
      const detail = block.querySelector('.sf-detail');
      block.querySelector('.sf-results').hidden = true;
      block.querySelector('.sf-message').textContent = '';
      detail.hidden = false;
      detail.replaceChildren();
      sync();
      // La barre reste en haut de l'écran, la série ou le webtoon juste dessous.
      const form = block.querySelector('.sf-search-form');
      const nav = stage.querySelector('.ep-top-nav');
      if (form) {
        const y = form.getBoundingClientRect().top + window.scrollY - Math.max(0, nav?.getBoundingClientRect().bottom || 0) - 10;
        window.scrollTo({top: Math.max(0, y), behavior: 'instant'});
      }
      return detail;
    }
    function saveZone(detail, label, run) {
      const zone = make('div', 'sf-save');
      const note = make('p', 'sf-summary');
      note.setAttribute('aria-live', 'polite');
      const button = press(zone, 'sf-add', label, async () => {
        button.disabled = true;
        status.textContent = '';
        try {
          const ok = await run(text => { status.textContent = text; });
          if (!ok && isCurrent()) button.disabled = false;
        } catch {
          if (!isCurrent()) return;
          status.textContent = 'Enregistrement impossible. Vérifie ta connexion, puis réessaie.';
          button.disabled = false;
        }
      });
      const status = make('p', 'ep-message sf-status');
      status.setAttribute('role', 'status');
      zone.prepend(note);
      zone.append(status);
      detail.append(zone);
      return {note, button, status};
    }
    // Les coches en interrupteurs (revue du 19 déc.) : le texte à gauche, l'interrupteur à droite.
    const check = (parent, text) => {
      const line = make('label', 'sf-check');
      const input = make('input');
      input.type = 'checkbox';
      input.setAttribute('role', 'switch');
      const span = make('span', 'sf-check-text', text);
      const knob = make('span', 'sf-switch');
      knob.setAttribute('aria-hidden', 'true');
      line.append(span, input, knob);
      parent.append(line);
      return {line, input, text: span};
    };

    // ---------- Manga : une série ----------
    const mangaBlock = make('section', 'sf-block sf-manga');
    mangaBlock.setAttribute('aria-label', 'Ajouter une série de manga sans fichier');
    paper.append(mangaBlock);
    const mangaInput = searchField(mangaBlock, 'Titre de la série ou auteur', text => findSeries(text));
    const mangaMessage = make('p', 'ep-message sf-message');
    mangaMessage.setAttribute('role', 'status');
    const mangaResults = make('ul', 'ep-results sf-results');
    mangaResults.setAttribute('aria-label', 'Séries trouvées');
    mangaResults.hidden = true;
    const mangaDetail = make('div', 'sf-detail');
    mangaDetail.hidden = true;
    mangaBlock.append(mangaMessage, mangaResults, mangaDetail);
    let mangaRequest = null;
    let found = [];

    async function findSeries(text) {
      mangaRequest?.abort();
      if (!mangaDetail.hidden) closeDetail(mangaBlock);
      mangaResults.replaceChildren();
      mangaResults.hidden = true;
      mangaMessage.textContent = '';
      if (text.length < 2) return;
      const request = new AbortController();
      mangaRequest = request;
      mangaMessage.textContent = 'Je cherche la série…';
      try {
        found = await mangaSeries(text, AbortSignal.any([request.signal, signal, AbortSignal.timeout(15000)]));
      } catch {
        if (mangaRequest !== request || signal.aborted) return;
        mangaMessage.textContent = navigator.onLine ? 'La recherche n’a pas répondu. Réessaie dans un instant.' : 'Pas de connexion : la recherche a besoin d’internet.';
        return;
      }
      if (mangaRequest !== request) return;
      mangaMessage.textContent = found.length ? '' : 'Aucune série trouvée. Essaie le titre exact ou le nom de l’autrice, de l’auteur.';
      for (const group of found) {
        const first = Math.min(...group.tomes.keys());
        const owned = library().filter(book => norm(seriesOf(book)) === group.key && !(Number(book.scanChapter) > 0)).length;
        const sub = [group.author, plural(group.max, 'tome', 'tomes'), owned ? `déjà ${owned} chez toi` : ''].filter(Boolean).join(' · ');
        resultRow(mangaResults, {title: group.name, cover: group.tomes.get(first), sub, tag: 'Série', tagKind: 'manga',
          label: [group.name, group.author, plural(group.max, 'tome', 'tomes'), owned ? `déjà ${owned} dans ta bibliothèque` : ''].filter(Boolean).join(', ')}, () => openSeries(group));
      }
      mangaResults.hidden = !found.length;
    }

    async function openSeries(group) {
      const detail = showDetail(mangaBlock);
      pageQuestion.textContent = 'Voici ta série';
      // Les chapitres en scan donnent le nom de la série, mais ne comptent pas comme des tomes.
      const mine = library().filter(book => norm(seriesOf(book)) === group.key);
      const owned = mine.filter(book => !(Number(book.scanChapter) > 0));
      const ownedBy = new Map(owned.map(book => [volumeOf(book), book]).filter(([n]) => n > 0));
      const ownedNumbers = new Set(ownedBy.keys());
      const name = mine.map(seriesOf).find(Boolean) || group.name;
      const first = Math.min(...group.tomes.keys());
      const info = {name, author: group.author || mine.find(book => book.author)?.author || '', publisher: owned.find(book => book.publisher)?.publisher || '',
        total: Math.max(group.max, ...owned.map(book => Number(book.seriesTotal) || 0), ...ownedNumbers), seal: '', summary: '', summarySource: null};
      const copy = detailHead(detail, {cover: group.tomes.get(first), title: name,
        lines: [info.author], chip: plural(info.total, 'tome paru', 'tomes parus')});
      const totalChip = copy.querySelector('.sf-chip-info');
      const authorLine = copy.querySelector('.sf-sub');
      if (owned.length) detail.append(make('p', 'sf-owned', `${rangeText([...ownedNumbers].sort((a, b) => a - b)) || plural(owned.length, 'tome', 'tomes')} : déjà dans ta bibliothèque, ${owned.length > 1 ? 'ils ne changent pas' : 'il ne change pas'}.`));

      // La fiche de la série chez l'éditeur français (nombre de tomes parus en France, sceau, résumé du tome 1).
      invoke('serie', {title: name}, AbortSignal.any([signal, AbortSignal.timeout(14000)])).then(data => {
        if (!detail.isConnected || !data) return;
        if (Number(data.tomes) > info.total) info.total = Number(data.tomes);
        info.publisher ||= data.publisher || '';
        info.author ||= data.author || '';
        info.seal = data.seal || '';
        info.summary = data.summary || '';
        info.summarySource = data.summarySource || null;
        totalChip.textContent = [info.seal, plural(info.total, 'tome paru', 'tomes parus')].filter(Boolean).join(' · ');
        authorLine.textContent = [info.author, info.publisher].filter(Boolean).join(' · ');
        draw();
      }).catch(() => {});

      // Ce que tu as lu : trois choix (S3).
      detail.append(make('p', 'sf-label', 'Ce que tu as lu'));
      let mode = 'upto';
      let upto = Math.min(Math.max(1, ...ownedNumbers), info.total || 1);
      const picked = new Map();
      const option = (key, title, hint) => {
        const row = make('div', 'sf-radio');
        row.dataset.mode = key;
        row.setAttribute('role', 'radio');
        row.tabIndex = 0;
        row.append(make('span', 'sf-dot'));
        const text = make('span', 'sf-radio-copy');
        text.append(make('strong', '', title), make('em', '', hint));
        row.append(text);
        row.addEventListener('click', event => { if (!event.target.closest('.sf-step')) { mode = key; draw(); } });
        row.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); mode = key; draw(); } });
        detail.append(row);
        return row;
      };
      const all = option('all', 'Toute la série', '');
      const until = option('upto', 'Jusqu’au tome…', 'Seuls les tomes lus sont ajoutés');
      const stepper = make('span', 'sf-step');
      const minus = press(stepper, 'sf-round', '−', () => { upto = Math.max(1, upto - 1); mode = 'upto'; draw(); });
      minus.setAttribute('aria-label', 'Un tome de moins');
      const value = make('span', 'sf-step-value');
      stepper.append(value);
      const plus = press(stepper, 'sf-round', '+', () => { upto = Math.min(info.total || 999, upto + 1); mode = 'upto'; draw(); });
      plus.setAttribute('aria-label', 'Un tome de plus');
      until.append(stepper);
      // E1 : le tome suivant, en cours. P1 : les tomes d'après, dans la pile.
      const current = check(detail, '');
      const later = check(detail, '');
      current.input.addEventListener('change', draw);
      later.input.addEventListener('change', draw);
      const choose = option('pick', 'Choisir les tomes', 'Touche une couverture');
      // T1 : les couvertures ; une couverture touchée ouvre le volet avec le résumé du tome.
      const grid = make('div', 'sf-tomes');
      grid.setAttribute('aria-label', 'Les tomes de la série');
      grid.addEventListener('click', event => {
        const tome = event.target.closest('[data-tome]');
        if (tome) openTome(Number(tome.dataset.tome));
      });
      detail.append(grid);
      // D3 : début de la série et fin du dernier tome lu.
      const started = dateChoice(detail, 'Série commencée', [['date', 'Choisir une date'], ['unknown', 'Je ne sais plus']], 'unknown');
      const ended = dateChoice(detail, 'Dernier tome fini', [['month', 'Ce mois-ci'], ['date', 'Choisir une date'], ['unknown', 'Je ne sais plus']], 'month');
      const save = saveZone(detail, 'Ajouter à mes livres lus', report => saveSeriesTomes(report));
      save.note.parentElement.classList.add('sf-recap');

      // Le résumé officiel d'un tome : l'éditeur français d'abord, sinon la description d'Apple Books.
      const texts = new Map();
      function tomeText(n) {
        if (!texts.has(n)) {
          texts.set(n, invoke('tome', {title: name, volume: String(n), publisher: info.publisher}, AbortSignal.any([signal, AbortSignal.timeout(12000)]))
            .then(data => data?.summary ? {text: data.summary, from: 'Résumé de l’éditeur' + (data.publisher ? ' · ' + data.publisher : ''), source: data.summarySource || ''} : null)
            .catch(() => null)
            .then(hit => hit || (group.texts.get(n) ? {text: plainText(group.texts.get(n)), from: 'Résumé d’Apple Books', source: ''} : null)));
        }
        return texts.get(n);
      }
      function openTome(n) {
        const sheet = volet();
        if (!sheet) return;
        const mine = ownedBy.get(n);
        sheet.open(body => {
          const head = sheet.el(body, 'div', 'sf-tome-head');
          const art = drawBook({title: `${name} ${n}`, coverData: group.tomes.get(n) || mine?.coverData || ''}, false).querySelector('.ep-cover');
          if (art) head.append(art);
          const words = sheet.el(head, 'div', 'sf-tome-words');
          sheet.title(words, `Tome ${n}`);
          const from = sheet.el(words, 'p', 'sf-tome-from', 'Je cherche le résumé…');
          const text = sheet.el(body, 'p', 'sf-tome-text');
          (mine?.summary ? Promise.resolve({text: mine.summary, from: 'Ton résumé'}) : tomeText(n)).then(hit => {
            if (!text.isConnected) return;
            from.textContent = hit ? hit.from : 'Pas de résumé trouvé pour ce tome.';
            text.textContent = hit?.text || '';
            text.hidden = !hit?.text;
          });
          if (mine) {
            sheet.el(body, 'p', 'et-text sf-tome-owned', 'Déjà dans ta bibliothèque : il ne change pas.');
            return;
          }
          const row = sheet.el(body, 'div', 'sf-tome-statuses');
          row.setAttribute('role', 'group');
          row.setAttribute('aria-label', `Tome ${n}`);
          for (const key of ['lu', 'cours', 'pile', '']) {
            const button = sheet.press(row, 'sf-tome-status', LABEL[key], () => {
              if (key) picked.set(n, key); else picked.delete(n);
              mode = 'pick';
              draw();
              sheet.close();
            });
            button.setAttribute('aria-pressed', String((picked.get(n) || '') === key));
            if ((picked.get(n) || '') === key) button.dataset.etFocus = '';
          }
        });
      }

      function chosen() {
        const total = info.total || upto;
        const lu = [], cours = [], pile = [];
        if (mode === 'all') for (let n = 1; n <= total; n++) lu.push(n);
        if (mode === 'upto') {
          for (let n = 1; n <= upto; n++) lu.push(n);
          const next = current.input.checked && upto < total ? upto + 1 : 0;
          if (next) cours.push(next);
          if (later.input.checked) for (let n = (next || upto) + 1; n <= total; n++) pile.push(n);
        }
        if (mode === 'pick') for (const [n, key] of [...picked].sort((a, b) => a[0] - b[0])) ({lu, cours, pile})[key].push(n);
        const fresh = list => list.filter(n => !ownedNumbers.has(n));
        return {lu: fresh(lu), cours: fresh(cours), pile: fresh(pile)};
      }
      function draw() {
        const total = info.total || 0;
        upto = Math.min(upto, total || upto);
        all.querySelector('em').textContent = total ? `Les ${plural(total, 'tome', 'tomes')}` : 'Tous les tomes parus';
        for (const row of [all, until, choose]) row.setAttribute('aria-checked', String(row.dataset.mode === mode));
        value.textContent = String(upto);
        minus.disabled = upto <= 1;
        plus.disabled = Boolean(total) && upto >= total;
        const next = current.input.checked && upto < total ? upto + 2 : upto + 1;
        current.line.hidden = mode !== 'upto' || !total || upto >= total;
        current.text.textContent = `Je lis le tome ${upto + 1} en ce moment`;
        later.line.hidden = mode !== 'upto' || !total || next > total;
        later.text.textContent = next === total ? `Mettre le tome ${total} dans ma pile` : `Mettre les tomes ${next} à ${total} dans ma pile`;
        grid.hidden = mode !== 'pick';
        if (!grid.hidden && grid.childElementCount !== total) {
          grid.replaceChildren(...Array.from({length: total}, (_, i) => {
            const n = i + 1;
            const tome = make('button', 'sf-tome cursor-interaction');
            tome.type = 'button';
            tome.dataset.tome = String(n);
            const art = drawBook({title: `${name} ${n}`, coverData: group.tomes.get(n) || ownedBy.get(n)?.coverData || ''}, false).querySelector('.ep-cover');
            if (art) tome.append(art);
            tome.append(make('span', 'sf-badge'), make('span', 'sf-tome-number', `T. ${n}`));
            return tome;
          }));
        }
        for (const tome of grid.children) {
          const n = Number(tome.dataset.tome);
          const mine = ownedBy.get(n);
          const state = mine ? (mine.status === 'Terminé' ? 'lu' : mine.status === 'En cours' ? 'cours' : 'pile') : picked.get(n) || '';
          tome.dataset.state = state;
          tome.toggleAttribute('data-owned', Boolean(mine));
          tome.querySelector('.sf-badge').innerHTML = BADGE[state] || '';
          tome.setAttribute('aria-label', `Tome ${n}, ${mine ? 'déjà dans ta bibliothèque' : LABEL[state].toLowerCase()}`);
        }
        const {lu, cours, pile} = chosen();
        const parts = [lu.length ? plural(lu.length, 'tome lu', 'tomes lus') : '',
          cours.length === 1 ? `tome ${cours[0]} en cours` : cours.length ? `${cours.length} en cours` : '',
          pile.length ? `${pile.length} dans ta pile` : ''].filter(Boolean);
        const counted = new Set([...ownedNumbers, ...lu, ...cours, ...pile].filter(n => !total || n <= total));
        const readCount = owned.filter(book => book.status === 'Terminé').length + lu.length;
        // Carte récap (revue du 19 déc.) : ce qui sera ajouté, ligne par ligne, avec les icônes des tomes.
        if (parts.length) {
          const row = (icon, text) => {
            const line = make('span', 'sf-recap-line');
            line.innerHTML = BADGE[icon];
            line.append(text);
            return line;
          };
          const nums = list => rangeText(list).replace(/^Tomes? /, '');
          const lines = [make('span', 'sf-recap-title', 'Ce qui sera ajouté')];
          if (lu.length) lines.push(row('lu', lu.length === 1 ? `Le tome ${lu[0]} lu` : `${lu.length} tomes lus (${nums(lu)})`));
          if (cours.length) lines.push(row('cours', cours.length === 1 ? `Le tome ${cours[0]} en cours` : `${cours.length} tomes en cours (${nums(cours)})`));
          if (pile.length) lines.push(row('pile', pile.length === 1 ? `Le tome ${pile[0]} dans ta pile` : `${pile.length} tomes dans ta pile (${nums(pile)})`));
          if (total && counted.size < total) lines.push(make('span', 'sf-recap-more', `La série montrera «\u00a0${readCount}\u00a0/\u00a0${total}\u00a0lus\u00a0»`));
          save.note.replaceChildren(...lines);
        } else {
          save.note.textContent = mode === 'pick' ? 'Touche une couverture pour dire où tu en es.' : 'Ces tomes sont déjà dans ta bibliothèque.';
        }
        save.button.disabled = !lu.length && !cours.length && !pile.length;
        // Bouton A : « Ajouter à mes livres lus », et la pile quand il y en a une.
        save.button.textContent = pile.length && (lu.length || cours.length) ? 'Ajouter à ma bibliothèque'
          : pile.length ? 'Ajouter à ma pile' : lu.length ? 'Ajouter à mes livres lus' : 'Ajouter à mes lectures en cours';
      }
      draw();
      columns(detail);

      async function saveSeriesTomes(report) {
        const {lu, cours, pile} = chosen();
        if (!lu.length && !cours.length && !pile.length) return false;
        const start = started.parts();
        const end = ended.parts();
        const first = lu[0];
        const last = lu.at(-1);
        report('Je prépare les tomes…');
        // Les résumés déjà trouvés (tomes touchés) partent avec leur tome.
        const known = new Map();
        for (const n of [...lu, ...cours, ...pile]) {
          if (!texts.has(n)) continue;
          const hit = await texts.get(n);
          if (hit?.source) known.set(n, hit);
        }
        const make1 = (n, key) => {
          const status = STATUS[key];
          const hit = known.get(n);
          const data = {
            title: name, author: info.author || '', series: name, volume: String(n), format: 'Papier',
            genres: ['Manga'], subgenres: info.seal ? [info.seal] : [], tropes: [], summary: hit?.text || '',
            ...(hit ? {summarySource: hit.source} : {}),
            coverData: group.tomes.get(n) || undefined,
            ...(info.publisher ? {publisher: info.publisher} : {}),
            ...(info.total ? {seriesTotal: info.total} : {}),
          };
          const one = {statusChosen: true, status};
          if (status === 'Terminé') {
            if (n === first && start) one.readingStart = start;
            if (n === last && end) one.readingEnd = end;
            else data.finishDateUnknown = true;
          } else if (status === 'En cours') {
            data.lastReadingAt = Date.now();
            if (!lu.length && start) one.readingStart = start;
          }
          return {data, reading: one, folderId: folderId()};
        };
        const entries = [...lu.map(n => make1(n, 'lu')), ...cours.map(n => make1(n, 'cours')), ...pile.map(n => make1(n, 'pile'))];
        // La série : seulement ce qui manquait encore (rien de ce que la lectrice a déjà écrit n'est remplacé).
        const module = globalThis.ElpMangaSerie || await import('./manga-serie.js?v=voix-2');
        const old = module.seriesData?.(name) || {};
        const patch = {};
        if (info.total && !(Number(old.tomes) >= info.total)) patch.tomes = info.total;
        if (info.seal && !old.seal) patch.seal = info.seal;
        if (info.author && !old.author) patch.author = info.author;
        if (info.publisher && !old.publisher) patch.publisher = info.publisher;
        if (info.summary && !old.summary) { patch.summary = info.summary; patch.summarySource = info.summarySource; }
        if (start && lu.length && !old.startedAt) patch.startedAt = start;
        const everything = info.total && new Set([...ownedNumbers, ...lu]).size >= info.total && !cours.length;
        if (everything && end) patch.finishedAt = end;
        report('Enregistrement de la série…');
        module.saveSeries(name, patch);
        return saveTomes(entries, isCurrent, (sent, total) => {
          if (isCurrent()) report(sent < total ? `Enregistrement des tomes · ${sent + 1} / ${total}` : 'Enregistrement de la série…');
        });
      }
    }

    // ---------- Webtoon : une fiche comptée en chapitres ----------
    const webtoonBlock = make('section', 'sf-block sf-webtoon');
    webtoonBlock.setAttribute('aria-label', 'Ajouter un webtoon sans fichier');
    paper.append(webtoonBlock);
    const webtoonInput = searchField(webtoonBlock, 'Titre du webtoon', text => findWebtoons(text));
    const webtoonMessage = make('p', 'ep-message sf-message');
    webtoonMessage.setAttribute('role', 'status');
    const webtoonResults = make('ul', 'ep-results sf-results');
    webtoonResults.setAttribute('aria-label', 'Webtoons trouvés');
    webtoonResults.hidden = true;
    const webtoonDetail = make('div', 'sf-detail');
    webtoonDetail.hidden = true;
    webtoonBlock.append(webtoonMessage, webtoonResults, webtoonDetail);
    let webtoonRequest = null;

    async function findWebtoons(text) {
      webtoonRequest?.abort();
      if (!webtoonDetail.hidden) closeDetail(webtoonBlock);
      webtoonResults.replaceChildren();
      webtoonResults.hidden = true;
      webtoonMessage.textContent = '';
      if (text.length < 2) return;
      const request = new AbortController();
      webtoonRequest = request;
      webtoonMessage.textContent = 'Je cherche le webtoon…';
      let rows;
      try {
        const data = await invoke('webtoons', {q: text}, AbortSignal.any([request.signal, signal, AbortSignal.timeout(15000)]));
        if (data.failed) throw new Error('MangaUpdates');
        rows = data.results || [];
      } catch {
        if (webtoonRequest !== request || signal.aborted) return;
        webtoonMessage.textContent = navigator.onLine ? 'La recherche n’a pas répondu. Réessaie dans un instant.' : 'Pas de connexion : la recherche a besoin d’internet.';
        return;
      }
      if (webtoonRequest !== request) return;
      webtoonMessage.textContent = rows.length ? '' : 'Aucun webtoon trouvé. Essaie son titre en anglais ou en coréen.';
      for (const row of rows) {
        const sub = [row.type === 'OEL' ? 'Webtoon' : row.type, row.year, row.chapters ? plural(row.chapters, 'chapitre', 'chapitres') : ''].filter(Boolean).join(' · ');
        resultRow(webtoonResults, {title: row.title, cover: row.image, sub, tag: 'Webtoon', tagKind: 'webtoon', label: [row.title, sub].filter(Boolean).join(', ')}, () => openWebtoon(row));
      }
      webtoonResults.hidden = !rows.length;
    }

    async function openWebtoon(row) {
      const detail = showDetail(webtoonBlock);
      pageQuestion.textContent = 'Voici ton webtoon';
      const info = {title: row.title, image: row.image, chapters: Number(row.chapters) || 0, authors: [], completed: false, type: row.type};
      const copy = detailHead(detail, {cover: row.image, title: row.title, lines: [''],
        chip: ['Webtoon', info.chapters ? plural(info.chapters, 'chapitre', 'chapitres') : ''].filter(Boolean).join(' · ')});
      const chip = copy.querySelector('.sf-chip-info');
      const authorLine = copy.querySelector('.sf-sub');
      const twin = library().find(book => norm(book.title) === norm(row.title) && (book.genres || []).some(genre => /webtoon/i.test(genre)));
      if (twin) detail.append(make('p', 'sf-owned', 'Ce webtoon est déjà dans ta bibliothèque.'));
      invoke('webtoon', {id: row.id}, AbortSignal.any([signal, AbortSignal.timeout(14000)])).then(data => {
        if (!detail.isConnected || !data || data.failed) return;
        info.authors = data.authors || [];
        info.chapters = Math.max(info.chapters, Number(data.chapters) || 0);
        info.completed = Boolean(data.completed);
        info.image ||= data.image;
        authorLine.textContent = info.authors.join(' · ');
        chip.textContent = ['Webtoon', info.chapters ? plural(info.chapters, 'chapitre', 'chapitres') : '', info.completed ? 'terminé' : ''].filter(Boolean).join(' · ');
        draw();
      }).catch(() => {});

      detail.append(make('p', 'sf-label', 'Statut'));
      const statuses = make('div', 'sf-statuses');
      let status = 'En cours';
      for (const [key, label] of [['À lire', 'À lire'], ['En cours', 'En cours'], ['Terminé', 'Lu']]) {
        const button = press(statuses, 'sf-status', label, () => { status = key; draw(); });
        button.dataset.status = key;
      }
      detail.append(statuses);
      // W1 : le chapitre où elle en est.
      const where = make('div', 'sf-where');
      where.append(make('p', 'sf-label', 'Où tu en es'));
      const big = make('p', 'sf-big');
      where.append(big);
      const line = make('div', 'sf-slide');
      const less = press(line, 'sf-round', '−', () => { range.value = String(Math.max(1, Number(range.value) - 1)); draw(); });
      less.setAttribute('aria-label', 'Un chapitre de moins');
      const range = make('input', 'sf-range');
      Object.assign(range, {type: 'range', min: '1', max: String(info.chapters || 300), value: String(Math.min(info.chapters || 300, Math.max(1, Math.round((info.chapters || 2) / 2))))});
      range.setAttribute('aria-label', 'Chapitre où tu en es');
      range.addEventListener('input', draw);
      line.append(range);
      const more = press(line, 'sf-round', '+', () => { range.value = String(Math.min(Number(range.max), Number(range.value) + 1)); draw(); });
      more.setAttribute('aria-label', 'Un chapitre de plus');
      where.append(line);
      const left = make('p', 'sf-summary');
      where.append(left);
      detail.append(where);
      const startedAt = dateChoice(detail, 'Commencé quand ?', [['date', 'Choisir une date'], ['unknown', 'Je ne sais plus']], 'unknown');
      const endedAt = dateChoice(detail, 'Fini quand ?', [['month', 'Ce mois-ci'], ['date', 'Choisir une date'], ['unknown', 'Je ne sais plus']], 'month');
      const save = saveZone(detail, 'Ajouter', report => saveWebtoon(report));
      let touched = false;
      range.addEventListener('input', () => { touched = true; }, {once: true});

      function draw() {
        for (const button of statuses.children) button.setAttribute('aria-pressed', String(button.dataset.status === status));
        if (info.chapters && Number(range.max) !== info.chapters) {
          range.max = String(info.chapters);
          if (!touched) range.value = String(Math.max(1, Math.round(info.chapters / 2)));
        }
        const chapter = Number(range.value);
        where.hidden = status !== 'En cours';
        big.textContent = info.chapters ? `Chapitre ${chapter} sur ${info.chapters}` : `Chapitre ${chapter}`;
        left.textContent = info.chapters ? (info.chapters - chapter > 0 ? `Encore ${plural(info.chapters - chapter, 'chapitre', 'chapitres')}` : 'Dernier chapitre paru') : '';
        startedAt.wrap.hidden = status === 'À lire';
        endedAt.wrap.hidden = status !== 'Terminé';
        save.note.textContent = '';
        save.button.disabled = Boolean(twin);
      }
      draw();
      columns(detail);

      async function saveWebtoon(report) {
        if (twin) return false;
        const chapter = Number(range.value);
        const data = {
          // Les auteurs avec des virgules, le dernier après « et » (choix de la lectrice, 19 déc.) : « Redice, singNsong, UMI (II) et Sleepy-C ».
          title: info.title, author: info.authors.length > 1 ? info.authors.slice(0, -1).join(', ') + ' et ' + info.authors.at(-1) : info.authors.join(''),
          series: '', volume: '', format: 'Papier',
          genres: ['Webtoon'], subgenres: info.type === 'Manhua' ? ['Manhua'] : info.type === 'Manhwa' ? ['Manhwa'] : [], tropes: [], summary: '',
          coverData: info.image || undefined,
          ...(info.chapters ? {chapters: info.chapters} : {}),
          ...(info.completed ? {completed: true} : {}),
          ...(row.id ? {mangaupdates: {id: row.id}} : {}),
        };
        const one = {statusChosen: true, status};
        const start = startedAt.parts();
        const end = endedAt.parts();
        if (status === 'En cours') {
          one.readingPosition = {unit: 'chapter', value: chapter};
          if (info.chapters) data.progress = Math.round(100 * chapter / info.chapters);
          data.lastReadingAt = Date.now();
          if (start) one.readingStart = start;
        }
        if (status === 'Terminé') {
          if (start) one.readingStart = start;
          if (end) one.readingEnd = end;
          else data.finishDateUnknown = true;
          data.progress = 100;
        }
        report('Enregistrement du webtoon…');
        return saveTomes([{data, reading: one, folderId: folderId()}], isCurrent);
      }
    }

    // Changer de Roman | Manga | Webtoon revient aux résultats de ce mode.
    stage.addEventListener('elp-kind', () => {
      sync();
      if (tab === 'none') activeSearch()?.focus({preventScroll: true});
    }, {signal});
    sync();
    return {tab: () => tab, setTab};
  }

  globalThis.ElpSansFichier = {mount, tomeOf, rangeText};
})();
