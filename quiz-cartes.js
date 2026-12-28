// Les pages du quiz pour un roman (sauf le spice), choisies zone par zone le 28 décembre 2026.
// Mood, couple, décor et priorité : des cartes au trait fin, un dessin posé sur le bord, une étoile à cocher sur le trait du bas.
// Taille et saga : les mêmes cartes l'une sous l'autre, le dessin à gauche et les mots à côté.
// Genre : trois familles sans cadre, un dessin chacune, une ligne et une petite étoile entre elles. Sortie : pareil, une réponse par dessin.
// Une réponse cochée montre aussitôt la phrase de ta copine. Plusieurs réponses sont possibles, sauf avec « Je ne sais pas ».
const TRACE = "M50 2Q53 45 98 50 53 55 50 98 47 55 2 50 47 45 50 2z";
export const LIBRE = "libre";
// Jamais un « ? » seul en début de ligne, ni un mot coupé à son trait d'union.
const net = text => String(text).replace(/-/g, "-\u2060").replace(/ ([»?!:;])/g, "\u00a0$1");

export function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = net(text);
  return node;
}
export const cache = node => { node.setAttribute("aria-hidden", "true"); return node; };
export function etoile(className) {
  const node = cache(make("span", className));
  node.innerHTML = `<svg viewBox="0 0 100 100"><path d="${TRACE}"/></svg>`;
  return node;
}
function dessin(nom, reglage = 1) {
  const node = cache(make("i", "qz-dessin")), [echelle, descend] = [reglage].flat();
  node.style.setProperty("--i", `url("./art/quiz/${nom}.webp")`);
  if (echelle !== 1) node.style.setProperty("--k", echelle);
  if (descend) node.style.setProperty("--dy", `${descend}%`);
  return node;
}
// Le téléphone, la tablette debout ou la tablette couchée : les mêmes seuils que dans quiz-pages.css.
export const format = () => matchMedia("(min-aspect-ratio: 1/1)").matches ? "couche" : matchMedia("(max-width: 559px)").matches ? "tel" : "debout";

// La petite ligne en capitales, puis la question.
export function entete({tete, text}) {
  const node = make("h2", "qz-question is-petite");
  node.append(make("small", "", tete), " ", make("span", "", text));
  return node;
}

/* ---------- Mood, couple, décor, taille, saga et priorité : les cartes ---------- */
// Chaque dessin est un peu agrandi ou réduit (et parfois descendu) pour que tous paraissent de la même taille.
const ECHELLE = {
  mood: {lapin: 1.04, masque: 1.02, "coeur-recousu": .95, "coeur-casse": .98, "bougie-fantome": 1.04, "livre-cadeau": .92, rose: 1.04, "livre-question": 1.04},
  couple: {"rose-dague": 1.08, papillon: 1.02, flamme: 1.04, infini: 1.12, "coeur-cadenas": .98, "coeur-casse": .96, planete: 1.06, rose: 1.04, "livre-lunettes": 1.04, "livre-question": 1.04},
  endroit: {"vague-coquillage": 1.12, "immeubles-lune": .98, maison: .94, "boussole-montagnes": 1.02, toque: 1.06, "raquette-livre": 1.03, "chateau-lune": 1.08, "livre-question": 1.04},
  taille: {"tasse-livre": 1.06, "livres-bougie": 1.02, "pile-livres": 1.04, "livre-question": 1.04},
  suite: {"gros-livre-coeur": .97, "livre-enveloppe": [1.04, 7], "livre-question": 1.04},
  priorite: {"livre-question": 1.04},
  sortie: {"avion-papier": 1.03},
};
// Le dessin à gauche, les mots à côté.
const GAUCHE = ["taille", "suite"];
// Les mesures validées avec toutes les réponses : colonnes, hauteur d'une rangée, dessin, lettres de la réponse et de la phrase.
const CARTES = {
  mood: {tel: [2, 210, 83, 27.7, 25.2], debout: [3, 268, 122, 30, 27], couche: [4, 246, 80, 36.5, 35.9]},
  couple: {tel: [2, 160, 76, 26.5, 26.5], debout: [2, 166, 80, 30, 30], couche: [5, 232, 110, 29, 29]},
  endroit: {tel: [2, 160, 76, 28, 27], debout: [2, 166, 80, 30, 30], couche: [5, 232, 110, 29, 29]},
  taille: {tel: [1, 193, 150, 38, 38], debout: [1, 199, 158, 43, 43], couche: [1, 119, 96, 36, 36]},
  suite: {tel: [1, 166, 122, 34, 34], debout: [1, 160, 140, 38, 38], couche: [2, 154, 122, 34, 34]},
  priorite: {tel: [2, 398, 164, 36, 36], debout: [2, 381, 186, 43, 43], couche: [4, 404, 172, 37, 37]},
};
// Une réponse sans livre n'est pas montrée : avec moins de cartes, elles se rangent sans laisser de trou.
export function colonnes(max, n) {
  if (max < 3) return Math.min(max, n);
  if (n <= 3) return n;
  if (max === 3) return n === 4 ? 2 : 3;
  return Math.min(max, n === 4 ? 4 : Math.ceil(n / 2));
}

function carte([id, texte, , image, , phrase], page) {
  const vue = make("button", "qz-carte cursor-interaction");
  vue.type = "button";
  vue.dataset.id = id;
  const cote = (className, mots) => {
    const node = cache(make("span", className)), boite = make("span", "qz-mots");
    boite.append(make("b", "", mots));
    node.append(make("i", "qz-trait"), dessin(image, ECHELLE[page]?.[image]), boite);
    return node;
  };
  vue.append(cote("qz-face", texte), cote("qz-envers", phrase), cache(make("i", "qz-encoche")), etoile("qz-case"));
  return vue;
}

/* ---------- Genre et sortie : les familles ---------- */
// Les mesures validées : lettres, dessin, écart entre deux rangées, la place de chaque famille selon son nombre de réponses, celle de
// « Je ne sais pas », et la plus grande place qu'une unité peut prendre quand il y a moins de familles.
// Tablette couchée, la sortie met ses familles côte à côte, le dessin au-dessus de la réponse.
const FAMILLES = {
  histoire: {
    tel: {lettres: 29, dessin: 146, ecart: 34, places: [0, 171, 204, 280], bas: 85, unite: 1.15},
    debout: {lettres: 32, dessin: 170, ecart: 36, places: [0, 176, 176, 264], bas: 82, unite: 1.3},
    couche: {lettres: 28, dessin: 142, ecart: 36, places: [0, 140, 160, 300], bas: 70, unite: 1.35},
  },
  sortie: {
    tel: {lettres: 36, dessin: 168, ecart: 26, places: [0, 207], bas: 107, unite: 1.15},
    debout: {lettres: 43, dessin: 186, ecart: 26, places: [0, 197], bas: 102, unite: 1.2},
    couche: {lettres: 34.5, dessin: 196, ecart: 20, places: [0, 367], bas: 80, unite: 1.15, front: true},
  },
};

function reponse([id, texte, , , , phrase]) {
  const vue = make("button", "qz-rep cursor-interaction");
  vue.type = "button";
  vue.dataset.id = id;
  const mots = cache(make("span", "qz-rep-mots")), dite = make("span", "qz-dite"), b = make("b");
  dite.append(b);
  mots.append(make("span", "qz-rep-texte", texte), dite);
  const star = cache(make("span", "qz-case"));
  star.innerHTML = `<svg viewBox="0 0 100 100"><path d="${TRACE}" stroke="url(#qz-rose-violet)"/><path class="qz-plein" d="${TRACE}" fill="url(#qz-rose-violet)"/></svg>`;
  vue.append(star, mots);
  vue.phrase = phrase;
  return vue;
}

/* ---------- La page ---------- */
// slide : la question ; choix : les réponses qui mènent à un livre ; cochees : celles déjà choisies ; change(ids) : à chaque toucher.
export function pageCartes({slide, choix, cochees, change}) {
  const familles = slide.vue === "familles";
  const zone = make("div", familles ? "qz-familles" : "qz-cartes"), vues = [];
  zone.setAttribute("role", "group");
  zone.dataset.page = slide.key;
  zone.classList.toggle("is-gauche", GAUCHE.includes(slide.key));
  let choisies = cochees.filter(id => choix.some(([autre]) => autre === id));

  const ajoute = (vue, lu) => { vue.lu = lu; vues.push(vue); return vue; };
  if (familles) {
    zone.insertAdjacentHTML("beforeend", '<svg class="qz-defs" width="0" height="0" aria-hidden="true"><defs><linearGradient id="qz-rose-violet" x1="0" y1="0" x2="0" y2="1"><stop class="qz-d1" offset=".28"/><stop class="qz-d2" offset=".72"/></linearGradient></defs></svg>');
    for (const [image, ids] of slide.familles) {
      const siennes = choix.filter(([id]) => ids.includes(id));
      if (!siennes.length) continue;
      const famille = make("div", "qz-famille"), liste = make("div", "qz-liste");
      liste.append(...siennes.map(c => ajoute(reponse(c), c)));
      // Un doigt posé entre deux réponses touche la plus proche.
      liste.addEventListener("click", event => {
        if (event.target !== liste) return;
        const loin = vue => { const {top, bottom} = vue.getBoundingClientRect(); return Math.max(top - event.clientY, event.clientY - bottom, 0); };
        const proche = [...liste.children].sort((a, b) => loin(a) - loin(b))[0];
        if (loin(proche) < 24) proche.click();
      });
      famille.append(etoile("qz-ligne"), dessin(image, ECHELLE[slide.key]?.[image]), liste);
      zone.append(famille);
    }
    const seule = choix.find(([id]) => id === LIBRE);
    if (seule) {
      const vue = ajoute(reponse(seule), seule);
      vue.classList.add("is-seule");
      const bas = make("div", "qz-bas");
      bas.append(etoile("qz-ligne"), vue);
      zone.append(bas);
    }
  } else {
    for (const c of choix) zone.append(ajoute(carte(c, slide.key), c));
  }

  const montre = () => {
    for (const vue of vues) {
      const oui = choisies.includes(vue.dataset.id);
      vue.setAttribute("aria-pressed", String(oui));
      // Le lecteur d'écran entend la réponse, puis la phrase quand elle est cochée.
      vue.setAttribute("aria-label", oui ? `${vue.lu[1]}. ${vue.lu[5]}` : vue.lu[1]);
    }
  };
  for (const vue of vues) vue.addEventListener("click", () => {
    const id = vue.dataset.id;
    choisies = choisies.includes(id) ? choisies.filter(autre => autre !== id) : id === LIBRE ? [id] : [...choisies.filter(autre => autre !== LIBRE), id];
    montre();
    change(choisies);
  });
  montre();

  /* La plus grande taille où tout tient, la réponse comme la phrase, sans toucher l'étoile. */
  const mesure = () => (zone.querySelector(".qz-case")?.offsetWidth || 0) / (familles ? parseFloat(getComputedStyle(zone).getPropertyValue("--etoile")) || 31 : 27);
  const pose = (nom, valeur) => zone.style.setProperty(nom, valeur);

  function ajusteCartes(u) {
    const [max, ref, d, lettres, phrases] = CARTES[slide.key][format()], n = vues.length, c = colonnes(max, n), rangs = Math.ceil(n / c);
    zone.style.gridTemplateColumns = `repeat(${c}, minmax(0, 1fr))`;
    vues.forEach((vue, i) => { vue.style.gridColumn = i === n - 1 && n % c ? `span ${c - (n % c) + 1}` : ""; });
    const ecart = parseFloat(getComputedStyle(zone).rowGap) / u || 0, libre = (zone.clientHeight / u - ecart * (rangs - 1)) / rangs, plancher = Math.max(16, 12.5 / u);
    const tient = b => {
      const boite = b.parentElement;
      if (b.offsetHeight > boite.clientHeight + 1 || b.scrollWidth > boite.clientWidth + 1) return false;
      const star = b.closest(".qz-carte").querySelector(".qz-case").getBoundingClientRect(), x = star.left + star.width / 2, y = star.top + star.height / 2;
      const loin = (boite.parentElement.classList.contains("qz-envers") ? 27 : 18) * u, range = document.createRange();
      range.selectNodeContents(b);
      return [...range.getClientRects()].every(r => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top + r.height * .12 - y, 0, y - (r.bottom - r.height * .2))) > loin);
    };
    const essaie = (nom, select, depart) => {
      const mots = [...zone.querySelectorAll(select)];
      for (let t = depart; t >= plancher; t -= .5) { pose(nom, t); if (mots.every(tient)) return t; }
      return 0;
    };
    // Avec moins de cartes, chacune prend un peu plus de place, sans devenir énorme. Quand la largeur ne change pas (dessin à gauche, ou
    // tablette couchée avec toutes ses colonnes), les lettres non plus.
    const tout = n === slide.choices.length, large = GAUCHE.includes(slide.key) || tout && slide.key === "priorite" || format() === "couche" && c === max ? 1.03 : 1.18;
    // Un dessin à gauche prend sur la place des mots : il ne grandit que s'il y a moins de cartes.
    const dessinMax = tout && (GAUCHE.includes(slide.key) || slide.key === "priorite") ? 1.06 : 1.25;
    // Jamais une carte trop basse pour le doigt : la page défile plutôt.
    for (let h = Math.max(44 / u, Math.min(libre, ref * (slide.key === "priorite" && format() === "couche" ? 1.03 : 1.3))), tour = 0; tour < 14; h *= 1.07, tour++) {
      const part = h / ref, grand = Math.min(large, Math.max(1, part));
      zone.style.gridTemplateRows = `repeat(${rangs}, ${(h * u).toFixed(2)}px)`;
      pose("--d", (d * Math.min(dessinMax, part)).toFixed(1));
      const t = essaie("--t", ".qz-face b", lettres * grand);
      if (t && essaie("--tz", ".qz-envers b", Math.min(phrases * grand, t + 1))) return h > libre + 1;
    }
    return true;
  }

  // La phrase est coupée ligne par ligne : chaque ligne a son dégradé et s'écrit l'une après l'autre.
  function lignes() {
    for (const vue of vues) {
      const b = vue.querySelector(".qz-dite b"), mots = net(vue.phrase).split(" "), rangees = [];
      b.replaceChildren(...mots.flatMap((mot, i) => { const node = make("span"); node.textContent = mot; return i ? [" ", node] : [node]; }));
      let y = null;
      [...b.children].forEach((node, i) => {
        if (y === null || Math.abs(node.offsetTop - y) > 4) { rangees.push([]); y = node.offsetTop; }
        rangees.at(-1).push(mots[i]);
      });
      b.replaceChildren(...rangees.flatMap((rang, i) => {
        const node = make("span", "qz-p");
        node.textContent = rang.join(" ");
        node.style.setProperty("--n", i);
        return i ? [document.createElement("br"), node] : [node];
      }));
    }
  }
  // Téléphone et tablette debout : les familles l'une sous l'autre. Tablette couchée : l'amour d'un côté, les deux autres en face ; pour la
  // sortie, toutes côte à côte.
  function range(u) {
    const f = format(), {ecart, places, bas, unite, front} = FAMILLES[slide.key][f], familles = [...zone.querySelectorAll(".qz-famille")], seule = zone.querySelector(".qz-bas");
    const poids = familles.map(node => places[Math.min(places.length - 1, node.querySelectorAll(".qz-rep").length)]), deux = !front && f === "couche" && familles.length > 1;
    const rangees = [...(front ? poids.slice(0, 1) : !deux ? poids : poids.length > 2 ? poids.slice(1) : [Math.max(...poids)]), ...(seule ? [bas] : [])];
    zone.style.gridTemplateColumns = front ? `repeat(${familles.length || 1}, minmax(0, 1fr))` : deux ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)";
    familles.forEach((node, i) => {
      node.style.gridArea = !deux ? "" : familles.length > 2 ? ["1 / 1 / 3 / 2", "1 / 2", "2 / 2"][i] : `1 / ${i + 1}`;
      node.querySelector(".qz-ligne").dataset.place = front ? (familles[i + 1] ? "cote" : "") : deux ? (i === 0 ? "cote" : i === 1 ? "" : "haut") : i ? "haut" : "";
      node.classList.toggle("is-grande", deux && i === 0 && familles.length > 2);
    });
    if (seule) seule.style.gridColumn = "1 / -1";
    const libre = zone.clientHeight / u - ecart * (rangees.length - 1), somme = rangees.reduce((a, b) => a + b, 0), une = longueur || Math.min(unite, libre / somme);
    zone.style.gridTemplateRows = rangees.map(p => `${(p * une * u).toFixed(2)}px`).join(" ");
  }
  let longueur = 0;
  function ajusteFamilles(u) {
    const {lettres, dessin: d, front} = FAMILLES[slide.key][format()], plancher = Math.max(17, 12.5 / u);
    pose("--d", d);
    range(u);
    // Petit téléphone : le dessin de la sortie ne dépasse jamais sa rangée.
    if (slide.key === "sortie" && !front) pose("--d", Math.min(d, ...[...zone.querySelectorAll(".qz-famille")].map(node => node.clientHeight / u * .95)).toFixed(1));
    for (const vue of vues) vue.querySelector(".qz-dite b").textContent = net(vue.phrase);
    zone.classList.add("is-ouvert");
    const haut = liste => [...liste.children].reduce((somme, x) => somme + x.offsetHeight, 0) + (liste.children.length - 1) * 3 * u;
    const tient = () => [...zone.querySelectorAll(".qz-rep-texte")].every(x => x.scrollWidth <= x.clientWidth + 1)
      && [...zone.querySelectorAll(".qz-liste")].every(liste => haut(liste) <= (front ? liste.parentElement.clientHeight - (d + 8) * u : liste.clientHeight) + 1)
      && [...zone.querySelectorAll(".qz-bas")].every(bas => bas.querySelector(".qz-rep-mots").offsetHeight <= bas.clientHeight - 5 * u);
    let ok = false;
    for (let t = lettres; t >= plancher && !ok; t -= .5) { pose("--t", t); ok = tient(); }
    zone.classList.remove("is-ouvert");
    lignes();
    // Le voile part du milieu de l'étoile.
    for (const vue of vues) {
      const a = vue.getBoundingClientRect(), star = vue.querySelector(".qz-case").getBoundingClientRect();
      vue.style.setProperty("--ox", `${(star.left + star.width / 2 - a.left).toFixed(1)}px`);
      vue.style.setProperty("--oy", `${(star.top + star.height / 2 - a.top).toFixed(1)}px`);
    }
    return !ok;
  }

  let taille = "";
  function ajuste(force) {
    const u = mesure();
    if (!u || !zone.isConnected) return;
    const place = `${zone.parentElement.clientWidth} ${zone.parentElement.clientHeight}`;
    if (!force && place === taille) return;
    taille = place;
    zone.classList.add("is-fige");
    zone.classList.remove("is-longue");
    // Écran vraiment trop petit : la page défile plutôt que d'écrire trop petit ou de couper un mot.
    longueur = 0;
    let longue = familles ? ajusteFamilles(u) : ajusteCartes(u);
    if (longue && familles) for (longueur = .8; longueur < 1.6 && ajusteFamilles(u); longueur += .1);
    zone.classList.toggle("is-longue", longue);
    void zone.offsetHeight;
    zone.classList.remove("is-fige");
  }
  const veille = new ResizeObserver(() => { if (zone.isConnected) ajuste(false); });
  return {
    vue: zone,
    // À lancer une fois la page affichée, puis encore quand les polices sont là.
    demarre() {
      ajuste(true);
      veille.observe(zone.parentElement);
      document.fonts?.ready.then(() => ajuste(true));
    },
    arrete() { veille.disconnect(); },
  };
}

// « Montre-moi déjà un livre » : il arrive sous « Continuer » dès qu'une réponse est cochée. Sa place est gardée, rien ne bouge.
export function lienDeja(text, action) {
  const vue = make("button", "qz-lien cursor-interaction");
  vue.type = "button";
  vue.append(etoile("qz-lien-etoile"), make("span", "", text));
  vue.addEventListener("click", action);
  return vue;
}
