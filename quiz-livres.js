// La fin du quiz (choisie zone par zone les 28 et 29 décembre 2026 pour les romans, le 1er janvier 2027 pour les mangas) : un grand livre
// posé sur sa carte, une ligne et une étoile, puis les autres. Les couvertures sortent de la roue, se rejoignent en pile, puis se rangent. Toucher une couverture ouvre le volet (quiz-volet.js).
// Au-dessus du grand titre : le lieu de l'histoire pour un roman, le genre et les tomes pour un manga.
import {lieu, mangaFiche} from "./quiz-resultats.js?v=quiz-3";
import {bouton, creeVolet, etoile, forme, make, net} from "./quiz-volet.js?v=quiz-3";

const TITRES = {1: "Celui-là est pour toi", 2: "Ces deux-là sont pour toi", 3: "Ces trois-là sont pour toi", 4: "Ces quatre-là sont pour toi", 5: "Ces cinq-là sont pour toi"};
const SORT = "cubic-bezier(.23,1,.32,1)", GLISSE = "cubic-bezier(.65,0,.15,1)";
const PENCHE = [-4, 3.4, -2, 2.4];
// Les vols sont en courbe, pour qu'une couverture et le titre ne passent jamais l'un sur l'autre : 25 images, tirées d'un départ
// et d'une arrivée en douceur.
const entre = (a, b, k) => a + (b - a) * k, doux = x => x < .5 ? 4 * x * x * x : 1 - (2 - 2 * x) ** 3 / 2;
const courbe = image => Array.from({length: 25}, (_, i) => ({transform: image(doux(i / 24))}));

// items : [{book}], le meilleur d'abord. actions : cover(book), commence(book), fiche(book), enTete(book, oui), refaire().
// croix : le bouton qui ferme le quiz ; il recule avec la page quand le volet s'ouvre.
export function pageFin(items, actions, {calme = false, croix} = {}) {
  const n = items.length, mangas = items.some(({book}) => book._manga), vue = make("div", "qz-fin"), page = make("div", "qz-fin-page"), trait = () => { const node = make("i", "qz-fin-trait"); node.append(etoile("")); return node; };
  const livres = items.map(({book}, i) => {
    const carte = make("div", i ? "qz-fin-livre" : "qz-fin-livre is-grand"), ou = i ? "" : book._manga ? mangaFiche(book).ligne : lieu(book.epoque, book.title)?.long;
    const couv = bouton("qz-fin-couv", undefined, () => volet.ouvre(livres[i]));
    couv.setAttribute("aria-label", [book.title, book.author].filter(Boolean).join(", "));
    couv.setAttribute("aria-haspopup", "dialog");
    couv.append(actions.cover(book._livre));
    const mots = make("div", "qz-fin-mots");
    if (ou) mots.append(make("em", "qz-fin-lieu", net(ou)), trait());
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
  vue.classList.toggle("is-mangas", mangas);
  zone.dataset.n = n;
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
    let s = mangas && n < 4 ? 1.2 : 1.1, tient = false;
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

  /* L'arrivée : le haut de la page ne bouge pas, seule la phrase change ; chaque couverture naît sur sa part de la roue, elles se
     rejoignent en pile, puis sortent de la pile, celle de droite d'abord. */
  function arrive(roue) {
    const faites = [], un = parseFloat(getComputedStyle(encore).borderTopLeftRadius) / 40 || 1, couche = vue.dataset.forme === "couche";
    const anime = (node, frames, duration, delay = 0, easing = SORT, fill = "both") => { const a = node.animate(frames, {duration, delay, easing, fill}); faites.push(a); return a; };
    const monte = (node, delay, duration = 520, y = 12) => anime(node, [{opacity: 0, transform: `translateY(${y * un}px)`}, {opacity: 1, transform: "none"}], duration, delay);
    const fond = (node, de, a, duration, delay) => anime(node, [{opacity: de}, {opacity: a}], duration, delay, "ease");
    const T = 420, grand = livres[0], petits = livres.slice(1), k = petits.length, carte = grand.carte.querySelector(".qz-fin-carte"), astre = grand.carte.querySelector(".qz-fin-astre");
    // Le haut
    const fixes = haut => [haut.querySelector(".qz-fin-cap"), haut.querySelector(".qz-fin-trait")], avant = roue.nom.getBoundingClientRect(), apres = h2.getBoundingClientRect();
    if (couche) { // tablette couchée : la phrase est à gauche de la roue, elle monte à sa place
      const z = roue.nom.offsetHeight / h2.offsetHeight, H = titre.getBoundingClientRect(), cx = apres.left + apres.width / 2, cy = apres.top + apres.height / 2;
      const x = avant.left + avant.width / 2 - cx, y = avant.top + avant.height / 2 - cy, haut = e => 1 - (1 - e) ** 2.2, vol = [780, T + 120, "linear"];
      titre.style.transformOrigin = `${cx - H.left}px ${cy - H.top}px`;
      anime(titre, courbe(e => `translate(${entre(x, 0, e).toFixed(2)}px,${entre(y, 0, haut(e)).toFixed(2)}px) scale(${entre(z, 1, e).toFixed(4)})`), ...vol);
      anime(roue.titre, courbe(e => `translate(${entre(0, -x, e).toFixed(2)}px,${entre(0, -y, haut(e)).toFixed(2)}px) scale(${entre(1, 1 / z, e).toFixed(4)})`), ...vol);
      fixes(titre).forEach((node, i) => {
        const de = fixes(roue.titre)[i], s = (i ? de.offsetWidth / node.offsetWidth : de.offsetHeight / node.offsetHeight) / z;
        node.style.transformOrigin = i ? "50% 50%" : "50% 100%";
        anime(node, courbe(e => `scale(${entre(s, 1, e).toFixed(4)})`), ...vol);
      });
    }
    for (const node of fixes(titre)) fond(node, 0, 1, 1, T);
    for (const node of fixes(roue.titre)) fond(node, 1, 0, 1, T);
    fond(roue.nom, 1, 0, 300, T);
    fond(h2, 0, 1, 420, T + (couche ? 400 : 220));
    // De la roue à la pile
    const t0 = T + 60, attend = couche ? 480 : 470, angles = roue.angles(), O = roue.roulette.getBoundingClientRect(), U = O.width / 400, G = grand.couv.getBoundingClientRect();
    fond(roue.roulette, 1, 0, 460, T + 260);
    const nait = (couv, r, i, x1, y1, a1, z1) => {
      const angle = (angles[i] + 180) % 360 - 180, a = angle * Math.PI / 180, penche = Math.abs(angle) > 90 ? angle - Math.sign(angle) * 180 : angle, z = 44 * U / r.width, tombe = couche && !i;
      const x = O.left + O.width / 2 + Math.sin(a) * 134 * U - r.left - r.width / 2, y = O.top + O.height / 2 - Math.cos(a) * 134 * U - r.top - r.height / 2;
      const pose = (x, y, a, z) => `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${a.toFixed(2)}deg) scale(${z.toFixed(4)})`;
      fond(couv, 0, 1, 220, t0 + i * 50);
      anime(couv, [{transform: pose(x, y, penche, z * .8)}, {transform: pose(x, y, penche, z)}], 320, t0 + i * 50);
      // Couchée, le meilleur livre descend d'abord : le titre arrive juste au-dessus de lui.
      anime(couv, courbe(e => pose(entre(x, x1, tombe ? Math.max(0, (e - .22) / .78) ** 1.6 : e), entre(y, y1, 1 - (1 - e) ** (tombe ? 2.4 : 1.9)), entre(penche, a1, e), entre(z, z1, e ** 1.25))), 760, t0 + attend + (couche ? i ? 90 + i * 50 : -80 : i ? i * 50 : 200), "linear", "forwards");
    };
    vue.classList.add("is-pile");
    const tas = petits.map(({couv}, i) => { const r = couv.getBoundingClientRect(); return {r, x: G.left + G.width / 2 - r.left - r.width / 2, y: G.top + G.height / 2 - r.top - r.height / 2, a: PENCHE[i], z: G.width / r.width * .985}; });
    tas.forEach(({r, x, y, a, z}, i) => nait(petits[i].couv, r, i + 1, x, y, a, z));
    nait(grand.couv, G, 0, 0, 0, 0, 1);
    // La pile s'ouvre
    const debut = t0 + attend + (couche ? 1080 : 1050);
    monte(aide, debut - (couche ? 20 : 160), 480, 8);
    petits.forEach(({couv, mots}, i) => {
      const quand = debut + (k - 1 - i) * 170, {x, y, a, z} = tas[i];
      anime(couv, [{transform: `translate(${x}px,${y}px) rotate(${a}deg) scale(${z.toFixed(4)})`}, {transform: "none"}], 820, quand, GLISSE, "forwards");
      monte(mots, quand + 600, 420, 8);
    });
    const t = debut + (k ? (k - 1) * 170 + 430 : 0), w = carte.offsetWidth - 37 * un;
    monte(grand.mots, t);
    // Le trait de la carte part de son étoile, qui fait un tour.
    anime(astre, [{opacity: 0, transform: "rotate(-180deg) scale(.4)"}, {opacity: 1, offset: .4}, {opacity: 1, transform: "none"}], 760, t + 60);
    anime(carte, [{clipPath: `circle(0px at ${w}px 100%)`}, {clipPath: `circle(${Math.hypot(w, carte.offsetHeight) + 4}px at ${w}px 100%)`}], 980, t + 200, "cubic-bezier(.4,0,.2,1)");
    if (k) {
      const sens = couche ? "Y" : "X", [a, b] = ligne.querySelectorAll("i");
      anime(ligne.querySelector("svg"), [{opacity: 0, transform: "scale(.4) rotate(-90deg)"}, {opacity: 1, transform: "none"}], 420, t - 60);
      for (const bout of [a, b]) anime(bout, [{transform: `scale${sens}(0)`}, {transform: `scale${sens}(1)`}], 620, t + 30);
    }
    fond(encore, 0, 1, 400, t + 900);
    roue.vue.classList.add("is-passe");
    // Toucher l'écran pendant l'arrivée met tout en place tout de suite (la croix, elle, ferme toujours le quiz).
    const passe = event => { if (croix?.contains(event.target)) return; event.preventDefault(); event.stopPropagation(); for (const a of faites) a.finish(); };
    vue.addEventListener("click", passe, {capture: true});
    return Promise.all(faites.map(a => a.finished)).catch(() => {}).then(() => {
      vue.removeEventListener("click", passe, {capture: true});
      for (const a of faites) a.cancel();
      for (const node of [titre, ...fixes(titre)]) node.style.transformOrigin = "";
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
