// Le dé de la pile et le quiz « Ta prochaine lecture » (refait le 22 décembre 2026).
// Les questions sont dans quiz-questions.js, les séries de mangas dans quiz-mangas.js, la première page et l'ouverture dans
// quiz-entree.js, « roman ou manga » dans quiz-pioche.js, les réponses des questions refaites dans quiz-cartes.js et, pour le spice,
// dans quiz-curseur.js, les livres trouvés dans quiz-livres.js (romans) et quiz-resultats.js (mangas) ; ici, l'écran et le choix du livre.
// L'app ajoute seule ce qu'elle sait déjà : la saison, la priorité de lecture, les sagas commencées, les coups de cœur.
import {findPromesse} from "./promesse-form.js?v=manga-1";
import {enviesOf, saisonsOf} from "./promesse.js?v=envies-1";
import {isMangaBook as isMangaTome} from "./annee-lecture.js?v=lot-5";
import {QUESTIONS, copine, copineManga, nextQuestion, valeur} from "./quiz-questions.js?v=quiz-6";
import {fillMoods, mangaCards, pileCompte} from "./quiz-mangas.js?v=quiz-2";
import {ouverture, pageEntree} from "./quiz-entree.js?v=quiz-2";
import {pioche, tirage} from "./quiz-pioche.js?v=quiz-2";
import {entete, lienDeja, pageCartes} from "./quiz-cartes.js?v=quiz-6";
import {pageCurseur} from "./quiz-curseur.js?v=quiz-6";
import {roue} from "./quiz-roue.js?v=quiz-2";
import {combien, pageLivres} from "./quiz-resultats.js?v=quiz-2";
import {pageRomans} from "./quiz-livres.js?v=quiz-2";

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
const ETOILE = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 2Q53 45 98 50 53 55 50 98 47 55 2 50 47 45 50 2z" vector-effect="non-scaling-stroke"/></svg>';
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
  let porte = null; // l'ouverture et la fermeture
  let tourne = null; // la roue de la recherche
  let page = null; // les livres trouvés
  let paquets = []; // les pioches de « roman ou manga »
  let cartes = null; // les réponses d'une page refaite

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

  /* ---------- Ouverture : le bouton de l'Accueil s'agrandit jusqu'à remplir l'écran ---------- */
  function open(fromButton) {
    if (overlay) return;
    const format = host.dataset.format === "tablet";
    if (format !== tablet) {
      tablet = format;
      state = fresh();
      results = null;
    }
    trigger = fromButton;
    enrichPile();
    moodsDone = Promise.all([moodsDone, fillMoods(books)]).catch(() => {});
    build();
  }

  function build() {
    overlay = make("div", "qz-overlay");
    card = make("section", tablet ? "qz-card is-full qz-carnet" : "qz-card is-full");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-label", "On lit quoi ce soir ?");
    card.tabIndex = -1;
    overlay.append(card);
    host.append(overlay);
    document.documentElement.classList.add("qz-lock");
    overlay.addEventListener("keydown", event => {
      if (event.key === "Escape") { event.preventDefault(); if (!page?.ferme()) close(); }
      if (event.key === "Tab") trapFocus(event);
    });
    if (state.step === "fin" && results) renderEnd();
    else if (state.step >= 0 && state.step !== "fin") renderStep(0);
    else renderIntro();
    porte = ouverture(card, trigger);
    porte.ouvre();
    card.focus({preventScroll: true});
  }

  function trapFocus(event) {
    const zone = card.querySelector(".is-volet > :is(.qz-volet, .qz-fin-volet)") || card;
    const items = [...zone.querySelectorAll("button:not([disabled]), input, [tabindex='0']")].filter(item => item.offsetParent);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  // after : on part lire ou voir une fiche. Sinon, le quiz redevient le bouton de l'Accueil.
  async function close(after) {
    if (!overlay) return;
    tourne?.stop();
    cartes?.arrete();
    tourne = page = cartes = null;
    const leaving = overlay, sortie = porte;
    overlay = card = porte = null;
    leaving.classList.add("is-closing");
    await sortie.ferme(Boolean(after));
    leaving.remove();
    if (!overlay) document.documentElement.classList.remove("qz-lock");
    if (after) after();
    else if (!overlay) trigger?.focus({preventScroll: true});
  }

  function closeButton() {
    const button = make("button", "qz-close cursor-interaction");
    button.type = "button";
    button.setAttribute("aria-label", "Fermer");
    button.innerHTML = CLOSE;
    button.addEventListener("click", () => close());
    return button;
  }

  /* ---------- La première page : « On lit quoi ce soir ? » ---------- */
  function renderIntro(direction = 0) {
    tourne = page = null;
    delete card.dataset.layout;
    card.dataset.page = "entree";
    const vue = pageEntree({
      pile: pileCompte(books()),
      reprendre: state.step !== -1 || Object.keys(state.answers).length > 0,
      commence() {
        if (state.step === -1 || state.step === "fin") state.step = 0;
        state.random = false;
        renderStep();
      },
      hasard() {
        state = fresh({step: "fin", random: true});
        searchThenEnd();
      },
    });
    if (direction && !reduceMotion()) vue.classList.add("from-left");
    card.replaceChildren(vue, closeButton());
    card.focus({preventScroll: true});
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
    // Les pages déjà refaites ont leur propre fond ; les autres gardent l'ancien en attendant.
    const refaite = key === "genre" || Boolean(slide.vue);
    if (refaite) card.dataset.page = "question";
    else delete card.dataset.page;
    const list = Array.from({length: Math.max(isManga() ? 5 : 10, index + 1)});

    const head = make("header", "qz-head");
    const back = make("button", "qz-back cursor-interaction");
    back.type = "button";
    back.innerHTML = BACK;
    back.setAttribute("aria-label", index ? "Question d'avant" : "Revenir à l'accueil du quiz");
    back.addEventListener("click", () => {
      if (index === 0) { state.step = -1; renderIntro(-1); }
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
      if (refaite) dot.innerHTML = ETOILE;
      dot.disabled = i !== index && !(state.visited.has(i) && i < state.path.length);
      dot.addEventListener("click", () => { if (i !== index) { state.step = i; renderStep(i > index ? 1 : -1); } });
      dots.append(dot);
    });
    head.append(back, dots, closeButton());

    paquets = [];
    cartes?.arrete();
    cartes = null;
    const pane = make("div", "qz-pane");
    pane.dataset.question = slide.key;
    // Ce que ton amie répond à ta réponse d'avant. Sur les pages refaites, elle l'a déjà dit sous la réponse.
    const said = index && !refaite && !QUESTIONS[state.path[index - 1]].vue ? chosen(state.path[index - 1]).at(-1)?.[5] : "";
    if (said) { pane.append(make("p", "qz-limit-note qz-said", said)); }
    pane.append(slide.key === "genre" ? titreGenre() : slide.vue ? entete(slide) : title(slide.text));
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
    const deja = isManga() ? "Montre-moi déjà un manga" : "Montre-moi déjà un livre";
    const lien = slide.vue && index > 2 ? lienDeja(deja, () => searchThenEnd()) : null;
    if (lien) foot.append(lien);
    const refresh = () => {
      const value = state.answers[slide.key];
      go.disabled = !value?.length;
      if (lien) lien.disabled = go.disabled;
    };
    if (slide.key === "genre") pioches(slide, pane, refresh);
    else if (slide.vue) reponses(slide, pane, refresh);
    else if (slide.kind === "cartes") envies(slide, pane, refresh);
    else frise(slide, pane, refresh);
    refresh();
    if (index > 2 && !lien) {
      const now = make("button", "qz-again qz-already cursor-interaction", deja);
      now.type = "button";
      now.addEventListener("click", () => searchThenEnd());
      pane.append(now);
    }

    const scroller = make("div", "qz-scroll");
    scroller.append(pane);
    const screen = make("div", "qz-screen");
    screen.append(head, scroller, foot);
    if (direction && !reduceMotion()) screen.classList.add(direction < 0 ? "from-left" : "from-right");
    card.replaceChildren(screen);
    cartes?.demarre();
    for (const paquet of paquets) {
      paquet.demarre();
      if (state.answers.genre?.length && !pressed(slide, paquet.id)) paquet.arrete();
    }
    card.focus({preventScroll: true});
  }

  function pressed(slide, id) {
    return (state.answers[slide.key] || []).includes(id);
  }
  function sync(pane, slide) {
    for (const button of pane.querySelectorAll("[data-id]")) button.setAttribute("aria-pressed", String(pressed(slide, button.dataset.id)));
  }

  // Les pages refaites : une réponse qui ne mène à aucun livre n'est pas montrée.
  function reponses(slide, pane, refresh) {
    const curseur = slide.vue === "curseur";
    pane.append(make("p", "qz-aide", curseur ? "Fais glisser l'étoile" : "Touche tout ce qui te fait envie"));
    const before = poolAfter(state.path.slice(0, state.step));
    cartes = (curseur ? pageCurseur : pageCartes)({
      slide,
      choix: slide.choices.filter(([, , , , test]) => !test || before.some(test)),
      cochees: state.answers[slide.key] || [],
      change(ids) { state.answers[slide.key] = ids; refresh(); },
    });
    pane.append(cartes.vue);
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

  // « Plutôt roman ou plutôt manga ? » : deux pioches de couvertures, chacune est une réponse.
  function titreGenre() {
    const node = make("h2", "qz-question");
    node.append(make("small", "", "Pour commencer"), " ", make("span", "", "Plutôt roman"), " ", make("span", "", "ou plutôt manga\u00a0?"));
    return node;
  }
  function pioches(slide, pane, refresh) {
    pane.dataset.look = "pioches";
    const zone = make("div", "qz-pioches");
    // Les mêmes couvertures tant que le quiz n'est pas recommencé.
    state.tirage ||= {roman: tirage(romans()), manga: tirage(mangaCards(books()))};
    const montre = () => {
      const choix = state.answers[slide.key]?.[0] || "";
      zone.dataset.choix = choix;
      for (const paquet of paquets) paquet.id === choix || !choix ? paquet.reprend() : paquet.arrete();
      sync(pane, slide);
      refresh();
    };
    for (const [id, mot] of slide.choices) {
      const livres = state.tirage[id];
      if (!livres.length) continue;
      const paquet = {id, ...pioche({mot, livres, cover, cote: id === "manga" ? 1 : -1})};
      paquet.vue.dataset.id = id;
      paquet.vue.addEventListener("click", () => {
        state.answers[slide.key] = pressed(slide, id) ? [] : [id];
        montre();
      });
      paquets.push(paquet);
      zone.append(paquet.vue);
    }
    pane.append(zone);
    zone.dataset.choix = state.answers[slide.key]?.[0] || "";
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

  /* ---------- « Je fouille ta pile… » : la roue des titres tourne, s'arrête sur chaque livre trouvé, puis ils se rangent ---------- */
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
    card.dataset.page = "roue";
    card.replaceChildren(closeButton(), wheel.vue);
    // Toucher l'écran range les livres tout de suite. Pas au tout début : ce serait le deuxième coup d'un « Continuer » touché deux fois.
    const des = performance.now() + 700;
    wheel.vue.addEventListener("click", () => { if (performance.now() > des) wheel.passe(); });
    card.focus({preventScroll: true});
    wheel.demarre();
    const pause = new Promise(resolve => setTimeout(resolve, calme ? 300 : 0));
    const ready = state.random ? null : Promise.race([isManga() ? moodsDone : enrichDone, new Promise(resolve => setTimeout(resolve, 8000))]);
    await Promise.all([pause, ready]);
    if (card !== mine || tourne !== wheel) return;
    const ranked = rank();
    results = ranked.slice(0, combien(ranked.map(item => item.ecart), {manga: isManga(), hasard: Boolean(state.random)}));
    if (!results.length) { renderEnd(); return; }
    const entiere = await wheel.vise(results.map(item => item.book.title));
    if (card !== mine || tourne !== wheel) return;
    wheel.stop();
    renderEnd(entiere ? wheel : null);
  }

  // wheel : la roue qui vient de s'arrêter, d'où sortent les livres. Sans elle, ils sont déjà rangés.
  function renderEnd(wheel) {
    if (!card) return;
    page = null;
    if (!results.length) {
      delete card.dataset.page;
      const empty = make("div", "qz-end");
      empty.append(title("Ta pile est vide"), make("p", "qz-low", "Ajoute un livre « à lire » pour que je puisse fouiller."));
      card.replaceChildren(closeButton(), empty);
      return;
    }
    const mine = card, hasard = Boolean(state.random);
    // Les romans ont leur nouvelle page ; dès qu'une série de mangas est dans la sélection, la page d'avant en attendant la sienne.
    const romans = results.every(({book}) => !book._manga);
    const actions = {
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
    };
    page = romans ? pageRomans(results, actions, {calme: reduceMotion(), croix: closeButton()})
      : pageLivres(results.map(({book}) => ({book, phrase: phrase(book)})), actions, {calme: reduceMotion(), moment: seasonNow().ids});
    card.dataset.layout = "livres";
    const mienne = page;
    const installe = () => {
      if (romans) { card.dataset.page = "livres"; card.replaceChildren(page.vue); }
      else {
        // La page des mangas garde son ancien fond en attendant son tour : on y passe en douceur.
        const avant = getComputedStyle(card).backgroundColor;
        delete card.dataset.page;
        card.replaceChildren(closeButton(), page.vue);
        if (wheel && !reduceMotion()) card.animate([{backgroundColor: avant}, {}], {duration: 400, easing: "ease"});
      }
    };
    if (wheel && page.arrive) {
      card.append(page.vue);
      page.demarre?.();
      page.arrive(wheel, wheel.angles()).then(() => {
        if (card !== mine || page !== mienne) return;
        installe();
        page.premier.focus({preventScroll: true});
      });
    } else {
      installe();
      page.demarre?.();
      card.focus({preventScroll: true});
    }
  }

  return {open, close: () => close(), enrichPile};
}
