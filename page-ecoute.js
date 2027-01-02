// La page d'écoute (validée le 1er janvier 2027), posée par-dessus l'app ou la liseuse. Elle montre ce que fait ElpLecteur et lui parle.
//   ElpPageEcoute.open({layer, close, reading})   layer : où la poser ; reading() : « Continuer en lisant », absent sans EPUB
(root => {
  const L = root.ElpAudioLivre;
  const nb = '\u00a0';
  const svg = (shape, kind = '') => `<svg class="i ${kind}" viewBox="0 0 24 24" aria-hidden="true">${shape}</svg>`;
  const ICONS = {
    casque: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
    livre: '<path d="M12 6.5C10 5 7 4.5 3.5 4.8v13.4c3.5-.3 6.5.2 8.5 1.8 2-1.6 5-2.1 8.5-1.8V4.8C17 4.5 14 5 12 6.5zM12 6.5V20"/>',
    joue: '<path d="M8 5.5v13l10.5-6.5z"/>',
    pause: '<rect x="7" y="5.5" width="3.4" height="13" rx="1"/><rect x="13.6" y="5.5" width="3.4" height="13" rx="1"/>',
    moins: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5L4.5 8.7M4.5 4.5v4.2h4.2"/><text x="12" y="14.9">15</text>',
    plus: '<path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5l2.4 2.2M19.5 4.5v4.2h-4.2"/><text x="12" y="14.9">30</text>',
    bas: '<path d="M5 9l7 7 7-7"/>',
    lune: '<path d="M15 4.5a7.5 7.5 0 1 0 4.9 11.6A6 6 0 0 1 15 4.5z"/><path d="M18.5 6l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z"/>',
  };
  const esc = text => String(text ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const act = (name, label, inside, kind = '', tag = 'span') => `<${tag} class="${kind}" data-a="${name}" role="button" tabindex="0" aria-label="${label}">${inside}</${tag}>`;

  // ---------- Les mots, partagés avec la fiche, la liseuse et l'accueil ----------
  const minutes = seconds => Math.max(1, Math.ceil(seconds / 60 - .02));
  const hours = seconds => { const all = Math.max(1, Math.round(seconds / 60)); return all < 60 ? `${all}${nb}min` : `${Math.floor(all / 60)}${nb}h${all % 60 ? nb + String(all % 60).padStart(2, '0') : ''}`; };
  const words = {
    hours,
    left: seconds => seconds >= 3600 ? 'encore ' + hours(seconds) : `encore ${minutes(seconds)}${nb}min`,
    // « au chapitre 18 », « au prologue », « à l’épilogue », « à la piste 12 », « à « Remerciements » ».
    where(one) {
      if (/^Chapitre \d/.test(one.short) || one.short === 'Prologue') return 'au ' + one.short.toLowerCase();
      if (one.short === 'Épilogue') return 'à l’épilogue';
      return /^Piste \d/.test(one.short) ? 'à la ' + one.short.toLowerCase() : `à «${nb}${one.short}${nb}»`;
    },
  };
  // La lettre ornée des titres de l'app.
  const title = text => { const first = [...text][0] || ''; return /\p{L}/u.test(first) ? `<span class="in">${esc(first)}</span>${esc([...text].slice(1).join(''))}` : esc(text); };

  function drawing(book, {reading}) {
    const cover = book.coverData ? `<img src="${esc(book.coverData)}" alt="${esc('La couverture de ' + book.title)}">` : '', small = cover.replace(/alt="[^"]*"/, 'alt=""');
    const list = '<div class="ch-l" data-liste></div>';
    return `<div class="plan"><div class="halo"></div>
      <div class="haut">${act('fermer', 'Fermer la page d’écoute', svg(ICONS.bas), 'rd')}<span class="dte">${act('pilule', 'La minuterie', svg(ICONS.lune) + '<span data-mi></span>', 'pil')}${act('points', 'Les réglages de l’écoute', svg('<circle cx="5" cy="12" r=".9"/><circle cx="12" cy="12" r=".9"/><circle cx="19" cy="12" r=".9"/>', 'pl'), 'rd')}</span></div>
      <div class="cv"><div class="couv">${cover}</div></div>
      <div class="dr"><p class="ti${book.title.length > 22 ? ' long' : ''}">${title(book.title || '')}</p><span class="orn"></span><p class="au">${esc(book.author)}</p>
        <p class="lig"><span data-nom></span><em data-re></em></p><div class="ba" data-barre role="slider" tabindex="0" aria-label="Avancer dans le chapitre" aria-valuemin="0" aria-valuemax="100"><i></i></div><p class="mo" data-tout></p>
        <div class="bo lar">${act('prec', 'Chapitre d’avant', svg('<path d="M7 6v12M18 6l-8 6 8 6z"/>') + '<span data-pr></span>', 'nom')}${act('moins', 'Revenir de 15 secondes', svg(ICONS.moins, 'tx'), 'bt1')}${act('lire', 'Écouter', '<span class="ic" data-pl></span>', 'gr deg')}${act('plus', 'Avancer de 30 secondes', svg(ICONS.plus, 'tx'), 'bt1')}${act('suiv', 'Chapitre d’après', svg('<path d="M17 6v12M6 6l8 6-8 6z"/>') + '<span data-su></span>', 'nom')}</div></div>
      ${act('volet', 'Les chapitres', 'Les chapitres', 'bas', 'div')}
      <div class="pop in"><div class="me">${act('vitesse', 'Vitesse', svg('<path d="M5.2 18a8.5 8.5 0 1 1 13.6 0M12 13.5l4-4.5"/><circle cx="12" cy="13.8" r="1.1"/>') + 'Vitesse', 'r', 'div')}
        <div class="acc" data-acc="vitesse"><div><div class="co"><div class="mp">${act('vm', 'Moins vite', svg('<path d="M6 12h12"/>'))}<span class="gv"><span data-vi></span><small>×</small></span>${act('vp', 'Plus vite', svg('<path d="M6 12h12M12 6v12"/>'))}</div>${act('v1', 'Revenir à la vitesse normale', `Revenir à 1×`, 'pet', 'p')}</div></div></div>
        ${act('minuterie', 'Minuterie', svg(ICONS.lune) + 'Minuterie', 'r', 'div')}
        <div class="acc" data-acc="minuterie"><div><div class="co"><div class="pa p2">${[15, 30, 45].map(n => act('m' + n, n + ' minutes', `${n} min`)).join('')}${act('m60', '1 heure', '1 heure')}${act('mfin', 'Fin du chapitre', 'Fin du chapitre', 'tout')}</div></div></div></div>
        ${reading ? act('lisant', 'Continuer en lisant', svg(ICONS.livre) + 'Continuer en lisant', 'r', 'div') : ''}
        ${act('voiture', 'Mode voiture', svg('<path d="M4 16v-4l2-5.5h12L20 12v4zM4 12h16M6 16v2.5M18 16v2.5"/><circle cx="7.5" cy="14" r=".6"/><circle cx="16.5" cy="14" r=".6"/>') + 'Mode voiture', 'r', 'div')}</div></div>
      <div class="vo" data-vo></div>
      <div class="sh ch-v" role="group" aria-label="Les chapitres"><div class="poi" data-poi="volet"><div class="ch-t">Les chapitres<em data-ou></em></div></div>${list}</div>
      <div class="pe cv1" role="group" aria-label="Tous les chapitres"><div class="poi" data-poi="page"><div class="ht">${act('ferme-page', 'Revenir à la page d’écoute', svg(ICONS.bas), 'rd')}<div class="cp">${small}<div><p class="ti">${title(book.title || '')}</p><em data-ou></em></div></div></div></div>${list}</div>
      <div class="ml"><i class="pr"></i>${small}<p><span data-ch></span><small data-re></small></p>${act('moins', 'Revenir de 15 secondes', svg(ICONS.moins, 'tx'), 'bt1')}${act('lire', 'Écouter', '<span class="ic" data-pl></span>', 'rl dg')}</div>
      <div class="tos" role="status"><span data-to></span>${act('revenir', 'Y revenir', 'Y revenir', '', 'b')}</div>
      <div class="vt" role="group" aria-label="Mode voiture"><i class="lum"></i><div class="vc"><div class="pile">${small.replace('<img', '<img class="couv2"')}<div class="rang3">${act('moins', 'Revenir de 15 secondes', svg(ICONS.moins, 'tx'), 'petit')}<span class="rond" data-a="lire" data-pl role="button" tabindex="0" aria-label="Écouter"></span>${act('plus', 'Avancer de 30 secondes', svg(ICONS.plus, 'tx'), 'petit')}</div></div><p class="mots"><b data-ch></b><span data-re></span></p>${act('quitter', 'Quitter le mode voiture', 'Quitter', 'quitte')}</div></div>
      <p class="no" role="status"></p></div>`;
  }

  // Sa lumière : la couverture en tout petit, que l'écran étale et adoucit tout seul.
  async function glow(cover) {
    try {
      const image = new Image();
      if (/^https?:/.test(cover)) image.crossOrigin = 'anonymous';
      image.src = cover;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 24; canvas.height = 36;
      canvas.getContext('2d').drawImage(image, 0, 0, 24, 36);
      return canvas.toDataURL('image/png');
    } catch (error) { return cover; }
  }

  let shown = null;
  function open(options) {
    if (shown) return;
    shown = mount(options);
  }
  function mount({layer, close: closed, reading, closeLabel}) {
    const V = root.ElpLecteur, ec = document.createElement('div'), life = new AbortController();
    ec.id = 'elp-ecoute';
    ec.setAttribute('role', 'dialog'); ec.setAttribute('aria-modal', 'true'); ec.setAttribute('aria-label', 'Écouter ' + (V.book?.title || ''));
    ec.innerHTML = drawing(V.book, {reading});
    const q = selector => ec.querySelector(selector), qq = selector => [...ec.querySelectorAll(selector)];
    const on = (node, type, callback, extra) => node.addEventListener(type, callback, {signal: life.signal, ...extra});
    const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const plan = q('.plan'), pop = q('.pop'), vo = q('.vo'), sh = q('.sh'), pe = q('.pe'), ml = q('.ml'), vt = q('.vt'), tos = q('.tos'), no = q('.no'), pil = q('.pil'), bar = q('[data-barre]');
    const sheetList = sh.querySelector('[data-liste]'), pageList = pe.querySelector('[data-liste]');
    let view = '', turn = 0, back = null, scale = 1, hand = null, quiet = 0, drawn = null;
    if (closeLabel) q('[data-a=fermer]').setAttribute('aria-label', closeLabel);

    // ---------- Ce que la page montre ----------
    const put = (selector, text) => { for (const node of typeof selector === 'string' ? qq(selector) : [selector]) if (node.textContent !== text) node.textContent = text; };
    function lists() {
      drawn = V.list;
      for (const list of [sheetList, pageList]) list.innerHTML = V.list.map((one, n) => `<div class="r" data-a="chap" data-n="${n}" role="button" tabindex="0">${esc(one.name)}<span></span></div>`).join('');
    }
    function update() {
      if (!V.sound) return;
      if (drawn !== V.list) { lists(); update.key = ''; }
      const list = V.list, n = hand ? hand.n : V.index, one = list[n], place = V.place;
      const spent = hand ? hand.s : Math.max(0, Math.min(one.seconds, place.s - one.from)), part = Math.min(100, spent / one.seconds * 100);
      const left = V.seconds - V.elapsed + (hand ? place.s - one.from - hand.s : 0), remain = V.loading ? 'un instant…' : words.left(one.seconds - spent);
      put('[data-nom]', one.name); put('[data-ch]', one.short); put('[data-re]', remain);
      put('[data-tout]', `${Math.round((V.seconds - left) / V.seconds * 100)}${nb}% du livre, encore ${hours(left)}`);
      put('[data-ou]', `${n + 1} sur ${list.length}, encore ${hours(left)}`);
      ec.style.setProperty('--v', part.toFixed(2) + '%'); bar.style.setProperty('--v', part.toFixed(2) + '%');
      bar.setAttribute('aria-valuenow', Math.round(part)); bar.setAttribute('aria-valuetext', remain);
      put('[data-pr]', list[n - 1]?.tiny || ''); put('[data-su]', list[n + 1]?.tiny || '');
      q('[data-a=prec]').classList.toggle('hide', n === 0); q('[data-a=suiv]').classList.toggle('hide', n === list.length - 1);
      const icon = V.wanted ? 'pause' : 'joue';
      for (const node of qq('[data-pl]')) if (node.dataset.pl !== icon) { node.dataset.pl = icon; node.innerHTML = svg(ICONS[icon], 'pl'); node.closest('[data-a]').setAttribute('aria-label', V.wanted ? 'Mettre en pause' : 'Écouter'); }
      ec.classList.toggle('attend', V.loading);
      put('[data-vi]', String(V.rate).replace('.', ','));
      q('[data-a=v1]').style.visibility = V.rate === 1 ? 'hidden' : '';
      const timer = V.timer, moon = !timer ? 0 : 'chapter' in timer ? minutes((one.seconds - spent) / V.rate) : Math.ceil(timer.left / 60000);
      pil.classList.toggle('on', Boolean(moon));
      if (moon) put('[data-mi]', moon >= 60 ? `1${nb}h${moon > 60 ? nb + String(moon - 60).padStart(2, '0') : ''}` : `${moon}${nb}min`);
      for (const k of [15, 30, 45, 60]) q(`[data-a=m${k}]`).classList.toggle('ici', timer?.minutes === k);
      q('[data-a=mfin]').classList.toggle('ici', Boolean(timer && 'chapter' in timer));
      if (update.key !== n) {
        update.key = n;
        for (const node of qq('[data-n]')) { const k = Number(node.dataset.n); node.classList.toggle('deg', k === n); node.classList.toggle('pale', k < n); node.toggleAttribute('aria-current', k === n); if (k !== n) put(node.lastElementChild, hours(list[k].seconds)); }
      }
      for (const node of qq('.ch-l .deg span')) put(node, remain);
    }
    function tell(text, time = 4200) { no.textContent = text; no.classList.add('on'); clearTimeout(quiet); quiet = setTimeout(() => no.classList.remove('on'), time); }
    function offer(text, label, action) {
      put('[data-to]', text); put('[data-a=revenir]', label); q('[data-a=revenir]').setAttribute('aria-label', label); back = action;
      const mine = action;
      setTimeout(() => { if (back === mine && (view === 'ecoute' || view === 'voiture')) tos.classList.add('on'); }, calm() ? 0 : 260);
      clearTimeout(tos.end); tos.end = setTimeout(() => tos.classList.remove('on'), 8000);
    }

    // ---------- Les vues : ecoute, menu, volet, page, voiture ----------
    function go(next, {force} = {}) {
      if (next === view && !force) return;
      const before = view; view = next;
      pop.classList.toggle('on', next === 'menu');
      if (next !== 'page') vo.classList.toggle('on', next === 'menu' || next === 'volet');
      vo.classList.toggle('clair', next === 'menu' || before === 'menu' && next !== 'volet');
      if (next !== 'menu') for (const node of qq('.acc')) node.classList.remove('on');
      if (next === 'volet') { sh.style.height = ''; if (before !== 'page') centre(sheetList, 2); }
      if (next !== 'page') sh.classList.toggle('on', next === 'volet');
      sh.style.transform = '';
      if (next !== 'volet' && next !== 'page') sh.style.height = '';
      if (next === 'page') {
        pe.classList.remove('bas1'); pe.style.transform = '';
        setTimeout(() => { if (view !== 'page') return; sh.classList.add('tire'); vo.classList.add('tire'); sh.classList.remove('on'); vo.classList.remove('on'); sh.style.height = ''; void sh.offsetWidth; sh.classList.remove('tire'); vo.classList.remove('tire'); }, 260);
      } else if (before === 'page') { pe.classList.add('bas1'); setTimeout(() => { if (view !== 'page') pe.classList.remove('bas1'); }, 360); }
      pe.classList.toggle('on', next === 'page'); ml.classList.toggle('on', next === 'page'); vt.classList.toggle('on', next === 'voiture');
      for (const [node, open] of [[pop, next === 'menu'], [sh, next === 'volet'], [pe, next === 'page'], [ml, next === 'page'], [vt, next === 'voiture']]) node.inert = !open;
      for (const node of qq('.haut,.dr,.bas')) node.inert = next !== 'ecoute' && !(next === 'menu' && node.matches('.haut'));
      if (next !== 'ecoute') tos.classList.remove('on');
      // Le bouton touché peut disparaître avec sa vue : la page garde le clavier, sinon Échap ne répond plus.
      if (before && (!ec.contains(document.activeElement) || document.activeElement.closest('[inert]'))) ec.focus({preventScroll: true});
      if (before === 'voiture' || next === 'voiture') { V.setCar(next === 'voiture'); awake(next === 'voiture'); }
    }
    // En voiture, l'écran reste allumé.
    let lamp = null;
    async function awake(wanted) { try { if (wanted) lamp = await navigator.wakeLock?.request('screen'); else { await lamp?.release(); lamp = null; } } catch (error) { /* refusé par l'appareil */ } }
    function centre(list, above) { const row = list.querySelector('.deg'); if (row) list.scrollTop = Math.max(0, row.offsetTop - list.offsetTop - row.offsetHeight * (getComputedStyle(list).display === 'grid' ? Math.min(above, 1) : above)); }
    function grow() {
      const first = [...sheetList.children].find(row => row.offsetTop - sheetList.offsetTop >= sheetList.scrollTop - 4);
      sh.classList.remove('tire'); sh.style.height = '100%';
      const mine = ++turn;
      setTimeout(() => { if (mine !== turn) return; const row = first && pageList.querySelector(`[data-n="${first.dataset.n}"]`); if (row) pageList.scrollTop = Math.max(0, row.offsetTop - pageList.offsetTop); go('page'); }, calm() ? 0 : 190);
    }
    function pick(n) {
      if (n === V.index) { go('ecoute'); return; }
      const from = V.place, name = V.list[V.index], far = V.elapsed > 20;
      V.chapter(n); if (!V.wanted) V.play();
      go('ecoute');
      if (far) offer(`Tu étais ${words.where(name)}`, 'Y revenir', () => V.go(from.t, from.s));
    }
    const unfold = name => { for (const node of qq('.acc')) node.classList.toggle('on', node.dataset.acc === name && !node.classList.contains('on')); };
    const set = value => V.setTimer(V.timer && (value === 'chapter' ? 'chapter' in V.timer : V.timer.minutes === value) ? null : value);
    const actions = {
      lire: () => V.toggle(), moins: () => V.move(-15), plus: () => V.move(30), prec: () => V.chapter(V.index - 1), suiv: () => V.chapter(V.index + 1),
      points: () => go(view === 'menu' ? 'ecoute' : 'menu'), pilule() { if (view !== 'menu') go('menu'); if (!q('.acc[data-acc=minuterie]').classList.contains('on')) unfold('minuterie'); },
      vitesse: () => unfold('vitesse'), minuterie: () => unfold('minuterie'), vm: () => V.setRate(V.rate - .1), vp: () => V.setRate(V.rate + .1), v1: () => V.setRate(1),
      m15: () => set(15), m30: () => set(30), m45: () => set(45), m60: () => set(60), mfin: () => set('chapter'),
      lisant() { close(true); reading?.(); }, fermer: () => close(), volet: () => go('volet'), 'ferme-page': () => go('ecoute'), voiture: () => go('voiture'), quitter: () => go('ecoute'),
      chap: node => pick(Number(node.dataset.n)), revenir() { const action = back; back = null; tos.classList.remove('on'); action?.(); },
    };

    // ---------- Les gestes ----------
    let stray = 0;
    on(ec, 'click', event => {
      if (Date.now() < stray) { stray = 0; return; }
      const node = event.target.closest('[data-a]');
      if (node && ec.contains(node)) { actions[node.dataset.a]?.(node); update(); return; }
      if (event.target.closest('[data-vo]')) go('ecoute');
    });
    on(ec, 'keydown', event => {
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); if (view !== 'ecoute') go('ecoute'); else close(); return; }
      if (event.target === bar && /^Arrow(Left|Right)$/.test(event.key)) { event.preventDefault(); V.move(event.key === 'ArrowLeft' ? -15 : 30); return; }
      if ((event.key === 'Enter' || event.key === ' ') && event.target.dataset?.a) { event.preventDefault(); actions[event.target.dataset.a]?.(event.target); update(); }
    });
    for (const node of [ec, plan, vt, pe]) on(node, 'scroll', () => { node.scrollTop = node.scrollLeft = 0; });
    // La barre du chapitre, sous le doigt : la voix saute quand il se lève.
    on(bar, 'pointerdown', event => {
      if (hand) return;
      bar.setPointerCapture(event.pointerId); bar.classList.add('tire');
      const line = bar.firstElementChild, n = V.index, one = V.list[n];
      const follow = x => { const box = line.getBoundingClientRect(); hand = {n, s: Math.min(1, Math.max(0, (x - box.left) / box.width)) * (one.seconds - 1)}; update(); };
      const move = next => { if (next.pointerId === event.pointerId) follow(next.clientX); };
      const up = next => {
        if (next.pointerId !== event.pointerId) return;
        const s = hand.s; hand = null; bar.classList.remove('tire');
        for (const [type, callback] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) bar.removeEventListener(type, callback);
        if (next.type !== 'pointercancel') V.chapter(n, s);
        update();
      };
      follow(event.clientX);
      for (const [type, callback] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) bar.addEventListener(type, callback);
    });
    // Les volets, tirés au doigt : ils suivent, puis finissent selon l'élan ou la distance.
    function drag(node, {begin, follow, end}) {
      on(node, 'pointerdown', event => {
        if (node.held || event.button && event.pointerType === 'mouse') return;
        const button = event.target.closest('[data-a]');
        if (button && button !== node) return;
        node.held = true;
        const from = event.clientY;
        let y = from, time = event.timeStamp, speed = 0, moving = false;
        const move = next => {
          if (next.pointerId !== event.pointerId) return;
          const distance = (next.clientY - from) / scale;
          if (!moving) { if (Math.abs(distance) < 6) return; moving = true; node.setPointerCapture(event.pointerId); begin?.(); }
          const wait = next.timeStamp - time;
          if (wait > 0) speed = .6 * speed + .4 * ((next.clientY - y) / scale / wait);
          y = next.clientY; time = next.timeStamp; follow(distance);
        };
        const up = next => {
          if (next.pointerId !== event.pointerId) return;
          node.held = false;
          for (const [type, callback] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) removeEventListener(type, callback);
          if (!moving) return;
          stray = Date.now() + 350;
          if (next.timeStamp - time > 90) speed = 0;
          end((next.clientY - from) / scale, speed, next.type === 'pointercancel');
        };
        for (const [type, callback] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) addEventListener(type, callback);
      });
    }
    const tall = () => plan.offsetHeight * .75;
    drag(q('.bas'), {begin() { sh.style.height = ''; centre(sheetList, 2); sh.classList.add('tire'); sh.style.visibility = 'visible'; vo.classList.remove('clair'); },
      follow(d) { sh.style.transform = `translateY(${Math.max(tall() + Math.min(0, d), 0)}px)`; },
      end(d, speed, lost) { sh.classList.remove('tire'); void sh.offsetWidth; sh.style.visibility = ''; sh.style.transform = ''; if (!lost && (d < -90 || speed < -.35)) go('volet'); }});
    drag(q('[data-poi=volet]'), {begin() { sh.classList.add('tire'); },
      follow(d) { if (d > 0) { sh.style.height = ''; sh.style.transform = `translateY(${d}px)`; } else { sh.style.transform = ''; sh.style.height = Math.min(plan.offsetHeight, tall() - d) + 'px'; } },
      end(d, speed, lost) {
        sh.classList.remove('tire'); void sh.offsetWidth;
        if (!lost && d > 0 && (d > 110 || speed > .45)) { sh.style.transform = ''; go('ecoute'); }
        else if (!lost && d < 0 && (d < -60 || speed < -.35)) grow();
        else { sh.style.transform = ''; sh.style.height = tall() + 'px'; setTimeout(() => { if (view === 'volet' && sh.style.height !== '100%' && !sh.classList.contains('tire')) sh.style.height = ''; }, 340); }
      }});
    drag(q('[data-poi=page]'), {begin() { pe.classList.add('tire'); }, follow(d) { pe.style.transform = `translateY(${d > 0 ? d : d * .12}px)`; },
      end(d, speed, lost) { pe.classList.remove('tire'); void pe.offsetWidth; if (!lost && d > 0 && (d > 130 || speed > .45)) go('ecoute'); pe.style.transform = ''; }});
    // Tirer la couverture vers le bas ferme la page, comme les volets de l'app.
    drag(q('.cv'), {begin() { ec.style.transition = 'none'; }, follow(d) { ec.style.transform = d > 0 ? `translateY(${d * scale}px)` : ''; },
      end(d, speed, lost) { ec.style.transition = ''; void ec.offsetWidth; ec.style.transform = ''; if (!lost && d > 0 && (d > 130 || speed > .5)) close(); }});

    // ---------- La taille de l'écran ----------
    function fit() {
      const W = ec.clientWidth, H = ec.clientHeight, short = W > H && H < 560;
      const format = W > H ? 'couche' : W < 680 ? 'tel' : 'debout';
      let w = W, h = H; scale = 1;
      if (short) { w = Math.max(1280, 650 * W / H); scale = W / w; h = H / scale; }
      else if (format === 'tel' && W < 360) { w = 360; scale = W / w; h = H / scale; }
      plan.style.cssText = scale === 1 ? '' : `width:${w}px;height:${h}px;transform:scale(${scale})`;
      if (!ec.classList.contains(format)) { ec.classList.remove('tel', 'debout', 'couche'); ec.classList.add(format); }
      const safe = parseFloat(getComputedStyle(q('.haut')).paddingTop) - (format === 'tel' ? 17 : 22) || 0;
      ec.style.setProperty('--k', format === 'tel' ? Math.min(1.08, Math.max(.82, (h - safe) / 844)).toFixed(3) : format === 'debout' ? Math.min(1.6, Math.max(1.12, (h - safe) / 1232 * 1.5)).toFixed(3) : '');
      if (format === 'couche') ec.style.removeProperty('--k');
      ec.classList.toggle('court', short);
      if (view === 'volet') centre(sheetList, 2);
    }

    // ---------- Ouvrir, fermer ----------
    function heard(kind) {
      if (kind === 'close') { close(true); return; }
      if (kind === 'error') { const problem = V.error; if (problem?.relink) offer(problem.text, 'Relier', () => root.ElpEcouter?.relink()); else if (problem) tell(problem.text, 7000); }
      if (kind === 'timer' && !V.timer && !V.wanted) tell('La minuterie a arrêté la voix.');
      update();
    }
    const off = V.on(heard);
    function close(quickly = false) {
      if (shown !== page) return;
      shown = null; off(); life.abort(); clearTimeout(quiet); clearTimeout(tos.end);
      if (view === 'voiture') { V.setCar(false); void awake(false); }
      ec.inert = true; ec.classList.remove('la'); ec.style.transform = '';
      setTimeout(() => ec.remove(), calm() ? 0 : 320);
      closed?.(quickly);
    }
    const page = {close, update, get view() { return view; }};
    (layer || document.body).append(ec);
    fit(); lists(); update(); go('ecoute', {force: true});
    on(window, 'resize', fit);
    const size = new ResizeObserver(fit); size.observe(ec); life.signal.addEventListener('abort', () => size.disconnect());
    requestAnimationFrame(() => requestAnimationFrame(() => ec.classList.add('la')));
    ec.tabIndex = -1; ec.focus({preventScroll: true});
    const cover = V.book?.coverData;
    if (cover) void glow(cover).then(src => { q('.halo').style.backgroundImage = `url("${src}")`; ec.style.setProperty('--lumiere', `url("${src}")`); });
    if (V.error) heard('error');
    return page;
  }
  root.ElpPageEcoute = {open, close: quickly => shown?.close(quickly), get shown() { return Boolean(shown); }, words, ICONS, svg, title, esc};
})(globalThis);
