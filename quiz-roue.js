// La roue du quiz, choisie zone par zone les 29 et 30 décembre 2026 : « Je fouille ta pile… », les titres tournent pendant la
// recherche, puis la roue s'arrête sur chaque livre trouvé et l'allume, le meilleur en dernier. Ensuite, chaque couverture
// sort de sa part (quiz-livres.js).
import {etoile, forme, make} from "./quiz-volet.js?v=quiz-3";

const D = Math.PI / 180;
const pt = (r, a) => `${(200 + Math.sin(a * D) * r).toFixed(2)} ${(200 - Math.cos(a * D) * r).toFixed(2)}`;
const sur = text => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const rond = (r, more) => `<circle cx="200" cy="200" r="${r}" fill="none" stroke="url(#qz-or)" ${more}/>`;
const part = (a, b) => `M${pt(76, a)}L${pt(188, a)}A188 188 0 0 1 ${pt(188, b)}L${pt(76, b)}A76 76 0 0 0 ${pt(76, a)}z`;
const OR = '<defs><linearGradient id="qz-or" x1="0" y1="0" x2="400" y2="400" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="var(--r1)"/><stop offset=".3" stop-color="var(--r2)"/><stop offset=".55" stop-color="var(--r1)"/><stop offset="1" stop-color="var(--r2)"/></linearGradient></defs>';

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
// Un titre de plus de 34 signes perd son sous-titre, ou à défaut sa fin, sans rester sur un petit mot.
export function court(text) {
  const entier = String(text).trim(), t = entier.length > 34 ? entier.split(/\s*:\s|\s+\(/)[0] : entier;
  return t.length > 34 ? `${t.slice(0, 33).replace(/\s+\S*$/, "").replace(/(?:[\s,:&–-]+|\s(?:et|de|du|des|la|le|les|the|of|and|à|a))+$/i, "")}…` : t;
}

// places : les parts des livres trouvés. Leur titre commence plus bas, pour rester entier sous la flèche.
function disque(titres, places) {
  const n = titres.length, p = 360 / n, large = n <= 15;
  let parts = "", textes = "";
  titres.forEach((brut, i) => {
    const m = i * p, gauche = m > 180.01, r = places.includes(i) ? 163 : 180;
    const [mots, size] = lignes(court(brut), r - 84, large ? 17 : 14, large ? 15.7 : 11.4, large ? 14 : 11.9);
    const ton = Math.round((1 - Math.abs(i / n * 2 - 1)) * 100); // du rose, en haut, au violet, en bas
    parts += `<path class="qz-part" data-i="${i}" d="${part(m - p / 2, m + p / 2)}" fill="color-mix(in oklab, var(--d1), var(--d2) ${ton}%)" stroke="var(--q-fond)" stroke-width="1.1"/>`;
    textes += `<text class="qz-part" data-i="${i}" transform="rotate(${m.toFixed(3)} 200 200) translate(200 ${200 - r}) rotate(${gauche ? 90 : -90})" text-anchor="${gauche ? "start" : "end"}" font-size="${size.toFixed(2)}">${mots.length === 1 ? `<tspan x="0" dy=".33em">${sur(mots[0])}</tspan>` : `<tspan x="0" dy="-.19em">${sur(mots[0])}</tspan><tspan x="0" dy="1.04em">${sur(mots[1])}</tspan>`}</text>`;
  });
  const bords = places.map(i => `<path class="qz-bord" data-i="${i}" d="${part(i * p - p / 2, i * p + p / 2)}"/>`).join("");
  return `${OR}${parts}${textes}${rond(189, 'stroke-width="2.2"')}${rond(76, 'stroke-width="1.2"')}${bords}`;
}
// Ce qui ne tourne pas : le deuxième filet du centre et le losange, creux, dans deux filets.
const FIXE = `${rond(71.5, 'stroke-width=".9" stroke-opacity=".6"')}<g class="qz-fleche"><path d="M200 33L187.500 7L200-13L212.500 7z" fill="var(--q-fond)"/><g fill="none" stroke="var(--q-mot)" stroke-linejoin="round"><path d="M200 30L189.500 7L200-10L210.500 7z" stroke-width="1.6"/><path d="M200 22.500L193.200 7L200-4L206.800 7z" stroke-width=".9" stroke-opacity=".65"/></g></g>`;

// Les titres autour de la roue : ceux de la pile, et les livres choisis répartis entre eux, le meilleur tout en haut.
export function repartir(pile, choisis) {
  const n = Math.min(24, Math.max(6, pile.length, choisis.length)), places = choisis.map((_, i) => Math.round(i * n / choisis.length));
  const autres = pile.filter(titre => !choisis.includes(titre)), reste = autres.length ? autres : pile;
  let k = 0;
  return {places, titres: Array.from({length: n}, (_, i) => places.includes(i) ? choisis[places.indexOf(i)] : reste[k++ % reste.length])};
}

const ELAN = 360, LANCEE = 420, VITESSE = .86; // la roue prend sa vitesse, puis la garde (en degrés par milliseconde)
const doux = x => x < .5 ? 4 * x * x * x : 1 - (2 - 2 * x) ** 3 / 2;
// Les arrêts, une fois la recherche finie : du dernier livre au meilleur. n : le nombre de parts, depart : l'angle de la roue
// lancée. angle(t) finit à un nombre entier de tours, le meilleur livre en haut ; allumes(t) : les parts déjà trouvées.
export function arrets(places, n, depart) {
  const pas = 360 / n, rangs = [...places].reverse(), vise = i => (360 - i * pas) % 360;
  const course = 420 + (((vise(rangs[0]) - depart - 420) % 360) + 360) % 360, frein = 2.6 * course / VITESSE;
  const suite = [];
  let fin = frein, ici = depart + course;
  rangs.slice(1).forEach((i, k) => {
    const saut = (rangs[k] - i) * pas, t = fin + 300, duree = i ? 430 + Math.max(0, saut - 75) * 2 : 720;
    suite.push({i, t, duree, de: ici, saut});
    fin = t + duree;
    ici += saut;
  });
  return {
    duree: fin,
    angle(t) {
      let a = depart + course * (1 - (1 - Math.min(1, t / frein)) ** 2.6);
      for (const s of suite) if (t >= s.t) a = s.de + s.saut * doux(Math.min(1, (t - s.t) / s.duree));
      return a;
    },
    allumes: t => [[rangs[0], frein - 60], ...suite.map(s => [s.i, s.t + s.duree - (s.i ? 90 : 140)])].filter(([, quand]) => t >= quand).map(([i]) => i),
  };
}

export function roue(pile, calme) {
  const vue = make("div", "qz-cherche"), titre = make("header", "qz-fin-titre"), trait = make("i", "qz-fin-trait"), nom = make("h2", "", "Je fouille ta pile…");
  trait.append(etoile(""));
  titre.append(make("p", "qz-fin-cap", "Ta prochaine lecture"), nom, trait);
  titre.setAttribute("role", "status");
  const zone = make("div", "qz-cherche-zone"), roulette = make("div", "qz-roulette");
  roulette.setAttribute("aria-hidden", "true");
  roulette.innerHTML = `<svg class="qz-disque" viewBox="0 0 400 400"></svg><svg viewBox="0 0 400 400">${FIXE}</svg><i class="qz-roue-tasse"></i>`;
  zone.append(roulette);
  vue.append(titre, zone);
  const range = () => { if (vue.isConnected || !vue.dataset.forme) vue.dataset.forme = forme(); else removeEventListener("resize", range); };
  range();
  addEventListener("resize", range);

  const disc = roulette.querySelector(".qz-disque"), fleche = roulette.querySelector(".qz-fleche");
  let {titres} = repartir(pile, []), but = null, image = 0, t0 = 0, avant = 0, angle = 0, pen = 0, vus = -1;
  disc.innerHTML = disque(titres, []);
  function pose(a, dt) {
    // Le losange tape sur chaque part, comme sur une vraie roue.
    const v = (a - angle) / dt * 1000, pas = 360 / titres.length, c = (((a - pas / 2) / pas) % 1 + 1) % 1;
    angle = a;
    pen += ((v > 420 ? -13 : v > 4 ? -20 * (c < .55 ? 1 - c / .55 : 0) : 0) - pen) * (1 - Math.exp(-dt / 28));
    disc.style.transform = `rotate(${a.toFixed(3)}deg)`;
    fleche.style.transform = `rotate(${pen.toFixed(2)}deg)`;
  }
  // Les livres trouvés s'allument l'un après l'autre ; dès le premier, les autres titres pâlissent.
  function allume(parts) {
    if (parts.length === vus) return;
    vus = parts.length;
    for (const node of disc.querySelectorAll("[data-i]")) {
      const oui = parts.includes(Number(node.dataset.i));
      node.classList.toggle("is-trouve", oui);
      node.classList.toggle("is-pale", vus > 0 && !oui);
    }
  }
  function tourne(t) {
    t0 ||= t;
    const age = t - t0, dt = Math.max(1, t - (avant || t - 16));
    avant = t;
    if (but?.t0) {
      const passe = t - but.t0;
      if (passe >= but.duree) { fini(); return; }
      pose(but.angle(passe), dt);
      allume(but.allumes(passe));
    } else {
      pose(age < ELAN ? VITESSE * age * age / (2 * ELAN) : VITESSE * (age - ELAN / 2), dt);
      if (but && age >= ELAN + LANCEE) {
        disc.innerHTML = disque(titres, but.places);
        Object.assign(but, arrets(but.places, titres.length, angle), {t0: t});
      }
    }
    image = requestAnimationFrame(tourne);
  }
  function fini() {
    cancelAnimationFrame(image);
    disc.style.transform = fleche.style.transform = "none";
    allume(but.places);
    but.resolve(true);
  }
  return {
    vue, titre, nom, roulette,
    demarre() { if (!calme) image = requestAnimationFrame(tourne); },
    // La recherche est finie : la roue s'arrête sur ces livres. Rend vrai quand elle a fini, faux si on a touché l'écran avant.
    vise(choisis) {
      const pose = repartir(pile, choisis);
      titres = pose.titres.slice(0, titres.length);
      return new Promise(resolve => {
        but = {places: pose.places, resolve};
        if (this.presse) { resolve(false); return; }
        if (calme) { disc.innerHTML = disque(titres, but.places); allume(but.places); setTimeout(resolve, 900, true); }
      });
    },
    // Toucher l'écran : les livres se rangent tout de suite, ou dès que la recherche est finie.
    presse: false,
    passe() { this.presse = true; if (but) { cancelAnimationFrame(image); but.resolve(false); } },
    // L'angle de chaque livre trouvé, le meilleur d'abord.
    angles: () => but.places.map(i => i * 360 / titres.length),
    stop() { cancelAnimationFrame(image); removeEventListener("resize", range); },
  };
}
