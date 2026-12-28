// La page du spice, choisie zone par zone le 28 décembre 2026 : une étoile à faire glisser sur un fil, et une bougie dont la flamme
// grandit avec elle. Une seule réponse à la fois. Même usage que pageCartes (quiz-cartes.js) : {vue, demarre, arrete}.
import {LIBRE, cache, etoile, format, make} from "./quiz-cartes.js?v=quiz-5";

/* ---------- Le dessin, dans un carré de 1000 ---------- */
const BOUGIE = "M4797 5702 c-4 -53 -7 -118 -7 -144 0 -27 -1 -48 -3 -48 -2 0 -39 20 -83 45 -123 71 -177 84 -342 83 -120 0 -145 -3 -172 -19 -61 -37 -75 -117 -39 -222 40 -119 60 -253 66 -459 6 -221 2 -253 -55 -448 -58 -196 -54 -261 20 -411 91 -182 113 -315 112 -684 0 -255 -13 -396 -60 -635 -10 -52 -17 -137 -18 -220 0 -166 18 -226 90 -288 l44 -40 0 -428 c0 -543 -21 -884 -74 -1249 -39 -265 -24 -292 19 -35 75 445 109 905 104 1388 -4 313 -3 322 15 322 35 0 104 40 132 77 41 54 64 141 64 241 0 86 -5 112 -80 396 -11 44 -26 123 -32 175 -13 110 -16 658 -6 1081 9 356 -5 296 -27 -123 -33 -615 -23 -955 37 -1186 16 -64 36 -143 44 -176 20 -77 22 -225 5 -292 -44 -175 -218 -199 -287 -38 -25 58 -30 245 -10 360 63 363 69 421 70 695 1 360 -24 514 -115 691 -64 125 -63 179 10 428 67 229 63 574 -10 829 -38 132 -38 165 0 203 41 41 87 42 162 3 56 -28 100 -77 169 -191 130 -211 256 -293 475 -308 117 -8 193 8 90 19 -283 30 -399 99 -556 332 -29 44 -75 100 -103 126 -28 26 -47 50 -43 54 15 16 150 -19 239 -62 146 -72 145 -71 154 -164 8 -99 24 -105 24 -10 0 39 2 70 4 70 2 0 20 -7 40 -15 85 -36 183 -48 282 -35 149 20 210 -5 233 -95 8 -34 26 -60 66 -100 71 -70 75 -108 16 -181 -88 -111 -127 -291 -117 -534 5 -138 13 -188 71 -450 47 -212 -22 -352 -161 -326 -106 20 -145 182 -85 348 61 167 66 198 65 443 0 291 -37 505 -94 540 -14 9 -13 1 9 -42 36 -70 55 -238 55 -473 0 -238 -6 -277 -71 -455 -82 -228 -19 -405 144 -405 36 0 36 0 29 -92 -60 -840 -62 -1845 -5 -2493 21 -239 86 -695 108 -760 12 -36 8 24 -15 200 -65 494 -88 922 -88 1610 0 541 12 911 40 1320 17 230 17 230 47 264 16 19 36 49 43 67 18 44 17 191 -1 274 -37 159 -38 178 -26 344 22 296 66 538 116 632 42 78 34 116 -40 194 -23 25 -51 67 -61 94 -39 107 -115 144 -254 124 -107 -14 -224 -6 -286 21 -51 22 -51 22 -57 119 -4 53 -7 123 -7 154 0 95 -17 74 -23 -30z";
const FLAMME = "M6328 8783 c-141 -147 -503 -645 -675 -928 -507 -837 -829 -1583 -923 -2139 -30 -175 -25 -442 10 -581 13 -49 27 -94 31 -100 13 -13 11 4 -11 140 -20 118 -25 288 -11 350 7 29 7 29 19 -17 42 -163 39 -508 -7 -685 -83 -322 -260 -559 -603 -808 -65 -47 -118 -84 -118 -82 0 2 11 30 24 63 187 459 25 1036 -342 1223 -61 31 -61 21 0 -25 177 -134 190 -425 33 -751 -93 -195 -175 -315 -447 -659 -162 -205 -226 -301 -307 -454 -210 -401 -262 -817 -160 -1280 166 -747 785 -1421 1536 -1669 241 -80 339 -96 593 -96 251 0 351 16 570 90 687 231 1238 800 1512 1560 73 202 107 344 150 610 31 203 32 616 0 820 -70 447 -186 797 -401 1210 -123 236 -218 390 -617 995 -146 223 -334 536 -372 621 -339 756 -166 1666 477 2513 110 144 117 159 39 79z m-538 -843 c-148 -290 -231 -819 -185 -1177 54 -413 194 -740 495 -1153 292 -400 595 -926 760 -1320 283 -673 365 -1347 239 -1955 -201 -964 -854 -1713 -1705 -1954 -223 -63 -495 -83 -661 -47 -250 52 -500 261 -603 505 -154 360 -69 770 238 1156 149 187 327 347 747 670 444 342 613 527 754 827 81 171 132 389 130 553 -2 125 -15 128 -22 5 -21 -372 -148 -657 -422 -947 -126 -134 -234 -221 -676 -543 -517 -376 -757 -675 -861 -1070 -34 -131 -32 -349 4 -482 79 -285 249 -495 505 -623 84 -42 78 -43 -56 -4 -1038 299 -1754 1352 -1600 2355 55 364 213 684 540 1091 282 351 397 541 465 773 35 118 41 325 11 394 -49 111 36 -5 95 -130 68 -147 91 -254 92 -434 0 -181 -15 -270 -75 -429 -41 -109 -84 -192 -126 -242 -28 -33 -25 -50 5 -28 11 8 62 46 113 85 52 38 148 110 214 159 405 299 596 636 619 1095 8 139 -8 332 -36 449 -30 127 -12 293 57 511 82 258 103 315 218 580 149 346 373 777 581 1120 49 80 103 169 120 197 36 62 56 71 26 13z";
const PETITE = "M6530 9648 c0 -95 -19 -219 -38 -251 -24 -42 -87 -66 -177 -67 -175 -3 -176 -25 -2 -34 111 -6 160 -24 182 -67 19 -36 35 -144 35 -241 0 -122 16 -91 24 46 12 229 47 266 254 266 92 0 125 14 56 24 -26 3 -74 6 -108 7 -151 1 -184 40 -199 235 -10 132 -27 183 -27 82z M7062 9458 c-30 -30 9 -89 46 -69 29 15 35 41 16 62 -20 22 -45 24 -62 7z"; // la petite étoile au bout de la flamme
const BOUGEOIR = "M404 857C336 861 290 872 290 886C290 905 378 919 488 919S686 905 686 886C686 872 640 861 574 857M290 886C296 932 384 964 488 964S680 932 686 886M680 914C726 930 784 918 784 882C784 850 738 844 694 864";
const ETOILE = "M50 2Q53 45 98 50 53 55 50 98 47 55 2 50 47 45 50 2z";
// Les étincelles : la place autour de la flamme, la taille, et à quelle chaleur chacune apparaît.
const ETINCELLES = [[-150, -40, .44, .1], [168, -70, .36, .22], [-108, -215, .3, .36], [214, 60, .28, .48], [186, -262, .4, .58], [-222, 70, .34, .68], [-196, -150, .24, .78], [252, -140, .3, .88], [20, -330, .26, .96]];
const DESSIN = `<svg viewBox="0 0 1000 1000" aria-hidden="true"><defs><linearGradient id="qz-c-feu" x1="0" y1="1" x2="0" y2="0"><stop class="qz-c-f1" offset=".2"/><stop class="qz-c-f2" offset=".95"/></linearGradient><clipPath id="qz-c-coupe"><path d="M100 0H900V886H100z"/></clipPath></defs>${ETINCELLES.map((_, n) => `<g class="qz-c-etincelle"><path${n % 3 === 1 ? ' class="is-violette"' : ""} transform="translate(-50 -50)" d="${ETOILE}"/></g>`).join("")}<g><g class="qz-c-flamme"><g transform="translate(-512 -978) translate(0 1000) scale(.1 -.1)" fill="url(#qz-c-feu)" stroke="url(#qz-c-feu)"><path d="${PETITE}"/><path d="${FLAMME}"/></g></g></g><g clip-path="url(#qz-c-coupe)"><g class="qz-c-cire"><path transform="translate(-162 -30) scale(1.33) translate(0 1000) scale(.1 -.1)" d="${BOUGIE}"/></g></g><path class="qz-c-bougeoir" d="${BOUGEOIR}"/></svg>`;

/* ---------- Les mesures validées ---------- */
// lettres : la taille des réponses ; dessin : la bougie ; petit : la plus petite bougie avant que la page défile.
const MESURES = {tel: {lettres: 34, dessin: 450, petit: 230}, debout: {lettres: 38, dessin: 480, petit: 260}, couche: {lettres: 33, dessin: 400, petit: 230}};
// La chaleur de chaque réponse, de 0 à 1 : la même flamme, qu'il y ait trois réponses ou une seule.
const CHALEUR = {sage: .18, scenes: .59, brulant: 1};
const borne = (x, a, z) => Math.max(a, Math.min(z, x));
// Un peu de résistance au bout du fil
const doux = (x, z) => x < 0 ? x * .18 : x > z ? z + (x - z) * .18 : x;

function reponse([id, texte, , , , phrase], seule) {
  const vue = make("button", `${seule ? "qz-c-sais" : "qz-c-rep"} cursor-interaction`), mots = cache(make("span", "qz-c-mots")), dite = make("span", "qz-c-dite");
  vue.type = "button";
  vue.dataset.id = id;
  // L'essentiel en grand, la suite en petit : « Brûlant, » puis « et tu ne me juges pas ».
  const coupe = seule ? -1 : texte.indexOf(", ");
  mots.append(make("b", "", coupe < 0 ? texte : texte.slice(0, coupe + 1)));
  if (coupe > 0) mots.append(make("b", "qz-c-suite", texte.slice(coupe + 2)));
  dite.append(make("b", "", phrase));
  mots.append(dite);
  if (seule) vue.append(etoile("qz-case"));
  vue.append(mots);
  return vue;
}

/* ---------- La page ---------- */
// slide : la question ; choix : les réponses qui mènent à un livre ; cochees : celle déjà choisie ; change(ids) : quand la réponse change.
export function pageCurseur({choix, cochees, change}) {
  const fixes = choix.filter(([id]) => id !== LIBRE), n = fixes.length;
  // Chaque réponse est au milieu de sa colonne ; le fil va de 2 à 98 % de la largeur.
  const places = fixes.map((_, i) => ((i + .5) / n - .02) / .96), bout = places[n - 1];
  const chaleurs = fixes.map(([id]) => CHALEUR[id] ?? 1);
  const niveau = v => v < places[0] / 2 ? -1 : places.filter((p, i) => i && v >= (p + places[i - 1]) / 2).length;
  // La chaleur du fil, d'une réponse à l'autre
  const chaleur = v => {
    const i = places.findIndex(p => v <= p);
    if (i < 0) return chaleurs[n - 1];
    const p0 = i ? places[i - 1] : 0, c0 = i ? chaleurs[i - 1] : 0;
    return c0 + (chaleurs[i] - c0) * borne((v - p0) / (places[i] - p0), 0, 1);
  };

  const zone = make("div", "qz-curseur");
  zone.setAttribute("role", "group");
  zone.dataset.n = n;
  const bougie = cache(make("div", "qz-c-bougie")), rail = cache(make("div", "qz-c-rail")), liste = make("div", "qz-c-liste");
  bougie.innerHTML = DESSIN;
  const file = make("i", "qz-c-file"), main = etoile("qz-c-main"), crans = places.map(p => { const cran = etoile("qz-c-cran"); cran.style.insetInlineStart = `${2 + 96 * p}%`; return cran; });
  rail.append(make("i", "qz-c-fil"), file, ...crans, main);
  const vues = fixes.map(c => { const vue = reponse(c); vue.lu = c; return vue; });
  liste.append(...vues);
  liste.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`;
  zone.append(bougie, rail, liste);
  const seule = choix.find(([id]) => id === LIBRE);
  if (seule) { const vue = reponse(seule, true); vue.lu = seule; vues.push(vue); zone.append(vue); }
  const svg = bougie.firstChild, flamme = svg.querySelector(".qz-c-flamme"), cire = svg.querySelector(".qz-c-cire"), etincelles = [...svg.querySelectorAll(".qz-c-etincelle")];

  /* v : la place de l'étoile sur le fil, de 0 (rien de choisi) à 1. */
  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  let choisie = choix.some(([id]) => id === cochees[0]) ? cochees[0] : "";
  const rang = () => fixes.findIndex(([id]) => id === choisie);
  let v = rang() < 0 ? 0 : places[rang()], temps = 0, anim = 0, vie = 0, large = 0, haut = 0, prise = null, teinte = "";

  // La flamme suit le doigt, la bougie fond, et les étincelles s'envolent.
  function dessine() {
    const f = chaleur(v), depart = borne(v / places[0], 0, 1), taille = .1 + .42 * f ** .8, fond = f * 104, cy = 540 + fond - taille * 430, ecart = .55 + .45 * f;
    cire.setAttribute("transform", `translate(0 ${fond.toFixed(1)})`);
    if (teinte !== depart.toFixed(3)) svg.style.setProperty("--c", teinte = depart.toFixed(3));
    flamme.parentNode.setAttribute("transform", `translate(477 ${(540 + fond).toFixed(1)})`);
    // Le trait garde la même épaisseur quand la flamme grandit.
    flamme.setAttribute("transform", `scale(${taille.toFixed(4)})`);
    flamme.setAttribute("stroke-width", Math.max(0, (10 - 9 * taille) / taille * 5).toFixed(1));
    flamme.style.opacity = borne(v / places[0] * 1.6, 0, 1);
    etincelles.forEach((node, i) => {
      const [x, y, grande, seuil] = ETINCELLES[i];
      let p = borne((f - seuil * .86) / .14, 0, 1), X = 488 + x * ecart, Y = cy + y * ecart, k = .5 + .5 * p;
      if (!calme.matches) {
        const u = (temps / (2.6 + i % 4 * .45) + i * .37) % 1;
        p = borne((f - seuil * .86 + .1) / .14, 0, 1) * depart * Math.sin(Math.PI * u) ** .8;
        X = 488 + (x < 0 ? -1 : 1) * (78 + i * 37 % 80) * ecart * (1 + u * .85) + Math.sin(u * 6 + i) * 9;
        Y = cy + (90 - u * (330 + i * 53 % 120)) * ecart;
        k = 1 - .45 * u;
      }
      node.setAttribute("transform", `translate(${X.toFixed(1)} ${Y.toFixed(1)}) scale(${(grande * k).toFixed(3)})`);
      node.style.opacity = p.toFixed(3);
    });
  }
  function rend() {
    main.style.transform = `translate(${(large * (.02 + .96 * v)).toFixed(2)}px, ${haut / 2}px)`;
    file.style.transform = `scaleX(${Math.max(.0001, v).toFixed(4)})`;
    crans.forEach((cran, i) => cran.classList.toggle("is-passe", v >= places[i] - .01));
    dessine();
  }
  function montre() {
    zone.classList.toggle("is-choisi", Boolean(choisie));
    main.classList.toggle("is-prise", rang() >= 0);
    for (const vue of vues) {
      const oui = vue.dataset.id === choisie;
      vue.setAttribute("aria-pressed", String(oui));
      vue.setAttribute("aria-label", oui ? `${vue.lu[1]}. ${vue.lu[5]}` : vue.lu[1]);
    }
  }
  function choisit(id) {
    if (id === choisie) return;
    choisie = id;
    montre();
    change(id ? [id] : []);
  }
  // Relâchée, l'étoile rejoint la réponse la plus proche, avec l'élan du doigt.
  function rejoint(but, elan = 0, amorti = 31) {
    cancelAnimationFrame(anim);
    if (calme.matches) { v = but; rend(); return; }
    let x = v, w = elan, avant = 0;
    const pas = t => {
      let dt = Math.min(.05, avant ? (t - avant) / 1000 : .016);
      avant = t;
      for (; dt > 0; dt -= .004) { const h = Math.min(.004, dt); w += (240 * (but - x) - amorti * w) * h; x += w * h; }
      const fini = Math.abs(but - x) < .0006 && Math.abs(w) < .004;
      v = fini ? but : Math.max(0, x);
      rend();
      if (!fini) anim = requestAnimationFrame(pas);
    };
    anim = requestAnimationFrame(pas);
  }
  function va(i, elan, amorti) {
    choisit(i < 0 ? "" : fixes[i][0]);
    rejoint(i < 0 ? 0 : places[i], elan, amorti);
  }
  // Toucher une réponse la choisit ; la toucher encore l'enlève.
  for (const vue of vues) vue.addEventListener("click", () => {
    const id = vue.dataset.id, i = fixes.findIndex(c => c[0] === id);
    if (id === choisie) va(-1);
    else if (i < 0) { choisit(id); rejoint(0); }
    else va(i);
  });

  /* Le doigt : l'étoile le suit exactement, puis part avec son élan. */
  const ou = event => ((event.clientX - rail.getBoundingClientRect().left) / large - .02) / .96;
  rail.addEventListener("pointerdown", event => {
    if (prise || event.button > 0) return;
    try { rail.setPointerCapture(event.pointerId); } catch {}
    cancelAnimationFrame(anim);
    const p = ou(event), loin = v - p;
    prise = {id: event.pointerId, x: event.clientX, y: event.clientY, loin: Math.abs(loin) > .12 ? 0 : loin, bouge: false, traces: [[event.timeStamp, p]]};
    zone.classList.add("is-tenu");
  });
  rail.addEventListener("pointermove", event => {
    if (event.pointerId !== prise?.id) return;
    if (!prise.bouge && Math.hypot(event.clientX - prise.x, event.clientY - prise.y) < 5) return;
    const p = ou(event);
    prise.bouge = true;
    prise.traces.push([event.timeStamp, p]);
    if (prise.traces.length > 6) prise.traces.shift();
    v = Math.max(0, doux(p + prise.loin, bout));
    const i = niveau(v);
    choisit(i < 0 ? "" : fixes[i][0]);
    rend();
  });
  const lache = event => {
    if (event.pointerId !== prise?.id) return;
    const {bouge, traces} = prise, [t0, p0] = traces[0], [t1, p1] = traces.at(-1), annule = event.type === "pointercancel";
    prise = null;
    zone.classList.remove("is-tenu");
    if (!bouge) { if (annule) rejoint(rang() < 0 ? 0 : places[rang()]); else va(niveau(ou(event))); return; }
    const elan = annule || t1 - t0 < 8 || event.timeStamp - t1 > 90 ? 0 : borne((p1 - p0) / (t1 - t0) * 1000, -4, 4);
    // L'élan peut mener à la réponse d'à côté, jamais à « aucune réponse » : pour l'enlever, il faut ramener l'étoile au début.
    const ici = niveau(v), visee = niveau(borne(v + elan * .1, 0, 1));
    va(ici < 0 ? visee : Math.max(0, visee), elan, 24);
  };
  rail.addEventListener("pointerup", lache);
  rail.addEventListener("pointercancel", lache);

  // Les étincelles montent toutes seules, seulement quand la flamme est allumée.
  let avant = 0;
  const bat = t => {
    vie = requestAnimationFrame(bat);
    const dt = Math.min(.04, (t - avant) / 1000);
    avant = t;
    if (calme.matches || dt <= 0) return;
    temps += dt;
    if (v > .01) dessine();
  };

  /* La plus grande taille où tout tient : d'abord les lettres, puis la bougie prend la place qui reste. */
  let taille = "";
  function ajuste(force) {
    if (!zone.isConnected) return;
    const place = `${zone.parentElement.clientWidth} ${zone.parentElement.clientHeight}`;
    if (!force && place === taille) return;
    taille = place;
    const f = format(), {lettres, dessin, petit} = MESURES[f], style = getComputedStyle(zone), pose = (nom, valeur) => zone.style.setProperty(nom, valeur);
    zone.classList.remove("is-longue");
    pose("--d", 100);
    const u = bougie.firstChild.getBoundingClientRect().width / 100;
    if (!u) return;
    const mots = [...zone.querySelectorAll(".qz-c-rep .qz-c-mots > b:first-child")], bas = [...zone.children].slice(1);
    const hauteur = () => bas.reduce((somme, node) => { const {marginTop, marginBottom} = getComputedStyle(node); return somme + node.offsetHeight + parseFloat(marginTop) + parseFloat(marginBottom); }, 0);
    const libre = zone.parentElement.getBoundingClientRect().top + zone.parentElement.clientHeight - zone.getBoundingClientRect().top - parseFloat(style.marginBottom), voulue = f === "couche" ? 0 : petit * u;
    const tient = () => mots.every(b => b.scrollWidth <= b.clientWidth + 1) && hauteur() + voulue <= libre + 1;
    let ok = false;
    for (let t = lettres; t >= Math.max(20, 15 / u) && !ok; t -= .5) { pose("--t", t); ok = tient(); }
    const reste = (f === "couche" ? libre : libre - hauteur()) / u;
    pose("--d", borne(Math.floor(reste), petit, dessin));
    // Écran vraiment trop petit : la page défile plutôt que d'écrire trop petit.
    zone.classList.toggle("is-longue", !ok || reste < petit);
    large = rail.clientWidth;
    haut = rail.clientHeight;
    rend();
  }
  const veille = new ResizeObserver(() => ajuste(false));
  montre();
  return {
    vue: zone,
    demarre() {
      ajuste(true);
      veille.observe(zone.parentElement);
      document.fonts?.ready.then(() => ajuste(true));
      vie = requestAnimationFrame(bat);
    },
    arrete() { veille.disconnect(); cancelAnimationFrame(anim); cancelAnimationFrame(vie); },
  };
}
