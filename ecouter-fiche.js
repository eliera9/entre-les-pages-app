// La fiche d'un livre qui a son audio (validée le 1er janvier 2027) : la carte « Lire ou écouter » avec ses deux ronds reliés par
// l'étoile, la grande case « À écouter » dans « En bref », et « Changer l'audio » ou « Retirer l'audio » dans le menu « … ».
globalThis.ElpEcouterFiche = (() => {
  const nb = '\u00a0';
  const STAR = '<svg class="ec-star" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 2Q53 45 98 50 53 55 50 98 47 55 2 50 47 45 50 2z"/></svg>';
  const make = (tag, className = '', text = '') => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const art = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${globalThis.ElpPageEcoute.ICONS[name]}</svg>`;
  const hasCard = book => Boolean(book.audio) && ['À lire', 'En cours', 'Terminé'].includes(book.status);

  // source : la carte « Reprendre ma lecture » déjà remplie ; on en garde le pourcentage, la priorité, la note et les dates.
  function card(source, book, {canRead, read, listen}) {
    const node = make('div', 'ep-resume-card ec-card el-card'), {words} = globalThis.ElpPageEcoute;
    node.dataset.mode = source.dataset.mode;
    node.toggleAttribute('data-scored', source.hasAttribute('data-scored'));
    node.setAttribute('role', 'group');
    node.innerHTML = source.innerHTML;
    node.querySelector('.ep-resume-play').remove();
    const set = (selector, text) => { const target = node.querySelector(selector); if (target) target.textContent = text; };
    const finished = book.status === 'Terminé', ongoing = book.status === 'En cours', {one, whole, total} = globalThis.ElpEcouter.standing(book);
    const label = finished ? canRead ? 'Relire ou réécouter' : 'Réécouter' : canRead ? 'Lire ou écouter' : 'Écouter';
    set('.ep-resume-copy > .ep-resume-small', label);
    if (ongoing) set('.ep-resume-left', `${one.short} · encore ${words.hours(whole)}`);
    else if (!finished) set('.ep-resume-left', `${words.hours(total)} à écouter`);
    if (!canRead && (ongoing || finished)) set('.ep-resume-percent > .ep-resume-small', 'écouté');
    node.setAttribute('aria-label', `${label}, ${book.title || ''}`);
    const round = (name, text, action) => {
      const button = make('button', 'ep-resume-play cursor-interaction');
      button.type = 'button'; button.innerHTML = art(name);
      button.setAttribute('aria-label', text);
      button.addEventListener('click', event => { event.stopPropagation(); action(); });
      return button;
    };
    const voice = round('casque', finished ? 'Réécouter' : 'Écouter', listen);
    if (canRead) {
      const pair = make('span', 'ec-pair');
      pair.append(round('livre', finished ? 'Relire le livre' : ongoing ? 'Reprendre ma lecture' : 'Commencer ma lecture', read));
      pair.insertAdjacentHTML('beforeend', STAR);
      pair.append(voice);
      node.append(pair);
    } else node.append(voice);
    // Toucher le reste de la carte reprend comme la dernière fois.
    node.addEventListener('click', () => globalThis.ElpEcouter.facing(book) === 'texte' ? read() : listen());
    return node;
  }

  // « ✦ À écouter ✦ », « 19 h », « 51 minutes », et qui lit quand le fichier le dit.
  function brief(book) {
    if (!book.audio) return null;
    const minutes = Math.max(1, Math.round((book.audio.seconds || 0) / 60)), hours = Math.floor(minutes / 60), rest = minutes % 60;
    const tile = make('div', 'pal-brief-tile pal-brief-wide el-tile');
    tile.append(make('span', 'pal-brief-label', '✦ À écouter ✦'), make('strong', '', hours ? `${hours}${nb}h` : String(rest)));
    if (hours ? rest : true) tile.append(make('span', 'pal-brief-text', `${hours ? rest : ''} ${rest > 1 ? 'minutes' : 'minute'}`.trim()));
    const voices = (book.listening?.voices || []).filter(Boolean);
    if (voices.length) tile.append(make('span', 'pal-brief-hint', `Lu par ${voices.length > 1 ? voices.slice(0, -1).join(', ') + ' et ' + voices.at(-1) : voices[0]}`));
    return tile;
  }
  return {hasCard, card, brief};
})();
