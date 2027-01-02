// La voix : un seul lecteur pour toute l'app (fiche, page d'écoute, liseuse, accueil). Il n'affiche rien, il prévient (ElpLecteur.on).
// Essayé sur l'iPhone de la lectrice le 2 janvier 2027, écran éteint : une piste entière en mémoire, la suivante prête d'avance.
// - Les pistes viennent de son Drive, une par une. L'appareil garde celle en cours et les deux suivantes, jamais tout le livre.
// - Où elle en est : gardé sur l'appareil toutes les cinq secondes, et sur sa fiche à chaque pause, changement de piste,
//   fermeture, ou toutes les cinq minutes.
// - Les minutes comptent le temps du livre : à 1,5×, une heure du livre s'écoute en quarante minutes et vaut une heure.
(root => {
  const L = root.ElpAudioLivre, Zip = root.ElpAudioZip;
  const KEPT = 'elp-ecoute', RATE = 'elp-ecoute-vitesse';
  // Un très court silence (WAV), en mémoire : la page n'accepte pas le son venu d'une adresse « data: ».
  const SILENCE = URL.createObjectURL(new Blob([Uint8Array.from(atob('UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAAAA'), sign => sign.charCodeAt(0))], {type: 'audio/wav'}));
  const audio = new Audio();
  audio.preload = 'auto';
  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch (error) { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { /* page privée */ } };

  let host = null;            // ce que l'app prête : {find, patch, sound, begin, finished}
  let id = '', sound = null, list = [], source = null;
  let at = {t: 0, s: 0};      // où elle en est
  let current = -1, url = '', waiting = null;   // la piste dans le lecteur ; l'endroit à rejoindre quand elle sera ouverte
  let wanted = false, loading = false, error = null, ended = false, unlocked = false, ticket = 0;
  let rate = Math.min(3, Math.max(.5, Number(read(RATE)) || 1));
  let timer = null;           // {left: ms, minutes} ou {chapter: n}
  let car = false, last = null, lastKept = 0, lastSaved = 0, lastAhead = 0;
  let heard = 0, driven = 0, played = 0, corrected = false, slept = false, saved = 0;
  let stamp = 0;              // quand la voix a avancé pour la dernière fois

  const listeners = new Set();
  const tell = kind => { for (const listener of [...listeners]) try { listener(kind); } catch (problem) { console.error(problem); } };
  const book = () => id ? host?.find(id) : null;
  const place = () => current === at.t ? {t: at.t, s: waiting ?? audio.currentTime} : {...at};
  const index = () => L.chapterAt(list, place());

  // ---------- Les pistes gardées sur l'appareil ----------
  const memory = new Map(), coming = new Map();
  const shelf = (mode, act) => new Promise((resolve, reject) => {
    const open = indexedDB.open('elp-ecoute', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('pistes');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, deal = db.transaction('pistes', mode), ask = act(deal.objectStore('pistes'));
      deal.oncomplete = () => { db.close(); resolve(ask?.result); };
      deal.onerror = deal.onabort = () => { db.close(); reject(deal.error); };
    };
  });
  const keyOf = t => sound.archive.id + '/' + t;
  const near = t => t === at.t || t === at.t + 1 || t === at.t + 2;
  function track(t) {
    const key = keyOf(t);
    if (memory.has(key)) return Promise.resolve(memory.get(key));
    if (coming.has(key)) return coming.get(key);
    const one = sound.tracks[t], archive = sound.archive;
    const job = (async () => {
      const kept = await shelf('readonly', store => store.get(key)).catch(() => null);
      if (kept?.size) return kept;
      if (!source && !one.i) source = await host.sound(archive);
      // Un dossier de pistes : chacune est un fichier à part dans son Drive.
      const blob = one.i ? await (await host.sound({lieu: archive.lieu, id: one.i, taille: one.z})).readBlob(0, one.z) : await Zip.track(source, {start: one.s, packed: one.p, size: one.z, method: one.m, whole: !/\.zip$/i.test(archive.nom)});
      await shelf('readwrite', store => store.put(blob, key)).catch(() => {});
      return blob;
    })();
    coming.set(key, job);
    job.then(blob => { if (sound?.archive.id === archive.id && near(t)) memory.set(key, blob); }).catch(() => {}).finally(() => coming.delete(key));
    return job;
  }
  // La suite arrive pendant qu'elle écoute : une coupure de réseau ou l'écran éteint ne l'arrêtent pas.
  async function ahead() {
    lastAhead = Date.now();
    const mine = sound, from = at.t;
    for (const key of [...memory.keys()]) if (![from, from + 1].some(t => key === keyOf(t))) memory.delete(key);
    try {
      for (const t of [from, from + 1, from + 2]) if (mine.tracks[t]) { await track(t); if (sound !== mine || at.t !== from) return; }
      const wantedKeys = [from, from + 1, from + 2].map(keyOf);
      await shelf('readwrite', store => { const ask = store.getAllKeys(); ask.onsuccess = () => { for (const key of ask.result) if (!wantedKeys.includes(key)) store.delete(key); }; return null; });
    } catch (problem) { /* nouvel essai dans une demi-minute */ }
  }

  // ---------- Jouer ----------
  function attach(blob, t, s) {
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob.slice(0, blob.size, root.ElpAudio.type({name: 'piste.' + (sound.type || 'mp3'), type: ''})));
    current = t; loading = false; waiting = s; last = null;
    audio.src = url;
    audio.load();
    audio.defaultPlaybackRate = audio.playbackRate = rate;
    void ahead();
  }
  function start() {
    audio.playbackRate = rate;
    const going = audio.play();
    going?.catch(problem => {
      if (problem.name === 'AbortError' || !wanted) return;
      wanted = false; say(); tell('play');
    });
  }
  function go(t, s) {
    at = {t, s: Math.max(0, s)};
    error = null; ended = false; last = null;
    const mine = ++ticket;
    if (current === t) {
      waiting = audio.readyState ? null : at.s;
      if (audio.readyState) audio.currentTime = at.s;
      loading = false;
      if (wanted && audio.paused) start();
      say(); tell('place');
      return;
    }
    const ready = memory.get(keyOf(t));
    if (ready) { attach(ready, t, at.s); if (wanted) start(); say(); tell('place'); return; }
    current = -1; loading = true;
    if (!audio.paused && audio.src !== SILENCE) audio.pause();
    tell('place');
    track(t).then(blob => {
      if (mine !== ticket) return;
      attach(blob, t, at.s);
      if (wanted) start();
      say(); tell('place');
    }).catch(problem => {
      if (mine !== ticket) return;
      loading = false; wanted = false;
      error = {relink: Boolean(problem?.relink), text: problem?.status === 404 ? 'Ce livre audio n’est plus dans ton Drive.' : problem?.relink ? 'Google a coupé l’accès à ton Drive.'
        : !navigator.onLine ? 'Pas de connexion. Ce passage n’est pas encore sur ton appareil.' : 'Ton Google Drive ne répond pas pour le moment.'};
      say(); tell('error');
    });
  }
  function play() {
    if (!sound) return;
    wanted = true; error = null;
    if (ended) { ended = false; at = {t: 0, s: 0}; }
    // L'iPhone n'autorise le son que dans le geste qui le demande : un instant de silence, le temps que la piste arrive.
    if (!unlocked) { unlocked = true; if (current !== at.t) { audio.src = SILENCE; audio.play()?.catch(() => {}); } }
    if (current !== at.t) { if (!loading) go(at.t, at.s); } else start();
    say(); tell('play');
  }
  function pause() {
    wanted = false;
    if (current === at.t) at = place();
    audio.pause();
    say(); tell('play');
    void save();
  }
  function seek(s) {
    if (current === at.t && audio.readyState) { audio.currentTime = s; at.s = s; waiting = null; last = null; position(); tell('place'); }
    else go(at.t, s);
  }
  // Avancer ou reculer, même d'une piste à l'autre.
  function move(by) {
    if (!sound) return;
    const from = place(), length = sound.tracks[from.t].d, to = from.s + by;
    if (to >= 0 && to < length) return seek(to);
    const next = L.placeAt(sound, Math.max(0, Math.min(L.seconds(sound) - 2, L.elapsed(sound, from) + by)));
    go(next.t, next.s);
  }
  function chapter(n, s = 0) {
    const one = list[Math.max(0, Math.min(list.length - 1, n))];
    if (!one) return;
    const s0 = one.from + Math.min(s, Math.max(0, one.seconds - 1));
    if (one.track === at.t && current === at.t) { ended = false; seek(s0); } else go(one.track, s0);
  }

  // ---------- L'écran verrouillé, la voiture, l'enceinte ----------
  const session = navigator.mediaSession;
  let shown = '', art = {};
  function say() {
    if (!session || !sound) return;
    session.playbackState = wanted ? 'playing' : 'paused';
    const mine = book(), name = list[index()]?.name || '';
    if (!mine || shown === id + name + (art.of === mine.coverData)) return;
    shown = id + name + (art.of === mine.coverData);
    try {
      session.metadata = new MediaMetadata({title: name, artist: mine.author || '', album: mine.title || '',
        artwork: [{src: art.of === mine.coverData && art.src || new URL('icons/app-512.png', location.href).href, sizes: '512x512', type: art.of === mine.coverData && art.src ? 'image/jpeg' : 'image/png'}]});
    } catch (problem) { /* image refusée */ }
    if (mine.coverData && art.of !== mine.coverData) void square(mine.coverData).then(src => { art = {of: mine.coverData, src}; shown = ''; say(); });
  }
  // La couverture en carré, comme dans la liste du Drive : l'écran verrouillé la montre en entier.
  async function square(cover) {
    try {
      const image = new Image();
      if (/^https?:/.test(cover)) image.crossOrigin = 'anonymous';
      image.src = cover;
      await image.decode();
      const side = Math.min(image.naturalWidth, image.naturalHeight), canvas = document.createElement('canvas');
      canvas.width = canvas.height = 512;
      canvas.getContext('2d').drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) * .4, side, side, 0, 0, 512, 512);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .9));
      if (art.src?.startsWith('blob:')) URL.revokeObjectURL(art.src);
      return URL.createObjectURL(blob);
    } catch (problem) { return /^https?:/.test(cover) ? cover : ''; }
  }
  function position() {
    if (!session?.setPositionState || !Number.isFinite(audio.duration) || current < 0) return;
    try { session.setPositionState({duration: audio.duration, position: Math.min(audio.currentTime, audio.duration), playbackRate: rate}); } catch (problem) { /* durée pas encore sûre */ }
  }
  if (session) for (const [name, act] of Object.entries({play, pause, stop: pause, seekbackward: event => move(-(event?.seekOffset || 15)), seekforward: event => move(event?.seekOffset || 30),
    seekto: event => { if (Number.isFinite(event?.seekTime)) seek(event.seekTime); }})) try { session.setActionHandler(name, act); } catch (problem) { /* commande absente */ }

  // ---------- Le temps qui passe ----------
  function tick() {
    if (!sound || current !== at.t || waiting !== null) return;
    const now = Date.now(), s = audio.currentTime, before = index();
    const spent = last ? s - last.s : 0, wall = last ? now - last.at : 0;
    at.s = s;
    last = {s, at: now};
    // Un saut dans la barre n'est pas du temps écouté ; écran éteint, l'app est réveillée moins souvent.
    if (wanted && spent > 0 && spent <= wall / 1000 * rate + 1.5) {
      heard += spent; played += spent; stamp = now;
      if (car) driven += spent;
      if (timer?.left) { timer.left -= Math.min(wall, spent / rate * 1000 + 1500); if (timer.left <= 0) return asleep(); }
    }
    const one = list[index()];
    if (timer && 'chapter' in timer && index() !== timer.chapter) return asleep();
    if (tick.chapter !== index()) { tick.chapter = index(); say(); tell('chapter'); }
    if (now - lastKept > 5000) keep();
    if (wanted && now - lastSaved > 300000) void save();
    if (wanted && sound.tracks[at.t + 1] && !memory.has(keyOf(at.t + 1)) && now - lastAhead > 30000) void ahead();
    if (one && before >= 0) tell('time');
  }
  // La minuterie est arrivée au bout : la voix s'arrête, et l'app retient ce soir.
  function asleep() { timer = null; slept = true; pause(); tell('timer'); }
  function setTimer(choice) {
    timer = choice === 'chapter' ? {chapter: index()} : choice ? {left: choice * 60000, minutes: choice} : null;
    tell('timer');
  }

  audio.addEventListener('loadedmetadata', () => {
    if (current < 0) return;
    const real = audio.duration, one = sound.tracks[current];
    // La durée était estimée d'après le poids de la piste : la vraie la remplace.
    if (Number.isFinite(real) && !one.x) {
      if (Math.abs(real - one.d) > 1) { one.d = Math.round(real); corrected = true; list = L.chapters(sound); }
      one.x = 1;
    }
    if (waiting !== null) { if (waiting > 0) audio.currentTime = Math.min(waiting, Math.max(0, (real || Infinity) - 1)); at.s = audio.currentTime || waiting; waiting = null; }
    audio.playbackRate = rate;
    position(); tell('place');
  });
  audio.addEventListener('timeupdate', tick);
  audio.addEventListener('seeked', () => { last = null; position(); });
  audio.addEventListener('ratechange', position);
  audio.addEventListener('playing', () => { if (current >= 0) { position(); tell('play'); } });
  // Un appel, un casque débranché : l'appareil met en pause lui-même.
  audio.addEventListener('pause', () => { if (!wanted || loading || current < 0 || audio.ended || !audio.paused) return; wanted = false; say(); tell('play'); void save(); });
  audio.addEventListener('play', () => { if (current < 0 || wanted) return; wanted = true; say(); tell('play'); });
  audio.addEventListener('ended', () => {
    if (current < 0 || !sound) return;
    tick();
    const next = at.t + 1;
    if (timer && 'chapter' in timer && sound.tracks[next]) { const stay = {t: next, s: 0}; timer = null; slept = true; wanted = false; go(stay.t, stay.s); say(); tell('timer'); void save(); return; }
    if (sound.tracks[next]) { go(next, 0); void save(); return; }
    wanted = false; ended = true; timer = null;
    say(); tell('play');
    void save().then(() => { const done = book(); if (done) host.finished?.(done); tell('end'); });
  });
  audio.addEventListener('error', () => {
    if (current < 0 || !sound) return;
    wanted = false; loading = false;
    memory.delete(keyOf(current)); void shelf('readwrite', store => store.delete(keyOf(at.t))).catch(() => {});
    current = -1;
    error = {text: 'Cette piste ne s’ouvre pas. Réessaie dans un moment.'};
    say(); tell('error');
  });

  // ---------- Garder où elle en est ----------
  // L'heure gardée est celle de la voix, pas celle de la sauvegarde : une page lue après reste la dernière.
  const keep = () => { lastKept = Date.now(); if (id && played >= 5 && stamp) write(KEPT, {id, file: sound.archive.id, ...round(place()), at: stamp, heard, driven}); };
  const round = ({t, s}) => ({t, s: Math.round(s * 10) / 10});
  const today = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; };
  let saving = Promise.resolve();
  // Ouvrir le livre ou chercher un chapitre ne change rien sur sa fiche : il faut avoir écouté un peu.
  const save = () => saving = saving.then(store, store);
  async function store() {
    const mine = book();
    if (!mine?.audio || !sound || mine.audio.archive.id !== sound.archive.id || played < 5) return;
    keep();
    const changes = {}, now = new Date(), where = L.toText(sound, place()), spot = {...round(place()), at: stamp || now.getTime()}, since = Number(mine.lastReadingAt || 0) > spot.at;
    // Un livre à lire, ou déjà lu, passe « En cours » après une demi-minute d'écoute.
    if (mine.status !== 'En cours') {
      if (played < 30 && !ended) return;
      Object.assign(changes, host.begin(mine, now));
    }
    const listening = {...(changes.listening ?? mine.listening)}, day = today(), add = (days, minutes) => ({...days, [day]: (Number(days?.[day]) || 0) + minutes});
    const minutes = ended ? Math.round(heard / 60) : Math.floor(heard / 60), drive = Math.floor(driven / 60);
    if (minutes) listening.days = add(listening.days, minutes);
    if (drive) listening.car = add(listening.car, drive);
    if (slept) listening.timer = [...new Set([...(listening.timer || []), day])];
    const same = mine.listening?.place;
    if (!minutes && !drive && !slept && !corrected && same?.t === spot.t && Math.abs(same.s - spot.s) < 1) return;
    heard -= minutes * 60; driven -= drive * 60; slept = false;
    listening.place = spot;
    listening.minutes = Math.round(L.seconds(sound) / 60);
    const percent = Math.min(99, Math.max(0, Math.round(where.percent)));
    changes.listening = listening; changes.updatedAt = now.getTime();
    // Elle a lu depuis : sa page reste la sienne, seules les minutes s'ajoutent.
    if (!since) Object.assign(changes, {progress: percent, lastReadingAt: spot.at, chapter: where.chapter || null,
      // La page de la liseuse suit la voix : ses autres appareils et sa fiche n'ont rien à calculer.
      readingPosition: where.value ? {unit: 'chapter', value: where.value, part: Math.round(where.part * 1e4) / 1e4, percent, page: null, chapter: where.chapter || null, voice: true}
        : {unit: 'percent', value: percent, percent, page: null, chapter: null, voice: true}});
    if (corrected) { changes.audio = {...sound, seconds: L.seconds(sound)}; corrected = false; }
    lastSaved = Date.now();
    try { await host.patch(mine, changes); keep(); saved = spot.at; tell('saved'); } catch (problem) { heard += minutes * 60; driven += drive * 60; }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { keep(); void save(); } else tell('place'); });
  addEventListener('pagehide', () => { keep(); void save(); });
  addEventListener('online', () => { if (sound && current >= 0) void ahead(); });

  // ---------- Ouvrir un livre ----------
  // Où reprendre : l'écoute, ou la page lue si elle a lu depuis (un peu avant, pour retrouver le fil).
  const local = mine => { const kept = read(KEPT); return kept?.id === mine.id && kept.file === mine.audio?.archive.id && kept.at > (mine.listening?.place?.at || 0) ? kept : null; };
  function resumeAt(mine) {
    const spot = local(mine) || mine.listening?.place, tracks = mine.audio.tracks;
    if (mine.status === 'Terminé') return {t: 0, s: 0};
    if (spot && tracks[spot.t] && Number(mine.lastReadingAt || 0) <= (spot.at || 0)) return {t: spot.t, s: Math.min(spot.s, tracks[spot.t].d - 1)};
    const found = mine.readingPosition && mine.status !== 'À lire' ? L.toVoice(mine.audio, mine.readingPosition) : null;
    return found ? L.placeAt(mine.audio, Math.max(0, L.elapsed(mine.audio, found) - 20)) : {t: 0, s: 0};
  }
  // Sa dernière façon d'avancer dans ce livre : la voix, ou les pages.
  const lastHeard = mine => { const at = Math.max(local(mine)?.at || 0, mine.listening?.place?.at || 0, id === mine.id ? stamp : 0); return at > 0 && Number(mine.lastReadingAt || 0) <= at; };
  function open(mine) {
    if (!mine?.audio) return false;
    if (id === mine.id && sound?.archive.id === mine.audio.archive.id) {
      // Elle a lu entre-temps, ou écouté sur un autre appareil : la voix repart de là.
      if (!wanted && (!lastHeard(mine) || (mine.listening?.place?.at || 0) > Math.max(stamp, saved))) {
        const spot = resumeAt(mine);
        played = 0;
        if (spot.t !== at.t || Math.abs(spot.s - place().s) > 2) go(spot.t, spot.s);
      }
      return true;
    }
    close();
    id = mine.id; sound = structuredClone(mine.audio); list = L.chapters(sound); source = null;
    // Des minutes écoutées juste avant que l'app soit fermée de force : elles ne sont pas perdues.
    const kept = mine.status === 'Terminé' ? null : local(mine);
    stamp = 0;
    if (kept) { stamp = kept.at; heard = Math.min(7200, Number(kept.heard) || 0); driven = Math.min(heard, Number(kept.driven) || 0); played = heard ? 5 : 0; }
    at = resumeAt(mine); tick.chapter = L.chapterAt(list, at); shown = '';
    tell('book');
    return true;
  }
  // Le son part d'avance dès que la page d'écoute s'ouvre : « Écouter » répond tout de suite.
  const prepare = () => { if (sound && current !== at.t && !loading) go(at.t, at.s); };
  function close() {
    if (!id) return;
    if (played >= 5) void save();
    wanted = false; timer = null; ticket++;
    audio.pause(); audio.removeAttribute('src'); audio.load();
    if (url) URL.revokeObjectURL(url);
    url = ''; current = -1; waiting = null; loading = false; error = null; ended = false; car = false;
    const finish = saving;
    memory.clear();
    void finish.then(() => { if (!id) { heard = driven = played = 0; } });
    const left = id; id = ''; sound = null; list = [];
    heard = driven = played = 0;
    tell('close');
    return left;
  }
  // Le texte et la voix viennent d'être reliés (ou l'audio changé) : le livre ouvert prend ses nouveaux chapitres sans s'arrêter.
  function refresh(mine) {
    if (mine?.id !== id) return;
    if (!mine.audio) { close(); return; }
    if (mine.audio.archive.id !== sound.archive.id) { close(); open(mine); return; }
    sound = structuredClone(mine.audio); list = L.chapters(sound); shown = ''; say(); tell('book');
  }

  root.ElpLecteur = {
    setup(options) { host = options; }, on(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    open, prepare, resumeAt, lastHeard, play, pause, move, chapter, seek, go, close, refresh, save, setTimer,
    toggle() { if (wanted) pause(); else play(); },
    setRate(value) { rate = Math.min(3, Math.max(.5, Math.round(value * 10) / 10)); audio.playbackRate = rate; write(RATE, rate); position(); tell('rate'); },
    setCar(value) { car = Boolean(value); last = null; },
    get id() { return id; }, get book() { return book(); }, get sound() { return sound; }, get list() { return list; },
    get place() { return place(); }, get index() { return index(); }, get wanted() { return wanted; }, get loading() { return loading; },
    get error() { return error; }, get ended() { return ended; }, get saved() { return saved; }, get rate() { return rate; }, get timer() { return timer; }, get seconds() { return sound ? L.seconds(sound) : 0; },
    get elapsed() { return sound ? L.elapsed(sound, place()) : 0; },
  };
})(globalThis);
