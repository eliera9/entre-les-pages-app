// Le dé de la pile et le quiz « Ta prochaine lecture » (refait le 22 décembre 2026).
// Les questions sont dans quiz-questions.js, les séries de mangas dans quiz-mangas.js ; ici, l'écran et le choix du livre.
// L'app ajoute seule ce qu'elle sait déjà : la saison, la priorité de lecture, les sagas commencées, les coups de cœur.
import {findPromesse} from "./promesse-form.js?v=manga-1";
import {enviesOf, saisonsOf} from "./promesse.js?v=envies-1";
import {isMangaBook as isMangaTome} from "./annee-lecture.js?v=lot-5";
import {QUESTIONS, copine, copineManga, nextQuestion, valeur} from "./quiz-questions.js?v=quiz-1";
import {fillMoods, mangaCards, pileMots} from "./quiz-mangas.js?v=quiz-1";
import {fenetre, phraseFenetre} from "./quiz-fenetre.js?v=quiz-1";
import {roue} from "./quiz-roue.js?v=quiz-1";
import {combien, pageLivres} from "./quiz-resultats.js?v=quiz-1";

const ART = name => `./art/questionnaire/${name}.webp`;
const DAY = 86400000;

// La période du moment : ce que l'app sait seule, sans rien te demander.
export function seasonNow(date = new Date()) {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  if (month === 12) return {ids: ["noel", "hiver"], label: "Bientôt Noël"};
  if (month === 1) return {ids: ["hiver"], label: "En plein hiver"};
  if (month === 2) return day <= 14 ? {ids: ["saint-valentin", "hiver"], label: "Bientôt la Saint-Valentin"} : {ids: ["hiver"], label: "En plein hiver"};
  if (month <= 5) return {ids: ["printemps"], label: "Le printemps"};
  if (month <= 8) return {ids: ["ete"], label: "L'été"};
  if (month === 9) return {ids: ["rentree", "automne"], label: "La rentrée"};
  if (month === 10) return {ids: ["halloween", "automne"], label: "Bientôt Halloween"};
  return {ids: ["automne"], label: "L'automne"};
}

const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
const art = (name, extra = "") => {
  const node = make("span", `qz-art ${extra}`.trim());
  node.style.setProperty("--art", `url("${ART(name)}")`);
  node.setAttribute("aria-hidden", "true");
  return node;
};
// Le dessin rond des cartes : les mêmes que dans tes fiches et dans l'ancien quiz.
function roundArt(name) {
  const node = make("span", "reading-mood-art");
  node.style.setProperty("--mood-art", `url("${name.includes("/") ? `./art/reading-${name}.webp` : ART(name)}")`);
  node.setAttribute("aria-hidden", "true");
  return node;
}
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const lower = value => String(value || "").trim().toLowerCase();
const volumeOf = book => {
  const match = String(book.volume ?? "").replace(",", ".").match(/\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : NaN;
};
function title(text, tag = "h2") {
  const node = make(tag, "qz-title");
  node.setAttribute("aria-label", text);
  const initial = make("span", "qz-initial", text[0]);
  initial.setAttribute("aria-hidden", "true");
  const rest = make("span", "", text.slice(1));
  rest.setAttribute("aria-hidden", "true");
  node.append(initial, rest);
  return node;
}
// La question en deux temps : le début en petit, puis la question en grand, qui se coupe avant « ou ».
function titreEnDeuxTemps(text, tag = "h2") {
  const [debut, suite] = text.split(/, (.+)/);
  const [avant, apres] = suite.split(/ (?=ou )/);
  const node = make(tag, "qz-title qz-deux-temps");
  node.setAttribute("aria-label", text);
  const petit = make("span", "qz-debut", `${debut},`);
  const grand = make("span", "qz-suite");
  grand.append(make("span", "", avant), " ", make("span", "", apres.replace(/ \?$/, "\u00a0?")));
  for (const part of [petit, grand]) part.setAttribute("aria-hidden", "true");
  node.append(petit, grand);
  return node;
}
const finishedTime = book => {
  const end = book.readingEnd;
  if (end?.year) return new Date(Number(end.year), Math.max(0, Number(end.month || 12) - 1), Number(end.day || 28)).getTime();
  return book.finishDateUnknown ? 0 : Number(book.finishedAt) || 0;
};

// Ce que coûte une réponse manquée (1 pour les autres questions).
const POIDS = {histoire: 2, m_suite: 2, mood: 1.5};
// À réponses égales, c'est la priorité de lecture de la fiche qui décide.
const PRIORITE = {"En premier": 30, "Bientôt": 15};
// Lu une fois, même si une nouvelle lecture est commencée.
const isDone = book => book.status === "Terminé" || book.status === "Lu" || Boolean(book.readingHistory?.length);

export function mountQuestionnaire({host, books, cover, openBook, startBook, saveBook, onPick}) {
  const fresh = (extra = {}) => ({step: -1, path: ["genre"], answers: {}, visited: new Set(), ...extra});
  let state = fresh();
  let overlay = null;
  let card = null;
  let trigger = null;
  let enrichment = null;
  let enrichDone = Promise.resolve();
  let moodsDone = Promise.resolve();
  const searched = new Set();
  let results = null;
  let tablet = false;
  let vitre = null;
  let tourne = null; // la roue de la recherche
  let page = null; // les livres trouvés

  const pile = () => books().filter(book => book.status === "À lire");
  const sagaInfo = () => {
    const read = new Map();
    for (const book of books()) {
      if (!book.saga || !isDone(book)) continue;
      const volume = volumeOf(book);
      if (Number.isFinite(volume)) read.set(lower(book.saga), Math.max(read.get(lower(book.saga)) || 0, volume));
    }
    return read;
  };
  // Tes coups de cœur des six derniers mois
  const recentLoves = () => books()
    .filter(book => book.status === "Terminé" && (book.coupDeCoeur || Number(book.rating) >= 4.5) && finishedTime(book) > Date.now() - 183 * DAY)
    .sort((a, b) => finishedTime(b) - finishedTime(a));

  const chosen = key => (QUESTIONS[key]?.choices || []).filter(choice => (state.answers[key] || []).includes(choice[0]));
  const isManga = () => (state.answers.genre || []).includes("manga");
  // Les livres possibles : dans chaque saga, seulement le premier tome pas encore lu, si celui d'avant est lu.
  // Ce sont des copies : ce que le quiz calcule ne doit jamais s'enregistrer dans une fiche.
  function romans() {
    const all = books();
    const read = sagaInfo();
    const pending = pile().filter(book => !isMangaTome(book));
    const known = new Set(all.filter(isDone).map(book => lower(book.saga)).filter(Boolean));
    const count = new Map(), first = new Map();
    for (const book of pending) {
      const saga = lower(book.saga), volume = volumeOf(book);
      if (!saga) continue;
      count.set(saga, (count.get(saga) || 0) + 1);
      if (Number.isFinite(volume)) first.set(saga, Math.min(first.get(saga) ?? Infinity, volume));
    }
    return pending.filter(book => {
      const saga = lower(book.saga), volume = volumeOf(book);
      if (!saga || !Number.isFinite(volume)) return true;
      return volume === first.get(saga) && (volume <= 1 || volume <= (read.get(saga) || 0) + 1.5);
    }).map(book => {
      const saga = lower(book.saga), volume = volumeOf(book);
      return {...book, promesse: {...book.promesse, envies: enviesOf(book)}, _livre: book,
        _suite: Boolean(saga && known.has(saga)), _premier: !Number.isFinite(volume) || volume <= 1, _apres: Boolean(saga && count.get(saga) > 1)};
    });
  }
  // Au hasard : tous les livres possibles, romans et séries de mangas.
  const eligible = () => state.random ? [...romans(), ...mangaCards(books())] : isManga() ? mangaCards(books()) : romans();
  // Un livre reste en course s'il colle à toutes tes réponses. S'il en reste trop peu, on accepte un écart, puis deux.
  // L'histoire (le genre) et, pour un manga, la suite ou du nouveau comptent double ; le mood, une fois et demie.
  function manques(book, path) {
    return path.reduce((total, key) => key === "genre" || !state.answers[key]?.length ? total
      : total + (1 - valeur(key, state.answers[key], book)) * (POIDS[key] || 1), 0);
  }
  function poolAfter(path) {
    const all = eligible().map(book => [book, manques(book, path)]);
    for (let max = 0; max < 9; max += 0.5) {
      const kept = all.filter(([, miss]) => miss <= max);
      // Pour les mangas, une carte est toute une série : on garde seulement celles qui collent à tout.
      if (kept.length >= (isManga() ? 1 : 5)) return kept.map(([book]) => book);
    }
    return all.map(([book]) => book);
  }

  function enrichPile() {
    if (enrichment) return enrichDone;
    // Les mangas n'ont pas de « promesse » ; dix livres au plus par ouverture, et jamais deux fois le même.
    const missing = pile().filter(book => !book.promesse && !isMangaTome(book) && !searched.has(book.id)).slice(0, 10);
    if (!missing.length) return enrichDone;
    enrichment = new AbortController();
    const signal = enrichment.signal;
    enrichDone = (async () => {
      for (const book of missing) {
        if (signal.aborted) return;
        const found = await findPromesse(book, signal).catch(() => null);
        if (signal.aborted) return;
        const answer = found?.sources?.serveur;
        // Pas de réponse (réseau coupé, serveur en panne) : on s'arrête, rien n'est écrit dans les fiches.
        if (!found || answer === "pas de réponse" || answer?.startsWith("erreur")) return;
        searched.add(book.id);
        if (answer === "rien trouvé") continue;
        try { await saveBook({...book, promesse: found.promesse}); } catch {}
      }
    })().finally(() => { enrichment = null; });
    return enrichDone;
  }

  // Chaque livre gagne des points : d'abord ce qui colle à tes réponses, puis ce que l'app sait déjà.
  function rank() {
    const now = seasonNow();
    const read = sagaInfo();
    const loves = recentLoves();
    const all = state.path.flatMap(key => chosen(key)).filter(choice => choice[4]);
    return eligible().map(book => {
      const matched = all.filter(choice => choice[4](book));
      const season = !book._manga && now.ids.some(id => saisonsOf(book).includes(id));
      const last = book.saga ? read.get(lower(book.saga)) || 0 : 0;
      const suite = Boolean(last || book._suite);
      const genres = new Set((book.genres || []).map(lower));
      const author = loves.find(love => love.author && lower(love.author) === lower(book.author));
      const like = book._manga ? null : author || loves.find(love => (love.genres || []).some(name => genres.has(lower(name))));
      // Au hasard : le dé décide seul, tous les livres possibles ont la même chance.
      const ecart = state.random ? 0 : manques(book, state.path);
      const score = state.random ? 0 : -ecart * 100 + matched.length * 2 + (season ? 3 : 0) + (PRIORITE[book.readingPriority] || 0) + (suite ? 3 : 0) + (author ? 5 : like ? 2 : 0);
      return {book, ecart, score, tie: Math.random()};
    }).sort((a, b) => b.score - a.score || a.tie - b.tie);
  }

  /* ---------- Ouverture : le dé roule, la carte sort du dé ---------- */
  function open(fromButton) {
    if (overlay) return;
    const format = host.dataset.format === "tablet";
    if (format !== tablet) {
      tablet = format;
      state = fresh();
      results = null;
    }
    trigger = fromButton;
    const dice = fromButton?.querySelector(".acc-dice-art") || fromButton;
    if (dice && !reduceMotion()) {
      dice.classList.remove("is-rolling");
      void dice.offsetWidth;
      dice.classList.add("is-rolling");
    }
    enrichPile();
    moodsDone = Promise.all([moodsDone, fillMoods(books)]).catch(() => {});
    setTimeout(build, reduceMotion() ? 0 : 420);
  }

  function originOf() {
    const origin = trigger?.querySelector(".next-reading-die") || trigger;
    const rect = origin?.getBoundingClientRect();
    return rect ? {x: rect.left + rect.width / 2, y: rect.top + rect.height / 2} : {x: innerWidth / 2, y: innerHeight / 2};
  }
  function setOrigin(node) {
    const {x, y} = originOf();
    const left = innerWidth / 2 - node.offsetWidth / 2;
    const top = innerHeight / 2 - node.offsetHeight / 2;
    node.style.transformOrigin = `${Math.round(x - left)}px ${Math.round(y - top)}px`;
  }

  function build() {
    overlay = make("div", "qz-overlay");
    const veil = make("div", "qz-veil");
    veil.addEventListener("click", () => close());
    card = make("section", tablet ? "qz-card qz-carnet" : "qz-card");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-label", "Ta prochaine lecture");
    card.tabIndex = -1;
    overlay.append(veil, card);
    host.append(overlay);
    document.documentElement.classList.add("qz-lock");
    setOrigin(card);
    overlay.addEventListener("keydown", event => {
      if (event.key === "Escape") { event.preventDefault(); if (!page?.ferme()) close(); }
      if (event.key === "Tab") trapFocus(event);
    });
    if (state.step === "fin" && results) {
      card.classList.add("is-full");
      renderEnd();
    } else if (state.step >= 0 && state.step !== "fin") {
      card.classList.add("is-full");
      renderStep();
    } else renderIntro();
    requestAnimationFrame(() => overlay.classList.add("is-open"));
    card.focus({preventScroll: true});
  }

  function trapFocus(event) {
    const zone = card.querySelector(".is-volet > .qz-volet") || card;
    const items = [...zone.querySelectorAll("button:not([disabled]), input, [tabindex='0']")].filter(item => item.offsetParent);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  function close(after) {
    if (!overlay) return;
    vitre?.stop();
    vitre = null;
    tourne?.stop();
    tourne = page = null;
    const leaving = overlay;
    const leavingCard = card;
    overlay = null;
    card = null;
    if (leavingCard?.classList.contains("is-full")) {
      leavingCard.classList.remove("is-full");
      setOrigin(leavingCard);
    }
    leaving.classList.remove("is-open");
    leaving.classList.add("is-closing");
    const done = () => {
      leaving.remove();
      document.documentElement.classList.remove("qz-lock");
      if (after) after();
      else trigger?.focus({preventScroll: true});
    };
    if (reduceMotion()) done();
    else setTimeout(done, 280);
  }

  function closeButton() {
    const button = make("button", "qz-close cursor-interaction");
    button.type = "button";
    button.setAttribute("aria-label", "Fermer");
    button.innerHTML = CLOSE;
    button.addEventListener("click", () => close());
    return button;
  }

  /* ---------- La petite carte d'entrée : une fenêtre sur la saison ---------- */
  function renderIntro() {
    card.classList.remove("is-full");
    card.classList.add("is-window");
    const count = pile().length;
    const now = seasonNow();
    vitre?.stop();
    card.dataset.saison = now.ids[0];
    vitre = fenetre(now.ids[0], reduceMotion());
    const medal = make("div", "qz-medal");
    medal.append(art("de", "qz-medal-art"));
    const meta = make("p", "qz-meta");
    meta.append(make("span", "", now.label), make("span", "qz-meta-star", "✦"), make("span", "", pileMots(books())));
    const phrase = make("p", "qz-phrase");
    phrase.append(...phraseFenetre(now.ids[0]));
    const start = make("button", "qz-start cursor-interaction");
    start.type = "button";
    start.append(make("span", "", state.step === -1 && !Object.keys(state.answers).length ? "Commencer" : "Reprendre"));
    start.addEventListener("click", () => {
      if (state.step === -1 || state.step === "fin") state.step = 0;
      state.random = false;
      expand();
    });
    const random = make("button", "qz-random cursor-interaction");
    random.type = "button";
    const randomMedal = make("span", "qz-random-medal");
    randomMedal.append(art("je-ne-sais-pas", "qz-random-art"));
    random.append(randomMedal, make("span", "", "Au hasard"));
    random.addEventListener("click", () => {
      state = fresh({step: "fin", random: true});
      expand(true);
    });
    const body = make("div", "qz-intro");
    body.append(vitre.vue, medal, meta, title("Ta prochaine lecture"), phrase);
    if (tablet) {
      const actions = make("div", "qz-intro-actions");
      actions.append(start, random);
      body.append(actions);
    } else body.append(start, random);
    if (!count) {
      start.disabled = true;
      random.disabled = true;
      phrase.textContent = "Ta pile est vide pour l'instant. Ajoute un livre « à lire » et reviens me voir.";
    }
    card.replaceChildren(closeButton(), body);
    // Sur deux lignes, l'étoile entre la saison et le nombre de livres n'a plus rien à séparer.
    const deuxLignes = () => {
      meta.classList.remove("is-two");
      meta.classList.toggle("is-two", meta.lastChild.offsetTop > meta.firstChild.offsetTop);
    };
    deuxLignes();
    document.fonts?.ready.then(deuxLignes);
    vitre.start();
  }

  function expand(toEnd = false) {
    vitre?.stop();
    vitre = null;
    card.classList.remove("is-window");
    card.classList.add("is-full");
    if (toEnd) searchThenEnd();
    else renderStep();
  }

  /* ---------- Les questions, une par page ---------- */
  function renderStep(direction = 1) {
    tourne = page = null;
    delete card.dataset.layout;
    const index = Math.max(0, Math.min(state.step, state.path.length - 1));
    state.step = index;
    const key = state.path[index];
    const slide = {key, ...QUESTIONS[key]};
    state.visited.add(index);
    const list = Array.from({length: Math.max(isManga() ? 5 : 8, index + 1)});

    const head = make("header", "qz-head");
    const back = make("button", "qz-back cursor-interaction");
    back.type = "button";
    back.innerHTML = BACK;
    back.setAttribute("aria-label", index ? "Question d'avant" : "Revenir à l'accueil du quiz");
    back.addEventListener("click", () => {
      if (index === 0) { state.step = -1; renderIntro(); }
      else { state.step = index - 1; renderStep(-1); }
    });
    const dots = make("div", "qz-dots");
    dots.setAttribute("role", "group");
    dots.setAttribute("aria-label", `Question ${index + 1}`);
    list.forEach((item, i) => {
      const dot = make("button", "qz-dot");
      dot.type = "button";
      dot.setAttribute("aria-label", `Question ${i + 1}`);
      if (i === index) { dot.classList.add("now"); dot.setAttribute("aria-current", "step"); }
      else if (state.visited.has(i) && i < state.path.length) dot.classList.add("on");
      dot.disabled = i !== index && !(state.visited.has(i) && i < state.path.length);
      dot.addEventListener("click", () => { if (i !== index) { state.step = i; renderStep(i > index ? 1 : -1); } });
      dots.append(dot);
    });
    head.append(back, dots, closeButton());

    const pane = make("div", "qz-pane");
    pane.dataset.question = slide.key;
    // Ce que ton amie répond à ta réponse d'avant.
    const said = index ? chosen(state.path[index - 1]).at(-1)?.[5] : "";
    if (said) { pane.append(make("p", "qz-limit-note qz-said", said)); }
    pane.append(slide.key === "genre" ? titreEnDeuxTemps(slide.text) : title(slide.text));
    const foot = make("footer", "qz-foot");
    const go = make("button", "qz-go cursor-interaction", "Continuer");
    go.type = "button";
    const next = () => {
      state.path = state.path.slice(0, index + 1);
      const following = nextQuestion(state.path, poolAfter(state.path), isManga(), state.answers);
      if (!following) { searchThenEnd(); return; }
      delete state.answers[following];
      state.path.push(following);
      state.step = index + 1;
      renderStep(1);
    };
    go.addEventListener("click", next);
    foot.append(go);
    const refresh = () => {
      const value = state.answers[slide.key];
      go.disabled = !value?.length;
    };
    if (slide.key === "genre") moities(slide, pane, refresh);
    else if (slide.kind === "cartes") envies(slide, pane, refresh);
    else frise(slide, pane, refresh);
    refresh();
    if (index > 2) {
      const now = make("button", "qz-again qz-already cursor-interaction", isManga() ? "Montre-moi déjà un manga" : "Montre-moi déjà un livre");
      now.type = "button";
      now.addEventListener("click", () => searchThenEnd());
      pane.append(now);
    }

    const scroller = make("div", "qz-scroll");
    scroller.append(pane);
    const screen = make("div", "qz-screen");
    screen.append(head, scroller, foot);
    if (!reduceMotion()) screen.classList.add(direction < 0 ? "from-left" : "from-right");
    card.replaceChildren(screen);
    card.focus({preventScroll: true});
  }

  function pressed(slide, id) {
    return (state.answers[slide.key] || []).includes(id);
  }
  function sync(pane, slide) {
    for (const button of pane.querySelectorAll("[data-id]")) button.setAttribute("aria-pressed", String(pressed(slide, button.dataset.id)));
  }

  // « Ce soir, tu as envie de… » : plusieurs envies possibles.
  function envies(slide, pane, refresh) {
    const look = "cartes";
    pane.dataset.look = look;
    pane.append(make("p", "qz-limit-note", "Touche tout ce qui te fait envie."));
    const list = make("div", "qz-envies");
    const before = poolAfter(state.path.slice(0, state.step));
    for (const [id, label, detail, drawing, test] of slide.choices) {
      if (test && !before.some(test)) continue; // une réponse qui ne mène à aucun livre n'est pas montrée
      const button = make("button", "qz-envie cursor-interaction");
      button.type = "button";
      button.dataset.id = id;
      button.append(roundArt(drawing));
      const text = make("span", "qz-envie-text");
      text.append(make("b", "", label));
      text.append(make("small", "", detail));
      const tick = make("i", "qz-tick");
      tick.innerHTML = CHECK;
      button.append(text, tick);
      button.addEventListener("click", () => {
        const picked = new Set(state.answers[slide.key] || []);
        picked.has(id) ? picked.delete(id) : picked.add(id);
        state.answers[slide.key] = [...picked];
        sync(pane, slide);
        refresh();
      });
      list.append(button);
    }
    pane.append(list);
    sync(pane, slide);
  }

  // « Un roman ou un manga ? » : la page coupée en deux, chaque moitié est une réponse.
  function moities(slide, pane, refresh) {
    pane.dataset.look = "deux";
    const page = make("div", "qz-moities");
    for (const [id, label, sub, image] of slide.choices) {
      if (!(id === "manga" ? mangaCards(books()) : romans()).length) continue;
      const button = make("button", "qz-moitie cursor-interaction");
      button.type = "button";
      button.dataset.id = id;
      const tick = make("i", "qz-tick");
      tick.innerHTML = CHECK;
      button.append(art(image, "qz-moitie-art"), make("b", "", label), make("small", "", sub), tick);
      button.addEventListener("click", () => {
        state.answers[slide.key] = pressed(slide, id) ? [] : [id];
        sync(pane, slide);
        refresh();
      });
      page.append(button);
    }
    if (page.children.length === 2) {
      const ou = make("span", "qz-ou", "ou");
      ou.setAttribute("aria-hidden", "true");
      page.append(ou);
    }
    pane.append(page);
    sync(pane, slide);
  }

  // « Ce livre, tu le lis en… » : une seule durée, ou « Peu importe ».
  function frise(slide, pane, refresh) {
    const line = make("div", "qz-frise");
    line.append(make("span", "qz-thread"));
    const choose = id => {
      state.answers[slide.key] = pressed(slide, id) ? [] : [id];
      sync(pane, slide);
      refresh();
    };
    const before = poolAfter(state.path.slice(0, state.step));
    for (const [id, label, sub, image, test] of slide.choices) {
      if (test && !before.some(test)) continue;
      const button = make("button", "qz-choice qz-step cursor-interaction");
      button.type = "button";
      button.dataset.id = id;
      button.append(art(image));
      const text = make("span", "qz-choice-text");
      text.append(make("b", "", label), make("small", "", sub));
      const tick = make("i", "qz-tick");
      tick.innerHTML = CHECK;
      button.append(text, tick);
      button.addEventListener("click", () => choose(id));
      line.append(button);
    }
    if (line.querySelectorAll(".qz-step").length === 2) line.classList.add("is-two");
    pane.append(line);
    const tail = make("div", "qz-grid qz-tail");
    const any = make("button", "qz-choice is-dashed cursor-interaction");
    any.type = "button";
    any.dataset.id = "__vide";
    any.append(art("surprends-moi"), make("span", "qz-choice-text"));
    any.lastChild.append(make("b", "", "Je te laisse choisir"));
    any.addEventListener("click", () => choose("__vide"));
    tail.append(any);
    pane.append(tail);
    sync(pane, slide);
  }

  /* ---------- « Je fouille ta pile… » : la roue des titres tourne, puis les livres choisis arrivent ---------- */
  const phrase = book => (book._manga ? copineManga : copine)(book, state.random ? {} : state.answers);
  // Les titres de la roue : ceux de la pile, dans le désordre (une série de mangas compte une fois).
  function titresPile() {
    const titres = [...new Set(eligible().map(book => book.title).filter(Boolean))];
    for (let i = titres.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [titres[i], titres[j]] = [titres[j], titres[i]]; }
    return titres.slice(0, 40);
  }
  async function searchThenEnd() {
    state.step = "fin";
    results = null;
    const mine = card, calme = reduceMotion(), titres = titresPile();
    if (!titres.length) { results = []; renderEnd(); return; }
    const wheel = roue(titres, calme);
    tourne?.stop();
    tourne = wheel;
    card.replaceChildren(closeButton(), wheel.vue);
    card.focus({preventScroll: true});
    wheel.demarre();
    const pause = new Promise(resolve => setTimeout(resolve, calme ? 300 : 0));
    const ready = state.random ? null : Promise.race([isManga() ? moodsDone : enrichDone, new Promise(resolve => setTimeout(resolve, 8000))]);
    await Promise.all([pause, ready]);
    if (card !== mine || tourne !== wheel) return;
    const ranked = rank();
    results = ranked.slice(0, combien(ranked.map(item => item.ecart), {manga: isManga(), hasard: Boolean(state.random)}));
    if (!results.length) { renderEnd(); return; }
    const places = await wheel.vise(results.map(item => item.book.title));
    if (card !== mine || tourne !== wheel) return;
    renderEnd({wheel, places});
  }

  function renderEnd(arrivee) {
    if (!card) return;
    page = null;
    if (!results.length) {
      const empty = make("div", "qz-end");
      empty.append(title("Ta pile est vide"), make("p", "qz-low", "Ajoute un livre « à lire » pour que je puisse fouiller."));
      card.replaceChildren(closeButton(), empty);
      return;
    }
    const mine = card, hasard = Boolean(state.random);
    page = pageLivres(results.map(({book}) => ({book, phrase: phrase(book)})), {
      cover,
      commence(book) {
        // Mes succès : un livre pris au quiz (au hasard ou non) compte pour « Le hasard fait bien les choses ».
        onPick?.(book._livre, hasard);
        state = fresh();
        close(() => startBook(book._livre));
      },
      fiche: book => close(() => openBook(book._livre)),
      async enTete(book, oui) {
        const fiche = book._livre, avant = book.readingPriority;
        const priority = oui ? "En premier" : avant && avant !== "En premier" ? avant : "Bientôt";
        await saveBook({...fiche, readingPriority: priority}, true);
        fiche.readingPriority = priority;
        if (oui) onPick?.(fiche, hasard);
      },
      refaire: () => { state = fresh({step: 0}); renderStep(1); },
    }, {calme: reduceMotion(), moment: seasonNow().ids});
    card.dataset.layout = "livres";
    const pret = () => { if (card === mine && page) page.premier.focus({preventScroll: true}); };
    if (arrivee && page.arrive) {
      card.append(page.vue);
      page.arrive(arrivee.wheel, arrivee.wheel.allume(arrivee.places, (node, frames, duration, delay, easing) => node.animate(frames, {duration, delay, easing, fill: "both"}))).then(() => { arrivee.wheel.vue.remove(); pret(); });
    } else {
      card.replaceChildren(closeButton(), page.vue);
      card.focus({preventScroll: true});
    }
  }

  return {open, close: () => close(), enrichPile};
}
