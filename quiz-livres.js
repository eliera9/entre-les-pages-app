// La fin du quiz pour un roman (choisie zone par zone les 28 et 29 décembre 2026) : un grand livre posé sur sa carte, une ligne
// et une étoile, puis les autres. Les couvertures sortent d'une pile. Toucher une couverture ouvre le volet (quiz-volet.js).
// Les mangas gardent la page d'avant (quiz-resultats.js) en attendant leur tour.
import {lieu} from "./quiz-resultats.js?v=quiz-1";
import {bouton, creeVolet, etoile, forme, make, net} from "./quiz-volet.js?v=quiz-1";

const TITRES = {1: "Celui-là est pour toi", 2: "Ces deux-là sont pour toi", 3: "Ces trois-là sont pour toi", 4: "Ces quatre-là sont pour toi", 5: "Ces cinq-là sont pour toi"};
const SORT = "cubic-bezier(.23,1,.32,1)", GLISSE = "cubic-bezier(.65,0,.15,1)";
const PENCHE = [-4, 3.4, -2, 2.4];

// items : [{book}], le meilleur d'abord. actions : cover(book), commence(book), fiche(book), enTete(book, oui), refaire().
// croix : le bouton qui ferme le quiz ; il recule avec la page quand le volet s'ouvre.
export function pageRomans(items, actions, {calme = false, croix} = {}) {
  const n = items.length, vue = make("div", "qz-fin"), page = make("div", "qz-fin-page"), trait = () => { const node = make("i", "qz-fin-trait"); node.append(etoile("")); return node; };
  const livres = items.map(({book}, i) => {
    const carte = make("div", i ? "qz-fin-livre" : "qz-fin-livre is-grand"), ou = i ? null : lieu(book.epoque, book.title);
    const couv = bouton("qz-fin-couv", undefined, () => volet.ouvre(livres[i]));
    couv.setAttribute("aria-label", [book.title, book.author].filter(Boolean).join(", "));
    couv.setAttribute("aria-haspopup", "dialog");
    couv.append(actions.cover(book._livre));
    const mots = make("div", "qz-fin-mots");
    if (ou) mots.append(make("em", "qz-fin-lieu", net(ou.long)), trait());
    mots.append(make(i ? "b" : "h3", "", net(book.title)));
    if (book.author) mots.append(make("small", "", net(book.author)));
    if (!i) carte.append(make("i", "qz-fin-carte"));
    carte.append(couv, mots);
    if (!i) carte.append(etoile("qz-fin-astre"));
    return {book, carte, couv, mots};
  });
  const titre = make("header", "qz-fin-titre"), h2 = make("h2", "", net(TITRES[n]));
  titre.append(make("p", "qz-fin-cap", "Ta prochaine lecture"), h2, trait());
  const aide = make("p", "qz-fin-aide", n > 1 ? "Touche une couverture pour en savoir plus." : "Touche la couverture pour en savoir plus.");
  const zone = make("div", "qz-fin-zone"), rang = make("div", "qz-fin-rang"), ligne = make("i", "qz-fin-ligne"), dedans = make("div", "qz-fin-livres");
  ligne.append(make("i"), etoile(""), make("i"));
  rang.append(...livres.slice(1).map(livre => livre.carte));
  dedans.dataset.n = n;
  dedans.append(livres[0].carte, ...(n > 1 ? [ligne, rang] : []));
  zone.append(dedans);
  const encore = bouton("qz-fin-refaire", "Refaire le quiz", actions.refaire);
  page.append(...(croix ? [croix] : []), titre, aide, zone, encore);
  const volet = creeVolet({vue, page, actions, calme});
  vue.append(page, volet.voile, volet.volet);

  /* La plus grande taille où tout tient, couvertures et lettres ensemble. */
  const large = node => node.scrollWidth <= node.clientWidth + 1;
  let taille = "";
  function ajuste(force) {
    const place = `${vue.clientWidth} ${vue.clientHeight}`;
    if (!vue.clientWidth || (!force && place === taille)) return;
    const bouge = taille && taille !== place;
    taille = place;
    vue.dataset.forme = forme();
    vue.classList.add("is-fige");
    page.classList.remove("is-longue");
    const mots = [...dedans.querySelectorAll(".qz-fin-mots, .qz-fin-mots > :is(em, h3, b, small)")];
    let s = 1.1, tient = false;
    for (; s > .56 && !tient; s -= .02) {
      zone.style.setProperty("--s", s.toFixed(2));
      tient = dedans.offsetHeight <= zone.clientHeight + 1 && dedans.scrollWidth <= zone.clientWidth + 1 && mots.every(large);
    }
    // Écran vraiment trop petit : la page défile plutôt que d'écrire trop petit.
    if (!tient) { zone.style.setProperty("--s", ".8"); page.classList.add("is-longue"); }
    volet.ajuste(bouge);
    void vue.offsetHeight;
    vue.classList.remove("is-fige");
  }
  const veille = new ResizeObserver(() => { if (vue.isConnected) ajuste(false); else veille.disconnect(); });

  /* L'arrivée : la page se pose sur la roue, puis les couvertures sortent de la pile, celle de droite d'abord. */
  function arrive(roue) {
    const faites = [], un = parseFloat(getComputedStyle(encore).borderTopLeftRadius) / 40 || 1;
    const anime = (node, frames, duration, delay = 0, easing = SORT) => { const a = node.animate(frames, {duration, delay, easing, fill: "both"}); faites.push(a); return a; };
    const monte = (node, delay, duration = 520, y = 12) => anime(node, [{opacity: 0, transform: `translateY(${y * un}px)`}, {opacity: 1, transform: "none"}], duration, delay);
    const T = 980, grand = livres[0], petits = livres.slice(1), carte = grand.carte.querySelector(".qz-fin-carte"), astre = grand.carte.querySelector(".qz-fin-astre");
    vue.classList.add("is-pile");
    anime(vue, [{opacity: 0}, {opacity: 1}], 460, 620, "ease");
    for (const node of [titre, aide]) monte(node, T, 480, 8);
    const G = grand.couv.getBoundingClientRect(), k = petits.length;
    anime(grand.couv, [{opacity: 0, transform: "scale(.95)"}, {opacity: 1, transform: "none"}], 420, T + 120);
    petits.forEach(({couv, mots}, i) => {
      const r = couv.getBoundingClientRect(), t = T + 760 + (k - 1 - i) * 170;
      const pile = `translate(${G.left + G.width / 2 - r.left - r.width / 2}px,${G.top + G.height / 2 - r.top - r.height / 2}px) rotate(${PENCHE[i]}deg) scale(${(G.width / r.width * .985).toFixed(3)})`;
      anime(couv, [{opacity: 0}, {opacity: 1}], 380, T + 200, "ease");
      anime(couv, [{transform: pile}, {transform: "none"}], 820, t, GLISSE);
      monte(mots, t + 600, 420, 8);
    });
    const t = T + (k ? 760 + (k - 1) * 170 + 430 : 420), w = carte.offsetWidth - 37 * un;
    monte(grand.mots, t);
    // Le trait de la carte part de son étoile, qui fait un tour.
    anime(astre, [{opacity: 0, transform: "rotate(-180deg) scale(.4)"}, {opacity: 1, offset: .4}, {opacity: 1, transform: "none"}], 760, t + 60);
    anime(carte, [{clipPath: `circle(0px at ${w}px 100%)`}, {clipPath: `circle(${Math.hypot(w, carte.offsetHeight) + 4}px at ${w}px 100%)`}], 980, t + 200, "cubic-bezier(.4,0,.2,1)");
    if (k) {
      const sens = vue.dataset.forme === "couche" ? "Y" : "X", [a, b] = ligne.querySelectorAll("i");
      anime(ligne.querySelector("svg"), [{opacity: 0, transform: "scale(.4) rotate(-90deg)"}, {opacity: 1, transform: "none"}], 420, t - 60);
      for (const bout of [a, b]) anime(bout, [{transform: `scale${sens}(0)`}, {transform: `scale${sens}(1)`}], 620, t + 30);
    }
    anime(encore, [{opacity: 0}, {opacity: 1}], 400, t + 900, "ease");
    // Toucher l'écran pendant l'arrivée met tout en place tout de suite (la croix, elle, ferme toujours le quiz).
    const passe = event => { if (croix?.contains(event.target)) return; event.preventDefault(); event.stopPropagation(); for (const a of faites) a.finish(); };
    vue.addEventListener("click", passe, {capture: true});
    return Promise.all(faites.map(a => a.finished)).catch(() => {}).then(() => {
      vue.removeEventListener("click", passe, {capture: true});
      for (const a of faites) a.cancel();
      vue.classList.remove("is-pile");
    });
  }
  return {
    vue, ferme: volet.ferme, premier: livres[0].couv, arrive: calme ? null : arrive,
    // À lancer une fois la page affichée, puis encore quand les polices sont là.
    demarre() {
      ajuste(true);
      veille.observe(vue);
      document.fonts?.ready.then(() => { if (vue.isConnected && !vue.classList.contains("is-pile")) ajuste(true); });
    },
  };
}
