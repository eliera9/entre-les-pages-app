// Le volet d'un livre, à la fin du quiz (choisi zone par zone le 29 décembre 2026) : la couverture touchée glisse dedans pendant que la
// page derrière recule, l'étoile fait un tour et le trait s'ouvre de chaque côté. Il s'agrandit pour lire le résumé.
import {NOIRCEUR} from "./promesse.js?v=envies-1";
import {lieu, mangaFiche, resume} from "./quiz-resultats.js?v=quiz-3";

const ASTRE = "M50 2Q53 45 98 50 53 55 50 98 47 55 2 50 47 45 50 2z";
export const etoile = className => {
  const boite = document.createElement("span");
  boite.innerHTML = `<svg class="${className}" viewBox="0 0 100 100" aria-hidden="true"><path d="${ASTRE}"/></svg>`;
  return boite.firstChild;
};
export function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
export function bouton(className, text, action) {
  const node = make("button", `${className} cursor-interaction`, text);
  node.type = "button";
  node.addEventListener("click", action);
  return node;
}
// Un nom composé ne se coupe pas au tiret, un signe double ne passe pas seul à la ligne.
export const net = text => String(text ?? "").replace(/’/g, "'").replace(/(\p{L})-(?=\p{L})/gu, "$1-\u2060").replace(/« /g, "«\u00a0").replace(/ ([»?!:;&])/g, "\u00a0$1");
// Tablette couchée, tablette debout ou téléphone : les mêmes seuils que la mesure --u de quiz-pages.css.
export const forme = () => matchMedia("(min-aspect-ratio: 1/1)").matches ? "couche" : matchMedia("(max-width: 559px)").matches ? "tel" : "debout";

/* ---------- Ce que la fiche donne au volet ---------- */
const pareil = text => String(text || "").normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
// « Académie Castelan, tome 2 » ; le nom de la saga n'est pas répété quand c'est déjà le titre du livre.
export function saga({saga: nom, volume, title}) {
  if (!String(nom || "").trim()) return "";
  const chiffre = String(volume ?? "").replace(",", ".").match(/\d+(?:\.\d+)?/)?.[0], tome = chiffre ? String(Number(chiffre)).replace(".", ",") : "";
  if (pareil(nom) === pareil(title)) return tome ? `Tome ${tome} de la saga` : "";
  return tome ? `${nom.trim()}, tome ${tome}` : nom.trim();
}
// Entre les deux filets, dans cet ordre : l'endroit de l'histoire, les pages, le côté sombre.
export function infos(book) {
  const pages = Number(book.promesse?.pages || book.pageCount) || 0;
  return [lieu(book.epoque, book.title)?.court, pages > 0 && pages <= 2000 ? `${pages} pages` : "", NOIRCEUR.find(([n]) => n === Number(book.promesse?.noirceur))?.[1]].filter(Boolean);
}

const IOS = "cubic-bezier(.32,.72,0,1)", SORT = "cubic-bezier(.23,1,.32,1)", OUVRE = 460, FERME = 320;
const CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.500l6 6 6-6"/></svg>';

export function creeVolet({vue, page, actions, calme}) {
  const voile = make("div", "qz-fin-voile"), volet = make("section", "qz-fin-volet");
  volet.setAttribute("role", "dialog");
  volet.setAttribute("aria-modal", "true");
  volet.tabIndex = -1;
  volet.hidden = true;
  let livre = null, faites = [], vol = null, geste = null;
  const ouvert = () => vue.classList.contains("is-volet"), long = () => volet.classList.contains("is-long");
  const descendu = () => new DOMMatrix(getComputedStyle(volet).transform).m42;
  const q = selector => volet.querySelector(selector);

  /* ---------- Ce qu'il contient ---------- */
  function remplit() {
    const {book} = livre, fiche = book._livre, texte = resume(book.summary), couche = forme() === "couche", manga = book._manga ? mangaFiche(book) : null, dits = manga?.infos || infos(book), genre = manga?.genre || book.genres?.[0];
    const duo = make("div", "qz-fin-duo"), image = make("span", "qz-fin-vc"), mots = make("div", "qz-fin-fiche"), suite = manga ? "" : saga(book);
    volet.setAttribute("aria-label", book.title);
    volet.classList.toggle("is-manga", Boolean(manga));
    image.append(actions.cover(fiche));
    if (genre) mots.append(make("em", "qz-fin-lieu", net(genre)));
    mots.append(make("h3", "", net(book.title)));
    if (suite) mots.append(make("i", "qz-fin-saga", net(suite)));
    if (book.author) mots.append(make("small", "", net(book.author)));
    duo.append(image, mots);
    const haut = make("div", "qz-fin-haut");
    haut.append(duo);
    if (dits.length) {
      const filets = make("p", "qz-fin-filets");
      dits.forEach((dit, i) => filets.append(...(i ? [etoile("qz-fin-point")] : []), make("span", "", net(dit))));
      haut.append(filets);
    }
    // Le début du résumé, qui s'efface ; « Lire le résumé » déroule la suite.
    const lit = make("div", "qz-fin-lit"), reste = texte.reste, accroche = texte.accroche ? make("p", "qz-fin-accroche", net(texte.accroche)) : null;
    const lire = reste.length ? bouton("qz-fin-lire", undefined, () => deplie(!long())) : null;
    const corps = make("div", "qz-fin-texte");
    corps.append(...reste.map(ligne => make("p", "", net(ligne))));
    if (lire) {
      lire.append(make("span"));
      lire.insertAdjacentHTML("beforeend", CHEVRON);
    }
    if (couche) {
      const milieu = make("div", "qz-fin-milieu"), debut = make("div", "qz-fin-debut"), bas = make("div", "qz-fin-bas"), dedans = make("div");
      if (reste.length) { debut.append(make("div")); debut.firstChild.append(make("p", "", net(reste[0]))); dedans.append(corps); bas.append(dedans); }
      milieu.append(...(accroche ? [accroche] : []), ...(lire ? [debut, lire] : []));
      lit.append(haut, milieu, ...(lire ? [bas] : []));
    } else {
      const roule = make("div", "qz-fin-roule");
      roule.append(corps);
      lit.append(haut, ...(accroche ? [accroche] : []), ...(lire ? [roule, lire] : []));
    }
    const pied = make("div", "qz-fin-pied"), go = bouton("qz-fin-go", manga?.bouton || "Je le commence", () => { go.disabled = true; actions.commence(book); });
    let tete = fiche.readingPriority === "En premier", occupe = false;
    const top = bouton("qz-fin-lien", "", async () => {
      if (occupe) return;
      occupe = true;
      dessine(tete = !tete);
      try { await actions.enTete(book, tete); } catch { dessine(tete = !tete); } finally { occupe = false; }
    });
    const dessine = oui => { top.setAttribute("aria-pressed", String(oui)); top.textContent = oui ? "En tête de ta pile" : "En tête de ma pile"; };
    dessine(tete);
    pied.append(go, bouton("qz-fin-lien", "Voir sa fiche", () => actions.fiche(book)), top);
    const prise = make("div", "qz-fin-prise");
    prise.append(etoile("qz-fin-poignee"));
    volet.classList.remove("is-long");
    volet.replaceChildren(prise, lit, pied, bouton("qz-fin-ferme", "Fermer", ferme));
    marque();
  }
  function marque() {
    const lire = q(".qz-fin-lire");
    if (!lire) return;
    lire.firstChild.textContent = long() ? "Refermer le résumé" : "Lire le résumé";
    lire.setAttribute("aria-expanded", String(long()));
  }
  // La hauteur la plus grande, puis les réglages qui dépendent de la place : une étoile n'est jamais seule au bout d'une ligne.
  function range() {
    delete volet.dataset.serre;
    const f = vue.dataset.forme, b = q(".qz-fin-vc").offsetWidth / {couche: 122, debout: 120, tel: 106}[f], H = vue.clientHeight;
    volet.style.maxBlockSize = `${Math.round(Math.min(H - 44, Math.max(H * (H < 500 ? .88 : .75), (f === "couche" ? 290 : 600) * b)))}px`;
    for (const point of volet.querySelectorAll(".qz-fin-point")) point.style.visibility = point.nextElementSibling.offsetTop > point.previousElementSibling.offsetTop + 4 ? "hidden" : "";
    // « Je reprends au chapitre 120 » est plus long que « Je le commence » : ses lettres se réduisent s'il le faut.
    const go = q(".qz-fin-go"), mots = document.createRange();
    go.style.fontSize = "";
    mots.selectNodeContents(go);
    const trop = mots.getBoundingClientRect().width / (go.clientWidth - 20);
    if (trop > 1) go.style.fontSize = `${Math.max(11, parseFloat(getComputedStyle(go).fontSize) / trop).toFixed(2)}px`;
    // Une fiche très bavarde : on montre un peu moins du résumé, puis des lettres un rien plus petites, pour que « Lire le résumé » se voie.
    const lit = q(".qz-fin-lit"), deborde = () => f === "couche" ? volet.scrollHeight > volet.clientHeight + 2 : lit.scrollHeight > lit.clientHeight + 2;
    if (livre.book._manga && f !== "couche" && q(".qz-fin-roule")) debut(lit, 56 * b);
    else for (const serre of ["1", "2", "3"]) { if (!deborde()) break; volet.dataset.serre = serre; }
  }

  // Un manga a trois infos entre ses filets, souvent sur deux lignes : le début du résumé prend juste la place qui reste. En dessous d'une
  // ligne et demie, les lettres rapetissent d'abord, puis il disparaît.
  function debut(lit, entier) {
    const roule = q(".qz-fin-roule");
    roule.style.transition = "none";
    for (const serre of ["", "2", "3"]) {
      if (serre) volet.dataset.serre = serre;
      volet.style.setProperty("--dh", `${entier}px`);
      const place = entier - Math.max(0, lit.scrollHeight - lit.clientHeight);
      volet.style.setProperty("--dh", `${place < entier * .55 ? 0 : Math.floor(place)}px`);
      if (place >= entier * .55) break;
    }
    void roule.offsetHeight;
    roule.style.transition = "";
  }

  /* ---------- Ouvrir, fermer ---------- */
  function anime(node, frames, options) {
    if (!node || calme) return null;
    const a = node.animate(frames, {fill: "backwards", ...options});
    faites.push(a);
    return a;
  }
  // Tout ce qui bouge encore se met en place.
  function finit() {
    for (const a of faites) a.cancel();
    faites = [];
    vol?.remove();
    vol = null;
    q(".qz-fin-vc")?.style.removeProperty("opacity");
  }
  // La page derrière : part de 0 (volet fermé) à 1 (volet ouvert).
  function recule(part) {
    page.style.transform = part ? `translateY(${20 * part}px) scale(${1 - .1 * part})` : "";
    voile.style.opacity = part === 0 || part === 1 ? "" : part;
  }
  // La couverture va de la page au volet, ou du volet à la page.
  function vole(entre) {
    const la = livre.couv, ici = q(".qz-fin-vc");
    if (calme) { la.classList.toggle("is-partie", entre); return; }
    const E = vue.getBoundingClientRect(), C = ici.getBoundingClientRect(), dy = entre ? descendu() : 0, lit = q(".qz-fin-lit").getBoundingClientRect();
    let D = la.getBoundingClientRect();
    if (!entre) {
      // Le résumé est ouvert et la couverture n'est plus à l'écran : elle réapparaît simplement à sa place.
      if (!C.width || (lit.height && C.bottom < lit.top + C.height * .4)) { la.classList.remove("is-partie"); anime(la, [{opacity: 0}, {opacity: 1}], {duration: FERME, easing: "ease"}); return; }
      // Sa place quand la page n'a pas reculé.
      const m = new DOMMatrix(getComputedStyle(page).transform), milieu = E.left + E.width / 2;
      D = {left: milieu + (D.left - milieu) / m.a, top: E.top + (D.top - E.top - m.f) / m.a, width: D.width / m.a};
    }
    const copie = ici.cloneNode(true), allure = getComputedStyle(ici), loin = `translate(${D.left - C.left}px,${D.top - C.top + dy}px) scale(${D.width / C.width})`;
    copie.classList.add("is-vol");
    copie.setAttribute("aria-hidden", "true");
    Object.assign(copie.style, {left: `${C.left - E.left}px`, top: `${C.top - E.top - dy}px`, inlineSize: `${C.width}px`, blockSize: `${C.height}px`, borderRadius: allure.borderRadius, boxShadow: allure.boxShadow, opacity: ""});
    vue.append(copie);
    vol = copie;
    ici.style.opacity = 0;
    la.classList.add("is-partie");
    const a = anime(copie, entre ? [{transform: loin}, {transform: "none"}] : [{transform: "none"}, {transform: loin}], {duration: entre ? OUVRE : FERME, easing: IOS, fill: "both"});
    a.onfinish = () => {
      if (!entre) { la.classList.remove("is-partie"); finit(); return; }
      copie.remove();
      if (vol === copie) vol = null;
      ici.style.removeProperty("opacity");
    };
  }
  function ouvre(choisi) {
    finit();
    livre?.couv.classList.remove("is-partie");
    livre = choisi;
    volet.hidden = false;
    volet.style.transform = "";
    remplit();
    range();
    volet.getBoundingClientRect();
    vole(true);
    // Les mots attendent que la couverture soit passée ; l'étoile fait un tour, puis le trait s'ouvre de chaque côté.
    anime(q(".qz-fin-fiche"), [{opacity: 0}, {opacity: 1}], {duration: 280, delay: 270, easing: "ease"});
    anime(q(".qz-fin-poignee"), [{transform: "translate(-50%,-50%) rotate(-360deg) scale(.4)", opacity: 0}, {opacity: 1, offset: .3}, {transform: "translate(-50%,-50%) rotate(0deg) scale(1)", opacity: 1}], {duration: 820, delay: 120, easing: "cubic-bezier(.3,.9,.3,1)"});
    anime(volet, [{clipPath: "inset(-2px 50% 0 50%)"}, {clipPath: "inset(-2px 0% 0 0%)"}], {duration: 760, delay: 300, easing: SORT, pseudoElement: "::before"});
    vue.classList.add("is-volet");
    recule(1);
    page.inert = true;
    volet.focus({preventScroll: true});
  }
  function ferme() {
    if (!ouvert()) return false;
    finit();
    vole(false);
    vue.classList.remove("is-volet");
    volet.style.transform = "";
    recule(0);
    page.inert = false;
    if (calme) volet.hidden = true;
    livre.couv.focus({preventScroll: true});
    return true;
  }
  volet.addEventListener("transitionend", event => { if (event.target === volet && event.propertyName === "transform" && !ouvert() && !geste) volet.hidden = true; });
  voile.addEventListener("click", ferme);

  /* ---------- Le résumé se déroule ; s'il n'en reste presque rien à voir, il remonte en s'ouvrant ---------- */
  function deplie(oui, tout = calme) {
    const lit = q(".qz-fin-lit"), roule = q(".qz-fin-roule");
    if (!q(".qz-fin-lire")) return;
    if (tout) vue.classList.add("is-fige");
    const repere = q(".qz-fin-accroche") || roule, haut = repere ? repere.offsetTop - lit.offsetTop : 0;
    // Ce qu'il y aura à faire défiler une fois le texte déroulé.
    const plein = roule ? lit.scrollHeight - roule.offsetHeight + roule.scrollHeight : 0;
    if (roule && !oui) roule.style.blockSize = `${roule.offsetHeight}px`;
    void volet.offsetHeight;
    volet.classList.toggle("is-long", oui);
    marque();
    if (roule) {
      roule.style.blockSize = oui ? `${roule.scrollHeight}px` : "";
      clearTimeout(roule.fin);
      if (oui) roule.fin = setTimeout(() => { roule.style.blockSize = "auto"; }, tout ? 0 : 460);
      const libre = parseFloat(volet.style.maxBlockSize) - [...volet.children].filter(node => node.matches(".qz-fin-prise, .qz-fin-pied")).reduce((somme, node) => somme + node.offsetHeight, 0);
      // Un résumé court : la couverture reste entière en haut, au lieu d'être coupée.
      const but = oui && libre - haut - repere.offsetHeight < libre * .55 && plein - libre > haut ? haut + 1 : 0, depart = lit.scrollTop, t0 = performance.now(), duree = tout ? 0 : 440;
      let stop = false;
      if (!duree) lit.scrollTop = but;
      else {
        lit.addEventListener("pointerdown", () => { stop = true; }, {once: true});
        const pas = t => {
          if (stop || !volet.isConnected) return;
          const k = Math.min(1, Math.max(0, t - t0) / duree);
          lit.scrollTop = depart + (but - depart) * (1 - (1 - k) ** 3);
          if (k < 1) requestAnimationFrame(pas);
          else requestAnimationFrame(() => { if (!stop) lit.scrollTop = but; });
        };
        requestAnimationFrame(pas);
      }
    }
    if (tout) requestAnimationFrame(() => vue.classList.remove("is-fige"));
  }

  /* ---------- Au doigt : le volet suit, la page derrière aussi. Un geste rapide suffit, et on peut le rattraper pendant qu'il descend. ---------- */
  function commence(event, zone) {
    const y = descendu();
    finit();
    livre.couv.classList.add("is-partie");
    Object.assign(geste, {parti: true, y0: geste.depart - y, y, H: volet.offsetHeight});
    vue.classList.add("is-tire", "is-volet");
    volet.style.transform = `translateY(${y}px)`;
    recule(Math.max(.001, Math.min(.999, 1 - Math.max(0, y) / geste.H)));
    try { zone.setPointerCapture(event.pointerId); } catch {}
  }
  // Les derniers instants du geste : ce sont eux qui disent s'il est rapide, et dans quel sens.
  function note(event) {
    const {traces} = geste;
    traces.push([event.timeStamp, event.clientY]);
    while (traces.length > 2 && event.timeStamp - traces[0][0] > 90) traces.shift();
  }
  function suit(event) {
    if (event.pointerId !== geste?.id) return;
    if (!geste.parti) {
      if (Math.abs(event.clientY - geste.depart) < 6 || Math.abs(event.clientX - geste.x) > Math.abs(event.clientY - geste.depart)) return;
      commence(event, geste.zone);
    }
    const y = event.clientY - geste.y0;
    note(event);
    geste.y = y > 0 ? y : long() ? y / 6 : y / 2.5;
    volet.style.transform = `translateY(${geste.y}px)`;
    recule(Math.max(.001, Math.min(.999, 1 - Math.max(0, geste.y) / geste.H)));
  }
  function lache(event) {
    if (event.pointerId !== geste?.id) return;
    const bien = event.type === "pointerup";
    if (bien && geste.parti && event.clientY !== geste.traces.at(-1)[1]) suit(event);
    const {parti, y, H, traces} = geste;
    geste = null;
    for (const type of ["pointermove", "pointerup", "pointercancel"]) volet.removeEventListener(type, type === "pointermove" ? suit : lache);
    if (!parti) return;
    const [avant, apres] = [traces[0], traces.at(-1)], vitesse = event.timeStamp - apres[0] > 70 ? 0 : (apres[1] - avant[1]) / Math.max(16, apres[0] - avant[0]);
    vue.classList.remove("is-tire");
    void volet.offsetHeight;
    if (bien && vitesse > -.12 && (y > H * (long() ? .45 : .3) || (!long() && y > 14 && vitesse > .25))) { ferme(); return; }
    volet.style.transform = "";
    recule(1);
    page.inert = true;
    if (bien && !long() && y < -12) deplie(true);
    else if (bien && long() && y > 24) deplie(false);
  }
  volet.addEventListener("pointerdown", event => {
    if (event.button || geste || getComputedStyle(volet).visibility === "hidden") return;
    // Petit volet : on le tire de partout, sauf des boutons. Quand le résumé est ouvert, le doigt sert à lire : on le tire par l'étoile.
    const prise = event.target.closest(".qz-fin-prise"), zone = prise || (!long() && !event.target.closest("button") ? q(".qz-fin-lit") : null);
    if (!zone) return;
    geste = {id: event.pointerId, zone: prise || volet, parti: false, depart: event.clientY, x: event.clientX, traces: [[event.timeStamp, event.clientY]]};
    if (Math.abs(descendu()) > 2) commence(event, geste.zone);
    volet.addEventListener("pointermove", suit);
    volet.addEventListener("pointerup", lache);
    volet.addEventListener("pointercancel", lache);
  });

  return {
    voile, volet, ouvre, ferme,
    // L'écran a changé de taille : la tablette tourne, par exemple. Le volet ouvert se range de la nouvelle façon.
    ajuste(tourne) {
      if (volet.hidden || !livre) return;
      if (!ouvert()) { finit(); livre.couv.classList.remove("is-partie"); volet.hidden = true; return; }
      if (tourne) { finit(); remplit(); volet.focus({preventScroll: true}); }
      range();
    },
  };
}
