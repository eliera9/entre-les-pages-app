// Le dé de la pile et le quiz « Ta prochaine lecture » (refait le 9 décembre 2026).
// Tu dis ce dont tu as envie, l'app regarde le reste seule : la saison, ta pile, tes sagas, tes coups de cœur.
import {findPromesse, makeReadingArt} from "./promesse-form.js?v=manga-1";
import {ENVIES, enviesOf, saisonsOf} from "./promesse.js?v=envies-1";
import {isMangaBook as isManga} from "./annee-lecture.js?v=lot-5";

const ART = name => `./art/questionnaire/${name}.webp`;
const DAY = 86400000;

const SAISON_RAISON = {
  hiver: "Un livre d'hiver", noel: "Parfait pour Noël", "saint-valentin": "Pour la Saint-Valentin", printemps: "Un livre de printemps",
  ete: "Un livre d'été", rentree: "Pour la rentrée", automne: "Un livre d'automne", halloween: "Pour Halloween",
};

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

const TEMPS = [
  ["soiree", "1 soirée", "moins de 300 pages", "temps-1-soiree", 0, 300, "Se lit en une soirée"],
  ["jours", "3 à 5 jours", "300 à 500 pages", "temps-3-a-5-jours", 300, 500, "Quelques jours de lecture"],
  ["semaine", "1 semaine et +", "plus de 500 pages", "temps-1-semaine", 500, Infinity, "Un pavé pour la semaine"],
];

const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const STAR = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7L12 16.6l-5.1 2.7 1-5.7-4.1-4 5.7-.8z" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>`;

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

export function mountQuestionnaire({host, books, cover, openBook, startBook, saveBook, onPick}) {
  let state = {step: -1, answers: {}, visited: new Set()};
  let overlay = null;
  let card = null;
  let trigger = null;
  let enrichment = null;
  let enrichDone = Promise.resolve();
  const searched = new Set();
  let results = null;
  let tablet = false;

  const pile = () => books().filter(book => book.status === "À lire");
  const sagaInfo = () => {
    const read = new Map();
    for (const book of books()) {
      if (!book.saga || book.status !== "Terminé") continue;
      const volume = volumeOf(book);
      if (Number.isFinite(volume)) read.set(lower(book.saga), Math.max(read.get(lower(book.saga)) || 0, volume));
    }
    return read;
  };
  // Tes coups de cœur des six derniers mois
  const recentLoves = () => books()
    .filter(book => book.status === "Terminé" && (book.coupDeCoeur || Number(book.rating) >= 4.5) && finishedTime(book) > Date.now() - 183 * DAY)
    .sort((a, b) => finishedTime(b) - finishedTime(a));

  const SLIDES = [
    {key: "envies", text: "Ce soir, tu as envie de…", kind: "envies"},
    {key: "temps", text: "Ce livre, tu le lis en…", kind: "frise"},
  ];
  const slides = () => SLIDES;

  function enrichPile() {
    if (enrichment) return enrichDone;
    // Les mangas n'ont pas de « promesse » ; dix livres au plus par ouverture, et jamais deux fois le même.
    const missing = pile().filter(book => !book.promesse && !isManga(book) && !searched.has(book.id)).slice(0, 10);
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

  // Chaque livre gagne des points ; ses raisons servent à dire pourquoi il est proposé.
  function rank() {
    const now = seasonNow();
    const read = sagaInfo();
    const loves = recentLoves();
    const wanted = (state.answers.envies || []).filter(id => id !== "__vide");
    const temps = TEMPS.find(([id]) => (state.answers.temps || []).includes(id));
    const candidates = pile().filter(book => {
      if (!book.saga) return true;
      const volume = volumeOf(book);
      if (!Number.isFinite(volume) || volume <= 1) return true;
      return volume <= (read.get(lower(book.saga)) || 0) + 1;
    });
    return candidates.map(book => {
      const envies = enviesOf(book);
      const matched = wanted.filter(id => envies.includes(id));
      const season = now.ids.find(id => saisonsOf(book).includes(id));
      const top = book.readingPriority === "En premier";
      const last = book.saga ? read.get(lower(book.saga)) || 0 : 0;
      const suite = last && volumeOf(book) === last + 1 ? book.saga : null;
      const genres = new Set((book.genres || []).map(lower));
      const like = loves.find(love => (love.genres || []).some(name => genres.has(lower(name))));
      const pages = Number(book.promesse?.pages || book.pageCount || book.pages);
      const fits = temps && pages > 0 && pages > temps[4] && pages <= temps[5];
      let score = matched.length * 10 + (season ? 3 : 0) + (top ? 3 : 0) + (suite ? 3 : 0) + (like ? 2 : 0);
      if (wanted.length && !matched.length) score -= 20;
      if (temps) score += fits ? 4 : -3;
      return {book, score, tie: Math.random(), why: {matched, season, top, suite, like, fits: fits ? temps : null}};
    }).sort((a, b) => b.score - a.score || a.tie - b.tie);
  }

  function reasons(why) {
    const lines = [];
    if (why.matched.length) lines.push({main: true, text: why.matched.map(id => ENVIES.find(([key]) => key === id)[1]).join(" · ")});
    if (why.season) lines.push({text: SAISON_RAISON[why.season]});
    if (why.top) lines.push({text: "En tête de ta pile"});
    if (why.suite) lines.push({text: `La suite de ${why.suite}`});
    if (why.like) lines.push({text: `Comme ${why.like.title}, ton coup de cœur`});
    if (why.fits) lines.push({text: why.fits[6]});
    return lines;
  }

  /* ---------- Ouverture : le dé roule, la carte sort du dé ---------- */
  function open(fromButton) {
    if (overlay) return;
    const format = host.dataset.format === "tablet";
    if (format !== tablet) {
      tablet = format;
      state = {step: -1, answers: {}, visited: new Set()};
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
      if (event.key === "Escape") { event.preventDefault(); close(); }
      if (event.key === "Tab") trapFocus(event);
    });
    if (state.step === "fin" && results) {
      card.classList.add("is-full");
      renderEnd(0);
    } else if (state.step >= 0 && state.step !== "fin") {
      card.classList.add("is-full");
      renderStep();
    } else renderIntro();
    requestAnimationFrame(() => overlay.classList.add("is-open"));
    card.focus({preventScroll: true});
  }

  function trapFocus(event) {
    const items = [...card.querySelectorAll("button:not([disabled]), input, [tabindex='0']")].filter(item => item.offsetParent);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  function close(after) {
    if (!overlay) return;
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

  /* ---------- La petite carte d'entrée ---------- */
  function renderIntro() {
    card.classList.remove("is-full");
    const count = pile().length;
    const medal = make("div", "qz-medal");
    medal.append(art("de", "qz-medal-art"));
    const meta = make("p", "qz-meta");
    meta.append(make("span", "", seasonNow().label), make("span", "qz-meta-star", "✦"), make("span", "", `${count} livre${count > 1 ? "s" : ""} dans ta pile`));
    const phrase = make("p", "qz-phrase", "Dis-moi ce dont tu as envie, je fouille ta pile.");
    const start = make("button", "qz-start cursor-interaction");
    start.type = "button";
    start.append(art("de", "qz-btn-art"), make("span", "", state.step === -1 && !Object.keys(state.answers).length ? "Commencer" : "Reprendre"));
    start.addEventListener("click", () => {
      if (state.step === -1 || state.step === "fin") state.step = 0;
      state.random = false;
      expand();
    });
    const random = make("button", "qz-random cursor-interaction");
    random.type = "button";
    const randomMedal = make("span", "qz-random-medal");
    randomMedal.append(art("de", "qz-random-art"));
    random.append(randomMedal, make("span", "", "Au hasard"));
    random.addEventListener("click", () => {
      state = {step: "fin", answers: {}, visited: new Set(), random: true};
      expand(true);
    });
    const body = make("div", "qz-intro");
    body.append(medal, meta, title("Ta prochaine lecture"), phrase);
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
  }

  function expand(toEnd = false) {
    card.classList.add("is-full");
    if (toEnd) searchThenEnd();
    else renderStep();
  }

  /* ---------- Les deux questions ---------- */
  function renderStep(direction = 1) {
    const list = slides();
    if (state.step >= list.length) { searchThenEnd(); return; }
    const index = Math.max(0, Math.min(state.step, list.length - 1));
    state.step = index;
    const slide = list[index];
    state.visited.add(slide.key);

    const head = make("header", "qz-head");
    const back = make("button", "qz-back cursor-interaction");
    back.type = "button";
    back.innerHTML = BACK;
    back.setAttribute("aria-label", index ? "Question d'avant" : "Revenir à l'accueil du quiz");
    back.addEventListener("click", () => {
      if (index === 0) { state.step = -1; card.classList.remove("is-full"); renderIntro(); }
      else { state.step = index - 1; renderStep(-1); }
    });
    const dots = make("div", "qz-dots");
    dots.setAttribute("role", "group");
    dots.setAttribute("aria-label", `Question ${index + 1} sur ${list.length}`);
    list.forEach((item, i) => {
      const dot = make("button", "qz-dot");
      dot.type = "button";
      dot.setAttribute("aria-label", `Question ${i + 1}`);
      if (i === index) { dot.classList.add("now"); dot.setAttribute("aria-current", "step"); }
      else if (state.visited.has(item.key)) dot.classList.add("on");
      dot.disabled = !state.visited.has(item.key) && i !== index;
      dot.addEventListener("click", () => { if (i !== index) { state.step = i; renderStep(i > index ? 1 : -1); } });
      dots.append(dot);
    });
    head.append(back, dots, closeButton());

    const pane = make("div", "qz-pane");
    pane.dataset.question = slide.key;
    pane.append(title(slide.text));
    const foot = make("footer", "qz-foot");
    const skip = make("button", "qz-skip cursor-interaction", "Passer");
    skip.type = "button";
    const go = make("button", "qz-go cursor-interaction", index === list.length - 1 ? "Voir mes livres" : "Continuer");
    go.type = "button";
    const next = () => { state.step = index + 1; renderStep(1); };
    skip.addEventListener("click", () => { delete state.answers[slide.key]; next(); });
    go.addEventListener("click", next);
    foot.append(skip, go);
    const refresh = () => {
      const value = state.answers[slide.key];
      go.disabled = !value?.length;
    };
    if (slide.kind === "envies") envies(slide, pane, refresh);
    else frise(slide, pane, refresh);
    refresh();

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
    for (const [id, label, detail, group, drawing] of ENVIES) {
      const button = make("button", "qz-envie cursor-interaction");
      button.type = "button";
      button.dataset.id = id;
      button.append(makeReadingArt(group, drawing));
      const text = make("span", "qz-envie-text");
      text.append(make("b", "", label));
      text.append(make("small", "", detail));
      const tick = make("i", "qz-tick");
      tick.innerHTML = CHECK;
      button.append(text, tick);
      button.addEventListener("click", () => {
        const chosen = new Set(state.answers.envies || []);
        chosen.has(id) ? chosen.delete(id) : chosen.add(id);
        state.answers.envies = [...chosen];
        sync(pane, slide);
        refresh();
      });
      list.append(button);
    }
    pane.append(list);
    sync(pane, slide);
  }

  // « Ce livre, tu le lis en… » : une seule durée, ou « Peu importe ».
  function frise(slide, pane, refresh) {
    const line = make("div", "qz-frise");
    line.append(make("span", "qz-thread"));
    const choose = id => {
      state.answers.temps = pressed(slide, id) ? [] : [id];
      sync(pane, slide);
      refresh();
    };
    for (const [id, label, sub, image] of TEMPS) {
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
    pane.append(line);
    const tail = make("div", "qz-grid qz-tail");
    const any = make("button", "qz-choice is-dashed cursor-interaction");
    any.type = "button";
    any.dataset.id = "__vide";
    any.append(art("surprends-moi"), make("span", "qz-choice-text"));
    any.lastChild.append(make("b", "", "Peu importe"));
    any.addEventListener("click", () => choose("__vide"));
    tail.append(any);
    pane.append(tail);
    sync(pane, slide);
  }

  /* ---------- « Je fouille ta pile… » puis la fin ---------- */
  async function searchThenEnd() {
    state.step = "fin";
    const wait = make("div", "qz-wait");
    wait.append(art("de", "qz-wait-art"), title("Je fouille ta pile…", "p"));
    card.replaceChildren(closeButton(), wait);
    const pause = new Promise(resolve => setTimeout(resolve, reduceMotion() ? 300 : 1200));
    const ready = Promise.race([enrichDone, new Promise(resolve => setTimeout(resolve, 8000))]);
    await Promise.all([pause, ready]);
    if (!card) return;
    results = rank();
    renderEnd(0);
  }

  function whyList(item, short = false) {
    const lines = reasons(item.why);
    const list = make("ul", short ? "qz-why is-short" : "qz-why");
    if (!short) list.setAttribute("aria-label", "Pourquoi lui");
    for (const {main, text} of short ? lines.slice(0, 2) : lines.slice(0, 4)) {
      const li = make("li", main ? "is-main" : "", text);
      list.append(li);
    }
    if (!lines.length) return null;
    if (short) return list;
    const box = make("div", "qz-why-box");
    box.append(make("p", "qz-why-title", "Pourquoi lui ?"), list);
    return box;
  }

  function renderEnd(offset) {
    if (!card) return;
    if (!results.length) {
      const empty = make("div", "qz-end");
      empty.append(title("Ta pile est vide"), make("p", "qz-low", "Ajoute un livre « à lire » pour que je puisse fouiller."));
      card.replaceChildren(closeButton(), empty);
      return;
    }
    const ordered = [...results.slice(offset), ...results.slice(0, offset)];
    const [best, ...rest] = ordered;
    const end = make("div", "qz-end");
    end.append(title("Ce soir, ce sera…"));
    // Téléphone : les boutons restent en bas de l'écran. Tablette : les deux liens centrés tout en bas.
    const layout = tablet ? "ta" : "fb";

    const main = make("button", "qz-best cursor-interaction");
    main.type = "button";
    main.setAttribute("aria-label", `${best.book.title}, ouvrir la fiche`);
    const big = make("span", "qz-best-cover");
    big.append(cover(best.book));
    const details = tablet ? make("div", "qz-best-details") : main;
    main.append(big);
    details.append(make("b", "qz-best-title", best.book.title));
    if (best.book.author) details.append(make("span", "qz-best-author", best.book.author));
    const why = whyList(best);
    if (tablet) {
      if (why) details.append(why);
      main.append(details);
    }
    main.addEventListener("click", () => close(() => openBook(best.book)));

    const startNow = make("button", "qz-start cursor-interaction", "Je le commence");
    startNow.type = "button";
    startNow.addEventListener("click", () => {
      startNow.disabled = true;
      const book = best.book;
      // Mes succès : un livre pris au quiz (au hasard ou non) compte pour « Le hasard fait bien les choses ».
      onPick?.(book, Boolean(state.random));
      state = {step: -1, answers: {}, visited: new Set()};
      close(() => startBook(book));
    });
    const actions = make("div", "qz-book-actions");
    const sheet = make("button", "qz-sheet cursor-interaction", "Voir sa fiche");
    sheet.type = "button";
    sheet.addEventListener("click", () => close(() => openBook(best.book)));
    const top = make("button", "qz-top cursor-interaction");
    top.type = "button";
    const drawTop = on => {
      top.setAttribute("aria-pressed", String(on));
      top.innerHTML = STAR(on);
      top.append(make("span", "", on ? "En tête de ta pile" : "En tête de ma pile"));
    };
    const before = best.book.readingPriority;
    drawTop(before === "En premier");
    top.addEventListener("click", async () => {
      const on = top.getAttribute("aria-pressed") !== "true";
      const priority = on ? "En premier" : before && before !== "En premier" ? before : "Bientôt";
      drawTop(on);
      top.disabled = true;
      try {
        await saveBook({...best.book, readingPriority: priority}, true);
        best.book.readingPriority = priority;
        if (on) onPick?.(best.book, Boolean(state.random));
      } catch {
        drawTop(!on);
      } finally {
        top.disabled = false;
      }
    });
    actions.append(sheet, top);

    const feature = tablet ? make("div", "qz-feature") : end;
    if (tablet) {
      const backdrop = make("div", "qz-feature-backdrop");
      backdrop.setAttribute("aria-hidden", "true");
      backdrop.append(cover(best.book));
      feature.append(backdrop);
      end.append(feature);
    }
    feature.append(main);
    if (!tablet && why) end.append(why);

    const others = rest.slice(0, 2);
    if (others.length) {
      end.append(make("p", "qz-also", "Et aussi"));
      const row = make("div", tablet ? "qz-also-row" : "qz-also-row is-lines");
      for (const item of others) {
        const small = make("button", "qz-small cursor-interaction");
        small.type = "button";
        small.setAttribute("aria-label", `${item.book.title}, ouvrir la fiche`);
        const slot = make("span", "qz-small-cover");
        slot.append(cover(item.book));
        const text = make("span", "qz-small-text");
        text.append(make("b", "", item.book.title));
        if (item.book.author) text.append(make("i", "", item.book.author));
        const short = whyList(item, true);
        if (short) text.append(short);
        small.append(slot, text);
        small.addEventListener("click", () => close(() => openBook(item.book)));
        row.append(small);
      }
      end.append(row);
    }

    const foot = make("div", "qz-end-foot");
    const notThis = results.length > 1 ? make("button", "qz-not cursor-interaction", "Pas celui-là") : null;
    if (notThis) { notThis.type = "button"; notThis.addEventListener("click", () => renderEnd((offset + 1) % results.length)); }
    const again = make("button", "qz-again cursor-interaction", "Refaire le quiz");
    again.type = "button";
    again.addEventListener("click", () => { state = {step: 0, answers: {}, visited: new Set()}; renderStep(1); });
    const links = make("div", "qz-end-links");
    if (notThis) links.append(notThis);
    links.append(again);

    if (tablet) {
      const buttons = make("div", "qz-feature-actions");
      buttons.append(startNow, sheet, top);
      feature.append(buttons);
      foot.append(links);
      foot.classList.add("is-center");
    } else {
      foot.append(startNow, actions);
      end.append(links);
    }
    card.dataset.layout = layout;

    const scroller = make("div", "qz-scroll");
    scroller.append(end);
    const screen = make("div", "qz-screen is-end");
    if (!reduceMotion()) screen.classList.add("from-right");
    screen.append(make("header", "qz-head qz-head-end"), scroller);
    if (foot.childNodes.length) screen.append(foot);
    screen.firstChild.append(closeButton());
    card.replaceChildren(screen);
    card.focus({preventScroll: true});
  }

  return {open, close: () => close(), enrichPile};
}
