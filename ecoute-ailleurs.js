// Un livre écouté dans une autre appli (choix de la lectrice, 1er janvier 2027) : la ligne de la page d'ajout, l'interrupteur
// du menu « Statut », la carte de la fiche avec son crayon, et le volet où elle note son temps avec deux roulettes.
// Le son reste dans l'autre appli : ici, rien ne se joue. Les calculs sont dans ecoutes.js.
globalThis.ElpEcouteAilleurs = (() => {
  const E = globalThis.ElpEcoutes;
  const nb = '\u00a0';
  const svg = (paths, width = 1.6) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
  const CASQUE = svg('<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>');
  const CRAYON = svg('<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497zM15 5l4 4"/>');
  const LIVRE = svg('<path d="M12 6.5C10 5 7 4.5 3.5 4.8v13.4c3.5-.3 6.5.2 8.5 1.8 2-1.6 5-2.1 8.5-1.8V4.8C17 4.5 14 5 12 6.5zM12 6.5V20"/>', 1.5);
  const ETOILE = '<svg class="ec-star" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 2Q53 45 98 50 53 55 50 98 47 55 2 50 47 45 50 2z"/></svg>';
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const make = (tag, className = '', text = '') => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };

  // Un interrupteur : une ligne entière à toucher, le casque à gauche.
  function toggleRow(className, text, on) {
    const row = make('button', className + ' cursor-interaction');
    row.type = 'button';
    row.setAttribute('role', 'switch');
    row.setAttribute('aria-checked', String(Boolean(on)));
    row.innerHTML = CASQUE;
    row.append(make('span', '', text), make('i', 'ec-switch'));
    return row;
  }

  // ---------- La carte de la fiche ----------
  // Un livre avec son fichier, une fois fini, garde la carte « Relire le livre ».
  const hasCard = book => E.elsewhere(book) && ['À lire', 'En cours', 'Terminé'].includes(book.status) && !(book.status === 'Terminé' && E.hasFile(book));
  // source : la carte « Reprendre ma lecture » déjà remplie pour ce livre ; on en garde la priorité, la note, les dates.
  // from : le pourcentage d'avant, pour que la barre avance jusqu'au nouveau.
  function card(source, book, {note, read = null, from = null}) {
    const file = E.hasFile(book), finished = book.status === 'Terminé', ongoing = book.status === 'En cours';
    const node = make('div', 'ep-resume-card ec-card');
    node.dataset.mode = source.dataset.mode;
    node.toggleAttribute('data-scored', source.hasAttribute('data-scored'));
    node.setAttribute('role', 'group');
    node.innerHTML = source.innerHTML;
    node.querySelector('.ep-resume-play').remove();
    const q = selector => node.querySelector(selector), set = (selector, text) => { q(selector).textContent = text; };
    const whole = E.duration(book), at = E.position(book), percent = E.percent(book);
    const author = book.author ? 'par ' + book.author : '';
    if (ongoing) {
      set('.ep-resume-big', percent + nb + '%');
      set('.ep-resume-percent > .ep-resume-small', 'écouté');
      set('.ep-resume-copy > .ep-resume-small', 'En cours d’écoute');
      set('.ep-resume-left', !whole ? 'Note où tu en es' : at ? `${E.clock(at)} sur ${E.clock(whole)}` : `${E.clock(whole)} à écouter`);
      const bar = q('.ep-resume-bar i');
      bar.style.width = Math.max(from ?? percent, 1.5) + '%';
      if (from !== null && from !== percent) requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = Math.max(percent, 1.5) + '%'; }));
      node.setAttribute('aria-label', `En cours d’écoute, ${book.title || ''}, ${percent} %`);
    } else if (finished) {
      set('.ep-resume-percent > .ep-resume-small', 'écouté');
      set('.ep-resume-copy > .ep-resume-small', 'Livre écouté');
      // « Lu le 1er janvier » devient « Écouté le 1er janvier ».
      for (const line of node.querySelectorAll('.ep-resume-left > span')) line.textContent = line.textContent.replace(/^Lu /, 'Écouté ').replace(/^Déjà lu$/, 'Déjà écouté');
      const facts = q('.ep-resume-facts');
      for (const name of facts.querySelectorAll('b')) if (name.textContent === 'Lecture') name.textContent = 'Écoute';
      if (whole) {
        const fact = make('span', 'ep-resume-fact');
        fact.append(make('b', '', 'Durée'), make('span', '', E.clock(whole)));
        facts.append(fact);
        facts.hidden = false;
      }
      node.setAttribute('aria-label', `Livre écouté, ${book.title || ''}`);
      return node;
    } else {
      set('.ep-resume-copy > .ep-resume-small', file ? 'Lire ou écouter' : 'À écouter');
      set('.ep-resume-left', whole ? E.clock(whole) + ' à écouter' : author);
      node.setAttribute('aria-label', `${file ? 'Lire ou écouter' : 'À écouter'}, ${book.title || ''}`);
    }
    const round = (icon, text, action) => {
      const control = make('button', 'ep-resume-play cursor-interaction');
      control.type = 'button';
      control.innerHTML = icon;
      control.setAttribute('aria-label', text);
      control.addEventListener('click', event => { event.stopPropagation(); action(); });
      return control;
    };
    const pencil = round(CRAYON, 'Noter où tu en es', note);
    pencil.dataset.ecNote = '';
    if (file && read) {
      const pair = make('span', 'ec-pair');
      pair.append(round(LIVRE, ongoing ? 'Reprendre ma lecture' : 'Commencer ma lecture', read));
      pair.insertAdjacentHTML('beforeend', ETOILE);
      pair.append(pencil);
      node.append(pair);
    } else node.append(pencil);
    node.addEventListener('click', note);
    return node;
  }

  // ---------- Le volet : la durée, puis le temps ----------
  // « Écouté » ou « Il reste », selon ce que montre son autre appli : gardé d'une fois sur l'autre sur cet appareil.
  let sense = 'ecoute';
  try { if (localStorage.getItem('elp-ecoute-sens') === 'reste') sense = 'reste'; } catch {}
  const wheel = (name, unit, max) => {
    const box = make('div', 'ec-wheel-box'), roll = make('div', 'ec-wheel'), list = make('ul');
    Object.entries({role: 'spinbutton', tabindex: '0', 'aria-label': name, 'aria-valuemin': '0', 'aria-valuemax': String(max)}).forEach(([key, value]) => roll.setAttribute(key, value));
    for (let value = 0; value <= max; value++) list.append(make('li', '', String(value)));
    roll.append(list);
    const mark = make('span', 'ec-unit', unit);
    mark.setAttribute('aria-hidden', 'true');
    box.append(roll, mark);
    const tall = () => list.firstChild.offsetHeight || 1;
    const read = () => Math.max(0, Math.min(max, Math.round(roll.scrollTop / tall())));
    const shade = () => {
      const near = roll.scrollTop / tall(), now = read();
      for (let i = Math.max(0, now - 4); i <= Math.min(max, now + 4); i++) {
        const away = Math.min(1, Math.abs(i - near));
        list.children[i].style.transform = away ? `scale(${1 - .25 * away})` : 'none';
        list.children[i].style.opacity = 1 - .42 * away;
      }
      roll.setAttribute('aria-valuenow', now);
      roll.setAttribute('aria-valuetext', now + (unit === 'h' ? ' heures' : ' minutes'));
    };
    const turn = value => roll.scrollTo({top: Math.max(0, Math.min(max, value)) * tall(), behavior: calm() ? 'auto' : 'smooth'});
    let frame = 0;
    roll.addEventListener('scroll', () => { frame ||= requestAnimationFrame(() => { frame = 0; shade(); }); }, {passive: true});
    roll.addEventListener('click', event => { const item = event.target.closest('li'); if (item) turn(Number(item.textContent)); });
    roll.addEventListener('keydown', event => {
      const step = {ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5}[event.key];
      if (step) { event.preventDefault(); turn(read() + step); }
    });
    return {box, read, set(value) { roll.scrollTop = value * tall(); shade(); }};
  };
  function wheels(parent, hours) {
    const zone = make('div', 'ec-zone'), row = make('div', 'ec-wheels');
    const h = wheel('Heures', 'h', hours), m = wheel('Minutes', 'min', 59);
    row.append(h.box, m.box);
    zone.append(row);
    parent.append(zone);
    return {read: () => h.read() * 60 + m.read(), set(minutes) { h.set(Math.floor(minutes / 60)); m.set(minutes % 60); }};
  }
  // Tirer le volet vers le bas pour le fermer.
  function pull(dialog, close) {
    dialog.querySelector('.ec-pull')?.remove();
    const handle = make('div', 'ec-pull');
    dialog.append(handle);
    handle.addEventListener('pointerdown', event => {
      if (handle.dataset.held != null || event.button > 0) return;
      handle.dataset.held = '';
      handle.setPointerCapture(event.pointerId);
      const start = event.clientY;
      let last = start, time = event.timeStamp, speed = 0;
      const move = next => {
        if (next.pointerId !== event.pointerId) return;
        const way = next.clientY - start, passed = next.timeStamp - time;
        if (passed > 0) speed = .6 * speed + .4 * (next.clientY - last) / passed;
        last = next.clientY; time = next.timeStamp;
        dialog.style.transform = `translateY(${way > 0 ? way : way * .1}px)`;
      };
      const end = next => {
        if (next.pointerId !== event.pointerId) return;
        delete handle.dataset.held;
        for (const [type, handler] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) handle.removeEventListener(type, handler);
        const way = next.clientY - start;
        if (next.type !== 'pointercancel' && way > 0 && (way > 120 || speed > .45)) { close(); return; }
        const from = dialog.style.transform;
        dialog.style.transform = '';
        if (!calm()) dialog.animate([{transform: from}, {transform: 'none'}], {duration: 260, easing: 'cubic-bezier(.32,.72,0,1)'});
      };
      for (const [type, handler] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) handle.addEventListener(type, handler);
    });
  }

  // sheet : le volet du bas de l'app (ElpVolet). onSave(listening, {reading}) enregistre ; onFinish() ouvre « Fin de lecture ».
  // askLength : seulement la durée, quand elle marque « Lu » un livre dont l'app ne la connaît pas encore.
  function openNote({sheet, book, onSave, onFinish, askLength = null}) {
    const close = () => sheet.close();
    // build rend le réglage de départ des roulettes : elles ne se placent qu'une fois le volet à l'écran.
    let start;
    const shell = (title, build) => (sheet.open(body => {
      const dialog = body.closest('dialog');
      dialog.classList.add('ec-sheet');
      pull(dialog, close);
      sheet.title(body, title);
      start = build(body);
    }), start());
    sheet.onClose(() => {
      const dialog = document.querySelector('.ec-sheet');
      dialog?.classList.remove('ec-sheet');
      dialog?.querySelector('.ec-pull')?.remove();
      const answer = askLength;
      askLength = null;
      answer?.(null);
    });
    const buttons = (body, rows) => {
      const box = sheet.el(body, 'div', 'et-actions');
      rows.forEach(([label, action], index) => sheet.press(box, 'et-button' + (index ? '' : ' et-main'), label, action));
    };
    function length(back = null) {
      shell(`Combien de temps dure-t-il${nb}?`, body => {
        const hint = sheet.el(body, 'p', 'et-text', 'Tu le trouves sur la page du livre, dans ton autre appli.');
        const roll = wheels(body, 99);
        buttons(body, [[back ? 'Enregistrer la durée' : 'Continuer', () => {
          const minutes = roll.read();
          if (!minutes) { hint.setAttribute('role', 'status'); hint.textContent = 'Règle la durée du livre avec les deux roulettes.'; return; }
          const listening = E.lasting(book, minutes);
          if (askLength) { const answer = askLength; askLength = null; answer(listening); close(); return; }
          void onSave(listening);
          book = {...book, listening};
          time(back ? Math.min(back.at, minutes) : E.position(book));
        }], back ? ['Revenir', () => time(back.at)] : ['Plus tard', close]]);
        return () => roll.set(E.duration(book) || 600);
      });
    }
    function time(at) {
      const whole = E.duration(book);
      shell(`Où en es-tu${nb}?`, body => {
        const pick = sheet.el(body, 'div', 'ec-sense');
        pick.setAttribute('role', 'group');
        pick.setAttribute('aria-label', 'Ce que ton autre appli te montre');
        const now = () => { const minutes = Math.min(whole, roll.read()); return sense === 'reste' ? whole - minutes : minutes; };
        const show = minutes => roll.set(sense === 'reste' ? whole - minutes : minutes);
        const sides = [['ecoute', 'Écouté'], ['reste', 'Il reste']].map(([value, label]) => {
          const side = sheet.press(pick, '', label, () => {
            if (sense === value) return;
            const minutes = now();
            sense = value;
            try { localStorage.setItem('elp-ecoute-sens', value); } catch {}
            sides.forEach(other => other.setAttribute('aria-pressed', String(other === side)));
            show(minutes);
          });
          side.setAttribute('aria-pressed', String(sense === value));
          return side;
        });
        const roll = wheels(body, Math.max(1, Math.floor(whole / 60)));
        const lasts = sheet.el(body, 'p', 'ec-lasts', `Le livre dure ${E.clock(whole)} `);
        sheet.press(lasts, '', 'Changer', () => length({at: now()}));
        buttons(body, [['Enregistrer', () => { const listening = E.note(book, now()); close(); void onSave(listening, {reading: true}); }],
          ['Je l’ai fini', () => { sheet.close(() => void onFinish()); }]]);
        return () => show(at);
      });
    }
    if (E.duration(book) && !askLength) time(E.position(book)); else length();
  }

  return {CASQUE, toggleRow, hasCard, card, openNote};
})();
