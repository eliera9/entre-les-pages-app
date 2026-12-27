// La première page du quiz, « On lit quoi ce soir ? », et la façon dont le quiz s'ouvre (choisies zone par zone le 27 décembre 2026) :
// le bouton de l'Accueil s'agrandit jusqu'à remplir l'écran, et le quiz redevient le bouton quand on le ferme.
const GRANDIT = "cubic-bezier(.77,0,.175,1)";
const calme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
const bouton = (className, text) => Object.assign(make("button", `${className} cursor-interaction`, text), {type: "button"});

const TRAITS = '<svg viewBox="0 0 600 600"><circle cx="300" cy="300" r="266"/><circle cx="300" cy="300" r="276" stroke-width="1" opacity=".7"/></svg>';
const ETOILE = '<svg viewBox="0 0 200 20"><path d="M0 10H82M118 10H200"/><path class="qz-orn-etoile" d="M100 1Q101 9.300 109 10 101 10.700 100 19 99 10.700 91 10 99 9.300 100 1z"/></svg>';

// pile : {romans, mangas} (les mangas comptés par série).
export function pageEntree({pile, reprendre, commence, hasard}) {
  const vue = make("div", "qz-entree"), vide = !pile.romans && !pile.mangas;

  const haut = make("div", "qz-entree-haut"), nombres = make("p", "qz-nombres");
  const mots = [[pile.romans, "roman"], [pile.mangas, "manga"]].filter(([n]) => n);
  mots.forEach(([n, mot], i) => {
    if (i) nombres.append(make("span", "", " et "));
    nombres.append(make("b", mot === "manga" ? "is-manga" : "", String(n)), " ", make("span", "", n > 1 ? `${mot}s` : mot));
  });
  haut.append(nombres, make("p", "qz-capitales", "dans ta pile"));
  haut.hidden = vide;

  const medaillon = make("div", "qz-medaillon");
  medaillon.setAttribute("aria-hidden", "true");
  medaillon.innerHTML = TRAITS;
  medaillon.append(make("span", "qz-tasse"));

  const titre = make("h2", "qz-entree-titre");
  titre.append("On lit quoi ", make("em", "", "ce\u00a0soir\u00a0?"));

  const phrase = make("p", "qz-entree-phrase"), orn = make("i", "qz-orn");
  orn.setAttribute("aria-hidden", "true");
  orn.innerHTML = ETOILE;
  phrase.append(orn, ...(vide ? ["Ta pile est vide pour l'instant. ", make("em", "", "Ajoute un livre « à lire » et reviens me voir.")] : ["Quelques questions, ", make("em", "", "et tu sauras quoi lire.")]));

  const bas = make("div", "qz-entree-bas");
  const go = bouton("qz-commencer", reprendre ? "Reprendre" : "Commencer");
  const de = bouton("qz-hasard");
  de.append(make("i"), make("span", "", "Au hasard"));
  go.disabled = de.disabled = vide;
  go.addEventListener("click", commence);
  de.addEventListener("click", hasard);
  bas.append(go, de);

  vue.append(haut, medaillon, titre, phrase, bas);
  return vue;
}

/* ---------- Le bouton s'agrandit, puis le quiz redevient le bouton ---------- */
// Une animation qui repart toujours de là où elle en est : fermer pendant l'ouverture ne fait pas de saut.
function mouvements() {
  const cours = new Map();
  return (node, but, duration, easing, delay = 0) => {
    const avant = cours.get(node), style = getComputedStyle(node), depart = {};
    for (const nom in but) depart[nom] = avant || !node.style[nom] ? style[nom] : node.style[nom];
    if (avant) { Object.assign(node.style, depart); avant.cancel(); }
    const anime = node.animate([depart, but], {duration, easing, delay, fill: "both"});
    cours.set(node, anime);
    return new Promise(resolve => {
      anime.onfinish = () => {
        if (cours.get(node) !== anime) return resolve(false);
        Object.assign(node.style, but);
        anime.cancel();
        cours.delete(node);
        resolve(true);
      };
      anime.oncancel = () => resolve(false);
    });
  };
}

export function ouverture(card, trigger) {
  const va = mouvements();
  let peau = null; // la copie du bouton, posée exactement dessus : on ne voit pas le passage de l'un à l'autre
  let ferme = false;
  const place = () => {
    const rect = trigger?.isConnected ? trigger.getBoundingClientRect() : null;
    return rect?.width && rect.bottom > 0 && rect.top < innerHeight ? rect : null;
  };
  const trou = rect => {
    const page = card.getBoundingClientRect();
    return `inset(${rect.top - page.top}px ${page.right - rect.right}px ${page.bottom - rect.bottom}px ${rect.left - page.left}px round ${rect.height / 2}px)`;
  };
  const PLEIN = "inset(0px 0px 0px 0px round 0px)";
  const contenu = () => [...card.children].filter(node => node !== peau);

  function copie(rect, opacity) {
    peau?.remove();
    peau = trigger.cloneNode(true);
    for (const {name} of [...peau.attributes]) if (name !== "class") peau.removeAttribute(name);
    peau.classList.add("qz-peau");
    peau.tabIndex = -1;
    peau.setAttribute("aria-hidden", "true");
    Object.assign(peau.style, {left: `${rect.left}px`, top: `${rect.top}px`, inlineSize: `${rect.width}px`, blockSize: `${rect.height}px`, opacity});
    card.append(peau);
    // Le dé respire : la copie respire au même moment.
    const de = trigger.querySelector(".next-reading-die")?.getAnimations?.()[0], sien = peau.querySelector(".next-reading-die")?.getAnimations?.()[0];
    if (de && sien) sien.currentTime = de.currentTime;
  }

  return {
    async ouvre() {
      const rect = place();
      if (calme() || !rect) {
        card.style.opacity = 0;
        if (await va(card, {opacity: 1}, 220, "ease") && !ferme) card.style.opacity = "";
        return;
      }
      const dedans = contenu();
      copie(rect, 1);
      card.style.clipPath = trou(rect);
      for (const node of dedans) node.style.opacity = 0;
      va(peau, {opacity: 0}, 260, "ease", 60);
      for (const node of dedans) va(node, {opacity: 1}, 400, "ease", node.classList.contains("qz-close") ? 380 : 210).then(fini => { if (fini && !ferme) node.style.opacity = ""; });
      if (await va(card, {clipPath: PLEIN}, 680, GRANDIT) && !ferme) {
        card.style.clipPath = "";
        peau?.remove();
        peau = null;
      }
    },
    // vite : on part lire ou voir une fiche, le quiz s'efface simplement.
    async ferme(vite) {
      ferme = true;
      const rect = vite ? null : place();
      if (calme() || !rect) return va(card, {opacity: 0}, calme() ? 160 : 220, "ease");
      if (!card.style.clipPath) card.style.clipPath = PLEIN;
      for (const node of contenu()) va(node, {opacity: 0}, node.classList.contains("qz-close") ? 140 : 300, "ease");
      if (!peau) copie(rect, 0);
      va(peau, {opacity: 1}, 200, "ease", 280);
      return va(card, {clipPath: trou(rect)}, 480, GRANDIT);
    },
  };
}
