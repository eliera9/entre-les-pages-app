/* Reading balances use the library's stored completion dates and history. */
function mountReadingBalances(host, {books, goal, saveGoal, onBook, onSaga, saveSagaFinished, sagaInfo, onViewChange, state = {}, cover, discoveries = () => [], succes = () => null, now = new Date(),
  kind = () => 'romans', setKind = null, isManga = () => false, mangaGoal = () => 0, saveMangaGoal = null}) {
  // Les livres écoutés : leurs heures, et le petit casque sur leur couverture (choix de la lectrice, 1er janvier 2027). Voir ecoutes.js.
  const audio = globalThis.ElpEcoutes || null;
  // La lecture d'une ligne : celle de la fiche, ou une d'avant (records, voir entries).
  const readingOf = (book, records) => records.includes(-1) ? book : audio.readings({...book, readingHistory: [book.readingHistory?.[records[0]]]})[1] || book;
  const heard = (book, records) => Boolean(audio?.listened(readingOf(book, records)));
  const CASQUE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/></svg>';
  const goalValue = () => Number(typeof goal === 'function' ? goal() : goal);
  let editingGoal = false;
  const monthNames = Array.from({length: 12}, (_, i) =>
    new Intl.DateTimeFormat('fr', {month: 'long'}).format(new Date(2020, i, 1)));
  const formatDate = new Intl.DateTimeFormat('fr', {day: 'numeric', month: 'short'});
  const yearNow = now.getFullYear();
  let year = state.year ?? yearNow, month = state.month ?? now.getMonth(), view = state.view ?? 'year',
    selectedGenre = state.selectedGenre ?? null, genreField = state.genreField ?? 'genres', genreShown = state.genreShown ?? 5;
  const remember = () => Object.assign(state, {year, month, view, selectedGenre, genreField, genreShown});
  const shortMonths = ['janv','févr','mars','avr','mai','juin','juil','août','sept','oct','nov','déc'];
  // Onglets Mois / Année au même format que ceux de Ma bibliothèque, sur toute la largeur.
  const tabsBar = document.createElement('nav');
  tabsBar.className = 'library-scope-tabs rb-scope-tabs';
  tabsBar.setAttribute('aria-label', 'Période du bilan');
  // Romans | Mangas : le même interrupteur que Ma bibliothèque, sous les onglets (validé avec la lectrice le 16 décembre).
  const kindBar = document.createElement('div');
  kindBar.className = 'library-kind rb-kind';
  kindBar.setAttribute('role', 'group');
  kindBar.setAttribute('aria-label', 'Romans ou mangas');
  const container = document.createElement('section');
  container.className = 'reading-balances';
  host.append(tabsBar, kindBar, container);
  function node(parent, tag, className = '', value = '') {
    const child = document.createElement(tag);
    child.className = className;
    child.textContent = value;
    parent.append(child);
    return child;
  }
  function button(parent, caption, takeAction, className = '') {
    const control = node(parent, 'button', className, caption);
    control.type = 'button';
    control.addEventListener('click', takeAction);
    return control;
  }
  // Une date peut être complète (jour), partielle (mois seul) ou réduite à l'année.
  function date(parts, fallback) {
    const year = +parts?.year, month = +parts?.month, day = +parts?.day;
    if (year && month >= 1 && month <= 12) {
      if (day) {
        const value = new Date(year, month - 1, day);
        if (value.getMonth() === month - 1 && value.getDate() === day) return {value, precision: 'day'};
      }
      return {value: new Date(year, month, 0), precision: 'month'};
    }
    const value = fallback ? new Date(Number(fallback)) : null;
    if (value && !Number.isNaN(+value)) return {value, precision: 'day'};
    if (year) return {value: new Date(year, 11, 31), precision: 'year'};
    return null;
  }
  function entries(book) {
    const current = book.status === 'Terminé' ? [book] : [];
    const seen = new Map();
    // records : -1 pour la lecture en cours de la fiche, sinon la place dans readingHistory (pour « Retirer de mes bilans »).
    return [...current, ...(book.readingHistory || [])].flatMap((record, place) => {
      const index = record === book ? -1 : place - current.length;
      // Livre terminé sans aucune date : il compte dans l'année de sa fiche, mais dans aucun mois.
      const undated = record === book && !record.readingEnd?.year && !record.finishedAt;
      // « Date de fin inconnue » : le livre est lu, mais il ne compte dans aucune année (comme l'Accueil et Mon année).
      if (undated && book.finishDateUnknown) return [];
      const end = undated ? (book.updatedAt ? {value: new Date(new Date(Number(book.updatedAt)).getFullYear(), 11, 31), precision: 'year'} : null)
        : date(record.readingEnd, record.finishedAt);
      if (!end) return [];
      // Une même lecture enregistrée deux fois (même fin) ne compte qu'une fois.
      const id = end.precision + ':' + end.value.toDateString();
      if (seen.has(id)) { seen.get(id).records.push(index); return []; }
      const entry = {book, records: [index], end: end.value, precision: end.precision, start: date(record.readingStart)?.value || null,
        startPrecision: date(record.readingStart)?.precision || '', rating: record === book ? book.rating : record.rating,
        favorite: record.coupDeCoeur ?? book.coupDeCoeur};
      seen.set(id, entry);
      return [entry];
    });
  }
  // Chapitres en scan (choix de la lectrice, 20 déc. : 4a) : jamais comptés comme des tomes ; dans Le fil, la ligne de leur série les cite.
  const isChapter = book => Number(book?.scanChapter) > 0;
  const allBooks = books.filter(book => !isChapter(book)).flatMap(entries).sort((a, b) => b.end - a.end);
  const chapterEntries = books.filter(isChapter).flatMap(entries).sort((a, b) => b.end - a.end);
  const inMonth = (entry, m) => entry.precision !== 'year' && entry.end.getMonth() === m;
  // Vue Romans ou vue Mangas : chaque partie de la page ne compte que les livres de la vue choisie.
  const mangaView = () => kind() === 'mangas';
  const mangaBook = book => { try { return Boolean(isManga(book)); } catch { return false; } };
  let all = [], years = [yearNow], pool = [];
  function useKind() {
    const mangas = mangaView();
    pool = books.filter(book => !isChapter(book) && mangaBook(book) === mangas);
    const ids = new Set(pool.map(book => book.id));
    all = allBooks.filter(entry => ids.has(entry.book.id));
    years = [...new Set([yearNow, ...all.map(entry => entry.end.getFullYear())])].sort((a,b) => b-a);
  }
  useKind();
  // L'onglet Mois s'ouvre sur le dernier mois où un livre a été terminé.
  function lastMonth() {
    const dated = all.filter(entry => entry.end.getFullYear() === year && entry.precision !== 'year' && entry.end <= now);
    return dated.length ? dated[0].end.getMonth() : (year === yearNow ? now.getMonth() : 11);
  }
  if (state.month === undefined) month = lastMonth();
  const count = (n, name, plural = name + 's') => `${n} ${n === 1 ? name : plural}`;
  // « livre » pour les romans, « tome » pour les mangas.
  const unit = n => count(n, mangaView() ? 'tome' : 'livre');
  const capital = text => text.charAt(0).toLocaleUpperCase('fr') + text.slice(1);
  const pagesFormat = new Intl.NumberFormat('fr');
  const noteFormat = new Intl.NumberFormat('fr', {maximumFractionDigits: 1});
  // Pages lues (chaque lecture compte) et note moyenne des lectures notées.
  function stats(list) {
    // Un livre écouté compte ses heures, pas ses pages.
    const pagesOf = ({book, records}) => { const n = Number(book.pageCount) > 0 ? Number(book.pageCount) : 0; return audio ? audio.pagesRead(readingOf(book, records), n) : n; };
    const pages = list.reduce((sum, entry) => sum + pagesOf(entry), 0);
    const notes = list.map(entry => Number(String(entry.rating ?? '').replace(',', '.'))).filter(value => value > 0);
    const average = notes.length ? noteFormat.format(Math.round(notes.reduce((a, b) => a + b, 0) / notes.length * 10) / 10) : '';
    return {pages: pages ? pagesFormat.format(pages) : '', average, hearts: uniqueBooks(list.filter(entry => entry.favorite)).length};
  }
  function uniqueBooks(list) {
    return [...new Map(list.map(item => [item.book.id, item.book])).values()];
  }
  function go(next) {
    view = next;
    render();
    window.scrollTo({top: 0, behavior: 'instant'});
    container.querySelector('h2')?.focus({preventScroll: true});
  }
  function covers(parent, list) {
    const rail = node(parent, 'div', 'rb-covers');
    rail.tabIndex = 0;
    rail.setAttribute('aria-label', 'Couvertures des livres');
    for (const book of list) {
      const tile = button(rail, '', () => onBook?.(book), 'rb-cover-button');
      tile.setAttribute('aria-label', book.title);
      tile.append(cover(book));
    }
  }
  // Chapitres en scan lus dans un mois de l'année affichée (vue Mangas seulement).
  const chaptersIn = m => !mangaView() ? [] : chapterEntries.filter(entry => entry.end.getFullYear() === year &&
    (m < 0 ? entry.precision === 'year' : inMonth(entry, m)));
  function chronology(parent, list, headings = true, onlyMonth = null) {
    const scans = m => onlyMonth === null || m === onlyMonth ? chaptersIn(m) : [];
    if (!list.length && !monthNames.some((_, m) => scans(m).length)) node(parent,'p','rb-empty','Aucun livre terminé pour cette période.');
    for (let m=11; m>=-1; m--) {
      const group = m < 0 ? list.filter(entry => entry.precision === 'year') : list.filter(entry => inMonth(entry, m));
      const chapters = scans(m);
      if (!group.length && !chapters.length) continue;
      const section = node(parent,'section','rb-month');
      // Vue Mois : le mois est déjà dans l'onglet et le menu, pas de titre en plus.
      if (headings) {
        const heading = node(section,'header','rb-month-heading');
        node(heading,'h3','',m < 0 ? 'Mois inconnu' : monthNames[m]);
        node(heading,'span','',[group.length ? unit(group.length) : '', chapters.length ? count(chapters.length, 'chapitre') : ''].filter(Boolean).join(' · '));
      }
      const timeline = node(section,'ul','rb-timeline');
      if (mangaView()) { seriesRows(timeline, group, chapters); continue; }
      for (const item of group) {
        const {book,start,end,rating,favorite} = item;
        const li = node(timeline,'li');
        // Toute la ligne ouvre le livre.
        const row = button(li,'',() => onBook?.(book, row),'rb-row');
        row.id = `rb-row-${book.id}-${+end}`;
        // Appui long : « Ouvrir la fiche » ou « Retirer de mes bilans » (choix de la lectrice, 17 déc.).
        Object.assign(row.dataset, {bookId: book.id, records: item.records.join(','), end: String(+end), precision: item.precision});
        const endLabel = item.precision === 'day' ? formatDate.format(end) : item.precision === 'month' ? shortMonths[end.getMonth()] + '.' : '—';
        // Début en petit et pâle au-dessus, fin plus marquée avec le point de la frise.
        const dates = node(row,'span','rb-date');
        if (item.precision === 'day' && item.startPrecision === 'day' && start && +start !== +end) {
          node(dates,'span','rb-date-start',formatDate.format(start));
          dates.setAttribute('aria-label',`du ${formatDate.format(start)} au ${endLabel}`);
        }
        node(dates,'span','rb-date-end',endLabel);
        const coverBox = node(row,'span','rb-cover-button');
        coverBox.append(cover(book));
        if (heard(book, item.records)) {
          coverBox.classList.add('rb-heard');
          const casque = node(coverBox,'span','rb-casque');
          casque.innerHTML = CASQUE;
          casque.setAttribute('role','img');
          casque.setAttribute('aria-label','Livre écouté');
        }
        const meta = node(row,'div','rb-meta');
        node(meta,'strong','',book.title);
        if (book.author) node(meta,'span','',book.author);
        const series = [book.saga,book.volume ? `T. ${String(book.volume).replace('.',',')}` : ''].filter(Boolean).join(' · ');
        if (series) node(meta,'span','rb-series',series);
        const marks = node(row,'div','rb-marks');
        const score = Math.max(0,Math.min(5,Number(String(rating ?? 0).replace(',','.')) || 0));
        const stars = node(marks,'span','rb-stars');
        stars.setAttribute('role','img');
        stars.setAttribute('aria-label',score ? `${score} sur 5` : 'Sans note');
        for (let value=1; value<=5; value++) {
          const star = node(stars,'span','',score >= value ? '★' : '☆');
          if (score > value-1 && score < value) { star.className = 'rb-half-star'; star.textContent = '★'; }
          star.setAttribute('aria-hidden','true');
        }
        // Seuls les coups de cœur portent un cœur.
        if (favorite) {
          const heart = node(marks,'span','rb-heart rb-favorite','♥');
          heart.setAttribute('role','img');
          heart.setAttribute('aria-label','Coup de cœur');
        }
      }
    }
  }
  // Vue Mangas : une ligne par série (validé avec la lectrice le 16 décembre), avec les couvertures des tomes lus empilées,
  // « Tomes 1 à 6 · 6 tomes », le ♥ si un tome est coup de cœur, et la date du dernier tome lu (la première au-dessus).
  // Les neuf sceaux, comme dans manga-serie.js (nom, kanji, à qui la série s'adresse).
  const SEALS = (() => { try { if (Array.isArray(globalThis.ElpMangaSerie?.SEALS)) return globalThis.ElpMangaSerie.SEALS; } catch {} return [
    ['Kodomo', '子供', 'pour les enfants'], ['Shōnen', '少年', 'pour les garçons ados'], ['Shōjo', '少女', 'pour les filles ados'],
    ['Seinen', '青年', 'pour les jeunes hommes adultes'], ['Josei', '女性', 'pour les femmes adultes'], ['Yuri', '百合', 'l’amour entre filles'],
    ['Boys’ Love', 'BL', 'l’amour entre garçons'], ['Manhwa', '만화', 'la BD coréenne, souvent en webtoon'], ['Manhua', '漫画', 'la BD chinoise']]; })();
  const sealNorm = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const localSeal = value => { const wanted = sealNorm(value); if (!wanted) return null; return SEALS.find(([name]) => sealNorm(name) === wanted) || (wanted === 'bl' || wanted === 'yaoi' ? SEALS[6] : null); };
  const seriesKey = book => String(book.saga || book.series || book.title || '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  function seriesRows(timeline, group, chapters = []) {
    const bySeries = new Map();
    for (const item of group) {
      const key = seriesKey(item.book);
      if (!bySeries.has(key)) bySeries.set(key, []);
      bySeries.get(key).push(item);
    }
    const scansOf = new Map();
    for (const item of chapters) {
      const key = seriesKey(item.book);
      if (!scansOf.has(key)) scansOf.set(key, []);
      scansOf.get(key).push(item);
      // Une série dont seuls des chapitres ont été lus ce mois-là a aussi sa ligne, à la date de son dernier chapitre.
      if (!bySeries.has(key)) bySeries.set(key, []);
    }
    const ordered = [...bySeries.entries()].sort((a, b) => +((b[1][0] || scansOf.get(b[0])[0]).end) - +((a[1][0] || scansOf.get(a[0])[0]).end));
    for (const [seriesId, tomesRead] of ordered) {
      const scans = scansOf.get(seriesId) || [];
      const items = tomesRead.length ? tomesRead : scans;
      const latest = items[0], first = items[items.length - 1];
      const name = latest.book.saga || latest.book.series || latest.book.title;
      const volumes = pool.filter(book => seriesKey(book) === seriesKey(latest.book));
      const entry = (() => { try { return globalThis.ElpMangaSerie?.seriesEntry?.(volumes) || null; } catch { return null; } })();
      const li = node(timeline,'li');
      const row = button(li,'',() => onBook?.(entry || latest.book, row),'rb-row rb-series-row');
      row.id = `rb-row-serie-${seriesKey(latest.book).replace(/ /g,'-')}-${+latest.end}`;
      const label = item => item.precision === 'day' ? formatDate.format(item.end) : item.precision === 'month' ? shortMonths[item.end.getMonth()] + '.' : '—';
      const dates = node(row,'span','rb-date');
      if (items.length > 1 && label(first) !== label(latest)) {
        node(dates,'span','rb-date-start',label(first));
        dates.setAttribute('aria-label',`du ${label(first)} au ${label(latest)}`);
      }
      node(dates,'span','rb-date-end',label(latest));
      const stack = node(row,'span','rb-cover-button rb-series-stack');
      for (const item of items.slice(0, 3).reverse()) stack.append(cover(item.book));
      const meta = node(row,'div','rb-meta');
      node(meta,'strong','',name);
      if (latest.book.author) node(meta,'span','',latest.book.author);
      const shown = n => String(n).replace('.', ',');
      const runOf = (values, one, many) => {
        const numbers = [...new Set(values)].filter(n => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
        const run = numbers.length > 1 && numbers.every((n, i) => !i || n === numbers[i - 1] + 1);
        return !numbers.length ? '' : numbers.length === 1 ? `${one} ${shown(numbers[0])}` : run ? `${many} ${shown(numbers[0])} à ${shown(numbers[numbers.length - 1])}` : `${many} ${numbers.map(shown).join(', ')}`;
      };
      const tomes = runOf(tomesRead.map(item => Number(String(item.book.volume ?? '').replace(',', '.'))), 'Tome', 'Tomes');
      if (tomesRead.length) node(meta,'span','rb-series',[tomes, count(tomesRead.length,'tome')].filter(Boolean).join(' · '));
      const read = runOf(scans.map(item => Number(String(item.book.scanChapter).replace(',', '.'))), 'Chapitre', 'Chapitres');
      if (scans.length) node(meta,'span','rb-series rb-chapters',`✦ ${[read, count(scans.length, 'chapitre en scan', 'chapitres en scan')].filter(Boolean).join(' · ')}`);
      row.setAttribute('aria-label',`${name}, ${[tomesRead.length ? [tomes, count(tomesRead.length,'tome lu','tomes lus')].filter(Boolean).join(', ') : '',
        scans.length ? [read, count(scans.length, 'chapitre en scan lu', 'chapitres en scan lus')].filter(Boolean).join(', ') : ''].filter(Boolean).join(', ')}`);
      const marks = node(row,'div','rb-marks');
      if (items.some(item => item.favorite)) {
        const heart = node(marks,'span','rb-heart rb-favorite','♥');
        heart.setAttribute('role','img');
        heart.setAttribute('aria-label','Coup de cœur');
      }
    }
  }
  const tabIcons = {
    month: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4m6-4v4M8 14h2m3 0h2m-7 3h2"/></svg>',
    year: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 20V10m5 10V6m5 14v-7m5 7V4M3 20h18"/></svg>',
    succes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5Q12.8 11.2 20.5 12Q12.8 12.8 12 20.5Q11.2 12.8 3.5 12Q11.2 11.2 12 3.5Z"/></svg>',
  };
  // Succès : 3e onglet. Sa page « Tout voir » cache les onglets, comme Le fil de mes lectures.
  const inSuccesFamily = () => view === 'succes' && Boolean(state.succesPage?.family);
  // Si le calcul des succès échoue, Bilans reste comme avant (sans l'onglet ni la ligne).
  const succesSummary = side => { try { return succes()?.summary(side || kind()) || null; } catch { return null; } };
  function renderTabs(annual) {
    const hide = view === 'books' || inSuccesFamily();
    tabsBar.hidden = hide;
    renderKind(hide);
    tabsBar.replaceChildren();
    if (hide) return;
    const done = succesSummary();
    tabsBar.classList.toggle('rb-scope-tabs-3', Boolean(done));
    for (const [mode, label, total] of [['month', capital(monthNames[month]), annual.filter(entry => inMonth(entry, month)).length],
      ['year', String(year), uniqueBooks(annual).length], ...(done ? [['succes', 'Succès', `${done.won} sur ${done.total}`]] : [])]) {
      const tab = button(tabsBar, '', () => go(mode));
      tab.setAttribute('aria-pressed', String(view === mode));
      const art = node(tab, 'span');
      art.innerHTML = tabIcons[mode];
      const copy = node(tab, 'span', 'library-tab-copy');
      node(copy, 'span', '', label);
      node(copy, 'span', 'library-tab-total', typeof total === 'string' ? total : total ? unit(total) : mangaView() ? 'aucun tome' : 'aucun livre');
    }
  }
  // Interrupteur Romans | Mangas : le nombre de livres (ou de tomes) terminés dans l'année choisie ;
  // sur Succès, les badges gagnés de chaque côté (défis globaux compris).
  function renderKind(hide) {
    kindBar.replaceChildren();
    kindBar.hidden = hide || !setKind;
    if (kindBar.hidden) return;
    const inYear = allBooks.filter(entry => entry.end.getFullYear() === year);
    const read = mangas => uniqueBooks(inYear.filter(entry => mangaBook(entry.book) === mangas)).length;
    const badges = side => { const done = succesSummary(side); return done ? count(done.won, 'badge') : ''; };
    const totals = view === 'succes' ? [badges('romans'), badges('mangas')] : [count(read(false), 'livre'), count(read(true), 'tome')];
    for (const [value, label, total] of [['romans', 'Romans', totals[0]], ['mangas', 'Mangas', totals[1]]]) {
      const choice = button(kindBar, label + ' ', () => {
        if (kind() === value) return;
        setKind(value);
        selectedGenre = null; genreShown = 5; editingGoal = false;
        render();
        kindBar.querySelector(`[data-library-kind="${value}"]`)?.focus({preventScroll: true});
      });
      choice.dataset.libraryKind = value;
      choice.setAttribute('aria-pressed', String(kind() === value));
      node(choice, 'span', '', total).dataset.libraryKindTotal = '';
    }
  }
  // Menu déroulant aux couleurs de l'app (pas la liste du système) : bouton, liste sous le bouton, choix surligné.
  let closeOpenPicker = null;
  function picker(parent, label, choices, current, choose, dimmed = new Set()) {
    const wrap = node(parent, 'span', 'rb-picker');
    const trigger = button(wrap, choices.find(([value]) => value === current)?.[1] ?? '', () => (list.hidden ? open() : close(true)), 'rb-picker-trigger');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', `${label} : ${trigger.textContent}`);
    trigger.dataset.picker = label;
    const list = node(wrap, 'div', 'rb-picker-list');
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', label);
    list.hidden = true;
    for (const [value, text] of choices) {
      const option = button(list, text, () => {
        close(false);
        if (value === current) { trigger.focus({preventScroll: true}); return; }
        choose(value);
        render();
        container.querySelector(`[data-picker="${label}"]`)?.focus({preventScroll: true});
      }, 'rb-picker-option');
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', String(value === current));
      if (dimmed.has(value)) { option.classList.add('rb-picker-dim'); option.setAttribute('aria-label', `${text}, aucun livre`); }
    }
    const outside = event => { if (!wrap.contains(event.target)) close(false); };
    function open() {
      closeOpenPicker?.();
      list.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      closeOpenPicker = () => close(false);
      document.addEventListener('pointerdown', outside, true);
      const selected = list.querySelector('[aria-selected="true"]');
      if (selected) list.scrollTop = selected.offsetTop - list.clientHeight / 2 + selected.offsetHeight / 2;
      (selected || list.firstElementChild)?.focus({preventScroll: true});
    }
    function close(returnFocus) {
      if (list.hidden) return;
      list.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', outside, true);
      if (closeOpenPicker) closeOpenPicker = null;
      if (returnFocus) trigger.focus({preventScroll: true});
    }
    wrap.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !list.hidden) { event.preventDefault(); close(true); return; }
      if (event.key === 'ArrowDown' && event.target === trigger && list.hidden) { event.preventDefault(); open(); return; }
      const items = [...list.children], index = items.indexOf(event.target);
      if (index < 0) return;
      const next = {ArrowDown: Math.min(index + 1, items.length - 1), ArrowUp: Math.max(0, index - 1), Home: 0, End: items.length - 1}[event.key];
      if (next !== undefined) { event.preventDefault(); items[next].focus(); }
    });
    return wrap;
  }
  // Les chiffres en colonnes, séparés par un trait : [[« 31 h », « d'écoute »], …]. Une étoile à la fin d'un chiffre reste petite.
  function columns(parent, cells, className = '') {
    const box = node(parent, 'dl', `rb-cols ${className}`.trim());
    if (parent.matches('.rb-objective-copy')) parent.classList.add('rb-copy-wide');
    for (const [value, label] of cells) {
      const cell = node(box, 'div');
      node(cell, 'dt', '', label);
      const figure = node(cell, 'dd', '', value.replace(/★$/, ''));
      if (value.endsWith('★')) node(figure, 'span', 'rb-summary-star', '★');
    }
    return box;
  }
  const minutesOf = (y, m = null) => audio && !mangaView() ? audio.minutesIn(pool, y, m) : 0;
  // Carte objectif : cercle complet (partie lue en couleur), objectif de l'année en cours modifiable sur place.
  const svgNS = 'http://www.w3.org/2000/svg';
  function ring(parent, total, target, label) {
    const box = node(parent, 'span', 'rb-ring');
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 36 36');
    svg.setAttribute('aria-hidden', 'true');
    for (const [cls, dash] of [['rb-ring-track', null], ['rb-ring-value', Math.min(100, total / Math.max(1, target) * 100)]]) {
      const circle = document.createElementNS(svgNS, 'circle');
      for (const [k, v] of Object.entries({cx: 18, cy: 18, r: 16, class: cls})) circle.setAttribute(k, v);
      if (dash !== null) {
        circle.setAttribute('pathLength', '100');
        circle.setAttribute('stroke-dasharray', `${dash} 100`);
        circle.setAttribute('transform', 'rotate(-90 18 18)');
        if (dash <= 0) circle.setAttribute('visibility', 'hidden');
      }
      svg.append(circle);
    }
    box.append(svg);
    const value = node(box, 'span', 'rb-ring-value-text');
    node(value, 'strong', '', String(total));
    node(value, 'small', '', label);
    return box;
  }
  // Un objectif pour chacun : les romans en livres, les mangas en tomes (choix de la lectrice le 16 décembre).
  const goalFor = () => mangaView() ? Number(mangaGoal?.() || 0) : goalValue();
  const saveGoalFor = () => mangaView() ? saveMangaGoal : saveGoal;
  function objectiveCard(total) {
    const current = year === yearNow;
    const target = goalFor();
    const withGoal = current && target > 0;
    const mangas = mangaView();
    // Carte « Grand anneau » (validée le 16 décembre) : l'anneau au centre, le texte dessous.
    const objective = node(container, 'section', 'rb-objective rb-objective-ring');
    if (current && editingGoal && saveGoalFor()) return goalEditor(objective, target > 0 ? target : Math.max(10, Math.ceil((total + 1) / 10) * 10));
    ring(objective, total, withGoal ? target : Math.max(1, total), withGoal ? `sur ${target}` : (mangas ? (total === 1 ? 'tome' : 'tomes') : (total === 1 ? 'livre' : 'livres')));
    const summary = node(objective, 'div', 'rb-objective-copy');
    node(summary, 'p', 'rb-kicker', withGoal ? (mangas ? `Objectif mangas ${year}` : `Objectif ${year}`) : (mangas ? `Mangas ${year}` : String(year)));
    const {pages, average} = stats(all.filter(item => item.end.getFullYear() === year));
    if (!withGoal) {
      // Le nombre est déjà dans le cercle : la carte dit les pages et la note.
      // Une année avec des écoutes : deux colonnes, les pages et les heures (choix de la lectrice, 1er janvier 2027).
      const minutes = minutesOf(year);
      if (minutes) columns(summary, [...(pages ? [[pages, 'pages lues']] : []), [audio.label(minutes), 'd’écoute']], 'rb-cols-big');
      else node(summary, 'h3', '', pages ? `${pages} pages lues` : mangas ? count(total, 'tome terminé', 'tomes terminés') : count(total, 'livre terminé', 'livres terminés'));
      if (average) node(summary, 'p', '', `note moyenne ${average} ★`);
      // Pas encore d'objectif pour les mangas : un lien pour le fixer.
      if (current && mangas && saveMangaGoal) {
        const set = button(objective, 'Fixer mon objectif mangas', () => { editingGoal = true; render(); container.querySelector('.rb-goal-input')?.focus(); }, 'rb-goal-first');
        set.setAttribute('aria-label', `Fixer mon objectif mangas ${year}`);
      }
      if (current) succesLine(objective);
      return;
    }
    const remaining = target - total;
    node(summary, 'h3', '', remaining > 0 ? `Encore ${unit(remaining)}` : 'Objectif atteint');
    node(summary, 'p', '', remaining > 0 ? 'pour atteindre ton objectif'
      : remaining < 0 ? `${unit(-remaining)} de plus que prévu` : `${unit(target)} sur ${target}`);
    // Pendant l'année, avec des écoutes : trois colonnes, les pages, les heures et la moyenne (choix de la lectrice, 1er janvier 2027).
    const minutes = minutesOf(year);
    if (minutes) columns(summary, [...(pages ? [[pages, 'pages']] : []), [audio.label(minutes), 'd’écoute'], ...(average ? [[`${average}★`, 'moyenne']] : [])], 'rb-cols-line');
    else if (pages || average) {
      const line = node(summary, 'p', 'rb-stats');
      [pages ? `${pages} pages` : '', average ? `moyenne ${average} ★` : ''].filter(Boolean).forEach((part, i) => {
        if (i) node(line, 'i', '', ' · ');
        line.append(part);
      });
    }
    succesLine(objective);
    if (saveGoalFor()) {
      const edit = button(objective, '', () => { editingGoal = true; render(); container.querySelector('.rb-goal-input')?.focus(); }, 'rb-goal-edit');
      edit.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16v4"/><path d="M13.5 6.5l4 4"/></svg>';
      edit.setAttribute('aria-label', mangas ? `Modifier l'objectif mangas ${year}` : `Modifier l'objectif ${year}`);
    }
  }
  // Bas de la carte Objectif : « ✦ 26 badges sur 41 › », vers l'onglet Succès.
  function succesLine(objective) {
    const done = succesSummary();
    if (!done) return;
    const line = button(objective, '', () => go('succes'), 'sx-goal-line');
    line.innerHTML = `${tabIcons.succes}<span>${done.won} ${done.won > 1 ? 'badges' : 'badge'} sur ${done.total}</span><em aria-hidden="true">›</em>`;
    line.setAttribute('aria-label', `Mes succès : ${done.won} ${done.won > 1 ? 'badges' : 'badge'} sur ${done.total}`);
  }
  function goalEditor(objective, target) {
    objective.classList.add('rb-objective-editing');
    const form = node(objective, 'form', 'rb-goal-form');
    const mangas = mangaView();
    node(form, 'p', 'rb-kicker', mangas ? `Objectif mangas ${year}` : `Objectif ${year}`);
    const row = node(form, 'div', 'rb-goal-stepper');
    const input = document.createElement('input');
    Object.assign(input, {type: 'number', min: '1', step: '1', required: true, value: String(target), className: 'rb-goal-input', inputMode: 'numeric'});
    input.setAttribute('aria-label', `Nombre de ${mangas ? 'tomes' : 'livres'} pour ${year}`);
    const step = delta => { const value = Math.max(1, (Number(input.value) || target) + delta); input.value = String(value); };
    const minus = button(row, '−', () => step(-1), 'rb-goal-step');
    minus.setAttribute('aria-label', mangas ? 'Un tome de moins' : 'Un livre de moins');
    const field = node(row, 'label', 'rb-goal-field');
    field.append(input);
    node(field, 'span', '', mangas ? 'tomes' : 'livres');
    const plus = button(row, '+', () => step(1), 'rb-goal-step');
    plus.setAttribute('aria-label', mangas ? 'Un tome de plus' : 'Un livre de plus');
    const actions = node(form, 'div', 'rb-goal-actions');
    const status = node(form, 'p', 'rb-goal-status');
    status.setAttribute('role', 'status');
    button(actions, 'Annuler', () => { editingGoal = false; render(); container.querySelector('.rb-goal-edit, .rb-goal-first')?.focus({preventScroll: true}); }, 'rb-goal-cancel');
    const submit = button(actions, 'Enregistrer', () => {}, 'rb-goal-save');
    submit.type = 'submit';
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const value = Number(input.value);
      if (!Number.isSafeInteger(value) || value < 1) { status.textContent = mangas ? 'Indique un nombre de tomes.' : 'Indique un nombre de livres.'; input.focus(); return; }
      submit.disabled = true;
      status.textContent = '';
      try {
        await saveGoalFor()(value);
        editingGoal = false;
        render();
        container.querySelector('.rb-goal-edit')?.focus({preventScroll: true});
      } catch {
        submit.disabled = false;
        status.textContent = 'Impossible d’enregistrer l’objectif. Réessaie.';
      }
    });
  }
  // Mois sans livre : une phrase et un lien vers le mois d'avant qui a des livres (sinon le suivant).
  // Bulle « Annuler », comme dans Réglages : une case décochée par erreur se rattrape pendant quelques secondes.
  function offerUndo(text, undo) {
    const bubble = node(container, 'div', 'rg-undo');
    bubble.setAttribute('role', 'status');
    node(bubble, 'span', '', text);
    const timer = setTimeout(() => bubble.remove(), 7000);
    button(bubble, 'Annuler', async () => {
      clearTimeout(timer);
      bubble.remove();
      try { await undo(); render(); } catch {}
    }, 'rg-undo-button cursor-interaction');
  }
  // Un mois avec des écoutes : trois colonnes, puis ses coups de cœur (choix de la lectrice, 1er janvier 2027).
  // Un mois sans écoute garde ses trois chiffres.
  function heardMonth({pages, average, hearts, minutes}) {
    const box = node(container,'div','rb-month-heard');
    columns(box, [...(pages ? [[pages, 'pages']] : []), [audio.label(minutes), 'd’écoute'], ...(average ? [[`${average}★`, 'moyenne']] : [])]);
    if (!hearts) return;
    const line = node(box,'p');
    node(line,'b','','♥').setAttribute('aria-hidden','true');
    line.append(count(hearts,'coup de cœur','coups de cœur'));
  }
  function emptyMonth(monthCounts) {
    const box = node(container,'div','rb-month-empty');
    node(box,'span','rb-month-empty-star','✦').setAttribute('aria-hidden','true');
    node(box,'p','',`${mangaView() ? 'Aucun tome terminé' : 'Aucun livre terminé'} en ${monthNames[month]}`);
    const before = monthCounts.slice(0, month).findLastIndex(n => n > 0);
    const after = monthCounts.findIndex((n, i) => i > month && n > 0);
    // Rien plus tôt dans l'année (en janvier surtout) : le dernier mois lu des années d'avant.
    const earlier = before < 0 && all.find(entry => entry.precision !== 'year' && entry.end.getFullYear() < year);
    if (earlier) {
      const [y, m] = [earlier.end.getFullYear(), earlier.end.getMonth()];
      const books = uniqueBooks(all.filter(entry => entry.end.getFullYear() === y && inMonth(entry, m))).length;
      button(box,`Voir ${monthNames[m]} ${y} · ${unit(books)}`,() => {
        year = y; month = m; selectedGenre = null; render();
        container.querySelector('[data-picker="Mois"]')?.focus({preventScroll: true});
      },'rb-month-empty-link');
      return;
    }
    const target = before >= 0 ? before : after;
    if (target < 0) return;
    button(box,`Voir ${monthNames[target]} · ${unit(monthCounts[target])}`,() => {
      month = target; render();
      container.querySelector('[data-picker="Mois"]')?.focus({preventScroll: true});
    },'rb-month-empty-link');
  }
  function render() {
    remember();
    queueMicrotask(() => onViewChange?.(view));
    closeOpenPicker?.();
    container.replaceChildren();
    useKind();
    const annual = all.filter(item => item.end.getFullYear() === year);
    const total = uniqueBooks(annual).length;
    renderTabs(annual);
    if (view === 'succes') {
      const api = succesSummary() && succes();
      if (api) {
        state.succesPage ||= {};
        try {
          api.renderPage(container, state.succesPage, {onNavigate: () => { renderTabs(annual); onViewChange?.(view); }});
          return;
        } catch { container.replaceChildren(); }
      }
      view = 'year';
      renderTabs(annual);
    }
    const header = node(container,'header',view === 'books' ? 'rb-header' : 'rb-header rb-header-hidden');
    const title = node(header,'h2','',view === 'books' ? 'Le fil de mes lectures' : 'Bilans de lecture');
    title.tabIndex = -1;
    if (view === 'books') {
      // Flèches : année d'avant à gauche, année d'après à droite (seulement les années avec des lectures).
      const yearRow = node(header,'div','rb-year-row');
      const at = years.indexOf(year);
      const arrow = (target, label, path) => {
        const control = button(yearRow,'',() => {
          year = target; selectedGenre = null; month = lastMonth(); render();
          (container.querySelector(`.rb-year-step[data-step="${label}"]:not(:disabled)`) || container.querySelector('.rb-year-step:not(:disabled)'))?.focus({preventScroll: true});
        },'rb-year-step');
        control.dataset.step = label;
        control.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
        if (target === undefined) { control.disabled = true; control.setAttribute('aria-label', label === 'avant' ? 'Pas d’année avant' : 'Pas d’année après'); }
        else control.setAttribute('aria-label', `Année ${target}`);
        return control;
      };
      arrow(years[at + 1], 'avant', 'm15 6-6 6 6 6');
      node(yearRow,'strong','rb-year-display',String(year));
      arrow(at > 0 ? years[at - 1] : undefined, 'apres', 'm9 6 6 6-6 6');
      const rereads = annual.length - total;
      node(header,'p','rb-caption',(mangaView() ? count(total,'tome terminé','tomes terminés') : count(total,'livre terminé','livres terminés')) + (rereads > 0 ? ` · ${count(rereads,'relecture')}` : ''));
      chronology(container,annual);
      return;
    }
    // Période « Flèches » (validée le 16 décembre) : ‹ Décembre 2026 › ou ‹ 2026 ›. Les flèches passent au mois (ou à l'année)
    // d'avant ou d'après, la flèche suivante est pâle quand il n'y a pas de suite ; toucher le mois ouvre la liste.
    const period = node(container,'div','rb-period rb-period-steps');
    const monthCounts = monthNames.map((_, i) => annual.filter(entry => inMonth(entry, i)).length);
    const earliest = years[years.length - 1];
    const step = (label, target, name, path) => {
      const control = button(period, '', () => {
        if (!target) return;
        if (view === 'month') { if (target.year !== year) selectedGenre = null; year = target.year; month = target.month; }
        else { year = target.year; selectedGenre = null; month = lastMonth(); }
        render();
        (container.querySelector(`.rb-step[data-step="${label}"]:not(:disabled)`) || container.querySelector('.rb-period .rb-picker-trigger'))?.focus({preventScroll: true});
      }, 'rb-year-step rb-step');
      control.dataset.step = label;
      control.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
      control.disabled = !target;
      control.setAttribute('aria-label', target ? name : (label === 'avant' ? 'Pas de période avant' : 'Pas de période après'));
      return control;
    };
    if (view === 'month') {
      const before = month > 0 ? {year, month: month - 1} : year > earliest ? {year: year - 1, month: 11} : null;
      const after = year < yearNow && month < 11 ? {year, month: month + 1} : year < yearNow ? {year: year + 1, month: 0}
        : month < now.getMonth() ? {year, month: month + 1} : null;
      step('avant', before, before && `${capital(monthNames[before.month])} ${before.year}`, 'm15 6-6 6 6 6');
      // La liste : tous les mois, du plus récent au plus ancien, les mois sans livre pâlis.
      const choices = [], empty = new Set();
      for (const y of years) for (let m = (y === yearNow ? now.getMonth() : 11); m >= 0; m--) {
        choices.push([y * 12 + m, `${monthNames[m]} ${y}`]);
        if (!all.some(entry => entry.end.getFullYear() === y && inMonth(entry, m))) empty.add(y * 12 + m);
      }
      if (!choices.some(([value]) => value === year * 12 + month)) choices.unshift([year * 12 + month, `${monthNames[month]} ${year}`]);
      picker(period, 'Mois', choices, year * 12 + month, value => { if (Math.floor(value / 12) !== year) selectedGenre = null; year = Math.floor(value / 12); month = value % 12; }, empty);
      step('apres', after, after && `${capital(monthNames[after.month])} ${after.year}`, 'm9 6 6 6-6 6');
    } else {
      const at = years.indexOf(year);
      const before = years[at + 1], after = at > 0 ? years[at - 1] : undefined;
      step('avant', before !== undefined ? {year: before} : null, `Année ${before}`, 'm15 6-6 6 6 6');
      picker(period, 'Année', years.map(value => [value, String(value)]), year, value => {year = value; selectedGenre = null; month = lastMonth();});
      step('apres', after !== undefined ? {year: after} : null, `Année ${after}`, 'm9 6 6 6-6 6');
    }
    if (view === 'month') {
      const inThisMonth = annual.filter(entry => inMonth(entry, month));
      const minutes = minutesOf(year, month);
      if (!inThisMonth.length) {
        // Rien de fini, mais des heures d'écoute : elles se voient quand même.
        if (minutes) columns(node(container,'div','rb-month-heard'), [[audio.label(minutes), 'd’écoute']], 'rb-cols-big');
        emptyMonth(monthCounts); return;
      }
      const {pages, average, hearts} = stats(inThisMonth);
      if (minutes) { heardMonth({pages, average, hearts, minutes}); chronology(container,inThisMonth,false,month); return; }
      const summary = node(container,'dl','rb-month-summary');
      // Vue Mangas : tomes, séries, coups de cœur.
      const tomes = inThisMonth.length, seriesCount = new Set(inThisMonth.map(entry => seriesKey(entry.book))).size;
      const cells = mangaView()
        ? [[String(tomes), tomes > 1 ? 'tomes' : 'tome'], [String(seriesCount), seriesCount > 1 ? 'séries' : 'série'], [String(hearts), hearts > 1 ? 'coups de cœur' : 'coup de cœur']]
        : [[pages || '—', 'pages'], [average ? `${average}★` : '—', 'note moyenne'], [String(hearts), hearts > 1 ? 'coups de cœur' : 'coup de cœur']];
      for (const [value, label] of cells) {
        const cell = node(summary,'div');
        node(cell,'dt','',label);
        const figure = node(cell,'dd','',value);
        if (value.endsWith('★')) { figure.textContent = value.slice(0, -1); node(figure,'span','rb-summary-star','★'); }
      }
      chronology(container,inThisMonth,false,month);
      return;
    }
    objectiveCard(total);
    // Une relecture compte dans le mois où elle a eu lieu ; un livre sans mois n'a pas de barre mais il est signalé.
    const months=monthNames.map((_,i) => annual.filter(entry => inMonth(entry, i)).length);
    const peak=Math.max(0,...months);
    const peaks=months.flatMap((value,i) => value===peak && peak ? [i] : []);
    const chart=node(container,'section','rb-chart');
    const chartHeader=node(chart,'header','rb-section-head');
    node(chartHeader,'h3','',mangaView() ? 'Tomes terminés par mois' : 'Livres terminés par mois');
    if (peak) node(chartHeader,'span','rb-series',`Record · ${peaks.length > 2 ? count(peaks.length,'mois','mois') : peaks.map(i=>monthNames[i]).join(' et ')} · ${peak}`);
    const bars=node(chart,'div','rb-bars');
    const current = year === yearNow ? now.getMonth() : -1;
    monthNames.forEach((name,i) => {
      const future = year > yearNow || (year === yearNow && i > now.getMonth());
      const value = months[i];
      const classes = ['rb-month-col', value && value===peak ? 'rb-peak' : '', future ? 'rb-future' : '', i===current ? 'rb-current' : ''].filter(Boolean).join(' ');
      // Seuls les mois avec des livres s'ouvrent : un mois vide ou à venir n'est pas un bouton.
      const control = value ? button(bars,'',() => {month=i;go('month');},classes) : node(bars,'div',classes);
      control.setAttribute('aria-label',`${name} : ${future && !value ? 'à venir' : mangaView() ? count(value,'tome terminé','tomes terminés') : count(value,'livre terminé','livres terminés')}`);
      if (!value) control.setAttribute('role','img');
      const field=node(control,'span','rb-bar-field');
      if (value) {
        const bar=node(field,'span','rb-bar');
        bar.style.setProperty('--height',`${value/peak*100}%`);
        node(bar,'span','rb-bar-count',String(value));
      } else node(field,'span','rb-bar-empty');
      node(control,'span','rb-month-label',['jan','fév','mar','avr','mai','jun','jul','aoû','sep','oct','nov','déc'][i]);
    });
    const rereadCount = annual.length - total;
    const undatedCount = annual.filter(entry => entry.precision === 'year').length;
    const notes = [rereadCount > 0 ? `dont ${count(rereadCount,'relecture')}` : '',
      undatedCount > 0 ? count(undatedCount,'livre sans mois','livres sans mois') : ''].filter(Boolean);
    if (notes.length) node(chart,'p','rb-chart-note',notes.join(' · '));
    // Coups de cœur et sagas : deux cartes, chacune cachée quand elle est vide.
    const favorites=uniqueBooks(annual.filter(item=>item.favorite));
    // Saga lue jusqu'au bout cette année : tous les tomes connus (bibliothèque + veille) sont lus et le dernier l'a été cette année.
    // « terminée » si le nombre total de tomes est connu, sinon « à jour » (la série continue peut-être).
    const sagaKey = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const number = value => Number(String(value ?? '').replace(',', '.'));
    const series = new Map();
    pool.filter(book=>book.saga).forEach(book=>{
      const key=sagaKey(book.saga);
      if(!series.has(key)) series.set(key,[]);
      series.get(key).push(book);
    });
    let found = [];
    try { found = discoveries() || []; } catch { found = []; }
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const sagaList=[...series.entries()].flatMap(([key, group])=>{
      // Une sortie annoncée (date à venir dans la veille des parutions) : la saga n'est pas terminée.
      if (found.some(item => item.saga && sagaKey(item.saga)===key && String(item.publicationDate || item.date || '') > todayKey)) return [];
      const known=new Set();
      for (const book of group) { const n=number(book.volume); if (Number.isInteger(n) && n>=1) known.add(n); }
      for (const item of found) { const n=number(item.volume); if (item.saga && sagaKey(item.saga)===key && Number.isInteger(n) && n>=1) known.add(n); }
      const declared=Math.max(0,...group.map(book=>Number(book.seriesTotal)||0));
      const total=Math.max(0,...known,declared);
      if (total < 2) return [];
      let lastYear=0;
      const volumes=[];
      for (let n=1; n<=total; n++) {
        const readings=all.filter(item=>item.book.saga && sagaKey(item.book.saga)===key && number(item.book.volume)===n);
        if (!readings.length) return [];
        lastYear=Math.max(lastYear, Math.min(...readings.map(item=>item.end.getFullYear())));
        volumes.push(readings[0].book);
      }
      const sagaBooks=pool.filter(book=>book.saga && sagaKey(book.saga)===key);
      const manual=sagaBooks.map(book=>book.sagaFinished).find(value=>typeof value==='boolean');
      return lastYear===year ? [{name: group[0].saga, author: volumes[0].author || '', volumes, sagaBooks, total, manual, declared}] : [];
    });
    // « terminée » : sa case d'abord ; sinon Hardcover (série finie et tous ses tomes lus), sinon le total noté sur les tomes.
    const known = sagaList.length && sagaInfo ? sagaInfo(sagaList.map(({name, author}) => ({name, author})), () => { if (view === 'year') render(); }) : new Map();
    for (const saga of sagaList) {
      const info = known.get(saga.name);
      const auto = (saga.declared > 0 && saga.declared === saga.total) || Boolean(info?.completed && info.count > 0 && info.count <= saga.total);
      saga.finished = saga.manual ?? auto;
    }
    // Seulement les sagas vraiment terminées (demande de la lectrice le 16 décembre) : toute la série est parue et lue,
    // pas une saga « à jour » ni une saga avec une sortie annoncée. Sa case « terminée » garde le dernier mot.
    const finishedSagas = sagaList.filter(saga => saga.finished);
    if (favorites.length || finishedSagas.length) {
      const recap=node(container,'div',favorites.length && finishedSagas.length ? 'rb-recap' : 'rb-recap rb-recap-single');
      if (favorites.length) {
        const hearts=node(recap,'section','rb-recap-card');
        node(hearts,'h3','',count(favorites.length,'coup de cœur','coups de cœur'));
        if (favorites.length===1) {
          const [book]=favorites;
          const one=button(hearts,'',() => onBook?.(book),'rb-heart-one');
          one.setAttribute('aria-label',book.author ? `${book.title}, ${book.author}` : book.title);
          node(one,'span','rb-cover-button').append(cover(book));
          const text=node(one,'span','rb-heart-one-text');
          node(text,'strong','',book.title);
          if (book.author) node(text,'span','',book.author);
        }
        const grid=favorites.length===1 ? null : node(hearts,'div','rb-heart-covers');
        if (grid) grid.setAttribute('aria-label','Couvertures des coups de cœur');
        if (grid) for (const book of favorites) {
          const tile=button(grid,'',() => onBook?.(book),'rb-cover-button');
          tile.setAttribute('aria-label',book.title);
          tile.append(cover(book));
        }
      }
      if (finishedSagas.length) {
        const sagas=node(recap,'section','rb-recap-card');
        node(sagas,'h3','',mangaView() ? count(finishedSagas.length,'série terminée','séries terminées') : count(finishedSagas.length,'saga terminée','sagas terminées'));
        const list=node(sagas,'ul','rb-sagas');
        for (const saga of finishedSagas) {
          const item=node(list,'li');
          const last=saga.volumes[saga.volumes.length-1];
          const row=button(item,'',() => (onSaga ? onSaga(saga.volumes[0]) : onBook?.(last)),'rb-saga-row');
          row.setAttribute('aria-label',`${saga.name}, ${count(saga.volumes.length,'tome lu','tomes lus')}, ${saga.finished ? 'terminée' : 'à jour'}`);
          const stack=node(row,'span','rb-saga-stack');
          for (const book of saga.volumes.slice(-4)) { const mini=node(stack,'span','rb-saga-cover'); mini.append(cover(book)); }
          const text=node(row,'span','rb-saga-text');
          node(text,'span','rb-saga-name',saga.name);
          node(text,'span','rb-saga-count',count(saga.volumes.length,'tome lu','tomes lus') + (saga.finished ? '' : ' · à jour'));
          // Case « terminée » : cochée toute seule quand Hardcover dit la série finie ; son choix à elle passe avant.
          const state=button(item,'',async () => {
            if (!saveSagaFinished || state.disabled) return;
            state.disabled=true;
            try {
              const undo=await saveSagaFinished(saga.sagaBooks, !saga.finished, saga.total);
              render();
              if (saga.finished && undo) offerUndo(`«\u00a0${saga.name}\u00a0» n’est plus dans tes ${mangaView() ? 'séries terminées' : 'sagas terminées'}.`, undo);
              container.querySelector(`[data-saga-state="${CSS.escape(saga.name)}"]`)?.focus({preventScroll: true});
            } catch { state.disabled=false; }
          },'rb-saga-state');
          node(state,'span','rb-saga-box').setAttribute('aria-hidden','true');
          state.append('terminée');
          state.dataset.sagaState=saga.name;
          state.setAttribute('role','checkbox');
          state.setAttribute('aria-checked',String(saga.finished));
          state.setAttribute('aria-label',`${saga.name} terminée`);
        }
      }
    }
    // Classement : une seule liste (genres, sous-genres ou tropes), une ligne se déplie sur ses couvertures.
    const genres=node(container,'section','rb-genres');
    const fields=[['genres','Genres'],['subgenres','Sous-genres'],['tropes','Tropes']];
    // Vue Mangas : « Sceaux en tête » (validé le 16 décembre), le sceau de chaque série à la place des genres, sans les trois boutons.
    const seals = mangaView();
    const sealCache = new Map();
    const sealOfBook = book => {
      const key = seriesKey(book);
      if (!sealCache.has(key)) {
        let found = null;
        try { found = globalThis.ElpMangaSerie?.mangaContext?.(book, pool)?.seal || null; } catch { found = null; }
        sealCache.set(key, found || [...(book.genres || []), ...(book.subgenres || [])].map(localSeal).find(Boolean) || null);
      }
      return sealCache.get(key);
    };
    const tagsOf = book => seals ? [sealOfBook(book)?.[0]].filter(Boolean) : (book[genreField] || []);
    node(genres,'h3','',seals ? 'Sceaux en tête' : `${fields.find(([field])=>field===genreField)[1]} en tête`);
    const segment=seals ? null : node(genres,'div','rb-segment');
    segment?.setAttribute('role','group');
    segment?.setAttribute('aria-label','Classer par');
    if (segment) for (const [field,label] of fields) {
      const choice=button(segment,label,() => {
        if (genreField===field) return;
        genreField=field; selectedGenre=null; genreShown=5; render();
        container.querySelector(`.rb-segment [data-field="${field}"]`)?.focus({preventScroll:true});
      });
      choice.dataset.field=field;
      choice.setAttribute('aria-pressed',String(genreField===field));
    }
    const tagKey = value => String(value || '').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('fr')
      .replace(/\s*(?:&|\bx\b|\/)\s*/g,' x ').replace(/[^\p{L}\p{N}x]+/gu,' ').trim();
    // Évolution : nombre de livres du même genre l'année d'avant (seulement si l'année d'avant a des lectures).
    const previous=uniqueBooks(all.filter(entry=>entry.end.getFullYear()===year-1));
    const yearBooks=uniqueBooks(annual);
    // Orthographes proches (faute de frappe, accent, « fell » / « falls ») : une seule ligne.
    const stems={falls:'fall',fell:'fall',fallen:'fall'};
    const distance=(a,b) => {
      const row=[...Array(b.length+1).keys()];
      for (let i=1; i<=a.length; i++) {
        let diagonal=row[0]; row[0]=i;
        for (let j=1; j<=b.length; j++) { const kept=row[j]; row[j]=Math.min(row[j]+1,row[j-1]+1,diagonal+(a[i-1]===b[j-1]?0:1)); diagonal=kept; }
      }
      return row[b.length];
    };
    const near=(a,b) => {
      const x=a.split(' ').map(word=>stems[word]||word), y=b.split(' ').map(word=>stems[word]||word);
      return x.length===y.length && x.every((word,i) => word===y[i]
        || (word.length>=5 && y[i].length>=5 && word.slice(0,2)===y[i].slice(0,2) && distance(word,y[i])<=2));
    };
    const groupOf=new Map(), groups=[];
    for (const book of [...yearBooks,...previous]) for (const raw of tagsOf(book)) {
      const key=tagKey(raw);
      if (!key || groupOf.has(key)) continue;
      const group=groups.find(members => members.some(member => near(member,key)));
      if (group) { group.push(key); groupOf.set(key,group[0]); } else { groups.push([key]); groupOf.set(key,key); }
    }
    const before=new Map();
    for (const book of previous) for (const key of new Set(tagsOf(book).map(tagKey).filter(Boolean).map(key=>groupOf.get(key)))) before.set(key,(before.get(key)||0)+1);
    const byTag=new Map();
    for (const book of yearBooks) {
      const seen=new Set();
      for (const raw of tagsOf(book)) {
        const key=groupOf.get(tagKey(raw));
        if (!key || seen.has(key)) continue;
        seen.add(key);
        if (!byTag.has(key)) byTag.set(key,{spellings:new Map(),books:[]});
        const entry=byTag.get(key);
        entry.books.push(book);
        entry.spellings.set(raw,(entry.spellings.get(raw)||0)+1);
      }
    }
    const ranked=[...byTag.entries()].map(([key,entry]) => ({key, label:[...entry.spellings].sort((x,y)=>y[1]-x[1])[0][0], books:entry.books}))
      .sort((x,y)=>y.books.length-x.books.length || x.label.localeCompare(y.label,'fr'));
    if (!ranked.length) node(genres,'p','rb-empty',seals ? 'Aucun sceau renseigné cette année.' : genreField==='tropes' ? 'Aucun trope renseigné cette année.' : genreField==='subgenres' ? 'Aucun sous-genre renseigné cette année.' : 'Aucun genre renseigné cette année.');
    // Beaucoup de sous-genres et de tropes : on en montre 5, puis 5 de plus à chaque fois.
    const shown=ranked.slice(0,genreShown);
    const list=node(genres,'ul',previous.length ? 'rb-ranking rb-ranking-trend' : 'rb-ranking');
    for (const item of shown) {
      const li=node(list,'li');
      const open=selectedGenre===item.key;
      const row=button(li,'',() => {
        selectedGenre=open?null:item.key; render();
        container.querySelector(`.rb-ranking [data-key="${CSS.escape(item.key)}"]`)?.focus({preventScroll:true});
      },'rb-rank-row');
      row.dataset.key=item.key;
      row.setAttribute('aria-expanded',String(open));
      const last=before.get(item.key)||0, diff=item.books.length-last;
      const trend=previous.length ? (last===0 ? 'nouveau' : `${diff>0 ? `▲ ${diff}` : diff<0 ? `▼ ${-diff}` : '='} vs ${year-1}`) : '';
      const trendLabel=previous.length ? (last===0 ? `nouveau par rapport à ${year-1}` : diff ? `${diff>0?'plus':'moins'} ${unit(Math.abs(diff))} qu'en ${year-1}` : `comme en ${year-1}`) : '';
      row.setAttribute('aria-label',`${item.label}, ${unit(item.books.length)}${trendLabel ? ', '+trendLabel : ''}`);
      const rankLabel=node(row,'span','rb-rank-label');
      const seal=seals ? SEALS.find(([name])=>name===item.label) : null;
      if (seal) {
        // Le sceau : son kanji dans un rond, son nom et à qui il s'adresse.
        rankLabel.classList.add('rb-seal-label');
        node(rankLabel,'span','rb-seal-kanji',seal[1]).setAttribute('aria-hidden','true');
        const words=node(rankLabel,'span','rb-seal-words',seal[0]);
        node(words,'span','rb-seal-for',seal[2]);
      } else rankLabel.textContent=item.label;

      const track=node(row,'span','rb-genre-track');
      node(track,'span').style.setProperty('--width',`${item.books.length/ranked[0].books.length*100}%`);
      node(row,'span','rb-rank-count',String(item.books.length));
      if (previous.length) node(row,'span',`rb-trend ${last===0?'rb-trend-new':diff>0?'rb-trend-up':diff<0?'rb-trend-down':''}`,trend).setAttribute('aria-hidden','true');
      if (open) {
        const rail=node(li,'div','rb-heart-covers rb-rank-covers');
        rail.setAttribute('aria-label',`${seals ? 'Tomes' : 'Livres'} : ${item.label}`);
        for (const book of item.books) {
          const tile=button(rail,'',() => onBook?.(book),'rb-cover-button');
          tile.setAttribute('aria-label',book.title);
          tile.append(cover(book));
        }
      }
    }
    if (ranked.length > 5) {
      const rest=ranked.length-genreShown;
      const more=button(genres,rest>0 ? `Afficher ${Math.min(5,rest)} de plus · ${rest} restants` : 'Afficher moins',() => {
        genreShown=rest>0 ? genreShown+5 : 5; render();
        container.querySelector('.rb-rank-more')?.focus({preventScroll:true});
      },'rb-rank-more');
      more.setAttribute('aria-expanded',String(rest<=0));
    }
    // Le fil de mes lectures : une ligne à médaillon, comme dans Réglages (validée le 16 décembre ; l'icône est provisoire).
    const access=button(container,'',() => go('books'),'rb-access rb-access-row');
    const medal=node(access,'span','rb-access-medal');
    medal.setAttribute('aria-hidden','true');
    medal.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" aria-hidden="true"><path d="M7 3v18"/><circle cx="7" cy="6.5" r="1.6" fill="currentColor"/><circle cx="7" cy="12" r="1.6" fill="currentColor"/><circle cx="7" cy="17.5" r="1.6" fill="currentColor"/><path d="M11 6.5h8M11 12h6M11 17.5h7"/></svg>';
    const words=node(access,'span','rb-access-words');
    node(words,'strong','','Le fil de mes lectures');
    node(words,'small','',`${mangaView() ? count(total,'tome lu','tomes lus') : count(total,'livre lu','livres lus')} en ${year}`);
    node(access,'span','rb-access-arrow','›').setAttribute('aria-hidden','true');
  }
  render();
  return {
    get view() { return view; },
    get inSuccesFamily() { return inSuccesFamily(); },
    back() { if (view === 'succes') { succes()?.back(); return; } go('year'); },
    refresh() { if (view !== 'books') render(); },
  };
}
