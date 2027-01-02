// « Écouter » dans toute l'app : la page d'écoute, la barre de l'accueil quand le livre a sa voix, et le petit rond qui suit ailleurs
// (validés le 1er janvier 2027). Le son est dans lecteur-audio.js, la page dans page-ecoute.js, la liseuse dans ecouter-liseuse.js.
(root => {
  const V = root.ElpLecteur, L = root.ElpAudioLivre, {ICONS, words, esc} = root.ElpPageEcoute;
  // Laissé en pause sur une autre page, le petit rond s'en va tout seul.
  const LEAVES = 3 * 60 * 1000;
  const icon = (name, kind = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" class="${kind}">${ICONS[name]}</svg>`;
  const shape = (name, kind) => `<span class="el-i" data-i="${name}">${icon(name, kind)}</span>`;
  const mode = (button, name, label) => { for (const node of button.querySelectorAll('.el-i')) node.classList.toggle('on', node.dataset.i === name); if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label); };
  let host = null, pill = null, parts = null, mini = false, leaves = 0, gone = true, lastY = 0, wasHome = false;
  const way = new Map();      // la dernière façon, depuis l'ouverture de l'app : 'voix' ou 'texte'

  // ---------- Où elle en est dans un livre, même sans l'avoir ouvert ----------
  function standing(book) {
    const open = V.id === book.id && V.sound, sound = open ? V.sound : book.audio, list = open ? V.list : L.chapters(sound), place = open ? V.place : V.resumeAt(book);
    const one = list[L.chapterAt(list, place)], spent = Math.max(0, Math.min(one.seconds, place.s - one.from));
    return {one, part: spent / one.seconds, left: one.seconds - spent, whole: L.seconds(sound) - L.elapsed(sound, place), total: L.seconds(sound)};
  }
  const readable = book => host.canRead(book);
  const facing = book => readable(book) && (way.get(book.id) ?? (V.lastHeard(book) ? 'voix' : 'texte')) === 'texte' ? 'texte' : 'voix';

  // ---------- La barre et le rond ----------
  function build() {
    pill = document.createElement('div');
    pill.className = 'el-pill el-still';
    pill.setAttribute('role', 'group');
    pill.setAttribute('aria-label', 'Ton livre en cours');
    pill.hidden = true;
    pill.innerHTML = `<div class="el-full"><button type="button" class="el-book" data-el="book"><span class="el-cover"></span><span class="el-text"><b></b><small></small></span></button><span class="el-line"><i></i></span>
      <button type="button" class="el-side" data-el="side">${shape('moins', 'el-15')}${shape('livre')}${shape('casque')}</button><button type="button" class="el-main" data-el="main">${shape('pause', 'el-solid')}${shape('casque')}${shape('livre')}</button></div>
      <button type="button" class="el-mini" data-el="mini"><svg class="el-ring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" stroke-opacity=".22"/><circle data-ring cx="20" cy="20" r="17" stroke-dasharray="0 999"/></svg>${shape('pause', 'el-solid')}${shape('joue', 'el-solid')}${shape('casque')}${shape('livre')}</button>`;
    host.root.append(pill);
    const q = selector => pill.querySelector(selector);
    parts = {full: q('.el-full'), book: q('.el-book'), cover: q('.el-cover'), title: q('.el-text b'), text: q('.el-text small'), line: q('.el-line i'), side: q('.el-side'), main: q('.el-main'), mini: q('.el-mini'), ring: q('[data-ring]')};
    pill.addEventListener('click', event => {
      const name = event.target.closest('[data-el]')?.dataset.el, book = shownBook();
      if (!name || !book) return;
      const speaking = V.wanted && V.id === book.id, text = facing(book) === 'texte';
      if (name === 'book') read(book);
      else if (name === 'side') speaking ? V.move(-15) : text ? speak(book) : read(book);
      else if (name === 'main') speaking ? V.pause() : text ? read(book) : speak(book);
      else if (speaking) V.pause();
      else if (host.atHome() && text) read(book);
      else speak(book);
      refresh();
    });
    addEventListener('scroll', () => {
      const y = scrollY, step = y - lastY;
      if (pill.hidden || Math.abs(step) < 8 && y > 4) return;
      lastY = y;
      const next = y > 40 && step > 0, bottom = y + innerHeight >= document.documentElement.scrollHeight - 40;
      // Tout en bas, la page rebondit d'elle-même : ce n'est pas elle qui remonte.
      if (next !== mini && !(mini && bottom)) { mini = next; refresh(); }
    }, {passive: true});
  }
  // Le livre de la barre : celui de la voix tant qu'elle parle, sinon le livre en cours de l'accueil s'il a son audio.
  function shownBook() {
    const voiced = V.book;
    if (voiced && (V.wanted || !host.atHome())) return voiced;
    const current = host.current();
    return current?.audio ? current : null;
  }
  let drawnCover = '';
  function refresh() {
    if (!pill) return;
    const home = host.atHome(), speaking = V.wanted, book = host.covered() ? null : shownBook();
    // De retour sur l'accueil, la barre est entière, même si la page d'avant était descendue.
    if (home && (!wasHome || scrollY <= 4)) { mini = false; lastY = scrollY; }
    wasHome = home;
    if (speaking || home) { gone = !speaking && home; leaves = 0; }
    // Ailleurs : le rond suit la voix. En pause, il reste trois minutes ; une voix coupée avant d'arriver ici n'en montre pas.
    else if (!gone && !leaves) leaves = Date.now() + LEAVES;
    if (leaves && Date.now() > leaves) { leaves = 0; gone = true; }
    const shown = Boolean(book) && (home || speaking || !gone);
    host.native(home && Boolean(book));
    if (!book) { pill.hidden = true; return; }
    if (pill.hidden) { if (!shown) return; pill.classList.add('el-still'); pill.hidden = false; void pill.offsetWidth; requestAnimationFrame(() => pill.classList.remove('el-still')); }
    const {one, part, left} = standing(book), voice = speaking && V.id === book.id, text = facing(book) === 'texte', canRead = readable(book), round = !home || mini;
    if (parts.title.textContent !== book.title) parts.title.textContent = book.title;
    const sub = `${one.short} · ${V.id === book.id && V.loading && voice ? 'un instant…' : words.left(left)}`;
    if (parts.text.textContent !== sub) parts.text.textContent = sub;
    if (drawnCover !== book.id + book.coverData) { drawnCover = book.id + book.coverData; parts.cover.replaceChildren(host.cover(book)); parts.book.setAttribute('aria-label', 'Ouvrir ' + book.title); }
    parts.line.style.transform = `scaleX(${part.toFixed(4)})`;
    parts.ring.setAttribute('stroke-dasharray', `${(106.8 * part).toFixed(1)} 999`);
    parts.side.hidden = !voice && !canRead;
    mode(parts.side, voice ? 'moins' : text ? 'casque' : 'livre', voice ? 'Revenir de 15 secondes' : text ? 'Écouter' : 'Lire');
    mode(parts.main, voice ? 'pause' : text ? 'livre' : 'casque', voice ? 'Mettre en pause' : text ? 'Lire' : 'Écouter');
    mode(parts.mini, voice ? 'pause' : !home ? 'joue' : text ? 'livre' : 'casque', voice ? 'Mettre la voix en pause' : !home ? 'Reprendre l’écoute' : text ? 'Lire' : 'Écouter');
    pill.classList.toggle('mini', round); pill.classList.toggle('el-aside', !home); pill.classList.toggle('el-gone', !shown);
    parts.full.inert = round; parts.mini.inert = !round || !shown;
  }

  // ---------- Écouter, lire ----------
  function speak(book) {
    way.set(book.id, 'voix');
    if (V.open(book)) V.play();
    void nameChapters(book);
  }
  function read(book) {
    if (!readable(book)) { listen(book); return; }
    if (!V.wanted) way.set(book.id, 'texte');
    host.read(book);
  }
  // La page d'écoute, depuis la fiche, l'accueil ou la liseuse. play : la voix part tout de suite ; placed : elle est déjà au bon endroit.
  function listen(book, {play = true, layer = null, reading, closed, closeLabel, placed = false} = {}) {
    if (!book?.audio || !(placed && V.id === book.id) && !V.open(book)) return;
    way.set(book.id, 'voix');
    if (play && !V.wanted) V.play(); else V.prepare();
    void nameChapters(book);
    root.ElpPageEcoute.open({layer: layer || host.root, closeLabel, reading: reading === undefined ? readable(book) ? () => host.read(book) : null : reading, close: quickly => { closed?.(quickly); refresh(); }});
    refresh();
  }

  // ---------- Relier les pistes aux chapitres de l'EPUB ----------
  // Une seule fois par livre : le résultat est gardé sur la fiche. Un EPUB ajouté plus tard est relié à la prochaine écoute.
  const naming = new Map();
  function nameChapters(book) {
    if (!book?.audio || book.audio.map !== undefined || !readable(book) || !/^epub$/i.test(book.format || '')) return Promise.resolve(false);
    if (naming.has(book.id)) return naming.get(book.id);
    const job = (async () => {
      const file = await host.document(book), archive = book.audio.archive.id;
      if (!file) return false;
      const linked = L.link(book.audio, await L.sections(file)), now = host.find(book.id);
      if (now?.audio?.archive.id !== archive) return false;
      await host.patch(now, {audio: linked});
      V.refresh(now);
      document.dispatchEvent(new CustomEvent('elp:audio', {detail: {id: book.id}}));
      return true;
    })().catch(() => false).finally(() => naming.delete(book.id));
    naming.set(book.id, job);
    return job;
  }

  function mount(options) {
    host = options;
    V.setup({find: host.find, patch: host.patch, sound: host.sound, begin: host.begin,
      // Le dernier mot est dit : le livre est fini aujourd'hui, et « Fin de lecture » s'ouvre dès que l'app est à l'écran.
      async finished(book) {
        const done = await host.finish(book).catch(() => false);
        if (!done) return;
        const show = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', show); root.ElpPageEcoute.close(true); V.close(); host.openFinish(host.find(book.id)); };
        document.addEventListener('visibilitychange', show);
        show();
      }});
    build();
    V.on(kind => {
      if (kind === 'play' && V.wanted && V.id) way.set(V.id, 'voix');
      if (kind === 'saved') host.saved?.(V.book);
      if (kind !== 'time') refresh();
      else if (!pill.hidden) refresh();
    });
    // La liseuse, une fiche ou la page d'ajout s'ouvre ou se ferme : le rond revient ou s'efface.
    new MutationObserver(refresh).observe(host.root, {attributes: true, attributeFilter: ['data-book-reading', 'data-book-open', 'data-adding-book']});
    setInterval(() => { if (leaves) refresh(); }, 5000);
    refresh();
  }
  root.ElpEcouter = {mount, refresh, listen, speak, read, standing, nameChapters, relink: () => host?.relink(), facing, wayIs: (book, kind) => way.set(book.id, kind)};
})(globalThis);
