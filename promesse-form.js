// Partie « Ce qu'il me promet » du formulaire d'ajout : carrousel de quatre slides.
import {ENVIES, SAISONS, SAISON_ICONES, deriveEnvies, deriveSaisons, enviesOf, saisonsOf, NOIRCEUR, SPICE, emptyPromesse, normalizeHumeurs, fillGaps, readingPresentation, inferReadingFeelings, inferPreciseDecors} from "./promesse.js?v=envies-1";

// La petite étoile des intitulés, la même que dans le crayon.
const SPARKLE = '<svg class="pal-tags-star" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round" aria-hidden="true"><path d="m8 1 1.8 5.2L15 8l-5.2 1.8L8 15 6.2 9.8 1 8l5.2-1.8Z"/></svg>';
const svg = (body, box = "0 0 32 32") => `<svg viewBox="${box}" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ICONS = {
  humeur: svg('<path d="M7 14h15v4a7 7 0 0 1-7 7h-1a7 7 0 0 1-7-7z"/><path d="M22 15h2a2.5 2.5 0 0 1 0 5h-2.3"/><path d="M5 27h21"/><path d="M12 10c-1-1.5 1-2.5 0-4M16 10c-1-1.5 1-2.5 0-4"/><path d="M26 5l.6 1.2 1.2.6-1.2.6-.6 1.2-.6-1.2-1.2-.6 1.2-.6z"/>'),
  emotions: svg('<path d="M16 26s-9-5.6-9-12.2A4.8 4.8 0 0 1 16 11a4.8 4.8 0 0 1 9 2.8C25 20.4 16 26 16 26z"/><path d="M26 4l.7 1.4 1.4.7-1.4.7-.7 1.4-.7-1.4-1.4-.7 1.4-.7zM6 5l.5 1 1 .5-1 .5-.5 1-.5-1-1-.5 1-.5z"/>'),
  decor: svg('<path d="M7 27V12a9 9 0 0 1 18 0v15z"/><path d="M16 4v23M7 16h18"/><path d="M4 27h24"/><path d="M13.5 9.5a2.6 2.6 0 1 0 2.5 3.4 2 2 0 0 1-2.5-3.4z"/>'),
  noirceur: svg('<path d="M20 6a10 10 0 1 0 6.5 15.5A8 8 0 0 1 20 6z"/><path d="M24 9l.6 1.2 1.2.6-1.2.6-.6 1.2-.6-1.2-1.2-.6 1.2-.6z"/><path d="M27 15l.4.8.8.4-.8.4-.4.8-.4-.8-.8-.4.8-.4z"/>'),
  spice: svg('<path d="M16 28c-5 0-8-3.4-8-7.8 0-4.6 3.6-6.6 4.6-11.2 2.8 1.6 3.6 4.4 3.4 6.4 1.2-1 2-2.6 2-4.4 3.4 2.4 6 5.6 6 9.4 0 4.4-3 7.6-8 7.6z"/><path d="M16 28c-2 0-3.4-1.4-3.4-3.4 0-2.2 2-3.2 2.4-5.2 1.6 1 2.6 2.6 2.6 4 .6-.4 1-1.2 1-2 1 1 1.6 2.2 1.6 3.4 0 1.8-1.6 3.2-4.2 3.2z"/>'),
  pages: svg('<path d="M4 9c4-1.5 8-1.5 12 1 4-2.5 8-2.5 12-1v15c-4-1.5-8-1.5-12 1-4-2.5-8-2.5-12-1z"/><path d="M16 10v15"/><path d="M7 13c2-.6 4-.6 6 .3M7 17c2-.6 4-.6 6 .3M19 13.3c2-.9 4-.9 6-.3"/>'),
  piment: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 9c0-2.5 1.8-4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path class="piment-body" d="M10.5 11.5c3.5-2.6 9-2.1 11 1.4 2.5 4.2-.7 12-7.5 16.9-1.4 1-3.2 0-2.8-1.6.9-4.6-.7-8.1-2.8-10.9-1.4-1.9-.4-4.6 2.1-5.8z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  status: svg('<path d="M9 5h13v21.5l-6.5-4.8L9 26.5zM13 9.5h5m-5 3h4"/><path d="M25.9 7.5v4m-2-2h4m-22.8 9.5c-2.6.6-3.6 2.2-3 4.1 2-.4 3.1-1.8 3-4.1" opacity=".7"/>'),
  check: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
export const detailStatuses = [
  {value:'À lire',label:'À lire',art:ICONS.status},
  {value:'En cours',label:'En cours',art:svg('<path d="M5 8c4-1 7 0 11 3 4-3 7-4 11-3v17c-4-1-7 0-11 2-4-2-7-3-11-2zM16 11v16M8 14c2 0 4 .6 5 1.5m-5 3c2 0 4 .5 5 1.5m6-4.5c1-1 3-1.5 5-1.5"/><path d="M26 3v3m-1.5-1.5h3M3 15v2.5" opacity=".7"/>')},
  {value:'Terminé',label:'Lu',art:svg('<path d="M7 6h16a2 2 0 0 1 2 2v15H9a2 2 0 0 0 0 4h16M9 6a2 2 0 0 0-2 2v17m6-10 2.6 2.5 4.8-5.5"/><path d="M27.5 9v3m-1.5-1.5h3M6 3v3m-1.5-1.5h3" opacity=".7"/>')},
];
ICONS.envies = ICONS.humeur;
ICONS.saisons = svg('<path d="M7 9h18v16H7zM7 14h18M12 6v5M20 6v5"/><path d="M16 17.5l.8 1.6 1.7.3-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.3z"/>');
// Le petit dessin d'une saison, au trait.
function saisonIcon(id, className) {
  const icon = make("span", className);
  icon.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${SAISON_ICONES[id]}</svg>`;
  return icon;
}
// Décembre 2026 : « Ses envies » remplace l'humeur et le ressenti, « Sa saison » arrive, le décor quitte le formulaire.
const SLIDES = [
  {key: "envies", title: "Ses envies", list: ENVIES, nothing: "Rien trouvé sur ce qu'il fait vivre."},
  {key: "saisons", title: "Sa saison", list: SAISONS, nothing: "Pas de saison trouvée."},
  {key: "noirceur", title: "Son côté sombre"},
];
const SPICE_SLIDE = {key: "spice", title: "Ça chauffe ?"};

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function makeReadingArt(group, id, className = "") {
  const node = make("span", `reading-mood-art ${className}`.trim());
  node.style.setProperty("--mood-art", `url("./art/reading-${group}/${id}.webp")`);
  node.setAttribute("aria-hidden", "true");
  return node;
}

const analyses=new WeakMap();
// Ses genres, sous-genres et tropes : l'analyse choisit uniquement dans ce vocabulaire.
let vocabulary=null;
export function setVocabulary(value) { vocabulary=value; }

async function askServer(book, context, signal, phase) {
  const params={title:book.title || "",author:book.author || "",isbn:book.isbn || (book.isbns?.length===1 ? book.isbns[0] : "") || "",
    series:book.series || book.saga || "",volume:book.volume || "",publicationDate:book.publicationDate || "",
    publisher:book.publisher || "",language:book.language || "",format:book.format || book.type || "",
    genres:[...(book.genres || []),...(book.subgenres || []),...(book.subjects || [])].slice(0,20).join("|"),
    summary:(book.summary || "").slice(0,4000),phase,vocabulaire:vocabulary,rechercheWeb:context?.rechercheWeb,toc:context?.toc,opening:context?.opening,ending:context?.ending};
  const {data,error}=await compteLecture.db.functions.invoke("catalogue",{body:{action:"promesse",params},signal});
  return error ? null : data;
}

export async function searchImportWeb(book,context,signal) {
  return askServer(book,context,AbortSignal.any([signal,AbortSignal.timeout(50000)]),"recherche-web");
}

export function beginAnalysis(book, context, signal) {
  if (!analyses.has(book)) {
    const deadline=AbortSignal.timeout(95000);
    const active=signal ? AbortSignal.any([signal,deadline]) : deadline;
    analyses.set(book,askServer(book,context,active).catch(()=>null));
  }
  return analyses.get(book);
}

export function forgetAnalysis(book) { analyses.delete(book); }

export function reuseAnalysis(book,pending) {
  analyses.set(book,pending);
}

export async function findPromesse(book, signal) {
  let server = null;
  const sources = {};
  try {
    server = await beginAnalysis(book,null,signal);
    if (server?.sources) Object.assign(sources, server.sources);
    else sources.serveur = server ? "ancienne version" : "pas de réponse";
    if (server && !Object.values(server.promesse || {}).some(value => Array.isArray(value) ? value.length : value != null)) sources.serveur = "rien trouvé";
  } catch (error) {
    sources.serveur = `erreur ${String(error?.message || "").slice(0, 40)}`;
  }
  if (signal?.aborted) return null;
  const fromServer = server ? fillGaps(emptyPromesse(), server.promesse) : emptyPromesse();
  // Les émotions et décors proposés par l'analyse sont gardés ; les mots-clés de la présentation ne servent qu'en secours.
  const presentation = readingPresentation(book);
  if (!fromServer.emotions.length) fromServer.emotions = inferReadingFeelings(presentation).slice(0, 3);
  if (!fromServer.decor.length) fromServer.decor = inferPreciseDecors(presentation).slice(0, 2);
  fromServer.humeur = fromServer.humeur.slice(0, 2);
  // Les envies et la saison se déduisent de ce que l'analyse a trouvé.
  if (!fromServer.envies?.length) fromServer.envies = deriveEnvies(fromServer);
  if (!fromServer.saisons?.length) fromServer.saisons = deriveSaisons(fromServer, book.genres || []);
  return {promesse: fromServer, romance: Boolean(server?.romance), sources};
}

// moodElsewhere : le côté sombre et le piment se règlent ailleurs (« En bref » du crayon) ; onMood suit leurs valeurs.
export function mountPromesse(section, {onPages, signal, moodElsewhere = false, onMood} = {}) {
  let state = emptyPromesse();
  let touched = new Set();
  let loading = false;
  let notFound = false;
  let request = null;
  let open = true;
  let bookKey = "";
  let sources = null;

  section.replaceChildren();
  const heading = make("h3", "ep-promesse-heading");
  const head = make("button", "ep-summary-heading ep-promesse-head cursor-interaction");
  head.type = "button";
  head.setAttribute("aria-expanded", "true");
  const title = make("span", "ep-promesse-title");
  title.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8c-3-2-6-2-10-1v13c4-1 7-1 10 1 3-2 6-2 10-1V7c-3-.7-5-.7-7 0M12 9v12"/><path d="m16 1 .8 2.3L19 4l-2.2.8L16 7l-.8-2.2L13 4l2.2-.7Z"/></svg>';
  title.append(document.createTextNode("Ce qu’il me promet"));
  head.append(title);
  heading.append(head);
  const body = make("div", "ep-promesse-body");
  body.id = "ep-promesse-body";
  head.setAttribute("aria-controls", body.id);
  const track = make("div", "ep-promesse-track");
  track.setAttribute("role", "group");
  track.setAttribute("aria-roledescription", "carrousel");
  track.setAttribute("aria-label", "Questions sur ce que le livre promet");
  const dots = make("div", "ep-promesse-dots");
  dots.setAttribute("role", "group");
  dots.setAttribute("aria-label", "Questions du carrousel");
  const trace = make("p", "ep-promesse-trace");
  trace.hidden = true;
  body.append(track, dots, trace);
  section.append(heading, body);

  head.addEventListener("click", () => setOpen(!open));

  function setOpen(next) {
    open = next;
    head.setAttribute("aria-expanded", String(open));
    body.hidden = !open;
    section.classList.toggle("is-closed", !open);
    if (open) { body.classList.remove("is-opening"); void body.offsetWidth; body.classList.add("is-opening"); }
  }



  function slideShell(slide, index, total) {
    const node = make("section", `ep-promesse-slide slide-${slide.key}`);
    node.setAttribute("role", "group");
    node.setAttribute("aria-roledescription", "question");
    node.setAttribute("aria-label", `${index + 1} sur ${total} : ${slide.title}`);
    node.append(slideHeading(slide));
    return node;
  }
  function slideHeading(slide) {
    const top = make("header", "ep-promesse-slide-head");
    const icon = make("span", "ep-promesse-icon");
    icon.innerHTML = ICONS[slide.key];
    top.append(icon, make("h4", "ep-promesse-question", slide.title));
    return top;
  }

  function goTo(index) {
    const target = track.children[index];
    if (!target) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({left: target.offsetLeft - track.offsetLeft, behavior: reduce ? "auto" : "smooth"});
  }

  function nothingLine(slide) {
    if (!notFound || loading || touched.has(slide.key)) return null;
    const value = state[slide.key];
    if (Array.isArray(value) ? value.length : value != null) return null;
    return make("p", "ep-promesse-nothing", `${slide.nothing || "Rien trouvé."} Choisis si tu le sais, sinon passe.`);
  }

  function checklist(slide, index, node) {
    if (loading && !touched.has(slide.key)) {
      const ghost = make("div", "ep-promesse-checks is-loading");
      ghost.setAttribute("aria-hidden", "true");
      for (const _ of slide.list) ghost.append(make("span", "ep-promesse-ghost"));
      node.append(ghost);
      return;
    }
    const line = nothingLine(slide);
    if (line) node.append(line);
    const grid = make("div", "ep-promesse-checks");
    for (const [id, label, detail, group, drawing] of slide.list) {
      const option = make("label", "ep-promesse-check cursor-interaction");
      const input = make("input");
      input.type = "checkbox";
      input.className = "sr-only";
      input.value = id;
      input.checked = state[slide.key].includes(id);
      const box = make("span", "ep-promesse-box");
      box.innerHTML = ICONS.check;
      const text = make("span", "ep-promesse-label");
      text.append(make("b", "", label));
      if (detail) text.append(make("small", "", detail));
      const art = slide.key === "decor" ? make("img", "ep-choice-art")
        : slide.key === "saisons" ? saisonIcon(id, "ep-choice-art")
        : makeReadingArt(group, drawing, "ep-choice-art");
      if (slide.key === "decor") {
        art.alt = "";
        art.src = "./art/pal-decors/" + id + ".webp";
      }
      option.append(input, box, art, text);
      input.addEventListener("change", () => {
        touched.add(slide.key);
        const list = state[slide.key].filter(value => value !== id);
        if (input.checked) list.push(id);
        state = {...state, [slide.key]: list};
        refreshEmpty(slide, index, node);
      });
      grid.append(option);
    }
    node.append(grid);
    node.append(make("div", "ep-promesse-empty-slot"));
    refreshEmpty(slide, index, node);
  }

  function refreshEmpty(slide, index, node) {
    const slot = node.querySelector(".ep-promesse-empty-slot");
    if (!slot) return;
    const empty = Array.isArray(state[slide.key]) ? !state[slide.key].length : state[slide.key] == null;
    slot.replaceChildren();
    if (!empty) return;
    const line = make("div", "ep-promesse-empty");
    line.append(make("p", "", "Tu ne sais pas encore ? Laisse vide, ça ira."));
    const skip = make("button", "ep-promesse-skip cursor-interaction", "Passer");
    skip.type = "button";
    skip.addEventListener("click", () => goTo(index + 1));
    line.append(skip);
    slot.append(line);
  }

  function darkness(slide, index, node) {
    const line = nothingLine({...slide, nothing: "Rien trouvé sur son côté sombre."});
    if (line) node.append(line);
    const value = state.noirceur;
    const wrap = make("div", `ep-promesse-range${value == null ? " is-unset" : ""}${loading && !touched.has("noirceur") ? " is-loading" : ""}`);
    const input = make("input");
    input.type = "range";
    input.min = "1";
    input.max = "5";
    input.step = "1";
    input.value = String(value ?? 3);
    input.setAttribute("aria-label", "Son côté sombre, de Doux à Dark");
    const ticks = make("div", "ep-promesse-ticks");
    ticks.setAttribute("aria-hidden", "true");
    for (const [level, word] of NOIRCEUR) {
      const tick = make("span", "", word);
      tick.dataset.level = String(level);
      ticks.append(tick);
    }
    const said = make("p", "ep-promesse-said");
    said.setAttribute("aria-live", "polite");
    // Revenir à « Pas encore réglée », comme on peut éteindre les piments.
    const reset = make("button", "ep-promesse-reset cursor-interaction", "Effacer");
    reset.type = "button";
    reset.setAttribute("aria-label", "Effacer le côté sombre");
    reset.addEventListener("click", () => {
      touched.add("noirceur");
      state = {...state, noirceur: null};
      wrap.classList.add("is-unset");
      input.value = "3";
      describe();
      input.focus({preventScroll: true});
    });
    const describe = () => {
      const level = state.noirceur;
      reset.hidden = level == null;
      if (level == null) {
        said.replaceChildren(make("b", "", "Pas encore réglée"));
        input.setAttribute("aria-valuetext", "Pas encore réglée");
        for (const tick of ticks.children) tick.classList.remove("on");
        return;
      }
      const [, word, meaning] = NOIRCEUR[level - 1];
      const warnings = level >= 3 && state.avertissements?.length ? ` : ${state.avertissements.slice(0, 3).join(", ")}` : "";
      said.replaceChildren(make("b", "", word), ` · ${meaning}${warnings}`);
      input.setAttribute("aria-valuetext", word);
      for (const tick of ticks.children) tick.classList.toggle("on", Number(tick.dataset.level) === level);
    };
    const set = () => {
      touched.add("noirceur");
      state = {...state, noirceur: Number(input.value)};
      wrap.classList.remove("is-unset");
      describe();
    };
    input.addEventListener("input", set);
    input.addEventListener("pointerdown", () => { if (state.noirceur == null) set(); });
    input.addEventListener("keydown", () => { if (state.noirceur == null) set(); });
    wrap.append(input, ticks);
    const saidRow = make("div", "ep-promesse-said-row");
    saidRow.append(said, reset);
    node.append(wrap, saidRow);
    describe();
  }

  function spice(slide, index, node) {
    const line = nothingLine({...slide, nothing: "Rien trouvé sur ses scènes."});
    if (line) node.append(line);
    const row = make("div", `ep-promesse-piments${state.spice == null ? " is-unset" : ""}${loading && !touched.has("spice") ? " is-loading" : ""}`);
    row.setAttribute("role", "radiogroup");
    row.setAttribute("aria-label", "Ça chauffe ?");
    const said = make("p", "ep-promesse-said");
    said.setAttribute("aria-live", "polite");
    const draw = () => {
      const level = state.spice;
      row.classList.toggle("is-unset", level == null);
      [...row.children].forEach((button, i) => {
        button.classList.toggle("on", level != null && i < level);
        button.setAttribute("aria-checked", String(level === i + 1));
      });
      if (level == null) said.replaceChildren(make("b", "", "Pas encore réglé"));
      else said.replaceChildren(make("b", "", SPICE[level][1]), ` · ${SPICE[level][2]}`);
    };
    for (let i = 1; i <= 5; i += 1) {
      const button = make("button", `ep-promesse-piment cursor-interaction p${i}`);
      button.type = "button";
      button.setAttribute("role", "radio");
      button.setAttribute("aria-label", SPICE[i][1]);
      button.innerHTML = ICONS.piment;
      button.addEventListener("click", () => {
        touched.add("spice");
        // Retoucher le dernier piment allumé l'éteint
        state = {...state, spice: state.spice === i ? i - 1 : i};
        draw();
      });
      row.append(button);
    }
    node.append(row, said);
    draw();
  }

  // Crayon et formulaire « à lire » : les choix s'affichent comme sur la fiche, à la suite et dans le même ordre.
  let pickBox = null;
  let stripWatch = null;
  function renderPick() {
    const order = ["envies", "saisons"].map(key => SLIDES.find(slide => slide.key === key));
    track.hidden = true;
    dots.hidden = true;
    pickBox?.remove();
    pickBox = make("div", "ep-prom-pick");
    body.insertBefore(pickBox, trace);
    const choices = [];
    const describe = (said, id) => {
      const envies = ENVIES.filter(([key]) => state.envies.includes(key));
      const shown = envies.find(([key]) => key === id) || envies[0];
      if (shown) said.replaceChildren(make("b", "", shown[1]), ` · ${shown[2]}`);
      else said.textContent = "Touche une envie pour la voir en détail.";
    };
    const paint = () => {
      for (const {node, key, id} of choices) node.setAttribute("aria-pressed", String(state[key].includes(id)));
      pickBox.querySelectorAll("[data-count]").forEach(badge => {
        const n = state[badge.dataset.count].length;
        badge.textContent = n ? String(n) : "";
        badge.hidden = !n;
      });
    };
    // Une envie : son dessin rond et son mot. Une saison : une tuile, le dessin au-dessus du mot.
    const choice = (slide, [id, name, , group, drawing]) => {
      const tile = slide.key === "saisons";
      const node = make("button", (tile ? "ep-prom-pick-tile" : "ep-prom-pick-choice") + " cursor-interaction");
      node.type = "button";
      if (tile) node.append(saisonIcon(id, "ep-prom-pick-icon"), make("span", "ep-prom-pick-name", name));
      else {
        const tick = make("span", "ep-prom-pick-tick");
        tick.innerHTML = ICONS.check;
        node.append(makeReadingArt(group, drawing, "ep-prom-pick-art"), tick, make("span", "ep-prom-pick-name", name));
      }
      node.addEventListener("click", () => {
        touched.add(slide.key);
        const list = state[slide.key];
        state = {...state, [slide.key]: list.includes(id) ? list.filter(value => value !== id) : [...list, id]};
        paint();
        const said = slide.key === "envies" && pickBox.querySelector(".ep-prom-pick-said");
        if (said) describe(said, id);
      });
      choices.push({node, key: slide.key, id});
      return node;
    };
    for (const slide of order) {
      const block = make("section", `ep-prom-pick-block is-${slide.key}`);
      block.setAttribute("role", "group");
      block.setAttribute("aria-label", slide.title);
      const head = make("p", "ep-prom-pick-label");
      head.innerHTML = SPARKLE;
      const count = make("span", "ep-prom-pick-count");
      count.dataset.count = slide.key;
      head.append(make("span", "", slide.title), count);
      block.append(head);
      const line = nothingLine(slide);
      if (line) block.append(line);
      const strip = false;
      const grid = make("div", slide.key === "saisons" ? "ep-prom-pick-tiles" : "ep-prom-pick-grid");
      if (loading && !touched.has(slide.key)) {
        grid.classList.add("is-loading");
        grid.setAttribute("aria-hidden", "true");
        for (let i = 0; i < (slide.key === "saisons" ? 4 : 6); i += 1) grid.append(make("span", "ep-prom-pick-ghost"));
      } else {
        for (const item of slide.list) grid.append(choice(slide, item));
      }
      block.append(grid);
      if (slide.key === "envies" && !grid.classList.contains("is-loading")) {
        const said = make("p", "ep-prom-pick-said");
        said.setAttribute("aria-live", "polite");
        describe(said);
        block.append(said);
      }
      pickBox.append(block);
      // Le premier décor choisi est amené dans le bandeau, dès que l'onglet s'affiche.
      if (strip && !loading) {
        stripWatch?.disconnect();
        stripWatch = new ResizeObserver(() => {
          if (!grid.clientWidth) return;
          stripWatch.disconnect();
          const first = choices.find(({key, id}) => key === "decor" && state.decor.includes(id));
          if (first) grid.scrollLeft += first.node.getBoundingClientRect().left - grid.getBoundingClientRect().left;
        });
        stripWatch.observe(grid);
      }
    }
    paint();
    onMood?.({noirceur: state.noirceur, spice: state.spice});
  }

  function render() {
    if (moodElsewhere) { renderPick(); return; }
    const list = moodElsewhere ? SLIDES.filter(slide => slide.list) : SLIDES;
    const keep = track.scrollLeft;
    observer.disconnect();
    track.replaceChildren(...list.map((slide, index) => {
      const node = slideShell(slide, index, list.length);
      if (slide.list) checklist(slide, index, node);
      else {
        darkness(slide, index, node);
        node.append(slideHeading(SPICE_SLIDE));
        spice(SPICE_SLIDE, index, node);
      }
      return node;
    }));
    dots.replaceChildren(...list.map((slide,index) => {
      const button = make("button");
      button.type = "button";
      button.setAttribute("aria-label", slide.title);
      button.append(make("i"));
      button.addEventListener("click", () => goTo(index));
      return button;
    }));
    // La liste des sources consultées sert au diagnostic : elle n'est jamais montrée.
    trace.hidden = true;
    observer.observe(track);
    for (const slide of track.children) observer.observe(slide,{box:'border-box'});
    track.scrollLeft = keep;
    updateDots();
    onMood?.({noirceur: state.noirceur, spice: state.spice});
  }

  function updateDots() {
    const width = (track.children[1]?.offsetLeft - track.children[0]?.offsetLeft) || track.clientWidth || 1;
    const index = Math.round(track.scrollLeft / width);
    [...dots.children].forEach((dot,i) => {
      dot.firstChild.classList.toggle("on", i === index);
      dot.setAttribute("aria-current", i === index ? "step" : "false");
    });
    const active = track.children[index];
    if (!active?.offsetHeight) return;
    let height = active.offsetHeight;
    if (track.closest('[data-format="phone"]') && width > 0) {
      const position = track.scrollLeft / width;
      for (const i of [Math.floor(position), Math.ceil(position)]) {
        height = Math.max(height, track.children[i]?.offsetHeight || 0);
      }
    }
    track.style.height = height + "px";
  }
  track.addEventListener("scroll", updateDots, {passive: true});

  const observer = new ResizeObserver(updateDots);
  observer.observe(track);
  signal?.addEventListener("abort",()=>observer.disconnect(),{once:true});

  const collected=new WeakMap();
  function collect(book, metadata) {
    if (!collected.has(book)) {
      const result=Promise.resolve(metadata).then(()=>{
        if (signal?.aborted) return null;
        const deadline=AbortSignal.timeout(38000);
        return findPromesse(book,signal ? AbortSignal.any([signal,deadline]) : deadline);
      }).catch(()=>null);
      collected.set(book,result);
    }
    return collected.get(book);
  }

  let pending;
  function prefill(book, summaryReady) {
    const key = [book?.id, book?.title, book?.author].join("|");
    if (!book || key === bookKey) return pending;
    bookKey = key;
    pending = fill(book, summaryReady);
    return pending;
  }
  async function fill(book, summaryReady) {
    request?.abort();
    const controller = new AbortController();
    request = controller;
    if (book.promesse) {
      state = {...emptyPromesse(), ...book.promesse, humeur: normalizeHumeurs(book.promesse.humeur), envies: enviesOf(book), saisons: saisonsOf(book)};
      onPages?.(book,state.pages);
      loading = false;
      notFound = false;
      render();
      return;
    }
    loading = true;
    notFound = false;
    render();
    // Les réponses du formulaire utilisent la notice enrichie et sa pagination.
    const result = await collect(book,summaryReady);
    if (controller.signal.aborted) return;
    sources = result?.sources || null;
    const found = {...result?.promesse};
    if (globalThis.BookMetadata.editionPages(book.pageCount)) found.pages=book.pageCount;
    if (controller.signal.aborted) return;
    const kept = Object.fromEntries([...touched].map(name => [name, state[name]]));
    state = {...fillGaps(emptyPromesse(), found || {}), ...kept};
    onPages?.(book,state.pages);
    loading = false;
    notFound = true;
    render();
  }

  function retry(book,metadata) {
    collected.delete(book);
    bookKey="";
    return prefill(book,metadata);
  }

  function clear() {
    request?.abort();
    pending = null;
    state = emptyPromesse();
    touched = new Set();
    loading = false;
    notFound = false;
    bookKey = "";
    sources = null;
    setOpen(true);
    render();
  }

  function setVisible(visible) {
    const was = !section.hidden;
    section.hidden = !visible;
    if (visible && !was) setOpen(true);
  }

  function values() {
    const result = {...state};
    const filled = result.envies.length || result.saisons.length || result.humeur.length || result.emotions.length || result.decor.length ||
      result.noirceur != null || result.spice != null || result.pages != null;
    return filled || touched.size ? result : null;
  }

  // Réglé depuis « En bref » : la valeur part avec le reste de la promesse.
  function setMood(name, value) {
    touched.add(name);
    state = {...state, [name]: value};
  }

  render();
  const isTouched = () => touched.size > 0;
  return {collect, prefill, retry, clear, values, setVisible, isTouched, setMood};
}

export function renderPalDetail(root,book,save,statusChange,favorite,sheetLink,actions={}) {
  const node=(tag,cls,text)=>make(tag,cls,text);
  const hero=node('div','pal-detail-hero'), meta=node('div','pal-detail-meta');
  const cover=node('img','pal-detail-cover');cover.alt=book.title;
  if(book.coverData)cover.src=book.coverData;else cover.hidden=true;
  hero.append(cover,meta);
  const title=node('div','pal-detail-title');
  title.append(node('h1','',book.title));
  const info=node('details','pal-detail-info'), icon=node('summary','','ⓘ');
  icon.setAttribute('aria-label','Informations sur l’édition');
  const pages=book.promesse?.pages || book.pageCount || book.pages;
  // « Paru le 8 février 2018 · 420 pages » (au lieu de la date brute 2018-02-08).
  const released = (() => {
    const raw = String(book.publicationDate || '').trim();
    const m = raw.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/);
    if (!m) return raw && 'Paru le ' + raw;
    const months = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
    const month = months[Number(m[2]) - 1], day = Number(m[3]);
    if (month && day > 0) return `Paru le ${day === 1 ? '1er' : day} ${month} ${m[1]}`;
    return month ? `Paru en ${month} ${m[1]}` : `Paru en ${m[1]}`;
  })();
  const edition = [released,pages && pages+' pages'].filter(Boolean);
  // La fiche passe en onglets (livre en cours, lu ou à lire), et « En bref » donne déjà la sortie et les pages.
  const tabbed = ['En cours','Terminé','À lire'].includes(book.status);
  if (edition.length && !tabbed) {
    info.append(icon,node('div','',edition.join('\n')));
    title.append(info);
  }
  meta.append(title);
  const series=sagaLine(book);
  // Le genre n'est plus une pastille dans l'en-tête : il ouvre le cadre « Sous-genres / Tropes ».
  for(const [cls,text] of [['pal-detail-author',book.author&&'par '+book.author],['pal-detail-series',series]])if(text)meta.append(node('div',cls,text));
  // En-tête en petit cadre : une ligne par info, libellé en petites capitales à gauche, valeur à droite.
  const controls=node('div','pal-detail-controls pal-detail-box');
  const statusField = node('div','pal-detail-status pal-row');
  const statusCaption = 'Statut';
  statusField.append(node('span','pal-row-label',statusCaption));
  const disclosure = node('details');
  // « Écouté » (demande de la lectrice, 2 janvier 2027) : fini en audio, dans l'app ou dans une autre.
  const ears = actions.listening && globalThis.ElpEcouteAilleurs;
  const heardStatus = ears ? {value:'Terminé',label:'Écouté',art:ears.CASQUE} : null;
  const statuses = heardStatus ? [...detailStatuses,heardStatus] : detailStatuses;
  const selectedStatus = heardStatus && globalThis.ElpEcoutes.byEar(book) ? heardStatus : detailStatuses.find(item => item.value === book.status);
  const statusLabel = selectedStatus?.label || book.status;
  const trigger = node('summary');
  if (selectedStatus) trigger.innerHTML = selectedStatus.art;
  trigger.append(node('span','',statusLabel));
  trigger.dataset.palStatusTrigger = '';
  trigger.setAttribute('aria-label',statusCaption+' : '+statusLabel);
  const statusMenu = node('div','pal-detail-status-menu');
  statusMenu.setAttribute('role','group');
  statusMenu.setAttribute('aria-label','Statuts de lecture');
  for (const item of statuses) {
    const option = node('button');
    option.type = 'button';
    option.innerHTML = item.art;
    option.append(node('span','',item.label));
    option.setAttribute('aria-pressed',String(item === selectedStatus));
    option.onclick = () => {
      disclosure.open = false;
      trigger.focus();
      if (item === selectedStatus) return;
      // De « Écouté » à « Lu », ou l'inverse : le livre est fini dans les deux cas, seule la façon change.
      if (item === heardStatus || selectedStatus === heardStatus && heardStatus && item.value === 'Terminé') void actions.listening.finish(item === heardStatus);
      else void save(statusChange(book,item.value),{focusStatus:true});
    };
    statusMenu.append(option);
  }
  // « Je l'écoute ailleurs » (choix de la lectrice, 1er janvier 2027) : en plus du statut, après un trait. Fini, c'est « Écouté » ou « Lu ».
  const away = book.status === 'Terminé' ? null : ears;
  if (away) {
    const {on,change} = actions.listening;
    if (on) trigger.firstElementChild.outerHTML = away.CASQUE;
    const row = away.toggleRow('ec-row','Je l’écoute ailleurs',on);
    row.onclick = async () => {
      if (row.getAttribute('aria-busy')) return;
      row.setAttribute('aria-busy','true');
      row.setAttribute('aria-checked',String(!on));
      await change(!on);
    };
    statusMenu.append(node('i','ec-rule'),row);
  }
  disclosure.append(trigger,statusMenu);
  disclosure.addEventListener('focusout',event => {
    if (event.relatedTarget && !disclosure.contains(event.relatedTarget)) disclosure.open = false;
  });
  disclosure.addEventListener('keydown',event => {
    if (event.key !== 'Escape' || !disclosure.open) return;
    event.preventDefault();
    disclosure.open = false;
    trigger.focus();
  });
  statusField.append(disclosure);
  controls.append(statusField);
  // Priorité : le même petit menu que le statut, avec une icône par priorité.
  function priorityMenu() {
    const star = (cx, cy, r) => `M${cx} ${cy-r}L${cx+r*.28} ${cy-r*.28}L${cx+r} ${cy}L${cx+r*.28} ${cy+r*.28}L${cx} ${cy+r}L${cx-r*.28} ${cy+r*.28}L${cx-r} ${cy}L${cx-r*.28} ${cy-r*.28}z`;
    // La moitié gauche de l'étoile, remplie pour « Bientôt ».
    const half = (cx, cy, r) => `M${cx} ${cy-r}L${cx} ${cy+r}L${cx-r*.28} ${cy+r*.28}L${cx-r} ${cy}L${cx-r*.28} ${cy-r*.28}z`;
    // Une étoile qui se remplit : vide (plus tard), à moitié (bientôt), pleine (en priorité).
    const arts = [svg(`<path d="${star(16,16,11)}"/>`), svg(`<path d="${star(16,16,11)}"/><path d="${half(16,16,11)}" fill="currentColor"/>`), svg(`<path d="${star(15,17,10)}" fill="currentColor"/><path d="${star(26,6,3)}"/>`)];
    const choices = [['Plus tard','Plus tard'],['Bientôt','Bientôt'],['En premier','En priorité']].map(([value,label],i) => ({value,label,art:arts[i]}));
    const current = choices.find(item => item.value === (book.readingPriority || 'Bientôt')) || choices[1];
    const field = node('div','pal-detail-status pal-detail-priority pal-row');
    field.append(node('span','pal-row-label','Priorité'));
    const box = node('details');
    const summary = node('summary');
    summary.innerHTML = current.art;
    summary.append(node('span','',current.label));
    summary.dataset.palPriorityTrigger = '';
    summary.setAttribute('aria-label','Priorité : '+current.label);
    const menu = node('div','pal-detail-status-menu');
    menu.setAttribute('role','group');
    menu.setAttribute('aria-label','Priorités de lecture');
    for (const item of choices) {
      const option = node('button');
      option.type = 'button';
      option.innerHTML = item.art;
      option.append(node('span','',item.label));
      option.setAttribute('aria-pressed',String(item === current));
      option.onclick = () => {
        box.open = false;
        summary.focus();
        if (item !== current) void save({readingPriority:item.value});
      };
      menu.append(option);
    }
    box.append(summary,menu);
    box.addEventListener('focusout',event => {
      if (event.relatedTarget && !box.contains(event.relatedTarget)) box.open = false;
    });
    box.addEventListener('keydown',event => {
      if (event.key !== 'Escape' || !box.open) return;
      event.preventDefault();
      box.open = false;
      summary.focus();
    });
    field.append(box);
    controls.append(field);
  }
  // « Commencé le 3 décembre », « Commencé en décembre » : l'année seulement si ce n'est pas l'année en cours.
  function datePhrase(value, verb) {
    const iso = typeof value==='string' && value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const parts = iso ? {year:iso[1],month:iso[2],day:iso[3]} : (value && typeof value==='object' ? value : null);
    const months = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
    let label = verb+' le', date = '';
    if (parts) {
      const day = Number(parts.day), month = Number(parts.month), year = Number(parts.year);
      const monthName = months[month-1] || '';
      const yearText = year > 0 && year !== new Date().getFullYear() ? String(year) : '';
      if (day > 0 && monthName) date = [day === 1 ? '1er' : String(day), monthName, yearText].filter(Boolean).join(' ');
      else if (monthName) { label = verb+' en'; date = [monthName, yearText].filter(Boolean).join(' '); }
      else if (year > 0) { label = verb+' en'; date = String(year); }
    } else if (typeof value === 'string') date = value;
    return [label, date];
  }
  const ongoing = book.status === 'En cours';
  // Livre lu : la date de fin est déjà sur la carte « Relire le livre », le cadre ne la répète pas.
  // Livre en cours : la date de début est dans l'onglet « Progression ».
  if (book.status === 'À lire') priorityMenu();
  if (sheetLink && book.status === 'Terminé') controls.append(sheetLink);
  meta.append(controls);root.replaceChildren(hero);
  const tags=node('div','pal-detail-tags');
  const genres=(book.genres || []).filter(Boolean);
  for(const [label,values] of [[genres.length>1?'Genres':'Genre',genres],['Sous-genres',book.subgenres],['Tropes',book.tropes]])if(values?.length){
    // Chaque élément reste entier en fin de ligne, et le « · » reste collé à celui qui le précède.
    const list=node('span');
    values.forEach((value,index)=>{
      const item=node('span','pal-detail-tag',value);
      if(index<values.length-1){item.append(' ');const dot=node('span','','·');dot.setAttribute('aria-hidden','true');item.append(dot);list.append(item,' ');}
      else list.append(item);
    });
    const title=node('i');title.innerHTML=SPARKLE;title.append(label);
    const row=node('div');row.append(title,list);tags.append(row);
    // Une longue liste de tropes se replie après trois lignes ; « + 8 » montre le reste.
    if(label==='Tropes'){
      list.classList.add('pal-tags-folded');
      const more=node('button','pal-tags-more cursor-interaction');
      more.type='button';more.hidden=true;
      const fit=()=>{
        if(!list.isConnected||!list.classList.contains('pal-tags-folded'))return;
        const bottom=list.getBoundingClientRect().bottom;
        const hidden=[...list.querySelectorAll('.pal-detail-tag')].filter(tag=>tag.getBoundingClientRect().top>=bottom-1).length;
        // Un ou deux tropes de plus : on les montre tout de suite, sans bouton.
        if(hidden && hidden<=2){list.classList.remove('pal-tags-folded');more.hidden=true;return;}
        more.hidden=!hidden;
        more.textContent='+ '+hidden;
        more.setAttribute('aria-label',hidden+' tropes de plus');
      };
      more.addEventListener('click',()=>{
        const open=list.classList.toggle('pal-tags-folded');
        if(!open){more.textContent='Réduire';more.removeAttribute('aria-label');}
        else fit();
      });
      row.append(more);
      requestAnimationFrame(fit);
      if('ResizeObserver' in window)new ResizeObserver(fit).observe(list);
    }
  }
  if(tags.childElementCount)root.append(tags);
  // Livre à lire sans « Ce qu'il me promet » : une invitation à le remplir, qui ouvre le crayon sur l'onglet Promesse.
  const pileBook=book.status==='À lire';
  const promiseFilled=(()=>{const p=book.promesse||{};return enviesOf(book).length||saisonsOf(book).length||p.noirceur!=null||p.spice!=null;})();
  const fillable=pileBook&&!promiseFilled&&typeof actions.fillPromesse==='function';
  function fillLink(){
    const link=node('button','pal-fill-promesse cursor-interaction');
    link.type='button';
    link.innerHTML=SPARKLE;
    link.append(node('span','','Remplir ce qu’il me promet'),node('span','pal-fill-arrow','›'));
    link.addEventListener('click',()=>actions.fillPromesse());
    return link;
  }
  // « En bref » : de petites cases (sortie, pages, côté sombre, ça chauffe) et une case large pour l'univers.
  function briefPart(){
    const part=node('section','pal-detail-part pal-detail-brief');
    part.dataset.detailPart='bref';
    const tiles=node('div','pal-brief-tiles');
    const tile=(label,...children)=>{const box=node('div','pal-brief-tile');box.append(node('span','pal-brief-label',label),...children);tiles.append(box);return box;};
    // Une case pas encore remplie reste là, en pointillés ; la toucher ouvre le crayon sur « En bref ».
    const emptyBrief=tabbed&&typeof actions.fillBrief==='function';
    const emptyTile=(label,icon,artClass='',hint='À choisir')=>{
      const box=node('button','pal-brief-tile pal-brief-empty cursor-interaction');box.type='button';
      box.append(node('span','pal-brief-label',label));
      if(icon){const art=node('span','pal-brief-art '+artClass);art.innerHTML=icon;box.append(art);}
      box.append(node('span','pal-brief-hint',hint));
      box.addEventListener('click',()=>actions.fillBrief());
      tiles.append(box);return box;
    };
    const months=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
    const date=String(book.publicationDate||'').match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/);
    if(date){
      const [,year,month,day]=date;const monthName=months[Number(month)-1];
      if(Number(day)>0&&monthName)tile('Sortie',node('strong','',day==='01'?'1er':String(Number(day))),node('span','pal-brief-text',monthName+' '+year));
      else tile('Sortie',node('strong','',year),...(monthName?[node('span','pal-brief-text',monthName)]:[]));
    }
    else if(emptyBrief)emptyTile('Sortie',null,'','À choisir');
    const count=Number(book.pageCount||book.promesse?.pages);
    if(Number.isInteger(count)&&count>0)tile('Pages',node('strong','',String(count)),node('span','pal-brief-text','pages'));
    else if(emptyBrief)emptyTile('Pages',null,'','À choisir');
    const promise=book.promesse||{};
    const dark=NOIRCEUR.find(([level])=>level===Number(promise.noirceur));
    if(promise.noirceur!=null&&dark){const art=node('span','pal-brief-art');art.innerHTML=ICONS.noirceur;tile('Côté sombre',art,node('span','pal-brief-text',dark[1]));}
    else if(emptyBrief)emptyTile('Côté sombre',ICONS.noirceur);
    const spice=SPICE.find(([level])=>level===Number(promise.spice));
    if(promise.spice!=null&&spice){
      const art=node('span','pal-brief-art pal-brief-piment');art.innerHTML=ICONS.piment;
      const dots=node('span','pal-brief-dots');dots.setAttribute('aria-hidden','true');
      for(let i=1;i<=5;i++)dots.append(node('i',i<=spice[0]?'on':''));
      tile('Ça chauffe',art,node('span','pal-brief-text',spice[1]),dots);
    }
    else if(emptyBrief)emptyTile('Ça chauffe',ICONS.piment,'pal-brief-piment');
    // Un livre qui a son audio : une grande case, juste au-dessus de l'univers (ecouter-fiche.js).
    if(actions.audio)tiles.append(actions.audio);
    const epoque=String(book.epoque||'').trim(),ambiance=String(book.ambiance||'').trim();
    if(epoque||ambiance){
      const wide=tile(epoque?'✦ '+epoque+' ✦':'✦ L’univers ✦');
      wide.classList.add('pal-brief-wide');
      if(ambiance)wide.append(node('p','',ambiance));
    }
    else if(emptyBrief)emptyTile('✦ L’univers ✦',null,'','Une époque, une ambiance…').classList.add('pal-brief-wide');
    if(tiles.childElementCount)part.append(heading2('En bref'),tiles);
    return part;
  }
  // Titre centré entre deux filets, sans dessin.
  function heading2(label){const h=node('h2','pal-brief-heading');h.append(node('span','',label));return h;}
  function heading(label,art){const h=node('h2');h.innerHTML=art;h.append(document.createTextNode(label));return h;}
  function illustratedHeading(label, illustration) {
    const heading = node('h2');
    const group = node('span','ep-illustrated-heading');
    const art = node('span','ep-heading-art ep-heading-art-'+illustration);
    art.setAttribute('aria-hidden','true');
    group.append(art,node('span','',label));
    heading.append(group);
    return heading;
  }
  if(book.summary?.trim() && tabbed){
    // Dans son onglet, le résumé se lit en entier.
    const part=node('section','pal-detail-part');
    part.dataset.detailPart='resume';
    // Une première phrase courte, seule sur sa ligne, est l'accroche : elle passe en italique.
    const text=book.summary.trim();
    const cut=text.search(/\n\s*\n/);
    const first=cut>0?text.slice(0,cut).trim():'';
    const hook=first&&first.length<=110&&!first.includes('\n')&&(first.match(/[.!?…]/g)||[]).length<=2;
    part.append(illustratedHeading('Résumé','resume'));
    if(hook){
      part.append(node('p','pal-summary-hook',first),node('p','pal-detail-summary',text.slice(cut).trim()));
    } else part.append(node('p','pal-detail-summary',book.summary));
    root.append(part);
  }
  if(tabbed) root.append(briefPart());
  if(book.summary?.trim() && !tabbed){
    // Résumé replié sur 6 lignes ; « Lire la suite » n'apparaît que s'il est plus long.
    const summary=node('p','pal-detail-summary pal-detail-summary-folded',book.summary);
    summary.id='pal-summary-'+String(book.id||'livre').replace(/[^\w-]/g,'');
    const more=node('button','pal-summary-more cursor-interaction','Lire la suite');
    more.type='button'; more.hidden=true;
    more.setAttribute('aria-controls',summary.id); more.setAttribute('aria-expanded','false');
    const check=()=>{
      if(!summary.isConnected||!summary.classList.contains('pal-detail-summary-folded'))return;
      const long=summary.scrollHeight>summary.clientHeight+2;
      more.hidden=!long; summary.classList.toggle('is-clamped',long);
    };
    more.addEventListener('click',()=>{
      const open=!summary.classList.toggle('pal-detail-summary-folded');
      more.textContent=open?'Réduire le résumé':'Lire la suite';
      more.setAttribute('aria-expanded',String(open));
      if(open)summary.classList.remove('is-clamped');
      else{check();if(summary.getBoundingClientRect().top<0)summary.scrollIntoView({block:'start'});}
    });
    root.append(illustratedHeading('Résumé','resume'),summary,more);
    requestAnimationFrame(check);
    if('ResizeObserver' in window)new ResizeObserver(check).observe(summary);
  }
  if(ongoing){
    const progress = node('section','ongoing-progress');
    progress.dataset.detailPart = 'progression';
    const title = heading('Ma progression',svg('<path d="M16 4l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/>'));
    progress.append(title);
    const pos = book.readingPosition || {};
    const initial = book.readingJournal || {};
    const tracked = Number.isFinite(pos.percent);
    const page = tracked ? pos.page : initial.page ?? (pos.unit === 'page' ? pos.value : null);
    const chapter = tracked ? pos.chapter : initial.chapter ?? book.chapter ?? (pos.unit === 'chapter' ? pos.value : null);
    // « Commencé le 8 décembre », puis la page et le chapitre (le pourcentage est sur la carte « Reprendre ma lecture »).
    const [startLabel, startText] = datePhrase(book.readingStart, 'Commencé');
    if (startText) {
      const line = node('p','pal-progress-start');
      line.append(node('span','pal-prom-label','✦ '+startLabel+' ✦'),node('strong','',startText));
      progress.append(line);
    }
    // Une case vide reste en pointillés, « À noter » ; la toucher ouvre le crayon sur « Progression ».
    const tiles = node('div','pal-brief-tiles pal-progress-tiles');
    for (const [label,value] of [['Page',page],['Chapitre',chapter]]) {
      if (value != null && value !== '') {
        const box = node('div','pal-brief-tile');
        box.append(node('span','pal-brief-label',label),node('strong','',String(value)));
        tiles.append(box);
      } else if (typeof actions.fillProgress === 'function') {
        const box = node('button','pal-brief-tile pal-brief-empty cursor-interaction');
        box.type = 'button';
        box.append(node('span','pal-brief-label',label),node('span','pal-brief-hint','À noter'));
        box.addEventListener('click',() => actions.fillProgress());
        tiles.append(box);
      } else {
        const box = node('div','pal-brief-tile pal-brief-empty');
        box.append(node('span','pal-brief-label',label),node('span','pal-brief-hint','À noter'));
        tiles.append(box);
      }
    }
    progress.append(tiles);
    root.append(progress);
    return;
  }
  if (book.status === 'Terminé') {
    // Livre lu : les dates, la note et le coup de cœur sont sur la carte « Relire le livre » ; l'avis a son onglet.
    const sheet = book.readingSheet;
    const opinion = (typeof sheet === 'string' ? sheet : sheet?.text) ?? book.readingOpinion;
    if (typeof opinion === 'string' && opinion.trim()) {
      // Une carte ; les spoilers (après la ligne « ⚠️ Spoilers ») restent flous jusqu'au toucher.
      const lines = opinion.split('\n');
      const at = lines.findIndex(line => /^\s*(?:\u26a0\ufe0f?|\u26a0\ufe0e)?\s*spoilers?\s*:?\s*$/iu.test(line));
      const avis = (at < 0 ? opinion : lines.slice(0, at).join('\n')).trim();
      const spoilers = at < 0 ? '' : lines.slice(at + 1).join('\n').trim();
      const card = node('div','pal-opinion-card');
      if (avis) card.append(node('p','pal-detail-summary',avis));
      if (spoilers) {
        const heading = node('p','pal-spoiler-heading');
        heading.append(node('span','','\u26a0\ufe0e'),' Spoilers');
        heading.firstChild.setAttribute('aria-hidden','true');
        const veil = node('div','pal-spoiler-veil');
        veil.dataset.hidden = '';
        const text = node('p','pal-detail-summary',spoilers);
        text.setAttribute('aria-hidden','true');
        const show = node('button','pal-spoiler-show','Afficher les spoilers');
        show.type = 'button';
        show.addEventListener('click', () => {
          delete veil.dataset.hidden;
          text.removeAttribute('aria-hidden');
          show.remove();
        });
        veil.append(text,show);
        card.append(heading,veil);
      }
      const part = node('section','pal-detail-part');
      part.dataset.detailPart = 'avis';
      part.append(illustratedHeading('Mon avis','avis'),card);
      root.append(part);
    }
    return;
  }
  const promise=book.promesse || {},rows=node('div','pal-detail-rows');
  // Onglet « Promesse » : ses envies en rangée de dessins, puis sa saison en tuiles.
  function promesseView(){
    const envies=ENVIES.filter(([id])=>enviesOf(book).includes(id)),saisons=SAISONS.filter(([id])=>saisonsOf(book).includes(id));
    const small=text=>node('span','pal-prom-label',text);
    const box=node('div','pal-prom');
    if(envies.length){
      const row=node('div','pal-prom-row'),line=node('div','pal-prom-line');
      for(const [,name,,group,drawing] of envies){const one=node('span','pal-prom-item');one.append(makeReadingArt(group,drawing,'pal-prom-art'),node('span','pal-prom-value',name));line.append(one);}
      row.append(small('Ses envies'),line);box.append(row);
    }
    if(saisons.length){
      const row=node('div','pal-prom-row'),line=node('div','pal-prom-tiles');
      for(const [id,name] of saisons){const tile=node('span','pal-prom-tile');tile.append(saisonIcon(id,'pal-prom-icon'),node('span','',name));line.append(tile);}
      row.append(small('Sa saison'),line);box.append(row);
    }
    return box;
  }
  for(const slide of [...SLIDES,SPICE_SLIDE]){
    const key=slide.key,value=key==="envies"?enviesOf(book):key==="saisons"?saisonsOf(book):promise[key];
    if(value==null)continue;
    // En onglets, le côté sombre et le piment sont dans « En bref ».
    if(tabbed&&(key==='noirceur'||key==='spice'))continue;
    const row=node('section'),h=node('h3');h.innerHTML=ICONS[key];h.append(node('span','',slide.title));row.append(h);
    if(slide.list){
      const selected=slide.list.filter(([id])=>Array.isArray(value)&&value.includes(id));
      if(!selected.length)continue;
      if(key==='decor'){
        const gallery=node('div','pal-detail-gallery');
        for(const [id,label] of selected){const fig=node('figure'),img=node('img');img.src='./art/pal-decors/'+id+'.webp';img.alt='';fig.append(img,node('figcaption','',label));gallery.append(fig);}row.append(gallery);
      }else row.append(node('p','',selected.map(x=>x[1]).join(' · ')));
    }else{
      const level=(key==='spice'?SPICE:NOIRCEUR).find(x=>x[0]===Number(value));if(!level)continue;
      if(key==='spice'){const peppers=node('div','pal-detail-peppers');for(let i=1;i<=5;i++){const s=node('span',i<=value?'on':'');s.innerHTML=ICONS.piment;peppers.append(s);}row.append(peppers);}
      row.append(node('p','',key==='spice'?level[2]:level.slice(1).join(' · ')));
    }
    rows.append(row);
  }
  if(!rows.childElementCount&&tabbed&&fillable){
    const part=node('section','pal-detail-part pal-promesse-empty');
    part.dataset.detailPart='promesse';
    part.append(heading('Ce qu’il me promet',ICONS.pages));
    // Encore vide : la mise en page de l'onglet rempli, en pointillés. Toucher une partie ouvre le crayon sur Promesse.
    const open=()=>actions.fillPromesse();
    const icon=key=>{const art=node('span','pal-empty-icon');art.innerHTML=ICONS[key];return art;};
    const small=text=>node('span','pal-prom-label',text);
    const box=node('div','pal-empty');
    const pair=node('div','pal-prom-pair');
    for(const [label,key] of [['Ses envies','envies'],['Sa saison','saisons']]){
      const col=node('button','pal-prom-col pal-empty-col cursor-interaction');col.type='button';col.onclick=open;
      const ring=node('span','pal-empty-ring');ring.append(icon(key));
      col.append(small(label),ring,node('span','pal-empty-hint','À choisir'));pair.append(col);
    }
    box.append(pair,fillLink());
    part.append(box);
    root.append(part);
  }
  if(rows.childElementCount&&tabbed){
    const part=node('section','pal-detail-part');
    part.dataset.detailPart='promesse';
    part.append(heading('Ce qu’il me promet',ICONS.pages),promesseView());
    root.append(part);
  } else if(rows.childElementCount)root.append(heading('Ce qu’il me promet',ICONS.pages),rows);
}
