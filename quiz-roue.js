// La roue du quiz « Ta prochaine lecture » (choisie le 23 décembre 2026) : les titres de la pile tournent
// pendant la recherche, puis la roue ralentit et s'arrête sur le meilleur livre.
const D = Math.PI / 180;
const pt = (r, a) => `${(200 + Math.sin(a * D) * r).toFixed(2)} ${(200 - Math.cos(a * D) * r).toFixed(2)}`;
const net = text => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;");
export const etoile = (x, y, r) => `M${x} ${y - r}Q${x + r * .13} ${y - r * .13} ${x + r} ${y}Q${x + r * .13} ${y + r * .13} ${x} ${y + r}Q${x - r * .13} ${y + r * .13} ${x - r} ${y}Q${x - r * .13} ${y - r * .13} ${x} ${y - r}z`;
// Le livre ouvert et ses trois étoiles : au centre de la roue, puis au dos des livres. Centré sur (0, 0).
export const LIVRE = `<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M0 19C-7 12.5-17 11-26 13V-10C-17-12-7-10.500 0-4C7-10.500 17-12 26-10V13C17 11 7 12.500 0 19zM0-4V19"/><path d="M-20.500-4C-15-4.800-9.500-3.600-5-.5M-20.500 2C-15 1.200-9.500 2.400-5 5.500M20.500-4C15-4.800 9.500-3.600 5-.5M20.500 2C15 1.200 9.500 2.400 5 5.500" stroke-width="1.1" stroke-opacity=".75"/></g><path d="${etoile(0, -21.5, 6.5)}${etoile(-11, -17, 2.6)}${etoile(11, -17, 2.6)}" fill="currentColor"/>`;

const rond = (r, more) => `<circle cx="200" cy="200" r="${r}" ${more}/>`;
const forme = (a, b) => `M${pt(76, a)}L${pt(188, a)}A188 188 0 ${b - a > 180 ? 1 : 0} 1 ${pt(188, b)}L${pt(76, b)}A76 76 0 ${b - a > 180 ? 1 : 0} 0 ${pt(76, a)}z`;
const petales = Array.from({length: 16}, (_, i) => { const a = i * 22.5 - 11.25; return `<path d="M${pt(46, a)}Q${pt(63.8, a + .7)} ${pt(73, a + 11.25)}Q${pt(63.8, a + 21.8)} ${pt(46, a + 22.5)}"/>`; }).join("");
const OR = '<linearGradient id="qz-or" x1="0" y1="0" x2="400" y2="400" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="var(--r1)"/><stop offset=".3" stop-color="var(--r2)"/><stop offset=".55" stop-color="var(--r1)"/><stop offset="1" stop-color="var(--r2)"/></linearGradient>';

let regle = null;
function largeur(text) { regle ||= document.createElement("canvas").getContext("2d"); regle.font = '100px BalanceBaskervville, "Baskervville Formulaire", Baskervville, Georgia, serif'; return regle.measureText(text).width / 100; }
// Un titre long passe sur deux lignes, coupé au meilleur endroit.
function lignes(text, place, max, max2, seuil) {
  const une = Math.min(max, place / largeur(text));
  if (une >= seuil || !text.includes(" ")) return [[text], une];
  const mots = text.split(" ");
  let best = null;
  for (let i = 1; i < mots.length; i++) {
    const deux = [mots.slice(0, i).join(" "), mots.slice(i).join(" ")], e = Math.max(...deux.map(largeur));
    if (!best || e < best.e) best = {e, deux};
  }
  const size = Math.min(max2, place * .95 / best.e);
  return size > une ? [best.deux, size] : [[text], une];
}
const court = text => { const t = String(text).trim(); return t.length > 34 ? `${t.slice(0, 32).replace(/[\s,:–-]+\S*$/, "")}…` : t; };

function disque(titres) {
  const n = titres.length, p = 360 / n, large = n <= 15;
  let parts = "", textes = "";
  titres.forEach((brut, i) => {
    const m = i * p, gauche = m > 180.01, r = i ? 180 : 163, titre = court(brut);
    const [mots, size] = lignes(titre, r - 84, large ? 17 : 14, large ? 15.7 : 11.4, large ? 14 : 11.9);
    const ton = Math.round((1 - Math.abs(i / n * 2 - 1)) * 100); // du rose, en haut, au violet, en bas
    parts += `<path class="qz-part" data-i="${i}" d="${forme(m - p / 2, m + p / 2)}" fill="color-mix(in oklab, var(--d1), var(--d2) ${ton}%)" stroke="var(--vide)" stroke-width="1.1"/>`;
    textes += `<text class="qz-part" data-i="${i}" transform="rotate(${m.toFixed(3)} 200 200) translate(200 ${200 - r}) rotate(${gauche ? 90 : -90})" text-anchor="${gauche ? "start" : "end"}" font-size="${size.toFixed(2)}">${mots.length === 1 ? `<tspan x="0" dy=".33em">${net(mots[0])}</tspan>` : `<tspan x="0" dy="-.19em">${net(mots[0])}</tspan><tspan x="0" dy="1.04em">${net(mots[1])}</tspan>`}</text>`;
  });
  return `<defs>${OR}</defs>${rond(76, 'fill="var(--coeur)"')}${parts}<g fill="var(--encre)">${textes}</g>${rond(189, 'fill="none" stroke="url(#qz-or)" stroke-width="2.2"')}${rond(76, 'fill="none" stroke="url(#qz-or)" stroke-width="1.2"')}<g fill="none" stroke="var(--petale)" stroke-linejoin="round">${petales}</g><g class="qz-choisies"></g>`;
}
const FIXE = `${rond(45, 'fill="var(--vide)" stroke="url(#qz-or)" stroke-width="1.2"')}${rond(40, 'fill="var(--coeur)"')}<g transform="translate(200 198) scale(.92)" color="var(--livre)">${LIVRE}</g><path class="qz-fleche" d="M200 31L189.500 7L200-9L210.500 7z" fill="var(--pointe)" stroke="var(--vide)" stroke-width="1.2" stroke-linejoin="round"/>`;

const LUNE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.500 2.500A9.700 9.700 0 1 0 15.500 21.500 11.800 11.800 0 0 1 15.500 2.500z"/></svg>';
const ASTRE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${etoile(12, 12, 10.5)}"/></svg>`;

// Les titres autour de la roue : ceux de la pile, et les livres choisis répartis entre eux, le meilleur tout en haut.
export function repartir(pile, choisis) {
  const n = Math.min(24, Math.max(6, pile.length, choisis.length)), places = choisis.map((_, i) => Math.round(i * n / choisis.length));
  const autres = pile.filter(titre => !choisis.includes(titre)), reste = autres.length ? autres : pile;
  let k = 0;
  return {places, titres: Array.from({length: n}, (_, i) => places.includes(i) ? choisis[places.indexOf(i)] : reste[k++ % reste.length])};
}

const ELAN = 360, VITESSE = .86; // degrés par milliseconde, une fois lancée
export function roue(pile, calme) {
  const vue = document.createElement("div");
  vue.className = "qz-cherche";
  vue.innerHTML = `<p class="qz-cherche-titre" role="status">${LUNE}<span>Je fouille ta pile…</span>${ASTRE}</p><div class="qz-roulette" aria-hidden="true"><svg class="qz-disque" viewBox="0 0 400 400"></svg><svg viewBox="0 0 400 400">${FIXE}</svg></div>`;
  const svg = vue.querySelector(".qz-disque"), fleche = vue.querySelector(".qz-fleche");
  let {titres} = repartir(pile, []), but = null, image = 0, t0 = 0, avant = 0, angle = 0, pen = 0;
  svg.innerHTML = disque(titres);
  function pose(a, dt) {
    // La flèche tape sur chaque part, comme sur une vraie roue.
    const v = (a - angle) / dt * 1000, pas = 360 / titres.length, c = (((a - pas / 2) / pas) % 1 + 1) % 1;
    angle = a;
    pen += ((v > 420 ? -13 : v > 4 ? -20 * (c < .55 ? 1 - c / .55 : 0) : 0) - pen) * (1 - Math.exp(-dt / 28));
    svg.style.transform = `rotate(${a.toFixed(3)}deg)`;
    fleche.style.transform = `rotate(${pen.toFixed(2)}deg)`;
  }
  function tourne(t) {
    t0 ||= t;
    const age = t - t0, dt = Math.max(1, t - (avant || t - 16));
    avant = t;
    if (but?.t0) {
      const k = Math.min(1, (t - but.t0) / but.duree);
      pose(but.depart + but.course * (1 - (1 - k) ** 2.9), dt);
      if (k >= 1) { fini(); return; }
    } else {
      pose(age < ELAN ? VITESSE * age * age / (2 * ELAN) : VITESSE * (age - ELAN / 2), dt);
      if (but && age >= ELAN) {
        // Elle ralentit longtemps, et s'arrête pile sur le meilleur livre : entre deux et trois tours.
        const course = 780 + (360 - (angle + 780) % 360) % 360;
        svg.innerHTML = disque(titres);
        Object.assign(but, {t0: t, depart: angle, course, duree: 2.9 * course / VITESSE});
      }
    }
    image = requestAnimationFrame(tourne);
  }
  function fini() {
    svg.style.transform = fleche.style.transform = "none";
    but.resolve(but.places);
  }
  return {
    vue,
    demarre() { if (!calme) image = requestAnimationFrame(tourne); },
    // La recherche est finie : la roue s'arrête sur ces livres. Rend la place de chacun.
    vise(choisis) {
      const sur = repartir(pile, choisis);
      titres = sur.titres.slice(0, titres.length);
      return new Promise(resolve => {
        but = {places: sur.places, resolve};
        if (calme) { svg.innerHTML = disque(titres); fini(); }
      });
    },
    // Les parts choisies s'allument, les autres pâlissent.
    allume(places, anime) {
      for (const part of vue.querySelectorAll(".qz-part")) if (!places.includes(Number(part.dataset.i))) anime(part, [{opacity: 1}, {opacity: .26}], 260, 60, "ease");
      const p = 360 / titres.length, choisies = vue.querySelector(".qz-choisies");
      choisies.innerHTML = places.map(i => `<path d="${forme(i * p - p / 2, i * p + p / 2)}" fill="none" stroke="url(#qz-or)" stroke-width="2.4" stroke-linejoin="round"/>`).join("");
      anime(choisies, [{opacity: 0}, {opacity: 1}], 260, 60, "ease");
      return places.map(i => i * p);
    },
    stop() { cancelAnimationFrame(image); },
  };
}
