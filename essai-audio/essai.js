(() => {
  const $ = selector => document.querySelector(selector);
  const iphone = /iPhone|iPod/.test(navigator.userAgent), ipad = /iPad/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  const android = /Android/.test(navigator.userAgent), phone = iphone || android && /Mobile/.test(navigator.userAgent);
  const device = iphone ? 'iPhone' : ipad ? 'iPad' : phone ? 'téléphone' : android ? 'tablette' : 'appareil';
  const yours = device === 'tablette' ? 'ta tablette' : 'ton ' + device;
  const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const stop = 'M6 12.5l4 4 8-9', cross = 'M7 7l10 10M17 7L7 17';
  const clock = seconds => {
    const all = Math.max(0, Math.round(seconds || 0)), h = Math.floor(all / 3600), m = Math.floor(all % 3600 / 60), s = String(all % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
  };
  const span = seconds => { const all = Math.round(seconds); return all < 60 ? `${all} s` : all < 3600 ? `${Math.floor(all / 60)} min ${String(all % 60).padStart(2, '0')}` : `${Math.floor(all / 3600)} h ${String(Math.floor(all % 3600 / 60)).padStart(2, '0')}`; };
  const weight = size => size >= 1e9 ? (size / 1e9).toFixed(1).replace('.', ',') + ' Go' : Math.max(1, Math.round(size / 1e6)) + ' Mo';

  // ——— Ce que l'essai retient, sur cet appareil seulement ———
  const KEY = 'essai-audio'; let erased = false;
  let kept = {journal: [], etats: {}};
  try { kept = {...kept, ...JSON.parse(localStorage.getItem(KEY) || '{}')}; } catch (error) { /* rien de gardé */ }
  const keep = () => { if (erased) return; try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (error) { /* page privée */ } };
  const note = (words, extra = '') => {
    kept.journal.push(`${new Date().toLocaleTimeString('fr-FR')}${document.hidden ? ' [éteint]' : ''} ${words}${extra ? ' ' + extra : ''}`);
    kept.journal = kept.journal.slice(-260); keep();
  };
  const base = () => new Promise((done, fail) => {
    const open = indexedDB.open('essai-audio', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('livre');
    open.onsuccess = () => done(open.result); open.onerror = () => fail(open.error);
  });
  const store = async (mode, act) => {
    const db = await base();
    try { return await new Promise((done, fail) => { const deal = db.transaction('livre', mode), ask = act(deal.objectStore('livre')); deal.oncomplete = () => done(ask?.result); deal.onerror = deal.onabort = () => fail(deal.error); }); }
    finally { db.close(); }
  };

  // ——— Le lecteur ———
  const audio = new Audio(); audio.preload = 'auto';
  let parts = [], broken = false, index = 0, url = '', wanted = false, commanded = 0, seeking = false;
  const button = $('#lecture'), bar = $('#barre');
  const say = () => { button.textContent = wanted ? 'Pause' : 'Écouter'; if ('mediaSession' in navigator) navigator.mediaSession.playbackState = wanted ? 'playing' : 'paused'; };
  const inFile = () => `fichier ${index + 1}/${parts.length} à ${clock(audio.currentTime)}`;
  const chapter = () => parts[index]?.infos.chapters.filter(one => one.start <= audio.currentTime + .2).at(-1)?.title || '';
  let shown = '';
  function announce() {
    if (!('mediaSession' in navigator) || !parts.length) return;
    const infos = parts[index].infos, title = chapter() || infos.title || parts[index].name.replace(/\.[^.]+$/, '');
    if (shown === index + title) return; shown = index + title;
    const cover = parts.find(part => part.cover)?.cover;
    navigator.mediaSession.metadata = new MediaMetadata({title, artist: infos.author || '', album: infos.album || infos.title || '',
      artwork: cover ? [{src: cover, sizes: '512x512', type: 'image/jpeg'}] : [{src: new URL('app-512.png', location.href).href, sizes: '512x512', type: 'image/png'}]});
  }
  function place() {
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState || !Number.isFinite(audio.duration)) return;
    try { navigator.mediaSession.setPositionState({duration: audio.duration, position: Math.min(audio.currentTime, audio.duration), playbackRate: audio.playbackRate}); } catch (error) { /* durée pas encore sûre */ }
  }
  function load(next, at = 0) {
    index = next;
    if (url) URL.revokeObjectURL(url);
    const part = parts[index], file = part.file;
    if (!file) { const wait = index; note('Piste pas prête', part.name); ready(wait).then(() => { if (index === wait) { const go = wanted; load(wait, at); if (go) play('piste prête'); } }).catch(error => fail(error)); return; }
    url = URL.createObjectURL(file.slice(0, file.size, ElpAudio.type({name: part.name, type: file.type})));
    audio.src = url; audio.load();
    for (const [i, other] of parts.entries()) if (other.entry && other.entry.method !== 0 && i !== index && i !== index + 1) other.file = null;
    if (parts[index + 1]) ready(index + 1).catch(error => note('Piste suivante illisible', error.message));
    if (part.zip && kept.garde) guard().catch(error => note('Copie impossible', error?.name || ''));
    if (at) audio.addEventListener('loadedmetadata', () => { audio.currentTime = at; }, {once: true});
    announce();
  }
  // Piste d'un ZIP : ouverte avant qu'on en ait besoin, pour s'enchaîner écran éteint.
  const ready = async place => {
    const part = parts[place];
    if (!part.file && !part.zip) throw Error('Piste pas gardée dans l’essai');
    if (!part.file) part.file = await (part.opening ||= ElpAudioZip.track(part.zip, part.source, part.entry).finally(() => { part.opening = null; }));
    return part;
  };
  // Un livre audio en ZIP pèse souvent plus d'1 Go : l'essai garde seulement la piste en cours et les deux suivantes.
  let guarding = Promise.resolve();
  const guard = () => guarding = guarding.catch(() => {}).then(async () => {
    const near = [index, index + 1, index + 2].filter(place => parts[place]), all = parts;
    if (!all[near[0]]?.entry) return;
    await store('readwrite', shelf => shelf.put(all.map(({name, size, infos, entry, duration}) => ({name, size, entry, duration, infos: {...infos, cover: undefined}})), 'plan'));
    const there = await store('readonly', shelf => shelf.getAllKeys());
    for (const place of near) if (!there.includes('piste' + place)) {
      const part = all[place]; if (!part.file && !part.zip) break;
      const body = await (part.file || (await ready(place)).file).arrayBuffer();
      await store('readwrite', shelf => shelf.put(new Blob([body]), 'piste' + place));
    }
    await store('readwrite', shelf => { for (const name of there) if (String(name).startsWith('piste') && !near.includes(Number(String(name).slice(5)))) shelf.delete(name); return null; });
  });
  const fail = error => { wanted = false; broken = true; say(); note('Piste illisible', error?.message || ''); state('livre', 'non', parts[index]?.zip ? 'Une piste de ce livre ne s’ouvre pas.' : 'L’essai n’a gardé que trois pistes. Choisis ton livre de nouveau pour la suite.'); draw(); };
  async function play(from) {
    wanted = true; commanded = Date.now(); say();
    if (!parts[index].file) return;
    try { await audio.play(); note('Lecture', `(${from}) ${inFile()}`); } catch (error) { wanted = false; say(); note('Lecture refusée', `(${from}) ${error.name}`); }
  }
  function pause(from) { wanted = false; commanded = Date.now(); note('Pause', `(${from}) ${inFile()}`); audio.pause(); say(); }
  function jump(by, from) { const end = Number.isFinite(audio.duration) ? audio.duration - 1 : Infinity; audio.currentTime = Math.max(0, Math.min(end, audio.currentTime + by)); place(); note(by > 0 ? 'Avance' : 'Recul', `(${from}) ${inFile()}`); }

  // ——— Ce qui se passe écran éteint ———
  let away = null;      // début de l'absence
  let stopped = 0;      // pause en cours pendant l'absence
  const gone = () => { away = {at: Date.now(), index, time: audio.currentTime, playing: wanted, rest: 0, passed: 0, pauses: [], cuts: 0, moves: 0, changes: 0}; stopped = wanted ? 0 : Date.now(); note('Écran éteint', inFile()); };
  function back() {
    if (!away) return;
    const trip = away, now = Date.now(); away = null;
    if (stopped) trip.rest += now - stopped;
    const time = (now - trip.at - trip.rest) / 1000;
    const heard = index === trip.index && !trip.changes ? audio.currentTime - trip.time : trip.passed + audio.currentTime - (trip.changes ? 0 : trip.time);
    note('Écran rallumé', `après ${span((now - trip.at) / 1000)}, attendu ${span(Math.max(0, time))}, entendu ${span(Math.max(0, heard - trip.moves))}, ${inFile()}${audio.paused ? ', arrêté' : ''}`);
    const real = heard - trip.moves, whole = time > 5 && real >= time * .95 - 3;
    if (trip.playing || trip.pauses.length) {
      if (trip.cuts) { if (state('eteint') !== 'oui') state('eteint', 'non', `La lecture s’est mise en pause sans toi, au bout de ${span(Math.max(0, real))}.`); }
      else if (whole && time >= 100) { const best = Math.max(time, kept.longue || 0); kept.longue = best; state('eteint', 'oui', `${span(time)} d’écoute écran éteint, sans coupure.`); }
      else if (whole && state('eteint') !== 'oui') state('eteint', '', `${span(time)} sans coupure. Il en faut presque 2 minutes : recommence un peu plus longtemps.`);
      else if (!whole && time > 20) state('eteint', 'non', `Le son s’est arrêté : ${span(Math.max(0, real))} entendues sur ${span(time)}.`);
    }
    const resumed = trip.pauses.find(one => one.back && one.length >= 20);
    if (resumed) {
      if (audio.paused && wanted) state('pause', 'non', 'La lecture est repartie, puis elle s’est arrêtée.');
      else state('pause', 'oui', `Repartie après ${span(resumed.length)} de pause, écran éteint.`);
    } else if (trip.pauses.length && state('pause') !== 'oui') state('pause', '', trip.pauses.some(one => one.back) ? 'La pause était un peu courte : attends une minute avant de relancer.' : 'Pause bien reçue. La lecture n’est pas repartie pendant que l’écran était éteint.');
    if (trip.skipped && state('sauts') !== 'oui') state('sauts', trip.skipped.size > 1 ? 'oui' : '', trip.skipped.size > 1 ? 'Avancer et reculer marchent écran éteint.' : trip.skipped.has('avance') ? 'Avancer marche. Essaie aussi de reculer.' : 'Reculer marche. Essaie aussi d’avancer.');
    if (trip.ended) {
      if (trip.followed) state('suite', 'oui', 'Le fichier suivant a démarré tout seul, écran éteint.');
      else state('suite', 'non', 'Le fichier suivant n’a pas démarré écran éteint.');
    }
    save(); draw();
  }
  document.addEventListener('visibilitychange', () => document.hidden ? gone() : back());
  addEventListener('pagehide', () => save());

  audio.addEventListener('play', () => {
    if (away && stopped) { const length = (Date.now() - stopped) / 1000; away.rest += Date.now() - stopped; stopped = 0; const last = away.pauses.at(-1); if (last && !last.back) Object.assign(last, {back: true, length}); }
    if (!wanted) { wanted = true; note('Lecture relancée par l’appareil', inFile()); }
    say(); place();
  });
  audio.addEventListener('pause', () => {
    if (audio.ended) return;
    const mine = Date.now() - commanded < 1500;
    if (away && !stopped) { stopped = Date.now(); away.pauses.push({at: stopped}); if (!mine) away.cuts += 1; }
    if (wanted && !mine) note('Pause faite par l’appareil', inFile());
    wanted = false; say(); save();
  });
  audio.addEventListener('ended', () => {
    note('Fin du fichier', `${index + 1}/${parts.length}`);
    if (away) { away.passed += audio.duration - (away.changes ? 0 : away.time); away.changes += 1; away.ended = true; }
    if (index + 1 < parts.length) { load(index + 1); play('fichier suivant'); }
    else { wanted = false; if (away) { away.ended = away.changes > 1; if (!stopped) stopped = Date.now(); } say(); }
  });
  audio.addEventListener('playing', () => { if (away?.changes) away.followed = true; });
  for (const name of ['stalled', 'waiting', 'emptied', 'abort']) audio.addEventListener(name, () => { if (away) note('Signal', name); });
  audio.addEventListener('error', () => {
    note('Erreur du lecteur', `${audio.error?.code} ${audio.error?.message || ''}`);
    wanted = false; broken = true; say();
    state('livre', 'non', `Ton ${device} ne sait pas lire ce fichier (${parts[index]?.infos.format || 'format inconnu'}).`.replace('Ton tablette', 'Ta tablette')); draw();
  });
  let last = 0;
  audio.addEventListener('loadedmetadata', () => { place(); tick(); });
  let pulse = null;
  audio.addEventListener('timeupdate', () => {
    const now = Date.now();
    if (pulse && pulse.index === index && now - pulse.at > 5000 && wanted) note('Page endormie', `${span((now - pulse.at) / 1000)}, son avancé de ${span(Math.max(0, audio.currentTime - pulse.time))}`);
    pulse = {at: now, time: audio.currentTime, index};
  });
  audio.addEventListener('pause', () => { pulse = null; });
  audio.addEventListener('timeupdate', () => { if (Date.now() - last > 900) { last = Date.now(); tick(); announce(); if (Math.round(audio.currentTime) % 5 === 0) save(); } });
  const save = () => { if (parts.length && !erased) { kept.place = {index, time: audio.currentTime}; keep(); } };
  function tick() {
    const whole = Number.isFinite(audio.duration) ? audio.duration : 0;
    if (!seeking) bar.value = whole ? audio.currentTime / whole * 1000 : 0;
    $('#temps').firstElementChild.textContent = clock(audio.currentTime);
    $('#temps').lastElementChild.textContent = clock(whole);
    if (whole && parts[index] && !parts[index].duration) { parts[index].duration = whole; describe(); }
  }
  if ('mediaSession' in navigator) for (const [name, act] of Object.entries({
    play: () => play('écran verrouillé'), pause: () => pause('écran verrouillé'),
    seekbackward: event => { skip('recul', -(event.seekOffset || 15)); }, seekforward: event => { skip('avance', event.seekOffset || 30); },
    seekto: event => { if (away) away.moves += event.seekTime - audio.currentTime; audio.currentTime = event.seekTime; place(); }
  })) try { navigator.mediaSession.setActionHandler(name, act); } catch (error) { note('Commande absente', name); }
  function skip(name, by) { const before = audio.currentTime; jump(by, 'écran verrouillé'); if (away) { away.moves += audio.currentTime - before; (away.skipped ||= new Set()).add(name); } }

  button.addEventListener('click', () => wanted ? pause('page') : play('page'));
  $('#recule').addEventListener('click', () => jump(-15, 'page'));
  $('#avance').addEventListener('click', () => jump(30, 'page'));
  bar.addEventListener('input', () => { seeking = true; $('#temps').firstElementChild.textContent = clock(bar.value / 1000 * (audio.duration || 0)); });
  bar.addEventListener('change', () => { seeking = false; if (Number.isFinite(audio.duration)) { audio.currentTime = bar.value / 1000 * audio.duration; place(); save(); } });

  // ——— Le livre choisi ———
  function describe() {
    const infos = parts[0].infos, many = parts.length > 1, chapters = parts.reduce((sum, part) => sum + part.infos.chapters.length, 0);
    const length = parts.every(part => part.duration || part.infos.duration) ? parts.reduce((sum, part) => sum + (part.duration || part.infos.duration), 0) : 0;
    $('#titre').textContent = (many ? infos.album || infos.title : infos.title || infos.album) || (kept.zip || parts[0].name).replace(/\.[^.]+$/, '');
    const facts = [infos.author, infos.voice && infos.voice !== infos.author ? 'lu par ' + infos.voice : '', many ? parts.length + ' fichiers ' + infos.format + (kept.zip ? ' dans un ZIP' : '') : 'un seul fichier ' + infos.format + (kept.zip ? ' dans un ZIP' : ''),
      chapters ? chapters + (chapters > 1 ? ' chapitres trouvés' : ' chapitre trouvé') : 'aucun chapitre indiqué dedans', length ? span(length) : '', weight(parts.reduce((sum, part) => sum + part.size, 0))];
    const line = facts.filter(Boolean).join(', ') + '.'; $('#infos').textContent = line[0].toUpperCase() + line.slice(1);
    kept.livre = {titre: $('#titre').textContent, details: $('#infos').textContent, noms: parts.slice(0, 4).map(part => part.name), couverture: parts.some(part => part.cover)};
    const cover = parts.find(part => part.cover)?.cover, image = $('#couverture');
    image.hidden = !cover; if (cover && image.src !== cover) image.src = cover;
    $('.lecteur').hidden = false; keep();
  }
  async function again(plan) {
    parts = plan.map(part => ({...part, cover: ''}));
    for (const [place, part] of parts.entries()) part.file = (await store('readonly', shelf => shelf.get('piste' + place))) || null;
    const at = kept.place && parts[kept.place.index]?.file ? kept.place : null;
    if (!at) throw Error('Piste absente');
    load(at.index, at.time); describe(); say();
    return at;
  }
  async function take(files, saved) {
    const list = []; let zipped = '', compressed = 0;
    for (const file of files) {
      if (!/\.zip$/i.test(file.name) && file.type !== 'application/zip') { const infos = await ElpAudio.read(file); list.push({file, name: file.name, size: file.size, infos, cover: infos.cover ? URL.createObjectURL(infos.cover) : ''}); continue; }
      const source = ElpAudioZip.device(file), inside = await ElpAudioZip.open(source); zipped = file.name;
      note('ZIP ouvert', `${inside.audio.length} pistes, ${inside.images.length} images, autres : ${inside.others.slice(0, 5).map(one => one.name).join(' ; ') || 'rien'}`);
      if (!inside.audio.length) { state('livre', 'non', 'Je n’ai trouvé aucune piste audio dans ce ZIP.'); draw(); return; }
      if (inside.audio.some(one => one.secret)) { state('livre', 'non', 'Ce ZIP est protégé par un mot de passe.'); draw(); return; }
      const image = inside.images.length ? URL.createObjectURL(await ElpAudioZip.track(file, source, inside.images.sort((a, b) => b.size - a.size)[0])) : '';
      compressed += inside.audio.filter(one => one.method !== 0).length;
      const first = inside.audio.reduce((low, one) => one.path.localeCompare(low.path, 'fr', {numeric: true}) < 0 ? one : low);
      for (const entry of inside.audio) {
        const piece = entry.method === 0 || entry === first ? await ElpAudioZip.track(file, source, entry) : null;
        const infos = piece ? await ElpAudio.read(new File([piece], entry.name)) : {format: entry.name.split('.').pop().toUpperCase(), chapters: []};
        list.push({file: piece, zip: file, source, entry, name: entry.name, size: entry.size, infos, cover: image || (infos.cover ? URL.createObjectURL(infos.cover) : '')});
      }
    }
    kept.zip = zipped; if (compressed) note('Pistes compressées dans le ZIP', compressed);
    const locked = list.find(part => part.infos.locked);
    if (locked) { note('Fichier verrouillé', locked.infos.format); state('livre', 'non', 'Ce fichier est verrouillé par la boutique qui l’a vendu : il ne s’ouvre que dans son appli. Essaies-en un autre.'); draw(); return; }
    kept.garde = saved ? kept.garde : 0; parts = ElpAudio.sort(list); broken = false; wanted = false; audio.pause(); shown = '';
    const at = saved && kept.place && parts[kept.place.index] ? kept.place : {index: 0, time: 0};
    load(at.index, at.time); describe(); say();
    if (saved) return at;
    note('Livre choisi', `${kept.livre.titre} : ${kept.livre.details} ${parts.slice(0, 4).map(part => part.name + ' (' + weight(part.size) + ')').join(' ; ')}`);
    state('livre', 'oui', 'Ton livre est ouvert. Copie sur l’appareil en cours…'); draw();
    const began = Date.now();
    try {
      await navigator.storage?.persist?.();
      await store('readwrite', shelf => { shelf.clear(); return zipped ? null : shelf.put([...files], 'fichiers'); });
      if (zipped) await guard();
      kept.garde = Date.now(); note('Copie gardée', `en ${span((Date.now() - began) / 1000)}`); if (!broken) state('livre', 'oui', zipped ? 'Ton livre est ouvert. L’essai garde la piste en cours et les deux suivantes.' : 'Ton livre est ouvert et gardé dans l’essai.');
    } catch (error) { kept.garde = 0; note('Copie impossible', error?.name || ''); state('livre', 'oui', 'Ton livre est ouvert, mais l’appareil n’a pas voulu le garder.'); state('rouvre', 'non', 'Le livre n’a pas pu être gardé sur l’appareil.'); }
    draw();
  }
  $('#fichiers').addEventListener('change', event => { const files = [...event.target.files]; event.target.value = ''; if (files.length) take(files).catch(error => { note('Ouverture ratée', error?.message || ''); state('livre', 'non', 'Je n’ai pas réussi à ouvrir ce fichier.'); draw(); }); });

  // ——— Les étapes ———
  const lock = `verrouille ${yours}`;
  const list = [
    {id: 'livre', titre: 'Choisis un de tes livres audio', texte: [iphone || ipad ? 'Touche le bouton, puis la ligne avec un petit dossier : <b>Choisir le fichier</b>. Ton ZIP marche tel quel, pas besoin de l’ouvrir avant. Si ton livre est en plusieurs fichiers, touche-les tous.' : 'Ton ZIP marche tel quel. Si ton livre est en plusieurs fichiers, appuie longtemps sur le premier, puis touche les autres.'], geste: ['Choisir mon livre audio', () => $('#fichiers').click()], sansNon: true},
    {id: 'eteint', titre: `Écoute, ${device === 'tablette' ? 'tablette éteinte' : device + ' éteint'}`, texte: [`Touche <b>Écouter</b>, ${lock} et laisse jouer 2 minutes. Ensuite, reviens ici.`]},
    {id: 'pause', titre: 'Mets en pause, puis relance', texte: [`Touche <b>Écouter</b> et ${lock}. Allume l’écran sans déverrouiller et touche pause. Attends 1 minute, touche lecture, écoute quelques secondes, puis reviens ici.`]},
    {id: 'sauts', titre: 'Avance et recule sans déverrouiller', texte: [`Pendant l’écoute, ${lock}, allume l’écran et touche les flèches pour avancer, puis pour reculer. Reviens ici.`]},
    {id: 'suite', titre: 'Passe au fichier suivant', texte: [`Touche le bouton : la lecture part 30 secondes avant la fin d’un fichier. ${lock[0].toUpperCase() + lock.slice(1)} tout de suite et attends d’entendre le fichier suivant.`], geste: ['Aller vers la fin d’un fichier', () => { const next = Math.min(index, parts.length - 2); const go = () => { audio.currentTime = Math.max(0, audio.duration - 30); play('fin de fichier'); }; if (next !== index) { load(next); audio.addEventListener('loadedmetadata', go, {once: true}); } else if (Number.isFinite(audio.duration)) go(); else audio.addEventListener('loadedmetadata', go, {once: true}); }]},
    {id: 'rouvre', titre: 'Ferme l’essai et rouvre-le', texte: [iphone || ipad ? 'Fais glisser l’essai vers le haut pour le fermer complètement, comme tu fermes une appli, puis touche son icône.' : 'Ferme complètement la page, comme tu fermes une appli, puis rouvre le lien de l’essai.']},
    {id: 'voiture', titre: 'Si tu peux : en voiture ou sur une enceinte', texte: [`Connecte ${yours} à la voiture ou à l’enceinte, lance l’écoute, puis essaie les boutons pause et lecture.`], main: true}
  ];
  const state = (id, value, words) => { if (value === undefined) return kept.etats[id]?.[0] || ''; kept.etats[id] = [value, words]; keep(); if (value) note(value === 'oui' ? 'RÉUSSI' : 'RATÉ', `${id} : ${words}`); };
  function draw() {
    const box = $('#etapes'), ready = parts.length > 0;
    box.replaceChildren(...list.map((step, rank) => {
      const item = document.createElement('li'), [value = '', words = ''] = kept.etats[step.id] || [];
      const alone = step.id === 'suite' && ready && parts.length < 2;
      item.dataset.etat = alone ? 'oui' : value; item.dataset.etape = step.id;
      item.innerHTML = `<span class="marque" aria-hidden="true">${alone || value ? `<svg viewBox="0 0 24 24"><path d="${alone || value === 'oui' ? stop : cross}"/></svg>` : rank + 1}</span><h3>${step.titre}</h3>`;
      for (const text of alone ? ['Rien à faire : ton livre tient dans un seul fichier.'] : step.texte) { const p = document.createElement('p'); p.innerHTML = text; item.append(p); }
      if (words && !alone) { const p = document.createElement('p'); p.className = 'constat'; p.setAttribute('role', 'status'); p.textContent = words; item.append(p); }
      const row = document.createElement('div'); row.className = 'gestes';
      const add = (label, act, kind) => { const one = document.createElement('button'); one.type = 'button'; one.className = kind; one.textContent = label; one.addEventListener('click', act); row.append(one); };
      if (step.geste && !alone && (step.id === 'livre' || ready)) add(step.id === 'livre' && ready ? 'Changer de livre' : step.geste[0], step.geste[1], step.id === 'livre' && !ready ? 'plein' : '');
      if (ready && step.main && !value) { add('Ça marche', () => { state(step.id, 'oui', 'Ça marche.'); draw(); }, ''); add('Ça ne marche pas', () => { state(step.id, 'non', 'Ça ne marche pas.'); draw(); }, ''); }
      else if (ready && !step.sansNon && !alone && value !== 'oui') { if (value !== 'non') add('Je n’y arrive pas', () => { state(step.id, 'non', 'Tu n’y es pas arrivée, c’est noté.'); draw(); }, 'lien'); }
      if (row.children.length) item.append(row);
      return item;
    }));
  }

  // ——— Le résultat ———
  const report = () => [`Essai audio, ${new Date().toLocaleDateString('fr-FR')}, ${device}, ${installed ? 'icône de l’écran d’accueil' : 'navigateur'}`, navigator.userAgent,
    kept.livre ? `${kept.livre.titre} : ${kept.livre.details} Couverture : ${kept.livre.couverture ? 'oui' : 'non'}. ${kept.livre.noms.join(' ; ')}` : 'Aucun livre choisi',
    ...list.map(step => `${step.id} : ${({oui: 'réussi', non: 'raté'})[state(step.id)] || (step.id === 'suite' && parts.length === 1 ? 'un seul fichier' : 'pas fait')}. ${kept.etats[step.id]?.[1] || ''}`),
    kept.longue ? `Plus longue écoute écran éteint : ${span(kept.longue)}` : '', '', ...kept.journal].join('\n');
  $('#copier').addEventListener('click', async () => {
    const box = $('#resultat'), words = report(); let done = false;
    try { await navigator.clipboard.writeText(words); done = true; } catch (error) { /* copie à la main */ }
    box.value = words; box.hidden = done;
    if (!done) { box.focus(); box.select(); done = document.execCommand?.('copy'); }
    $('#copier').textContent = done ? 'Copié, colle-le dans la conversation' : 'Appuie longtemps sur le texte pour le copier';
    setTimeout(() => { $('#copier').textContent = 'Copier mon résultat'; }, 6000);
  });
  $('#recommencer').addEventListener('click', async () => {
    if (!confirm('Effacer les résultats et le livre copié dans cet essai ?')) return;
    erased = true; audio.pause(); await store('readwrite', shelf => shelf.clear()).catch(() => {});
    try { localStorage.removeItem(KEY); } catch (error) { /* rien */ } location.reload();
  });

  // ——— Ouverture ———
  async function start() {
    $('#poser').hidden = true; $('#essai').hidden = false; draw();
    const files = kept.garde ? await store('readonly', shelf => shelf.get(kept.zip ? 'plan' : 'fichiers')).catch(() => null) : null;
    if (files?.length) {
      const at = await (kept.zip ? again(files) : take(files, true)).catch(() => null);
      if (at) state('rouvre', 'oui', `Ton livre est encore là, à ${clock(at.time)}${parts.length > 1 ? ', fichier ' + (at.index + 1) : ''}.`);
      else state('rouvre', 'non', 'Le livre gardé ne s’ouvre plus.');
    } else if (kept.garde) { kept.garde = 0; state('rouvre', 'non', 'Le livre gardé a disparu.'); }
    draw();
  }
  note('Ouverture', installed ? 'depuis l’icône' : 'dans le navigateur');
  if (installed || !(iphone || ipad)) start(); // sur Android, le navigateur se comporte comme l'icône
  else {
    $('#poser').hidden = false;
    $('#ici').addEventListener('click', start);
  }
})();
