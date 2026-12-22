// Liseuse, mode webtoon (choix de la lectrice du 15 décembre, « 1 · Glisser, écran libre ») :
// les images d'un CBR ou d'un CBZ en longues bandes verticales se suivent sans coupure, sur toute la largeur.
// On les fait défiler avec le doigt ; un toucher fait apparaître ou disparaître les barres de la liseuse.
// Seules les images proches de l'écran sont gardées en mémoire, pour que les gros tomes restent fluides.
function createReaderWebtoon({livre, count, ratios, load, spec, labels = [], onMove, onSettle, onEnd, onTap, onRatios, signal}) {
  const box = document.createElement('div');
  box.className = 'webtoon';
  box.tabIndex = 0;
  box.setAttribute('aria-label', 'Bande du tome, à faire défiler');
  const strip = document.createElement('div');
  strip.className = 'webtoon-bande';
  const end = document.createElement('div');
  end.className = 'webtoon-fin';
  end.innerHTML = '<span class="webtoon-fin-etoile" aria-hidden="true">✦</span><span>Fin du tome</span><span class="webtoon-fin-suite">Continue de glisser pour terminer</span>';
  const fil = document.createElement('div');
  fil.className = 'webtoon-fil';
  fil.setAttribute('aria-hidden', 'true');
  fil.innerHTML = '<i></i>';
  box.append(strip, end);
  livre.append(box, fil);
  livre.setAttribute('data-webtoon', '');

  const known = ratios.map(value => Number(value) > 0 ? Number(value) : 0);
  const average = () => {
    const values = known.filter(Boolean);
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 6;
  };
  const slots = Array.from({length: count}, (_, index) => {
    const slot = document.createElement('div');
    slot.className = 'webtoon-image';
    slot.setAttribute('role', 'img');
    slot.setAttribute('aria-label', [labels[index], 'image ' + (index + 1) + ' sur ' + count].filter(Boolean).join(', '));
    strip.append(slot);
    return slot;
  });
  const shapes = () => {
    const guess = average();
    slots.forEach((slot, index) => slot.style.aspectRatio = '1 / ' + (known[index] || guess));
  };
  shapes();

  // Repère de lecture : l'image en haut de l'écran et la part déjà passée de cette image.
  let current = 0, fraction = 0, programmatic = 0, lastUser = 0, ended = false, destroyed = false;
  function locate() {
    const top = box.scrollTop;
    let low = 0, high = count - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (slots[middle].offsetTop <= top + 0.5) low = middle;
      else high = middle - 1;
    }
    const slot = slots[low];
    return {index: low, fraction: slot.offsetHeight ? Math.min(1, Math.max(0, (top - slot.offsetTop) / slot.offsetHeight)) : 0};
  }
  function place(index, part = 0) {
    const slot = slots[Math.max(0, Math.min(count - 1, index))];
    programmatic++;
    box.scrollTop = slot.offsetTop + part * slot.offsetHeight;
    requestAnimationFrame(() => { programmatic = Math.max(0, programmatic - 1); });
  }
  // Une image dont la vraie hauteur arrive change la page au-dessus : on garde la même image à l'écran.
  function reshape(index, ratio) {
    if (!(ratio > 0) || Math.abs((known[index] || 0) - ratio) < 1e-4) return;
    const anchor = locate();
    known[index] = ratio;
    // Les premières hauteurs connues corrigent l'estimation de toutes les autres images.
    const all = known.filter(Boolean).length <= 3;
    if (all) shapes();
    else slots[index].style.aspectRatio = '1 / ' + ratio;
    if (all || index <= anchor.index) place(anchor.index, anchor.fraction);
    saveRatios();
  }
  let ratioTimer;
  function saveRatios() {
    clearTimeout(ratioTimer);
    ratioTimer = setTimeout(() => { ratioTimer = undefined; onRatios?.(known.slice()); }, 4000);
  }

  // Chargement : d'abord l'image à l'écran, puis celles d'en dessous, puis celles d'au-dessus.
  const urls = new Map();
  const pending = new Set();
  const failed = new Set();
  let running = 0, generation = 0;
  function wanted() {
    const top = box.scrollTop, height = box.clientHeight || innerHeight;
    const from = top - height * 1.5, to = top + height * 2.5;
    const list = [];
    for (let index = 0; index < count; index++) {
      const slot = slots[index];
      const start = slot.offsetTop, stop = start + slot.offsetHeight;
      if (stop >= from && start <= to) list.push(index);
    }
    const here = locate().index;
    return list.sort((a, b) => (a < here) - (b < here) || Math.abs(a - here) - Math.abs(b - here));
  }
  function release() {
    const top = box.scrollTop, height = box.clientHeight || innerHeight;
    for (const [index, url] of urls) {
      const slot = slots[index];
      if (slot.offsetTop + slot.offsetHeight < top - height * 4 || slot.offsetTop > top + height * 5) {
        slot.querySelector('img')?.remove();
        slot.removeAttribute('data-pret');
        URL.revokeObjectURL(url);
        urls.delete(index);
      }
    }
  }
  function pump() {
    if (destroyed) return;
    release();
    for (const index of wanted()) {
      if (running >= 2) break;
      if (urls.has(index) || pending.has(index) || failed.has(index)) continue;
      fetchImage(index);
    }
  }
  async function fetchImage(index) {
    const run = generation;
    pending.add(index);
    running++;
    const slot = slots[index];
    slot.setAttribute('data-charge', '');
    try {
      const bytes = await load(index);
      if (destroyed || run !== generation) return;
      const info = spec(bytes);
      if (!info) throw Error('Cette image du tome est illisible.');
      reshape(index, info.height / info.width);
      const url = URL.createObjectURL(new Blob([bytes], {type: info.mime}));
      const image = new Image();
      image.alt = '';
      image.decoding = 'async';
      image.src = url;
      try { await image.decode(); } catch { /* L'image s'affichera quand même. */ }
      if (destroyed || run !== generation) { URL.revokeObjectURL(url); return; }
      urls.set(index, url);
      slot.replaceChildren(image);
      slot.setAttribute('data-pret', '');
    } catch {
      if (destroyed || run !== generation) return;
      failed.add(index);
      slot.setAttribute('data-echec', '');
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'webtoon-reessayer';
      retry.textContent = 'Image indisponible · Réessayer';
      retry.addEventListener('click', event => {
        event.stopPropagation();
        failed.delete(index);
        slot.removeAttribute('data-echec');
        retry.remove();
        pump();
      });
      slot.replaceChildren(retry);
    } finally {
      pending.delete(index);
      slot.removeAttribute('data-charge');
      if (run === generation) running = Math.max(0, running - 1);
      if (!destroyed) pump();
    }
  }

  // Défilement : repère, fil de progression, images à charger, fin du tome.
  let frame = 0, settleTimer;
  function update() {
    frame = 0;
    if (destroyed) return;
    const found = locate();
    const moved = found.index !== current || Math.abs(found.fraction - fraction) > 0.002;
    current = found.index;
    fraction = found.fraction;
    fil.firstChild.style.width = (Math.min(1, (current + fraction) / count) * 100).toFixed(2) + '%';
    if (moved) onMove?.(current, fraction, Date.now() - lastUser < 1200);
    pump();
    const bottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 2;
    if (bottom && !ended && Date.now() - lastUser < 1200) { ended = true; onEnd?.(); }
    if (!bottom) ended = false;
  }
  box.addEventListener('scroll', () => {
    if (!programmatic) lastUser = Date.now();
    if (!frame) frame = requestAnimationFrame(update);
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => { if (!destroyed && Date.now() - lastUser < 2000) onSettle?.(); }, 700);
  }, {passive: true, signal});
  // Un toucher bref, sans glisser, montre ou cache les barres.
  let press = null;
  box.addEventListener('pointerdown', event => {
    // Toucher pour arrêter un défilement lancé ne compte pas comme un toucher.
    const gliding = Date.now() - lastUser < 150;
    press = event.isPrimary && event.button === 0 && !gliding ? {x: event.clientX, y: event.clientY, at: performance.now(), top: box.scrollTop} : null;
  }, {signal});
  box.addEventListener('pointerup', event => {
    const from = press;
    press = null;
    if (!from || event.target.closest('button')) return;
    if (performance.now() - from.at > 350 || Math.hypot(event.clientX - from.x, event.clientY - from.y) > 10 || Math.abs(box.scrollTop - from.top) > 2) return;
    onTap?.();
  }, {signal});
  box.addEventListener('pointercancel', () => { press = null; }, {signal});
  // Au clavier : Entrée montre ou cache les barres, Tab les montre pour atteindre leurs boutons.
  box.addEventListener('keydown', event => {
    if (event.target !== box || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Enter') { event.preventDefault(); onTap?.(); }
    if (event.key === 'Tab') livre.setAttribute('data-webtoon-barres', '');
  }, {signal});
  const resize = new ResizeObserver(() => {
    if (destroyed) return;
    place(current, fraction);
    pump();
  });
  resize.observe(box);

  return {
    element: box,
    // Même interface que la mise en pages de la liseuse : une seule « feuille » par image.
    get number() { return 0; },
    get count() { return 1; },
    get done() { return fraction; },
    get index() { return current; },
    anchor() { return {scroll: Math.round(fraction * 10000) / 10000}; },
    measure() {},
    show() { place(current, 0); },
    go(index, part = 0) {
      current = Math.max(0, Math.min(count - 1, index));
      fraction = Math.max(0, Math.min(0.999, Number(part) || 0));
      place(current, fraction);
      update();
    },
    // Flèches du clavier : un écran plus loin ou plus haut.
    screens(delta) {
      lastUser = Date.now();
      box.scrollBy({top: delta * box.clientHeight * 0.85, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    },
    back() {
      ended = false;
      programmatic++;
      box.scrollTop = Math.max(0, box.scrollHeight - box.clientHeight - end.offsetHeight * 0.6);
      requestAnimationFrame(() => { programmatic = Math.max(0, programmatic - 1); });
    },
    focus() { box.focus({preventScroll: true}); },
    ratios() { return known.slice(); },
    // Longueur de la bande en largeurs d'image (hauteur ÷ largeur), déjà passée et en tout :
    // sert au temps restant. Les images pas encore vues comptent pour la moyenne de celles déjà vues.
    span() {
      const guess = average();
      let passed = 0, total = 0;
      for (let index = 0; index < count; index++) {
        const length = known[index] || guess;
        if (index < current) passed += length;
        else if (index === current) passed += length * fraction;
        total += length;
      }
      return {passed, total};
    },
    destroy() {
      destroyed = true;
      generation++;
      clearTimeout(settleTimer);
      clearTimeout(ratioTimer);
      cancelAnimationFrame(frame);
      resize.disconnect();
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
      box.remove();
      fil.remove();
      livre.removeAttribute('data-webtoon');
      livre.removeAttribute('data-webtoon-barres');
    },
    flushRatios() {
      if (!ratioTimer) return;
      clearTimeout(ratioTimer);
      ratioTimer = undefined;
      onRatios?.(known.slice());
    },
  };
}
globalThis.createReaderWebtoon = createReaderWebtoon;
