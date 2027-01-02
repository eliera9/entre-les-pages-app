const readerPositionSaves = new WeakMap();

function canOpenBookReader(book) {
  // Un livre seulement en audio s'écoute : il n'a pas de texte à ouvrir.
  return !['Papier', 'Audio'].includes(book.format) || Boolean(book.fileFingerprint || book.hasDocument);
}

const alreadyRead = book => book?.status === 'Terminé' || book?.status === 'Lu';

function hasTomeRecap(recap) {
  if (typeof window.tomeRecapHasContent === 'function') return window.tomeRecapHasContent(recap);
  return Boolean(recap?.text);
}

// La fiche (promesse-form.js) se charge une seule fois, dès le départ : chaque fiche s'affiche ensuite d'un coup,
// sans page intermédiaire où l'on ne verrait que la carte de lecture et « Du même auteur ».
let palDetailModule = null;
const palDetailReady = import('./promesse-form.js?v=voix-2').then(module => (palDetailModule = module));
// Fiche d'une série de manga (manga-serie.js) : tous les tomes sur une seule fiche.
let mangaModule = null;
const mangaReady = import('./manga-serie.js?v=voix-2').then(module => (globalThis.ElpMangaSerie = mangaModule = module)).catch(() => null);

function mountSavedBook({editPal, relations, folderOptions, releaseWatch, folderChoices, root, host, book, storage, engine, setReaderTheme, bookTagOptions, refreshIcons, home, startInReader, returnToLibrary, openSidebar, onSave, onRemove, onError, chapterIntro = false, fromStart = false}) {
  const readingPace = createReadingPace();
  // Images d'un webtoon déjà reçues (octets), pour ne pas les retélécharger : 64 Mo au plus.
  const webtoonBytes = (() => {
    const entries = new Map();
    let total = 0;
    return {
      get(section, n) {
        const known = entries.get(n);
        if (known) { entries.delete(n); entries.set(n, known); return known.promise; }
        const entry = {size:0, promise:null};
        entry.promise = section.image(n).then(bytes => {
          if (!bytes) throw Error('Cette image du tome est illisible.');
          if (entries.get(n) === entry) {
            entry.size = bytes.byteLength;
            total += entry.size;
            for (const [key, old] of entries) {
              if (total <= 64 * 1024 * 1024 || key === n) break;
              entries.delete(key);
              total -= old.size;
            }
          }
          return bytes;
        }, error => { if (entries.get(n) === entry) entries.delete(n); throw error; });
        entries.set(n, entry);
        return entry.promise;
      },
      clear() { entries.clear(); total = 0; },
    };
  })();
  const scope = new AbortController();
  const on = (node, type, callback) => node.addEventListener(type, callback, {signal: scope.signal});
  on(document,'visibilitychange', () => readingPace.pause());
  host.replaceChildren(root.querySelector('[data-saved-book-template]').content.cloneNode(true));
  host.dataset.bookId = book.id;
  const q = selector => host.querySelector(selector);
  const bar = selector => root.querySelector('.library-main > .toolbar ' + selector);
  const stage = q('[data-saved-book]');
  const note = q('[data-note-preview]');
  const reader = q('[data-book-reader]');
  const readerExit = q('[data-reader-exit]');
  const preview = q('[data-book-preview]');
  const editor = q('[data-edit-fields]');
  const form = q('form');
  const tags = mountBookTags(form.querySelector('[data-book-tags]'), bookTagOptions, refreshIcons);
  const summary = q('[data-summary-view]');
  const access = q('[data-reader-access]');
  const sagaReading = q('[data-saga-reading]');
  const volumeButtons = [q('[data-saga-previous]'), q('[data-saga-next]')];
  const authorSection = q('[data-same-author]');
  const authorTrack = q('[data-author-track]');
  let authorEntries;
  let authorTiles = [];
  const openSagas = new Set();
  let adjacentVolumes = [];
  volumeButtons.forEach((button, index) => on(button, 'click', () => {
    const volume = adjacentVolumes[index];
    if (volume) relations.openSaved(volume.book);
  }));
  on(authorTrack, 'click', event => {
    const index = event.target.closest('[data-author-entry]')?.dataset.authorEntry;
    const entry = authorTiles[index];
    if (!entry) return;
    // Toucher une bulle de saga la déplie dans la rangée ; le bouton « Replier » la referme.
    if (entry.group || entry.fold) {
      const id = relations.key((entry.group ? entry : entry.fold).saga);
      if (entry.group) openSagas.add(id); else openSagas.delete(id);
      drawAuthorTrack();
      authorTrack.querySelector(`[data-author-entry="${index}"]`)?.focus({preventScroll:true});
      return;
    }
    if (entry.saved) relations.openSaved(entry.book);
    else relations.openDiscovery(entry.book, event.target.closest('button'));
  });
  const read = q('[data-open-reader]');
  // Le livre a sa carte à la place du bouton (voir showReadingProgress) : le grand pourcentage, le titre,
  // une vraie barre de progression et le bouton ▶ (comme la carte de l'Accueil). Elle ouvre la liseuse comme le bouton.
  const resumeCard = document.createElement('button');
  resumeCard.type = 'button';
  resumeCard.className = 'ep-resume-card cursor-interaction';
  resumeCard.hidden = true;
  resumeCard.innerHTML = '<span class="ep-resume-percent"><span class="ep-resume-big"></span><span class="ep-resume-small">lu</span></span>'
    + '<span class="ep-resume-copy"><span class="ep-resume-small">Reprendre ma lecture</span><span class="ep-resume-title"></span>'
    + '<span class="ep-resume-bar" aria-hidden="true"><i></i></span><span class="ep-resume-left"></span></span>'
    + '<span class="ep-resume-facts" hidden></span>'
    + '<span class="ep-resume-play" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l10.5-6.5z"/></svg></span>';
  resumeCard.addEventListener('click', () => read.click());
  access.append(resumeCard);
  // Livre ajouté « Sans fichier » (choix de la lectrice F1, 18 déc. ; carte C du 18 déc. au soir) : à la place de « Lire »,
  // la même carte que « Commencer ma lecture », qui ouvre le volet « Drive ou appareil ».
  const addFile = access.cloneNode(false);
  addFile.removeAttribute('data-reader-access');
  addFile.classList.add('ep-add-file');
  addFile.hidden = true;
  addFile.innerHTML = '<button class="ep-resume-card cursor-interaction" type="button" data-mode="file" data-add-file>'
    + '<span class="ep-resume-percent"><span class="ep-add-file-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.2 4.4 4.4 0 0 0 7 18z"/><path d="M12 10.5v5M9.5 13h5" stroke-linecap="round"/></svg></span><span class="ep-resume-small">Fichier</span></span>'
    + '<span class="ep-resume-copy"><span class="ep-resume-small" data-add-file-label>Ajouter le fichier</span><span class="ep-resume-title" data-add-file-title></span>'
    + '<span class="ep-resume-left">Depuis ton Drive ou ton appareil</span></span>'
    + '<span class="ep-resume-play" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span></button>';
  access.after(addFile);
  on(addFile.querySelector('[data-add-file]'), 'click', () => relations.addFile?.(book));
  // La voix avance, ou ses pistes viennent d'être reliées aux chapitres : la carte suit.
  on(document, 'elp:audio', event => { if (event.detail?.id === book.id && mode === 'book') render(); });
  // Livre fini dont le fichier audio n'est plus dans le Drive : le casque s'en va de la carte, « Écouté » et les heures restent.
  if (book.audio) relations.forgetAudio?.(book, () => { if (!scope.signal.aborted && mode === 'book') render(); })?.catch(() => {});
  // Livre écouté dans une autre appli (choix de la lectrice, 1er janvier 2027) : sa carte a un crayon pour noter son temps
  // (ecoute-ailleurs.js). Elle prend la place de « Lire », et « Ajouter le fichier » passe dans le menu « … ».
  const ecoute = globalThis.ElpEcouteAilleurs, ecoutes = globalThis.ElpEcoutes;
  const heardBox = access.cloneNode(false);
  heardBox.removeAttribute('data-reader-access');
  heardBox.classList.add('ec-box');
  heardBox.hidden = true;
  addFile.after(heardBox);
  const voiceCard = globalThis.ElpEcouterFiche, voiced = () => Boolean(voiceCard?.hasCard(book));
  const heardHere = () => Boolean(ecoute) && !manga && !mangaModule?.isSoloWebtoon?.(book) && (ecoute.hasCard(book) || voiced());
  let heardPercent = null;
  // Son audio est dans l'app : « Lire ou écouter », deux ronds reliés par l'étoile (ecouter-fiche.js).
  const listenHere = () => globalThis.ElpEcouter.listen(book, {closed: quickly => { if (!scope.signal.aborted && mode === 'book') { render(); if (!quickly) focus(heardBox.querySelector('.ep-resume-play:last-of-type') || heardBox); } }});
  function showHeardCard() {
    if (voiced()) { heardBox.replaceChildren(voiceCard.card(resumeCard, book, {canRead: canOpenBookReader(book), read: () => read.click(), listen: listenHere})); return; }
    heardBox.replaceChildren(ecoute.card(resumeCard, book, {note: noteListening, read: () => read.click(), from: heardPercent}));
    heardPercent = ecoutes.percent(book);
  }
  function noteListening() {
    const sheet = globalThis.ElpVolet;
    if (!sheet) return;
    ecoute.openNote({sheet, book, async onSave(listening, {reading = false} = {}) {
      const changes = {listening};
      // Noter un temps : le livre est « En cours ». Sans fichier, son pourcentage est celui de l'écoute.
      if (reading && book.status !== 'En cours') Object.assign(changes, readingStatusChange(book, 'En cours'));
      if (!ecoutes.hasFile(book) && (reading || book.status === 'En cours')) changes.progress = ecoutes.percent({...book, listening});
      if (!await save(changes)) return;
      render();
      focus(heardBox.querySelector('[data-ec-note]'));
    }, async onFinish() {
      if (await save({...readingStatusChange({...book, status: 'En cours'}, 'Terminé'), listening: ecoutes.finish(book)})) editPal({finishing: true});
    }});
  }
  // « Lu » dans le menu « Statut » : sans la durée, l'app ne peut pas compter ses heures. Elle la demande, sans l'imposer.
  const askLength = changes => new Promise(resolve => {
    const sheet = globalThis.ElpVolet;
    const heard = changes?.listening?.heard === true && !book.listening?.heard;
    const asked = sheet && ecoutes && !ecoutes.duration(book) && (heard || changes?.status === 'Terminé' && book.status !== 'Terminé' && heardHere() && !ecoutes.hasFile(book));
    if (!asked) { resolve(changes); return; }
    ecoute.openNote({sheet, book: {...book, listening: changes.listening ?? book.listening}, askLength: listening => resolve(listening ? {...changes, listening} : changes)});
  });
  // La même carte pour les trois statuts : en cours (pourcentage et barre), lu (✓ et la date de fin),
  // à lire (✦ et la priorité). Les autres statuts gardent le bouton simple.
  const months = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
  function readDate(value) {
    const iso = typeof value === 'string' && value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const parts = iso ? {year: iso[1], month: iso[2], day: iso[3]} : (value && typeof value === 'object' ? value : null);
    if (!parts) return '';
    const day = Number(parts.day), month = months[Number(parts.month) - 1] || '', year = Number(parts.year);
    const yearText = year > 0 && year !== new Date().getFullYear() ? ' ' + year : '';
    if (day > 0 && month) return `Lu le ${day === 1 ? '1er' : day} ${month}${yearText}`;
    if (month) return `Lu en ${month}${yearText}`;
    return year > 0 ? `Lu en ${year}` : '';
  }
  // Livre lu : les dates de lecture, la note et le coup de cœur vont sur la carte « Relire le livre ».
  function dateParts(value) {
    const iso = typeof value === 'string' && value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const parts = iso ? {year: iso[1], month: iso[2], day: iso[3]} : (value && typeof value === 'object' ? value : null);
    if (!parts || parts.unknown) return null;
    const day = Number(parts.day), month = Number(parts.month), year = Number(parts.year);
    return month >= 1 && month <= 12 ? {day: day > 0 ? day : 0, month, year: year > 0 ? year : 0} : null;
  }
  // Série de manga : la carte « Relire la série » montre la note, le cœur et les dates de toute la série.
  let manga = null;
  let pillFacts = book;
  function readingSpan(short) {
    const start = dateParts(pillFacts.readingStart), end = dateParts(pillFacts.readingEnd);
    const shortMonths = ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
    const now = new Date().getFullYear();
    const dayText = day => day === 1 ? '1er' : String(day);
    if (start?.day && end?.day) {
      const year = end.year && end.year !== now ? ' ' + end.year : '';
      if (start.month === end.month && start.year === end.year) return short ? `${start.day} → ${end.day} ${shortMonths[end.month - 1]}${year}` : `Du ${dayText(start.day)} au ${dayText(end.day)} ${months[end.month - 1]}${year}`;
      return `${short ? '' : 'Du '}${dayText(start.day)} ${shortMonths[start.month - 1]}${short ? ' → ' : ' au '}${dayText(end.day)} ${shortMonths[end.month - 1]}${year}`;
    }
    const text = readDate(pillFacts.readingEnd);
    return short ? text.replace(/^Lu (le|en) /, '') : text;
  }
  function starsNode() {
    const rating = Number(pillFacts.rating);
    if (!(rating > 0 && rating <= 5)) return null;
    const stars = document.createElement('span');
    stars.className = 'ep-resume-stars';
    stars.setAttribute('aria-label', `${new Intl.NumberFormat('fr').format(rating)} sur 5`);
    for (let index = 0; index < 5; index++) {
      const star = document.createElement('span');
      star.textContent = '☆';
      star.style.setProperty('--star-fill', Math.max(0, Math.min(rating - index, 1)) * 100 + '%');
      stars.append(star);
    }
    return stars;
  }
  const heartArt = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/></svg>';
  function heartNode() {
    if (pillFacts.coupDeCoeur !== true) return null;
    const heart = document.createElement('span');
    heart.className = 'ep-resume-heart';
    heart.innerHTML = heartArt;
    heart.setAttribute('aria-label', 'Coup de cœur');
    return heart;
  }
  function showFinishedFacts() {
    const left = resumeCard.querySelector('.ep-resume-left');
    const column = resumeCard.querySelector('.ep-resume-percent');
    const factsBox = resumeCard.querySelector('.ep-resume-facts');
    // Sous le titre : les dates sur téléphone, l'autrice sur tablette (les dates sont alors dans les repères).
    const phoneLine = document.createElement('span');
    phoneLine.className = 'ep-resume-phone';
    phoneLine.textContent = pillFacts !== book && manga ? mangaModule.finishedText(manga) : readingSpan(false) || 'Déjà lu';
    const tabletLine = document.createElement('span');
    tabletLine.className = 'ep-resume-tablet';
    tabletLine.textContent = pillFacts.author ? 'par ' + pillFacts.author : readingSpan(false) || 'Déjà lu';
    left.replaceChildren(phoneLine, tabletLine);
    // Téléphone : la note (4,5 et ses étoiles) à la place du ✓, le cœur dessous.
    const rating = Number(pillFacts.rating);
    const scored = rating > 0 && rating <= 5;
    resumeCard.toggleAttribute('data-scored', scored);
    const phone = [];
    if (scored) {
      const note = document.createElement('span');
      note.className = 'ep-resume-score';
      note.textContent = new Intl.NumberFormat('fr').format(rating);
      phone.push(note, starsNode());
    }
    const heart = heartNode();
    if (heart) phone.push(heart);
    for (const node of phone) node.classList.add('ep-resume-phone');
    column.append(...phone);
    // Tablette : trois repères, comme les pages et la sortie d'un livre à lire.
    const facts = [];
    const span = readingSpan(true);
    if (span) facts.push(['Lecture', span]);
    if (scored) facts.push(['Ma note', starsNode()]);
    if (heart) facts.push(['Coup de cœur', heartNode()]);
    factsBox.replaceChildren(...facts.map(([label, value]) => {
      const fact = document.createElement('span');
      fact.className = 'ep-resume-fact';
      const name = document.createElement('b');
      name.textContent = label;
      const text = typeof value === 'string' ? Object.assign(document.createElement('span'), {textContent: value}) : value;
      fact.append(name, text);
      return fact;
    }));
    factsBox.hidden = !facts.length;
  }
  function showReadingProgress() {
    resumeCard.querySelectorAll('.ep-resume-percent > .ep-resume-phone').forEach(node => node.remove());
    resumeCard.removeAttribute('data-scored');
    const pill = manga ? mangaModule.pillText(manga, book) : null;
    pillFacts = pill?.mode === 'finished' ? mangaModule.seriesFacts(manga) : book;
    resumeCard.toggleAttribute('data-manga', Boolean(pill));
    nextTome.hidden = true;
    const finished = ['Terminé', 'Lu'].includes(book.status);
    const pile = book.status === 'À lire';
    const ongoing = book.status === 'En cours';
    resumeCard.hidden = !(ongoing || finished || pile);
    if (resumeCard.hidden) return;
    resumeCard.dataset.mode = ongoing ? 'reading' : finished ? 'finished' : 'pile';
    const big = resumeCard.querySelector('.ep-resume-big');
    const mark = resumeCard.querySelector('.ep-resume-percent > .ep-resume-small');
    const action = resumeCard.querySelector('.ep-resume-copy > .ep-resume-small');
    const left = resumeCard.querySelector('.ep-resume-left');
    const factsBox = resumeCard.querySelector('.ep-resume-facts');
    factsBox.hidden = true;
    resumeCard.querySelector('.ep-resume-title').textContent = (pill ? manga.name : book.title) || '';
    if (pill) {
      showMangaPill(pill, {big, mark, action, left, ongoing, finished});
      return;
    }
    if (ongoing) {
      const percent = Math.max(0, Math.min(100, Math.round(Number(book.progress) || 0)));
      big.textContent = `${percent}\u00a0%`;
      mark.textContent = 'lu';
      action.textContent = 'Reprendre ma lecture';
      resumeCard.querySelector('.ep-resume-bar i').style.width = `${Math.max(percent, 1.5)}%`;
      left.textContent = percent >= 100 ? 'Presque fini' : `Encore ${100 - percent}\u00a0% à lire`;
      resumeCard.setAttribute('aria-label', `Reprendre ma lecture, ${book.title || ''}, ${percent} %`);
    } else if (finished) {
      const heard = Boolean(ecoutes?.byEar(book));
      big.textContent = '✓';
      mark.textContent = heard ? 'écouté' : 'lu';
      action.textContent = 'Relire le livre';
      left.textContent = readDate(book.readingEnd) || 'Déjà lu';
      resumeCard.setAttribute('aria-label', `Relire le livre, ${book.title || ''}`);
      showFinishedFacts();
      if (heard) {
        for (const line of left.children) line.textContent = line.textContent.replace(/^Lu /, 'Écouté ').replace(/^Déjà lu$/, 'Déjà écouté');
        for (const name of factsBox.querySelectorAll('b')) if (name.textContent === 'Lecture') name.textContent = 'Écoute';
      }
    } else {
      const priority = {'En premier': 'en priorité', 'Plus tard': 'plus tard'}[book.readingPriority] || 'bientôt';
      // À gauche, l'étoile de la priorité, comme dans le menu Priorité : vide, à moitié, pleine.
      const level = {'Plus tard': 0, 'En premier': 2}[book.readingPriority] ?? 1;
      const star = (cx, cy, r) => `M${cx} ${cy-r}L${cx+r*.28} ${cy-r*.28}L${cx+r} ${cy}L${cx+r*.28} ${cy+r*.28}L${cx} ${cy+r}L${cx-r*.28} ${cy+r*.28}L${cx-r} ${cy}L${cx-r*.28} ${cy-r*.28}z`;
      const half = (cx, cy, r) => `M${cx} ${cy-r}L${cx} ${cy+r}L${cx-r*.28} ${cy+r*.28}L${cx-r} ${cy}L${cx-r*.28} ${cy-r*.28}z`;
      const shapes = [`<path d="${star(16,16,11)}"/>`, `<path d="${star(16,16,11)}"/><path d="${half(16,16,11)}" fill="currentColor"/>`, `<path d="${star(15,17,10)}" fill="currentColor"/><path d="${star(26,6,3)}"/>`];
      big.innerHTML = `<svg class="ep-resume-star" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true">${shapes[level]}</svg>`;
      mark.textContent = priority;
      action.textContent = 'Commencer ma lecture';
      // Sous le titre, l'autrice ; les pages et la sortie sont dans « En bref ».
      left.textContent = book.author ? 'par ' + book.author : '';
      factsBox.replaceChildren();
      factsBox.hidden = true;
      resumeCard.setAttribute('aria-label', `Commencer ma lecture, ${book.title || ''}, ${priority}`);
    }
  }


  // Pastille d'une série de manga : la petite couverture du tome, « Reprendre · Tome 18 », la série et ce qu'il reste.
  const nextTome = document.createElement('button');
  nextTome.type = 'button';
  nextTome.className = 'elp-next-tome cursor-interaction';
  nextTome.hidden = true;
  nextTome.addEventListener('click', () => mangaActions.passTo());
  function showMangaPill(pill, {big, mark, action, left, ongoing, finished}) {
    const cover = document.createElement('span');
    cover.className = 'ep-resume-cover';
    if (book.coverData) {
      const image = document.createElement('img');
      image.alt = '';
      image.src = book.coverData;
      cover.append(image);
    } else {
      const number = document.createElement('span');
      number.className = 'elp-tome-number';
      number.textContent = String(book.volume || book.scanChapter || '');
      cover.append(number);
    }
    action.textContent = pill.action;
    left.textContent = pill.left || '';
    if (ongoing) {
      const percent = Math.max(0, Math.min(100, Math.round(Number(book.progress) || 0)));
      big.replaceChildren(cover);
      mark.textContent = '';
      resumeCard.querySelector('.ep-resume-bar i').style.width = `${Math.max(percent, 1.5)}%`;
      resumeCard.setAttribute('aria-label', `${pill.action}, ${manga.name}, ${percent} %`);
      if (pill.nextNumber) {
        nextTome.textContent = pill.nextLabel || `Passer au tome ${pill.nextNumber} ›`;
        nextTome.hidden = false;
      }
    } else if (finished) {
      big.textContent = '✓';
      mark.textContent = 'lu';
      resumeCard.setAttribute('aria-label', `${pill.action}, ${manga.name}`);
      showFinishedFacts();
      if (pill.mode === 'finished') resumeCard.querySelector('.ep-resume-left .ep-resume-phone').textContent = pill.left;
    } else {
      big.replaceChildren(cover);
      mark.textContent = '';
      resumeCard.querySelector('.ep-resume-facts').replaceChildren();
      resumeCard.querySelector('.ep-resume-facts').hidden = true;
      resumeCard.setAttribute('aria-label', `${pill.action}, ${manga.name}`);
    }
  }
  // Ce que la fiche d'une série peut faire : ouvrir un tome, en ajouter un, changer le statut de toute la série.
  const mangaActions = {
    readTome(tome) {
      if (tome.id === book.id) read.click();
      else relations.readSaved?.(tome);
    },
    addTome() { relations.addBook?.(); },
    // « Tome 16 · sorti le 12 novembre » au-dessus de ses chapitres : la date vient de la veille des parutions.
    tomeRelease(number) {
      try {
        const wanted = mangaModule.seriesKey(manga?.name);
        const found = (relations.discover?.() || []).find(item => mangaModule.seriesKey(item.saga) === wanted && Number(item.volume) === number && item.publicationDate);
        const parts = String(found?.publicationDate || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!parts) return '';
        const date = new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
        const text = date.toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', ...(date.getFullYear() !== new Date().getFullYear() ? {year: 'numeric'} : {})});
        return (date <= new Date() ? 'sorti le ' : 'sortie le ') + text.replace(/^1 /, '1er ');
      } catch { return ''; }
    },
    async setSeriesStatus(value) {
      if (!manga) return;
      const now = new Date();
      // Les tomes, puis les chapitres en scan : « Lu » vaut aussi pour eux.
      const tomes = [...manga.numbered, ...manga.chapters];
      let targets = [];
      if (value === 'Terminé') targets = tomes.filter(tome => !alreadyRead(tome));
      else if (value === 'En cours') targets = [tomes.find(tome => !alreadyRead(tome)) || book].filter(tome => tome.status !== 'En cours');
      else targets = tomes.filter(tome => tome.status === 'En cours');
      for (const tome of targets) {
        const changes = readingStatusChange(tome, value, now);
        if (tome.id === book.id) await save(changes);
        else await relations.saveBook?.(tome, changes);
      }
      render();
    },
    // « Passer au tome 19 » : le tome en cours est lu, le suivant commence.
    async passTo() {
      const pill = manga && mangaModule.pillText(manga, book);
      if (!pill?.nextNumber) return;
      if (book.status !== 'Terminé' && !await save(readingStatusChange(book, 'Terminé'))) return;
      if (pill.next) {
        if (pill.next.status !== 'En cours' && !alreadyRead(pill.next)) await relations.saveBook?.(pill.next, readingStatusChange(pill.next, 'En cours'));
        relations.openSaved(pill.next);
      } else {
        render();
        relations.addBook?.();
      }
    },
  };

  const edit = bar('[data-book-edit]');
  const folderPicker = mountBookFolders({host, ...folderOptions, signal:scope.signal, triggerClass:edit.className});
  edit.before(folderPicker.trigger);
  const carnet = document.createElement('button');
  carnet.type = 'button';
  carnet.className = edit.className;
  carnet.setAttribute('aria-label','Mes annotations');
  carnet.title = 'Mes annotations';
  // Le carnet prend la couleur des autres icônes de la barre (prune en clair, lilas en sombre).
  carnet.innerHTML = '<span class="navigation-icon ep-carnet-icon" aria-hidden="true"></span>';
  edit.before(carnet);
  const trash = bar('[data-book-trash]');
  const homeButton = bar('[data-book-home]');
  const create = bar('[data-create-note]');
  const switcher = q('[data-open-note]');
  const trigger = q('[data-status-trigger]');
  const favorite = q('[data-saved-favorite]');
  const popup = q('[data-status-popup]');
  const bubble = q('[data-delete-layer]');
  let hasSheet = Boolean(book.readingSheet);
  const statuses = {
    pile: ['À lire', 'Pile à lire', 'pile'],
    'en-cours': ['En cours', 'En cours', 'cours'],
    finished: ['Terminé', 'Livre lu', 'lu'],
  };
  let mode = 'book';
  let openedDirectly = Boolean(startInReader && returnToLibrary);
  let pendingCover;
  let coverRevision = 0;
  let readerSession = 0;
  let tomeReminder;
  let renderSequence = 0;
  let pdfTask;
  let pageTask;
  let pages;
  let index = 0;
  const list = value => Array.isArray(value) ? value.filter(Boolean) : String(value || '').split(';').map(x => x.trim()).filter(Boolean);
  const setText = (selector, value) => { q(selector).textContent = value || ''; };
  const focus = node => node.focus({preventScroll:true});

  const hasPages=()=>Boolean(book.promesse?.pages || book.pages || book.pageCount);
  if (!hasPages() && ['EPUB','Papier'].includes(book.format)) {
    (async()=>{
      let code=book.isbn || '';
      let pages=engine.editionPages(code);
      if (!pages && book.format==='EPUB') {
        try {
          const file=await storage.getDocument(book.id);
          if (scope.signal.aborted) return;
          if (file) {
            const embedded=await engine.readEditionPages(file);
            code=embedded.isbn || code;
            pages=embedded.pageCount || engine.editionPages(code);
          }
        } catch { /* Une notice peut compléter un fichier indisponible. */ }
      }
      if (!pages && !scope.signal.aborted && (code || book.title && book.author)) {
        const {createCatalogue}=await import('./catalogue-engine.js?v=edition-officielle-1');
        const query=new URLSearchParams({id:book.catalogueId || '',isbn:code,title:book.title || '',
          author:book.author || '',volume:book.volume || '',publisher:book.publisher || '',format:book.format,language:book.language || ''});
        const edition=await createCatalogue([],scope.signal).details(query);
        pages=edition.pageCount;
      }
      if (Number.isInteger(pages) && pages>0 && !scope.signal.aborted && !hasPages()) {
        if (await save({pageCount:pages,...(!book.isbn && code ? {isbn:code} : {})})) render();
      }
    })().catch(()=>{});
  }

  const detail = document.createElement('article');
  detail.className = 'pal-saved-detail';
  sagaReading.before(detail);
  // Fiche en onglets : une partie à la fois (Résumé, En bref, Progression, Avis ou Promesse, Du même auteur).
  // Les onglets, ou un glissé du doigt, passent de l'une à l'autre ; « Tome 1 / Tome 3 » reste tout en bas.
  const detailTabs = document.createElement('nav');
  detailTabs.className = 'pal-detail-tabs';
  detailTabs.setAttribute('aria-label', 'Parties de la fiche');
  detailTabs.hidden = true;
  const partNames = {resume: 'Résumé', bref: 'En bref', progression: 'Progression', tomes: 'Tomes', chapitres: 'Chapitres', avis: 'Avis', promesse: 'Promesse', auteur: 'Du même auteur'};
  let partKey = 'resume';
  let partKeys = [];
  function detailParts() {
    const parts = [...detail.querySelectorAll('[data-detail-part]')].filter(part => part.childElementCount).map(part => [part.dataset.detailPart, part]);
    if (parts.length && !authorSection.hidden) parts.push(['auteur', authorSection]);
    return parts;
  }
  function showDetailParts() {
    const parts = detailParts();
    const tabbed = parts.length > 1;
    authorSection.classList.remove('pal-part-off');
    // En onglets, « Du même auteur » passe au-dessus de « Tome 1 / Tome 3 ».
    if (tabbed && authorSection.nextElementSibling !== sagaReading) sagaReading.before(authorSection);
    if (!tabbed && sagaReading.nextElementSibling !== authorSection) sagaReading.after(authorSection);
    detailTabs.hidden = !tabbed;
    authorSection.toggleAttribute('data-in-tabs', tabbed);
    if (!tabbed) return;
    const keys = parts.map(([key]) => key);
    if (!keys.includes(partKey)) partKey = keys[0];
    let anchor = detail.querySelector('.pal-detail-tags') || detail.querySelector('.ep-reader-access') || detail.querySelector('.pal-detail-hero');
    // Série de manga : « Passer au tome 19 » reste collé sous la pastille, au-dessus des onglets.
    if (anchor && anchor.nextElementSibling === nextTome) anchor = nextTome;
    if (anchor && detailTabs.previousElementSibling !== anchor) anchor.after(detailTabs);
    for (const [key, part] of parts) part.classList.toggle('pal-part-off', key !== partKey);
    if (partKeys.join() !== keys.join() || !detailTabs.childElementCount) {
      partKeys = keys;
      detailTabs.replaceChildren(...keys.flatMap((key, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = partNames[key];
        button.dataset.part = key;
        if (!index) return [button];
        const star = document.createElement('span');
        star.setAttribute('aria-hidden', 'true');
        star.textContent = '✦';
        return [star, button];
      }));
    }
    for (const button of detailTabs.querySelectorAll('button')) {
      if (button.dataset.part === partKey) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
    fitTabs();
  }
  // Beaucoup d'onglets sur un petit écran : on les resserre pour qu'ils tiennent tous sur la ligne.
  function fitTabs() {
    if (detailTabs.hidden) return;
    detailTabs.removeAttribute('data-tight');
    if (detailTabs.scrollWidth > detailTabs.clientWidth + 1) detailTabs.setAttribute('data-tight', '');
  }
  window.addEventListener('resize', fitTabs, {passive: true, signal: scope.signal});
  function goToPart(key) {
    if (!key || key === partKey || !partKeys.includes(key)) return;
    const forward = partKeys.indexOf(key) > partKeys.indexOf(partKey);
    partKey = key;
    showDetailParts();
    const part = detailParts().find(([name]) => name === key)?.[1];
    if (part) {
      part.classList.remove('pal-part-in-next', 'pal-part-in-prev');
      void part.offsetWidth;
      part.classList.add(forward ? 'pal-part-in-next' : 'pal-part-in-prev');
    }
    // Si l'on était descendue, la page revient juste sous les onglets.
    const under = (detailTabs.previousElementSibling?.getBoundingClientRect().bottom ?? 0) + scrollY;
    if (scrollY > under) window.scrollTo({top: under, behavior: 'instant'});
  }
  detailTabs.addEventListener('click', event => goToPart(event.target.closest('[data-part]')?.dataset.part));
  let partSwipe = null;
  const swipeArea = detail.parentElement;
  swipeArea.addEventListener('touchstart', event => {
    const busy = event.target.closest('.pal-detail-hero, .ep-reader-access, .pal-detail-tabs, .ep-saga-reading, .ep-same-author ul, .pal-prom-strip, details, select, input, textarea');
    partSwipe = detailTabs.hidden || event.touches.length !== 1 || busy ? null : {x: event.touches[0].clientX, y: event.touches[0].clientY};
  }, {passive: true, signal: scope.signal});
  swipeArea.addEventListener('touchend', event => {
    if (!partSwipe) return;
    const dx = event.changedTouches[0].clientX - partSwipe.x;
    const dy = event.changedTouches[0].clientY - partSwipe.y;
    partSwipe = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    goToPart(partKeys[partKeys.indexOf(partKey) + (dx < 0 ? 1 : -1)]);
  }, {passive: true, signal: scope.signal});
  // Une fois collés en haut, les onglets couvrent aussi la zone de l'encoche.
  let partFrame = 0;
  window.addEventListener('scroll', () => {partFrame ||= requestAnimationFrame(() => {
    partFrame = 0;
    if (!detailTabs.hidden) detailTabs.toggleAttribute('data-stuck', detailTabs.getBoundingClientRect().top <= parseFloat(getComputedStyle(detailTabs).top) + 1 && scrollY > 0);
  });}, {passive: true, signal: scope.signal});
  // « Du même auteur » apparaît quand ses livres sont trouvés : l'onglet suit.
  const authorWatch = new MutationObserver(() => showDetailParts());
  authorWatch.observe(authorSection, {attributes: true, attributeFilter: ['hidden']});
  scope.signal.addEventListener('abort', () => authorWatch.disconnect(), {once: true});
  const favoriteHome = favorite.parentElement;
  const sheetLink = document.createElement('button');
  sheetLink.type = 'button';
  sheetLink.className = 'pal-detail-sheet-link cursor-interaction';
  // Ligne du cadre d'en-tête : « Histoire du tome … Ouvrir ›ʼ.
  sheetLink.innerHTML = '<span class="pal-row-label"><span>Histoire</span> <span>du tome</span></span><span class="pal-row-value">Ouvrir <span aria-hidden="true">›</span></span>';
  sheetLink.title = 'L’histoire du tome';
  // Un livre hors saga parle de « L’histoire du livre ».
  const inSaga = () => Boolean(sagaName(book));
  const storyLabel = () => inSaga() ? 'L’histoire du tome' : 'L’histoire du livre';
  function labelSheetLink() {
    sheetLink.querySelector('.pal-row-label > span:last-child').textContent = inSaga() ? 'du tome' : 'du livre';
    sheetLink.setAttribute('aria-label', storyLabel());
    sheetLink.title = storyLabel();
  }
  // Rappel du tome précédent : bouton sur la fiche, à côté du statut.
  const recapLink = document.createElement('button');
  recapLink.type = 'button';
  recapLink.className = 'pal-detail-sheet-link pal-detail-recap-link cursor-interaction';
  recapLink.innerHTML = '<span class="pal-row-label"><span>Rappel</span> <span></span></span><span class="pal-row-value">Ouvrir <span aria-hidden="true">›</span></span>';
  const detailModule = palDetailReady;
  function renderStatus() {
    const key = Object.keys(statuses).find(id => statuses[id][0] === book.status);
    const label = statuses[key]?.[1] || book.status || statuses.pile[1];
    const art = statuses[key]?.[2] || 'pile';
    setText('[data-current-status-name]', label);
    q('[data-current-status-icon]').className = 'ep-status-art ep-status-art-' + art;
    trigger.setAttribute('aria-label', 'Changer le statut de lecture, ' + label);
    for (const option of popup.querySelectorAll('[data-pick-status]')) {
      option.setAttribute('aria-pressed', String(option.dataset.pickStatus === (key || (!book.status && 'pile'))));
      option.querySelector('[data-option-icon]').className = 'ep-status-art ep-status-art-' + statuses[option.dataset.pickStatus][2];
    }
  }

  // Les autres livres de la saga, rangés dans le meilleur ordre de lecture (préquelles et nouvelles comprises).
  function sagaVolumes() {
    const {books, key} = relations;
    const saga = key(sagaGroup(book));
    if (!saga) return {number: NaN, volumes: []};
    const group = books.filter(other => other.id === book.id || key(sagaGroup(other)) === saga);
    if (!group.some(other => other.id === book.id)) group.push(book);
    const order = sagaReadingOrder(group, releaseWatch?.lookup);
    const current = group.find(other => other.id === book.id);
    const volumes = order.sorted().filter(other => other.id !== book.id).map(other => ({book: other, number: order.key(other)}));
    return {number: order.key(current), volumes};
  }

  function renderRelatedBooks(viewing) {
    const accessHere = sagaReading.contains(access);
    sagaReading.hidden = accessHere ? access.hidden : true;
    authorSection.hidden = true;
    if (!viewing) return;
    const {books, key, cover, discover} = relations;
    const {number, volumes} = sagaVolumes();
    // Série de manga : tous les tomes sont dans l'onglet Tomes, pas de « Tome 1 / Tome 3 » en bas.
    adjacentVolumes = manga ? [] : [volumes.findLast(volume => volume.number < number), volumes.find(volume => volume.number > number)];
    sagaReading.hidden = (accessHere ? access.hidden : true) && !adjacentVolumes.some(Boolean);
    sagaReading.toggleAttribute('data-has-saga-links', adjacentVolumes.some(Boolean));
    volumeButtons.forEach((button, index) => {
      const volume = adjacentVolumes[index];
      button.hidden = !volume;
      if (!volume) return;
      const label = isSagaOrigin(volume.book) ? 'Livre d’origine' : sagaPlaceLabel(volume.book) || 'Tome';
      button.querySelector('[data-saga-label]').textContent = label;
      button.setAttribute('aria-label', label + ' · ' + volume.book.title);
    });

    const author = key(book.author || '');
    if (!author) return;
    const byAuthor = other => key(other.author || '') === author;
    const titleKey = book => key(book.title || '');
    const isbn = book => BookMetadata.editionIsbn(book.isbn || book.editionIsbn);
    const ownSeries = manga ? key(manga.name) : '';
    const local = books.filter(other => byAuthor(other) && !(ownSeries && key(String(other.saga || other.series || '')) === ownSeries));
    const titles = new Set(local.map(titleKey));
    titles.add(titleKey(book));
    const isbns = new Set(local.map(isbn).filter(Boolean));
    const singles = [
      ...local.filter(other => other.id !== book.id).map(book => ({book, saved: true})),
      ...discover().filter(other => byAuthor(other) && !titles.has(titleKey(other)) &&
        !(isbn(other) && isbns.has(isbn(other)))).map(book => ({book, saved: false})),
    ];
    // Les tomes d'une même saga se rangent dans une bulle, comme dans la bibliothèque (à partir de 2 tomes).
    const groupName = other => sagaGroup(other);
    const groups = new Map();
    for (const entry of singles) {
      const name = groupName(entry.book);
      if (!name) continue;
      const id = key(name);
      if (!groups.has(id)) groups.set(id, {saga: name, items: []});
      groups.get(id).items.push(entry);
    }
    const placed = new Set();
    const entries = [];
    for (const entry of singles) {
      const name = groupName(entry.book);
      const group = name && groups.get(key(name));
      if (group && group.items.length > 1) {
        if (placed.has(group)) continue;
        placed.add(group);
        entries.push({group: true, saga: group.saga, items: group.items});
      } else entries.push(entry);
    }
    const signature = list => list.map(entry => entry.group
      ? 'g:' + entry.saga + ':' + entry.items.map(item => item.book.id || item.book.title).join(',')
      : (entry.saved ? 's:' : 'd:') + ['id', 'coverData', 'title', 'status'].map(field => entry.book[field] ?? '').join('|')).join('§');
    authorSection.hidden = !entries.length;
    if (!entries.length || (authorEntries && signature(entries) === signature(authorEntries))) {
      authorEntries = entries;
      return;
    }
    authorEntries = entries;
    drawAuthorTrack();
  }

  // Une bulle de saga se déplie dans la rangée : ses tomes prennent sa place, précédés d'un bouton pour la replier.
  function drawAuthorTrack() {
    const {cover, key} = relations;
    const scroll = authorTrack.scrollLeft;
    const active = document.activeElement?.dataset.authorEntry;
    authorTiles = [];
    const cards = [];
    for (const entry of authorEntries) {
      if (entry.group && openSagas.has(key(entry.saga))) {
        cards.push(foldCard(entry, authorTiles.push({fold: entry}) - 1));
        for (const item of entry.items) cards.push(bookCard(item, authorTiles.push(item) - 1));
      } else if (entry.group) cards.push(sagaBubble(entry, authorTiles.push(entry) - 1));
      else cards.push(bookCard(entry, authorTiles.push(entry) - 1));
    }
    authorTrack.replaceChildren(...cards);
    authorTrack.scrollLeft = scroll;
    if (active != null) authorTrack.querySelector('[data-author-entry="' + active + '"]')?.focus({preventScroll:true});

    function bookCard({book, saved}, index) {
      const card = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'cursor-interaction';
      button.dataset.authorEntry = index;
      const frame = document.createElement('span');
      frame.className = 'ep-author-cover';
      frame.toggleAttribute('data-author-discovery', !saved);
      frame.append(cover(book));
      const title = document.createElement('span');
      title.className = 'ep-author-title';
      title.textContent = book.title;
      const finished = saved && ['Terminé', 'Lu'].includes(book.status);
      if (finished) {
        const band = document.createElement('span');
        band.className = 'acc-band';
        band.textContent = 'Lu';
        frame.append(band);
      }
      button.append(frame, title);
      button.setAttribute('aria-label', [book.title, !saved ? 'À découvrir' :
        finished ? 'Lu' : 'Dans ma bibliothèque'].join(' · '));
      card.append(button);
      return card;
    }
  }

  function foldCard({saga, items}, index) {
    const card = document.createElement('li');
    card.className = 'ep-author-fold';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cursor-interaction';
    button.dataset.authorEntry = index;
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-label', `Replier ${saga}`);
    const mark = document.createElement('span');
    mark.className = 'ep-author-fold-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = String(items.length);
    const name = document.createElement('span');
    name.className = 'ep-author-title';
    name.textContent = saga;
    const hint = document.createElement('span');
    hint.className = 'ep-author-fold-hint';
    hint.setAttribute('aria-hidden', 'true');
    hint.textContent = 'Replier ‹';
    button.append(mark, name, hint);
    card.append(button);
    return card;
  }

  // Bulle de saga : les petites couvertures des tomes et leur nombre, le nom de la saga dessous.
  function sagaBubble({saga, items}, index) {
    const {cover} = relations;
    const card = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cursor-interaction';
    button.dataset.authorEntry = index;
    const art = document.createElement('span');
    art.className = 'elp-saga-art ep-author-saga';
    const miniatures = document.createElement('span');
    miniatures.className = 'elp-saga-miniatures';
    miniatures.classList.toggle('is-dense', items.length > 4);
    for (const item of items.slice(0, 6)) miniatures.append(cover(item.book));
    const total = document.createElement('span');
    total.className = 'elp-saga-total';
    total.textContent = String(items.length);
    art.append(miniatures, total);
    const title = document.createElement('span');
    title.className = 'ep-author-title';
    title.textContent = saga;
    button.append(art, title);
    const read = items.filter(item => item.saved && ['Terminé', 'Lu'].includes(item.book.status)).length;
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', `${saga}, saga, ${items.length} tomes` + (read ? `, ${read} lu${read > 1 ? 's' : ''}` : ''));
    card.append(button);
    return card;
  }

  function render() {
    manga = mangaModule?.mangaContext(book, relations.books) || null;
    if (!manga && mangaModule?.isSoloWebtoon?.(book)) refreshWebtoonChapters();
    host.toggleAttribute('data-manga-series', Boolean(manga));
    const editing = mode === 'edit';
    const viewing = mode === 'book';
    const readingNote = mode === 'note';
    stage.hidden = !(viewing || editing);
    preview.hidden = !viewing;
    editor.hidden = form.hidden = q('#saved-summary-editor').hidden = !editing;
    summary.hidden = !viewing || !book.summary;
    access.hidden = !viewing || !canOpenBookReader(book);
    addFile.hidden = !viewing || canOpenBookReader(book) || !relations.addFile;
    addFile.querySelector('[data-add-file-label]').textContent = manga ? 'Ajouter les fichiers' : 'Ajouter le fichier';
    addFile.querySelector('[data-add-file-title]').textContent = manga ? manga.name : book.title;
    addFile.querySelector('[data-add-file]').setAttribute('aria-label', (manga ? 'Ajouter les fichiers des tomes de ' + manga.name : 'Ajouter le fichier de ' + book.title) + ', depuis ton Drive ou ton appareil');
    const heardShown = viewing && heardHere();
    heardBox.hidden = !heardShown;
    if (heardShown) access.hidden = addFile.hidden = true;
    renderRelatedBooks(viewing);
    note.hidden = !readingNote;
    reader.hidden = mode !== 'reader';
    root.toggleAttribute('data-book-reading', !reader.hidden);
    edit.hidden = trash.hidden = stage.hidden;
    folderPicker.trigger.hidden = !editing;
    edit.setAttribute('aria-expanded', String(editing));
    homeButton.hidden = false;
    const finishedBook = book.status === 'Terminé';
    create.hidden = true;
    const parent = readingNote ? note : q('[data-cover-column]');
    if (switcher.parentElement !== parent) parent.prepend(switcher);
    switcher.hidden = !hasSheet || !(readingNote || (viewing && !finishedBook));
    switcher.setAttribute('aria-label', readingNote ? 'Afficher la fiche du livre' : 'Afficher ma fiche de lecture');
    switcher.setAttribute('aria-controls', readingNote ? 'elp-saved-book' : 'book-reading-sheet');
    q('[data-note-next]').hidden = readingNote;
    q('[data-note-previous]').hidden = !readingNote;

    setText('.ep-book-name', book.title);
    setText('[data-author-value]', book.author);
    const editionCount=book.promesse?.pages || book.pageCount || book.pages || engine.editionPages(book.isbn);
    const pageLabel=q('[data-edition-pages]');
    pageLabel.hidden=!editionCount;
    pageLabel.textContent=editionCount ? editionCount+' pages' : '';
    q('.ep-book-author').hidden = !book.author;
    const image = q('.ep-cover img');
    image.hidden = !book.coverData;
    if (book.coverData) image.src = book.coverData;
    else image.removeAttribute('src');
    const numbered = ['tome','intermediaire'].includes(sagaPlace(book));
    const series = numbered ? sagaName(book) : sagaLine(book);
    const volume = !numbered || book.volume == null ? '' : String(book.volume);
    const volumeText = volume && !/^(?:tome|volume|hors[- ]série)/i.test(volume) ? 'Tome ' + volume : volume;
    setText('[data-series-name]', series);
    setText('[data-series-volume]', volumeText);
    q('[data-series-name]').hidden = !series;
    q('[data-series-volume]').hidden = !volume;
    q('[data-series-volume]').toggleAttribute('data-simple-volume', /^Tome \d+$/i.test(volumeText));
    q('[data-series-separator]').hidden = !series || !volume;
    q('.ep-book-series').hidden = !series && !volume;
    for (const field of ['genres', 'subgenres', 'tropes']) {
      const group = q('[data-book-' + field + ']');
      const tags = list(book[field]).map(name => {
        const tag = document.createElement('span');
        tag.className = 'ep-tag';
        tag.textContent = name;
        return tag;
      });
      group.hidden = !tags.length;
      group.querySelector('.ep-tag-values').replaceChildren(...tags);
    }
    setText('[data-summary-copy]', book.summary);
    renderStatus();
    const ongoing = book.status === 'En cours';
    carnet.hidden = !viewing || !ongoing || access.hidden;
    setText('[data-reader-label]', ongoing ? 'Reprendre ma lecture' : ['Terminé', 'Lu'].includes(book.status) ? 'Relire le livre' : 'Lire le livre');
    showReadingProgress();
    if (heardShown) showHeardCard(); else heardBox.replaceChildren();
    const pal = viewing && (ongoing || finishedBook || book.status === 'À lire');
    labelSheetLink();
    if (!finishedBook && favorite.parentElement !== favoriteHome) favoriteHome.append(favorite);
    detail.hidden = !pal;
    host.removeAttribute('data-detail-loading');
    if (!pal && !sagaReading.contains(access)) volumeButtons[0].after(access);
    // « Ajouter le fichier » suit toujours la place de « Lire le livre ».
    if (!pal) access.after(addFile);
    if (pal) {
      preview.hidden = summary.hidden = true;
      const showDetail = module => {
        host.removeAttribute('data-detail-loading');
        if (scope.signal.aborted || detail.hidden) return;
        if (manga) {
          mangaModule.renderMangaDetail(detail, book, manga, mangaActions);
          detail.querySelector('.pal-detail-hero')?.after(access);
          access.after(addFile);
          addFile.after(nextTome);
          showDetailParts();
          sagaReading.hidden = true;
          recapLink.hidden = true;
          return;
        }
        nextTome.remove();
        const palSave = async (changes,{focusStatus=false}={}) => {
          // La question « Tu avais lu… ? » rend les changements une fois la réponse donnée (rien si elle garde « Terminé »).
          changes = await askLength(await changes);
          if (!changes) return;
          const wasFinished = book.status === 'Terminé';
          if (!await save(changes)) return;
          if (!wasFinished && book.status === 'Terminé') {editPal({finishing:true});return;}
          render();
          if (focusStatus) {
            await detailModule;
            const statusTrigger = detail.querySelector('[data-pal-status-trigger]');
            if (mode === 'book' && statusTrigger) focus(statusTrigger);
          }
        };
        // Webtoon sans fichier (choix de la lectrice, 19 déc.) : la fiche d'un manga, comptée en chapitres.
        if (mangaModule?.isSoloWebtoon?.(book)) {
          mangaModule.renderWebtoonDetail(detail, book, {setStatus: value => palSave(askingStatusChange(book, value), {focusStatus: true})});
          detail.querySelector('.pal-detail-hero')?.after(access);
          access.after(addFile);
          showDetailParts();
          sagaReading.hidden = true;
          recapLink.hidden = true;
          return;
        }
        module.renderPalDetail(detail,book,palSave,askingStatusChange,finishedBook ? favorite : null,finishedBook ? sheetLink : null,{fillPromesse: () => editPal({slide: 'promesse'}), fillBrief: () => editPal({slide: 'edition'}), audio: voiceCard?.brief(book) || null, fillProgress: () => editPal({slide: 'progression'}),
          listening: ecoute && {on: ecoutes.elsewhere(book), async change(on) {
            // Éteindre garde le temps déjà noté.
            const saved = await save({listening: {...book.listening, elsewhere: on}});
            setTimeout(() => {
              if (scope.signal.aborted) return;
              render();
              if (saved) focus(detail.querySelector('[data-pal-status-trigger]'));
            }, 420);
          }, finish(heard) {
            // « Écouté » : tout le livre, ici ou dans une autre appli. « Lu » : elle l'a lu, le temps déjà écouté reste.
            const changes = book.status === 'Terminé' ? {updatedAt: Date.now()} : readingStatusChange(book, 'Terminé');
            return palSave({...changes, listening: {...book.listening, heard, elsewhere: heard ? !book.audio || ecoutes.elsewhere(book) : false}}, {focusStatus: true});
          }}});
        // « Lire le livre » sous l'en-tête ; « Tome 1 » et « Tome 3 » restent en bas de la fiche.
        detail.querySelector('.pal-detail-hero')?.after(access);
        access.after(addFile);
        addFile.after(heardBox);
        showDetailParts();
        sagaReading.hidden = !adjacentVolumes.some(Boolean);
        const previous = previousRecap();
        recapLink.hidden = !previous;
        if (previous) {
          recapLink.querySelector('.pal-row-label > span:last-child').textContent = previous.of;
          recapLink.setAttribute('aria-label', 'Rappel ' + previous.of);
          detail.querySelector('.pal-detail-controls')?.append(recapLink);
        }
      };
      // Déjà chargée : la fiche est remplie tout de suite. Sinon, la page reste invisible le temps du chargement.
      if (palDetailModule && mangaModule) showDetail(palDetailModule);
      else {
        host.setAttribute('data-detail-loading', '');
        // Les deux modules chargés, la fiche est redessinée en entier (une série de manga change aussi la pastille).
        Promise.all([detailModule, mangaReady]).then(() => { if (!scope.signal.aborted) render(); }, () => host.removeAttribute('data-detail-loading'));
      }
    }
    favorite.setAttribute('aria-pressed', String(book.coupDeCoeur === true));
  }

  function setPopup(open, moveFocus = false) {
    popup.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (open) {
      popup.style.removeProperty('--status-menu-shift');
      const menu = popup.getBoundingClientRect(), frame = root.getBoundingClientRect();
      const shift = Math.max(0,frame.left + 6 - menu.left) - Math.max(0,menu.right - frame.right + 6);
      popup.style.setProperty('--status-menu-shift', shift + 'px');
    }
    if (moveFocus) focus(open ? popup.querySelector('[aria-pressed="true"]') || popup.querySelector('button') : trigger);
  }

  function anchorDelete() {
    if (bubble.hidden) return;
    const frame = (bubble.offsetParent || root).getBoundingClientRect(), button = trash.getBoundingClientRect();
    bubble.style.setProperty('--delete-top', Math.round(button.bottom - frame.top + 8) + 'px');
    bubble.style.setProperty('--delete-right', Math.round(frame.right - button.right) + 'px');
  }
  // what : la même bulle demande aussi avant de retirer l'audio du livre.
  let deleting = 'book';
  function setDelete(open, moveFocus = false, what = 'book') {
    bubble.hidden = !open;
    if (open) { deleting = what; setText('[data-delete]', what === 'audio' ? 'Retirer' : 'Supprimer'); }
    trash.setAttribute('aria-expanded', String(open));
    if (open) {
      anchorDelete();
      // Fiche d'une série : dire quel tome part, et que les autres restent.
      const chapter = Number(book.scanChapter) > 0, number = String(book.volume ?? '').trim().replace('.', ',');
      const name = !manga ? '' : chapter ? 'le chapitre ' + String(book.scanChapter).replace('.', ',') : /^\d/.test(number) ? 'le tome ' + number : 'le hors-série';
      setText('#book-delete-title', name ? 'Supprimer ' + name + ' ?' : 'Supprimer le livre ?');
      setText('[data-delete-copy]', name ? 'Seul ' + name + ' de «\u00a0' + manga.name + '\u00a0» sera retiré de ta bibliothèque, avec ses dates de lecture. Le reste de la série ne bouge pas.'
        : '«\u00a0' + book.title + '\u00a0» sera retiré de ta bibliothèque.');
      if (what === 'audio') {
        setText('#book-delete-title', 'Retirer l’audio ?');
        setText('[data-delete-copy]', 'Ton fichier reste dans ton Drive, et «\u00a0' + book.title + '\u00a0» dans ta bibliothèque.');
      }
    }
    if (moveFocus) focus(open ? q('[data-cancel]') : trash);
  }
  // Un livre lu qui repasse en pile à lire : l'app demande s'il avait vraiment été lu (choix de la lectrice, 17 déc.).
  function askingStatusChange(target, status) {
    if (target.status !== 'Terminé' || status === 'Terminé' || status === 'En cours' || !relations.askFinishedReading) return readingStatusChange(target, status);
    return relations.askFinishedReading(target)
      .then(answer => answer ? readingStatusChange(target, status, new Date(), {keepReading: answer === 'keep'}) : null);
  }
  // Webtoon sans fichier : le nombre de chapitres parus se met à jour tout seul (choix de la lectrice, 19 déc.),
  // au plus une fois par jour et par webtoon, d'après sa fiche MangaUpdates. Rien n'est écrit s'il n'a pas changé.
  let webtoonChecked = false;
  function refreshWebtoonChapters() {
    if (webtoonChecked) return;
    webtoonChecked = true;
    const id = String(book.mangaupdates?.id || '');
    const db = typeof compteLecture !== 'undefined' ? compteLecture.db : null;
    if (!/^\d{1,15}$/.test(id) || !db || !navigator.onLine) return;
    const key = 'elp-webtoon-chapitres-' + id;
    const today = new Date().toDateString();
    try { if (localStorage.getItem(key) === today) return; } catch { /* Sans stockage : la vérification se refait. */ }
    db.functions.invoke('mangas', {body: {action: 'webtoon', params: {id}}}).then(async ({data, error}) => {
      if (error || !data || data.failed || scope.signal.aborted) return;
      try { localStorage.setItem(key, today); } catch { /* idem */ }
      const changes = {};
      const chapters = Number(data.chapters) || 0;
      if (chapters > (Number(book.chapters) || 0)) changes.chapters = chapters;
      if (typeof data.completed === 'boolean' && data.completed !== Boolean(book.completed)) changes.completed = data.completed;
      if (!Object.keys(changes).length) return;
      // Un webtoon en cours : son pourcentage suit le nouveau nombre de chapitres.
      const chapter = mangaModule.webtoonChapter(book);
      if (changes.chapters && book.status === 'En cours' && chapter) changes.progress = Math.min(100, Math.round(100 * chapter / changes.chapters));
      if (await save(changes)) render();
    }).catch(() => {});
  }
  async function save(changes, seen) {
    try { onSave(await storage.patchBook(book.id, changes, seen)); return !scope.signal.aborted; }
    catch { onError(); return false; }
  }
  on(favorite, 'click', async () => {
    if (favorite.getAttribute('aria-disabled') === 'true') return;
    favorite.setAttribute('aria-disabled', 'true');
    try {
      if (await save({coupDeCoeur: book.coupDeCoeur !== true})) {
        favorite.setAttribute('aria-pressed', String(book.coupDeCoeur === true));
        if (book.status === 'Terminé') {
          render();
          if (!book.coupDeCoeur) focus(sheetLink);
        }
      }
    } finally {
      favorite.removeAttribute('aria-disabled');
    }
  });
  on(trigger, 'click', () => {setDelete(false); setPopup(popup.hidden, true);});
  on(popup, 'click', async event => {
    const choice = event.target.closest('[data-pick-status]');
    if (!choice) return;
    const status = statuses[choice.dataset.pickStatus][0];
    const wasFinished = book.status === 'Terminé';
    if (wasFinished && status !== 'Terminé') setPopup(false);
    const changes = await askingStatusChange(book, status);
    if (!changes) return;
    if (await save(changes)) {
      if (!wasFinished && book.status === 'Terminé') {setPopup(false);editPal({finishing:true});return;}
      render(); setPopup(false, true);
    }
  });
  on(q('[data-status-disclosure]'), 'focusout', event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setPopup(false);
  });
  on(document, 'pointerdown', event => {
    if (!q('[data-status-disclosure]').contains(event.target)) setPopup(false);
    const statusMenu = detail.querySelector('.pal-detail-status details[open]');
    if (statusMenu && !statusMenu.contains(event.target)) statusMenu.open = false;
    if (!q('[data-delete-dialog]').contains(event.target) && !trash.contains(event.target)) setDelete(false);
  });
  function fit() {
    const gutter = window.innerWidth - document.documentElement.getBoundingClientRect().width;
    stage.style.setProperty('--resume-vw', 'min(calc(1vw + ' + gutter / 100 + 'px), 10.6px)');
    anchorDelete();
  }
  fit();
  on(window, 'resize', fit);
  on(window, 'scroll', anchorDelete);
  const actions = document.createElement('div');
  actions.className = 'pal-book-actions';
  actions.setAttribute('popover','auto');
  host.append(actions);
  function action(label, handler) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    const art = {'Suivre l’auteur':'feather','Ne plus suivre l’auteur':'feather','Changer la couverture':'image','Gérer les dossiers':'folder','Ajouter le fichier':'cloud','Changer l’audio':'casque','Retirer l’audio':'casque-barre','Supprimer':'trash-2'}[label];
    if(art) button.dataset.actionArt=art;
    button.onclick = handler;
    actions.append(button);
    return button;
  }
  on(trash, 'click', async () => {
    if (actions.matches(':popover-open')) { actions.hidePopover(); return; }
    setPopup(false); setDelete(false);
    actions.replaceChildren();
    if (book.author) {
      const label = () => releaseWatch.has(book.author) ? 'Ne plus suivre l’auteur' : 'Suivre l’auteur';
      const follow = action(label(), async () => {
        follow.disabled = true;
        try { await releaseWatch.follow(book.author,!releaseWatch.has(book.author)); actions.hidePopover(); }
        catch { onError(); }
        finally { follow.disabled = false; }
      });
      void releaseWatch.refresh().then(() => { follow.textContent = label(); });
    }
    // Romans : choisir sa couverture parmi toutes les éditions, sans passer par « Modifier » (28 déc.).
    if (!(mangaModule ? mangaModule.isManga(book) : /^(?:cbz|cbr)$/i.test(String(book.format || '')))) action('Changer la couverture', async () => {
      actions.hidePopover();
      const {openCoverChooser} = await import('./cover-editions.js?v=editions-1');
      if (scope.signal.aborted) return;
      openCoverChooser({book, current: book.coverData || '', async onPick(coverData) {
        if (!await save({coverData})) return false;
        render();
      }});
    });
    action('Gérer les dossiers', () => {
      actions.replaceChildren();
      const choices = folderChoices();
      if (!choices.length) actions.textContent = 'Aucun dossier';
      for (const folder of choices) {
        const button = action(folder.name, async () => {
          const ids = new Set(book.folderIds || []);
          if (ids.has(folder.id)) ids.delete(folder.id); else ids.add(folder.id);
          if (await save({folderIds:[...ids]})) actions.hidePopover();
        });
        button.setAttribute('aria-pressed', String(book.folderIds?.includes(folder.id) || false));
      }
    });
    if (!heardBox.hidden && !canOpenBookReader(book) && relations.addFile) action('Ajouter le fichier', () => { actions.hidePopover(); relations.addFile(book); });
    if (book.audio && relations.changeAudio) {
      const line = () => actions.append(Object.assign(document.createElement('span'), {className: 'el-rule'}));
      line();
      action('Changer l’audio', () => { actions.hidePopover(); relations.changeAudio(book, () => { if (!scope.signal.aborted && mode === 'book') render(); }); });
      action('Retirer l’audio', () => { actions.hidePopover(); setDelete(true, true, 'audio'); });
      line();
    }
    action('Supprimer', () => { actions.hidePopover(); setDelete(true,true); });
    const box = trash.getBoundingClientRect();
    actions.style.top = (box.bottom+6)+'px';
    actions.style.right = Math.max(8,innerWidth-box.right)+'px';
    actions.showPopover();
  });
  on(q('[data-cancel]'), 'click', () => setDelete(false, true));
  on(q('[data-delete]'), 'click', async () => {
    const button = q('[data-delete]');
    if (deleting === 'audio') {
      button.disabled = true;
      try { await relations.removeAudio(book, () => { if (!scope.signal.aborted && mode === 'book') render(); }); setDelete(false); render(); } catch { onError(); } finally { button.disabled = false; }
      return;
    }
    button.disabled = true;
    try { await storage.removeBook(book.id); onRemove(); }
    catch { button.disabled = false; onError(); }
  });
  on(homeButton, 'click', home);

  function previewCover() {
    const container = q('[data-edit-cover-preview]');
    container.replaceChildren();
    if (!pendingCover) return;
    const img = document.createElement('img');
    img.alt = 'Couverture de ' + book.title;
    img.src = pendingCover;
    container.append(img);
  }
  on(edit, 'click', () => {
    if (['À lire','En cours','Terminé'].includes(book.status)) {editPal();return;}
    if (mode === 'edit') {form.requestSubmit(); return;}
    setPopup(false); setDelete(false);
    mode = 'edit';
    folderPicker.reset(folderOptions.findFolder(book.folderIds?.[0]));
    pendingCover = book.coverData;
    coverRevision++;
    previewCover();
    q('[data-edit-cover]').value = '';
    for (const field of ['title','author','series','volume']) {
      const value = field === 'series' ? book.saga ?? book.series : book[field];
      form.elements.namedItem(field).value = Array.isArray(value) ? value.join('; ') : value ?? '';
    }
    tags.set(book);
    q('#saved-summary-editor').value = book.summary || '';
    render();
    focus(form.elements.title);
  });
  on(q('[data-edit-cover]'), 'change', event => {
    const file = event.target.files[0];
    if (!file || !['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)) return;
    const version = ++coverRevision;
    const input = new FileReader();
    input.onload = () => {
      if (!scope.signal.aborted && mode === 'edit' && version === coverRevision) {
        pendingCover = input.result;
        previewCover();
      }
    };
    input.readAsDataURL(file);
  });
  on(form, 'submit', async event => {
    event.preventDefault();
    const value = name => form.elements.namedItem(name).value.trim();
    const title = value('title');
    if (!title) {focus(form.elements.title); return;}
    const changes = {title, author:value('author'), saga:value('series'), volume:value('volume'),
      ...tags.values(), summary:q('#saved-summary-editor').value.trim(), coverData:pendingCover};
    if (changes.summary!==(book.summary || '')) changes.summarySource='manual';
    if ('series' in book) changes.series = changes.saga;
    if (folderPicker.changed()) {
      changes.folderIds = [...new Set([folderPicker.id(),...(book.folderIds || []).slice(1)].filter(Boolean))];
    }
    if (await save(changes)) {mode = 'book'; render(); focus(edit);}
  });

  let readingSheet;
  let tomeEditor;
  const tabletMedia = matchMedia('(min-width: 700px)');
  function openReadingSheet() {
    readingSheet ||= window.mountReadingSheet({
      node:q('[data-tablet-sheet]'),book,onBack:returnToBook,onSidebar:openSidebar,
      onSave:async patch=>{
        if (!await save(patch)) return false;
        hasSheet=true;
        const author=patch.author;
        if (author && patch.readingSheet.answers.follow==='Oui') {
          try {
            if (!releaseWatch.has(author)) await releaseWatch.follow(author,true);
          } catch {
            return {followError:true};
          }
        }
        return {followError:false};
      }
    });
    root.setAttribute('data-tablet-reading-sheet','');
    const mobile=root.dataset.format ? root.dataset.format==='phone' : !tabletMedia.matches;
    readingSheet.open(mobile);
  }
  function showNote() {
    setPopup(false); setDelete(false);
    mode = 'note';
    setText('#book-reading-sheet-title', 'Ma fiche de lecture');
    setText('[data-note-book]', book.title);
    render();
    openReadingSheet();
  }
  function backFromNote() {
    readingSheet?.close();
    root.removeAttribute('data-tablet-reading-sheet');
    mode = 'book'; render();
    window.scrollTo({top:0, behavior:'instant'});
    if (book.status === 'Terminé') {
      void detailModule.then(() => {if (mode === 'book' && sheetLink.isConnected) focus(sheetLink);});
    } else focus(switcher);
  }
  const sheetReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const documentRoot = document.documentElement;
  let sheetTransition;
  let sheetFade;
  let sheetUpdatePending = false;
  function stopSheetTransition() {
    sheetTransition?.skipTransition();
    sheetTransition = undefined;
    documentRoot.removeAttribute('data-reading-sheet-fade');
    sheetFade?.cancel();
  }
  function changeSheet(update, next) {
    if (sheetUpdatePending || scope.signal.aborted) return;
    stopSheetTransition();
    if (sheetReducedMotion.matches || document.visibilityState === 'hidden') {
      update();
      return;
    }
    if (!document.startViewTransition) {
      update();
      sheetFade = next.animate?.([{opacity:.45},{opacity:1}],{duration:160,easing:'ease-out'});
      return;
    }
    sheetUpdatePending = true;
    documentRoot.setAttribute('data-reading-sheet-fade','');
    const transition = document.startViewTransition(() => {
      sheetUpdatePending = false;
      if (!scope.signal.aborted) update();
    });
    sheetTransition = transition;
    transition.ready.catch(() => {});
    const clear = () => {
      if (sheetTransition === transition) {
        sheetTransition = undefined;
        documentRoot.removeAttribute('data-reading-sheet-fade');
      }
    };
    transition.finished.then(clear,clear);
  }
  function returnToBook() {
    if (book.status === 'Terminé') changeSheet(backFromNote, stage);
    else backFromNote();
  }
  // Le petit livre de l’histoire du tome : lecture et écriture sur la même page.
  function closeTomeEditor() {
    tomeEditor?.destroy();
    tomeEditor = undefined;
    root.removeAttribute('data-tome-recap-edit');
  }
  let recapScroll = 0;
  function leaveTomeEditor() {
    closeTomeEditor();
    mode = 'book';
    render();
    window.scrollTo({top:recapScroll, behavior:'instant'});
    void detailModule.then(() => {
      if (mode === 'book' && sheetLink.isConnected) focus(sheetLink);
    });
  }
  function openPetitLivre(writing) {
    if (mode === 'tome') return;
    if (mode === 'book') recapScroll = window.scrollY;
    setPopup(false); setDelete(false);
    mode = 'tome';
    root.setAttribute('data-tome-recap-edit', '');
    render();
    tomeEditor = window.mountTomeRecap({
      host, book, signal:scope.signal,
      mode: writing ? 'write' : 'read',
      backLabel:'Revenir à la fiche du livre', saveLabel:'Enregistrer',
      onSidebar: openSidebar,
      onBack: leaveTomeEditor,
      onSave: tomeRecap => save({tomeRecap}),
    });
    window.scrollTo({top:0, behavior:'instant'});
    tomeEditor.focus();
  }
  const showTomeEditor = () => openPetitLivre(true);
  const showBookRecapSlide = () => openPetitLivre(false);
  on(sheetLink, 'click', showBookRecapSlide);
  on(recapLink, 'click', () => {setPopup(false);openTomeReminder(recapLink);});
  const reminderButton = q('[data-reader-recap]');
  on(reminderButton, 'click', () => openTomeReminder(reminderButton));
  function labelReminderButton() {
    const previous = previousRecap();
    reminderButton.hidden = !previous;
    if (previous) reminderButton.setAttribute('aria-label', 'Rappel ' + previous.of);
  }
  on(create, 'click', showNote);
  on(switcher, 'click', () => {
    if (mode === 'book') changeSheet(showNote, note);
    else if (mode === 'note') returnToBook();
  });

  function stopReader() {
    spoken?.left();
    dropOpening();
    endVisit();
    closeTomeReminder(false);
    readerSession++;
    readingPace.pause();
    renderSequence++;
    closeExplorer();
    showLastLeaf();
    setRail(false);
    previewPages = [];
    pageTask?.cancel();
    pdfTask?.destroy()?.catch(() => {});
    pageTask = pdfTask = pages = null;
    readyToRead = false;
    if (webtoon) {
      webtoon.flushRatios();
      webtoon.destroy();
      webtoon = null;
      pager = pagedPager;
    }
    webtoonBytes.clear();
    motion?.cancel();
    cancelAnimationFrame(layoutFrame);
    delete content.dataset.flow;
    if (reader.hasAttribute('data-immersive')) leaveFullscreen();
    annotations.clearPage();
    chrome.hidden = true;
  }
  const chrome = q('[data-reader-chrome]');
  const content = q('[data-reader-content]');
  const viewport = q('[data-reader-viewport]');
  const surface = q('[data-page]');
  let readyToRead = false;
  // Page qui n'a pas pu s'afficher (réseau coupé, image abîmée) : on peut la redemander, ou continuer sans elle.
  let pageFailed = null;
  let motion;
  let readingFonts;
  let layoutFrame;
  let latestAnchor = {};
  let anchorLayout;
  let visibleChapters = [];
  let currentChapter;
  let trackReading = false;
  // Ouvrir un livre n'enregistre rien : ni « En cours », ni page. Seule une page tournée compte (moved).
  let moved = false;
  // Aller voir une annotation sans perdre sa page : voir startVisit.
  let visit = null;
  // Deux appareils (lot 1, 22 déc.) : la dernière lecture connue ici, celles faites ici, et la page à l'écran.
  let knownReading = 0, turnedHere = false, shownPlace = null;
  const ownReadings = new Set();
  const readCounts = new Map();
  const unit = () => pages.label === 'Page' ? 'page' : 'chapter';
  const annotations = mountReaderAnnotations({
    root:reader,app:root,book,storage,save,signal:scope.signal,refreshIcons,
    describeRecapPosition:position => {
      const label = pages.sectionInfo?.[position]?.label || pages.chapterTitles?.[position] || pages.label + ' ' + (position+1);
      const chapter = unit() === 'chapter' ? {key:'note-chapter-' + (position+1),label} : pages.outline?.find(item => position >= item.position);
      return {label,chapterKey:chapter?.key,chapterLabel:chapter?.label};
    },
    navigate:async (position,offset=0,{look = false} = {}) => {
      if (!pages || position < 0 || position >= pages.count) return;
      if (look) startVisit();
      moved = turnedHere = true;
      if (position !== index) {
        index = position;
        await drawPage(true,{offset});
      } else if (unit() === 'chapter') {
        pager.measure(unit(),{offset});
        recordPosition(true);
      }
      if (look) showVisit();
    },
    onBookmark:() => {}
  });
  const pagedPager = createReaderPagination(viewport,content,annotations);
  window.createReaderLight?.({root, reader, signal: scope.signal});
  // Mode webtoon (CBR ou CBZ en longues bandes verticales) : la bande remplace la mise en pages.
  let pager = pagedPager;
  let webtoon = null;
  const railToggle = q('[data-reader-rail-toggle]');
  const rail = q('[data-rail]');
  const explorer = q('[data-reader-explorer]');
  const grid = q('[data-reader-thumbnails]');
  const slider = q('[data-reader-slider]');
  const galleryButton = q('[data-reader-gallery]');
  const switchView = q('[data-reader-switch]');
  let explorerMode = '';
  let previewPages = [];
  let thumbnailObserver;
  let thumbnailGeneration = 0;
  let finished = false;

  function setRail(open) {
    reader.toggleAttribute('data-rail-open',open);
    rail.inert = !open;
    railToggle.setAttribute('aria-expanded',String(open));
    railToggle.setAttribute('aria-label',open ? 'Replier les outils d’annotation' : 'Ouvrir les outils d’annotation');
    if (!open) annotations.closeForReading();
    resizePages();
  }
  on(railToggle,'click',event => {
    if (railDragged && event.detail) {railDragged = false;return;}
    const open = !reader.hasAttribute('data-rail-open');

    setRail(open);
  });

  let railStart, railDragged;
  on(railToggle,'pointerdown',event => { railStart = event.clientX; railDragged = false; });
  on(railToggle,'pointercancel',() => { railStart = undefined; });
  on(railToggle,'pointerup',event => {
    const drag = event.clientX - (railStart ?? event.clientX);
    railStart = undefined;
    if (Math.abs(drag) < 28) return;
    event.preventDefault();
    railDragged = true;

    setRail(drag < 0);
  });

  function pagesForExplorer() {
    // Sans numéros de page imprimés, la miniature d’un chapitre porte « Chapitre n » (8 déc., N2),
    // sauf quand le titre au-dessus le dit déjà ; couverture et pages de l’éditeur restent sans légende.
    let chapterOrder = 0;
    return Array.from({length:pages.count},(_,position) => {
      const info = pages.sectionInfo?.[position];
      const label = info?.chapters[0]?.displayLabel || info?.label || pages.chapterTitles?.[position] || 'Page '+(position+1);
      const breaks = info?.pageBreaks || [];
      const chapter = pages.outline?.find(item => position >= item.position);
      const opening = info?.kind === 'body' && !info.cover && !info.chapters?.[0]?.continued && info.chapters?.[0];
      if (opening) chapterOrder++;
      const chapterCaption = opening && 'Chapitre '+(opening.printedNumber || chapterOrder);
      return (breaks.length ? breaks : [{}]).map(entry => ({
        position, anchor:entry.id, cutBefore:entry.cutBefore, number:entry.number || (!pages.sectionInfo ? String(position+1) : ''), label:entry.number ? 'Page '+entry.number : label,
        group:pages.sectionInfo ? label : chapter?.label || (pages.outline?.length ? 'Ouverture du livre' : ''),
        chapterCaption:chapterCaption && chapterCaption !== label ? chapterCaption : '',
      }));
    }).flat();
  }

  function currentPreview() {
    const first = previewPages.findIndex(item => item.position === index);
    if (first < 0 || !pages.sectionInfo) return Math.max(0,first);
    const edge = viewport.getBoundingClientRect().right;
    let current = first;
    for (let i=first;i<previewPages.length && previewPages[i].position===index;i++) {
      const id = previewPages[i].anchor;
      const marker = id && content.querySelector('[data-epub-id="'+CSS.escape(id)+'"]');
      if (marker && marker.getBoundingClientRect().left < edge - 1) current=i;
    }
    return current;
  }

  function showPreviewPosition(number,align = false) {
    const card = grid.querySelector('[data-preview-index="'+number+'"]');
    if (!card) return;
    grid.querySelector('[aria-current]')?.removeAttribute('aria-current');
    card.setAttribute('aria-current','true');
    slider.value = String(number);
    slider.setAttribute('aria-valuetext',previewPages[number].label);
    const row = previewPages[number];
    const detail = explorerMode === 'grid' && book.author ? 'par '+book.author
      : explorerMode === 'carousel' ? row.label : '';
    const identity = [book.title,detail].filter(Boolean);
    setText('[data-preview-subtitle]',identity.join(' · '));
    const position = 100 * number / Math.max(1,previewPages.length-1);
    chrome.style.setProperty('--curseur',position+'%');
    chrome.style.setProperty('--progress',position+'%');
    // Sans numéros imprimés, le pourcentage suit le même calcul que la lecture (poids des sections), pas le rang de la vignette.
    const weighted = pages.totalWeight && pages.before?.[row.position] != null;
    const fraction = pages.printedTotal && /^\d+$/.test(row.number) ? Number(row.number)/pages.printedTotal
      : weighted ? Math.min(1,(pages.before[row.position] + (row.position === index ? (pages.weights?.[index] || 1) * (pager.done || 0) : 0))/pages.totalWeight)
      : position/100;
    setText('[data-reader-percent]',Math.round(fraction*100)+' %');
    setText('[data-reader-progress]',row.number ? row.label+' · Aperçu' : row.label);
    if (align && explorerMode === 'grid') {
      const group = card.closest('.groupe-feuilles'), heading = group.querySelector('.rubrique');
      const top = grid.getBoundingClientRect().top;
      const rowStart = heading && card.getBoundingClientRect().top-group.querySelector('button').getBoundingClientRect().top < 2;
      const previous = group.previousElementSibling;
      if (rowStart && previous?.querySelectorAll('button').length === 1 && previous.offsetHeight+card.offsetHeight+72 < grid.clientHeight)
        grid.scrollTop += previous.getBoundingClientRect().top - top - 12;
      else if (rowStart) grid.scrollTop += heading.getBoundingClientRect().top - top - 12;
      else grid.scrollTop += card.getBoundingClientRect().top - top - (grid.clientHeight-card.offsetHeight)/2;
    } else if (align) grid.scrollLeft += card.getBoundingClientRect().left-grid.getBoundingClientRect().left+(card.offsetWidth-grid.clientWidth)/2;
  }

  const previewReads = new Map();
  const previewLayouts = new WeakMap();
  const previewResize = new ResizeObserver(entries => {
    for (const {target} of entries) previewLayouts.get(target)?.();
  });
  scope.signal.addEventListener('abort',() => previewResize.disconnect(),{once:true});

  function renderEpubPreview(paper, sample, fragment) {
    const original = fragment.querySelector('.edition-sheet');
    let sheet = sample.firstElementChild;
    if (!sheet?.matches('.edition-sheet') || sample.childElementCount !== 1) {
      sheet = original.cloneNode(false);
      sheet.append(sample);
    }
    for (const link of sheet.querySelectorAll('a')) {
      const text = document.createElement('span');
      text.style.cssText = link.style.cssText;
      text.append(...link.childNodes);
      link.replaceWith(text);
    }
    paper.classList.add('epub-preview-leaf');
    sheet.style.setProperty('--preview-source-width', (viewport.clientWidth || 320)+'px');
    paper.append(sheet);

    function fit() {
      const width = Math.max(sheet.offsetWidth,sheet.scrollWidth);
      const height = Math.max(sheet.offsetHeight,sheet.scrollHeight);
      const scale = Math.min(1,paper.clientWidth/Math.max(1,width),paper.clientHeight/Math.max(1,height));
      if (scale > 0) sheet.style.setProperty('--preview-scale',String(scale));
    }
    for (const target of [sheet,paper]) {
      previewLayouts.set(target,fit);
      previewResize.observe(target);
    }
    fit();
  }
  function markerIn(fragment,id) {
    return id && fragment.querySelector('[data-epub-id="'+CSS.escape(id)+'"]');
  }
  function thumbnail(button,section,generation) {
    const number = Number(button.dataset.previewIndex), row = previewPages[number];
    if (!row || button.dataset.loaded) return;
    button.dataset.loaded = 'true';
    const picture = button.firstElementChild;
    const paper = document.createElement('div');
    paper.className = 'fac-simile';
    picture.append(paper);
    if (!section.sectionInfo) {
      paper.classList.add('illust');
      section.preview(row.position).then(fragment => {
        if (generation === thumbnailGeneration) paper.append(fragment);
      }).catch(() => {});
      return;
    }
    let pending = previewReads.get(row.position);
    if (!pending) {
      pending = section.read(row.position,{preview:true});
      previewReads.set(row.position,pending);
      if (previewReads.size > 4) previewReads.delete(previewReads.keys().next().value);
    }
    pending.then(fragment => {
      if (generation !== thumbnailGeneration || !button.isConnected) return;
      const info = section.sectionInfo[row.position];
      const range = document.createRange();
      range.selectNodeContents(fragment);
      const start = markerIn(fragment,row.anchor);
      const next = previewPages[number+1];
      const end = next?.position===row.position && markerIn(fragment,next.anchor);
      if (start && row.anchor !== info.pageBreaks?.[0]?.id) {
        if (row.cutBefore) range.setStartBefore(start);
        else range.setStartAfter(start);
      }
      if (end) range.setEndBefore(end);
      const sample = range.cloneContents();
      if (info.plate) {
        paper.classList.add('illust');
        const img = sample.querySelector('img');
        if (img) paper.append(img);
      } else renderEpubPreview(paper,sample,fragment);
    }).catch(() => {});
  }

  function openExplorer(view,selected) {
    if (!(readyToRead || pageFailed) || !previewPages.length) return;
    readingPace.pause();
    annotations.closeForReading();
    explorerMode = view;
    previewResize.disconnect();
    explorer.hidden = false;
    reader.dataset.explorer = view;
    viewport.inert = true;
    rail.inert = true;
    galleryButton.setAttribute('aria-expanded','true');
    q('[data-reader-explorer-title]').textContent = view === 'grid' ? 'Toutes les pages' : 'Feuilleter';
    const origin = currentPreview();
    const original = previewPages[origin];
    grid.className = view === 'grid' ? 'mosaique' : 'bandeau-pages';
    reader.querySelector('.livre').dataset.explore = view;
    switchView.hidden = false;
    switchView.setAttribute('aria-label',view === 'grid' ? 'Afficher le carrousel' : 'Toutes les pages');
    switchView.firstElementChild.innerHTML = view === 'grid' ? '<i data-lucide="gallery-horizontal-end"></i>' : '<i data-lucide="layout-grid"></i>';
    refreshIcons();
    setText('[data-resume-label]',original.number ? 'Revenir à la page '+original.number : 'Reprendre ma lecture · '+original.label);
    q('[data-reader-exit]').setAttribute('aria-label','Revenir à ma lecture');
    galleryButton.setAttribute('aria-label',view === 'grid' ? 'Fermer la grille des pages' : 'Toutes les pages');
    thumbnailObserver?.disconnect();
    const generation = ++thumbnailGeneration, section = pages;
    const group = document.createDocumentFragment();
    let rowGroup, heading;
    for (const [number,item] of previewPages.entries()) {
      if (view === 'grid' && (!rowGroup || heading !== item.group)) {
        heading = item.group;
        const section = document.createElement('section');
        section.className = 'groupe-feuilles';
        if (heading) {
          const title = document.createElement('h3');
          title.className = 'rubrique';
          title.textContent = heading;
          section.append(title);
        }
        rowGroup = document.createElement('div');
        rowGroup.className = 'rangees';
        section.append(rowGroup); group.append(section);
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'apercu-page cursor-interaction';
      button.dataset.previewIndex = String(number);
      button.setAttribute('aria-label','Ouvrir '+item.label);
      const sample = document.createElement('span');
      sample.className = 'mini-contenu';
      sample.setAttribute('aria-hidden','true');
      const caption = document.createElement('span');
      if (number === origin) button.dataset.origine = '';
      caption.className = 'numero-page';
      caption.textContent = item.number || (pages.sectionInfo && view === 'grid' ? item.chapterCaption : item.label);
      caption.hidden = !caption.textContent;
      button.append(sample,caption);
      (view === 'grid' ? rowGroup : group).append(button);
    }
    grid.replaceChildren(group);
    if (window.IntersectionObserver) {
      thumbnailObserver = new IntersectionObserver(entries => {
        for (const item of entries) {
          if (!item.isIntersecting) continue;
          thumbnailObserver.unobserve(item.target);
          thumbnail(item.target,section,generation);
        }
      },{root:grid,rootMargin:'90px'});
      for (const card of grid.querySelectorAll('button')) thumbnailObserver.observe(card);
    }
    slider.max = String(previewPages.length-1);
    const number = selected ?? currentPreview();
    showPreviewPosition(number,true);
    for (let i=Math.max(0,number-3);i<Math.min(previewPages.length,number+4);i++) {
      const card=grid.querySelector('[data-preview-index="'+i+'"]');
      if (card) thumbnail(card,section,generation);
    }
  }

  function closeExplorer() {
    if (!explorerMode) return;
    explorerMode = '';
    previewResize.disconnect();
    thumbnailGeneration++;
    thumbnailObserver?.disconnect();
    explorer.hidden = true;
    grid.replaceChildren();
    delete reader.dataset.explorer;
    delete reader.querySelector('.livre').dataset.explore;
    q('.retour-position .repere-retour')?.remove();
    delete q('.retour-position').dataset.sens;
    previewReads.clear();
    switchView.hidden = true;
    galleryButton.setAttribute('aria-label','Toutes les pages');
    labelReaderExit();
    viewport.inert = false;
    rail.inert = !reader.hasAttribute('data-rail-open');
    galleryButton.setAttribute('aria-expanded','false');
    if (pages && readyToRead) recordPosition(false,true);
    if (turnedInGallery) { turnedInGallery = false; resizePages(); }
  }
  function showProgressSlider() {
    slider.max = String(Math.max(0,previewPages.length-1));
    slider.value = String(currentPreview());
  }
  on(galleryButton,'click',() => {
    if (explorerMode === 'grid') closeExplorer();
    else openExplorer('grid',explorerMode ? Number(slider.value) : undefined);
  });
  on(switchView,'click',() => openExplorer(explorerMode === 'grid' ? 'carousel' : 'grid',Number(slider.value)));
  on(q('[data-reader-resume]'),'click',() => {closeExplorer();focus(webtoon?.element || viewport);});
  on(slider,'pointerdown',() => {if (explorerMode !== 'carousel') openExplorer('carousel',Number(slider.value));});
  on(slider,'click',() => { if (!explorerMode) openExplorer('carousel'); });
  on(slider,'input',() => {
    const number = Number(slider.value);
    if (explorerMode === 'carousel') showPreviewPosition(number,true);
    else openExplorer('carousel',number);
  });
  let carouselFrame;
  on(grid,'scroll',() => {
    if (explorerMode === 'grid') {
      const dock=q('.retour-position'), origin=grid.querySelector('[data-origine]');
      if (!origin) return;
      const frame=grid.getBoundingClientRect(), box=origin.getBoundingClientRect();
      const side=box.bottom<frame.top-3 ? 'haut' : box.top>frame.bottom+3 ? 'bas' : '';
      if (!side) {delete dock.dataset.sens;return;}
      dock.dataset.sens=side;
      if (!dock.querySelector('.repere-retour') && origin.firstElementChild.childElementCount) {
        const miniature=origin.firstElementChild.cloneNode(true);
        miniature.classList.add('repere-retour');dock.querySelector('button').prepend(miniature);
      }
      return;
    }
    if (explorerMode !== 'carousel' || carouselFrame) return;
    carouselFrame = requestAnimationFrame(() => {
      carouselFrame = undefined;
      if (explorerMode !== 'carousel') return;
      const bounds = grid.getBoundingClientRect();
      const middle = bounds.left + bounds.width/2;
      const closest = document.elementsFromPoint(middle,bounds.top + bounds.height/2)
        .map(el => el.closest('[data-preview-index]')).find(card => card && grid.contains(card));
      if (closest) showPreviewPosition(Number(closest.dataset.previewIndex));
    });
  });
  on(grid,'click',async event => {
    const button = event.target.closest('[data-preview-index]');
    if (!button || !pages) return;
    const entry = previewPages[Number(button.dataset.previewIndex)];
    if (!entry) return;
    closeExplorer();
    endVisit();
    moved = turnedHere = true;
    if (finished) showLastLeaf();
    if (index !== entry.position) {index = entry.position;await drawPage(false);}
    if (!readyToRead) return;
    const marker = entry.anchor && content.querySelector('[data-epub-id="'+CSS.escape(entry.anchor)+'"]');
    if (marker) {
      const left = marker.getClientRects()[0]?.left ?? viewport.getBoundingClientRect().left;
      pager.show(Math.floor((left-viewport.getBoundingClientRect().left+viewport.scrollLeft+1)/(viewport.clientWidth+32)));
    } else pager.show(0);
    recordPosition(true);
    focus(webtoon?.element || viewport);
  });
  q('[data-fiche]').addEventListener('click',closeExplorer,{capture:true,signal:scope.signal});

  const endPage = q('[data-reader-end]');
  const endActions = q('[data-reader-end-actions]');
  const fillButton = q('[data-reader-fill]');
  const nextButton = q('[data-reader-next]');
  let nextAction = null;
  // Le livre fini passe en « Terminé », une seule fois, après la dernière position enregistrée.
  let finishSave = null;
  function markFinished() {
    finishSave ??= (async () => {
      await readerPositionSaves.get(book);
      return book.status === 'Terminé' || await save(readingStatusChange(book,'Terminé'));
    })().then(ok => { if (!ok) finishSave = null; return ok; });
    return finishSave;
  }
  on(fillButton, 'click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      if (!await markFinished() || scope.signal.aborted) return;
      showBookDetails();
      editPal({finishing:true});
    } finally { button.disabled = false; }
  });
  on(nextButton, 'click', async () => {
    if (!nextAction || nextButton.disabled) return;
    nextButton.disabled = true;
    try { await nextAction(); } finally { nextButton.disabled = false; }
  });
  on(q('[data-reader-later]'), 'click', () => closeReader());
  // Le tome suivant s'ouvre dans la liseuse : le livre fini est lu, le suivant passe en cours (comme « Passer au tome »).
  // S'il est déjà lu, il s'ouvre à sa première page ; un roman commence une relecture à la première page tournée, un manga reste « Lu ».
  async function readNext(next, options = {}) {
    if (!await markFinished() || scope.signal.aborted) return false;
    if (alreadyRead(next)) { relations.readSaved?.(next, {...options, fromStart:true}); return true; }
    try {
      if (next.status !== 'En cours' && relations.saveBook) await relations.saveBook(next, {...readingStatusChange(next,'En cours'), lastReadingAt:Date.now()});
    } catch { onError(); return false; }
    if (scope.signal.aborted) return false;
    relations.readSaved?.(next, options);
    return true;
  }
  const wholeVolume = value => {
    const number = Number(String(value ?? '').trim().replace(',', '.'));
    return Number.isInteger(number) && number > 0 ? number : null;
  };
  // Fin d'un tome de manga ou de webtoon (choix de la lectrice, 19 déc.) : la suite plutôt que la fin de lecture.
  function mangaEnding() {
    if (!mangaModule?.isManga?.(book)) return null;
    const series = mangaModule.mangaContext(book, relations.books);
    if (!series) return null;
    // Chapitre en scan (choix de la lectrice, 20 déc.) : le chapitre suivant s'ouvre tout de suite, sans écran de fin (3b) ;
    // après le dernier chapitre qu'elle a, l'écran propose d'ajouter la suite (3d).
    if (mangaModule.isScanChapter?.(book)) {
      const n = mangaModule.chapterOf(book);
      const heading = `Chapitre ${n} terminé`;
      const next = series.chapters.find(other => other.id !== book.id && mangaModule.chapterOf(other) > n) || null;
      const following = next ? mangaModule.chapterOf(next) : 0;
      // Un trou dans la série : l'écran de fin le dit, pour ne pas sauter un chapitre sans le savoir.
      const from = Math.floor(n) + 1, to = Math.ceil(following) - 1;
      if (next && canOpenBookReader(next) && to >= from) return {heading,
        text:from === to ? `Il te manque le chapitre ${from}. Le suivant que tu as est le ${following}.` : `Il te manque les chapitres ${from} à ${to}. Le suivant que tu as est le ${following}.`,
        label:`Lire le chapitre ${following} quand même`, action:() => readNext(next, {chapterIntro:true})};
      if (next && canOpenBookReader(next)) return {heading, auto:true, action:() => readNext(next, {chapterIntro:true})};
      if (next) return {heading, text:`Le chapitre ${mangaModule.chapterOf(next)} est dans ta bibliothèque, sans son fichier.`,
        label:`Ajouter le fichier du chapitre ${mangaModule.chapterOf(next)}`, action:relations.addFile ? () => relations.addFile(next) : null};
      return {heading, text:'C’est le dernier chapitre que tu as. Tu veux ajouter la suite ?', more:true,
        label:'Ajouter des chapitres', action:relations.addBook ? () => relations.addBook() : null};
    }
    const number = wholeVolume(book.volume);
    if (!number) return {heading:'Livre terminé', text:[book.title,book.author].filter(Boolean).join(' · ')};
    const heading = `Tome ${number} terminé`;
    const following = number + 1;
    const next = series.numbered.find(other => other.id !== book.id && wholeVolume(other.volume) === following) || null;
    if (next && canOpenBookReader(next)) return {heading, text:'Tu lis la suite ?', next, number, label:`Lire le tome ${following}`, action:() => readNext(next)};
    if (next) return {heading, text:`Le tome ${following} est dans ta bibliothèque, sans son fichier.`,
      label:`Ajouter le fichier du tome ${following}`, action:relations.addFile ? () => relations.addFile(next) : null};
    if (number < series.total) return {heading, text:`Le tome ${following} n’est pas encore dans ta bibliothèque.`,
      label:`Ajouter le tome ${following}`, action:relations.addBook ? () => relations.addBook() : null};
    const allRead = series.numbered.every(other => other.id === book.id || ['Terminé','Lu'].includes(other.status));
    if (allRead && series.numbered.length >= series.total) return {heading:'Série terminée',
      text:series.total > 1 ? `Tu as lu les ${series.total} tomes de ${series.name}.` : `Tu as lu toute la série ${series.name}.`,
      label:'Remplir la fin de lecture de la série', action:async () => {
        if (!await markFinished() || scope.signal.aborted) return;
        showBookDetails();
        editPal({finishing:true});
      }};
    return {heading, text:'C’était le dernier tome de la série.'};
  }
  // Roman d'une saga : le livre qui suit dans l'ordre de lecture, s'il s'ouvre dans la liseuse.
  function sagaNext() {
    const {number, volumes} = sagaVolumes();
    if (!Number.isFinite(number)) return null;
    const next = volumes.find(volume => volume.number > number)?.book;
    return next && canOpenBookReader(next) ? next : null;
  }
  function nextLabel(next) {
    const place = sagaPlace(next);
    const label = sagaPlaceLabel(next);
    return (place === 'tome' || place === 'intermediaire') && label ? 'Lire le ' + label.charAt(0).toLowerCase() + label.slice(1) : 'Lire la suite';
  }
  function finishBook(again = false) {
    if (finished && !again || visit?.held) return;
    finished = true;
    if (!again) recordPosition(true);
    annotations.closeForReading();
    const ending = mangaEnding();
    // Chapitre suivant : il s'ouvre à la place de l'écran de fin ; s'il ne peut pas s'ouvrir, l'écran de fin s'affiche.
    if (ending?.auto && !again) {
      void ending.action().then(opened => { if (!opened && !scope.signal.aborted && finished) finishBook(true); });
      return;
    }
    const cover = q('[data-reader-end-cover]');
    const pair = q('[data-reader-end-pair]');
    // Les deux couvertures : le tome lu, grisé et coché, puis le tome suivant en grand.
    const paired = Boolean(ending?.next && book.coverData && ending.next.coverData) || Boolean(ending?.more && book.coverData);
    pair.hidden = !paired;
    const plus = q('[data-reader-end-more]');
    if (plus) plus.hidden = !ending?.more;
    if (paired) {
      const done = q('[data-reader-end-done]');
      const following = q('[data-reader-end-next]');
      done.src = book.coverData;
      done.alt = ending.more ? `Chapitre ${book.scanChapter}, lu` : `Tome ${ending.number}, lu`;
      following.hidden = Boolean(ending.more);
      if (!ending.more) {
        following.src = ending.next.coverData;
        following.alt = `Tome ${ending.number + 1}`;
      }
    }
    cover.hidden = paired || !book.coverData;
    if (!cover.hidden) cover.src = book.coverData;
    setText('[data-reader-end-heading]', ending ? ending.heading : 'Livre terminé');
    setText('[data-reader-end-title]', ending ? ending.text : [book.title,book.author].filter(Boolean).join(' · '));
    let nextText = '';
    if (ending) {
      // Comme tout livre, le tome est déjà passé en « Lu » à la dernière page (recordPosition) : pas de fin de lecture à remplir.
      fillButton.hidden = true;
      nextAction = ending.action || null;
      nextText = ending.label || '';
      nextButton.classList.remove('fin-contour');
      endActions.hidden = false;
    } else {
      // Proposer la fin de lecture tant que la note ou l’histoire du tome manque, et le tome suivant d'une saga.
      const needsSheet = !(book.rating && hasTomeRecap(window.readTomeRecap?.(book)));
      const next = sagaNext();
      fillButton.hidden = !needsSheet;
      nextAction = next ? () => readNext(next) : null;
      nextText = next ? nextLabel(next) : '';
      nextButton.classList.toggle('fin-contour', needsSheet);
      endActions.hidden = !needsSheet && !next;
    }
    nextButton.hidden = !nextAction;
    nextButton.textContent = nextAction ? nextText : '';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    reader.setAttribute('data-finished','');
    endPage.hidden = false;
    if (!reduced && viewport.animate) {
      motion = viewport.animate([{transform:'perspective(1400px) rotateY(0deg)'},{transform:'perspective(1400px) rotateY(-93deg)'}],
        {duration:850,easing:'cubic-bezier(.43,0,.25,1)'});
      motion.onfinish = () => {if (finished) viewport.hidden = true;};
    } else viewport.hidden = true;
    focus(endPage);
  }
  function showLastLeaf() {
    const wasFinished = finished;
    finished = false;
    reader.removeAttribute('data-finished');
    endPage.hidden = true;
    viewport.hidden = false;
    if (webtoon && wasFinished) {webtoon.back();webtoon.focus();}
    resizePages();
  }
  bindPageTurns(endPage,scope.signal,() => finished,turn);

  let fullscreenPending = false;
  function requestReaderFullscreen(event) {
    if (event && (!event.isTrusted || event.target.closest('[data-reader-exit],input,textarea,select,[contenteditable]'))) return;
    if (!reader.hasAttribute('data-immersive') || fullscreenPending || document.fullscreenElement ||
        !document.fullscreenEnabled || !reader.requestFullscreen || navigator.userActivation?.isActive === false) return;
    fullscreenPending = true;
    reader.requestFullscreen({navigationUI:'hide'}).then(() => {
      if (!reader.hasAttribute('data-immersive') && document.fullscreenElement === reader) return document.exitFullscreen();
    }).catch(() => {}).finally(() => { fullscreenPending = false; });
  }
  function enterReading() {
    reader.setAttribute('data-immersive','');
    requestReaderFullscreen();
  }
  function leaveFullscreen() {
    reader.removeAttribute('data-immersive');
    if (document.fullscreenElement === reader) document.exitFullscreen().catch(() => {});
  }
  on(reader,'click',requestReaderFullscreen);
  // Bouton « fiche du livre » de la liseuse (variante D choisie par Eli) : couverture et titre, à côté du chevron.
  const readerBook = q('[data-reader-book]');
  function labelReaderBook() {
    const cover = q('[data-reader-book-cover]');
    cover.hidden = !book.coverData;
    if (book.coverData && cover.src !== book.coverData) cover.src = book.coverData;
    q('[data-reader-book-placeholder]').hidden = Boolean(book.coverData);
    q('[data-reader-book-title]').textContent = book.title || 'Fiche du livre';
    readerBook.setAttribute('aria-label','Ouvrir la fiche du livre · ' + (book.title || ''));
  }
  labelReaderBook();
  on(readerBook,'click',() => {
    if (explorerMode) closeExplorer();
    showBookDetails();
  });
  on(readerExit,'click',() => {
    if (explorerMode) {closeExplorer();focus(webtoon?.element || viewport);}
    else closeReader();
  });
  // La voix dans la liseuse : le casque, le petit lecteur, le texte qui s'éclaire (ecouter-liseuse.js).
  const spoken = globalThis.ElpEcouterLiseuse?.mount({reader, surface: q('[data-reader-surface]'), content, book, on, signal: scope.signal,
    state() {
      if (mode !== 'reader' || !pages || !readyToRead || explorerMode || finished || webtoon) return null;
      const at = pager.anchor(), whole = annotations.textLength?.() || 0;
      return {index, unit: unit(), part: at.part || 0, percent: shownPlace?.percent, start: at.offset || 0, end: pager.number + 1 >= pager.count ? Infinity : pager.done * whole};
    },
    async go(section, place) {
      if (!pages || !(section >= 0 && section < pages.count)) return;
      if (explorerMode) closeExplorer();
      if (visit) endVisit();
      if (section === index && readyToRead) { pager.measure(unit(), place); recordPosition(false); return; }
      index = section;
      await drawPage(false, place);
    },
    show(offset) {
      const before = pager.number;
      pager.measure(unit(), {offset});
      if (pager.number !== before) { recordPosition(false); slide(pager.number > before ? 1 : -1); }
    }}) || null;
  const initializingAnnotations = annotations.initialize();
  refreshIcons();

  // Fin de l'histoire d'un roman (en poids de sections) : après le dernier chapitre ou l'épilogue,
  // les remerciements, la biographie ou l'extrait du livre suivant ne comptent pas dans le temps restant.
  let storyEndOf = null, storyEndValue = 0;
  function storyEnd() {
    if (storyEndOf === pages) return storyEndValue;
    storyEndOf = pages;
    storyEndValue = pages.totalWeight;
    const info = Array.isArray(pages.sectionInfo) ? pages.sectionInfo : [];
    const extra = /^(?:extrait|excerpt|bonus|sneak peek|[àa] para[iî]tre|d[ée]couvrez|du m[eê]me auteur|de la m[eê]me autrice)/iu;
    const told = /^(?:prologue|[ée]pilogue|interlude)/iu;
    let last = -1;
    info.forEach((item, n) => {
      const label = String(item?.label || '');
      if (!item?.cover && !extra.test(label) && (item?.kind === 'body' || told.test(label))) last = n;
    });
    if (last >= 0) storyEndValue = pages.before[last] + (pages.weights?.[last] || 1);
    return storyEndValue;
  }
  const isMangaBook = () => mangaModule ? mangaModule.isManga(book) : /^(?:cbz|cbr)$/i.test(String(book.format || ''));
  function recordPosition(record,keepAnchor = false,forward = false) {
    if (!keepAnchor) {
      latestAnchor = pager.anchor();
      anchorLayout = {width:viewport.clientWidth,height:viewport.clientHeight,count:pager.count};
    }
    const currentWeight = pages.weights?.[index] || 1;
    const total = pages.totalWeight;
    const done = (pages.before[index] + currentWeight * pager.done) / total;
    const last = index === pages.count-1 && pager.number === pager.count-1;
    const percent = finished ? 100 : Math.min(99,Math.max(0,Math.round(done*100)));
    let sampledWeight = 0, sampledWords = 0;
    for (const [i,words] of readCounts) {
      sampledWeight += pages.weights?.[i] || 1;
      sampledWords += words;
    }
    const wordsPerWeight = sampledWords ? sampledWords/sampledWeight : unit() === 'page' ? 250 : .14;
    const bookWords = unit() === 'chapter' ? total : total*wordsPerWeight;
    let location = pages.label+' '+(index+1)+'/'+pages.count;
    let chapterNumber = null;
    const info = pages.sectionInfo?.[index];
    if (info?.kind === 'matter' || (info && !pages.tocChapters.length)) {
      location = info.label || 'Page du livre';
    } else if (unit() === 'chapter' && pages.tocChapters?.length) {
      const left = viewport.getBoundingClientRect().left;
      const candidate = visibleChapters.filter(item => item.element.getBoundingClientRect().left < left+viewport.clientWidth-1).at(-1);
      const chapter = candidate?.chapter || pages.tocChapters.filter(item => item.position < index).at(-1);
      if (chapter) {
        location = chapter.displayLabel;
        chapterNumber = chapter.printedNumber || null;
        if (chapter !== currentChapter) {
          annotations.setChapter({key:chapter.noteKey,position:chapter.position,label:location,offset:candidate?.offset || 0});
          setText('[data-chapter-title]',location);
          currentChapter = chapter;
        }
      } else location = pages.chapterTitles[index] || 'Ouverture du livre';
    } else if (unit() === 'page') {
      const chapter = pages.outline?.find(item => index >= item.position);
      chapterNumber = chapter?.number || Number(book.scanChapter) || null;
    }
    const leaf = previewPages[currentPreview()];
    const numbered = pages.printedTotal && /^\d+$/.test(leaf?.number);
    // Temps restant (choix de la lectrice, 16 décembre) : un rythme pour les romans (mots), un pour les mangas (pages)
    // et un pour les webtoons (longueur de bande) ; pour un roman, il s'arrête à la fin de l'histoire.
    const paceKind = pages.webtoon ? 'webtoon' : unit() === 'page' && isMangaBook() ? 'manga' : 'roman';
    let paceAt, paceLeft;
    if (paceKind === 'webtoon') {
      const span = pager.span?.();
      paceAt = span ? span.passed : NaN;
      paceLeft = span ? span.total - span.passed : NaN;
    } else if (paceKind === 'manga') {
      paceAt = done * pages.count;
      paceLeft = Math.max(0, (1-done) * pages.count);
    } else {
      paceAt = done * bookWords;
      paceLeft = Math.max(0, (storyEnd() - done * total) * bookWords / total);
    }
    if (info?.cover || info?.kind === 'matter' || info?.plate) readingPace.pause();
    // Webtoon : une mesure à chaque arrêt de la bande, quand elle a avancé.
    else if (paceKind === 'webtoon') { if (record) readingPace.observe('webtoon', paceAt, true); }
    else readingPace.observe(paceKind, paceAt, forward);
    const progressLocation = info?.cover ? 'Couverture'
      : numbered ? 'Page '+leaf.number+' sur '+pages.printedTotal
      : pages.webtoon ? pages.outline?.find(item => index >= item.position)?.label || ''
      : unit() === 'page' ? [chapterNumber && 'Chapitre '+chapterNumber,'Page '+(index+1)+' sur '+pages.count].filter(Boolean).join(' · ') : location;
    const minutes = readingPace.remaining(paceKind, paceLeft);
    const ended = last || (paceKind === 'roman' && !(paceLeft > 0));
    const duration = ended ? (paceKind === 'roman' ? 'Fin du livre' : Number(book.scanChapter) > 0 ? 'Fin du chapitre' : 'Fin du tome') : minutes === null ? 'J’apprends ton rythme'
      : 'Encore env. '+formatRemainingReadingTime(minutes);
    const label = [progressLocation, duration].filter(Boolean).join(' · ');
    const shownPercent = percent;
    setText('[data-reader-percent]',shownPercent+' %');
    if (!explorerMode) showProgressSlider();
    // Revenue à sa page en tournant les pages : la visite est finie.
    if (visit?.behind && (index > visit.index || index === visit.index && pager.number >= visit.leaf)) endVisit();
    setText('[data-reader-progress]',label);
    chrome.style.setProperty('--progress',shownPercent+'%');
    chrome.hidden = false;
    shownPlace = {value:index+1, percent};
    if (!record || !trackReading || !moved || visit?.held) return;
    // Pendant que la voix parle, c'est elle qui garde sa place (lecteur-audio.js).
    if (spoken?.speaking()) return;
    const readingPosition = {unit:unit(),value:index+1,...latestAnchor,percent,page:numbered ? Number(leaf.number) : unit()==='page' ? index+1 : null,chapter:chapterNumber};
    const now = new Date();
    knownReading = now.getTime();
    ownReadings.add(knownReading);
    const completed = finished;
    const pending = (readerPositionSaves.get(book) || Promise.resolve()).then(async () => {
      const changes = {readingPosition, lastReadingAt:now.getTime()};
      const before = rereading && book.status === 'Terminé' ? firstReading() : null;
      if (book.status !== 'Terminé' || before) {
        if (book.status !== 'En cours') Object.assign(changes,readingStatusChange(book,'En cours',now),{readingPosition});
        if (!book.readingStart && book.status !== 'En cours') {
          changes.readingStart = {day:String(now.getDate()),month:String(now.getMonth()+1),year:String(now.getFullYear())};
        }
        changes.progress = percent;
        if (chapterNumber !== null) changes.chapter = chapterNumber;
        if (completed) Object.assign(changes,readingStatusChange({...book,status:'En cours'},'Terminé',now));
      }
      if (!await save(changes)) return;
      if (before) {rereading = false;finishSave = null;offerRereadUndo(before);}
      if (mode === 'book') render();
    });
    readerPositionSaves.set(book,pending);
  }
  const firstReading = () => Object.fromEntries(['status','readingHistory','readingStart','readingEnd','finishedAt','finishDateUnknown',
    'readingPosition','progress','chapter','listening'].map(name => [name,structuredClone(book[name] ?? null)]));
  // Ouvert juste pour retrouver un passage : « Annuler » rend le livre lu, comme avant.
  function offerRereadUndo(before) {
    if (mode !== 'reader') return;
    q('.liseuse-reprise')?.remove();
    const bar = document.createElement('div');
    bar.className = 'liseuse-reprise';
    bar.setAttribute('role','status');
    const text = document.createElement('span');
    text.textContent = 'Nouvelle lecture commencée';
    const undo = document.createElement('button');
    undo.type = 'button'; undo.textContent = 'Annuler';
    const close = document.createElement('button');
    close.type = 'button'; close.className = 'est-fermer'; close.setAttribute('aria-label','Fermer'); close.textContent = '×';
    on(undo,'click',() => {
      bar.remove();
      readerPositionSaves.set(book,(readerPositionSaves.get(book) || Promise.resolve()).then(() => save({...before,updatedAt:Date.now()})));
      focus(webtoon?.element || viewport);
    });
    on(close,'click',() => {bar.remove();focus(webtoon?.element || viewport);});
    bar.append(text,undo,close);
    reader.append(bar);
    requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add('is-on')));
    setTimeout(() => {bar.classList.remove('is-on');setTimeout(() => bar.remove(),400);},8000);
  }
  function slide(delta) {
    motion?.cancel();
    if (!delta || !viewport.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Move only the clipped leaf. Moving the column strip also exposes neighbouring leaves.
    const distance = 16*Math.sign(delta);
    motion = viewport.animate([{transform:'translateX('+distance+'px)'},{transform:'translateX(0)'}],{duration:180});
    motion.onfinish = () => annotations.resize();
  }
  function turn(delta) {
    if (!pages || explorerMode) return;
    if (pageFailed) {
      const next = index + delta;
      if (next >= 0 && next < pages.count) {trackReading = moved = turnedHere = true;index = next;void drawPage(true,{last:delta<0},delta);}
      return;
    }
    if (!readyToRead) return;
    trackReading = moved = turnedHere = true;
    spoken?.turned();
    // Un deuxième toucher sur la dernière page laisse l'écran de fin finir d'arriver.
    if (finished) {if (delta < 0) {motion?.cancel();showLastLeaf();}return;}
    motion?.cancel();
    if (visit) followVisit();
    if (webtoon) {webtoon.screens(delta);return;}
    const dest = pager.number + delta;
    if (dest >= 0 && dest < pager.count) {
      pager.show(dest);
      recordPosition(true,false,delta === 1);
      slide(delta);
    } else if (index+delta >= 0 && index+delta < pages.count) {
      index += delta;
      void drawPage(true,{last:delta<0},delta);
    } else if (delta>0) finishBook();
  }
  const canTurn = () => !explorerMode && !tomeReminder?.open && (readyToRead || pageFailed) && annotations.allowTurn();
  bindPageTurns(surface,scope.signal,canTurn,turn);
  on(reader,'keydown',event => {
    if (event.defaultPrevented || !canTurn() || event.target.closest('input,select,textarea,button,a,[contenteditable=true]') || window.getSelection()?.toString()) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      turn(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  let turnedInGallery = false;
  function resizePages() {
    cancelAnimationFrame(layoutFrame);
    // Écran tourné pendant que la galerie est ouverte : la page se remet en place à sa fermeture.
    if (explorerMode) turnedInGallery = true;
    if (!readyToRead || finished || explorerMode) return;
    layoutFrame = requestAnimationFrame(() => {
      if (!readyToRead || finished || explorerMode) return;
      motion?.cancel();
      pager.measure(unit(),latestAnchor,anchorLayout);
      recordPosition(false,true);
    });
  }
  let previousSize = '';
  const observer = new ResizeObserver(() => {
    const size = viewport.clientWidth + '/' + viewport.clientHeight;
    if (size !== previousSize) {previousSize = size; resizePages();}
  });
  observer.observe(viewport);
  on(window,'resize',resizePages);
  scope.signal.addEventListener('abort',() => {observer.disconnect();cancelAnimationFrame(layoutFrame);},{once:true});
  on(content,'click',async event => {
    const link = event.target.closest('a[data-epub-section]');
    if (!link || !pages) return;
    event.preventDefault();
    const target = link.dataset.epubTarget;
    const section = Number(link.dataset.epubSection);
    if (!(section >= 0 && section < pages.count)) return;
    // Depuis le sommaire, elle va lire ; depuis un chapitre (note de bas de page), elle va voir.
    const look = pages.sectionInfo?.[index]?.kind === 'body';
    if (look) startVisit();
    moved = turnedHere = true;
    if (section !== index) {index = section;await drawPage(true);}
    if (!readyToRead) return;
    const node = target && content.querySelector('[data-epub-id="'+CSS.escape(target)+'"]');
    if (node) {
      const left = (node.closest('.reader-entete') || node).getClientRects()[0]?.left ?? viewport.getBoundingClientRect().left;
      const number = Math.floor((left-viewport.getBoundingClientRect().left+viewport.scrollLeft+1)/(viewport.clientWidth+32));
      pager.show(number);
    } else pager.show(0);
    recordPosition(true);
    if (look) showVisit();
  });
  function prepareOpenings(fragment,section,current) {
    visibleChapters = [];
    currentChapter = null;
    for (const chapter of section.sectionInfo[current].chapters) {
      const element = chapter.anchor ? markerIn(fragment,chapter.anchor) :
        fragment.querySelector('[data-chapter-heading]') || fragment.querySelector('.edition-sheet');
      if (element) visibleChapters.push({chapter,element:element.closest('.reader-entete') || element});
    }
  }
  async function drawPage(record=false,position={},direction=0) {
    const version = ++renderSequence;
    readyToRead = false;
    pageFailed = null;
    motion?.cancel();
    const section = pages;
    const current = index;
    if (section?.webtoon) {
      webtoon ??= startWebtoon();
      const part = Number(position.scroll);
      webtoon.go(current, Number.isFinite(part) ? part : position.last ? .999 : 0);
      if (!explorerMode) webtoon.focus();
      setText('[data-chapter-title]', section.outline.find(item => current >= item.position)?.label || '');
      chrome.hidden = false;
      readyToRead = true;
      recordPosition(record,false,direction === 1);
      return;
    }
    try {
      pageTask?.cancel();
      const result = await (section.label==='Page' ? bookDocument.bounded(section.read(current),30000) : section.read(current));
      if (renderSequence !== version) return;
      // The previous leaf stays on screen until the new one can be painted in its final theme and position.
      if (section.sectionInfo) {
        readingFonts ??= Promise.allSettled(['16px "Roman Lecture"','italic 16px "Roman Lecture"','700 16px "Roman Lecture"','30px "Titre Lecture"'].map(font => document.fonts?.load(font)));
        const images = Array.from(result.querySelectorAll('img'));
        await Promise.allSettled([readingFonts,...images.map(image => image.decode())]);
        if (version !== renderSequence) return;
        const opening = section.sectionInfo[current];
        // Un émoji ou un petit signe écrit au milieu d'une phrase reste dans sa ligne.
        for (const image of images) if (image.naturalWidth <= 130 && image.naturalHeight <= 64 && !image.closest('.reader-entete') && image.closest('p')?.textContent.trim()) image.dataset.readerSigne = '';
        await Promise.allSettled(images.filter(image => image.matches('.reader-entete [data-reader-dessin]') ||
          opening?.kind === 'body' && image.naturalWidth <= 420 && image.naturalHeight <= 160).map(image => adaptEpubDrawing(image)));
        if (version !== renderSequence) return;
        if (opening?.titlePage) {
          await adaptEpubPublisherMarks(result,viewport.clientWidth);
          if (version !== renderSequence) return;
        }
        if (opening && !opening.cover && (opening.titlePage || opening.plate || opening.kind === 'matter')) {
          await Promise.allSettled(images.map(image => adaptEpubScanPage(image)));
          if (version !== renderSequence) return;
        }
      }
      const info = section.sectionInfo?.[current];
      const label = info ? (info.label || section.chapterTitles[current] || 'Page du livre') : section.label+' '+(current+1);
      surface.dataset.pageKind = info?.plate ? 'plate' : info?.kind || 'pdf';
      // Manga en pages (CBZ, CBR) : la planche va jusqu'aux barres et aux bords (reader.css, « Bord à bord »).
      surface.toggleAttribute('data-planche', section.info?.type === 'CBZ' || section.info?.type === 'CBR');
      const chapter = unit() === 'chapter' ? {key:'note-chapter-'+(current+1),position:current,label:info?.label || section.chapterTitles[current] || label} :
        section.outline?.find(item => current >= item.position);
      content.dataset.flow = unit();
      content.lang = section.language || document.documentElement.lang || 'fr';
      viewport.scrollLeft = 0;
      if (unit() === 'chapter') {
        prepareOpenings(result,section,current);
        if (info.plate) {
          const img = result.querySelector('img');
          if (img) {img.classList.add('page-plate'); if (!img.alt) img.alt = label;}
        }
      }
      setText('[data-chapter-title]',chapter?.label || label);
      const pageWords = annotations.loadPage(result,{key:unit()+'-'+(current+1),position:current,count:section.count,label,chapter,unitLabel:section.label});
      for (const item of visibleChapters) {
        if (unit() !== 'chapter') break;
        const prefix = document.createRange();
        prefix.selectNodeContents(content);
        prefix.setEndBefore(item.element);
        item.offset = prefix.toString().length;
      }
      if (pageWords) readCounts.set(current,pageWords);
      chrome.hidden = false;
      const mark = position.marker && markerIn(content,position.marker);
      if (mark) {
        const prefix = document.createRange();
        prefix.selectNodeContents(content);
        prefix.setEndBefore(mark);
        position = {offset:prefix.toString().length};
      }
      pager.measure(unit(),position);
      readyToRead = true;
      recordPosition(record,false,direction === 1);
      spoken?.drawn();
      slide(direction);
      // Manga : la page d'après se prépare une fois celle-ci à l'écran.
      if (section.prepare) setTimeout(() => {if (pages === section && index === current) section.prepare(current + (direction < 0 ? -1 : 1));},120);
    } catch (error) {
      if (renderSequence !== version) return;
      annotations.clearPage();
      delete content.dataset.flow;
      chrome.hidden = false;
      // Un texte chiffré (livre protégé) donne aussi une TypeError : ce n'est pas la connexion.
      const garbled = /decode|decrypt|encrypt/i.test(error?.message || '');
      const away = !garbled && (!navigator.onLine || error instanceof TypeError || error?.name === 'TimeoutError' || error?.status >= 500 || error?.status === 0);
      pageFailed = {away, retry:() => drawPage(record,position,direction)};
      const box = document.createElement('div');
      box.className = 'page-manquante';
      const text = document.createElement('p');
      text.setAttribute('role','status');
      text.textContent = away ? 'La page n’est pas arrivée. Vérifie ta connexion.'  : garbled ? unreadable : /[éèàùç ]/.test(error?.message || '') && error.message.endsWith('.') ? error.message : 'Cette page est illisible.';
      const again = document.createElement('button');
      again.type = 'button'; again.className = 'ouv-reessayer'; again.textContent = 'Réessayer';
      again.addEventListener('click',() => void pageFailed?.retry());
      box.append(text,again);
      content.replaceChildren(box);
    }
  }
  on(window,'online',() => {if (pageFailed?.away && !explorerMode) void pageFailed.retry();});
  // Webtoon : CBR ou CBZ dont les images sont de longues bandes (plus de 2,2 fois plus hautes que larges).
  // Le choix est gardé avec la fiche (webtoon: false, ou les proportions des images déjà vues).
  async function prepareWebtoon(section) {
    if (!section.image || !section.names || section.count < 3 || book.webtoon === false) return;
    let ratios = Array.isArray(book.webtoon?.ratios) && book.webtoon.ratios.length === section.count
      ? book.webtoon.ratios.map(value => Number(value) / 1000 || 0) : null;
    if (!ratios) {
      const probe = [1,2,3].filter(n => n < section.count);
      const found = await Promise.all(probe.map(async n => {
        // Les dimensions sont au début de l'image : la page entière n'est lue que si ce début ne suffit pas.
        const head = await Promise.resolve(section.head?.(n)).catch(() => null);
        const info = head && engine.imageSpec(head) || engine.imageSpec(await webtoonBytes.get(section, n));
        return info ? info.height / info.width : 0;
      }));
      if (found.filter(ratio => ratio >= 2.2).length < Math.min(2, probe.length)) {
        void save({webtoon:false});
        return;
      }
      ratios = Array(section.count).fill(0);
      probe.forEach((n, i) => ratios[n] = found[i]);
    }
    // Chapitres d'après les noms des images : « chap_157_p_01.jpg » → Chapitre 157 ; le chapitre 0 est le prologue.
    const outline = [];
    section.names.forEach((name, position) => {
      const found = /(?:^|[\\/_\s-])(?:chap(?:itre|ter)?|ch|c)[\s._-]*0*(\d{1,4})(?!\d)/i.exec(name.replace(/\.[^.\\/]+$/, ''));
      if (!found) return;
      const number = Number(found[1]);
      if (outline.at(-1)?.number === number) return;
      outline.push({key:'note-webtoon-chapter-'+number, position, number:number || null, label:number ? 'Chapitre '+number : 'Prologue'});
    });
    section.outline = outline.reverse();
    section.webtoon = true;
    section.webtoonRatios = ratios;
    section.preview = n => bookDocument.bounded(webtoonThumbnail(section, n), 60000);
  }
  // Miniature d'une bande : le haut de l'image, en 3 sur 4.
  async function webtoonThumbnail(section, n) {
    const bytes = await webtoonBytes.get(section, n);
    const info = engine.imageSpec(bytes);
    if (!info) throw Error('Cette image du tome est illisible.');
    const url = URL.createObjectURL(new Blob([bytes], {type:info.mime}));
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const height = Math.min(info.height, Math.round(info.width * 4 / 3));
      const canvas = document.createElement('canvas');
      canvas.height = 240;
      canvas.width = Math.max(1, Math.round(info.width * 240 / height));
      canvas.getContext('2d').drawImage(image, 0, 0, info.width, height, 0, 0, canvas.width, canvas.height);
      return canvas;
    } finally { URL.revokeObjectURL(url); }
  }
  function startWebtoon() {
    const section = pages;
    const livre = reader.querySelector('.livre');
    let live = 0;
    const labels = Array.from({length:section.count}, (_, n) => section.outline.find(item => n >= item.position)?.label || '');
    const view = createReaderWebtoon({
      livre, count:section.count, ratios:section.webtoonRatios, labels,
      load:n => webtoonBytes.get(section, n),
      spec:bytes => engine.imageSpec(bytes),
      onMove:(n, part, user) => {
        if (pages !== section) return;
        if (user) trackReading = moved = turnedHere = true;
        const changed = n !== index;
        index = n;
        if (changed) setText('[data-chapter-title]', labels[n]);
        // Repère et pourcentage à l'écran, au plus quatre fois par seconde.
        if (changed || performance.now() - live > 250) { live = performance.now(); recordPosition(false); }
      },
      onSettle:() => { if (pages === section && readyToRead && !finished) { if (visit) followVisit(); recordPosition(true); } },
      onEnd:() => { if (pages === section && readyToRead && !explorerMode) finishBook(); },
      onTap:() => livre.toggleAttribute('data-webtoon-barres'),
      onRatios:ratios => {
        if (pages === section) void save({webtoon:{ratios:ratios.map(value => Math.round(value * 1000))}});
      },
      signal:scope.signal,
    });
    pager = view;
    return view;
  }
  async function pdfChapters(pdf) {
    try {
      const outline = await pdf.getOutline();
      const chapters = [];
      const pending = [...outline || []].reverse();
      const indexed = new Map();
      for (let visited=0;pending.length && visited<1000;visited++) {
        const item = pending.pop();
        pending.push(...(item.items || []).slice().reverse());
        try {
          const label = item.title?.trim().slice(0,180);
          if (!label) continue;
          const destination = typeof item.dest === 'string' ? await pdf.getDestination(item.dest) : item.dest;
          if (!Array.isArray(destination) || destination[0] == null) continue;
          const position = Number.isInteger(destination[0]) ? destination[0] : await pdf.getPageIndex(destination[0]);
          if (position < 0 || position >= pdf.numPages) continue;
          const number = label.match(/^(?:chapitre|chapter|cap[ií]tulo|capitolo|kapitel)\s+([0-9]+[a-z]?|[ivxlcdm]+)(?=$|[\s.:–—-])/iu)?.[1];
          const existing = indexed.get(position);
          if (!existing || (number && !existing.number)) indexed.set(position,{key:'note-pdf-chapter-'+position,label,position,number});
        } catch { /* An invalid bookmark should not discard the other destinations. */ }
      }
      chapters.push(...indexed.values());
      return chapters.sort((a,b) => b.position-a.position);
    } catch { return []; }
  }

  let reminderFocus = true;
  function closeTomeReminder(restoreFocus = true) {
    if (!tomeReminder) return;
    reminderFocus = restoreFocus;
    tomeReminder.close(!restoreFocus);
  }
  function afterTomeReminder() {
    tomeReminder = undefined;
    if (!reminderFocus || scope.signal.aborted) {reminderFocus = true; return;}
    if (mode === 'reader') focus(reminderOpener?.isConnected && !reminderOpener.hidden ? reminderOpener : reader);
    else if (mode === 'book' && recapLink.isConnected) focus(recapLink);
  }

  // Le livre à se remémorer : pour un tome, le dernier lu avant lui dans l’ordre de lecture ;
  // pour une préquelle, un spin-off, une nouvelle ou un hors-série, le dernier lu de la saga d’origine.
  function previousRecap() {
    if (typeof window.readTomeRecap !== 'function') return null;
    // Pas de rappel « Précédemment… » pour les mangas (choix de la lectrice, 15 déc.).
    if (mangaModule?.isManga(book)) return null;
    const {number, volumes} = sagaVolumes();
    const withRecap = volumes.filter(volume => volume.book.status === 'Terminé')
      .map(volume => ({...volume, recap:window.readTomeRecap(volume.book)}))
      .filter(({recap}) => hasTomeRecap(recap));
    const place = sagaPlace(book);
    const finishedAt = other => Number(other.finishedAt) || 0;
    const previous = isSagaOrigin(book) || place === 'tome' || place === 'intermediaire'
      ? withRecap.filter(volume => volume.number < number).at(-1)
      : withRecap.sort((a, b) => finishedAt(b.book) - finishedAt(a.book) || b.number - a.number)[0];
    if (!previous) return null;
    const label = isSagaOrigin(previous.book) ? 'Livre d’origine' : sagaPlaceLabel(previous.book) || 'Tome';
    const sourcePlace = sagaPlace(previous.book);
    const of = !isSagaOrigin(previous.book) && (sourcePlace === 'prequelle' || sourcePlace === 'nouvelle') ? 'de la ' + label.toLowerCase() : 'du ' + label.toLowerCase();
    return {...previous, label, of, current:beforeSagaPlace(book)};
  }

  let reminderOpener;
  function openTomeReminder(opener) {
    const previous = previousRecap();
    if (!previous || tomeReminder || typeof window.openTomeReminder !== 'function') return false;
    reminderOpener = opener;
    const inReader = mode === 'reader';
    tomeReminder = window.openTomeReminder({
      parent: inReader ? reader : root,
      source: previous.book, recap: previous.recap, label: previous.label,
      continueLabel: inReader ? 'Continuer' : 'Fermer',
      onClose: afterTomeReminder,
    });
    return true;
  }

  function showPreviousTome() {
    if (book.tomeReminderSeen === true) return;
    if (!openTomeReminder()) return;
    book.tomeReminderSeen = true;
    void save({tomeReminderSeen: true});
  }

  // Page d'ouverture (choix de la lectrice, 15 déc.) : la couverture se colore du bas vers le haut pendant le
  // téléchargement, une phrase, une barre ronde avec le pourcentage qui suit, la taille et le temps restant,
  // puis la couverture « s'ouvre » quand la première page est prête.
  let openingView = null;
  // Les bibliothèques qui lisent les fichiers parlent anglais (« Corrupted zip… ») : une phrase claire à la place.
  // Les messages de l'app sont en français et finissent par un point.
  const unreadable = 'Ce fichier est abîmé ou protégé, il ne peut pas s’ouvrir ici. Essaie avec une autre copie du livre.';
  function openingMessage(error) {
    const message = String(error?.message || '');
    if (/[éèêàùç’œ]|\b(?:le|la|les|un|une|ton|ce|cette|pas|dans)\b/i.test(message) && /[.!]$/.test(message)) return message;
    if (!message || error?.name === 'TypeError' && /fetch|network/i.test(message)) return 'Ce livre ne s’ouvre pas pour le moment.';
    return unreadable;
  }
  const relinkDrive = () => storage.drive?.relink?.() ?? Promise.resolve(false);
  function dropOpening() { openingView?.remove(); openingView = null; }
  function openingScreen(retry) {
    dropOpening();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = document.createElement('div');
    root.className = 'ouverture';
    root.hidden = true;
    root.setAttribute('role', 'status');
    const cover = document.createElement('div');
    cover.className = 'ouv-couverture';
    if (book.coverData) {
      const image = document.createElement('img');
      image.src = book.coverData; image.alt = ''; image.decoding = 'async';
      cover.append(image);
    } else {
      const own = document.createElement('div');
      own.className = 'ouv-maison';
      const star = document.createElement('span'); star.textContent = '✦'; star.setAttribute('aria-hidden', 'true');
      const title = document.createElement('span'); title.textContent = book.title || '';
      own.append(star, title);
      cover.append(own);
    }
    const veil = document.createElement('span');
    veil.className = 'ouv-voile';
    cover.append(veil);
    const phrase = document.createElement('p');
    phrase.className = 'ouv-phrase';
    const bar = document.createElement('div');
    bar.className = 'ouv-barre';
    bar.innerHTML = '<span class="ouv-pct"></span><span class="ouv-piste"><span class="ouv-plein"></span></span>';
    const infos = document.createElement('p');
    infos.className = 'ouv-infos';
    const again = document.createElement('button');
    again.type = 'button'; again.className = 'ouv-reessayer'; again.textContent = 'Réessayer'; again.hidden = true;
    root.append(cover, phrase, bar, infos, again);
    surface.append(root);
    const pct = bar.querySelector('.ouv-pct'), fill = bar.querySelector('.ouv-plein'), track = bar.querySelector('.ouv-piste');
    const mo = bytes => (bytes / 1e6).toLocaleString('fr-FR', {minimumFractionDigits:1, maximumFractionDigits:1});
    let phase = 'wait', loaded = 0, total = 0, started = 0, frame = 0, waiting = 0, done = false;
    function say(text, italic = true) {
      if (phrase.textContent === text) return;
      phrase.textContent = text;
      phrase.classList.toggle('ouv-erreur', !italic);
      if (!root.hidden && !reduced) phrase.animate([{opacity:0, transform:'translateY(4px)'}, {opacity:1, transform:'none'}],
        {duration:220, easing:'cubic-bezier(.23,1,.32,1)'});
    }
    function show() { if (root.hidden && !done) root.hidden = false; }
    function paint() {
      frame = 0;
      const p = total ? Math.min(1, loaded / total) : 0;
      const tracked = phase === 'load' || phase === 'index' || (phase !== 'wait' && started);
      bar.hidden = infos.hidden = !tracked;
      veil.style.clipPath = tracked ? `inset(0 0 ${Math.round(p * 100)}% 0)` : '';
      veil.hidden = !tracked;
      if (!tracked) return;
      fill.style.transform = `translateX(${(p - 1) * 100}%)`;
      pct.textContent = Math.round(p * 100) + ' %';
      const width = track.offsetWidth || 180, tag = pct.offsetWidth || 30;
      pct.style.transform = `translateX(${Math.round(Math.max(0, Math.min(width - tag, p * width - tag / 2)))}px)`;
      const parts = total && phase !== 'index' ? [mo(loaded) + ' sur ' + mo(total) + ' Mo'] : [];
      const elapsed = (performance.now() - started) / 1000;
      if (phase === 'load' && total && loaded > 0 && elapsed > 0.6) {
        const left = (total - loaded) / (loaded / elapsed);
        parts.push(left >= 90 ? 'encore ' + Math.ceil(left / 60) + ' min' : 'encore ' + Math.max(1, Math.ceil(left)) + ' s');
      }
      infos.textContent = parts.join(' · ');
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };
    waiting = setTimeout(() => { if (phase !== 'load') { say('Je prépare les pages…'); paint(); show(); } }, 300);
    openingView = {
      progress(received, size) {
        if (done) return;
        if (phase !== 'load') { phase = 'load'; started = performance.now(); say('Je récupère ton livre…'); }
        loaded = received; total = size || total;
        show(); schedule();
      },
      // CBR sans repérage gardé : l'app repère où commence chaque page dans le fichier.
      steps(part) {
        if (done) return;
        if (phase !== 'index') { phase = 'index'; started = performance.now(); say('Je repère les pages du tome…'); }
        loaded = part; total = 1;
        show(); schedule();
      },
      prepare() {
        if (done) return;
        if (phase === 'load') { loaded = total; phase = 'prep'; say('Je prépare les pages…'); schedule(); }
        else phase = 'prep';
      },
      // fix : l'action qui règle le problème (relier le Drive), avant de pouvoir réessayer.
      fail(message, canRetry = true, fix = null) {
        if (done) return;
        clearTimeout(waiting);
        phase = 'error';
        say(message, false);
        again.hidden = !canRetry;
        if (fix) {
          again.textContent = 'Relier mon Drive';
          again.onclick = async event => {
            event.stopImmediatePropagation();
            again.disabled = true;
            const opened = await fix().catch(() => false);
            again.disabled = false;
            again.onclick = null; again.textContent = 'Réessayer';
            again.addEventListener('click', retry);
            say(opened ? 'Une fois ton Drive relié, reviens ici et touche Réessayer.' : 'Le lien n’a pas pu s’ouvrir. Réessaie dans un moment.', false);
          };
        } else again.addEventListener('click', retry);
        paint(); show();
      },
      open() {
        if (done) return;
        done = true;
        clearTimeout(waiting); cancelAnimationFrame(frame);
        if (root.hidden || reduced || !root.animate) { root.remove(); if (openingView?.root === root) openingView = null; return; }
        const ease = 'cubic-bezier(.23,1,.32,1)';
        cover.animate([{transform:'scale(1)'}, {transform:'scale(1.3)'}], {duration:300, easing:ease, fill:'forwards'});
        for (const part of [phrase, bar, infos]) part.animate([{opacity:1}, {opacity:0}], {duration:140, easing:'ease-out', fill:'forwards'});
        const fade = root.animate([{opacity:1}, {opacity:0}], {duration:300, delay:60, easing:'ease-out', fill:'forwards'});
        fade.onfinish = fade.oncancel = () => { root.remove(); if (openingView?.root === root) openingView = null; };
      },
      remove() { done = true; clearTimeout(waiting); cancelAnimationFrame(frame); root.remove(); },
      root
    };
    return openingView;
  }
  // Attend le fichier : le délai ne compte que les moments où rien n'arrive.
  function receiveFile(screen) {
    const message = "L’ouverture a pris trop de temps. Réessaie avec une meilleure connexion.";
    let timer, fail;
    const quiet = () => { clearTimeout(timer); timer = setTimeout(() => fail(Object.assign(Error(message), {name:'TimeoutError'})), 30000); };
    const watchdog = new Promise((_, reject) => { fail = reject; });
    quiet();
    const file = storage.getDocument(book.id, {onProgress: (received, size) => { quiet(); screen.progress(received, size); }});
    return Promise.race([file, watchdog]).finally(() => clearTimeout(timer));
  }

  // Où ouvrir le livre : la page gardée par la liseuse, sinon la progression qu'elle a notée elle-même
  // (page imprimée, chapitre ou pourcentage) avant d'avoir le fichier. Rien n'est enregistré tant qu'elle ne tourne pas de page.
  let startOver = fromStart;
  // « Relire le livre » (choix de la lectrice, 22 déc.) : page 1, et la première page tournée commence une nouvelle lecture.
  // La lecture d'avant garde ses dates et sa note (readingHistory). Pas pour les mangas : leurs tomes restent « Lu ».
  let rereading = false;
  function openingPlace() {
    const saved = book.readingPosition || {}, journal = book.readingJournal || {};
    const tracked = Number.isFinite(saved.percent) || 'offset' in saved || 'leaf' in saved;
    if (saved.unit === unit() && (tracked || unit() === 'page' || book.status !== 'En cours')) return {index:Number(saved.value)-1, at:saved};
    if (book.status !== 'En cours') return {index:0};
    const noted = (name, legacy) => [saved[name], saved.unit === name ? saved.value : null, tracked ? null : journal[name], legacy]
      .map(value => value === '' || value == null ? NaN : Number(value)).find(value => value > 0) || 0;
    const page = noted('page'), chapter = noted('chapter',book.chapter), percent = Math.min(99,noted('percent',book.progress));
    const at = weight => {
      let n = pages.before.findLastIndex(before => before < weight);
      if (n < 0) n = 0;
      const part = Math.min(1,(weight-pages.before[n]) / (pages.weights?.[n] || 1));
      return {index:n, at:{part, scroll:part}};
    };
    const leaf = page && pages.printedTotal ? previewPages.find(item => Number(item.number) === page) : null;
    if (leaf) return {index:leaf.position, at:{marker:leaf.anchor}, said:'Repris à la page ' + page};
    const guess = percent ? {...at(pages.totalWeight * percent / 100), said:'Repris à ' + percent + ' %'} : null;
    const chapters = pages.tocChapters || pages.outline || [];
    const opening = chapter ? chapters.find(item => Number(item.printedNumber || item.number) === chapter) : null;
    if (opening) {
      // Le pourcentage est plus précis que le début du chapitre, s'il tombe bien dedans.
      const after = Math.min(...chapters.map(item => item.position).filter(position => position > opening.position),pages.count);
      return guess && guess.index >= opening.position && guess.index < after ? guess
        : {index:opening.position, at:{marker:opening.anchor}, said:'Repris au chapitre ' + chapter};
    }
    const total = Number(book.promesse?.pages || book.pages || book.pageCount) || 0;
    return guess || (page && total > page ? {...at(pages.totalWeight * page / total), said:'Repris vers la page ' + page} : {index:0});
  }

  async function openReader(forReading = true) {
    setPopup(false); setDelete(false); stopReader();
    if (!forReading) rereading = false;
    trackReading = forReading;
    moved = turnedHere = false;
    q('.liseuse-reprise')?.remove();
    q('.liseuse-retour')?.remove();
    const session = readerSession;
    const current = () => session === readerSession && !scope.signal.aborted;
    mode = 'reader'; render();
    enterReading();
    setText('[data-book-title]', book.title);
    setText('[data-chapter-title]', '');
    setText('[data-reader-progress]', '');
    chrome.hidden = false;
    readCounts.clear();
    q('[data-reader-content]').replaceChildren();
    const screen = openingScreen(() => openReader(forReading));
    window.scrollTo({top:0, behavior:'instant'});
    labelReaderExit();
    labelReminderButton();
    reader.tabIndex = -1;
    focus(reader);
    try {
      if (!canOpenBookReader(book)) throw Object.assign(Error('Ce livre papier n’a pas de fichier à ouvrir.'), {final:true});
      await Promise.all([initializingAnnotations,readerPositionSaves.get(book)]);
      if (!current()) return;
      // La page lue sur l'autre appareil arrive pendant que le fichier s'ouvre (2,5 s au plus, seulement si besoin).
      const [file] = await Promise.all([receiveFile(screen), forReading ? storage.freshen?.() : null]);
      if (!current()) return;
      if (!file) throw Error('Le fichier de ce livre est introuvable sur cet appareil.');
      screen.prepare();
      const header = await bookDocument.bounded(bookDocument.bytes(file, 0, Math.min(bookDocument.size(file), 1024)));
      if (!current()) return;
      const format = engine.formatOf(header, book.format);
      const trackPdf = task => { if (current()) pdfTask = task; else task.destroy().catch(() => {}); };
      // CBR : le repérage des pages est gardé avec la fiche ; s'il manque, l'app le refait (barre de progression).
      const rar = format === 'CBR' ? {index:book.rarIndex, onIndex:index => void save({rarIndex:index}),
        onProgress:part => {if (current()) screen.steps(part);}} : undefined;
      let section = await bookDocument.bounded(bookDocument.imagePages(file, format, header, engine, trackPdf, rar), rar ? 15*60*1000 : 20000);
      if (!current()) return;
      if (section && (format === 'CBZ' || format === 'CBR')) {
        await prepareWebtoon(section);
        if (!current()) return;
      }
      if (!section && format === 'EPUB') {
        section = {label:'Chapitre', ...await engine.openEpub(file,() => !current())};
      } else if (!section && format === 'PDF') {
        const pdf = await bookDocument.bounded(engine.fromPdf(file, trackPdf), 30000);
        const outline = await bookDocument.bounded(pdfChapters(pdf.document), 1800).catch(() => []);
        section = {count:pdf.document.numPages, label:'Page', outline,
          preview:n => engine.renderPage(pdf.document,n+1,240,task => {if (!current()) task.cancel();}),
          read:n => engine.renderPage(pdf.document,n+1,1600,task => {if (current()) pageTask=task; else task.cancel();},{
            TextLayer:pdf.TextLayer, titles:[pdf.title,book.title], authors:[pdf.author,book.author],
            outlineLabel:outline.find(chapter => chapter.position === n)?.label
          })};

      } else if (!section) throw Error('Ce format de livre est illisible.');
      if (!current()) return;
      section.before = [];
      section.totalWeight = 0;
      for (let n=0;n<section.count;n++) {
        section.before.push(section.totalWeight);
        section.totalWeight += section.weights?.[n] || 1;
      }
      pages = section;
      previewPages = pagesForExplorer();
      const track = q('[data-track-marks]');
      track.replaceChildren();
      for (let i=1;i<previewPages.length;i++) {
        if (!previewPages[i].group || previewPages[i].group===previewPages[i-1].group) continue;
        const mark=document.createElement('i');
        mark.className='trait-chap';
        if (pages.printedTotal && (!previewPages[i].number || !pages.sectionInfo?.[previewPages[i].position]?.chapters?.length)) continue;
        mark.style.left=(pages.printedTotal ? 100*Number(previewPages[i].number)/pages.printedTotal : 100*i/Math.max(1,previewPages.length-1))+'%';
        track.append(mark);
      }
      knownReading = Number(book.lastReadingAt) || 0;
      // La relecture vient d'être commencée sur l'autre appareil : la liseuse va à sa page.
      if (rereading && book.status !== 'Terminé') rereading = startOver = false;
      const voicePlace = forReading && spoken?.opening(), heard = Boolean(book.readingPosition?.voice) && !startOver && !voicePlace;
      const place = voicePlace || (startOver ? {index:0} : openingPlace());
      index = Math.max(0, Math.min(section.count - 1, Math.floor(place.index) || 0));
      await drawPage(forReading,place.at || {});
      if (current() && readyToRead) startOver = false;
      if (current()) screen.open();
      if (forReading && current() && readyToRead) spoken?.opened({heard: heard && !place.said && book.status === 'En cours'});
      if (place.said && forReading && current() && readyToRead) showFlag(place.said);
      if (forReading && current() && readyToRead && (rarOf(book)?.entries || []).at(-1)?.[0] === '#incomplet') showFlag('Il manque la fin de ce fichier', 4000);
      if (forReading && current() && readyToRead) showPreviousTome();
      if (chapterIntro && forReading && current() && Number(book.scanChapter) > 0) showChapterFlag();
    } catch (error) {
      if (!current()) return;
      if (error.name === 'TimeoutError') pdfTask?.destroy().catch(() => {});
      const locked = error.name === 'PasswordException';
      screen.fail(locked ? 'Ce PDF demande un mot de passe. Ouvre une copie déverrouillée pour le lire ici.' : openingMessage(error), !locked && !error.final, error.relink ? relinkDrive : null);
    }
  }
  // Aller voir une annotation, ou suivre une note du livre, ne change pas sa page (lot 4, 22 déc.) : rien n'est enregistré,
  // et « Revenir à ma page » la ramène. Au bout de six pages tournées, elle lit à partir de là : sa page redevient celle à l'écran.
  function startVisit() {
    if (visit) { visit.behind = false; return; }
    if (!pages || !readyToRead || finished || alreadyRead(book)) return;
    visit = {held:true, behind:false, turns:0, index, leaf:pager.number, percent:shownPlace?.percent ?? 0,
      place:{...latestAnchor}, layout:anchorLayout, moved, turnedHere, trackReading, bar:null};
  }
  function showVisit() {
    if (!visit) return;
    if (index === visit.index && pager.number === visit.leaf) { ({moved,turnedHere} = visit); endVisit(); return; }
    visit.behind = index < visit.index || index === visit.index && pager.number < visit.leaf;
    if (visit.bar) return;
    // Un rond en bas à gauche, au-dessus de la barre (choix de la lectrice, 22 déc.) : la flèche et le pourcentage de sa page.
    const bar = document.createElement('div');
    bar.className = 'liseuse-retour';
    bar.setAttribute('role','status');
    const back = document.createElement('button');
    back.type = 'button';
    const arrow = document.createElement('i');
    arrow.dataset.lucide = 'corner-up-left'; arrow.setAttribute('aria-hidden','true');
    back.append(arrow,visit.percent + '\u00a0%');
    back.setAttribute('aria-label','Revenir à ma page, ' + visit.percent + ' %');
    const stay = document.createElement('button');
    stay.type = 'button'; stay.className = 'est-fermer'; stay.setAttribute('aria-label','Continuer à lire ici'); stay.textContent = '×';
    on(back,'click',() => void leaveVisit());
    on(stay,'click',() => { endVisit(); if (pages && readyToRead) recordPosition(true,true); focus(webtoon?.element || viewport); });
    bar.append(back,stay);
    q('.pied').append(bar);
    visit.bar = bar;
    refreshIcons();
    requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add('is-on')));
  }
  function followVisit() {
    if (visit.held && ++visit.turns >= 6) visit.held = false;
  }
  function endVisit() {
    visit?.bar?.remove();
    visit = null;
  }
  async function leaveVisit() {
    const from = visit;
    if (!from || !pages) return;
    const saved = !from.held;
    endVisit();
    annotations.closeForReading();
    index = from.index;
    if (!saved) ({moved,turnedHere,trackReading} = from);
    await drawPage(saved,{...from.place});
    focus(webtoon?.element || viewport);
  }
  // Le même livre a été lu sur un autre appareil pendant que la liseuse était ouverte ici.
  // Aucune page tournée ici depuis : la liseuse va à cette page. Sinon, elle demande.
  function followOtherDevice() {
    const at = Number(book.lastReadingAt) || 0, place = book.readingPosition;
    if (globalThis.ElpLecteur?.id === book.id && (ElpLecteur.wanted || at === ElpLecteur.saved)) { knownReading = at; return; }
    if (mode !== 'reader' || !pages || !readyToRead || !trackReading || finished || visit || at === knownReading || ownReadings.has(at)) return;
    knownReading = at;
    const value = Number(place?.value);
    if (place?.unit !== unit() || !(value >= 1 && value <= pages.count)) return;
    if (value === shownPlace?.value && Number(place.percent) === shownPlace.percent) return;
    q('.liseuse-reprise')?.remove();
    if (turnedHere || explorerMode || !annotations.allowTurn()) offerPlace(place);
    else void goToPlace(place);
  }
  async function goToPlace(place) {
    if (explorerMode) closeExplorer();
    index = Number(place.value) - 1;
    await drawPage(false,place);
    if (readyToRead) showFlag('Ta page de l’autre appareil');
  }
  function offerPlace(place) {
    const bar = document.createElement('div');
    bar.className = 'liseuse-reprise';
    bar.setAttribute('role', 'status');
    const text = document.createElement('span');
    text.textContent = 'Ton autre appareil est à ' + (Number(place.percent) || 0) + ' %';
    const go = document.createElement('button');
    go.type = 'button'; go.textContent = 'Y aller';
    const stay = document.createElement('button');
    stay.type = 'button'; stay.className = 'est-fermer'; stay.setAttribute('aria-label', 'Rester à cette page'); stay.textContent = '×';
    // La page choisie devient sa page partout : elle est enregistrée comme une page tournée.
    on(go,'click',async () => { bar.remove(); moved = turnedHere = true; if (explorerMode) closeExplorer(); index = Number(place.value) - 1; await drawPage(true,place); focus(viewport); });
    on(stay,'click',() => { bar.remove(); moved = turnedHere = true; if (pages && readyToRead) recordPosition(true,true); focus(viewport); });
    bar.append(text,go,stay);
    reader.append(bar);
    requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add('is-on')));
  }
  on(document,'elp:bibliotheque-a-jour',followOtherDevice);
  on(document,'visibilitychange',() => { if (!document.hidden) turnedHere = false; });

  // « Chapitre 90 » passe en haut de la liseuse une seconde, quand le chapitre suivant vient de s'ouvrir (choix 3b).
  function showChapterFlag() {
    chapterIntro = false;
    showFlag('Chapitre ' + book.scanChapter);
  }
  const rarOf = item => item.format === 'CBR' ? item.rarIndex : null;
  function showFlag(label, time = 1600) {
    const flag = document.createElement('p');
    flag.className = 'liseuse-chapitre';
    flag.setAttribute('role', 'status');
    flag.textContent = label;
    reader.append(flag);
    requestAnimationFrame(() => requestAnimationFrame(() => flag.classList.add('is-on')));
    setTimeout(() => {
      flag.classList.remove('is-on');
      setTimeout(() => flag.remove(), 400);
    }, time);
  }
  function showBookDetails() {
    openedDirectly = false;
    stopReader();
    mode = 'book';
    render();
    q('[data-reader-content]').replaceChildren();
    focus(q('.ep-book-name'));
  }
  function labelReaderExit() {
    readerExit.setAttribute('aria-label',openedDirectly ? 'Quitter la liseuse' : 'Revenir à la fiche du livre');
  }
  function closeReader() {
    void Promise.resolve(readerPositionSaves.get(book)).then(() => storage.flushReading?.());
    if (openedDirectly) (returnToLibrary || home)();
    else {
      showBookDetails();
      if (!read.closest('[hidden]')) focus(read);
    }
  }
  const canReread = () => book.status === 'Terminé' && !(Number(book.scanChapter) > 0) && !isMangaBook();
  on(read, 'click', () => {
    if (alreadyRead(book)) {
      rereading = canReread();
      // Un tome de manga reste « Lu » : s'il est en train d'être relu, il reprend où elle s'est arrêtée.
      const stopped = Number(book.lastReadingAt) > (Number(book.finishedAt) || 0) && Number(book.readingPosition?.percent) < 100;
      startOver = rereading || !stopped;
    }
    void openReader();
  });
  on(carnet,'click',async () => {
    await openReader(false);
    if(mode==='reader' && readyToRead && !scope.signal.aborted) q('[data-fiche]').click();
  });
  on(document, 'keydown', event => {
    if (event.defaultPrevented || event.key !== 'Escape' || root.dataset.sidebarOpen === 'true') return;
    if (tomeReminder?.open) {event.preventDefault();tomeReminder.escape();return;}
    if (mode === 'reader' && explorerMode) {event.preventDefault();closeExplorer();focus(galleryButton);return;}
    if (mode === 'reader') {event.preventDefault();return;}
    if (!bubble.hidden) setDelete(false, true);
    else if (!popup.hidden) setPopup(false, true);
    else if (mode === 'note') returnToBook();
    else if (mode === 'tome') {event.preventDefault();tomeEditor?.back();}
  });
  setDelete(false);
  void releaseWatch.refresh().then(() => {
    if (!scope.signal.aborted && mode === 'book') renderRelatedBooks(true);
  });
  q('.ep-book-name').tabIndex = -1;
  if (startInReader) {
    // Le tome suivant est déjà lu : l'ouvrir à la page 1 et le lire, c'est le relire aussi.
    if (fromStart) rereading = canReread();
    void openReader();
  } else {
    render();
    window.scrollTo({top:0, behavior:'instant'});
    focus(q('.ep-book-name'));
  }
  return () => {
    carnet.remove(); scope.abort(); stopSheetTransition(); stopReader();
    closeTomeEditor();
    closeTomeReminder(false);
    root.removeAttribute('data-tablet-reading-sheet');
    readingSheet?.close();
    for (const button of [edit, trash, homeButton, create]) button.hidden = true;
    host.replaceChildren();
    delete host.dataset.bookId;
    host.removeAttribute('data-detail-loading');
    root.removeAttribute('data-book-reading');
  };
}
