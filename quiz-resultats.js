// La fin du quiz « Ta prochaine lecture » (page 5, choisie les 23 et 24 décembre 2026) :
// un grand livre, puis les autres, avec le lieu de chaque histoire ; ils arrivent cachés et se retournent un par un.
// Toucher une couverture ouvre le volet du bas : la petite fiche, la phrase de la copine et le résumé.
import {SPICE, saisonsOf} from "./promesse.js?v=envies-1";
import {seriesData} from "./manga-serie.js?v=lot-4";

const maj = text => text.charAt(0).toUpperCase() + text.slice(1);
function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function bouton(className, text, action) {
  const node = make("button", `${className} cursor-interaction`, text);
  node.type = "button";
  node.addEventListener("click", action);
  return node;
}

/* ---------- Où se passe l'histoire, d'après « Époque » dans la fiche ---------- */
const MOIS = "(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|noël|printemps|été|automne|hiver|rentrée)";
const QUAND = new RegExp([
  "(?:puis )?de nos jours", "futur(?![\\p{L}])", "monde imaginaire", "univers imaginaire", "x[vix]+e siècle", "\\d{4}(?:-\\d{4})?$", "(?:de|en|vers|l'été|l'hiver|été|hiver) \\d",
  "sur plusieurs années", "avec (?:des retours|une? )", "années? \\d", "pendant ", "en (?:deux|trois|quatre) parties", "dans l'une des familles",
  // « de l'été à décembre », « d'octobre au printemps », « jusqu'à Noël », « en plein hiver »
  `(?:de |d'|du |dès |au |à |en plein |jusqu'(?:à |au |en ))(?:(?:la |le )?(?:début|fin|milieu) (?:de |du |d'))?(?:la |le |l')?${MOIS}(?![\\p{L}])`,
  "sur (?:près de |presque |plus de |environ )?(?:une?|deux|trois|quatre|cinq|six|dix|\\d+) (?:ans?|années?|mois)(?![\\p{L}])",
].map(quand => `^${quand}`).join("|"), "iu");
// Ce qui n'est pas un lieu, au début ou à la fin d'un morceau
const net = bout => bout.replace(/^\d{4} (?=(à|au|aux|en|dans|entre) )/i, "").replace(/^(principalement|surtout) /i, "")
  .replace(/^avec des séjours /i, "").replace(/^(le temps d'une? (été|hiver|saison)( de formule 1)?|une (dernière )?année( scolaire)?) (?=(à|au|aux|en|dans|derrière|sur) )/i, "")
  .replace(/ (qui n'est pas nommée|très proche de la nôtre)$/i, "").replace(/, ([^,]+) et le jour d.+$/i, " et $1");
export function lieu(epoque, titre = "") {
  const bouts = String(epoque || "").replaceAll("’", "'").replace(/\s*\([^)]*\)/g, "").replace(/\.\s*$/, "").split(/,\s*/).filter(Boolean);
  // « entre Paris, New York et Boston » reste d'un seul tenant
  const suites = [];
  for (const bout of bouts) {
    const avant = suites.at(-1);
    if (/^entre /i.test(avant || "") && !/ et /.test(avant)) suites[suites.length - 1] = `${avant}, ${bout}`;
    else suites.push(bout);
  }
  const lieux = suites.map(net).filter(bout => !QUAND.test(bout));
  if (!lieux.length) return /monde imaginaire|univers imaginaire/i.test(epoque || "") ? {long: "Dans un monde imaginaire", court: "Dans un monde imaginaire"} : null;
  // Sous une petite couverture : la région ou le pays, sans répéter le titre du livre
  const libres = lieux.filter(bout => !titre || !bout.toLowerCase().includes(titre.toLowerCase()));
  const choix = libres.length ? libres : lieux;
  const court = choix.length > 1 ? choix.find(bout => /^(en|au|aux) /i.test(bout)) || choix.find(bout => /^(dans (le|la|les) |dans l'|près de )/i.test(bout)) || choix.reduce((a, b) => b.length < a.length ? b : a) : choix[0];
  return {long: maj(lieux.join(", ")), court: maj(court.length > 34 && / et /.test(court) && !/^entre /i.test(court) ? court.split(" et ")[0] : court)};
}

/* ---------- Combien de livres : trois, et un quatrième ou un cinquième s'ils collent aussi bien que le troisième ---------- */
// ecarts : ce que chaque livre manque de tes réponses, du meilleur au moins bon. Un manga qui rate le principal
// (« du nouveau », par exemple) n'est jamais montré, même s'il n'en reste qu'un ou deux.
export function combien(ecarts, {manga = false, hasard = false} = {}) {
  const bons = manga && !hasard ? Math.max(1, ecarts.filter(ecart => ecart < 2).length) : ecarts.length;
  const trois = Math.min(3, bons);
  if (hasard || trois < 3) return trois;
  let n = 3;
  while (n < Math.min(5, bons) && ecarts[n] <= ecarts[2]) n++;
  return n;
}
const TITRES = {1: "Celui-là est pour toi", 2: "Ces deux-là sont pour toi", 3: "Ces trois-là sont pour toi", 4: "Ces quatre-là sont pour toi", 5: "Ces cinq-là sont pour toi"};

/* ---------- La petite fiche ---------- */
export const SAISON_RAISON = {
  hiver: "Un livre d'hiver", noel: "Parfait pour Noël", "saint-valentin": "Pour la Saint-Valentin", printemps: "Un livre de printemps",
  ete: "Un livre d'été", rentree: "Pour la rentrée", automne: "Un livre d'automne", halloween: "Pour Halloween",
};
// Une série déjà commencée : ce qui reste à lire.
const tomes = ({_reste: n, _suite}) => n ? `${n} tome${n > 1 ? "s" : ""}${_suite ? " à lire" : ""}` : "";
// moment : les saisons du jour, pour dire « Parfait pour Noël » en décembre et « Un livre d'hiver » en janvier.
export function petiteFiche(book, moment = []) {
  if (book._manga) return {genre: "Manga", infos: [seriesData(book._serie)?.seal, tomes(book)].filter(Boolean), haut: tomes(book), bas: tomes(book)};
  const saisons = saisonsOf(book), saison = moment.find(id => saisons.includes(id)) || saisons[0];
  const pages = Number(book.promesse?.pages || book.pageCount) || 0, niveau = book.promesse?.spice, ou = lieu(book.epoque, book.title);
  return {
    genre: book.genres?.[0] || "",
    infos: [pages > 0 && pages <= 2000 ? `${pages} pages` : "", niveau == null ? "" : SPICE.find(([n]) => n === Number(niveau))?.[1], SAISON_RAISON[saison]].filter(Boolean),
    haut: ou?.long || "", bas: ou?.court || "",
  };
}
// La première phrase du résumé, puis le reste.
export function resume(texte) {
  let [accroche, ...reste] = String(texte || "").split(/\n+/).map(ligne => ligne.trim()).filter(Boolean);
  if (accroche?.length > 240) { // le résumé d'une série n'a pas toujours sa phrase d'accroche : on garde sa première phrase
    const premiere = accroche.match(/^.{40,}?[.!?…]+(?=\s)/)?.[0];
    if (premiere) { reste = [accroche.slice(premiere.length).trim(), ...reste]; accroche = premiere; }
  }
  const typo = ligne => ligne.replace(/\s+/g, " ").replace(/ ([.,])(?=\s|$)/g, "$1").replace(/ ([!?;:»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
  return {accroche: accroche ? typo(accroche) : "", reste: reste.map(typo)};
}

const astre = (x, y, r) => `M${x} ${y - r}Q${x + r * .13} ${y - r * .13} ${x + r} ${y}Q${x + r * .13} ${y + r * .13} ${x} ${y + r}Q${x - r * .13} ${y + r * .13} ${x - r} ${y}Q${x - r * .13} ${y - r * .13} ${x} ${y - r}z`;
// Le livre ouvert et ses trois étoiles, au dos des livres. Centré sur (0, 0).
const LIVRE = `<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M0 19C-7 12.5-17 11-26 13V-10C-17-12-7-10.500 0-4C7-10.500 17-12 26-10V13C17 11 7 12.500 0 19zM0-4V19"/><path d="M-20.500-4C-15-4.800-9.500-3.600-5-.5M-20.500 2C-15 1.200-9.500 2.400-5 5.500M20.500-4C15-4.800 9.500-3.600 5-.5M20.500 2C15 1.200 9.500 2.400 5 5.500" stroke-width="1.1" stroke-opacity=".75"/></g><path d="${astre(0, -21.5, 6.5)}${astre(-11, -17, 2.6)}${astre(11, -17, 2.6)}" fill="currentColor"/>`;
const DOS = `<svg viewBox="0 0 100 150"><rect x="6" y="6" width="88" height="138" rx="3" fill="none" stroke="currentColor" stroke-width=".9" opacity=".75"/><g transform="translate(50 75) scale(.95)">${LIVRE}</g></svg>`;
const SORT = "cubic-bezier(.23,1,.32,1)", GLISSE = "cubic-bezier(.65,0,.15,1)";

// items : [{book, phrase}], le meilleur d'abord. actions : cover(book), commence(book), fiche(book), enTete(book, oui), refaire().
export function pageLivres(items, actions, {calme = false, moment = []} = {}) {
  const n = items.length, vue = make("div", "qz-livres");
  const anime = (node, frames, duration, delay = 0, easing = SORT, fill = "both") => node.animate(frames, {duration, delay, easing, fill});
  const livres = items.map(({book, phrase}, i) => {
    const infos = petiteFiche(book, moment), carte = make("div", i ? "qz-livre" : "qz-livre is-grand");
    const couv = bouton("qz-livre-couv", undefined, () => ouvre(livres[i]));
    couv.setAttribute("aria-label", [book.title, book.author].filter(Boolean).join(", "));
    couv.setAttribute("aria-haspopup", "dialog");
    couv.append(actions.cover(book._livre));
    const nom = make("div", "qz-livre-nom");
    if (!i && infos.haut) nom.append(make("b", "", infos.haut));
    nom.append(make(i ? "span" : "h3", "", book.title));
    if (!i && book.author) nom.append(make("em", "", book.author));
    if (i && infos.bas) nom.append(make("small", "", infos.bas));
    carte.append(couv, nom);
    return {book, phrase, infos, carte, couv, nom};
  });
  const titre = make("div", "qz-livres-titre");
  titre.append(make("h2", "", TITRES[n]), make("p", "", n > 1 ? "Touche une couverture, je te dis pourquoi." : "Touche la couverture, je te dis pourquoi."));
  const rang = make("div", "qz-livres-rang");
  rang.dataset.n = n - 1;
  rang.append(...livres.slice(1).map(livre => livre.carte));
  const encore = bouton("qz-again qz-refaire", "Refaire le quiz", actions.refaire);
  const pane = make("div", "qz-livres-page");
  pane.append(titre, livres[0].carte, ...(n > 1 ? [rang] : []), encore);
  const voile = make("div", "qz-volet-voile"), volet = make("section", "qz-volet");
  volet.setAttribute("role", "dialog");
  volet.setAttribute("aria-modal", "true");
  volet.hidden = true;
  vue.append(pane, voile, volet);

  /* Le volet : la petite fiche à côté de la couverture, la copine, le résumé ; les boutons restent en bas. */
  let depuis = null;
  function ouvre(livre) {
    const {book, phrase, infos, couv} = livre, fiche = book._livre, texte = resume(book.summary);
    depuis = couv;
    const prise = make("div", "qz-volet-prise");
    prise.append(make("span"));
    const lit = make("div", "qz-volet-lit"), duo = make("div", "qz-volet-duo"), image = make("span", "qz-volet-couv"), mots = make("div", "qz-volet-fiche");
    image.append(actions.cover(fiche));
    if (infos.genre) mots.append(make("b", "", infos.genre));
    mots.append(make("h3", "", book.title));
    volet.setAttribute("aria-label", book.title);
    if (book.author) mots.append(make("em", "", book.author));
    if (infos.infos.length) {
      const ligne = make("p");
      infos.infos.forEach((info, i) => ligne.append(make("span", "", i < infos.infos.length - 1 ? `${info}\u00a0·` : info), " "));
      mots.append(ligne);
    }
    duo.append(image, mots);
    lit.append(duo);
    lit.tabIndex = 0;
    if (phrase) lit.append(make("p", "qz-volet-copine", phrase));
    if (texte.accroche) lit.append(make("h4", "", "Le résumé"), make("p", "qz-volet-accroche", texte.accroche), ...texte.reste.map(ligne => make("p", "", ligne)));
    const pied = make("div", "qz-volet-pied");
    const go = bouton("qz-volet-go", "Je le commence", () => { go.disabled = true; actions.commence(book); });
    let tete = fiche.readingPriority === "En premier";
    const top = bouton("qz-volet-lien", "", async () => {
      dessine(tete = !tete);
      top.disabled = true;
      try { await actions.enTete(book, tete); } catch { dessine(tete = !tete); } finally { top.disabled = false; }
    });
    const dessine = oui => { top.setAttribute("aria-pressed", String(oui)); top.textContent = oui ? "En tête de ta pile" : "En tête de ma pile"; };
    dessine(tete);
    pied.append(go, bouton("qz-volet-lien", "Voir sa fiche", () => actions.fiche(book)), top);
    volet.replaceChildren(prise, lit, pied, bouton("qz-volet-ferme", "Fermer", ferme));
    glisser(prise);
    volet.hidden = false;
    volet.style.transform = "";
    volet.getBoundingClientRect();
    vue.classList.add("is-volet");
    pane.inert = true;
    lit.focus({preventScroll: true});
  }
  function ferme() {
    if (!vue.classList.contains("is-volet")) return false;
    vue.classList.remove("is-volet");
    volet.style.transform = "";
    pane.inert = false;
    depuis?.focus({preventScroll: true});
    return true;
  }
  volet.addEventListener("transitionend", event => { if (event.target === volet && !vue.classList.contains("is-volet")) volet.hidden = true; });
  voile.addEventListener("click", ferme);
  // On le descend au doigt pour le fermer, comme Mon Drive.
  function glisser(prise) {
    prise.addEventListener("pointerdown", event => {
      if (event.button) return;
      const depart = event.clientY, quand = performance.now();
      prise.setPointerCapture(event.pointerId);
      volet.classList.add("is-tire");
      const suit = move => { const d = move.clientY - depart; volet.style.transform = `translateY(${d > 0 ? d : d / 6}px)`; };
      const lache = up => {
        const d = up.clientY - depart, vitesse = d / Math.max(1, performance.now() - quand);
        prise.removeEventListener("pointermove", suit);
        prise.removeEventListener("pointerup", lache);
        prise.removeEventListener("pointercancel", lache);
        volet.classList.remove("is-tire");
        if (up.type === "pointerup" && (d > volet.offsetHeight * .3 || (d > 20 && vitesse > .3))) ferme();
        else volet.style.transform = "";
      };
      prise.addEventListener("pointermove", suit);
      prise.addEventListener("pointerup", lache);
      prise.addEventListener("pointercancel", lache);
    });
  }

  // Les livres sortent de leur part de roue, cachés, vont à leur place, puis se retournent : le meilleur en dernier.
  function arrive(roue, angles) {
    const cadre = roue.roulette.getBoundingClientRect(), G = cadre.width, cx = cadre.left + G / 2, cy = cadre.top + G / 2;
    const depart = livres.map(({couv}, i) => {
      const q = couv.getBoundingClientRect(), a = angles[i] * Math.PI / 180;
      return `translate(${(cx + Math.sin(a) * G * .28 - q.left - q.width / 2).toFixed(1)}px,${(cy - Math.cos(a) * G * .28 - q.top - q.height / 2).toFixed(1)}px) rotate(${(((angles[i] + 540) % 360 - 180) * .3).toFixed(1)}deg) scale(${(G * .1 / q.width).toFixed(4)})`;
    });
    const monte = (node, delay) => anime(node, [{opacity: 0, transform: "translateY(10px)"}, {opacity: 1, transform: "none"}], 420, delay);
    anime(roue.titre, [{opacity: 1}, {opacity: 0}], 240, 640, "ease");
    anime(roue.roulette, [{opacity: 1, transform: "none"}, {opacity: 0, transform: "scale(.93)"}], 460, 640, "ease");
    monte(titre, 1150);
    const debut = 1760, fin = debut + (n - 1) * 190 + 1200, plis = [];
    livres.forEach(({couv, nom}, i) => {
      const dos = make("span", "qz-dos"), loin = "perspective(900px)", gros = i ? 1.06 : 1.09, t = i ? debut + (i - 1) * 190 : debut + (n - 1) * 190 + (n > 1 ? 260 : 0), d = i ? 520 : 760;
      dos.innerHTML = DOS;
      couv.append(dos);
      plis.push(dos);
      couv.style.zIndex = 9 - i;
      anime(couv, [{transform: depart[i], opacity: 0}, {opacity: 1, offset: .2}, {transform: "none", opacity: 1}], 820, 560 + i * 80, GLISSE);
      anime(couv, [{transform: `${loin} rotateY(0deg)`, easing: "cubic-bezier(.55,0,.9,.6)"}, {transform: `${loin} rotateY(90deg) scale(${gros})`, offset: .42}, {transform: `${loin} rotateY(-90deg) scale(${gros})`, offset: .42, easing: SORT}, {transform: `${loin} rotateY(0deg)`}], d, t, "linear", "none");
      anime(dos, [{opacity: 1}, {opacity: 1, offset: .419}, {opacity: 0, offset: .42}, {opacity: 0}], d, t, "linear");
      monte(nom, t + d * .6);
      if (i) return;
      const eclat = make("span", "qz-eclat");
      couv.append(eclat);
      plis.push(eclat);
      anime(eclat, [{transform: "translateX(-110%)"}, {transform: "translateX(110%)"}], 900, t + d * .55, "cubic-bezier(.45,0,.3,1)");
    });
    anime(encore, [{opacity: 0}, {opacity: 1}], 400, fin, "ease");
    // Toucher l'écran pendant l'arrivée met tout en place tout de suite.
    const passe = event => { event.preventDefault(); event.stopPropagation(); for (const a of [vue, roue.vue].flatMap(node => node.getAnimations({subtree: true}))) a.finish(); };
    vue.addEventListener("click", passe, {capture: true});
    return Promise.all(vue.getAnimations({subtree: true}).map(a => a.finished)).catch(() => {}).then(() => {
      vue.removeEventListener("click", passe, {capture: true});
      for (const a of vue.getAnimations({subtree: true})) a.cancel();
      for (const node of plis) node.remove();
      for (const {couv} of livres) couv.style.zIndex = "";
    });
  }
  return {vue, volet, arrive: calme ? null : arrive, ferme, premier: livres[0].couv};
}
