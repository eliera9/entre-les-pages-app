// « Ajouter un livre » : choisir le fichier dans Google Drive.
// Ne touche qu'à la zone « Choisir un fichier » : le fichier choisi suit ensuite le même chemin qu'un fichier
// de l'appareil (« Voici ton livre », statut, fiche). La fiche est reliée au fichier du Drive, sans copie.
(() => {
  const MiB = 1024 * 1024;
  const BOOK = /\.(epub|pdf|cbz)$/i;
  const SORTS = [['recent', 'Récents'], ['folder', 'Par dossier'], ['az', 'A à Z']];
  const SORT_KEY = 'entre-les-pages-drive-rangement';
  const LIST_AGE = 5 * 60 * 1000;
  const CLOUD = '<svg viewBox="0 0 46 36" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 30h22a8 8 0 0 0 1-15.9A11 11 0 0 0 14 11a9.5 9.5 0 0 0-2 19z"/><path d="M17 17h12v10H17z"/><path d="M23 17v10M19.5 20h1.5M19.5 22.5h1.5M25 20h1.5M25 22.5h1.5"/></svg>';
  const FOLDER = '<svg class="drv-folder" viewBox="0 0 34 28" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" aria-hidden="true"><path d="M2 5.5A2.5 2.5 0 0 1 4.5 3h8l3 3.5h13A2.5 2.5 0 0 1 31 9v14.5a2.5 2.5 0 0 1-2.5 2.5h-24A2.5 2.5 0 0 1 2 23.5z"/><path d="M2 10h29"/></svg>';

  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const norm = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  const order = new Intl.Collator('fr', {numeric: true, sensitivity: 'base'});
  const decimal = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 1});
  const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
  function mo(bytes) {
    const value = bytes / MiB;
    if (value < 0.1) return '0,1 Mo';
    return decimal.format(value < 10 ? Math.round(value * 10) / 10 : Math.round(value)) + ' Mo';
  }
  const dayShort = new Intl.DateTimeFormat('fr-FR', {weekday: 'long', day: 'numeric', month: 'long'});
  const dayLong = new Intl.DateTimeFormat('fr-FR', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'});
  function dayLabel(time) {
    if (!time) return 'Date inconnue';
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const day = new Date(time);
    day.setHours(0, 0, 0, 0);
    const gap = Math.round((today - day) / 86400000);
    if (gap <= 0) return 'Aujourd’hui';
    if (gap === 1) return 'Hier';
    const text = (day.getFullYear() === today.getFullYear() ? dayShort : dayLong).format(day);
    return text[0].toUpperCase() + text.slice(1);
  }

  // Liste du Drive gardée quelques minutes : la page « Ajouter un livre » s'ouvre souvent plusieurs fois de suite.
  let listing = null;
  function fetchListing(drive, fresh = false) {
    if (!fresh && listing && Date.now() - listing.at < LIST_AGE) return listing.promise;
    const promise = drive.list();
    listing = {at: Date.now(), promise};
    promise.catch(() => { if (listing?.promise === promise) listing = null; });
    return promise;
  }

  // Dossiers et livres du Drive, avec ceux déjà dans la bibliothèque.
  // PDF : seulement ceux du dossier « Ma bibliothèque » (ses autres PDF sont des papiers). CBR : pas lus par l'app.
  function build(data, books) {
    const root = data.root;
    const folders = new Map();
    const files = [];
    for (const file of data.files || []) {
      if (file.mimeType === 'application/vnd.google-apps.folder') folders.set(file.id, {id: file.id, name: file.name || 'Dossier', parent: file.parents?.[0]});
      else if (BOOK.test(file.name || '')) files.push(file);
    }
    const library = [...folders.values()].find(folder => folder.parent === root && norm(folder.name) === 'ma bibliotheque');
    const chains = new Map();
    function chain(id) {
      if (chains.has(id)) return chains.get(id);
      const path = [];
      let current = id;
      while (current && current !== root && folders.has(current) && path.length < 40) {
        path.unshift(folders.get(current));
        current = folders.get(current).parent;
      }
      const result = current === root ? path : null;
      chains.set(id, result);
      return result;
    }
    const byDrive = new Map();
    const byPrint = new Map();
    for (const book of books || []) {
      if (book?.archive?.id) byDrive.set(book.archive.id, book);
      if (book?.fileFingerprint) byPrint.set(book.fileFingerprint, book);
      if (String(book?.id || '').startsWith('cover-import-')) byPrint.set(book.id.slice(13), book);
    }
    const counts = new Map();
    const items = [];
    for (const file of files) {
      const folder = file.parents?.[0];
      const path = chain(folder);
      if (!path) continue;
      const format = file.name.match(BOOK)[1].toUpperCase();
      if (format === 'PDF' && !(library && path.some(item => item.id === library.id))) continue;
      const book = byDrive.get(file.id) || (file.sha256Checksum && byPrint.get(file.sha256Checksum)) || null;
      const hint = bookDocument.identify(file.name);
      const item = {
        id: file.id, name: file.name, label: file.name.replace(BOOK, '').trim(), format, size: Number(file.size) || 0,
        created: Date.parse(file.createdTime) || 0, folder, path, book, sha: file.sha256Checksum || '', md5: file.md5Checksum || '',
        where: path.at(-1)?.name || 'Mon Drive', series: hint.series && hint.volume ? hint.series : '', volume: Number(hint.volume) || 0,
      };
      item.text = norm([item.label, ...path.map(part => part.name)].join(' '));
      items.push(item);
      for (const part of path) {
        const count = counts.get(part.id) || {total: 0, waiting: 0};
        count.total++;
        if (!book) count.waiting++;
        counts.set(part.id, count);
      }
    }
    return {root, folders, items, counts, waiting: items.filter(item => !item.book).length};
  }

  function attach(stage, {drive, books}) {
    if (!drive?.ready || !stage || stage.dataset.drive != null) return;
    const choice = stage.querySelector('[data-ep-file-choice]');
    const frame = choice?.querySelector('.ep-drop');
    const input = frame?.querySelector('[data-ep-document]');
    if (!frame || !input) return;
    stage.dataset.drive = '';

    // Zone 1 : le cadre habituel ouvre le Drive ; le fichier de l'appareil passe par le lien dessous.
    const title = [...frame.querySelectorAll(':scope > span')].find(span => !span.className && !span.querySelector('*'));
    const art = frame.querySelector('.ep-art-reader');
    const cloud = document.createElement('span');
    cloud.className = 'drv-cloud';
    cloud.innerHTML = CLOUD;
    (art || title || input).after(cloud);
    if (art) art.hidden = true;
    if (title) title.textContent = 'Choisir dans mon Drive';
    const count = document.createElement('span');
    count.className = 'drv-count';
    count.hidden = true;
    (title || cloud).after(count);
    frame.dataset.drive = '';
    frame.setAttribute('role', 'button');
    frame.tabIndex = 0;
    input.tabIndex = -1;
    const deviceLine = document.createElement('p');
    deviceLine.className = 'drv-device-line';
    deviceLine.innerHTML = '<button type="button" class="drv-device cursor-interaction">ou un fichier de cet appareil</button>';
    frame.after(deviceLine);

    let fromDrive = false;
    frame.addEventListener('click', event => {
      if (event.target === input) return;
      event.preventDefault();
      open();
    });
    frame.addEventListener('keydown', event => {
      if (event.target !== frame || (event.key !== 'Enter' && event.key !== ' ')) return;
      event.preventDefault();
      open();
    });
    deviceLine.querySelector('button').addEventListener('click', () => {
      fromDrive = false;
      input.click();
    });
    input.addEventListener('change', () => { fromDrive = false; });
    frame.addEventListener('drop', event => { if (event.isTrusted) fromDrive = false; });
    // « Pas le bon fichier ? » : rouvre le Drive quand le livre venait du Drive.
    stage.addEventListener('click', event => {
      if (!fromDrive || !event.target.closest?.('.ep-other-file button')) return;
      event.preventDefault();
      event.stopPropagation();
      open();
    }, true);

    function showCount(model) {
      const n = model?.waiting || 0;
      count.textContent = n ? `✦ ${plural(n, 'livre pas encore ajouté', 'livres pas encore ajoutés')}` : '';
      count.hidden = !n;
    }
    fetchListing(drive).then(data => { if (stage.isConnected) showCount(build(data, books())); }).catch(() => {});

    // Zone 2 : la feuille « Mon Drive ».
    const state = {tab: 0, folder: null, sort: 'recent', query: '', series: null, done: false};
    try { if (SORTS.some(([key]) => key === localStorage.getItem(SORT_KEY))) state.sort = localStorage.getItem(SORT_KEY); } catch {}
    let layer = null;
    let session = 0;
    let model = null;
    let failed = false;
    let busy = false;
    let inerted = [];

    function open() {
      if (layer) return;
      const mine = ++session;
      state.folder = null;
      state.series = null;
      state.done = false;
      state.query = '';
      layer = document.createElement('div');
      layer.className = 'drv-layer';
      layer.innerHTML = `<div class="drv-shade" data-close></div>
        <section class="drv-sheet" role="dialog" aria-modal="true" aria-labelledby="drv-title" tabindex="-1">
          <div class="drv-head" data-drag>
            <span class="drv-grip" aria-hidden="true"></span>
            <button type="button" class="drv-x cursor-interaction" data-close aria-label="Fermer">×</button>
            <h2 class="drv-title" id="drv-title"><span class="drv-initial">M</span>on Drive</h2>
            <span class="drv-orn" aria-hidden="true"></span>
          </div>
          <div class="drv-seg" role="tablist" aria-label="Parcourir ton Drive">
            <span class="drv-knob" aria-hidden="true"></span>
            <button type="button" role="tab" data-tab="0">Dossiers</button>
            <button type="button" role="tab" data-tab="1">Pas encore ajoutés<span class="drv-n" hidden></span></button>
          </div>
          <div class="drv-body" data-body></div>
        </section>`;
      stage.append(layer);
      inerted = [...stage.children].filter(child => child !== layer && !child.inert);
      for (const child of inerted) child.inert = true;
      const sheet = layer.querySelector('.drv-sheet');
      layer.addEventListener('click', onClick);
      layer.addEventListener('input', onInput);
      window.addEventListener('keydown', onKey, true);
      dragToClose(layer.querySelector('[data-drag]'), sheet);
      setTab(state.tab, false);
      requestAnimationFrame(() => requestAnimationFrame(() => { if (layer && session === mine) layer.dataset.open = ''; }));
      sheet.focus({preventScroll: true});
      render();
      fetchListing(drive).then(data => {
        if (session !== mine) return;
        model = build(data, books());
        failed = false;
        showCount(model);
        if (!busy) render();
      }).catch(() => {
        if (session !== mine) return;
        failed = !model;
        if (!busy) render();
      });
    }

    function close({focus = true} = {}) {
      if (!layer) return;
      session++;
      busy = false;
      const leaving = layer;
      layer = null;
      for (const child of inerted) child.inert = false;
      inerted = [];
      window.removeEventListener('keydown', onKey, true);
      leaving.removeAttribute('data-open');
      leaving.style.pointerEvents = 'none';
      setTimeout(() => leaving.remove(), reduce() ? 0 : 400);
      if (focus) frame.focus({preventScroll: true});
    }

    function dragToClose(handle, sheet) {
      let start = null;
      let moved = 0;
      handle.addEventListener('pointerdown', event => {
        if (event.target.closest('button') || busy) return;
        start = {y: event.clientY, time: performance.now()};
        moved = 0;
        sheet.classList.add('drv-dragging');
        handle.setPointerCapture(event.pointerId);
      });
      handle.addEventListener('pointermove', event => {
        if (!start) return;
        moved = Math.max(0, event.clientY - start.y);
        sheet.style.transform = `translateY(${moved}px)`;
      });
      const release = () => {
        if (!start) return;
        const speed = moved / Math.max(1, performance.now() - start.time);
        start = null;
        sheet.classList.remove('drv-dragging');
        sheet.style.transform = '';
        if (moved > 90 || speed > 0.6) close();
      };
      handle.addEventListener('pointerup', release);
      handle.addEventListener('pointercancel', release);
    }

    function setTab(tab, draw = true) {
      state.tab = tab;
      holdHeight(false);
      const sheet = layer.querySelector('.drv-sheet');
      sheet.querySelector('.drv-knob').style.transform = `translateX(${tab * 100}%)`;
      for (const button of sheet.querySelectorAll('[data-tab]')) {
        const on = Number(button.dataset.tab) === tab;
        button.classList.toggle('on', on);
        button.setAttribute('aria-selected', String(on));
      }
      if (draw) render();
    }

    // La hauteur suit le contenu : elle glisse de l'ancienne à la nouvelle au lieu de sauter.
    function resize(change) {
      const sheet = layer?.querySelector('.drv-sheet');
      if (!sheet) return change();
      const from = sheet.getBoundingClientRect().height;
      sheet.style.height = '';
      change();
      const to = sheet.getBoundingClientRect().height;
      if (reduce() || Math.abs(to - from) < 2 || !layer.hasAttribute('data-open')) return;
      sheet.style.transition = 'none';
      sheet.style.height = from + 'px';
      sheet.getBoundingClientRect();
      sheet.style.transition = '';
      sheet.style.height = to + 'px';
      clearTimeout(sheet.resizing);
      sheet.resizing = setTimeout(() => { sheet.style.height = ''; }, 320);
    }
    // Pendant une recherche, le volet ne rapetisse pas à chaque lettre.
    function holdHeight(on) {
      const sheet = layer?.querySelector('.drv-sheet');
      if (sheet) sheet.style.minBlockSize = on ? sheet.getBoundingClientRect().height + 'px' : '';
    }

    function render() {
      if (!layer) return;
      resize(draw);
    }
    function draw() {
      const body = layer.querySelector('[data-body]');
      const n = layer.querySelector('.drv-n');
      if (model) {
        n.textContent = String(model.waiting);
        n.hidden = !model.waiting;
      }
      if (!model) {
        body.innerHTML = failed
          ? '<div class="drv-empty"><p>Ton Google Drive ne répond pas pour le moment.</p><button type="button" class="drv-link cursor-interaction" data-reload>Réessayer</button></div>'
          : '<p class="drv-wait" role="status">Je regarde ton Drive…</p>';
        return;
      }
      body.innerHTML = state.tab === 0 ? folderView() : waitingView();
      body.scrollTop = 0;
      keepFocus();
    }
    // Le bouton touché a pu disparaître avec la liste : la feuille garde le focus.
    function keepFocus() {
      if (layer && !layer.contains(document.activeElement)) layer.querySelector('.drv-sheet').focus({preventScroll: true});
    }

    function fileRow(item, showWhere = true) {
      return `<button type="button" class="drv-row" data-file="${esc(item.id)}" aria-label="Ajouter ${esc(item.label)}">
        <span class="drv-prog" aria-hidden="true"></span><span class="drv-tile" aria-hidden="true">${item.format}</span>
        <span class="drv-text"><b>${esc(item.label)}</b><i data-sub>${showWhere ? esc(item.where) + ' · ' : ''}${mo(item.size)}</i></span>
        <span class="drv-tag" aria-hidden="true">＋</span></button>`;
    }
    function doneRow(item) {
      const book = item.book;
      const cover = typeof book.coverData === 'string' && /^(data:image\/|blob:|https?:)/.test(book.coverData)
        ? `<img src="${esc(book.coverData)}" alt="" loading="lazy" decoding="async">` : '';
      return `<div class="drv-row drv-in"><span class="drv-thumb" aria-hidden="true">${cover}</span>
        <span class="drv-text"><b>${esc(book.title || item.label)}</b><i>${esc(book.author || item.where)}</i></span>
        <span class="drv-tag">✓ Déjà là</span></div>`;
    }

    // Zone 3 : l'onglet Dossiers, les livres à ajouter d'abord.
    function folderView() {
      const here = state.folder && model.folders.has(state.folder) ? state.folder : model.root;
      let html = '';
      if (here !== model.root) {
        const folder = model.folders.get(here);
        const parent = folder.parent;
        const parentName = parent === model.root ? 'Mon Drive' : model.folders.get(parent)?.name || 'Mon Drive';
        html += `<div class="drv-nav"><button type="button" class="drv-back cursor-interaction" data-folder="${esc(parent)}">‹ ${esc(parentName)}</button></div>
          <p class="drv-here">${esc(folder.name)}</p>`;
      }
      const inside = [...model.folders.values()].filter(folder => folder.parent === here && model.counts.get(folder.id)?.total)
        .sort((a, b) => order.compare(a.name, b.name));
      for (const folder of inside) {
        const {total, waiting} = model.counts.get(folder.id);
        html += `<button type="button" class="drv-row" data-folder="${esc(folder.id)}">${FOLDER}
          <span class="drv-text"><b>${esc(folder.name)}</b><i>${plural(total, 'fichier', 'fichiers')}</i></span>
          ${waiting ? `<span class="drv-new">✦ ${waiting} à ajouter</span>` : '<span class="drv-tag" aria-hidden="true">›</span>'}</button>`;
      }
      const files = model.items.filter(item => item.folder === here).sort((a, b) => order.compare(a.label, b.label));
      const waiting = files.filter(item => !item.book);
      const done = files.filter(item => item.book);
      if (waiting.length) html += `<p class="drv-sec">À ajouter · ${waiting.length}</p>` + waiting.map(item => fileRow(item, false)).join('');
      if (done.length) {
        html += `<button type="button" class="drv-fold cursor-interaction" data-fold aria-expanded="${state.done}">
          <span class="drv-check" aria-hidden="true">✓</span><span>${plural(done.length, 'livre déjà dans ta bibliothèque', 'livres déjà dans ta bibliothèque')}</span>
          <span aria-hidden="true">${state.done ? '⌃' : '⌄'}</span></button>`;
        if (state.done) html += done.map(doneRow).join('');
      }
      if (!inside.length && !files.length) html += '<p class="drv-empty">Aucun livre dans ce dossier.</p>';
      return html;
    }

    // Zone 4 : l'onglet « Pas encore ajoutés », avec la recherche et le menu Trier.
    function waitingView() {
      if (!model.waiting) return '<p class="drv-empty">Tous les livres de ton Drive sont déjà dans ta bibliothèque.</p>';
      const label = SORTS.find(([key]) => key === state.sort)[1];
      return `<div class="drv-srow">
          <label class="drv-search"><span aria-hidden="true">⌕</span><input type="search" data-query placeholder="Rechercher" value="${esc(state.query)}" aria-label="Rechercher dans ton Drive" autocomplete="off"></label>
          <button type="button" class="drv-sort cursor-interaction" data-sort aria-haspopup="true" aria-expanded="false">⇅ ${label}</button>
        </div><div data-list>${waitingList()}</div>`;
    }
    function waitingList() {
      const wanted = norm(state.query);
      const list = model.items.filter(item => !item.book && (!wanted || item.text.includes(wanted)));
      if (!list.length) return '<p class="drv-empty">Aucun fichier ne correspond.</p>';
      const seriesKey = item => item.series ? norm(item.series) + '|' + item.folder : '';
      const sizes = new Map();
      for (const item of list) if (seriesKey(item)) sizes.set(seriesKey(item), (sizes.get(seriesKey(item)) || 0) + 1);
      const grouped = item => sizes.get(seriesKey(item)) > 1;
      // Une série forme une seule ligne qu'on ouvre, rangée à la place de son tome le plus récent.
      function units(items) {
        const seen = new Set();
        const result = [];
        for (const item of items) {
          if (!grouped(item)) { result.push({item}); continue; }
          const key = seriesKey(item);
          if (seen.has(key)) continue;
          seen.add(key);
          result.push({key, item, tomes: list.filter(other => seriesKey(other) === key).sort((a, b) => a.volume - b.volume || order.compare(a.label, b.label))});
        }
        return result;
      }
      const unitHtml = (unit, showWhere = true) => unit.tomes ? seriesRow(unit, showWhere) : fileRow(unit.item, showWhere);
      let html = '';
      if (state.sort === 'recent') {
        let day = '';
        for (const unit of units([...list].sort((a, b) => b.created - a.created))) {
          const label = dayLabel(unit.item.created);
          if (label !== day) { html += `<p class="drv-day">${esc(label)}</p>`; day = label; }
          html += unitHtml(unit);
        }
      } else if (state.sort === 'folder') {
        const places = new Map();
        for (const item of list) {
          const place = item.path.slice(-2).map(part => part.name).join(' › ') || 'Mon Drive';
          if (!places.has(place)) places.set(place, {path: item.path.map(part => part.name).join('/'), items: []});
          places.get(place).items.push(item);
        }
        for (const [place, group] of [...places].sort((a, b) => order.compare(a[1].path, b[1].path))) {
          html += `<p class="drv-sec drv-sec-place"><span>${esc(place)}</span><span>${group.items.length}</span></p>`;
          html += units(group.items.sort((a, b) => order.compare(a.label, b.label))).map(unit => unitHtml(unit, false)).join('');
        }
      } else {
        const sorted = units(list).sort((a, b) => order.compare(a.tomes ? a.item.series : a.item.label, b.tomes ? b.item.series : b.item.label));
        let letter = '';
        for (const unit of sorted) {
          const first = norm(unit.tomes ? unit.item.series : unit.item.label).match(/[a-z]/)?.[0]?.toUpperCase() || '#';
          if (first !== letter) { html += `<p class="drv-letter">${first}</p>`; letter = first; }
          html += unitHtml(unit);
        }
      }
      return html;
    }
    function seriesRow(unit, showWhere) {
      const open = state.series === unit.key;
      const formats = [...new Set(unit.tomes.map(item => item.format))].join(' ');
      return `<div class="drv-ser"><button type="button" class="drv-row" data-series="${esc(unit.key)}" aria-expanded="${open}">
          <span class="drv-tile" aria-hidden="true">${formats}</span>
          <span class="drv-text"><b>${esc(unit.item.series)}</b><i>${showWhere ? esc(unit.item.where) + ' · ' : ''}${plural(unit.tomes.length, 'tome', 'tomes')}</i></span>
          <span class="drv-tag" aria-hidden="true">${open ? '⌃' : '⌄'}</span></button>${open ? unit.tomes.map(item => fileRow(item, false)).join('') : ''}</div>`;
    }

    function drawList() {
      const list = layer?.querySelector('[data-list]');
      if (list) resize(() => { list.innerHTML = waitingList(); });
    }
    function closeMenu() {
      const menu = layer?.querySelector('.drv-pop');
      if (!menu) return false;
      menu.remove();
      layer.querySelector('[data-sort]')?.setAttribute('aria-expanded', 'false');
      return true;
    }
    function toggleMenu(button) {
      if (closeMenu()) return;
      const menu = document.createElement('div');
      menu.className = 'drv-pop';
      menu.setAttribute('role', 'menu');
      menu.innerHTML = SORTS.map(([key, label]) =>
        `<button type="button" role="menuitemradio" aria-checked="${key === state.sort}" data-sort-by="${key}">${label}<span aria-hidden="true">${key === state.sort ? '✓' : ''}</span></button>`).join('');
      button.after(menu);
      button.setAttribute('aria-expanded', 'true');
      menu.querySelector('[aria-checked="true"]')?.focus({preventScroll: true});
    }

    function onClick(event) {
      const target = event.target.closest('button, [data-close]');
      if (!event.target.closest('.drv-pop, [data-sort]')) closeMenu();
      if (!target || !layer) return;
      if (target.matches('[data-close]')) return close();
      if (busy) {
        return;
      }
      if (target.matches('[data-tab]')) return setTab(Number(target.dataset.tab));
      if (target.matches('[data-reload]')) {
        failed = false;
        render();
        const mine = session;
        return fetchListing(drive, true).then(data => {
          if (session !== mine) return;
          model = build(data, books());
          showCount(model);
          render();
        }).catch(() => { if (session === mine) { failed = true; render(); } });
      }
      if (target.matches('[data-folder]')) {
        state.folder = target.dataset.folder;
        state.done = false;
        return render();
      }
      if (target.matches('[data-fold]')) {
        state.done = !state.done;
        const body = layer.querySelector('[data-body]');
        const top = body.scrollTop;
        render();
        body.scrollTop = top;
        return;
      }
      if (target.matches('[data-series]')) {
        state.series = state.series === target.dataset.series ? null : target.dataset.series;
        const body = layer.querySelector('[data-body]');
        const top = body.scrollTop;
        drawList();
        body.scrollTop = top;
        keepFocus();
        return;
      }
      if (target.matches('[data-sort]')) return toggleMenu(target);
      if (target.matches('[data-sort-by]')) {
        state.sort = target.dataset.sortBy;
        state.series = null;
        try { localStorage.setItem(SORT_KEY, state.sort); } catch {}
        closeMenu();
        layer.querySelector('[data-sort]').textContent = '⇅ ' + SORTS.find(([key]) => key === state.sort)[1];
        drawList();
        layer.querySelector('[data-body]').scrollTop = 0;
        return;
      }
      if (target.matches('[data-file]')) {
        const item = model.items.find(entry => entry.id === target.dataset.file);
        if (item && !item.book) pick(item, target);
      }
    }
    function onInput(event) {
      if (!event.target.matches('[data-query]')) return;
      holdHeight(Boolean(event.target.value));
      state.query = event.target.value;
      state.series = null;
      drawList();
    }
    function onKey(event) {
      if (event.key !== 'Escape' || !layer) return;
      // Échap ferme d'abord le menu, puis la feuille, sans fermer la page « Ajouter un livre ».
      event.preventDefault();
      event.stopPropagation();
      if (!closeMenu()) close();
    }

    // Zone 5 : la ligne touchée se remplit pendant que l'app lit le fichier, puis la feuille descend.
    async function pick(item, row) {
      const mine = session;
      busy = true;
      layer.dataset.busy = '';
      row.dataset.active = '';
      row.removeAttribute('data-failed');
      const lazy = item.format !== 'EPUB' && item.size > bookDocument.singleUploadBytes;
      const sub = row.querySelector('[data-sub]');
      const tag = row.querySelector('.drv-tag');
      const fill = row.querySelector('.drv-prog');
      const before = sub.textContent;
      sub.textContent = lazy ? 'Je lis le début du fichier…' : 'Je récupère ton livre…';
      row.setAttribute('aria-label', `${item.label} : ${sub.textContent}`);
      let shown = 0;
      const progress = (received, total) => {
        if (session !== mine) return;
        const part = total > 0 ? Math.min(1, received / total) : 0;
        if (part < shown) return;
        shown = part;
        fill.style.transform = `scaleX(${part})`;
        tag.textContent = Math.floor(part * 100) + ' %';
      };
      progress(0, 1);
      const archive = {lieu: 'google-drive', id: item.id, nom: item.name, taille: item.size, le: Date.now()};
      try {
        let file;
        if (lazy) {
          // Gros manga : les premières pages et la table du fichier suffisent pour le reconnaître.
          ({file} = await drive.file(archive));
          const steps = [[Math.max(0, item.size - MiB), item.size], ...[0, 1, 2, 3].map(i => [i * MiB, Math.min(item.size, (i + 1) * MiB)])]
            .filter(([start, end]) => end > start);
          for (let k = 0; k < steps.length; k++) {
            await file.readBytes(...steps[k]);
            progress(k + 1, steps.length);
          }
          file.name = item.name;
        } else {
          const {file: blob} = await drive.file(archive, {onProgress: progress, whole: item.format === 'EPUB'});
          file = new File([blob], item.name, {type: blob.type, lastModified: item.created || Date.now()});
        }
        file.driveArchive = archive;
        if (item.sha || lazy) file.knownFingerprint = item.sha || 'drive-' + (item.md5 || item.id);
        if (session !== mine) return;
        progress(1, 1);
        await new Promise(resolve => setTimeout(resolve, reduce() ? 0 : 260));
        if (session !== mine) return;
        close({focus: false});
        fromDrive = true;
        const drop = new Event('drop', {cancelable: true});
        Object.defineProperty(drop, 'dataTransfer', {value: {files: [file]}});
        frame.dispatchEvent(drop);
      } catch (error) {
        if (session !== mine || !layer) return;
        busy = false;
        delete layer.dataset.busy;
        delete row.dataset.active;
        row.dataset.failed = '';
        fill.style.transform = 'scaleX(0)';
        sub.textContent = error?.status === 404 ? 'Ce fichier n’est plus dans ton Google Drive.' : 'Ton Google Drive ne répond pas pour le moment.';
        tag.textContent = 'Réessayer';
        row.setAttribute('aria-label', `${item.label} : ${sub.textContent} Réessayer`);
        row.dataset.before = before;
      }
    }
  }

  globalThis.ElpDriveAjout = {attach};
})();
