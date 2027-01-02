// Ajouter un livre audio (validé zone par zone le 1er janvier 2027) : le bouton Drive à deux nuages, les couvertures carrées de la
// liste, « C'est bien ce livre ? », le choix dans « Ma bibliothèque », et la fiche d'un livre qui n'y est pas encore.
// Le volet « Mon Drive » reste dans drive-ajout.js, la description d'un fichier audio dans audio-livre.js.
(root => {
  const L = root.ElpAudioLivre, Zip = root.ElpAudioZip;
  const nb = '\u00a0';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const norm = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const order = new Intl.Collator('fr', {numeric: true, sensitivity: 'base'});
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CASQUE = () => root.ElpEcouteAilleurs?.CASQUE || '';
  const HEADSET = 'M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3';
  const STAR = '<svg class="au-star" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 2Q53 45 98 50 53 55 50 98 47 55 2 50 47 45 50 2z"/></svg>';
  const picture = url => typeof url === 'string' && /^(data:image\/|blob:|https?:)/.test(url) ? url : '';
  const novels = books => (books || []).filter(book => book && !root.ElpMangaSerie?.isManga?.(book) && !(Number(book.scanChapter) > 0) && !/^cb[zr]$/i.test(book.format || ''));
  const sagaOf = book => String(book.saga || book.series || '').trim();
  const line = book => [book.author, [sagaOf(book), String(book.volume ?? '').trim() && 'tome' + nb + String(book.volume).replace('.', ',')].filter(Boolean).join(', ')].filter(Boolean).join(' · ');
  const state = book => book.status === 'Terminé' || book.status === 'Lu' ? 'Lu' : book.status === 'En cours' ? 'En cours' : 'À lire';

  // ---------- Quel livre est-ce ? ----------
  // Le nom du fichier et ce qu'il dit de lui (titre, autrice) contre ses fiches. Deux indices au moins, et un seul livre en tête.
  function match({name, infos = {}}, books) {
    const text = ` ${norm([String(name).replace(/\.[a-z0-9]{2,4}$/i, ''), infos.album, infos.title, infos.author].join(' '))} `;
    const tome = / (?:t|tome|vol|volume|livre) ?0*(\d{1,3}(?: \d)?) /.exec(text.replace(/ t0*(\d{1,3}) /, ' t $1 '))?.[1]?.replace(' ', '.');
    const has = words => words && text.includes(` ${words} `);
    let best = null, tie = false;
    for (const book of novels(books)) {
      const names = norm(book.author).split(' ').filter(word => word.length > 2), saga = norm(sagaOf(book)), title = norm(book.title), number = String(book.volume ?? '').trim().replace(',', '.').replace(/^0+(?=\d)/, '');
      let score = names.length && names.every(word => has(word)) ? 2 : 0;
      if (has(saga)) score += tome && number === tome ? 3 : 1;
      if (tome && number && number !== tome && has(saga)) score -= 4;
      if (title.length > 1 && has(title)) score += title === saga ? 1 : 1 + Math.min(2, title.length / 8);
      if (score < 3) continue;
      if (!best || score > best.score) { best = {book, score}; tie = false; } else if (score === best.score) tie = true;
    }
    return best && !tie ? best.book : null;
  }
  async function examine(item, drive, onStep) {
    const archive = {lieu: 'google-drive', id: item.id, nom: item.name, taille: item.size, le: Date.now(), ...(item.parts ? {dossier: true} : {})};
    const found = item.parts ? await L.examineFolder(item.parts, part => drive.sound({lieu: 'google-drive', id: part.id, taille: part.size}), {onStep}) : await L.examine(drive.sound(archive), item.name, {onStep});
    const refuse = said => { throw Object.assign(Error(said), {said}); };
    if (found.locked) refuse('Ce livre est verrouillé : il ne s’ouvre que dans l’appli qui l’a vendu.');
    if (found.empty || !found.tracks.length) refuse('Je ne trouve aucune piste audio dans ce fichier.');
    return {archive, infos: found.infos, audio: L.describe(archive, found, item.name), name: item.name, guess: item.guess || null};
  }
  // Qui lit : seulement si le fichier le dit, et si ce n'est pas l'autrice.
  const voices = ({infos}) => String(infos?.voice || '').split(/\s*[,;&/]\s*|\s+et\s+/).map(name => name.trim()).filter(name => name && norm(name) !== norm(infos.author)).slice(0, 4);

  // « Océane Ghanem - Unfair T1 - The Moon » : l'autrice, la saga et son tome, le titre. Les infos du fichier complètent.
  function describe({name, infos}) {
    const stem = String(name).replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_]+/g, ' ').trim(), parts = stem.split(/\s+[-–—]\s+/).map(part => part.trim()).filter(Boolean);
    const at = parts.findIndex(part => /^(.*?\p{L}.*?)\s+(?:t|tome|vol(?:ume)?)\.?\s*0*\d{1,3}$/iu.test(part)), saga = at >= 0 ? /^(.*?)\s+(?:t|tome|vol(?:ume)?)\.?\s*0*(\d{1,3})$/iu.exec(parts[at]) : null;
    const rest = parts.filter((_, n) => n !== at), author = infos.author || (rest.length > 1 ? rest[0] : ''), titles = rest.filter(part => norm(part) !== norm(author));
    return {title: titles.at(-1) || infos.album || infos.title || (saga ? `${saga[1]} ${saga[2]}` : stem), author: rest.find(part => norm(part) === norm(author)) || author, series: saga?.[1] || '', volume: saga?.[2] || '', subjects: []};
  }

  // ---------- Le bouton et les lignes de « Mon Drive » ----------
  function dressButton(cloud) {
    const pair = document.createElement('span');
    pair.className = 'au-clouds';
    cloud.before(pair);
    pair.append(cloud);
    pair.insertAdjacentHTML('beforeend', STAR);
    const second = cloud.cloneNode(true), art = second.querySelector('svg');
    for (const shape of [...art.children].slice(1)) shape.remove();
    art.insertAdjacentHTML('beforeend', `<g transform="translate(16.6 15.6) scale(.53)"><path vector-effect="non-scaling-stroke" d="${HEADSET}"/></g>`);
    pair.append(second);
  }
  const SHELF = 'elp-drive-vignettes';
  let thumbs = {};
  try { thumbs = JSON.parse(localStorage.getItem(SHELF)) || {}; } catch (error) { /* rien de gardé */ }
  const waiting = new Map();
  let running = 0;
  function tile(item, drive) {
    const badge = item.audio ? `<b>${CASQUE()}</b>` : '';
    const cover = picture(item.audio ? item.guess?.coverData : thumbs[item.id]);
    if (cover) return `<span class="au-square" aria-hidden="true"><img src="${esc(cover)}" alt="" loading="lazy" decoding="async">${badge}</span>`;
    if (item.audio) return `<span class="au-square au-bare" aria-hidden="true">${CASQUE()}</span>`;
    if (item.format !== 'EPUB' || thumbs[item.id] === '') return `<span class="au-square au-bare" aria-hidden="true"><i>${esc(item.format)}</i></span>`;
    waiting.set(item.id, {item, drive});
    requestAnimationFrame(watch);
    return `<span class="au-square au-bare" aria-hidden="true" data-au-cover="${esc(item.id)}"><i>EPUB</i></span>`;
  }
  // La couverture d'un EPUB pas encore ajouté est lue dans son fichier, par petits morceaux, quand sa ligne est à l'écran.
  const seen = root.IntersectionObserver ? new IntersectionObserver(entries => { for (const entry of entries) if (entry.isIntersecting) { seen.unobserve(entry.target); queue.push(entry.target); void next(); } }, {rootMargin: '60px'}) : null;
  const queue = [];
  const watch = () => { for (const node of document.querySelectorAll('[data-au-cover]:not([data-seen])')) { node.dataset.seen = ''; seen?.observe(node); } };
  async function next() {
    if (running >= 2) return;
    const node = queue.shift(), job = node && waiting.get(node.dataset.auCover);
    if (!node) return;
    running++;
    try {
      if (job && node.isConnected) {
        const {item, drive} = job;
        thumbs[item.id] ??= await epubCover(drive.sound({lieu: 'google-drive', id: item.id, taille: item.size})).catch(error => error?.status ? undefined : '');
        const keys = Object.keys(thumbs);
        for (const key of keys.slice(0, Math.max(0, keys.length - 80))) delete thumbs[key];
        try { localStorage.setItem(SHELF, JSON.stringify(thumbs)); } catch (error) { /* plus de place */ }
        if (thumbs[item.id] && node.isConnected) { const image = new Image(); image.alt = ''; image.src = thumbs[item.id]; node.classList.remove('au-bare'); node.replaceChildren(image); }
      }
    } finally { running--; void next(); }
  }
  async function epubCover(source) {
    const inside = await Zip.open(source), files = [...inside.images, ...inside.others], text = async entry => entry ? (await Zip.track(source, entry)).text() : '';
    const packagePath = /full-path\s*=\s*["']([^"']+)/.exec(await text(files.find(one => one.path === 'META-INF/container.xml')))?.[1];
    const book = await text(files.find(one => one.path === packagePath)), items = [...book.matchAll(/<(?:\w+:)?item\b[^>]*>/gi)].map(([tag]) => tag), read = (tag, name) => new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)`, 'i').exec(tag || '')?.[1] || '';
    const meta = [...book.matchAll(/<(?:\w+:)?meta\b[^>]*>/gi)].map(([tag]) => tag).find(tag => read(tag, 'name') === 'cover');
    const href = read(items.find(tag => /\bcover-image\b/.test(read(tag, 'properties'))) || items.find(tag => meta && read(tag, 'id') === read(meta, 'content')), 'href');
    const path = href && decodeURIComponent(new URL(href, 'https://a/' + packagePath).pathname.slice(1));
    const entry = inside.images.find(one => one.path === path) || inside.images.find(one => /cover|couv/i.test(one.name)) || inside.images.sort((a, b) => b.size - a.size)[0];
    if (!entry || entry.packed > 4 * 1024 * 1024) return '';
    return square(await Zip.track(source, entry), 120);
  }
  async function square(blob, size) {
    const image = await createImageBitmap(blob), side = Math.min(image.width, image.height), canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) * .4, side, side, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', .8);
  }

  // ---------- « C'est bien ce livre ? » ----------
  const size = bytes => bytes >= 1000 * 1048576 ? `${new Intl.NumberFormat('fr', {maximumFractionDigits: 1}).format(bytes / 1073741824)}${nb}Go` : `${Math.max(1, Math.round(bytes / 1048576))}${nb}Mo`;
  // stage : la page d'ajout ; books() ; link(livre, trouvé) relie et ouvre sa fiche ; create(trouvé) prépare une nouvelle fiche.
  function mount(stage, {books, link, create, ask}) {
    const choice = stage.querySelector('[data-ep-file-choice]'), frame = choice?.querySelector('.ep-drop');
    if (!frame) return;
    let found = null, panel = null;
    frame.addEventListener('elp-audio', event => show(event.detail, event.detail.guess || match(event.detail, books())));
    function hide() { panel?.remove(); panel = null; choice.hidden = false; ask(''); }
    function show(next, book) {
      found = next;
      panel?.remove();
      panel = document.createElement('div');
      panel.className = 'au-panel';
      const {infos, audio, archive} = found, count = L.chapters(audio).length, cover = picture(book?.coverData);
      const title = book ? book.title : infos.album || infos.title || archive.nom.replace(/\.[a-z0-9]{2,4}$/i, ''), chip = book ? state(book) + (book.audio ? ' · a déjà un audio' : '') : '';
      panel.innerHTML = `<span class="au-square au-big${cover ? '' : ' au-bare'}" aria-hidden="true">${cover ? `<img src="${esc(cover)}" alt=""><b>${CASQUE()}</b>` : CASQUE()}</span>
        <div class="au-who"><p class="au-title">${esc(title)}</p><p class="au-line">${esc(book ? line(book) : infos.author || '')}</p>${chip ? `<span class="au-chip">${esc(chip)}</span>` : ''}</div>
        <div class="au-facts"><span><b>${esc(root.ElpPageEcoute.words.hours(audio.seconds))}</b>d’écoute</span><span><b>${count}</b>${count > 1 ? 'chapitres' : 'chapitre'}</span><span><b>${esc(size(archive.taille))}</b>dans ton Drive</span></div>
        <div class="au-buttons"><button type="button" class="ep-twin-button is-main cursor-interaction" data-au="yes">${book ? 'Oui, c’est lui' : 'Choisir dans ma bibliothèque'}</button><button type="button" class="ep-twin-button cursor-interaction" data-au="no">${book ? 'Un autre livre' : 'Créer sa fiche'}</button></div>
        <p class="ep-message" role="status" hidden></p>
        <p class="ep-other-file">Pas le bon fichier ? <button type="button" class="cursor-interaction" data-au="file">Choisir un autre fichier</button></p>`;
      choice.hidden = true;
      choice.after(panel);
      ask(book ? 'C’est bien ce livre ?' : 'À quel livre relier cet audio ?');
      const [yes, no] = panel.querySelectorAll('.au-buttons button'), message = panel.querySelector('.ep-message');
      panel.addEventListener('click', async event => {
        const name = event.target.closest('[data-au]')?.dataset.au;
        if (name === 'file') { hide(); frame.click(); return; }
        if (name === 'no' && !book) { start(); return; }
        if (name === 'no' || name === 'yes' && !book) { library(book); return; }
        if (name !== 'yes') return;
        yes.disabled = no.disabled = true;
        yes.textContent = 'Je relie l’audio…';
        try { await link(book, found); } catch (error) {
          yes.disabled = no.disabled = false;
          yes.textContent = 'Oui, c’est lui';
          message.textContent = 'L’audio n’a pas pu être relié. Réessaie.';
          message.hidden = false;
        }
      });
      window.scrollTo({top: 0, behavior: 'instant'});
      if (!calm()) panel.animate([{opacity: 0, transform: 'translateY(12px)'}, {opacity: 1, transform: 'none'}], {duration: 320, easing: 'cubic-bezier(.23,1,.32,1)'});
      yes.focus({preventScroll: true});
    }
    const start = () => { const next = found; hide(); create(next); };

    // ---------- Choisir dans « Ma bibliothèque » ----------
    function library(current) {
      const layer = document.createElement('div'), all = novels(books()).sort((a, b) => order.compare(a.title || '', b.title || ''));
      const {infos, archive} = found, text = ` ${norm([archive.nom, infos.author, infos.album].join(' '))} `;
      // Même autrice, même saga que le fichier ou que le livre proposé : ils passent devant.
      const kin = book => { const names = norm(book.author).split(' ').filter(word => word.length > 2), saga = norm(sagaOf(book)); return names.length && names.every(word => text.includes(` ${word} `)) || saga && (text.includes(` ${saga} `) || current && saga === norm(sagaOf(current))) || current && book.author && norm(book.author) === norm(current.author); };
      const near = all.filter(book => book !== current && kin(book)).slice(0, 8);
      layer.className = 'drv-layer au-layer';
      layer.innerHTML = `<div class="drv-shade" data-close></div><section class="drv-sheet" role="dialog" aria-modal="true" aria-labelledby="au-library" tabindex="-1">
        <div class="drv-head"><span class="drv-grip" aria-hidden="true"></span><button type="button" class="drv-x cursor-interaction" data-close aria-label="Fermer">×</button><h2 class="drv-title" id="au-library"><span class="drv-initial">M</span>a bibliothèque</h2><span class="drv-orn" aria-hidden="true"></span></div>
        <div class="drv-body"><p class="au-ask">À quel livre relier cet audio ?</p><div class="drv-srow"><label class="drv-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="Un titre, une autrice, une saga" aria-label="Rechercher dans ta bibliothèque" autocomplete="off"></label></div><div data-results></div></div></section>`;
      stage.append(layer);
      const others = [...stage.children].filter(child => child !== layer && !child.inert), sheet = layer.querySelector('.drv-sheet'), body = layer.querySelector('.drv-body'), results = layer.querySelector('[data-results]'), input = layer.querySelector('input');
      for (const child of others) child.inert = true;
      const card = book => `<button type="button" class="au-book cursor-interaction" data-id="${esc(book.id)}">${picture(book.coverData) ? `<img src="${esc(book.coverData)}" alt="" loading="lazy" decoding="async">` : '<span class="au-blank"></span>'}<b>${esc(book.title)}</b><i>${esc([sagaOf(book), String(book.volume ?? '').trim() && 'Tome' + nb + String(book.volume).replace('.', ',')].filter(Boolean).join(nb + '· ') || book.author || '')}</i></button>`;
      const group = (title, list) => list.length ? `<p class="au-section">${title}</p><div class="au-grid">${list.map(card).join('')}</div>` : '';
      function draw() {
        const wanted = norm(input.value), list = wanted ? all.filter(book => ` ${norm([book.title, book.author, sagaOf(book)].join(' '))} `.includes(wanted)) : [];
        results.innerHTML = !wanted ? group('Peut-être un de ceux-là', near) + group('Toute ta bibliothèque', all)
          : list.length ? `<div class="au-grid au-found">${list.map(card).join('')}</div>`
          : `<div class="au-none">${STAR}<p>«${nb}${esc(input.value.trim())}${nb}» n’est pas encore dans ta bibliothèque.</p><button type="button" class="ep-twin-button is-main cursor-interaction" data-create>Créer sa fiche</button></div>`;
      }
      // La hauteur ne saute pas pendant la recherche.
      input.addEventListener('input', () => { sheet.style.minBlockSize = sheet.getBoundingClientRect().height + 'px'; draw(); body.scrollTop = 0; });
      const close = () => {
        window.removeEventListener('keydown', key, true);
        for (const child of others) child.inert = false;
        layer.removeAttribute('data-open'); layer.style.pointerEvents = 'none';
        setTimeout(() => layer.remove(), calm() ? 0 : 400);
      };
      const key = event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); } };
      window.addEventListener('keydown', key, true);
      layer.addEventListener('click', event => {
        if (event.target.closest('[data-close]')) { close(); panel?.querySelector('[data-au=no]')?.focus({preventScroll: true}); return; }
        if (event.target.closest('[data-create]')) { close(); start(); return; }
        const book = all.find(one => one.id === event.target.closest('[data-id]')?.dataset.id);
        if (book) { close(); show(found, book); }
      });
      pull(layer.querySelector('.drv-head'), sheet, close);
      draw();
      requestAnimationFrame(() => requestAnimationFrame(() => { layer.dataset.open = ''; }));
      sheet.focus({preventScroll: true});
    }
  }
  // Tirer le volet vers le bas le ferme, comme « Mon Drive ».
  function pull(handle, sheet, close) {
    let from = null, moved = 0;
    handle.addEventListener('pointerdown', event => { if (event.target.closest('button')) return; from = {y: event.clientY, time: performance.now()}; moved = 0; sheet.classList.add('drv-dragging'); handle.setPointerCapture(event.pointerId); });
    handle.addEventListener('pointermove', event => { if (!from) return; moved = Math.max(0, event.clientY - from.y); sheet.style.transform = `translateY(${moved}px)`; });
    const release = () => { if (!from) return; const speed = moved / Math.max(1, performance.now() - from.time); from = null; sheet.classList.remove('drv-dragging'); sheet.style.transform = ''; if (moved > 90 || speed > .6) close(); };
    handle.addEventListener('pointerup', release);
    handle.addEventListener('pointercancel', release);
  }
  root.ElpAjoutAudio = {match, examine, describe, voices, dressButton, tile, mount};
})(globalThis);
