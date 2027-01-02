// Les écoutes d'un livre audio, rangées sur sa fiche :
//   book.listening = {
//     elsewhere: true,                    elle l'écoute dans une autre appli
//     minutes: 926,                       durée du livre audio
//     heard: true,                        fini en l'écoutant (« Écouté » dans le menu « Statut »), false si elle dit « Lu »
//     days:  {'2026-12-20': 95},          minutes écoutées dans l'app, jour par jour
//     noted: {'2026-12-28': 260},         minutes notées depuis une autre appli
//     timer: ['2026-12-20'],              soirs où la minuterie a arrêté la voix
//     car:   {'2026-12-20': 40},          minutes en mode voiture, jour par jour
//     voices: ['…'],                      qui lit
//     place: {t, s, at}                   la piste, la seconde, et quand (lecteur-audio.js)
//   }
// Son fichier audio, lui, est décrit dans book.audio (audio-livre.js).
// Une relecture range l'écoute d'avant avec la lecture d'avant (readingHistory, voir reading-status.js).
// Script simple : chargé par la page, et importé par succes-engine.js.
(() => {
  const objectOf = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const amount = value => { const n = Number(value); return Number.isFinite(n) && n > 0 ? n : 0; };
  const two = n => String(n).padStart(2, '0');
  const keyOf = (y, m, d) => `${y}-${two(m)}-${two(d)}`;
  const dayOf = key => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key); return m ? {y: +m[1], m: +m[2], d: +m[3]} : null; };
  const of = reading => objectOf(reading?.listening);
  const elsewhere = book => of(book).elsewhere === true;
  const hasFile = book => !['Papier', 'Audio'].includes(book?.format) || Boolean(book.fileFingerprint || book.hasDocument);
  const duration = reading => amount(of(reading).minutes);

  // Toutes les lectures d'un livre : celle de sa fiche, puis celles d'avant une relecture.
  const readings = book => [book, ...(Array.isArray(book?.readingHistory) ? book.readingHistory : []).filter(item => item && typeof item === 'object')
    .map(item => ({...book, ...item, status: 'Terminé', finishDateUnknown: false, readingHistory: [], listening: item.listening ?? null}))];
  // La fin d'une lecture finie : {y, m, d}, le mois ou le jour à 0 quand elle ne l'a pas donné.
  function endOf(reading) {
    if (reading?.status !== 'Terminé') return null;
    const end = reading.readingEnd, iso = typeof end === 'string' && dayOf(end.slice(0, 10));
    if (iso) return iso;
    if (Number(end?.year) > 0) return {y: Number(end.year), m: Number(end.month) || 0, d: Number(end.month) && Number(end.day) || 0};
    if (!reading.finishedAt || reading.finishDateUnknown) return null;
    const date = new Date(Number(reading.finishedAt));
    return Number.isNaN(+date) ? null : {y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate()};
  }
  const lastKey = ({y, m, d}) => keyOf(y, m || 12, d || new Date(y, m || 12, 0).getDate());
  const real = reading => [of(reading).days, of(reading).noted].reduce((sum, days) => sum + Object.values(objectOf(days)).reduce((all, value) => all + amount(value), 0), 0);
  // Fini en l'écoutant : c'est ce qu'elle a dit (« Écouté »), ou un livre fini dans une autre appli qu'elle n'a pas lu ici :
  // sans fichier, ou resté à ses premières pages sans temps noté. Elle a donc tout écouté, même sans avoir noté la fin.
  const heardWhole = reading => reading?.status === 'Terminé' && (of(reading).heard ?? (elsewhere(reading) && (!hasFile(reading) || !real(reading) && amount(reading.readingPosition?.percent) < 10))) === true;

  // Les écoutes d'une lecture, du jour le plus ancien au plus récent : [{date, key, minutes, inApp}].
  // Un temps noté après la date de fin qu'elle a donnée compte à cette date.
  function sessions(reading) {
    const list = [], end = endOf(reading), limit = end && lastKey(end);
    for (const [days, inApp] of [[of(reading).days, true], [of(reading).noted, false]])
      for (const [key, value] of Object.entries(objectOf(days))) {
        const date = dayOf(key), minutes = amount(value);
        if (!date || !minutes) continue;
        const late = !inApp && limit && key > limit;
        list.push({date: late ? end : date, key: late ? limit : key, minutes, inApp});
      }
    const left = heardWhole(reading) && end ? duration(reading) - real(reading) : 0;
    if (left > 0) list.push({date: end, key: limit, minutes: left, inApp: false});
    return list.sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  }
  const total = reading => heardWhole(reading) ? Math.max(duration(reading), real(reading)) : real(reading);
  // La part du livre passée à l'écouter, de 0 à 1 (le reste a été lu). Sans durée connue, une écoute notée vaut tout le livre.
  function share(reading) {
    if (heardWhole(reading)) return 1;
    const heard = real(reading), whole = duration(reading);
    return heard ? whole ? Math.min(1, heard / whole) : 1 : 0;
  }
  // « Écouté » ou « Lu », une fois fini : ce qu'elle a dit, sinon la façon qui a pris le plus de place.
  const byEar = reading => reading?.status === 'Terminé' && (of(reading).heard ?? share(reading) >= .5) === true;
  // Un livre qui s'écoute, ou qu'elle a écouté (même si son fichier n'est plus dans le Drive) : le petit casque et le filtre « Livres audio ».
  const hasAudio = book => elsewhere(book) || Boolean(book?.audio) || byEar(book);
  // Un livre écouté : au moins un dixième. Quelques minutes pour essayer ne comptent pas.
  const listened = reading => share(reading) >= .1;
  // Ses pages lues : un livre écouté ne compte pas ses pages, un livre à moitié écouté en compte la moitié (choix de la lectrice, 1er janvier 2027).
  const pagesRead = (reading, pages) => listened(reading) ? Math.round(pages * (1 - share(reading))) : pages;
  const minutesIn = (books, year, month = null) => books.reduce((sum, book) => sum + readings(book).flatMap(sessions)
    .reduce((all, {date, minutes}) => all + (date.y === year && (month === null || date.m === month + 1) ? minutes : 0), 0), 0);

  // ---------- Noter ce qu'elle écoute ailleurs ----------
  // Où elle en est, en minutes, et en pourcentage quand la durée est connue.
  const position = book => duration(book) ? Math.min(duration(book), real(book)) : real(book);
  const percent = book => duration(book) ? Math.min(100, Math.round(position(book) / duration(book) * 100)) : 0;
  const today = now => keyOf(now.getFullYear(), now.getMonth() + 1, now.getDate());
  // « 4 h 20 » : ce qu'elle a écouté depuis la dernière fois compte aujourd'hui. Un temps plus petit retire des derniers jours notés.
  function note(book, minutes, now = new Date()) {
    const listening = {...of(book)}, noted = {...objectOf(listening.noted)};
    const wanted = Math.max(0, Math.round(amount(minutes))), goal = duration(book) ? Math.min(duration(book), wanted) : wanted;
    let change = goal - real(book);
    if (change > 0) noted[today(now)] = amount(noted[today(now)]) + change;
    for (const key of Object.keys(noted).sort().reverse()) {
      if (change >= 0) break;
      const take = Math.min(amount(noted[key]), -change);
      change += take;
      noted[key] = amount(noted[key]) - take;
      if (!noted[key]) delete noted[key];
    }
    return {...listening, noted};
  }
  // La durée du livre. Plus courte que le temps déjà noté : elle en est alors à la fin.
  function lasting(book, minutes) {
    const listening = {...of(book), minutes: Math.round(amount(minutes))};
    return real(book) > listening.minutes ? note({...book, listening}, listening.minutes) : listening;
  }
  const finish = (book, now) => duration(book) ? note(book, duration(book), now) : {...of(book)};
  // Une nouvelle lecture commence : la durée et les voix restent, le temps repart de zéro.
  const restart = book => Object.fromEntries(Object.entries(of(book)).filter(([name]) => ['elsewhere', 'minutes', 'voices'].includes(name)));

  // « 31 h », ou « 40 min » avant la première heure.
  const label = minutes => minutes < 60 ? `${Math.max(1, Math.round(minutes))}\u00a0min` : `${new Intl.NumberFormat('fr').format(Math.floor(minutes / 60))}\u00a0h`;
  // « 4 h 20 », « 15 h », « 40 min ».
  const clock = minutes => minutes < 60 ? `${minutes}\u00a0min` : `${Math.floor(minutes / 60)}\u00a0h${minutes % 60 ? '\u00a0' + two(minutes % 60) : ''}`;
  globalThis.ElpEcoutes = {readings, endOf, sessions, total, duration, share, listened, pagesRead, minutesIn, label, clock, dayOf,
    elsewhere, byEar, hasAudio, hasFile, position, percent, note, lasting, finish, restart};
})();
