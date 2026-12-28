// Ma bibliothèque : retrouver un livre malgré une faute, et aller à une lettre (choix de la lectrice, 28 décembre 2026).

// Nombre de lettres à changer pour passer d'un mot à l'autre (oubli, ajout, échange, deux lettres inversées) ; s'arrête dès que c'est trop.
export function distance(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let older = [], previous = Array.from({length: b.length + 1}, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], older[j - 2] + 1);
    }
    if (Math.min(...row) > limit) return limit + 1;
    older = previous;
    previous = row;
  }
  return previous[b.length];
}
// Ce qu'il manque à un mot tapé pour se trouver dans un texte ; un mot pas fini se compare au début des mots.
function gap(word, text) {
  if (!text) return Infinity;
  if (text.includes(word)) return 0;
  if (word.length < 4) return Infinity;
  const limit = word.length >= 8 ? 2 : 1;
  let best = Infinity;
  for (const token of text.split(/[^\p{L}\p{N}]+/u)) {
    if (token.length < 3) continue;
    for (const part of token.length > word.length + 1 ? [token.slice(0, word.length), token.slice(0, word.length + 1)] : [token]) {
      const found = distance(word, part, limit);
      if (found <= limit && found < best) best = found;
    }
  }
  return best;
}
// rows : [{book, names: [titre, saga, autrice]}] ; fold : sans accents ni majuscules. Rend les livres les plus proches, et le nom à proposer s'il n'y en a qu'un.
export function nearest(query, rows, fold) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const joined = words.join('');
  if (joined.length < 4) return null;
  const scored = rows.map(({book, names}) => {
    const texts = names.map(name => fold(name || ''));
    const glued = texts.map(text => text.replace(/[^\p{L}\p{N}]+/gu, '').includes(joined));
    const total = get => words.reduce((sum, word) => sum + get(word), 0);
    return {book, names, by: texts.map((text, index) => glued[index] ? .5 : total(word => gap(word, text))),
      score: glued.some(Boolean) ? .5 : total(word => Math.min(...texts.map(text => gap(word, text))))};
  });
  const best = Math.min(...scored.map(row => row.score));
  if (!Number.isFinite(best)) return null;
  const close = scored.filter(row => row.score === best);
  let label = '';
  for (let index = 0; index < 3 && !label; index++) {
    const names = new Set(close.map(row => row.by[index] === best ? row.names[index] : ''));
    if (names.size === 1) label = [...names][0] || '';
  }
  return {books: close.map(row => row.book), label};
}

// Les lettres au bord droit : toucher une lettre, ou glisser le doigt dessus.
export function letterRail({letters, go, dock}) {
  const nav = document.createElement('nav'), rail = document.createElement('div');
  nav.className = 'library-letters';
  nav.setAttribute('aria-label', 'Aller à une lettre');
  const buttons = letters.map(letter => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = letter;
    button.dataset.shown = letter;
    button.setAttribute('aria-label', letter === '#' ? 'Aller aux chiffres' : `Aller à la lettre ${letter}`);
    button.addEventListener('click', event => { if (!event.detail) go(letter); });
    return button;
  });
  rail.append(...buttons);
  nav.append(rail);
  let held = '';
  const pick = event => {
    const box = rail.getBoundingClientRect();
    const index = Math.floor((event.clientY - box.top) / box.height * letters.length);
    const letter = letters[Math.max(0, Math.min(letters.length - 1, index))];
    if (letter === held) return;
    held = letter;
    for (const button of buttons) button.toggleAttribute('data-held', button.textContent === letter);
    go(letter);
  };
  rail.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    rail.setPointerCapture(event.pointerId);
    held = '';
    pick(event);
  });
  rail.addEventListener('pointermove', event => { if (held && rail.hasPointerCapture(event.pointerId)) pick(event); });
  for (const type of ['pointerup', 'pointercancel']) rail.addEventListener(type, () => {
    held = '';
    for (const button of buttons) button.removeAttribute('data-held');
  });
  // La hauteur libre entre le haut de la mosaïque et la barre du bas ; trop peu de place : les lettres attendent qu'on descende.
  const stop = new AbortController();
  let waiting = false;
  const fit = () => {
    waiting = false;
    if (!nav.isConnected) { stop.abort(); return; }
    const low = dock?.getClientRects().length ? dock.getBoundingClientRect().top : innerHeight;
    const free = Math.floor(low - 10 - Math.max(12, nav.getBoundingClientRect().top));
    nav.toggleAttribute('data-short', free < letters.length * 12.5);
    rail.style.blockSize = Math.max(0, Math.min(free, letters.length * 25)) + 'px';
  };
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(fit); } };
  addEventListener('scroll', ask, {passive: true, signal: stop.signal});
  addEventListener('resize', ask, {signal: stop.signal});
  dock?.addEventListener('transitionend', ask, {signal: stop.signal});
  ask();
  return nav;
}
globalThis.ElpLibraryFinder = {nearest, letterRail};
