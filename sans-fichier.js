// « Ajouter un livre » sans fichier (choix d'Elisa, 18 décembre, doc projet claude/ajouter-lecture-sans-fichier.md) :
// onglets « Avec un fichier » / « Sans fichier » sous l'interrupteur Roman | Manga | Webtoon.
// Roman : la recherche papier qui existait déjà (titre, auteur ou ISBN). Manga : une série cherchée dans Apple Books,
// puis « Toute la série », « Jusqu'au tome… » (et le tome suivant en cours) ou « Choisir les tomes » ; seuls les tomes
// lus sont ajoutés, la série garde son nombre de tomes (« 12 / 31 lus »). Webtoon : cherché sur MangaUpdates, une seule
// fiche comptée en chapitres. Le fichier pourra être relié plus tard (bouton « Ajouter le fichier » de la fiche).
(() => {
  const SEARCH = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 4.5 4.5"/></svg>';
  const BACK = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m14.5 6-6 6 6 6"/></svg>';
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

  // Séries de mangas dans Apple Books (la boutique française) : un résultat par série, avec ses tomes et leurs couvertures.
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
      const group = groups.get(id) || {key: id, name: part.series, author: '', tomes: new Map(), manga: false};
      group.manga ||= /mang|bd|comic|bande/i.test(genres);
      if (!group.author && row.artistName) group.author = String(row.artistName).trim();
      if (!group.tomes.has(part.number) && row.artworkUrl100) group.tomes.set(part.number, artwork(row.artworkUrl100));
      else if (!group.tomes.has(part.number)) group.tomes.set(part.number, '');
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
    function sync() {
      const now = step();
      box.hidden = !(now === 'paper' || (now === 'digital' && !fileChoice.hidden));
      withFile.setAttribute('aria-pressed', String(tab === 'file'));
      noFile.setAttribute('aria-pressed', String(tab === 'none'));
      paper.dataset.sfKind = kind();
      mangaBlock.hidden = kind() !== 'manga';
      webtoonBlock.hidden = kind() !== 'webtoon';
      stage.toggleAttribute('data-sans-fichier', now === 'paper');
    }
    const watch = new MutationObserver(sync);
    watch.observe(stage, {attributes: true, attributeFilter: ['data-step', 'data-kind']});
    watch.observe(fileChoice, {attributes: true, attributeFilter: ['hidden']});
    signal.addEventListener('abort', () => watch.disconnect(), {once: true});

    // Le titre de la recherche papier est remplacé par les onglets.
    const paperTitle = paper.querySelector(':scope > h3');
    if (paperTitle) paperTitle.hidden = true;

    const library = () => libraryBooks?.() || [];
    const isCurrent = () => !signal.aborted;

    // Champ de recherche commun aux deux blocs.
    function searchField(block, placeholder, onSearch) {
      const form = make('form', 'sf-search-form');
      form.setAttribute('role', 'search');
      const label = make('label', 'ep-search-field sf-search');
      label.insertAdjacentHTML('afterbegin', SEARCH);
      const input = make('input', 'ep-search-input');
      Object.assign(input, {type: 'search', maxLength: 120, placeholder, enterKeyHint: 'search', autocomplete: 'off'});
      input.setAttribute('aria-label', placeholder);
      label.append(input);
      form.append(label);
      block.append(form);
      let timer = 0;
      input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => onSearch(input.value.trim()), 420); });
      form.addEventListener('submit', event => { event.preventDefault(); clearTimeout(timer); onSearch(input.value.trim()); input.blur(); });
      signal.addEventListener('abort', () => clearTimeout(timer), {once: true});
      return input;
    }
    const activeSearch = () => kind() === 'manga' ? mangaInput : kind() === 'webtoon' ? webtoonInput : paper.querySelector('.ep-search-input');

    // Petites dates : « Ce mois-ci », « Choisir une date » (calendrier de l'appareil) ou « Je ne sais plus ».
    function dateChoice(parent, title, choices, initial) {
      const wrap = make('div', 'sf-date');
      wrap.append(make('p', 'sf-label', title));
      const row = make('div', 'sf-chips');
      wrap.append(row);
      const input = make('input', 'sf-date-input');
      input.type = 'date';
      input.max = new Date().toISOString().slice(0, 10);
      input.hidden = true;
      input.setAttribute('aria-label', title);
      wrap.append(input);
      let value = initial;
      const buttons = choices.map(([key, label]) => {
        const button = press(row, 'sf-chip', label, () => { value = key; draw(); if (key === 'date') { input.hidden = false; input.focus(); input.showPicker?.(); } });
        button.dataset.choice = key;
        return button;
      });
      function draw() {
        for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.choice === value));
        input.hidden = value !== 'date';
      }
      draw();
      parent.append(wrap);
      return {
        // {year, month, day} comme les dates de lecture de l'app, ou null.
        parts() {
          const now = new Date();
          if (value === 'month') return {year: now.getFullYear(), month: now.getMonth() + 1};
          if (value === 'date' && input.value) {
            const [year, month, day] = input.value.split('-').map(Number);
            return {year, month, day};
          }
          return null;
        },
        wrap,
      };
    }

    // ---------- Manga : une série ----------
    const mangaBlock = make('section', 'sf-block sf-manga');
    mangaBlock.setAttribute('aria-label', 'Ajouter une série de manga sans fichier');
    paper.append(mangaBlock);
    const mangaInput = searchField(mangaBlock, 'Titre de la série ou autrice, auteur', text => findSeries(text));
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
      closeDetail(mangaBlock);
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
        const owned = library().filter(book => norm(seriesOf(book)) === group.key).length;
        const item = make('li');
        const button = press(item, 'ep-result sf-result', '', () => openSeries(group));
        const card = drawBook({title: group.name, author: group.author, coverData: group.tomes.get(first) || ''}, false);
        button.append(card);
        const line = make('span', 'sf-result-line', [plural(group.max, 'tome', 'tomes'), owned ? `déjà ${owned} chez toi` : ''].filter(Boolean).join(' · '));
        (button.querySelector('.ep-book-copy') || button).append(line);
        button.setAttribute('aria-label', [group.name, group.author, plural(group.max, 'tome', 'tomes'), owned ? `déjà ${owned} dans ta bibliothèque` : ''].filter(Boolean).join(', '));
        mangaResults.append(item);
      }
      mangaResults.hidden = !found.length;
    }

    function closeDetail(block) {
      const detail = block.querySelector('.sf-detail');
      detail.hidden = true;
      detail.replaceChildren();
      block.querySelector('.sf-results').hidden = !block.querySelector('.sf-results').children.length;
      block.querySelector('.sf-search-form').hidden = false;
      pageQuestion.textContent = manga.question();
    }
    function detailHead(detail, block, {cover, title, lines, chip}) {
      const back = press(detail, 'sf-back', '', () => { closeDetail(block); block.querySelector('.ep-search-input').focus({preventScroll: true}); });
      back.insertAdjacentHTML('afterbegin', BACK);
      back.append(make('span', '', 'Autres résultats'));
      const head = make('div', 'sf-head');
      const art = drawBook({title, coverData: cover || ''}, false).querySelector('.ep-cover');
      if (art) head.append(art);
      const copy = make('div', 'sf-head-copy');
      copy.append(make('h3', 'sf-name', title));
      // Une ligne par entrée, même vide : elle se remplit quand la fiche de la série arrive.
      for (const line of lines) copy.append(make('p', 'sf-sub', line || ''));
      if (chip) copy.append(make('span', 'sf-chip-info', chip));
      head.append(copy);
      detail.append(head);
      return copy;
    }
    function showDetail(block) {
      const detail = block.querySelector('.sf-detail');
      block.querySelector('.sf-results').hidden = true;
      block.querySelector('.sf-search-form').hidden = true;
      block.querySelector('.sf-message').textContent = '';
      detail.hidden = false;
      detail.replaceChildren();
      window.scrollTo({top: 0, behavior: 'instant'});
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

    async function openSeries(group) {
      const detail = showDetail(mangaBlock);
      pageQuestion.textContent = 'Voici ta série';
      const owned = library().filter(book => norm(seriesOf(book)) === group.key);
      const ownedNumbers = new Set(owned.map(volumeOf).filter(n => n > 0));
      const name = owned.map(seriesOf).find(Boolean) || group.name;
      const first = Math.min(...group.tomes.keys());
      const info = {name, author: group.author || owned.find(book => book.author)?.author || '', publisher: owned.find(book => book.publisher)?.publisher || '',
        total: Math.max(group.max, ...owned.map(book => Number(book.seriesTotal) || 0), ...ownedNumbers), seal: '', summary: '', summarySource: null};
      const copy = detailHead(detail, mangaBlock, {cover: group.tomes.get(first), title: name,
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
        const line = [info.author, info.publisher].filter(Boolean).join(' · ');
        authorLine.textContent = line;
        draw();
      }).catch(() => {});

      // Ce que tu as lu : trois choix (S3).
      detail.append(make('p', 'sf-label', 'Ce que tu as lu'));
      let mode = 'upto';
      let upto = Math.min(Math.max(1, ...ownedNumbers), info.total || 1);
      const picked = new Set();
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
      // E1 : le tome suivant, en cours.
      const currentLine = make('label', 'sf-check');
      const currentBox = make('input');
      currentBox.type = 'checkbox';
      const currentText = make('span');
      currentLine.append(currentBox, currentText);
      currentBox.addEventListener('change', draw);
      detail.append(currentLine);
      const choose = option('pick', 'Choisir les tomes', 'Un par un');
      const grid = make('div', 'sf-grid');
      grid.setAttribute('aria-label', 'Tomes lus');
      grid.addEventListener('click', event => {
        const chip = event.target.closest('[data-tome]');
        if (!chip || chip.disabled) return;
        const n = Number(chip.dataset.tome);
        picked.has(n) ? picked.delete(n) : picked.add(n);
        draw();
      });
      detail.append(grid);
      // D2 : début de la série et fin du dernier tome lu.
      const started = dateChoice(detail, 'Série commencée', [['date', 'Choisir une date'], ['unknown', 'Je ne sais plus']], 'unknown');
      const ended = dateChoice(detail, 'Dernier tome lu, fini quand ?', [['month', 'Ce mois-ci'], ['date', 'Choisir une date'], ['unknown', 'Je ne sais plus']], 'month');
      const save = saveZone(detail, 'Ajouter à mes livres lus', report => saveSeriesTomes(report));

      function chosen() {
        const total = info.total || upto;
        const numbers = mode === 'all' ? Array.from({length: total}, (_, i) => i + 1)
          : mode === 'upto' ? Array.from({length: upto}, (_, i) => i + 1) : [...picked].sort((a, b) => a - b);
        const reading = mode === 'upto' && currentBox.checked && upto < total ? upto + 1 : 0;
        return {read: numbers.filter(n => !ownedNumbers.has(n)), reading: ownedNumbers.has(reading) ? 0 : reading, numbers};
      }
      function draw() {
        const total = info.total || 0;
        upto = Math.min(upto, total || upto);
        all.querySelector('em').textContent = total ? `Les ${plural(total, 'tome', 'tomes')}` : 'Tous les tomes parus';
        for (const row of [all, until, choose]) row.setAttribute('aria-checked', String(row.dataset.mode === mode));
        value.textContent = String(upto);
        minus.disabled = upto <= 1;
        plus.disabled = Boolean(total) && upto >= total;
        currentLine.hidden = mode !== 'upto' || !total || upto >= total;
        currentText.textContent = `Je lis le tome ${upto + 1} en ce moment`;
        grid.hidden = mode !== 'pick';
        if (!grid.hidden && grid.childElementCount !== total) {
          grid.replaceChildren(...Array.from({length: total}, (_, i) => {
            const chip = make('button', 'sf-tome cursor-interaction', String(i + 1));
            chip.type = 'button';
            chip.dataset.tome = String(i + 1);
            return chip;
          }));
        }
        for (const chip of grid.children) {
          const n = Number(chip.dataset.tome);
          chip.disabled = ownedNumbers.has(n);
          chip.classList.toggle('is-owned', ownedNumbers.has(n));
          chip.setAttribute('aria-pressed', String(picked.has(n)));
          chip.setAttribute('aria-label', `Tome ${n}${ownedNumbers.has(n) ? ', déjà dans ta bibliothèque' : ''}`);
        }
        const {read, reading} = chosen();
        const parts = [read.length ? plural(read.length, 'tome lu', 'tomes lus') : '', reading ? `tome ${reading} en cours` : ''].filter(Boolean);
        const counted = new Set([...ownedNumbers, ...read].filter(n => !total || n <= total));
        save.note.textContent = parts.length
          ? parts.join(' · ') + (total && counted.size < total ? ` · la série montrera «\u00a0${library().filter(book => norm(seriesOf(book)) === group.key && book.status === 'Terminé').length + read.length}\u00a0/\u00a0${total}\u00a0lus\u00a0»` : '')
          : mode === 'pick' ? 'Touche les tomes que tu as lus.' : 'Ces tomes sont déjà dans ta bibliothèque.';
        save.button.disabled = !read.length && !reading;
        save.button.textContent = read.length ? 'Ajouter à mes livres lus' : 'Ajouter à mes lectures en cours';
      }
      draw();

      async function saveSeriesTomes(report) {
        const {read, reading} = chosen();
        if (!read.length && !reading) return false;
        const start = started.parts();
        const end = ended.parts();
        const first = read[0];
        const last = read.at(-1);
        const make1 = (n, status) => {
          const data = {
            title: name, author: info.author || '', series: name, volume: String(n), format: 'Papier',
            genres: ['Manga'], subgenres: info.seal ? [info.seal] : [], tropes: [], summary: '',
            coverData: group.tomes.get(n) || undefined,
            ...(info.publisher ? {publisher: info.publisher} : {}),
            ...(info.total ? {seriesTotal: info.total} : {}),
          };
          const one = {statusChosen: true, status};
          if (status === 'Terminé') {
            if (n === first && start) one.readingStart = start;
            if (n === last && end) one.readingEnd = end;
            else data.finishDateUnknown = true;
          } else {
            data.lastReadingAt = Date.now();
            if (!read.length && start) one.readingStart = start;
          }
          return {data, reading: one, folderId: folderId()};
        };
        const entries = [...read.map(n => make1(n, 'Terminé')), ...(reading ? [make1(reading, 'En cours')] : [])];
        // La série : seulement ce qui manquait encore (rien de ce qu'Elisa a déjà écrit n'est remplacé).
        const module = globalThis.ElpMangaSerie || await import('./manga-serie.js?v=sans-fichier-1');
        const old = module.seriesData?.(name) || {};
        const patch = {};
        if (info.total && !(Number(old.tomes) >= info.total)) patch.tomes = info.total;
        if (info.seal && !old.seal) patch.seal = info.seal;
        if (info.author && !old.author) patch.author = info.author;
        if (info.publisher && !old.publisher) patch.publisher = info.publisher;
        if (info.summary && !old.summary) { patch.summary = info.summary; patch.summarySource = info.summarySource; }
        if (start && !old.startedAt) patch.startedAt = start;
        const everything = info.total && new Set([...ownedNumbers, ...read]).size >= info.total && !reading;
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
      closeDetail(webtoonBlock);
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
        const item = make('li');
        const button = press(item, 'ep-result sf-result', '', () => openWebtoon(row));
        button.append(drawBook({title: row.title, coverData: row.image || ''}, false));
        const line = [row.type === 'Manhua' ? 'Manhua' : row.type === 'OEL' ? 'Webtoon' : row.type, row.year, row.chapters ? plural(row.chapters, 'chapitre', 'chapitres') : ''].filter(Boolean).join(' · ');
        (button.querySelector('.ep-book-copy') || button).append(make('span', 'sf-result-line', line));
        button.setAttribute('aria-label', [row.title, line].filter(Boolean).join(', '));
        webtoonResults.append(item);
      }
      webtoonResults.hidden = !rows.length;
    }

    async function openWebtoon(row) {
      const detail = showDetail(webtoonBlock);
      pageQuestion.textContent = 'Voici ton webtoon';
      const info = {title: row.title, image: row.image, chapters: Number(row.chapters) || 0, authors: [], completed: false, type: row.type};
      const copy = detailHead(detail, webtoonBlock, {cover: row.image, title: row.title, lines: [''],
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
        if (authorLine) authorLine.textContent = info.authors.join(' · ');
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
        save.button.textContent = status === 'Terminé' ? 'Ajouter à mes livres lus' : status === 'En cours' ? 'Ajouter à mes lectures en cours' : 'Ajouter à ma PAL';
        save.button.disabled = Boolean(twin);
      }
      draw();

      async function saveWebtoon(report) {
        if (twin) return false;
        const chapter = Number(range.value);
        const data = {
          title: info.title, author: info.authors.join(' et '), series: '', volume: '', format: 'Papier',
          genres: ['Webtoon'], subgenres: info.type === 'Manhua' ? ['Manhua'] : info.type === 'Manhwa' ? ['Manhwa'] : [], tropes: [], summary: '',
          coverData: info.image || undefined,
          ...(info.chapters ? {chapters: info.chapters} : {}),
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
