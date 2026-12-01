/* La vue Couvertures de Découverte partage les composants de Ma bibliothèque. */
const Decouverte = (() => {
  const tabs = [
    ['all', 'Tout découvrir'],
    ['missing', 'Tomes manquants'],
    ['upcoming', 'Prochaines sorties'],
    ['author', 'Auteurs suivis'],
  ];
  const fields = {
    genre: book => book.genres ?? [], subgenre: book => book.subgenres ?? [],
    trope: book => book.tropes ?? [],
  };
  const parisDate = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Paris', dateStyle: 'short'});
  const parisTime = new Intl.DateTimeFormat('fr-FR', {timeZone: 'Europe/Paris', hour: 'numeric', minute: '2-digit'});
  const frenchDate = new Intl.DateTimeFormat('fr-FR', {timeZone: 'Europe/Paris', dateStyle: 'long'});

  function mount({root, el, button, icon, announce, refreshIcons, key, list, hide, undo, removedList,
                  library, follow, following,
                  add, cover, makeTile, sortEntries, makeSaga, emptyFilters, sync, bindPress}) {
    const page = root.querySelector('[data-decouverte]');
    const tabBar = page.querySelector('nav');
    const output = page.querySelector('[data-decouverte-books]');
    const undoBar = page.querySelector('[data-decouverte-undo]');
    const syncButton = root.querySelector('[data-decouverte-sync]');
    const syncText = page.querySelector('[data-decouverte-sync-status]');
    const removedButton = root.querySelector('[data-decouverte-retires]');
    const history = el('div', 'decouverte-sync-history');
    const historyDate = el('time', 'decouverte-sync-date');
    const historyNote = el('span', 'decouverte-sync-date');
    history.id = 'decouverte-derniere-recherche';
    history.hidden = true;
    history.setAttribute('role', 'status');
    history.append(el('span', '', 'Dernière recherche'), historyDate, historyNote);
    syncButton.closest('.toolbar').append(history);
    syncButton.setAttribute('aria-controls', history.id);
    syncButton.setAttribute('aria-expanded', 'false');
    let visible = false;
    let showSyncResult = false;
    let syncState;
    let statusUnavailable = false;
    let syncTimer;
    let syncTask = 0;

    function renderSyncHistory() {
      const last = new Date(syncState?.lastCheckedAt ?? NaN);
      const hasDate = Number.isFinite(last.getTime());
      historyDate.hidden = !hasDate;
      historyNote.hidden = hasDate;
      if (hasDate) {
        const time = parisTime.formatToParts(last);
        const hours = time.find(part => part.type === 'hour').value;
        const minutes = time.find(part => part.type === 'minute').value;
        const day = parisDate.format(last) === parisDate.format(new Date()) ? 'Aujourd’hui' : frenchDate.format(last);
        historyDate.dateTime = last.toISOString();
        historyDate.textContent = `${day} à ${hours} h${minutes === '00' ? '' : ' ' + minutes}`;
      } else {
        historyDate.removeAttribute('datetime');
        historyDate.textContent = '';
        historyNote.textContent = statusUnavailable || syncState?.authorized === false
          ? 'Historique indisponible'
          : syncState ? 'Aucune recherche terminée' : 'Chargement…';
      }
    }

    function toggleSyncHistory(open) {
      if (open) renderSyncHistory();
      history.hidden = !open;
      syncButton.setAttribute('aria-expanded', String(open));
    }

    function syncFeedback(message, running = false) {
      syncButton.setAttribute('aria-busy', String(running));
      syncText.textContent = message;
      syncText.hidden = !message;
    }

    async function checkSync(start = false) {
      if (!visible || document.hidden) return;
      clearTimeout(syncTimer);
      const task = ++syncTask;
      if (start) {
        showSyncResult = true;
        syncFeedback('Lancement de la recherche complète…', true);
      }
      try {
        const state = await (start ? sync.start() : sync.status());
        if (task !== syncTask || !visible) return;
        syncState = state;
        statusUnavailable = false;
        if (!history.hidden) renderSyncHistory();
        if (!state?.authorized) {
          syncFeedback(showSyncResult ? 'La veille est indisponible sur ce compte.' : '');
          return;
        }
        if (state.pending > 0) {
          showSyncResult = true;
          const progress = Number(state.completed) + Number(state.failed);
          syncFeedback(`Recherche complète en cours · ${progress}/${state.total} suivis traités`, true);
          syncTimer = setTimeout(checkSync, 8000);
        } else if (showSyncResult && !state.total) {
          syncFeedback('Aucun auteur ou saga à synchroniser.');
        } else if (showSyncResult && state.failed > 0) {
          await sync.refresh();
          if (task === syncTask) syncFeedback('Recherche partielle. Certaines pistes sont à reprendre.');
        } else if (showSyncResult && state.requestedAt) {
          await sync.refresh();
          if (task === syncTask) syncFeedback('Recherche complète terminée.');
        } else {
          syncFeedback('');
        }
      } catch {
        if (task !== syncTask || !visible) return;
        statusUnavailable = true;
        if (!history.hidden) renderSyncHistory();
        if (!start && syncState?.pending > 0) {
          syncFeedback('Recherche en cours · suivi temporairement indisponible.', true);
          syncTimer = setTimeout(checkSync, 12000);
        } else {
          syncFeedback(showSyncResult ? 'La synchronisation est indisponible. Réessaie.' : '');
        }
      }
    }

    bindPress(syncButton, short => {
      const busy = syncButton.getAttribute('aria-busy') === 'true';
      toggleSyncHistory(!short && history.hidden);
      if (short && !busy) void checkSync(true);
      if (!short && !history.hidden && !busy) void checkSync();
    }, {cover: false});
    document.addEventListener('pointerdown', event => {
      if (!history.hidden && !syncButton.contains(event.target) && !history.contains(event.target)) {
        toggleSyncHistory(false);
      }
    }, true);
    syncButton.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !history.hidden) {
        event.preventDefault();
        toggleSyncHistory(false);
      }
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void checkSync(); });
    window.addEventListener('online', () => { void checkSync(); });

    const searchRow = root.querySelector('[data-library-discovery] .library-find-row').cloneNode(true);
    searchRow.querySelector('#bibliotheque-app-search').removeAttribute('id');
    const field = searchRow.querySelector('input');
    field.removeAttribute('data-library-search');
    const clear = searchRow.querySelector('[data-clear-search]');
    clear.removeAttribute('data-clear-search');
    page.insertBefore(searchRow, output);
    const expanded = new Map();
    const openAuthors = new Map();
    const display = {output, render, tile: discoveryTile};
    let active = 'all';
    let filters = emptyFilters();
    let order = 'author';
    let removed;

    const controls = tabs.map(([id, label]) => {
      const tab = button('', '', () => { active = id; render(); });
      const disc = el('span');
      const copy = el('span', 'library-tab-copy');
      const total = el('span', 'library-tab-total');
      const drawn = el('span', 'icone-dessinee icone-onglet icone-onglet-' + id);
      drawn.setAttribute('aria-hidden', 'true');
      disc.append(drawn);
      copy.append(el('span', '', label), total);
      tab.append(disc, copy);
      tab.setAttribute('aria-controls', output.id);
      tabBar.append(tab);
      return {id, tab, total};
    });

    const releaseFormat = date => new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'UTC', day: 'numeric', month: 'long',
      year: date.slice(0, 4) !== EbookReleases.today().slice(0, 4) ? 'numeric' : undefined,
    }).format(new Date(date + 'T00:00:00Z'));

    function modal(className, labelId) {
      const dialog = el('dialog', className);
      dialog.setAttribute('aria-labelledby', labelId);
      dialog.addEventListener('click', event => {
        if (event.target !== dialog) return;
        const bounds = dialog.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
      });
      return dialog;
    }

    function sagaVolumes(book) {
      const saga = key(book.saga || '');
      if (!saga) return [];
      const rows = new Map();
      for (const owned of library()) {
        if (key(owned.saga || owned.series || '') !== saga) continue;
        rows.set(key(owned.title) + '|' + key(owned.author || ''), {book: owned, owned: true});
      }
      for (const found of list()) {
        if (key(found.saga || '') !== saga) continue;
        const id = key(found.title) + '|' + key(found.author || '');
        if (!rows.has(id)) rows.set(id, {book: found, owned: false});
      }
      const volume = entry => {
        const value = Number(String(entry.book.volume ?? entry.book.tome ?? '').replace(',', '.'));
        return Number.isFinite(value) && String(entry.book.volume ?? entry.book.tome ?? '') !== '' ? value : Infinity;
      };
      return [...rows.values()].sort((a, b) => volume(a) - volume(b) ||
        String(a.book.publicationDate || '').localeCompare(String(b.book.publicationDate || '')));
    }

    function openBook(book, trigger) {
      const dialog = modal('decouverte-fiche', 'decouverte-fiche-titre');
      const tools = el('div', 'decouverte-fiche-outils');
      const close = button('', 'decouverte-fermer', () => dialog.close());
      close.setAttribute('aria-label', 'Fermer la fiche rapide');
      close.append(icon('x'));
      const more = button('', 'decouverte-fermer decouverte-plus', () => toggleMenu());
      more.setAttribute('aria-label', 'Plus d’actions');
      more.setAttribute('aria-haspopup', 'menu');
      more.setAttribute('aria-expanded', 'false');
      more.append(icon('ellipsis'));
      const menu = el('div', 'decouverte-menu');
      menu.setAttribute('role', 'menu');
      menu.hidden = true;
      const feedback = el('p', 'decouverte-fiche-statut');
      feedback.setAttribute('role', 'status');
      const followItem = button('', '', async () => {
        const yes = !following(book.author);
        followItem.disabled = true;
        try {
          await follow(book.author, yes);
          feedback.textContent = yes ? book.author + ' fait partie de tes auteurs suivis.' : book.author + ' ne fait plus partie de tes auteurs suivis.';
        } catch {
          feedback.textContent = 'Le suivi n’a pas pu être modifié. Vérifie ta connexion et réessaie.';
        } finally {
          followItem.disabled = false;
          labelFollow();
          toggleMenu(false);
        }
      });
      followItem.setAttribute('role', 'menuitem');
      const labelFollow = () => {
        const yes = following(book.author);
        followItem.replaceChildren(icon(yes ? 'user-round-minus' : 'user-round-plus'),
          el('span', '', (yes ? 'Ne plus suivre ' : 'Suivre ') + book.author));
        refreshIcons();
      };
      const hideItem = button('', '', () => {
        dialog.close();
        removeBook(book);
      });
      hideItem.setAttribute('role', 'menuitem');
      hideItem.append(icon('eye-off'), el('span', '', 'Ne plus voir cette sortie'));
      menu.append(followItem, hideItem);
      labelFollow();
      function toggleMenu(open = menu.hidden) {
        menu.hidden = !open;
        more.setAttribute('aria-expanded', String(open));
        if (open) followItem.focus({preventScroll: true});
      }
      dialog.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !menu.hidden) { event.preventDefault(); toggleMenu(false); more.focus(); }
      });
      dialog.addEventListener('pointerdown', event => {
        if (!menu.hidden && !menu.contains(event.target) && !more.contains(event.target)) toggleMenu(false);
      });
      tools.append(more, close);

      const head = el('div', 'decouverte-identite');
      const identity = el('div');
      const title = el('h2', '', book.title);
      title.id = 'decouverte-fiche-titre';
      identity.append(title, el('p', '', book.author));
      if (book.saga) {
        const saga = el('p', 'decouverte-saga', book.saga);
        if (book.volume != null && book.volume !== '') saga.append(el('span', '', ' · tome ' + book.volume));
        identity.append(saga);
      }
      const date = BookMetadata.publicationDate(book.publicationDate);
      if (date.length === 10) {
        const release = el('div', 'decouverte-date-ebook');
        const label = el('span', '', 'Sortie ebook VF · ');
        const day = el('time', '', releaseFormat(date));
        day.dateTime = date;
        label.append(day);
        release.append(icon('calendar'), label);
        identity.append(release);
      }
      head.append(cover(book), identity);

      const volumes = sagaVolumes(book);
      const tabs = el('div', 'decouverte-onglets');
      tabs.setAttribute('role', 'tablist');
      const summary = el('section', 'decouverte-resume');
      summary.id = 'decouverte-fiche-resume';
      summary.setAttribute('role', 'tabpanel');
      const summaryText = el('p', '', book.summary || 'Recherche du résumé officiel…');
      summary.append(summaryText);
      const series = el('section', 'decouverte-tomes');
      series.id = 'decouverte-fiche-tomes';
      series.setAttribute('role', 'tabpanel');
      series.hidden = true;
      const tabList = [['Résumé', summary]];
      if (volumes.length) tabList.push(['Tomes de la saga', series]);
      const tabButtons = tabList.map(([label, panel], index) => {
        const tab = button(label, '', () => select(index));
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-controls', panel.id);
        tab.id = panel.id + '-onglet';
        panel.setAttribute('aria-labelledby', tab.id);
        return tab;
      });
      function select(index) {
        tabButtons.forEach((tab, i) => {
          tab.setAttribute('aria-selected', String(i === index));
          tab.tabIndex = i === index ? 0 : -1;
          tabList[i][1].hidden = i !== index;
        });
      }
      tabs.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || tabButtons.length < 2) return;
        const current = tabButtons.findIndex(tab => tab.getAttribute('aria-selected') === 'true');
        const next = (current + (event.key === 'ArrowRight' ? 1 : -1) + tabButtons.length) % tabButtons.length;
        select(next);
        tabButtons[next].focus();
      });
      tabs.append(...tabButtons);
      select(0);
      const ownId = key(book.title) + '|' + key(book.author || '');
      const rows = el('ul', 'decouverte-tomes-liste');
      for (const entry of volumes) {
        const item = entry.book;
        const row = el('li');
        const current = key(item.title) + '|' + key(item.author || '') === ownId;
        const number = item.volume ?? item.tome;
        const text = el('span', 'decouverte-tome-texte');
        text.append(el('span', 'decouverte-tome-titre', (number != null && number !== '' ? 'Tome ' + number + ' · ' : '') + item.title));
        const itemDate = BookMetadata.publicationDate(item.publicationDate);
        const state = current ? 'Ce livre' : entry.owned ? 'Dans ta bibliothèque' + (item.status ? ' · ' + item.status : '')
          : itemDate.length === 10 ? (itemDate > EbookReleases.today() ? 'Sortie le ' : 'Sorti le ') + releaseFormat(itemDate) : 'À découvrir';
        text.append(el('span', 'decouverte-tome-etat', state));
        const thumb = cover(item);
        if (!entry.owned && !current) {
          const open = button('', 'decouverte-tome', () => { dialog.close(); openBook(item, trigger); });
          open.append(thumb, text);
          row.append(open);
        } else {
          const still = el('div', 'decouverte-tome');
          if (current) still.setAttribute('aria-current', 'true');
          still.append(thumb, text);
          row.append(still);
        }
        rows.append(row);
      }
      series.append(rows);

      const request = new AbortController();
      const importBook = button('Ajouter en EPUB / PDF', 'decouverte-ajouter', () => {
        dialog.close();
        add(trigger);
      });
      const reader = el('span', 'release-reader');
      reader.setAttribute('aria-hidden', 'true');
      importBook.prepend(reader);
      dialog.append(tools, menu, head, feedback, tabs, summary, series, importBook);
      dialog.addEventListener('close', () => {
        request.abort();
        dialog.remove();
        if (trigger?.isConnected && trigger.getClientRects().length) trigger.focus({preventScroll: true});
      }, {once: true});
      root.append(dialog);
      refreshIcons();
      dialog.showModal();
      if (!book.summary) void loadSummary(book, summaryText, request.signal);
    }

    function openRemoved() {
      const dialog = modal('decouverte-fiche decouverte-retires', 'decouverte-retires-titre');
      const close = button('', 'decouverte-fermer', () => dialog.close());
      close.setAttribute('aria-label', 'Fermer les livres retirés');
      close.append(icon('x'));
      const tools = el('div', 'decouverte-fiche-outils');
      tools.append(close);
      const title = el('h2', 'decouverte-retires-titre', 'Livres retirés');
      title.id = 'decouverte-retires-titre';
      const listing = el('ul', 'decouverte-tomes-liste');
      const empty = el('p', 'decouverte-retires-vide', 'Aucun livre retiré. Les livres que tu retires de Découverte arrivent ici.');
      function draw() {
        const books = removedList().slice().sort((a, b) => key(a.author || '').localeCompare(key(b.author || '')) ||
          key(a.saga || a.title).localeCompare(key(b.saga || b.title)) || (Number(a.volume) || 0) - (Number(b.volume) || 0));
        listing.replaceChildren(...books.map(item => {
          const row = el('li');
          const line = el('div', 'decouverte-tome');
          const text = el('span', 'decouverte-tome-texte');
          const number = item.volume;
          text.append(el('span', 'decouverte-tome-titre', item.title),
            el('span', 'decouverte-tome-etat', [item.author, item.saga && (item.saga + (number != null && number !== '' ? ' · tome ' + number : ''))].filter(Boolean).join(' · ')));
          const restore = button('Remettre', 'decouverte-remettre', () => {
            try { undo(item); }
            catch { announce('Impossible de remettre ce livre. Réessaie.'); return; }
            if (removed?.id === item.id) { removed = null; undoBar.hidden = true; }
            announce('« ' + item.title + ' » est de retour dans Découverte.');
            const next = row.nextElementSibling?.querySelector('button') ?? row.previousElementSibling?.querySelector('button') ?? close;
            draw();
            render();
            (next.isConnected ? next : close).focus({preventScroll: true});
          });
          restore.setAttribute('aria-label', 'Remettre « ' + item.title + ' » dans Découverte');
          line.append(cover(item), text, restore);
          row.append(line);
          return row;
        }));
        empty.hidden = books.length > 0;
      }
      draw();
      dialog.append(tools, title, empty, listing);
      dialog.addEventListener('close', () => {
        dialog.remove();
        removedButton.focus({preventScroll: true});
      }, {once: true});
      root.append(dialog);
      refreshIcons();
      dialog.showModal();
    }
    removedButton.addEventListener('click', openRemoved);

    async function loadSummary(book, target, signal) {
      try {
        const {createCatalogue} = await import('./catalogue-engine.js?v=edition-officielle-1');
        const lookup = new URLSearchParams({
          title: book.title, author: book.author, isbn: book.isbn ?? '', format: 'EPUB', language: 'fr',
        });
        const data = await createCatalogue([], AbortSignal.any([signal, AbortSignal.timeout(15000)])).details(lookup);
        if (!signal.aborted && data.summarySource && data.summary) {
          target.textContent = BookMetadata.editorialText(data.summary);
          if (target.textContent) return;
        }
      } catch { /* Aucune notice officielle vérifiée n’est disponible pour cette fiche. */ }
      if (!signal.aborted) target.textContent = 'Résumé officiel indisponible.';
    }

    function removeBook(book) {
      try { hide(book); }
      catch { announce('Impossible de mémoriser cette suppression. Réessaie.'); return false; }
      removed = book;
      undoBar.hidden = false;
      render();
      undoBar.querySelector('button').focus({preventScroll: true});
      announce('Découverte retirée.');
      return true;
    }

    function discoveryTile(book, options) {
      const tile = makeTile(book, {...options, action: trigger => openBook(book, trigger)});
      const trigger = tile.querySelector('.elp-book-main');
      trigger.id = 'decouverte-livre-' + encodeURIComponent(book.id);
      trigger.setAttribute('aria-haspopup', 'dialog');
      const remove = button('', 'decouverte-retirer', () => removeBook(book));
      remove.setAttribute('aria-label', 'Retirer « ' + book.title + ' » de Découverte');
      remove.append(icon('x'));
      tile.append(remove);
      return tile;
    }

    // Onglet Auteurs suivis : une pile par autrice, qui s'ouvre sur place avec ses sagas en piles et ses livres seuls.
    const surname = name => String(name || '').trim().split(/\s+/).at(-1) || '';
    function withSeries(book) {
      if (book.saga) return book;
      const found = String(book.title).match(/^(.*?)\s*[-–:,(]\s*(?:tome|t|livre|vol|volume)\.?\s*(\d+(?:[.,]\d+)?)\)?\s*[-–:]?\s*(.*)$/i);
      if (!found || found[1].trim().length < 3) return book;
      const series = found[1].replace(/^la saga\s+/i, '').trim();
      return {...book, saga: series, volume: book.volume ?? Number(found[2].replace(',', '.')), title: found[3].trim() || book.title};
    }
    function authorMosaic(list) {
      const groups = new Map();
      for (const book of list) {
        const id = key(book.author || '');
        if (!groups.has(id)) groups.set(id, {name: book.author || 'Auteur inconnu', books: []});
        groups.get(id).books.push(withSeries(book));
      }
      const grid = el('ul', 'elp-mosaic');
      const authors = [...groups.entries()].sort(([, a], [, b]) =>
        surname(a.name).localeCompare(surname(b.name), 'fr') || a.name.localeCompare(b.name, 'fr'));
      for (const [id, {name, books}] of authors) grid.append(authorPile('auteur:' + id, name, books));
      return grid;
    }
    function authorPile(id, name, books) {
      const count = books.length + ' ' + (books.length === 1 ? 'livre' : 'livres');
      const toggle = () => { openAuthors.set(id, !openAuthors.get(id)); render(); document.querySelector('[data-author-pile="' + CSS.escape(id) + '"]')?.focus({preventScroll: true}); };
      if (openAuthors.get(id)) {
        const panel = el('li', 'decouverte-auteur');
        const close = button('', 'decouverte-auteur-fermer', toggle);
        close.dataset.authorPile = id;
        close.setAttribute('aria-expanded', 'true');
        close.setAttribute('aria-label', 'Fermer ' + name + ', ' + count);
        close.append(el('span', 'decouverte-auteur-nom', name), el('span', '', ' · ' + count), icon('minus'));
        const inner = el('ul', 'elp-mosaic');
        for (const {first, volumes} of sortEntries(books, order, true, books)) {
          if (first.saga && volumes.length > 1) inner.append(...makeSaga(volumes, first, expanded, display));
          else inner.append(...volumes.map(book => discoveryTile(book, {showSaga: true})));
        }
        panel.append(close, inner);
        return panel;
      }
      const tile = el('li', 'elp-tile');
      tile.dataset.tileKey = id;
      const open = button('', 'elp-book-main', toggle);
      open.dataset.authorPile = id;
      open.setAttribute('aria-expanded', 'false');
      open.setAttribute('aria-label', 'Déplier ' + name + ', ' + count);
      const art = el('span', 'elp-saga-art');
      art.setAttribute('aria-hidden', 'true');
      const miniatures = el('span', 'elp-saga-miniatures');
      miniatures.classList.toggle('is-dense', books.length > 4);
      for (const book of books.slice(0, 6)) miniatures.append(cover(book));
      art.append(miniatures, el('span', 'elp-saga-total', String(books.length)));
      const copy = el('span', 'elp-book-copy');
      copy.append(el('span', 'elp-title', name), el('span', 'elp-book-author', count));
      open.append(art, copy);
      tile.append(open);
      return tile;
    }

    function render() {
      if (page.hidden) return;
      const words = key(field.value).split(/\s+/).filter(Boolean);
      const books = list().filter(book => {
        const searchable = key([book.title, book.author, book.saga].join(' '));
        return words.every(word => searchable.includes(word)) &&
          Object.entries(fields).every(([kind, get]) => !filters[kind]?.length ||
            filters[kind].some(value => get(book).some(entry => entry && key(entry) === key(value))));
      });
      for (const {id, tab, total} of controls) {
        tab.setAttribute('aria-pressed', String(id === active));
        total.textContent = String(books.filter(book => id === 'all' || book.categories.has(id)).length);
      }
      const matching = books.filter(book => active === 'all' || book.categories.has(active));
      const mosaic = group => {
        const grid = el('ul', 'elp-mosaic');
        for (const {first, volumes} of sortEntries(group, order, !words.length, group)) {
          if (first.saga && !words.length) grid.append(...makeSaga(volumes, first, expanded, display));
          else grid.append(discoveryTile(first, {showSaga: true}));
        }
        return grid;
      };
      // Les livres qui ne relèvent plus d’aucun onglet restent visibles, à part, sous « Plus suivis ».
      const followed = matching.filter(book => book.categories.size);
      const unfollowed = active === 'all' ? matching.filter(book => !book.categories.size) : [];
      output.replaceChildren(active === 'author' && !words.length ? authorMosaic(followed) : mosaic(followed));
      if (unfollowed.length) {
        const heading = el('h2', 'decouverte-section', 'Plus suivis');
        const note = el('p', 'decouverte-section-note', 'Ces livres ne correspondent plus à aucun onglet.');
        output.append(heading, note, mosaic(unfollowed));
      }
      if (!matching.length) output.append(el('p', 'catalogue-empty',
        words.length || Object.values(filters).some(values => values.length)
          ? 'Aucun livre ne correspond.' : 'Aucune découverte dans cet onglet.'));
      clear.hidden = !field.value;
      const filtered = Object.values(filters).some(values => values.length);
      for (const trigger of searchRow.querySelectorAll('[data-library-open]:not([data-library-open="sort"])')) {
        trigger.classList.toggle('filter-active', filtered);
      }
      refreshIcons();
    }

    field.addEventListener('input', render);
    field.addEventListener('keydown', event => { if (event.key === 'Enter') field.blur(); });
    clear.addEventListener('click', () => { field.value = ''; render(); field.focus(); });
    undoBar.querySelector('button').addEventListener('click', () => {
      if (!removed) return;
      try { undo(removed); }
      catch { announce('Impossible de rétablir cette découverte. Réessaie.'); return; }
      const id = removed.id;
      removed = null;
      undoBar.hidden = true;
      render();
      (document.getElementById('decouverte-livre-' + encodeURIComponent(id)) ??
        controls.find(control => control.id === active).tab).focus({preventScroll: true});
      announce('Découverte rétablie.');
    });

    return {
      page, render,
      setVisible(next) {
        if (visible === next) return;
        visible = next;
        syncButton.hidden = !visible;
        removedButton.hidden = !visible;
        if (visible) {
          showSyncResult = false;
          syncFeedback('');
          void checkSync();
          // Récupère tout de suite les résultats des recherches lancées par un ajout de livre.
          void Promise.resolve(sync.refresh()).catch(() => {});
        } else {
          toggleSyncHistory(false);
          ++syncTask;
          clearTimeout(syncTimer);
        }
      }, openBook,
      enter() {
        active = 'all';
        field.value = '';
        expanded.clear();
        undoBar.hidden = true;
        removed = null;
      },
      filterOptions(kind) {
        return [...new Set(list().flatMap(fields[kind] ?? (() => [])).filter(Boolean))];
      },
      get filters() { return filters; },
      get favorites() { return false; },
      get order() { return order; },
      setFilters(value) { filters = value; render(); },
      setOrder(value) { order = value; render(); },
    };
  }

  return {mount};
})();
