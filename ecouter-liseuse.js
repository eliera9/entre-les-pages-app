// La voix dans la liseuse (validée le 1er janvier 2027) : le casque en haut, son petit lecteur en bas pendant que la voix parle,
// le paragraphe lu qui s'éclaire, la page qui tourne avec elle, et « Tu en étais à peu près là » en revenant de l'écoute.
// Rien ne relie le texte et la voix mot à mot : la place est calculée dans le chapitre (audio-livre.js). Si les pistes n'ont pas pu
// être reliées aux chapitres, le texte ne s'éclaire pas et la page ne tourne pas toute seule.
globalThis.ElpEcouterLiseuse = (() => {
  const BLOCKS = 'p,li,blockquote,h1,h2,h3,h4,h5,h6,dd,dt,td,figcaption,div,section';
  // reader : la liseuse ; surface : son écran ; content : le texte ; state() : la page affichée ; go(section, place), show(signe) : aller ailleurs.
  function mount({reader, surface, content, book, on, signal, state, go, show}) {
    const V = globalThis.ElpLecteur, L = globalThis.ElpAudioLivre, E = globalThis.ElpEcouter, {ICONS, words, esc} = globalThis.ElpPageEcoute;
    if (!V || !book.audio) return null;
    const svg = (name, kind = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" class="${kind}">${ICONS[name]}</svg>`;
    let voice = false, follow = true, moving = false, turned = false, blocks = [], length = 0, lit = null, quiet = 0, lamp = null;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pastille el-casque';
    button.innerHTML = `<span>${svg('casque')}</span>`;
    button.setAttribute('aria-label', 'Écouter');
    surface.querySelector('.droite-lecture').prepend(button);
    const bar = document.createElement('div');
    bar.className = 'el-player';
    bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'La voix');
    bar.inert = true;
    bar.innerHTML = `<i class="el-run"></i><button type="button" class="el-open" data-v="open" aria-label="Ouvrir la page d’écoute">${book.coverData ? `<img src="${esc(book.coverData)}" alt="">` : ''}<span><b></b><small></small></span></button>
      <button type="button" class="el-back" data-v="back" aria-label="Revenir un peu en arrière">${svg('moins')}</button><button type="button" class="el-go" data-v="go" aria-label="Lecture ou pause"></button>`;
    const note = document.createElement('p');
    note.className = 'el-near';
    note.setAttribute('role', 'status');
    surface.append(bar, note);
    reader.setAttribute('data-audio', '');

    const mine = () => V.id === book.id && Boolean(V.sound);
    const speaking = () => mine() && V.wanted;
    const sure = () => V.sound?.map === 1;
    // Le texte de la section, bloc par bloc, avec sa place en signes.
    function drawn() {
      blocks = []; length = 0; lit = null;
      const walk = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
      for (let node = walk.nextNode(); node; node = walk.nextNode()) {
        const block = node.parentElement?.closest(BLOCKS) || content, size = node.data.length;
        if (blocks.at(-1)?.node === block) blocks.at(-1).end = length + size; else blocks.push({node: block, start: length, end: length + size});
        length += size;
      }
      blocks = blocks.filter(block => block.node !== content && block.node.textContent.trim());
      sync();
    }
    const blockAt = offset => blocks.findLastIndex(block => block.start <= offset);
    function light(block) {
      if (lit === block) return;
      lit?.removeAttribute('data-voix');
      lit = block || null;
      lit?.setAttribute('data-voix', '');
    }
    function paint() {
      if (!mine()) return;
      const {one, part, left} = E.standing(book), icon = V.wanted ? 'pause' : 'joue', button = bar.querySelector('.el-go'), set = (selector, text) => { const node = bar.querySelector(selector); if (node.textContent !== text) node.textContent = text; };
      set('.el-open b', one.short); set('.el-open small', V.error ? V.error.text : V.loading ? 'un instant…' : words.left(left));
      bar.style.setProperty('--run', (part * 100).toFixed(1) + '%');
      if (button.dataset.i !== icon) { button.dataset.i = icon; button.innerHTML = svg(icon, 'el-solid'); button.setAttribute('aria-label', V.wanted ? 'Mettre en pause' : 'Reprendre l’écoute'); }
    }
    function speak(next) {
      if (voice !== next) {
        voice = next;
        reader.toggleAttribute('data-voice', next);
        bar.inert = !next;
        surface.querySelector('.pied').inert = next;
        if (!next) light(null);
      }
      void awake(voice && speaking());
      if (next) paint();
    }
    // Pendant qu'elle suit le texte, l'écran ne s'éteint pas.
    async function awake(wanted) {
      try {
        if (wanted && !lamp && !document.hidden) { lamp = await navigator.wakeLock?.request('screen') || null; lamp?.addEventListener('release', () => { lamp = null; }); }
        else if (!wanted && lamp) { const old = lamp; lamp = null; await old.release(); }
      } catch (error) { /* refusé par l'appareil */ }
    }
    // La page suit la voix, sauf quand elle a tourné la page elle-même : la voix la rejoint alors sans la déplacer.
    function sync() {
      if (!mine()) { if (voice) speak(false); return; }
      paint();
      const page = state();
      if (!page || !voice || moving || !sure()) { if (!sure()) light(null); return; }
      const place = L.toText(V.sound, V.place), goal = place.value - 1;
      if (page.unit !== 'chapter') return;
      if (goal !== page.index) {
        light(null);
        if (speaking() && follow) { moving = true; void go(goal, {part: place.part}).finally(() => { moving = false; sync(); }); }
        return;
      }
      if (!length) return;
      const offset = Math.min(length - 1, Math.round(place.part * length)), here = offset >= page.start && offset < page.end;
      light(blocks[blockAt(offset)]?.node);
      if (here) follow = true;
      else if (speaking() && follow) show(offset);
    }
    function near(text) {
      note.textContent = text; note.classList.add('on');
      clearTimeout(quiet); quiet = setTimeout(() => note.classList.remove('on'), 4200);
    }

    // ---------- Du livre à l'écoute, et retour ----------
    function listen() {
      const page = state();
      note.classList.remove('on');
      if (!speaking() && page) {
        V.open(book);
        // Elle a tourné des pages depuis : la voix part un peu avant la première ligne de celle-ci.
        const spot = (turned || !V.lastHeard(book)) && !voice ? L.toVoice(V.sound, {unit: page.unit, value: page.index + 1, part: page.part, percent: page.percent}) : null;
        if (spot) { const from = L.placeAt(V.sound, Math.max(0, L.elapsed(V.sound, spot) - 20)); V.go(from.t, from.s); }
      }
      E.listen(book, {layer: surface, placed: true, reading: () => {}, closeLabel: 'Revenir au livre', closed: back});
    }
    async function back() {
      if (signal.aborted || !mine()) return;
      turned = false; follow = true;
      speak(speaking());
      const place = L.toText(V.sound, V.place), page = state();
      if (place.value && page?.unit === 'chapter') { moving = true; try { await go(place.value - 1, {part: place.part}); } finally { moving = false; } }
      if (!speaking()) { E.wayIs(book, 'texte'); setTimeout(() => near('Tu en étais à peu près là'), 260); }
      sync();
    }
    on(button, 'click', event => { event.stopPropagation(); listen(); });
    on(bar, 'click', event => {
      const name = event.target.closest('[data-v]')?.dataset.v;
      if (name === 'open') listen();
      else if (name === 'go') { V.toggle(); if (V.wanted) follow = true; sync(); }
      else if (name === 'back') {
        const page = state(), place = L.toText(V.sound, V.place);
        if (!sure() || !page || place.value - 1 !== page.index || !length) { V.move(-15); return; }
        // Le début du paragraphe, ou celui d'avant si elle vient de commencer celui-ci.
        const offset = place.part * length, i = blockAt(offset), one = blocks[i];
        if (!one) { V.move(-15); return; }
        const from = offset - one.start > Math.max(40, length * .006) ? one : blocks[i - 1] || one, spot = L.toVoice(V.sound, {unit: 'chapter', value: page.index + 1, part: Math.max(.0001, from.start / length)});
        follow = true;
        if (spot) V.go(spot.t, spot.s); else V.move(-15);
      }
    });
    const off = V.on(kind => {
      if (kind === 'close') { speak(false); return; }
      if (kind === 'play' && speaking() && state() && !globalThis.ElpPageEcoute.shown) speak(true);
      if (kind === 'play') void awake(voice && speaking());
      sync();
    });
    on(document, 'visibilitychange', () => { if (!document.hidden) void awake(voice && speaking()); });
    signal.addEventListener('abort', () => { off(); clearTimeout(quiet); void awake(false); button.remove(); bar.remove(); note.remove(); });
    return {
      speaking, drawn, listen,
      // Le livre s'ouvre : là où en est la voix si elle parle, sinon à sa page (« à peu près » quand elle vient de l'écoute).
      opening() { const place = speaking() ? L.toText(V.sound, V.place) : null; return place?.value ? {index: place.value - 1, at: {part: place.part}} : null; },
      opened({heard} = {}) { turned = false; follow = true; speak(speaking()); if (heard && !speaking()) near('Tu en étais à peu près là'); sync(); },
      turned() { turned = true; note.classList.remove('on'); if (!voice) return; if (!V.wanted) { speak(false); E.wayIs(book, 'texte'); } else follow = false; },
      left() { speak(false); light(null); note.classList.remove('on'); blocks = []; },
    };
  }
  return {mount};
})();
