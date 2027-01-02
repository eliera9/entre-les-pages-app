// « Ajouter un livre », mode Manga (validé avec la lectrice le 15 décembre, doc projet claude/fiche-manga.md) :
// plusieurs tomes d'une série choisis d'un coup, « Voici ta série » avec sa frise, le statut (curseur pour En cours),
// puis le formulaire des romans adapté à la série (sceaux, Arcs, Progression, Ma lecture, Avis et tomes marquants).
// Chaque tome reste un livre de la bibliothèque ; ce qui concerne toute la série va dans les réglages partagés
// (mangaSeries, comme la fiche série de manga-serie.js).
(() => {
  const SEALS = [
    ['Kodomo', '子供', 'pour les enfants'],
    ['Shōnen', '少年', 'pour les garçons ados'],
    ['Shōjo', '少女', 'pour les filles ados'],
    ['Seinen', '青年', 'pour les jeunes hommes adultes'],
    ['Josei', '女性', 'pour les femmes adultes'],
    ['Yuri', '百合', 'l’amour entre filles'],
    ['Boys’ Love', 'BL', 'l’amour entre garçons'],
    ['Manhwa', '만화', 'la BD coréenne, souvent en webtoon'],
    ['Manhua', '漫画', 'la BD chinoise'],
  ];
  // Icône provisoire du manga (des tomes et une bulle) : la lectrice dessinera la sienne.
  const ICON = '<svg class="mg-ic" aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"><rect x="9" y="12" width="17" height="27" rx="1.5"/><rect class="mg-ic-paper" x="15" y="9" width="17" height="27" rx="1.5"/><path d="M19 15h9M19 18.5h6"/><path class="mg-ic-paper" d="M30 6.5c4.7 0 8.5 2.7 8.5 6s-3.8 6-8.5 6c-1 0-2-.1-2.8-.4L24 20l1-3.1c-1.4-1.1-2.3-2.6-2.3-4.4 0-3.3 3.8-6 7.3-6z"/><path d="M27.5 12.3h.01M30.5 12.3h.01M33.5 12.3h.01" stroke-width="2.2"/></svg>';
  const STAR = '<svg class="mg-star" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round" aria-hidden="true"><path d="m8 1 1.8 5.2L15 8l-5.2 1.8L8 15 6.2 9.8 1 8l5.2-1.8Z"/></svg>';
  const BOOK = /\.(cbz|cbr|pdf|epub)$/i;
  const norm = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  // Même série malgré une apostrophe, un tiret ou un espace en plus (« L Atelier Des Sorciers T15.cbz » et
  // « L'Atelier Des Sorciers ») : les noms se comparent sans ces signes.
  const sameName = value => norm(value).replace(/ /g, '');
  const sealOf = value => SEALS.find(([name]) => norm(name) === norm(value)) || (/^(bl|yaoi)$/.test(norm(value)) ? SEALS[6] : null);
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };
  const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
  const isRead = book => book?.status === 'Terminé' || book?.status === 'Lu';
  const seriesModule = () => globalThis.ElpMangaSerie ? Promise.resolve(globalThis.ElpMangaSerie) : import('./manga-serie.js?v=voix-1');

  // « Tokyo Revengers - Hors-série » : le nom de la série devant la marque du hors-série.
  function horsSerie(name) {
    const stem = String(name || '').replace(BOOK, '').replace(/@\S+.*$/, '').replace(/_+/g, ' ');
    const match = /^(.*\p{L}.*?)[\s\-–—.]*\b(?:hs|hors[\s.-]?s[ée]rie)\b/iu.exec(stem);
    return match ? match[1].replace(/-+/g, ' ').trim() : '';
  }
  // « 1, 2, 3, 5 » → « Tomes 1 à 3 et 5 » ; une suite sans trou → « Tomes 1 à 6 ». Aussi pour les chapitres.
  function rangeText(numbers, one = 'Tome', many = 'Tomes') {
    if (!numbers.length) return '';
    if (numbers.length === 1) return one + ' ' + numbers[0];
    const runs = [];
    for (const n of numbers) {
      const last = runs.at(-1);
      if (last && n === last[1] + 1) last[1] = n;
      else runs.push([n, n]);
    }
    const parts = runs.map(([a, b]) => a === b ? String(a) : b === a + 1 ? `${a}, ${b}` : `${a} à ${b}`);
    return many + ' ' + (parts.length > 1 ? parts.slice(0, -1).join(', ') + ' et ' + parts.at(-1) : parts[0]);
  }
  const chapterRange = numbers => rangeText(numbers, 'Chapitre', 'Chapitres');

  function mount(ctx) {
    const {stage, signal, engine, drop, fileInput, fileChoice, fileLimit, digitalPreview, readingQuestion, startStatuses,
      startButtons, otherFile, pageQuestion, following, palHost, journal, journalHost} = ctx;
    const get = selector => stage.querySelector(selector);
    const snapshot = digitalPreview.querySelector('[data-ep-snapshot]');
    const summaryCopy = following.querySelector('#ep-pal-summary-copy');
    const summaryFrame = following.querySelector('.ep-pal-summary');
    const opinion = following.querySelector('[data-reading-opinion]');
    const spoilers = following.querySelector('[data-reading-spoilers]');
    const fields = following.querySelector('[data-reading-fields]');
    const finishedOpinion = following.querySelector('.ep-finished-opinion');
    const ask = {question: pageQuestion.textContent, placeholder: summaryCopy?.placeholder || '',
      other: otherFile.innerHTML, accept: fileInput.getAttribute('accept')};

    // État de l'ajout en cours.
    let series = null;       // {name, key, author, publisher, summary, summarySource, total, seal, data, existing}
    let tomes = [];          // {file, number, hs, label, format, cover, pageCount, coverReady}
    let draft = null;        // le livre que le formulaire des romans affiche pour la série
    let version = 0;
    let lookup = null;
    let saving = null;       // enregistrement en cours : {sent, total}, pour prévenir si elle quitte la page
    let readingIndex = 0;    // En cours : place du tome en cours parmi les tomes numérotés choisis
    let arcs = [], arcsTouched = false;
    let marks = [], marksTouched = false;
    let sealTouched = false;
    let notes = [];
    // « Modifier ma fiche » d'une série déjà dans la bibliothèque (choix de la lectrice, 19 déc.) : les tomes sont ses livres,
    // et chaque tome lu peut recevoir le jour où il a été fini (mosaïque « Tome par tome »).
    let editing = null;
    const dated = new Map();
    // Webtoon sans fichier (une seule fiche, comptée en chapitres) : « Plus simple », sceau, résumé, chapitres, sans arcs.
    let solo = null;
    let chapterNow = 1;

    // Le choix Roman | Manga, en haut du cadre (version « Interrupteur »).
    const seg = make('div', 'mg-seg');
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', 'Type de livre');
    // Webtoon (choix de la lectrice, 18 déc.) : avec un fichier, il s'ajoute comme un manga ; sans fichier, sans-fichier.js le compte en chapitres.
    seg.innerHTML = '<button type="button" class="cursor-interaction" data-kind="roman" aria-pressed="true">Roman</button>' +
      '<button type="button" class="cursor-interaction" data-kind="manga" aria-pressed="false">Manga</button>' +
      '<button type="button" class="cursor-interaction" data-kind="webtoon" aria-pressed="false">Webtoon</button>';
    fileChoice.prepend(seg);
    const frameIcon = document.createRange().createContextualFragment(ICON).firstChild;
    (drop.querySelector('.ep-art') || drop.querySelector('[data-ep-document]')).after(frameIcon);
    const frameTitle = [...drop.querySelectorAll(':scope > span')].find(span => !span.className && !span.querySelector('*'));
    const frameDetail = drop.querySelector('.ep-drop-detail');
    const frameDrag = drop.querySelector('.ep-drop-drag');
    const limitText = fileLimit?.textContent || '';
    const coverInput = make('input');
    coverInput.type = 'file';
    coverInput.accept = 'image/jpeg,image/png,image/webp,image/gif';
    coverInput.hidden = true;
    digitalPreview.append(coverInput);

    let on = false;
    let webtoon = false;
    const kindName = () => on ? (webtoon ? 'webtoon' : 'manga') : 'roman';
    // « Ajouter le fichier » depuis une fiche : la question nomme ce livre (add-book.js, lockQuestion).
    let questionOverride = '';
    function applyMode() {
      stage.toggleAttribute('data-manga-mode', on);
      stage.dataset.kind = kindName();
      for (const button of seg.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.kind === kindName()));
      const drive = stage.hasAttribute('data-drive');
      if (frameTitle) frameTitle.textContent = on ? (drive ? 'Choisir des tomes dans mon Drive' : 'Choisir des tomes') : (drive ? 'Choisir dans mon Drive' : 'Choisir un fichier');
      // Depuis le Drive, un roman se lit ou s'écoute (choix de la lectrice, 1er janvier 2027).
      const both = !on && drive && Boolean(globalThis.ElpAjoutAudio);
      if (frameDetail) frameDetail.textContent = on ? 'CBZ, CBR ou PDF · autant de tomes que tu veux' : both ? 'à lire ou à écouter' : 'EPUB ou PDF';
      frameDetail?.classList.toggle('au-phrase', both);
      if (frameDrag) frameDrag.textContent = on ? 'Glisser des tomes CBZ, CBR ou PDF ici' : 'Glisser un EPUB ou un PDF ici';
      if (fileLimit) fileLimit.textContent = !drive ? limitText : on ? 'Les tomes restent dans ton Drive : l’app les relie, sans copie ni limite de taille.'
        : 'Le livre reste dans ton Drive : l’app le relie, sans copie.';
      fileInput.multiple = on;
      if (fileInput.hasAttribute('accept')) fileInput.setAttribute('accept', on ? '.cbz,.cbr,.pdf,application/pdf,application/zip,application/x-cbz,application/vnd.comicbook+zip,application/vnd.comicbook-rar,application/x-cbr,application/x-rar-compressed,application/vnd.rar,application/octet-stream' : ask.accept);
      if (questionOverride) pageQuestion.textContent = questionOverride;
      else if (!series || !on) pageQuestion.textContent = on ? (webtoon ? 'Quel webtoon veux-tu ajouter ?' : 'Quel manga veux-tu ajouter ?') : 'Quel roman veux-tu ajouter ?';
      // Que des chapitres en scan choisis : la phrase parle de chapitres.
      const what = on && tomes.length && tomes.every(tome => tome.chapter > 0) ? 'chapitres' : 'tomes';
      otherFile.innerHTML = on ? `Pas les bons ${what} ? <button type="button" class="cursor-interaction">Choisir d’autres ${what}</button>` : ask.other;
      otherFile.querySelector('button').addEventListener('click', () => fileInput.click());
    }
    function setKind(kind) {
      if (kind === kindName()) return;
      const wasOn = on;
      on = kind !== 'roman';
      webtoon = kind === 'webtoon';
      if (!on || !wasOn) reset();
      ctx.message();
      applyMode();
      stage.dispatchEvent(new CustomEvent('elp-kind', {detail: kind}));
    }
    seg.addEventListener('click', event => {
      const button = event.target.closest('[data-kind]');
      if (button) setKind(button.dataset.kind);
    });
    applyMode();
    // Le Drive se branche juste après (drive-ajout.js) : les textes du cadre suivent.
    const driveWatch = new MutationObserver(applyMode);
    driveWatch.observe(stage, {attributes: true, attributeFilter: ['data-drive']});
    signal.addEventListener('abort', () => driveWatch.disconnect(), {once: true});

    // ---------- Les tomes choisis ----------
    const numbered = () => tomes.filter(tome => tome.number > 0);
    // Chapitres en scan choisis (choix de la lectrice, 20 déc.) : lus après les tomes.
    const scans = () => tomes.filter(tome => tome.chapter > 0).sort((a, b) => a.chapter - b.chapter);
    // Pour la lecture (curseur, tome en cours) : les tomes numérotés puis les chapitres, ou les hors-séries s'il n'y a qu'eux.
    const readable = () => numbered().length || scans().length ? [...numbered(), ...scans()] : tomes;
    const tomeName = tome => tome?.chapter > 0 ? 'Chapitre ' + tome.chapter : tome?.number > 0 ? 'Tome ' + tome.number : 'Hors-série';
    // « 10 chapitres », « 2 tomes », « 2 tomes et 10 chapitres ».
    function chosenText() {
      const chapters = scans().length, others = tomes.length - chapters;
      return [others ? plural(others, 'tome', 'tomes') : '', chapters ? plural(chapters, 'chapitre', 'chapitres') : ''].filter(Boolean).join(' et ');
    }
    // 5a (choix de la lectrice, 20 déc.) : un tome qui contient des chapitres déjà là ; « Remplacer mes chapitres » ou « Garder les deux ».
    let replacing = new Map();   // numéro du tome → {ids des chapitres qu'il remplace, from, to : les chapitres qu'il contient}

    function reset() {
      ++version;
      lookup?.abort();
      series = null; tomes = []; draft = null; notes = [];
      stage.removeAttribute('data-manga-form');
      stage.removeAttribute('data-manga-serie');
      cursor.hidden = true;
      for (const button of startButtons) button.removeAttribute('aria-pressed');
      if (!digitalPreview.hidden && !ctx.hasBook()) { digitalPreview.hidden = true; fileChoice.hidden = false; }
    }

    function fail(text) {
      ++version;
      lookup?.abort();
      series = null; tomes = []; draft = null;
      stage.removeAttribute('data-manga-serie');
      digitalPreview.hidden = true;
      fileChoice.hidden = false;
      applyMode();
      ctx.showDropError(text);
    }

    async function importFiles(list) {
      const files = [...(list || [])].filter(Boolean);
      if (!files.length) return;
      const mine = ++version;
      lookup?.abort();
      ctx.message();
      const library = ctx.libraryBooks?.() || [];
      // 1. Le format et le numéro de chaque tome, d'après le nom du fichier.
      const found = [];
      for (const file of files) {
        let format = (String(file.name || '').match(BOOK)?.[1] || '').toUpperCase();
        if (!format) {
          const header = await bookDocument.bytes(file, 0, Math.min(file.size, 1024)).catch(() => null);
          if (mine !== version) return;
          format = header ? engine.formatOf(header, file.name) : '';
        }
        if (format === 'EPUB') return fail('Pour un manga, choisis des tomes CBZ, CBR ou PDF.');
        if (!/^(CBZ|CBR|PDF)$/.test(format)) return fail(`« ${file.name} » n’est pas un tome CBZ, CBR ou PDF.`);
        if (!file.driveArchive && file.size > bookDocument.maxBytes) return fail(`« ${file.name} » dépasse 500 Mo. Choisis-le dans ton Drive.`);
        if (!file.size) return fail(`« ${file.name} » est vide ou incomplet.`);
        const hint = bookDocument.identify(file.name);
        const hs = !hint.series ? horsSerie(file.name) : '';
        const label = String(file.name || '').replace(BOOK, '').replace(/@\S+.*$/, '').replace(/_+/g, ' ').trim();
        // « Boruto - Naruto Next Generations T1 » : les espaces laissés par le tiret sont ramenés à un seul.
        const named = String(hint.series || hs || (files.length === 1 ? hint.title || label : '')).replace(/\s+/g, ' ').trim();
        const chapter = hint.series && hint.chapter ? Number(hint.chapter) : 0;
        found.push({file, format, name: named, chapter,
          number: hs || chapter ? 0 : hint.series ? Number(hint.volume) : files.length === 1 ? 1 : NaN, hs: Boolean(hs), label});
        // Un fichier seul, sans numéro reconnu : un tome unique, sauf si son nom porte un chiffre ou une série déjà là.
        // Dans ce cas l'app demande, au lieu d'en faire le « Tome 1 » d'une nouvelle série.
        const guess = files.length === 1 && !hint.series && !hs && guessName(label, library);
        if (guess) {
          const told = await askNumber(label, guess);
          if (mine !== version || !told) return;
          Object.assign(found[0], told);
        }
      }
      const unknown = found.find(tome => !tome.name || !(tome.number >= 0));
      if (unknown) return fail(`Je ne trouve pas le numéro du tome dans « ${unknown.label} ». Renomme le fichier avec son numéro, par exemple « Série - 01 ».`);
      const names = new Map(found.map(tome => [sameName(tome.name), tome.name]));
      if (names.size > 1) return fail('Choisis les tomes d’une seule série à la fois.');
      const key = [...names.keys()][0];
      // 2. Les tomes déjà dans la bibliothèque ne sont pas ajoutés une deuxième fois.
      const nameOf = book => String(book?.saga || book?.series || '').trim();
      const existing = library.filter(book => sameName(nameOf(book)) === key);
      const isScan = book => Number(book?.scanChapter) > 0;
      const owned = new Set(existing.filter(book => !isScan(book)).map(book => Number(String(book.volume ?? '').replace(',', '.'))).filter(n => n > 0));
      const ownedChapters = new Set(existing.filter(isScan).map(book => Number(book.scanChapter)));
      const ownedFiles = new Set(existing.flatMap(book => [book.archive?.id, book.fileFingerprint]).filter(Boolean));
      notes = [];
      const kept = [];
      const seen = new Set();
      // Un tome ajouté sans fichier (« Sans fichier »), ou dont le fichier a été supprimé du Drive, reçoit le fichier choisi :
      // sa fiche, ses dates et sa note restent.
      const linked = [];
      const ownerOf = tome => existing.find(book => tome.chapter > 0 ? Number(book.scanChapter) === tome.chapter
        : tome.number > 0 && !isScan(book) && Number(String(book.volume ?? '').replace(',', '.')) === tome.number);
      const lost = new Set();
      const owners = ctx.fileGone ? found.map(tome => [ownerOf(tome), tome]).filter(([book, tome]) => book?.archive?.id && book.archive.id !== tome.file.driveArchive?.id) : [];
      for (let i = 0; i < owners.length; i += 6) {
        await Promise.all(owners.slice(i, i + 6).map(async ([book, tome]) => { if (await ctx.fileGone(book, tome.file).catch(() => false)) lost.add(book); }));
        if (mine !== version) return;
      }
      for (const tome of found.sort((a, b) => (a.number || 1e9) - (b.number || 1e9) || a.label.localeCompare(b.label, 'fr', {numeric: true}))) {
        const id = tome.file.driveArchive?.id || tome.file.knownFingerprint;
        const owner = ctx.linkFile && ownerOf(tome);
        const bare = owner && (lost.has(owner) || tome.number > 0 && !owner.fileFingerprint && !owner.archive?.id && !owner.hasDocument);
        if (bare && !(id && ownedFiles.has(id)) && !linked.some(item => item.book === owner)) { linked.push({book: owner, tome}); continue; }
        if (tome.chapter > 0 && ownedChapters.has(tome.chapter)) { notes.push({chapter: tome.chapter}); continue; }
        if (tome.number > 0 && owned.has(tome.number) || id && ownedFiles.has(id)) { notes.push(tome.chapter > 0 ? {chapter: tome.chapter} : tome.number > 0 ? tome.number : tome.label); continue; }
        const twice = tome.chapter > 0 ? 'c' + tome.chapter : tome.number > 0 ? 'n' + tome.number : 'f' + tome.label;
        if (seen.has(twice)) continue;
        seen.add(twice);
        kept.push(tome);
      }
      if (linked.length) {
        const onlyChapters = linked.every(item => item.tome.chapter > 0);
        const one = onlyChapters ? 'chapitre' : 'tome';
        ctx.message(linked.length > 1 ? `Je relie les fichiers à tes ${linked.length} ${one}s…` : `Je relie le fichier à ton ${one}…`);
        try {
          for (const {book, tome} of linked) {
            await ctx.linkFile(book, tome.file, tome.format);
            if (mine !== version) return;
          }
        } catch {
          return fail('Le fichier n’a pas pu être relié. Vérifie ta connexion, puis réessaie.');
        }
        const numbers = linked.map(item => item.tome.number).filter(n => n > 0).sort((a, b) => a - b);
        const scanned = existing.filter(isScan);
        if (numbers.length && scanned.length) void askLinked(nameOf(linked[0].book), linked.map(item => item.tome).filter(tome => tome.number > 0), scanned).catch(() => {});
        const chapters = linked.map(item => item.tome.chapter).filter(n => n > 0).sort((a, b) => a - b);
        if (!kept.length) {
          ctx.message(`${[rangeText(numbers), chapterRange(chapters)].filter(Boolean).join(' et ')} : ${linked.length > 1 ? 'fichiers reliés' : 'fichier relié'} à ${linked.length > 1 ? 'leurs fiches' : 'sa fiche'}. Tu peux ${linked.length > 1 ? 'les' : 'le'} lire dans l’app.`);
          ctx.linked?.(linked[0].book);
          return;
        }
        notes.push(...numbers, ...chapters.map(chapter => ({chapter})));
      }
      if (!kept.length) return fail(found.every(tome => tome.chapter > 0) ? (found.length > 1 ? 'Ces chapitres sont déjà dans ta bibliothèque.' : 'Ce chapitre est déjà dans ta bibliothèque.')
        : found.length > 1 ? 'Ces tomes sont déjà dans ta bibliothèque.' : 'Ce tome est déjà dans ta bibliothèque.');
      tomes = kept.map(tome => ({...tome, cover: null, coverReady: null}));
      const module = await seriesModule().catch(() => null);
      if (mine !== version) return;
      // Le nom de la série : celui des tomes déjà là, sinon celui du premier tome choisi.
      const canonical = existing.filter(book => !isScan(book)).map(nameOf).find(Boolean) || existing.map(nameOf).find(Boolean) || kept[0].name;
      const data = module?.seriesData(canonical) || {};
      const author = data.author || existing.find(book => book.author)?.author || '';
      series = {name: canonical, key, author, publisher: existing.find(book => book.publisher)?.publisher || '', summary: data.summary || '',
        summarySource: data.summarySource, total: Math.max(Number(data.tomes) || 0, ...existing.filter(book => !isScan(book)).map(book => Number(book.seriesTotal) || 0)),
        seal: sealOf(data.seal)?.[0] || '', data, existing, owned, chapterTomes: data.chapterTomes || null};
      replacing = new Map();
      arcs = (Array.isArray(data.arcs) ? data.arcs : []).filter(Boolean).map(arc => ({...arc}));
      marks = (Array.isArray(data.marquants) ? data.marquants : []).filter(item => item && Number(item.tome) > 0).slice(0, 3).map(item => ({...item}));
      arcsTouched = marksTouched = sealTouched = false;
      readingIndex = 0;
      // Que des chapitres : la série garde la couverture de son premier tome déjà là.
      const seriesCover = !numbered().length && scans().length
        ? existing.filter(book => !isScan(book) && book.coverData).sort((a, b) => (Number(a.volume) || 1e9) - (Number(b.volume) || 1e9))[0]?.coverData || null : null;
      draft = {title: series.name, author, series: series.name, saga: series.name, volume: String(numbered()[0]?.number || ''),
        genres: ['Manga'], subgenres: [], tropes: [], summary: series.summary, summarySource: series.summarySource, coverData: seriesCover, format: tomes[0].format};
      ctx.analysisIssue.delete(draft);
      stage.setAttribute('data-manga-serie', '');
      applyMode();
      showSerie();
      // 3. La fiche de la série (résumé, auteur, nombre de tomes, sceau) et les couvertures.
      lookup = new AbortController();
      const ready = findSeries(mine, lookup.signal);
      ctx.pendingMetadata.set(draft, ready);
      covers(mine);
      // Le découpage en tomes : pour ranger les pastilles des chapitres, et pour 5a (un tome qui contient des chapitres déjà là).
      asked = new Set();
      if (scans().length || numbered().length && existing.some(isScan)) {
        askReplace();
        module?.refreshChapterTomes?.(canonical).then(found => {
          if (mine !== version || !series || !found) return;
          series.chapterTomes = found;
          drawFrise();
          askReplace();
        });
      }
    }

    // Ce que le nom du fichier laisse deviner : la série (celle de la bibliothèque si elle y est) et un nombre. Null : rien à demander.
    function guessName(label, library) {
      const names = [...new Set(library.map(book => String(book?.saga || book?.series || '').trim()).filter(Boolean))];
      const flat = sameName(label);
      const known = names.filter(name => sameName(name).length > 2 && flat.startsWith(sameName(name))).sort((a, b) => b.length - a.length)[0];
      const rest = known ? flat.slice(sameName(known).length) : label;
      if (!known && !/\d/.test(label)) return null;
      // « 01 - Berserk » ; sinon le premier nombre après le nom de la série, ou le dernier du nom.
      const ahead = !known && /^\s*(?:t(?:ome)?\s*)?0*(\d{1,4})\s*[-–—._]\s*(\D.*)$/iu.exec(label);
      if (ahead) return {series: ahead[2].trim(), number: ahead[1]};
      const numbers = [...rest.matchAll(/\d{1,4}(?:[.,]\d+)?/g)].filter(match => known || match.index > 0);
      const number = (known ? numbers[0] : numbers.at(-1))?.[0];
      const series = known || label.replace(/[[(][^\])]*[\])]/g, ' ')
        .replace(/\b(?:t(?:ome)?|vol(?:ume)?|v|ch(?:ap(?:itre|ter)?)?|c|scans?|n[°ºo])?[\s.]*\d+(?:[.,]\d+)?.*$/iu, '').replace(/[\s.\-–—:]+$/, '').trim() || label;
      return {series, number: number ? String(Number(number.replace(',', '.'))) : ''};
    }
    // Rend {name, number, chapter}, ou null si elle ferme le volet.
    function askNumber(label, guess) {
      const sheet = globalThis.ElpVolet;
      if (!sheet) return Promise.resolve({});
      return new Promise(resolve => {
        let answer = null;
        sheet.open(body => {
          sheet.title(body, 'Quel numéro porte ce fichier ?');
          sheet.el(body, 'p', 'et-text', `Je ne le trouve pas dans «\u00a0${label}\u00a0».`);
          const form = sheet.el(body, 'form', 'mg-ask');
          const field = (text, type) => {
            const row = sheet.el(form, 'label', 'mg-ask-field');
            sheet.el(row, 'span', '', text);
            const input = sheet.el(row, 'input');
            Object.assign(input, {type, autocomplete: 'off', enterKeyHint: 'done'});
            return input;
          };
          const name = field('Série', 'text');
          name.value = guess.series;
          name.maxLength = 160;
          const kinds = sheet.el(form, 'div', 'mg-ask-kinds');
          kinds.setAttribute('role', 'group');
          kinds.setAttribute('aria-label', 'Tome ou chapitre');
          let kind = '';
          const buttons = [['tome', 'Tome'], ['chapter', 'Chapitre']].map(([value, text]) => {
            const button = sheet.press(kinds, 'et-button', text, () => { kind = value; sync(); });
            button.setAttribute('aria-pressed', 'false');
            button.dataset.kind = value;
            return button;
          });
          const number = field('Numéro', 'number');
          Object.assign(number, {inputMode: 'decimal', min: '0', max: '9999', step: 'any', value: guess.number});
          const actions = sheet.el(form, 'div', 'et-actions');
          const go = sheet.press(actions, 'et-button et-main', 'Continuer', () => {});
          go.type = 'submit';
          sheet.press(actions, 'et-button', 'C’est un tome unique', () => {
            answer = {name: name.value.trim() && name.value !== guess.series ? name.value.trim() : label, number: 1, chapter: 0};
            sheet.close();
          });
          const sync = () => {
            for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.kind === kind));
            go.disabled = !kind || !name.value.trim() || number.value === '' || !(Number(number.value) >= 0) || kind === 'chapter' && !(Number(number.value) > 0);
          };
          form.addEventListener('input', sync);
          form.addEventListener('submit', event => {
            event.preventDefault();
            if (go.disabled) return;
            const value = Number(number.value);
            answer = {name: name.value.replace(/\s+/g, ' ').trim(), number: kind === 'tome' ? value : 0, chapter: kind === 'chapter' ? value : 0};
            sheet.close();
          });
          sync();
        });
        sheet.onClose(() => resolve(answer));
      });
    }

    // 5a (choix de la lectrice, 20 déc.) : le tome choisi contient des chapitres en scan déjà dans la bibliothèque.
    // Un volet du bas demande « Remplacer mes chapitres » ou « Garder les deux », un tome à la fois.
    let asked = new Set();
    function askReplace() {
      const sheet = globalThis.ElpVolet;
      const volumes = Array.isArray(series?.chapterTomes?.volumes) ? series.chapterTomes.volumes : [];
      if (!sheet || !volumes.length || !draft) return;
      // Une question à la fois : la suivante vient quand ce volet se ferme.
      if (document.querySelector('.et-sheet[open]')) return;
      const chapterOf = book => Number(book?.scanChapter) || 0;
      for (const tome of numbered()) {
        if (asked.has(tome.number)) continue;
        const range = volumes.find(item => Number(item.tome) === tome.number);
        const inside = range ? series.existing.filter(book => chapterOf(book) >= range.from && chapterOf(book) <= range.to)
          .sort((a, b) => chapterOf(a) - chapterOf(b)) : [];
        if (!inside.length) continue;
        asked.add(tome.number);
        openReplace(sheet, tome, inside, range);
        return;
      }
    }
    // Fichiers reliés à des tomes « Sans fichier » : même question, et le remplacement se fait tout de suite.
    async function askLinked(name, tomes, chapters) {
      const module = await seriesModule();
      const found = await module?.refreshChapterTomes?.(name);
      const volumes = Array.isArray(found?.volumes) ? found.volumes : [];
      const waiting = tomes.flatMap(tome => {
        const range = volumes.find(item => Number(item.tome) === tome.number);
        const inside = range ? chapters.filter(book => Number(book.scanChapter) >= range.from && Number(book.scanChapter) <= range.to)
          .sort((a, b) => Number(a.scanChapter) - Number(b.scanChapter)) : [];
        return inside.length ? [{tome, inside, range}] : [];
      });
      const next = () => {
        const item = waiting.shift();
        if (item && globalThis.ElpVolet && !document.querySelector('.et-sheet[open]')) openReplace(globalThis.ElpVolet, item.tome, item.inside, item.range, {name, next});
      };
      next();
    }
    function openReplace(sheet, tome, inside, range, linked = null) {
      const numbers = inside.map(book => Number(book.scanChapter));
      const what = chapterRange(numbers).replace(/^C/, 'c');
      const resume = globalThis.ElpMangaSerie?.chapterResume(inside, range);
      const said = resume?.done ? 'Ce que tu as lu passe sur le tome : il comptera comme lu.'
        : resume?.current ? `Ce que tu as lu passe sur le tome : tu le reprendras au chapitre ${resume.chapter}, là où tu en es.`
        : resume ? `Ce que tu as lu passe sur le tome : tu le reprendras au chapitre ${resume.chapter}.`
        : `Le tome prend leur place dans ta bibliothèque ; les fichiers restent dans ton Drive.`;
      const mine = draft;
      sheet.open(body => {
        sheet.title(body, `Le tome ${tome.number} contient tes ${what}`);
        sheet.el(body, 'p', 'et-text', said);
        const duo = sheet.el(body, 'div', 'mg-duo');
        duo.setAttribute('aria-hidden', 'true');
        const figure = (cls, label, ...covers) => {
          const box = sheet.el(duo, 'figure', cls);
          const art = sheet.el(box, 'span', 'mg-duo-art');
          for (const src of covers) {
            const page = sheet.el(art, 'span', 'mg-duo-cover');
            if (src) { const img = sheet.el(page, 'img'); img.src = src; img.alt = ''; }
          }
          sheet.el(box, 'figcaption', '', label);
        };
        figure('mg-duo-tome', `Tome ${tome.number}`, tome.cover || '');
        sheet.el(duo, 'span', 'mg-duo-arrow', '⇄');
        figure('mg-duo-pile', chapterRange(numbers), inside[0].coverData || '');
        const actions = sheet.el(body, 'div', 'et-actions');
        const toast = globalThis.ElpToast;
        sheet.press(actions, 'et-button et-main', 'Remplacer mes chapitres', () => {
          if (linked) {
            sheet.onClose(async () => {
              const done = await ctx.replaceChapters?.(linked.name, tome.number, inside.map(book => book.id), {from: range.from, to: range.to}).catch(() => false);
              toast?.(done ? `Le tome ${tome.number} a pris la place de tes ${what}.` : `Tes chapitres sont gardés : le tome ${tome.number} n’a pas pu les remplacer.`);
              linked.next();
            });
            sheet.close();
            return;
          }
          if (draft === mine) replacing.set(tome.number, {ids: inside.map(book => book.id), from: range.from, to: range.to});
          sheet.onClose(() => { toast?.(`Le tome ${tome.number} prendra la place de tes ${what}.`); askReplace(); });
          sheet.close();
        }).dataset.etFocus = '';
        sheet.press(actions, 'et-button', 'Garder les deux', () => {
          replacing.delete(tome.number);
          sheet.onClose(() => { toast?.(`Tu garderas le tome ${tome.number} et tes chapitres.`); if (linked) linked.next(); else askReplace(); });
          sheet.close();
        });
      });
      // Volet fermé sans répondre : rien n'est remplacé, et la question du tome suivant vient quand même.
      sheet.onClose(() => { if (linked) linked.next(); else askReplace(); });
      // Les images du tome arrivent après coup : le volet les montre dès qu'elles sont là.
      if (!tome.cover) coverOf(tome).then(() => {
        const img = document.querySelector('.et-sheet[open] .mg-duo-tome .mg-duo-cover');
        if (img && tome.cover && !img.firstChild) { const pic = document.createElement('img'); pic.src = tome.cover; pic.alt = ''; img.append(pic); }
      }).catch(() => {});
    }

    function findSeries(mine, quiet) {
      const book = draft;
      const db = typeof compteLecture !== 'undefined' ? compteLecture.db : null;
      const ask = db && navigator.onLine ? bookDocument.bounded(db.functions.invoke('mangas', {body: {action: 'serie',
        params: {title: series.name, publisher: series.publisher || ''}}, signal: quiet}), 15000).then(({data, error}) => error ? null : data).catch(() => null) : Promise.resolve(null);
      return ask.then(found => {
        if (mine !== version || book !== draft) return book.summary;
        if (found) {
          if (!book.author && found.author) book.author = series.author = found.author;
          if (found.publisher && !series.publisher) series.publisher = found.publisher;
          if (Number(found.tomes) > series.total) series.total = Number(found.tomes);
          if (found.seal && !series.seal && !sealTouched) series.seal = sealOf(found.seal)?.[0] || '';
          if (found.summary && !book.summary && book.summarySource !== 'manual') {
            book.summary = series.summary = found.summary;
            book.summarySource = series.summarySource = found.summarySource || null;
          }
        }
        if (!book.summary) ctx.analysisIssue.set(book, 'Aucun résumé confirmé pour cette série. Tu peux continuer.');
        else ctx.analysisIssue.delete(book);
        ctx.completedMetadata.add(book);
        series.looked = true;
        drawSerie();
        if (ctx.currentBook() === book) sync();
        return book.summary;
      });
    }

    // Couverture de chaque tome : sa première page dans l'ordre de la liseuse (quelques petites lectures dans le Drive).
    // CBR : les 8 premières images rangées dans le fichier, puis la première par son nom (l'ordre rangé peut différer).
    function coverOf(tome) {
      tome.coverReady ||= (async () => {
        const file = tome.file;
        const header = await bookDocument.bytes(file, 0, Math.min(file.size, 1024));
        const format = engine.formatOf(header, file.name) || tome.format;
        tome.format = format;
        const tasks = [];
        const track = task => tasks.push(task);
        try {
          let canvas;
          const pages = await bookDocument.imagePages(file, format, header, engine, track, format === 'CBR' ? {first: 8} : {});
          if (pages) {
            canvas = await pages.cover();
            if (format !== 'CBR') tome.pageCount = pages.count;
          } else if (format === 'PDF') {
            const pdf = await bookDocument.bounded(engine.fromPdf(file, track), 60000);
            tome.pageCount = pdf.document.numPages;
            canvas = await bookDocument.bounded(engine.renderPage(pdf.document, 1, 900), 60000);
          }
          if (!canvas) return null;
          const trimmed = engine.trimCover(canvas);
          tome.cover = trimmed.toDataURL('image/jpeg', .9);
          return tome.cover;
        } finally {
          for (const task of tasks) task.destroy?.().catch?.(() => {});
        }
      })().catch(() => null);
      return tome.coverReady;
    }
    async function covers(mine) {
      const first = numbered()[0] || tomes[0];
      await coverOf(first);
      if (mine !== version) return;
      if (!draft.coverData && first.cover) draft.coverData = first.cover;
      drawSerie();
      // Les autres couvertures, deux à la fois, pendant que la lectrice remplit la fiche.
      const queue = tomes.filter(tome => tome !== first);
      await Promise.all([0, 1].map(async () => {
        while (queue.length && mine === version && !signal.aborted) await coverOf(queue.shift());
      }));
    }

    // ---------- « Voici ta série » ----------
    const head = make('div', 'mg-head');
    const frise = make('div', 'mg-frise');
    const cursor = make('div', 'mg-cursor');
    cursor.hidden = true;
    startStatuses.after(cursor);

    function showSerie() {
      fileChoice.hidden = true;
      digitalPreview.hidden = false;
      ctx.message();
      pageQuestion.textContent = 'Voici ta série';
      readingQuestion.textContent = 'Où en es-tu dans ta lecture ?';
      startStatuses.hidden = false;
      for (const button of startButtons) {
        button.disabled = false;
        button.removeAttribute('aria-pressed');
      }
      cursor.hidden = true;
      get('.ep-twin')?.setAttribute('hidden', '');
      snapshot.replaceChildren(head, frise);
      drawSerie();
    }

    function drawSerie() {
      if (!series || !draft) return;
      const fragment = ctx.drawBook({...draft, title: draft.title || series.name}, false);
      const frame = fragment.querySelector('.ep-cover');
      const button = make('button', 'ep-cover ep-cover-picker cursor-interaction');
      button.type = 'button';
      button.setAttribute('aria-label', 'Changer la couverture');
      button.append(...frame.childNodes);
      const band = make('span', 'ep-cover-change', 'Changer');
      band.setAttribute('aria-hidden', 'true');
      button.append(band);
      button.addEventListener('click', () => coverInput.click());
      frame.replaceWith(button);
      fragment.querySelector('.ep-book-series')?.remove();
      const lines = make('span', 'mg-lines');
      const count = make('span', 'mg-count');
      const chapters = scans().map(tome => tome.chapter);
      count.innerHTML = `<b>${chosenText()}</b> ${tomes.length > 1 ? 'choisis' : 'choisi'}`;
      // « 10 chapitres choisis · 89 à 98 » (maquette 1c).
      if (chapters.length > 1 && chapters.length === tomes.length) count.append(` · ${chapters[0]} à ${chapters.at(-1)}`);
      lines.append(count);
      if (!series.looked) lines.append(make('span', 'mg-wait', 'Je cherche la série…'));
      fragment.querySelector('.ep-book-copy').append(lines);
      const focused = head.contains(document.activeElement);
      head.replaceChildren(fragment);
      if (focused) head.querySelector('.ep-cover-picker')?.focus({preventScroll: true});
      drawFrise();
    }

    function drawFrise() {
      const chosen = new Set(numbered().map(tome => tome.number));
      const highest = Math.max(0, ...chosen, ...series.owned);
      const total = Math.max(series.total || 0, highest);
      const extras = tomes.filter(tome => !(tome.number > 0) && !(tome.chapter > 0)).length;
      const picked = tomes.length - scans().length;
      const ownedExtras = series.existing.filter(book => !(Number(book.volume) > 0) && !(Number(book.scanChapter) > 0)).length;
      const lastChosen = Math.max(0, ...chosen);
      const marks = new Set([1, lastChosen, total]);
      const ticks = Array.from({length: total}, (_, i) => `<i class="${chosen.has(i + 1) ? 'on' : series.owned.has(i + 1) ? 'old' : ''}"></i>`).join('');
      const nums = Array.from({length: total}, (_, i) => `<span>${marks.has(i + 1) ? i + 1 : ''}</span>`).join('');
      const missing = Array.from({length: total}, (_, i) => i + 1).filter(n => !chosen.has(n) && !series.owned.has(n)).length;
      const hs = extras || ownedExtras ? `<div class="mg-hs-col"><div class="mg-hs"><i class="${extras ? 'on' : 'old'}"></i></div><div class="mg-hsl">HS</div></div>` : '';
      frise.style.setProperty('--mg-count', String(Math.max(total, 1)));
      frise.toggleAttribute('data-dense', total > 40);
      frise.innerHTML = `<h4>${STAR}<span>Tes tomes dans la série</span></h4>
        <div class="mg-row"><div><div class="mg-ticks">${ticks}</div><div class="mg-nums">${nums}</div></div>${hs}</div>
        <div class="mg-legend">${picked ? `<span><i class="on"></i>Choisis · ${picked}</span>` : ''}${series.owned.size || ownedExtras ? `<span><i class="old"></i>Déjà là · ${series.owned.size + ownedExtras}</span>` : ''}${missing ? `<span><i></i>${picked ? 'Pas choisis' : 'Pas là'} · ${missing}</span>` : ''}</div>
        ${scans().length ? chapterChips() : ''}
        ${notes.length ? `<p class="mg-note"></p>` : ''}`;
      const note = frise.querySelector('.mg-note');
      if (note) {
        // « Tomes 1 à 6 déjà dans ta bibliothèque : ils ne sont pas ajoutés une deuxième fois. »
        const numbers = notes.filter(n => typeof n === 'number').sort((a, b) => a - b);
        const chapters = notes.filter(n => n && typeof n === 'object').map(n => n.chapter).sort((a, b) => a - b);
        const named = notes.filter(n => typeof n === 'string').map(n => '« ' + n + ' »');
        const what = [numbers.length ? rangeText(numbers) : '', chapters.length ? chapterRange(chapters) : '', ...named].filter(Boolean).join(' et ');
        note.textContent = `${what} déjà dans ta bibliothèque : ${notes.length > 1 ? 'ils ne sont pas ajoutés' : 'il n’est pas ajouté'} une deuxième fois.`;
      }
      frise.setAttribute('aria-label', `${chosenText()} ${tomes.length > 1 ? 'choisis' : 'choisi'}, série de ${plural(total, 'tome', 'tomes')}`);
    }
    // Les chapitres choisis en pastilles, rangées sous le tome qui les contient quand l'app connaît le découpage
    // (« Tome 16 », puis « Après » pour ceux qui ne sont encore dans aucun tome), sinon toutes à la suite.
    function chapterChips() {
      const volumes = Array.isArray(series.chapterTomes?.volumes) ? series.chapterTomes.volumes : [];
      const tomeOf = n => volumes.find(item => Number(item.from) <= n && n <= Number(item.to))?.tome || 0;
      const last = Math.max(0, ...volumes.map(item => Number(item.to) || 0));
      const rows = new Map();
      for (const tome of scans()) {
        const where = volumes.length ? tomeOf(tome.chapter) : 0;
        const label = where ? 'Tome ' + where : volumes.length && tome.chapter > last ? 'Après' : volumes.length ? 'Autres' : '';
        if (!rows.has(label)) rows.set(label, []);
        rows.get(label).push(tome.chapter);
      }
      const chips = list => list.map(n => `<b>${n}</b>`).join('');
      return `<h4 class="mg-chapters-title">${STAR}<span>Tes chapitres en scan</span></h4><div class="mg-chips">${[...rows].map(([label, list]) =>
        label ? `<span class="mg-chips-label">${label}</span><span class="mg-chips-list">${chips(list)}</span>`
          : `<span class="mg-chips-list mg-chips-all">${chips(list)}</span>`).join('')}</div>`;
    }

    coverInput.addEventListener('change', async () => {
      const file = coverInput.files?.[0];
      coverInput.value = '';
      if (!file || !draft) return;
      try {
        if (file.size > 24 * 1024 * 1024) throw Error('Cette image dépasse 24 Mo.');
        const canvas = await engine.imageCanvas(new Uint8Array(await file.arrayBuffer()));
        draft.coverData = canvas.toDataURL('image/jpeg', .9);
        draft.coverChosen = true;
        drawSerie();
        if (ctx.currentBook() === draft) ctx.refresh(draft);
      } catch (error) {
        ctx.message(error.message || 'Cette image est illisible.');
      }
    });

    // ---------- Le statut : À lire et Lu ouvrent la fiche, En cours montre le curseur ----------
    function chooseStatus(button) {
      const status = button.dataset.startStatus;
      for (const other of startButtons) other.setAttribute('aria-pressed', String(other === button));
      if (status === 'reading' && readable().length > 1) {
        drawCursor();
        cursor.hidden = false;
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) cursor.animate([{opacity: 0, transform: 'translateY(6px)'}, {opacity: 1, transform: 'none'}], {duration: 220, easing: 'cubic-bezier(.23,1,.32,1)'});
        cursor.querySelector('[role="slider"]')?.focus({preventScroll: true});
        return;
      }
      cursor.hidden = true;
      readingIndex = 0;
      openForm(status, button);
    }
    function openForm(status, trigger) {
      const list = readable();
      draft.volume = String(status === 'reading' ? list[readingIndex]?.number || '' : status === 'finished' ? list.at(-1)?.number || '' : list[0]?.number || '');
      ctx.openSeries(draft, status, trigger);
    }

    function drawCursor() {
      const list = readable();
      const n = list.length;
      readingIndex = Math.min(readingIndex, n - 1);
      const pct = i => n > 1 ? i / (n - 1) * 100 : 50;
      cursor.innerHTML = `<div class="mg-big"><span data-big></span><small>en cours</small></div>
        <div class="mg-slider"><span class="mg-track"></span><span class="mg-fill"></span>
          ${list.map((_, i) => `<i class="mg-tick" style="left:${pct(i)}%"></i>`).join('')}
          <span class="mg-thumb" role="slider" tabindex="0" aria-label="${list.every(tome => tome.chapter > 0) ? 'Chapitre en cours' : 'Tome en cours'}" aria-valuemin="1" aria-valuemax="${n}"></span></div>
        <div class="mg-ends"><span>${tomeName(list[0])}</span><span>${tomeName(list.at(-1))}</span></div>
        <p class="mg-state"><span class="mg-state-ic" aria-hidden="true"></span><span data-state></span></p>
        <button type="button" class="mg-go cursor-interaction">Continuer</button>`;
      const slider = cursor.querySelector('.mg-slider');
      const thumb = cursor.querySelector('.mg-thumb');
      function place(index) {
        readingIndex = Math.max(0, Math.min(n - 1, index));
        const tome = list[readingIndex];
        cursor.querySelector('[data-big]').textContent = tomeName(tome);
        thumb.textContent = tome.chapter > 0 ? String(tome.chapter) : tome.number > 0 ? String(tome.number) : 'HS';
        thumb.style.left = pct(readingIndex) + '%';
        cursor.querySelector('.mg-fill').style.width = pct(readingIndex) + '%';
        cursor.querySelectorAll('.mg-tick').forEach((tick, i) => tick.classList.toggle('on', i < readingIndex));
        thumb.setAttribute('aria-valuenow', String(readingIndex + 1));
        thumb.setAttribute('aria-valuetext', tomeName(tome));
        const before = list.slice(0, readingIndex).map(item => item.number).filter(number => number > 0);
        const beforeChapters = list.slice(0, readingIndex).map(item => item.chapter).filter(number => number > 0);
        const state = cursor.querySelector('.mg-state');
        state.hidden = !before.length && !beforeChapters.length;
        const done = [before.length ? rangeText(before) : '', beforeChapters.length ? chapterRange(beforeChapters) : ''].filter(Boolean).join(' et ');
        cursor.querySelector('[data-state]').textContent = done ? done + (before.length + beforeChapters.length > 1 ? ' déjà lus' : ' déjà lu') : '';
      }
      place(readingIndex);
      const indexAt = x => {
        const box = slider.getBoundingClientRect();
        return Math.round(Math.max(0, Math.min(1, (x - box.left) / box.width)) * (n - 1));
      };
      let dragging = null;
      slider.addEventListener('pointerdown', event => {
        if (dragging != null || event.button > 0) return;
        dragging = event.pointerId;
        slider.setPointerCapture(event.pointerId);
        place(indexAt(event.clientX));
        thumb.focus({preventScroll: true});
      });
      slider.addEventListener('pointermove', event => { if (event.pointerId === dragging) place(indexAt(event.clientX)); });
      const stop = event => { if (event.pointerId === dragging) dragging = null; };
      slider.addEventListener('pointerup', stop);
      slider.addEventListener('pointercancel', stop);
      thumb.addEventListener('keydown', event => {
        const step = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5}[event.key];
        if (step) place(readingIndex + step);
        else if (event.key === 'Home') place(0);
        else if (event.key === 'End') place(n - 1);
        else return;
        event.preventDefault();
      });
      cursor.querySelector('.mg-go').addEventListener('click', event => openForm('reading', event.currentTarget));
    }

    // ---------- La page suivante, adaptée à la série ----------
    const line = make('span', 'mg-line');
    const seals = make('div', 'mg-seals');
    const arcsBox = make('section', 'mg-arcs');
    arcsBox.setAttribute('aria-label', 'Les arcs de la série');
    const where = make('p', 'mg-where');
    const marksBox = make('div', 'mg-marks');
    const chapterBox = make('div', 'mg-chapters sf-where');
    const tomesBox = make('section', 'mg-tomes');
    tomesBox.setAttribute('aria-label', 'Le jour où tu as fini chaque tome');
    let drawnFor = null;
    let tomesDrawn = '';

    function sync() {
      const mine = Boolean(draft) && ctx.currentBook() === draft;
      stage.toggleAttribute('data-manga-form', mine && stage.dataset.step === 'next');
      journal.chapter?.(!mine);
      if (summaryCopy) summaryCopy.placeholder = mine && !solo ? 'Écrire le résumé de la série…' : ask.placeholder;
      if (!mine) {
        for (const node of [line, seals, arcsBox, where, marksBox, tomesBox, chapterBox]) node.remove();
        journalHost.style.removeProperty('display');
        return;
      }
      const status = ctx.status();
      const list = readable();
      const count = chosenText();
      line.textContent = solo ? soloLine(status)
        : status === 'reading' ? `${count} · ${tomeName(list[readingIndex])} en cours` : status === 'finished' ? `${count} · ${tomes.length > 1 ? 'lus' : 'lu'}` : `${count} · à lire`;
      const place = palHost.querySelector('.place-saga');
      if (place && place.nextElementSibling !== line) place.after(line);
      const genreRow = palHost.querySelector('.collection-genre');
      if (genreRow && !genreRow.contains(seals)) genreRow.append(seals);
      drawSeals();
      if (solo) arcsBox.remove();
      else if (summaryFrame && summaryFrame.nextElementSibling !== arcsBox) summaryFrame.after(arcsBox);
      if (drawnFor !== draft) { drawnFor = draft; openArc = -1; picking = -1; drawArcs(); drawMarks(); }
      // La mosaïque dépend du statut (tome en cours) : redessinée quand il change.
      if (editing && tomesDrawn !== status + ':' + readingIndex) { tomesDrawn = status + ':' + readingIndex; drawTomes(); }
      where.textContent = solo ? 'Où tu en es' : list[readingIndex]?.chapter > 0 ? `Où tu en es dans le chapitre ${list[readingIndex].chapter}`
        : list[readingIndex]?.number > 0 ? `Où tu en es dans le tome ${list[readingIndex].number}` : 'Où tu en es dans le hors-série';
      where.hidden = status !== 'reading';
      if (journalHost.previousElementSibling !== where) journalHost.before(where);
      // Webtoon : le chapitre avec le curseur et − / + (comme à l'ajout), à la place de Page et Pourcentage.
      if (solo) {
        journalHost.style.display = 'none';
        chapterBox.hidden = status !== 'reading';
        if (where.nextElementSibling !== chapterBox) where.after(chapterBox);
        if (!chapterBox.firstChild) drawChapters();
      } else {
        journalHost.style.removeProperty('display');
        chapterBox.remove();
      }
      marksBox.hidden = status !== 'finished';
      if (solo) marksBox.remove();
      else if (finishedOpinion && finishedOpinion.nextElementSibling !== marksBox) finishedOpinion.after(marksBox);
      // Tome par tome : sous la progression pour une série en cours, dans « Ma lecture » (avant l'avis) pour une série lue.
      tomesBox.hidden = !editing || status === 'to-read';
      if (!editing) tomesBox.remove();
      else if (status === 'finished') { if (finishedOpinion && finishedOpinion.previousElementSibling !== tomesBox) finishedOpinion.before(tomesBox); }
      else if (journalHost.nextElementSibling !== tomesBox) journalHost.after(tomesBox);
    }

    function drawSeals() {
      const chosen = sealOf(series.seal);
      const scroll = seals.querySelector('.mg-seal-row')?.scrollLeft || 0;
      seals.innerHTML = `<div class="mg-seal-row" role="radiogroup" aria-label="Genre de la série">${SEALS.map(([name, kanji]) =>
        `<button type="button" role="radio" class="mg-seal-item cursor-interaction${chosen?.[0] === name ? ' on' : ''}" aria-checked="${chosen?.[0] === name}" data-seal="${name}">` +
        `<span class="mg-seal${kanji === 'BL' ? ' lat' : ''}${name === 'Manhwa' ? ' ko' : ''}" aria-hidden="true">${kanji}</span><span>${name}</span></button>`).join('')}</div>` +
        (chosen ? `<p class="mg-seal-sel">${chosen[0]} <em>· ${chosen[2]}</em></p>` : '');
      seals.querySelector('.mg-seal-row').scrollLeft = scroll;
    }
    seals.addEventListener('click', event => {
      const button = event.target.closest('[data-seal]');
      if (!button) return;
      series.seal = series.seal === button.dataset.seal ? '' : button.dataset.seal;
      sealTouched = true;
      ctx.touched();
      drawSeals();
      seals.querySelector(`[data-seal="${CSS.escape(button.dataset.seal)}"]`)?.focus({preventScroll: true});
    });
    seals.addEventListener('keydown', event => {
      const items = [...seals.querySelectorAll('[data-seal]')];
      const index = items.indexOf(document.activeElement);
      const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[event.key];
      if (index < 0 || !step) return;
      event.preventDefault();
      items[(index + step + items.length) % items.length].focus();
    });

    // Les arcs : une ligne par arc, la ligne touchée s'ouvre pour l'écrire (version « La ligne s'ouvre »).
    let openArc = -1;
    const sentences = text => String(text || '').split(/(?<=[.!?…])\s+/).map(part => part.trim()).filter(Boolean).length;
    const arcRange = arc => {
      const from = Number(arc.from) || 0, to = Number(arc.to) || from;
      return from && to && from !== to ? `Tomes ${from} à ${to}` : from ? `Tome ${from}` : 'Tomes à choisir';
    };
    function drawArcs(focus) {
      const list = make('div', 'mg-arc-list');
      arcs.forEach((arc, index) => {
        if (index === openArc) {
          const box = make('div', 'mg-arc-open');
          box.dataset.arc = String(index);
          box.innerHTML = `<div class="mg-arc-head"><span class="mg-arc-n">${index + 1}</span><b>Arc ${index + 1}</b>
              <button type="button" class="mg-arc-up cursor-interaction" aria-label="Refermer l’arc ${index + 1}"><span aria-hidden="true"></span></button></div>
            <label class="mg-arc-f"><small>Nom de l’arc</small><input type="text" maxlength="120" data-arc-name placeholder="Écrire le nom de l’arc…"></label>
            <div class="mg-arc-range">Du tome <input type="number" inputmode="numeric" min="1" max="9999" step="1" data-arc-from aria-label="Premier tome de l’arc"> au tome
              <input type="number" inputmode="numeric" min="1" max="9999" step="1" data-arc-to aria-label="Dernier tome de l’arc"></div>
            <label class="mg-arc-f"><small>En deux phrases, sans spoiler</small><textarea rows="3" maxlength="600" data-arc-text placeholder="Ce qui se joue dans cet arc…"></textarea></label>
            <span class="mg-arc-count" aria-live="polite"></span>
            <div class="mg-arc-ok"><button type="button" class="mg-arc-del cursor-interaction">Supprimer</button><button type="button" class="mg-arc-done cursor-interaction">OK</button></div>`;
          box.querySelector('[data-arc-name]').value = arc.name || '';
          box.querySelector('[data-arc-from]').value = arc.from || '';
          box.querySelector('[data-arc-to]').value = arc.to || '';
          box.querySelector('[data-arc-text]').value = arc.text || '';
          box.querySelector('.mg-arc-count').textContent = `${sentences(arc.text)} / 2 phrases`;
          list.append(box);
          return;
        }
        const row = make('button', 'mg-arc-row cursor-interaction');
        row.type = 'button';
        row.dataset.arc = String(index);
        row.setAttribute('aria-expanded', 'false');
        row.innerHTML = `<span class="mg-arc-n">${index + 1}</span><span class="mg-arc-copy"><b class="${arc.name ? '' : 'ph'}"></b><small></small></span><span class="mg-chev" aria-hidden="true"></span>`;
        row.querySelector('b').textContent = arc.name || 'Nom à écrire';
        row.querySelector('small').textContent = arcRange(arc);
        list.append(row);
      });
      const add = make('button', 'mg-arc-add cursor-interaction', '+ Ajouter un arc');
      add.type = 'button';
      arcsBox.replaceChildren(list, add, make('p', 'mg-arc-hint', 'Sur la fiche, les arcs des tomes pas encore lus seront floutés.'));
      if (focus === 'open') arcsBox.querySelector('[data-arc-name]')?.focus({preventScroll: true});
      else if (focus != null) (arcsBox.querySelector(`.mg-arc-row[data-arc="${focus}"]`) || add).focus({preventScroll: true});
    }
    arcsBox.addEventListener('click', event => {
      const row = event.target.closest('.mg-arc-row');
      if (row) { openArc = Number(row.dataset.arc); drawArcs('open'); return; }
      if (event.target.closest('.mg-arc-add')) {
        const last = arcs.at(-1);
        const from = last ? (Number(last.to) || Number(last.from) || 0) + 1 : 1;
        arcs.push({name: '', from, to: from, text: ''});
        arcsTouched = true;
        ctx.touched();
        openArc = arcs.length - 1;
        drawArcs('open');
        return;
      }
      const index = openArc;
      if (event.target.closest('.mg-arc-up, .mg-arc-done')) { openArc = -1; drawArcs(index); return; }
      if (event.target.closest('.mg-arc-del')) {
        arcs.splice(index, 1);
        arcsTouched = true;
        ctx.touched();
        openArc = -1;
        drawArcs(Math.min(index, arcs.length - 1) >= 0 ? Math.min(index, arcs.length - 1) : -1);
      }
    });
    arcsBox.addEventListener('input', event => {
      const arc = arcs[openArc];
      if (!arc) return;
      const target = event.target;
      if (target.matches('[data-arc-name]')) arc.name = target.value.trim();
      else if (target.matches('[data-arc-from]')) arc.from = target.value === '' ? null : Math.max(1, Math.round(target.valueAsNumber) || 1);
      else if (target.matches('[data-arc-to]')) arc.to = target.value === '' ? null : Math.max(1, Math.round(target.valueAsNumber) || 1);
      else if (target.matches('[data-arc-text]')) {
        arc.text = target.value.trim();
        arcsBox.querySelector('.mg-arc-count').textContent = `${sentences(arc.text)} / 2 phrases`;
      } else return;
      arcsTouched = true;
    });
    arcsBox.addEventListener('keydown', event => {
      if (event.key === 'Escape' && openArc >= 0) {
        event.preventDefault();
        event.stopPropagation();
        const index = openArc;
        openArc = -1;
        drawArcs(index);
      }
    });

    // Mes tomes marquants : jusqu'à 3 tomes, chacun avec une petite phrase.
    let picking = -1;
    function drawMarks(focus) {
      const coverFor = number => tomes.find(tome => tome.number === number)?.cover ||
        series.existing.find(book => Number(book.volume) === number)?.coverData || '';
      marksBox.innerHTML = `<p class="mg-marks-title">${STAR}<span>Mes tomes marquants</span></p>
        <p class="mg-marks-sub">Jusqu’à 3 tomes, chacun avec une petite phrase. Ils s’afficheront sous ton avis, sur la fiche.</p>
        <div class="mg-marks-row"></div>`;
      const row = marksBox.querySelector('.mg-marks-row');
      for (let slot = 0; slot < 3; slot++) {
        const item = marks[slot];
        const box = make('div', 'mg-mark');
        if (item) {
          const pick = make('button', 'mg-mark-cover cursor-interaction');
          pick.type = 'button';
          pick.dataset.slot = String(slot);
          pick.setAttribute('aria-label', `Tome ${item.tome} : changer de tome`);
          const src = coverFor(Number(item.tome));
          if (src) { const image = make('img'); image.alt = ''; image.src = src; pick.append(image); }
          else pick.append(make('span', 'mg-mark-num', String(item.tome)));
          const phrase = make('textarea', 'mg-mark-phrase');
          phrase.rows = 2;
          phrase.maxLength = 140;
          phrase.placeholder = 'Une petite phrase…';
          phrase.value = item.phrase || '';
          phrase.dataset.slot = String(slot);
          phrase.setAttribute('aria-label', `Une petite phrase sur le tome ${item.tome}`);
          box.append(pick, make('strong', '', 'Tome ' + item.tome), phrase);
        } else if (slot === marks.length) {
          const empty = make('button', 'mg-mark-empty cursor-interaction');
          empty.type = 'button';
          empty.dataset.slot = String(slot);
          empty.innerHTML = '<b aria-hidden="true">+</b>Choisir<br>un tome';
          box.append(empty);
        } else {
          box.append(make('span', 'mg-mark-empty is-later'));
        }
        row.append(box);
      }
      if (picking >= 0) {
        const taken = new Set(marks.filter((_, i) => i !== picking).map(item => Number(item.tome)));
        const choices = [...new Set([...numbered().map(tome => tome.number), ...series.owned])].sort((a, b) => a - b).filter(n => !taken.has(n));
        const pick = make('div', 'mg-mark-pick');
        pick.setAttribute('role', 'group');
        pick.setAttribute('aria-label', 'Choisir un tome marquant');
        pick.append(make('p', '', 'Quel tome ?'));
        const chips = make('div', 'mg-mark-chips');
        for (const n of choices) {
          const chip = make('button', 'cursor-interaction', String(n));
          chip.type = 'button';
          chip.dataset.tome = String(n);
          chip.setAttribute('aria-label', 'Tome ' + n);
          if (Number(marks[picking]?.tome) === n) chip.setAttribute('aria-pressed', 'true');
          chips.append(chip);
        }
        pick.append(chips);
        if (marks[picking]) {
          const remove = make('button', 'mg-mark-remove cursor-interaction', 'Retirer ce tome');
          remove.type = 'button';
          pick.append(remove);
        }
        marksBox.append(pick);
      }
      if (focus === 'pick') marksBox.querySelector('.mg-mark-chips button')?.focus({preventScroll: true});
      else if (focus != null) marksBox.querySelector(`[data-slot="${focus}"]`)?.focus({preventScroll: true});
    }
    marksBox.addEventListener('click', event => {
      const slot = event.target.closest('.mg-mark-cover, .mg-mark-empty:not(.is-later)');
      if (slot) { picking = picking === Number(slot.dataset.slot) ? -1 : Number(slot.dataset.slot); drawMarks(picking >= 0 ? 'pick' : slot.dataset.slot); return; }
      const chip = event.target.closest('[data-tome]');
      const index = picking;
      if (chip && index >= 0) {
        marks[index] = {...(marks[index] || {}), tome: Number(chip.dataset.tome), phrase: marks[index]?.phrase || ''};
        marksTouched = true;
        ctx.touched();
        picking = -1;
        drawMarks();
        marksBox.querySelector(`.mg-mark-phrase[data-slot="${index}"]`)?.focus({preventScroll: true});
        return;
      }
      if (event.target.closest('.mg-mark-remove') && index >= 0) {
        marks.splice(index, 1);
        marksTouched = true;
        ctx.touched();
        picking = -1;
        drawMarks(Math.min(index, marks.length));
      }
    });
    marksBox.addEventListener('input', event => {
      const input = event.target.closest('.mg-mark-phrase');
      if (!input || !marks[input.dataset.slot]) return;
      marks[input.dataset.slot].phrase = input.value.trim();
      marksTouched = true;
    });

    // ---------- Tome par tome : la mosaïque des tomes et le jour où chacun a été fini (version « Mosaïque ») ----------
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    // Une date de la fiche ({day, month, year}, texte ou nombres) ou un instant (finishedAt) → {day, month, year} en nombres.
    function partsOf(value) {
      if (typeof value === 'number' && value > 0) {
        const date = new Date(value);
        return {day: date.getDate(), month: date.getMonth() + 1, year: date.getFullYear()};
      }
      if (!value || typeof value !== 'object' || value.unknown) return null;
      const day = Number(value.day) || 0, month = Number(value.month) || 0, year = Number(value.year) || 0;
      return day || month || year ? {day, month, year} : null;
    }
    const sameParts = (a, b) => (a?.day || 0) === (b?.day || 0) && (a?.month || 0) === (b?.month || 0) && (a?.year || 0) === (b?.year || 0);
    const stampOf = parts => new Date(parts.year || 1900, (parts.month || 1) - 1, parts.day || 1).getTime();
    const isReadBook = book => book?.status === 'Terminé' || book?.status === 'Lu';
    const savedDate = book => book.finishDateUnknown && !book.readingEnd ? null : partsOf(book.readingEnd) || partsOf(book.finishedAt);
    const tomeDate = tome => dated.has(tome.book.id) ? dated.get(tome.book.id) : savedDate(tome.book);
    const shortDate = parts => parts ? [parts.day || '', parts.month ? SHORT[parts.month - 1] : '', parts.year && parts.year !== new Date().getFullYear() ? parts.year : ''].filter(Boolean).join(' ') : '';
    const longDate = parts => parts ? [parts.day === 1 ? '1er' : parts.day || '', parts.month ? MONTHS[parts.month - 1] : '', parts.year || ''].filter(Boolean).join(' ') : '';

    function drawTomes(focusId) {
      if (!editing) { tomesBox.replaceChildren(); return; }
      const status = ctx.status();
      const current = status === 'reading' ? readable()[readingIndex] : null;
      tomesBox.innerHTML = `<p class="mg-marks-title">${STAR}<span>Tome par tome</span></p>
        <p class="mg-marks-sub">Touche un tome lu pour choisir le jour où tu l’as fini.</p>
        <div class="mg-tile-grid"></div>`;
      const grid = tomesBox.querySelector('.mg-tile-grid');
      for (const tome of tomes.filter(item => !(item.chapter > 0))) {
        const read = isReadBook(tome.book);
        const now = tome === current;
        const tile = make(read ? 'button' : 'div', 'mg-tile' + (read ? ' cursor-interaction' : now ? ' is-now' : ' is-later'));
        const cover = make('span', 'mg-tile-cov');
        if (tome.cover) { const image = make('img'); image.alt = ''; image.src = tome.cover; image.decoding = 'async'; cover.append(image); }
        else cover.append(make('span', 'mg-tile-num', tome.number > 0 ? String(tome.number) : 'HS'));
        const name = tome.number > 0 ? 'Tome ' + tome.number : 'Hors-série';
        let foot;
        if (read) {
          const date = tomeDate(tome);
          cover.append(make('span', 'mg-tile-ok', '✓'));
          tile.type = 'button';
          tile.dataset.tomeId = tome.book.id;
          tile.setAttribute('aria-label', `${name}, ${date ? 'fini le ' + longDate(date) : 'sans date'}. Choisir la date`);
          foot = date ? make('small', '', shortDate(date)) : make('small', 'mg-tile-add', '+ date');
        } else if (now) {
          const bar = make('span', 'mg-tile-bar');
          bar.append(make('span'));
          bar.firstChild.style.width = Math.max(0, Math.min(100, Number(tome.book.progress) || 0)) + '%';
          cover.append(bar);
          foot = make('small', '', 'en cours');
        } else foot = make('small', '', 'à lire');
        tile.append(cover, make('b', '', name), foot);
        grid.append(tile);
      }
      if (focusId) grid.querySelector(`[data-tome-id="${CSS.escape(focusId)}"]`)?.focus({preventScroll: true});
    }

    // La petite fenêtre « Fini le » : jour, mois et année, puis OK.
    const dateWin = document.createElement('dialog');
    dateWin.className = 'mg-date-win';
    dateWin.setAttribute('aria-labelledby', 'mg-date-win-title');
    const yearNow = new Date().getFullYear();
    dateWin.innerHTML = `<form method="dialog" class="mg-date-box">
        <div class="mg-date-head"><span class="mg-date-cov"></span><div><b id="mg-date-win-title"></b><small>Fini le</small></div></div>
        <div class="mg-date-parts">
          <label class="mg-date-pick"><span class="sr-only">Jour</span><select data-part="day"><option value="">jour</option>${Array.from({length: 31}, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('')}</select></label>
          <label class="mg-date-pick"><span class="sr-only">Mois</span><select data-part="month"><option value="">mois</option>${MONTHS.map((name, i) => `<option value="${i + 1}">${name}</option>`).join('')}</select></label>
          <label class="mg-date-pick"><span class="sr-only">Année</span><select data-part="year"><option value="">année</option>${Array.from({length: yearNow - 1949}, (_, i) => `<option value="${yearNow - i}">${yearNow - i}</option>`).join('')}</select></label>
        </div>
        <p class="mg-date-note" aria-live="polite" hidden></p>
        <div class="mg-arc-ok"><button type="button" class="mg-arc-del cursor-interaction" data-date-clear>Retirer la date</button><button type="submit" class="mg-arc-done cursor-interaction" value="ok">OK</button></div>
      </form>`;
    let dateFor = null;
    const pickOf = part => dateWin.querySelector(`[data-part="${part}"]`);
    function fixDay() {
      const month = Number(pickOf('month').value), year = Number(pickOf('year').value) || 2000;
      const length = month ? new Date(year, month, 0).getDate() : 31;
      const note = dateWin.querySelector('.mg-date-note');
      const day = pickOf('day');
      for (const option of day.options) if (option.value) option.disabled = Number(option.value) > length;
      const cleared = Number(day.value) > length;
      if (cleared) day.value = '';
      note.textContent = cleared ? 'Le jour a été effacé : il n’existe pas pour ce mois.' : '';
      note.hidden = !cleared;
    }
    dateWin.addEventListener('change', event => { if (event.target.matches('[data-part="month"], [data-part="year"]')) fixDay(); });
    function openDate(tome) {
      dateFor = tome;
      const date = tomeDate(tome);
      const name = tome.number > 0 ? 'Tome ' + tome.number : 'Hors-série';
      dateWin.querySelector('#mg-date-win-title').textContent = name;
      const cover = dateWin.querySelector('.mg-date-cov');
      cover.replaceChildren();
      if (tome.cover) { const image = make('img'); image.alt = ''; image.src = tome.cover; cover.append(image); }
      for (const part of ['day', 'month', 'year']) pickOf(part).value = date?.[part] ? String(date[part]) : '';
      // Une date à remplir : le mois et l'année du jour sont proposés, il reste le jour à choisir.
      if (!date) { pickOf('month').value = String(new Date().getMonth() + 1); pickOf('year').value = String(yearNow); }
      fixDay();
      if (!stage.contains(dateWin)) stage.append(dateWin);
      dateWin.showModal();
      pickOf('day').focus();
    }
    function applyDate(parts) {
      const tome = dateFor;
      if (!tome) return;
      dated.set(tome.book.id, parts);
      ctx.touched();
      // La fin de la série suit le dernier tome fini (choix de la lectrice : « Oui, toute seule »).
      if (ctx.status() === 'finished') {
        const ends = tomes.filter(item => isReadBook(item.book)).map(tomeDate).filter(date => date?.year && date.month);
        const last = ends.sort((a, b) => stampOf(b) - stampOf(a))[0];
        if (last) ctx.setFinish({day: last.day ? String(last.day) : '', month: String(last.month), year: String(last.year)});
      }
      drawTomes(tome.book.id);
      tomesBox.dispatchEvent(new Event('change', {bubbles: true}));
    }
    dateWin.addEventListener('close', () => {
      const tome = dateFor;
      if (dateWin.returnValue === 'ok' && tome) {
        const parts = {day: Number(pickOf('day').value) || 0, month: Number(pickOf('month').value) || 0, year: Number(pickOf('year').value) || 0};
        applyDate(parts.day || parts.month || parts.year ? parts : null);
      } else if (tome) tomesBox.querySelector(`[data-tome-id="${CSS.escape(tome.book.id)}"]`)?.focus({preventScroll: true});
      dateWin.returnValue = '';
      dateFor = null;
    });
    dateWin.querySelector('[data-date-clear]').addEventListener('click', () => {
      applyDate(null);
      dateFor = null;
      dateWin.close();
    });
    // Toucher à côté de la fenêtre, ou Échap, la referme sans rien changer (Échap ne quitte pas le formulaire).
    dateWin.addEventListener('click', event => { if (event.target === dateWin) dateWin.close(); });
    dateWin.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      dateWin.close();
    });
    tomesBox.addEventListener('click', event => {
      const tile = event.target.closest('[data-tome-id]');
      const tome = tile && tomes.find(item => item.book.id === tile.dataset.tomeId);
      if (tome) openDate(tome);
    });

    // Ouvre le formulaire de la série déjà rangée, pré-rempli. Faux si ce livre n'est pas le tome d'une série.
    function editSeries(book) {
      const module = globalThis.ElpMangaSerie;
      const info = module?.mangaContext(book, ctx.libraryBooks?.() || []);
      if (!info?.numbered.length && !info?.chapters.length) return false;
      ++version;
      const volume = item => Number(String(item.volume ?? '').replace(',', '.'));
      editing = {info};
      dated.clear();
      // Les chapitres en scan suivent les tomes : le chapitre en cours se retrouve sur le curseur.
      const scanOf = item => Number(item?.scanChapter) > 0 ? Number(item.scanChapter) : 0;
      tomes = [...info.numbered, ...(info.chapters || []), ...info.extras].map(item => ({book: item, number: volume(item) > 0 && !scanOf(item) ? volume(item) : 0,
        chapter: scanOf(item), hs: !(volume(item) > 0) && !scanOf(item),
        label: item.title || '', format: item.format, cover: item.coverData || null, coverReady: Promise.resolve(item.coverData || null)}));
      const facts = module.seriesFacts(info);
      const data = info.data || {};
      const first = info.numbered[0] || info.chapters[0];
      const statusOf = {'Terminé': 'finished', 'En cours': 'reading'}[info.status] || 'to-read';
      readingIndex = statusOf === 'reading' ? Math.max(0, readable().findIndex(tome => tome.book === info.current)) : 0;
      const current = statusOf === 'reading' ? readable()[readingIndex]?.book : null;
      series = {name: info.name, key: sameName(info.name), author: facts.author || '', publisher: info.volumes.find(item => item.publisher)?.publisher || '',
        summary: String(data.summary || first?.summary || '').trim(), summarySource: data.summary ? data.summarySource : first?.summarySource,
        total: info.total, seal: sealOf(data.seal || info.seal?.[0])?.[0] || '', data, existing: info.volumes,
        owned: new Set(info.numbered.map(volume)), looked: true};
      arcs = (Array.isArray(data.arcs) ? data.arcs : []).filter(Boolean).map(arc => ({...arc}));
      marks = (Array.isArray(data.marquants) ? data.marquants : []).filter(item => item && Number(item.tome) > 0).slice(0, 3).map(item => ({...item}));
      arcsTouched = marksTouched = sealTouched = false;
      const opinionText = String(data.review || '').trim();
      const hiddenText = String(data.spoilers || '').trim();
      draft = {title: series.name, author: series.author, series: series.name, saga: series.name,
        volume: String((current ? volume(current) : volume(first)) || ''),
        genres: first?.genres?.length ? [...first.genres] : ['Manga'], subgenres: [], tropes: [],
        summary: series.summary, summarySource: series.summarySource, coverData: first?.coverData || book.coverData || null, format: first?.format,
        readingStart: facts.readingStart || null, readingEnd: facts.readingEnd || null, rating: facts.rating, coupDeCoeur: facts.coupDeCoeur === true,
        readingOpinion: (opinionText + (hiddenText ? '\n\n⚠️ Spoilers\n' + hiddenText : '')).trim(),
        ...(current ? {readingPosition: current.readingPosition, readingJournal: current.readingJournal, progress: current.progress,
          chapter: current.chapter, pageCount: current.pageCount} : {})};
      webtoon = (first?.genres || []).some(genre => /webtoon/i.test(genre));
      on = true;
      seg.hidden = true;
      applyMode();
      ctx.completedMetadata.add(draft);
      ctx.openSeries(draft, statusOf, null);
      ctx.prefill(draft, statusOf);
      return true;
    }

    // ---------- Webtoon sans fichier : « Modifier ma fiche » plus simple (choix de la lectrice, 19 déc.) ----------
    const isSolo = book => (book?.genres || []).some(genre => /webtoon/i.test(genre)) && !String(book?.saga || book?.series || '').trim();
    const chaptersOf = () => Number(solo?.chapters) || 0;
    function chapterOf(book) {
      const position = book?.readingPosition;
      if (position?.unit === 'chapter' && Number(position.value) > 0) return Math.round(Number(position.value));
      if (Number(position?.chapter) > 0) return Math.round(Number(position.chapter));
      if (Number(book?.chapter) > 0) return Math.round(Number(book.chapter));
      const total = Number(book?.chapters) || 0;
      return total && Number(book?.progress) > 0 ? Math.max(1, Math.round(total * Number(book.progress) / 100)) : 0;
    }
    function soloLine(status) {
      const total = chaptersOf();
      const count = total ? plural(total, 'chapitre', 'chapitres') : 'Webtoon';
      return status === 'reading' ? `${count} · chapitre ${chapterNow} en cours` : status === 'finished' ? `${count} · lu` : `${count} · à lire`;
    }
    function drawChapters() {
      const total = chaptersOf();
      chapterBox.innerHTML = `<p class="sf-big"></p>
        <div class="sf-slide"><button type="button" class="sf-round cursor-interaction" data-step="-1" aria-label="Un chapitre de moins">−</button>
          <input class="sf-range" type="range" min="1" aria-label="Chapitre où tu en es">
          <button type="button" class="sf-round cursor-interaction" data-step="1" aria-label="Un chapitre de plus">+</button></div>
        <p class="sf-summary"></p>`;
      const range = chapterBox.querySelector('.sf-range');
      range.max = String(Math.max(total || 300, chapterNow));
      range.value = String(chapterNow);
      showChapter();
    }
    function showChapter() {
      const total = chaptersOf();
      const range = chapterBox.querySelector('.sf-range');
      if (!range) return;
      range.value = String(chapterNow);
      range.setAttribute('aria-valuetext', total ? `Chapitre ${chapterNow} sur ${total}` : `Chapitre ${chapterNow}`);
      chapterBox.querySelector('.sf-big').textContent = total ? `Chapitre ${chapterNow} sur ${total}` : `Chapitre ${chapterNow}`;
      chapterBox.querySelector('.sf-summary').textContent = total ? (total - chapterNow > 0 ? `Encore ${plural(total - chapterNow, 'chapitre', 'chapitres')}` : 'Dernier chapitre paru') : '';
      chapterBox.querySelector('[data-step="-1"]').disabled = chapterNow <= 1;
      chapterBox.querySelector('[data-step="1"]').disabled = chapterNow >= Number(range.max);
      line.textContent = soloLine(ctx.status());
    }
    chapterBox.addEventListener('input', event => {
      if (!event.target.matches('.sf-range')) return;
      chapterNow = Math.max(1, Math.round(Number(event.target.value)) || 1);
      ctx.touched();
      showChapter();
    });
    chapterBox.addEventListener('click', event => {
      const step = event.target.closest('[data-step]');
      if (!step || step.disabled) return;
      const range = chapterBox.querySelector('.sf-range');
      chapterNow = Math.max(1, Math.min(Number(range.max), chapterNow + Number(step.dataset.step)));
      ctx.touched();
      showChapter();
      chapterBox.dispatchEvent(new Event('change', {bubbles: true}));
    });

    function editWebtoon(book) {
      if (!isSolo(book)) return false;
      ++version;
      solo = book;
      editing = null;
      tomes = [];
      readingIndex = 0;
      const statusOf = {'Terminé': 'finished', 'Lu': 'finished', 'En cours': 'reading'}[book.status] || 'to-read';
      chapterNow = Math.max(1, chapterOf(book) || 1);
      const seal = [...(book.subgenres || []), ...(book.genres || [])].map(sealOf).find(Boolean);
      series = {name: String(book.title || '').trim(), key: sameName(book.title), author: String(book.author || '').trim(), publisher: book.publisher || '',
        summary: String(book.summary || '').trim(), summarySource: book.summarySource, total: Number(book.chapters) || 0, seal: seal?.[0] || '',
        data: {}, existing: [book], owned: new Set(), looked: true};
      arcs = []; marks = [];
      arcsTouched = marksTouched = sealTouched = false;
      draft = {title: series.name, author: series.author, series: '', saga: '', volume: '',
        genres: book.genres?.length ? [...book.genres] : ['Webtoon'], subgenres: [...(book.subgenres || [])], tropes: [],
        summary: series.summary, summarySource: series.summarySource, coverData: book.coverData || null, format: book.format,
        readingStart: book.readingStart || null, readingEnd: book.readingEnd || null, rating: book.rating, coupDeCoeur: book.coupDeCoeur === true,
        readingSheet: book.readingSheet, readingOpinion: book.readingOpinion, chapters: book.chapters};
      webtoon = true;
      on = true;
      seg.hidden = true;
      applyMode();
      chapterBox.replaceChildren();
      ctx.completedMetadata.add(draft);
      ctx.openSeries(draft, statusOf, null);
      ctx.prefill(draft, statusOf);
      return true;
    }

    async function saveSolo(report) {
      const status = ctx.status();
      const reading = ctx.values();
      if (!reading) return false;
      const book = draft, item = solo;
      const name = String(book.title || '').replace(/\s+/g, ' ').trim();
      if (!name) { report?.('Renseigne le titre du webtoon avant d’enregistrer.'); return false; }
      const changes = {};
      if (name !== String(item.title || '').trim()) changes.title = name;
      const author = String(book.author || '').trim();
      if (author !== String(item.author || '').trim()) changes.author = author;
      const summary = String(book.summary || '').trim();
      if (summary !== String(item.summary || '').trim()) { changes.summary = summary; changes.summarySource = book.summarySource || 'manual'; }
      if (sealTouched) changes.subgenres = [...(item.subgenres || []).filter(name => !sealOf(name)), ...(series.seal ? [series.seal] : [])];
      if (book.coverChosen) changes.coverData = book.coverData;
      const folderId = ctx.folderChange?.();
      if (folderId !== undefined) changes.folderIds = [...new Set([folderId, ...(item.folderIds || []).slice(1)].filter(Boolean))];
      if (status !== 'to-read' && reading.readingStart !== book.readingStart) changes.readingStart = reading.readingStart || null;
      if (status === 'reading' && chapterNow !== chapterOf(item)) {
        const total = chaptersOf();
        Object.assign(changes, {readingPosition: {unit: 'chapter', value: chapterNow}, chapter: chapterNow});
        if (total) changes.progress = Math.max(0, Math.min(100, Math.round(100 * chapterNow / total)));
      }
      if (status === 'finished') {
        if (reading.readingEnd !== book.readingEnd) changes.readingEnd = reading.readingEnd || null;
        const rating = Number(reading.rating) > 0 ? Number(reading.rating) : null;
        if (rating !== (Number(item.rating) > 0 ? Number(item.rating) : null)) changes.rating = rating;
        if (Boolean(reading.coupDeCoeur) !== Boolean(item.coupDeCoeur)) changes.coupDeCoeur = Boolean(reading.coupDeCoeur);
        const sheet = item.readingSheet;
        const before = String((typeof sheet === 'string' ? sheet : sheet?.text) ?? item.readingOpinion ?? '').trim();
        const opinionText = String(reading.readingOpinion || '').trim();
        if (opinionText !== before) {
          changes.readingOpinion = opinionText;
          if (sheet) changes.readingSheet = typeof sheet === 'string' ? opinionText : {...sheet, text: opinionText};
        }
      }
      try {
        report?.('Enregistrement du webtoon…');
        await ctx.patchTomes(Object.keys(changes).length ? [{book: item, changes}] : [], () => !signal.aborted && ctx.currentBook() === book);
        return true;
      } catch {
        if (!signal.aborted) report?.('Enregistrement impossible. Vérifie ta connexion, puis réessaie.');
        return false;
      }
    }

    // Enregistrer « Modifier ma fiche » : ce qui a changé pour la série, puis chaque tome touché.
    async function saveEdit(report) {
      const status = ctx.status();
      const reading = ctx.values();
      if (!reading) return false;
      const journalValues = status === 'reading' ? ctx.journalValues() : {};
      if (!journalValues) return false;
      const name = String(draft.title || '').replace(/\s+/g, ' ').trim();
      if (!name) { report?.('Renseigne le nom de la série avant d’enregistrer.'); return false; }
      const book = draft;
      const old = series.data || {};
      const patch = {};
      const author = String(book.author || '').trim();
      const authorChanged = author !== series.author;
      if (authorChanged) patch.author = author;
      if (sealTouched) patch.seal = series.seal || '';
      if (String(book.summary || '').trim() !== series.summary) { patch.summary = String(book.summary || '').trim(); patch.summarySource = book.summarySource || 'manual'; }
      if (arcsTouched) patch.arcs = arcs.filter(arc => arc.name || arc.text).map(arc => ({...arc}));
      // Une date qui n'a pas bougé n'est pas réécrite : la fiche continue de la calculer avec les tomes.
      if (status !== 'to-read' && reading.readingStart !== book.readingStart) patch.startedAt = reading.readingStart || null;
      if (status === 'finished') {
        if (reading.readingEnd !== book.readingEnd) patch.finishedAt = reading.readingEnd || null;
        const avis = opinion?.value.trim() || '';
        const hidden = spoilers?.value.trim() || '';
        if (avis !== String(old.review || '').trim()) patch.review = avis;
        if (hidden !== String(old.spoilers || '').trim()) patch.spoilers = hidden;
        if (marksTouched) patch.marquants = marks.filter(item => Number(item.tome) > 0).map(item => ({tome: Number(item.tome), phrase: item.phrase || ''}));
        const rating = Number(reading.rating) > 0 ? Number(reading.rating) : null;
        if (rating !== (Number(book.rating) > 0 ? Number(book.rating) : null)) patch.rating = rating;
        if (Boolean(reading.coupDeCoeur) !== Boolean(book.coupDeCoeur)) patch.favorite = Boolean(reading.coupDeCoeur);
      }
      // Les tomes : leur date, la page du tome en cours, et ce qui vaut pour toute la série (nom, auteur, couverture, dossier).
      const changes = new Map();
      const change = (item, values) => changes.set(item, {...(changes.get(item) || {}), ...values});
      for (const tome of tomes) {
        if (!dated.has(tome.book.id) || !isReadBook(tome.book)) continue;
        const parts = dated.get(tome.book.id);
        if (sameParts(parts, savedDate(tome.book)) && Boolean(parts) === Boolean(savedDate(tome.book))) continue;
        if (!parts) { change(tome.book, {readingEnd: null, finishedAt: null, finishDateUnknown: true}); continue; }
        change(tome.book, {readingEnd: {day: parts.day ? String(parts.day) : '', month: parts.month ? String(parts.month) : '', year: parts.year ? String(parts.year) : ''},
          finishedAt: parts.day && parts.month && parts.year ? new Date(parts.year, parts.month - 1, parts.day, 12).getTime() : null, finishDateUnknown: false});
      }
      const currentBook = status === 'reading' ? readable()[readingIndex]?.book : null;
      if (currentBook) {
        const before = currentBook.readingJournal || {};
        const after = journalValues.readingJournal || {};
        const moved = ['page', 'chapter', 'percent'].some(key => (after[key] ?? null) !== (before[key] ?? null)) || 'readingPosition' in journalValues;
        if (moved) {
          // Une page écrite pour un tome pas encore commencé : il passe en cours, comme dans la liseuse.
          if (currentBook.status !== 'En cours' && typeof readingStatusChange === 'function') change(currentBook, readingStatusChange(currentBook, 'En cours'));
          const values = {readingJournal: after};
          for (const key of ['readingPosition', 'chapter', 'progress']) if (key in journalValues) values[key] = journalValues[key];
          change(currentBook, values);
        }
      }
      const renamed = name !== series.name;
      for (const item of series.existing) {
        if (renamed) change(item, {title: name, saga: name, series: name});
        if (authorChanged) change(item, {author});
      }
      if (book.coverChosen && tomes[0]) change(tomes[0].book, {coverData: book.coverData});
      const folderId = ctx.folderChange?.();
      if (folderId !== undefined) for (const item of series.existing) change(item, {folderIds: [...new Set([folderId, ...(item.folderIds || []).slice(1)].filter(Boolean))]});
      try {
        report?.('Enregistrement de la série…');
        const module = await seriesModule();
        if (signal.aborted || ctx.currentBook() !== book) return false;
        // Renommée : tout ce qui était rangé pour la série la suit sous son nouveau nom (l'ancien reste, rien n'est effacé).
        if (renamed && module.seriesKey(name) !== module.seriesKey(series.name)) module.saveSeries(name, {...old, ...patch});
        else if (renamed || Object.keys(patch).length) module.saveSeries(name, patch);
        await ctx.patchTomes([...changes].map(([item, values]) => ({book: item, changes: values})), () => !signal.aborted && ctx.currentBook() === book,
          (sent, total) => report?.(sent < total ? `Enregistrement des tomes · ${sent + 1} / ${total}` : 'Enregistrement de la série…'));
        return true;
      } catch {
        if (!signal.aborted) report?.('Enregistrement impossible. Vérifie ta connexion, puis réessaie.');
        return false;
      }
    }

    // ---------- Enregistrer : un livre par tome, puis ce qui concerne la série ----------
    const dateKey = parts => parts && (parts.month || parts.year) ? parts : null;
    async function save(tomeRecap, report) {
      saving = {sent: 0, total: editing ? 0 : tomes.length, chapters: tomes.length > 0 && tomes.every(tome => tome.chapter > 0)};
      try { return await saveAll(tomeRecap, report); } finally { saving = null; }
    }
    async function saveAll(tomeRecap, report) {
      if (solo) return saveSolo(report);
      if (editing) return saveEdit(report);
      const status = ctx.status();
      const reading = ctx.values();
      if (!reading) return false;
      const journalValues = status === 'reading' ? ctx.journalValues() : {};
      if (!journalValues) return false;
      const name = String(draft.title || '').trim();
      if (!name) { report?.('Renseigne le nom de la série avant de l’ajouter.'); return false; }
      const book = draft;
      const isCurrent = () => !signal.aborted && ctx.currentBook() === book;
      // Les couvertures encore en route (le tome 1 d'abord, puis les autres).
      const waiting = tomes.filter(tome => !tome.cover);
      for (const [i, tome] of waiting.entries()) {
        report?.(`Couvertures des ${tomes.every(item => item.chapter > 0) ? 'chapitres' : 'tomes'} · ${i + 1} / ${waiting.length}`);
        await bookDocument.bounded(coverOf(tome), 90000).catch(() => null);
        if (!isCurrent()) return false;
      }
      const list = readable();
      const current = status === 'reading' ? list[readingIndex] : null;
      const first = list[0] || tomes[0];
      const last = list.at(-1) || tomes.at(-1);
      const start = dateKey(reading.readingStart);
      const end = dateKey(reading.readingEnd);
      const entries = tomes.map(tome => {
        const data = {
          title: name, author: book.author || '', series: name, volume: tome.number > 0 ? String(tome.number) : '',
          // Chapitre en scan (choix de la lectrice, 20 déc.) : jamais compté comme un tome.
          ...(tome.chapter > 0 ? {scanChapter: tome.chapter} : {}),
          format: tome.format, file: tome.file, genres: [webtoon ? 'Webtoon' : 'Manga'], subgenres: [], tropes: [], summary: '',
          coverData: tome === first && book.coverChosen && !(tome.chapter > 0) ? book.coverData : tome.cover || (tome === first && !(tome.chapter > 0) ? book.coverData : null) || undefined,
          ...(series.publisher ? {publisher: series.publisher} : {}),
          ...(series.total && !(tome.chapter > 0) ? {seriesTotal: series.total} : {}),
          ...(tome.pageCount ? {pageCount: tome.pageCount} : {}),
        };
        const one = {statusChosen: true};
        if (status === 'finished') {
          Object.assign(one, {status: 'Terminé'});
          if (tome === first && start) one.readingStart = start;
          if (tome === last) {
            // Sans date de fin, le dernier tome compte comme fini aujourd'hui, comme un roman.
            if (end) one.readingEnd = end;
            if (tomeRecap) one.tomeRecap = tomeRecap;
          } else data.finishDateUnknown = true;
        } else if (status === 'reading' && current && list.indexOf(tome) >= 0 && list.indexOf(tome) < list.indexOf(current)) {
          one.status = 'Terminé';
          data.finishDateUnknown = true;
        } else if (status === 'reading' && tome === current) {
          Object.assign(one, {status: 'En cours'}, journalValues);
          data.lastReadingAt = Date.now();
        } else {
          one.status = 'À lire';
          if (tome === (status === 'reading' ? list[readingIndex + 1] : first) && book.readingPriority) data.readingPriority = book.readingPriority;
        }
        return {data, reading: one, folderId: ctx.folderId()};
      });
      // La série : seulement ce que la lectrice a écrit ici, ou ce qui manquait encore (rien de ce qu'elle a déjà mis n'est écrasé).
      const old = series.data || {};
      const patch = {};
      if (book.author && !old.author) patch.author = book.author;
      if (book.author && old.author && book.author !== old.author && ctx.edited(book, 'author')) patch.author = book.author;
      if (series.seal && (sealTouched || !old.seal)) patch.seal = series.seal;
      else if (sealTouched && !series.seal) patch.seal = '';
      if (series.total && !(Number(old.tomes) >= series.total)) patch.tomes = series.total;
      if (book.summary && (book.summarySource === 'manual' || !old.summary)) { patch.summary = book.summary; patch.summarySource = book.summarySource || null; }
      // Un arc sans nom ni texte n'apparaît pas sur la fiche : il n'est pas gardé.
      if (arcsTouched) patch.arcs = arcs.filter(arc => arc.name || arc.text).map(arc => ({...arc}));
      if (status === 'finished') {
        const avis = opinion?.value.trim() || '';
        const hidden = spoilers?.value.trim() || '';
        if (avis) patch.review = avis;
        if (hidden) patch.spoilers = hidden;
        if (marksTouched) patch.marquants = marks.filter(item => Number(item.tome) > 0).map(item => ({tome: Number(item.tome), phrase: item.phrase || ''}));
        if (Number(reading.rating) > 0) patch.rating = reading.rating;
        if (reading.coupDeCoeur || typeof old.favorite !== 'boolean') patch.favorite = Boolean(reading.coupDeCoeur);
        if (end) patch.finishedAt = end;
      }
      if ((status === 'finished' || status === 'reading') && start) patch.startedAt = start;
      try {
        report?.('Enregistrement de la série…');
        const module = await seriesModule();
        if (!isCurrent()) return false;
        module.saveSeries(name, patch);
        const what = tomes.every(item => item.chapter > 0) ? 'chapitres' : 'tomes';
        const saved = await ctx.saveTomes(entries, isCurrent, (sent, total) => {
          if (saving) saving.sent = sent;
          if (isCurrent()) report?.(sent < total ? `Enregistrement des ${what} · ${sent + 1} / ${total}` : 'Enregistrement de la série…');
        });
        // 5a : « Remplacer mes chapitres » → la lecture passe sur le tome, puis ces chapitres quittent la bibliothèque
        // (leurs fichiers restent dans le Drive). Page quittée en route : seuls les tomes vraiment ajoutés remplacent leurs chapitres.
        const kept = [];
        for (const [number, {ids, from, to}] of replacing) {
          if (!await ctx.replaceChapters?.(name, number, ids, {from, to}).catch(() => false)) kept.push(number);
        }
        if (kept.length) globalThis.ElpToast?.(kept.length > 1 ? 'Tes chapitres sont gardés : ces tomes n’ont pas pu les remplacer.'
          : `Tes chapitres sont gardés : le tome ${kept[0]} n’a pas pu les remplacer.`);
        return saved !== false;
      } catch {
        if (!signal.aborted) report?.('Enregistrement impossible. Vérifie ta connexion, puis réessaie.');
        return false;
      }
    }

    signal.addEventListener('abort', () => { ++version; lookup?.abort(); }, {once: true});

    return {
      on: () => on,
      // Un chapitre en scan choisi en mode Roman (« Série Ch 99.cbz ») : il passe par le mode Manga, qui sait le ranger.
      asManga(files) { setKind('manga'); return importFiles(files); },
      owns: book => Boolean(book) && book === draft,
      lockQuestion(text) { questionOverride = String(text || ''); applyMode(); },
      question: () => questionOverride || (on ? (series ? 'Voici ta série' : webtoon ? 'Quel webtoon veux-tu ajouter ?' : 'Quel manga veux-tu ajouter ?') : 'Quel roman veux-tu ajouter ?'),
      kind: kindName,
      setKind,
      seg,
      importFiles,
      chooseStatus,
      showing: () => on && Boolean(series),
      sync,
      retry(book) {
        if (book !== draft) return;
        ctx.completedMetadata.delete(book);
        ctx.analysisIssue.delete(book);
        lookup?.abort();
        lookup = new AbortController();
        const ready = findSeries(version, lookup.signal);
        ctx.pendingMetadata.set(book, ready);
        ctx.refresh(book);
      },
      pickCover: () => coverInput.click(),
      // Morceaux des onglets : Arcs après le résumé, « Où tu en es » dans Progression, tomes marquants dans Avis.
      units: () => draft && ctx.currentBook() === draft ? {arcs: solo ? null : arcsBox, where, marks: solo ? null : marksBox, tomes: editing ? tomesBox : null,
        chapters: solo ? chapterBox : null} : null,
      noteAfterTabs: () => Boolean(draft) && ctx.currentBook() === draft && ctx.status() === 'to-read',
      save,
      saving: () => saving,
      editSeries,
      editWebtoon,
      isSolo,
      solo: () => Boolean(solo),
      editing: () => Boolean(editing),
    };
  }

  globalThis.ElpMangaAjout = {mount, horsSerie, SEALS};
})();
