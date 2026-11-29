/* La vue Couvertures de Découverte partage les composants de Ma bibliothèque. */
const Decouverte = (() => {
  const tabs = [
    ['all', 'Tout découvrir', 'library'],
    ['missing', 'Tomes manquants', 'bookmark'],
    ['upcoming', 'Prochaines sorties', 'calendar-days'],
    ['author', 'Auteurs suivis', 'user-round'],
  ];
  const fields = {
    genre: book => book.genres ?? [], subgenre: book => book.subgenres ?? [],
    trope: book => book.tropes ?? [], status: book => [book.status],
    priority: book => [book.readingPriority],
  };

  function mount({root, el, button, icon, announce, refreshIcons, key, list, hide, undo,
                  add, cover, makeTile, sortEntries, makeSaga, emptyFilters, sync}) {
    const page = root.querySelector('[data-decouverte]');
    const tabBar = page.querySelector('nav');
    const output = page.querySelector('[data-decouverte-books]');
    const undoBar = page.querySelector('[data-decouverte-undo]');
    const syncButton = root.querySelector('[data-decouverte-sync]');
    const syncText = page.querySelector('[data-decouverte-sync-status]');
    let visible = false;
    let showSyncResult = false;
    let syncState;
    let syncTimer;
    let syncTask = 0;

    function syncFeedback(message, running = false) {
      syncButton.disabled = running;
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
        if (!start && syncState?.pending > 0) {
          syncFeedback('Recherche en cours · suivi temporairement indisponible.', true);
          syncTimer = setTimeout(checkSync, 12000);
        } else {
          syncFeedback(showSyncResult ? 'La synchronisation est indisponible. Réessaie.' : '');
        }
      }
    }

    syncButton.addEventListener('click', () => { void checkSync(true); });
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
    const display = {output, render, tile: discoveryTile};
    let active = 'all';
    let filters = emptyFilters();
    let favorites = false;
    let order = 'author';
    let removed;

    const controls = tabs.map(([id, label, glyph]) => {
      const tab = button('', '', () => { active = id; render(); });
      const disc = el('span');
      const copy = el('span', 'library-tab-copy');
      const total = el('span', 'library-tab-total');
      disc.append(icon(glyph));
      copy.append(el('span', '', label), total);
      tab.append(disc, copy);
      tab.setAttribute('aria-controls', output.id);
      tabBar.append(tab);
      return {id, tab, total};
    });

    function openBook(book, trigger) {
      const dialog = el('dialog', 'decouverte-fiche');
      const close = button('', 'decouverte-fermer', () => dialog.close());
      close.setAttribute('aria-label', 'Fermer la fiche rapide');
      close.append(icon('x'));
      const head = el('div', 'decouverte-identite');
      const identity = el('div');
      const title = el('h2', '', book.title);
      title.id = 'decouverte-fiche-titre';
      identity.append(title, el('p', '', book.author));
      head.append(cover(book), identity);
      const summary = el('section', 'decouverte-resume');
      const summaryText = el('p', '', book.summary || 'Recherche du résumé officiel…');
      const request = new AbortController();
      summary.append(el('h3', '', 'Résumé officiel'), summaryText);
      const importBook = button('Ajouter en EPUB / PDF', 'decouverte-ajouter', () => {
        dialog.close();
        add(trigger);
      });
      const reader = el('span', 'release-reader');
      reader.setAttribute('aria-hidden', 'true');
      importBook.prepend(reader);
      dialog.setAttribute('aria-labelledby', title.id);
      dialog.append(close, head, summary, importBook);
      dialog.addEventListener('close', () => {
        request.abort();
        dialog.remove();
        if (trigger.getClientRects().length) trigger.focus({preventScroll: true});
      }, {once: true});
      dialog.addEventListener('click', event => {
        if (event.target !== dialog) return;
        const bounds = dialog.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
      });
      root.append(dialog);
      refreshIcons();
      dialog.showModal();
      if (!book.summary) void loadSummary(book, summaryText, request.signal);
    }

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

    function discoveryTile(book, options) {
      const tile = makeTile(book, {...options, action: trigger => openBook(book, trigger)});
      const trigger = tile.querySelector('.elp-book-main');
      trigger.id = 'decouverte-livre-' + encodeURIComponent(book.id);
      trigger.setAttribute('aria-haspopup', 'dialog');
      const remove = button('', 'decouverte-retirer', () => {
        try { hide(book); }
        catch { announce('Impossible de mémoriser cette suppression. Réessaie.'); return; }
        removed = book;
        undoBar.hidden = false;
        render();
        undoBar.querySelector('button').focus({preventScroll: true});
        announce('Découverte retirée.');
      });
      remove.setAttribute('aria-label', 'Retirer « ' + book.title + ' » de Découverte');
      remove.append(icon('x'));
      tile.append(remove);
      return tile;
    }

    function render() {
      if (page.hidden) return;
      const words = key(field.value).split(/\s+/).filter(Boolean);
      const books = list().filter(book => {
        const searchable = key([book.title, book.author, book.saga].join(' '));
        return words.every(word => searchable.includes(word)) && (!favorites || book.coupDeCoeur) &&
          Object.entries(fields).every(([kind, get]) => !filters[kind]?.length ||
            filters[kind].some(value => get(book).some(entry => entry && key(entry) === key(value))));
      });
      for (const {id, tab, total} of controls) {
        tab.setAttribute('aria-pressed', String(id === active));
        total.textContent = String(books.filter(book => id === 'all' || book.categories.has(id)).length);
      }
      const matching = books.filter(book => active === 'all' || book.categories.has(active));
      const entries = sortEntries(matching, order, !words.length, matching);
      const grid = el('ul', 'elp-mosaic');
      for (const {first, volumes} of entries) {
        if (first.saga && !words.length) grid.append(...makeSaga(volumes, first, expanded, display));
        else grid.append(discoveryTile(first, {showSaga: true}));
      }
      output.replaceChildren(grid);
      if (!matching.length) output.append(el('p', 'catalogue-empty',
        words.length || favorites || Object.values(filters).some(values => values.length)
          ? 'Aucun livre ne correspond.' : 'Aucune découverte dans cet onglet.'));
      clear.hidden = !field.value;
      const filtered = favorites || Object.values(filters).some(values => values.length);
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
        if (visible) {
          showSyncResult = false;
          syncFeedback('');
          void checkSync();
        } else {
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
      get favorites() { return favorites; },
      get order() { return order; },
      setFilters(value, heart) { filters = value; favorites = heart; render(); },
      setOrder(value) { order = value; render(); },
    };
  }

  return {mount};
})();
