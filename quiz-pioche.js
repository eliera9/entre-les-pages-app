// « Plutôt roman ou plutôt manga ? » : deux pioches de vraies couvertures (choisies zone par zone le 27 décembre 2026).
// La couverture du dessus glisse sur le côté et laisse la place à la suivante ; le titre écrit dessous change avec elle.
const PAS = 2800; // une nouvelle couverture toutes les 2,8 secondes
const calme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Cinq livres au hasard : avec leur couverture d'abord, et un titre assez court pour tenir dessous.
export function tirage(livres, hasard = Math.random) {
  const rang = livre => (livre.coverData ? 0 : 2) + (String(livre.title || "").length > 32 ? 1 : 0);
  return livres.filter(livre => livre.title).map(livre => [rang(livre), hasard(), livre]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 5).map(([, , livre]) => livre);
}

// Le trajet d'une couverture, compté en pas : au fond, au milieu, dessus, puis elle part sur le côté (cote : -1 à gauche, 1 à droite).
function trajet(tours, cote) {
  const fond = "translateY(calc(-32 * var(--u))) scale(.88)", milieu = "translateY(calc(-16 * var(--u))) scale(.94)";
  return [
    [0, fond, 0, 1], [.25, fond, 1, 1], [1.9, fond, 1, 1], [2.2, milieu, 1, 2], [2.9, milieu, 1, 2], [3.2, "none", 1, 3], [3.9, "none", 1, 3],
    [3.95, "none", 1, 4, "cubic-bezier(.4,0,.7,1)"], [4.15, `translate(${46 * cote}%, 2%) rotate(${7 * cote}deg)`, 1, 4],
    [4.3, `translate(${78 * cote}%, 5%) rotate(${12 * cote}deg)`, 0, 4], [4.35, fond, 0, 0], [tours, fond, 0, 0],
  ].map(([pas, transform, opacity, zIndex, easing = "ease"]) => ({offset: pas / tours, transform, opacity, zIndex, easing}));
}
const FONDU = tours => [[0, 0], [3.1, 0], [3.25, 1], [4, 1], [4.15, 0], [tours, 0]].map(([pas, opacity]) => ({offset: pas / tours, opacity}));

export function pioche({mot, livres, cover, cote}) {
  const vue = make("button", "qz-pioche cursor-interaction");
  vue.type = "button";
  vue.setAttribute("aria-label", mot);
  const pile = make("span", "qz-pile"), titres = make("span", "qz-comme");
  const suite = [...livres];
  // Il faut au moins cinq couvertures pour que le paquet tourne : avec deux, trois ou quatre livres, elles repassent.
  if (livres.length > 1) while (suite.length < 5) suite.push(...livres);
  const fixe = calme() || livres.length < 2, anims = [];
  for (const livre of suite) {
    const couv = make("span", "qz-couv"), image = cover(livre._livre || livre);
    if (image.tagName === "IMG") image.loading = "eager";
    couv.append(image);
    pile.append(couv);
    const titre = String(livre.title).trim(), ligne = make("span", "", "comme ");
    // Un titre court reste sur une ligne : « comme » passe au-dessus s'il manque de place.
    ligne.append(titre.length <= 20 ? make("span", "qz-court", titre) : titre);
    titres.append(ligne);
  }
  const texte = make("span", "qz-pioche-texte");
  texte.append(make("b", "", mot), titres);
  for (const part of [pile, texte]) part.setAttribute("aria-hidden", "true");
  vue.append(pile, texte);
  vue.classList.toggle("is-fixe", fixe);

  // Les deux paquets ne bougent pas en même temps.
  const avance = cote > 0 ? .7 : .2;
  let choix = 0;
  const pas = () => ((Number(anims[0]?.currentTime) || 0) / PAS + avance) % 1;
  return {
    vue,
    // À lancer une fois la page affichée.
    demarre() {
      if (fixe) return;
      const tours = suite.length, options = i => ({duration: tours * PAS, iterations: Infinity, delay: -(tours - i + avance) * PAS});
      [...pile.children].forEach((node, i) => anims.push(node.animate(trajet(tours, cote), options(i))));
      [...titres.children].forEach((node, i) => anims.push(node.animate(FONDU(tours), options(i))));
    },
    // L'autre réponse est choisie : la couverture finit son geste, puis le paquet s'arrête.
    arrete() {
      const n = ++choix, gele = () => { if (n === choix) for (const anime of anims) anime.pause(); }, ou = pas();
      ou > .35 && ou < .9 ? gele() : setTimeout(gele, ((.375 - ou + 1) % 1) * PAS);
    },
    reprend() {
      choix += 1;
      for (const anime of anims) anime.play();
    },
  };
}
