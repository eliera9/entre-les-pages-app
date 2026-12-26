// La fenêtre du quiz « Ta prochaine lecture » (23 décembre 2026) : un paysage peint par saison, vu derrière une vitre.
// Le dessin est une image (art/fenetre) ; la neige, les pétales, les feuilles et le reste passent devant, sur un canvas.

// La petite phrase, choisie pour chaque saison (23 décembre 2026).
const PHRASES = {
  noel: "Laisse les cadeaux deux minutes, j'ai peut-être un livre pour toi.",
  hiver: "Reste sous ton plaid, j'ai peut-être un livre pour toi.",
  "saint-valentin": "Mieux qu'un bouquet, j'ai peut-être un livre pour toi.",
  printemps: "Il fait enfin doux. Viens t'asseoir, j'ai peut-être un livre pour toi.",
  ete: "Garde une place dans ton sac de plage, j'ai peut-être un livre pour toi.",
  rentree: "Les vacances sont finies. Assieds-toi, j'ai peut-être un livre pour toi.",
  automne: "Fais chauffer le thé, j'ai peut-être un livre pour toi.",
  halloween: "Garde-moi des bonbons, j'ai peut-être un livre pour toi.",
};
// Une ligne par phrase ; sur un petit écran, elle ne se coupe qu'après une virgule.
export function phraseFenetre(saison) {
  return (PHRASES[saison] || PHRASES.noel).match(/[^.?]+[.?]/g).flatMap(texte => {
    const ligne = document.createElement("span");
    texte.trim().split(", ").forEach((bout, i, bouts) => {
      const morceau = document.createElement("span");
      morceau.textContent = bout + (i < bouts.length - 1 ? "," : "");
      ligne.append(i ? " " : "", morceau);
    });
    return [ligne, " "];
  });
}

const entre = (a, b) => a + Math.random() * (b - a);
const toile = (largeur, hauteur = largeur) => Object.assign(document.createElement("canvas"), {width: largeur, height: hauteur});

/* ---------- Les formes, peintes une fois en trois nettetés : au loin, au milieu, tout près et flou ---------- */
function rond(flou) {
  const c = toile(48);
  const x = c.getContext("2d");
  const g = x.createRadialGradient(24, 24, 0, 24, 24, 24);
  g.addColorStop(0, "#fff");
  g.addColorStop(1 - flou, "#ffffffd9");
  g.addColorStop(1, "#fff0");
  x.fillStyle = g;
  x.fillRect(0, 0, 48, 48);
  return c;
}
// Flouter sans filtre (Safari n'en a pas sur canvas) : on réduit, puis on agrandit.
function flouter(source, force) {
  if (force === 1) return source;
  const petit = toile(Math.ceil(96 / force));
  petit.getContext("2d").drawImage(source, 0, 0, petit.width, petit.width);
  const c = toile(96);
  const x = c.getContext("2d");
  x.imageSmoothingQuality = "high";
  x.drawImage(petit, 0, 0, 96, 96);
  return c;
}
function peindre(dessin) {
  const c = toile(96);
  const x = c.getContext("2d");
  x.translate(48, 48);
  dessin(x);
  return [1, 4, 11].map(force => flouter(c, force));
}
function teinte(x, couleurs) {
  const g = x.createLinearGradient(-24, -30, 22, 32);
  couleurs.forEach((couleur, i) => g.addColorStop(i / 2, couleur));
  return g;
}
const trace = d => (x, couleurs) => { x.fillStyle = teinte(x, couleurs); x.fill(new Path2D(d)); };
const PETALE = trace("M0 34C-30 18-31-20-9-33L0-24 9-33C31-20 30 18 0 34z");
const PETALE_ROSE = trace("M0 32C-34 24-40-16-16-28-6-33 8-33 18-27 40-14 33 24 0 32z");
const COEUR = trace("M0 32C-44 2-34-32-14-30-5-29 0-20 0-16 0-20 5-29 14-30 34-32 44 2 0 32z");
function nervures(x, d) {
  x.strokeStyle = "#5a1f1499";
  x.lineWidth = 1.5;
  x.stroke(new Path2D(d));
}
const ERABLE = (x, couleurs) => {
  trace("M0 22-5 20-22 24-19 14-36 2-28-2-31-15-17-10-15-15-8-12-10-30-4-26 0-38 4-26 10-30 8-12 15-15 17-10 31-15 28-2 36 2 19 14 22 24 5 20z")(x, couleurs);
  nervures(x, "M0 18V-28M0 18-25-9M0 18 25-9M0 18-22 6M0 18 22 6M0 18 3 40");
};
const FEUILLE = (x, couleurs) => {
  trace("M0-36C24-18 20 16 0 30-20 16-24-18 0-36z")(x, couleurs);
  nervures(x, "M0-30 1 42M0-14-12-22M0-14 12-22M0-4-12-12M0-4 12-12M0 6-12-2M0 6 12-2M0 16-12 8M0 16 12 8");
};
const PAGE = x => {
  const g = x.createLinearGradient(-26, 0, 26, 0);
  [[0, "#d9c6b2"], [.3, "#fbf3e6"], [.75, "#f3e6d4"], [1, "#c9b39e"]].forEach(([ou, couleur]) => g.addColorStop(ou, couleur));
  x.fillStyle = g;
  x.fill(new Path2D("M-25-33Q0-40 25-33V33Q0 27-25 33z"));
  x.strokeStyle = "#6d5548a8";
  x.lineWidth = 2;
  x.stroke(new Path2D("M-18-24Q0-29 18-24M-18-17Q0-22 18-17M-18-10Q0-15 18-10M-18-3Q0-8 18-3M-18 4Q0-1 18 4M-18 11Q0 6 18 11M-18 18Q0 13 8 18"));
};
const feuilles = () => [[ERABLE, "#f3a03c", "#d2541f", "#8e2718"], [ERABLE, "#fbd25e", "#eb9a2b", "#b55a19"], [FEUILLE, "#f6b24a", "#cf5f22", "#8c2e16"], [FEUILLE, "#ffe08a", "#e8ab38", "#a9661f"]]
  .map(([forme, ...couleurs]) => peindre(x => forme(x, couleurs)));
const flocons = () => [[rond(.5), rond(.72), rond(.95)]];

// formes · nombre, taille et vitesse pour chaque distance [combien, taille mini, maxi, vitesse mini, maxi, opacité, netteté]
// etoiles : jusqu'où, de gauche à droite, le ciel du dessin peut scintiller (0 = pas d'étoiles, c'est le jour)
const DEHORS = {
  noel: {formes: flocons, rond: true, etoiles: [0, 1], couches: [[85, 1.3, 2.4, 9, 16, .6, 0], [52, 3, 5.4, 18, 29, .9, 1], [15, 8, 16, 34, 54, .55, 2]]},
  hiver: {formes: flocons, rond: true, vent: 2.2, etoiles: [0, 1], couches: [[130, 1.3, 2.6, 13, 24, .65, 0], [84, 3, 5.8, 28, 44, .9, 1], [22, 8, 18, 52, 80, .55, 2]]},
  "saint-valentin": {
    formes: () => [[PETALE_ROSE, "#ffd9df", "#ee8ca6", "#b9476f"], [PETALE_ROSE, "#ffe9ea", "#f6aab8", "#cd6485"], [PETALE_ROSE, "#ffd9df", "#ee8ca6", "#b9476f"], [COEUR, "#ffd0da", "#f0708f", "#b8345f"]].map(([forme, ...c]) => peindre(x => forme(x, c))),
    etoiles: [.44, 1], couches: [[14, 5, 7, 9, 14, .75, 1], [12, 9, 13, 16, 24, .95, 0], [4, 20, 28, 34, 46, .6, 2]],
  },
  printemps: {
    formes: () => [[PETALE, "#ffffff", "#fbd3e0", "#e79fbd"], [PETALE, "#fff4f7", "#f6bcd0", "#d887ab"]].map(([forme, ...c]) => peindre(x => forme(x, c))),
    vent: 1.7, couches: [[34, 4, 6, 10, 16, .85, 1], [28, 7.5, 11.5, 18, 27, 1, 0], [7, 17, 26, 36, 50, .65, 2]],
  },
  ete: {mouettes: 5},
  rentree: {formes: () => [peindre(PAGE), peindre(PAGE), ...feuilles()], vent: 1.3, couches: [[10, 7, 10, 9, 14, .85, 1], [9, 12, 17, 15, 23, 1, 0], [2, 26, 34, 30, 40, .55, 2]]},
  automne: {formes: feuilles, vent: 1.6, couches: [[20, 7, 10, 11, 17, .85, 1], [20, 12, 18, 19, 29, 1, 0], [4, 26, 38, 38, 52, .62, 2]]},
  halloween: {chauves: 9, etoiles: [.3, .62]},
};

/* ---------- Les étoiles du dessin : les points clairs entourés de sombre, en haut de l'image. Elles scintillent. ---------- */
function etoiles(image, L, H, [debut, fin]) {
  const c = toile(L, H);
  const x = c.getContext("2d", {willReadFrequently: true});
  const k = Math.max(L / image.naturalWidth, H / image.naturalHeight);
  x.drawImage(image, (L - image.naturalWidth * k) / 2, (H - image.naturalHeight * k) * .4, image.naturalWidth * k, image.naturalHeight * k);
  const d = x.getImageData(0, 0, L, H).data;
  const clarte = (a, b) => { const i = (b * L + a) * 4; return d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; };
  const autour = [[6, 0], [-6, 0], [0, 6], [0, -6], [4, 4], [-4, -4], [4, -4], [-4, 4]];
  const trouvees = [];
  for (let b = 8; b < H * .55; b++) for (let a = Math.max(8, Math.round(L * debut)); a < Math.min(L - 8, L * fin); a++) {
    const m = clarte(a, b);
    const i = (b * L + a) * 4;
    if (m >= 105 && d[i + 2] > d[i] * .86 && autour.every(([p, q]) => clarte(a + p, b + q) < m * .66)) trouvees.push({x: a, y: b, m});
  }
  const gardees = [];
  for (const e of trouvees.sort((a, b) => b.m - a.m)) {
    if (gardees.length > 21) break;
    if (gardees.every(g => Math.hypot(g.x - e.x, g.y - e.y) > 20)) gardees.push({...e, p: entre(0, 6.3), v: entre(.5, 1.4)});
  }
  return gardees;
}

function chauveSouris(x, b, px, py, T) {
  const t = b.t;
  const h = Math.sin(T * (15 - t * .55) + b.p) * t * .55;
  x.save();
  x.translate(px, py);
  x.rotate(Math.cos(T * .9 + b.p) * .22 * b.sens);
  x.fillStyle = "#0c0613";
  x.beginPath();
  for (const s of [1, -1]) {
    x.moveTo(0, -t * .14);
    x.quadraticCurveTo(s * t * .4, -h - t * .28, s * t, -h * .9 - t * .02);
    x.quadraticCurveTo(s * t * .82, -h * .45 + t * .1, s * t * .7, -h * .3 + t * .2);
    x.quadraticCurveTo(s * t * .56, -h * .25 + t * .06, s * t * .42, t * .2 - h * .12);
    x.quadraticCurveTo(s * t * .3, t * .06, 0, t * .3);
  }
  x.fill();
  x.beginPath();
  x.ellipse(0, t * .04, t * .11, t * .24, 0, 0, 7);
  x.fill();
  x.fill(new Path2D(`M${-t * .11} ${-t * .12}L${-t * .09} ${-t * .34}L0 ${-t * .2}L${t * .09} ${-t * .34}L${t * .11} ${-t * .12}z`));
  x.restore();
}
function mouette(x, m, px, py, T) {
  const bat = Math.sin(T * 3.2 + m.p) * Math.max(0, Math.sin(T * .55 + m.p * 2));
  const h = m.t * (.42 + bat * .38);
  x.save();
  x.translate(px, py);
  x.rotate(Math.cos(T * .5 + m.p) * .14 * m.sens);
  x.lineCap = "round";
  for (const [couleur, trait, bas] of [["#6d7f9e", m.t * .2, .5], ["#fff", m.t * .17, 0]]) {
    x.strokeStyle = couleur;
    x.lineWidth = trait;
    x.stroke(new Path2D(`M${-m.t} ${-h * .5 + bas}Q${-m.t * .5} ${-h * 1.15 + bas} 0 ${bas}Q${m.t * .5} ${-h * 1.15 + bas} ${m.t} ${-h * .5 + bas}`));
  }
  x.fillStyle = "#fff";
  x.beginPath();
  x.ellipse(m.sens * m.t * .06, .3, m.t * .3, m.t * .13, 0, 0, 7);
  x.fill();
  x.restore();
}
// Un oiseau traverse la fenêtre d'un bord à l'autre, puis repart à une autre hauteur.
function vol(o, dt, H, haut, bas) {
  o.d += o.v * dt;
  if (o.d > 1.15) { o.d = -.15; o.y = entre(H * haut, H * bas); }
  return o.sens > 0 ? o.d : 1 - o.d;
}

function animer(canvas, image, saison, calme) {
  const reglage = DEHORS[saison];
  const L = canvas.clientWidth;
  const H = canvas.clientHeight;
  if (!reglage || !L || !H) return () => {};
  const x = canvas.getContext("2d");
  const net = Math.min(2, devicePixelRatio || 1);
  canvas.width = L * net;
  canvas.height = H * net;
  x.scale(net, net);
  const aire = L * H / 75000;
  const vent = reglage.vent || 1;
  const formes = reglage.formes?.() || [];
  const halo = rond(.95);
  const morceaux = (reglage.couches || []).flatMap(([n, t0, t1, v0, v1, o, nettete]) => Array.from({length: Math.round(n * aire)}, () => ({
    x: entre(0, L), y: entre(-10, H), t: entre(t0, t1), v: entre(v0, v1), o: o * entre(.75, 1), s: formes[Math.floor(Math.random() * formes.length)][nettete],
    p: entre(0, 6.3), b: entre(4, 13), w: entre(.35, .95), a: entre(0, 6.3), va: entre(-.9, .9), f: entre(0, 6.3), vf: entre(.7, 1.9),
  })));
  const oiseaux = (nombre, tailles, vitesse, haut, bas) => Array.from({length: nombre || 0}, (_, i) => ({
    d: Math.random(), y: entre(H * haut, H * bas), t: tailles[i % tailles.length] * entre(.9, 1.1), v: entre(...vitesse), p: entre(0, 6.3), sens: i % 3 ? 1 : -1, h: entre(8, 22),
  }));
  const chauves = oiseaux(reglage.chauves, [5, 6.5, 8, 10, 13], [.035, .07], .08, .5);
  const mouettes = oiseaux(reglage.mouettes, [5, 7, 9.5, 6, 12], [.022, .042], .16, .62);
  let ciel = [];
  let avant = 0;
  let boucle = 0;
  const lireCiel = () => {
    if (reglage.etoiles) try { ciel = etoiles(image, Math.round(L), Math.round(H), reglage.etoiles); } catch { ciel = []; }
  };
  const pas = ms => {
    const dt = Math.min(.05, (ms - avant) / 1000 || 0);
    const T = ms / 1000;
    avant = ms;
    x.clearRect(0, 0, L, H);
    x.fillStyle = "#fff";
    for (const e of ciel) {
      const a = Math.max(0, Math.sin(T * e.v + e.p)) ** 6;
      if (a < .02) continue;
      const q = 2 + a * 3;
      x.globalAlpha = a * .9;
      x.drawImage(halo, e.x - q, e.y - q, q * 2, q * 2);
      x.fillRect(e.x - q * 1.3, e.y - .35, q * 2.6, .7);
      x.fillRect(e.x - .35, e.y - q * 1.3, .7, q * 2.6);
    }
    x.globalAlpha = 1;
    for (const b of chauves) chauveSouris(x, b, vol(b, dt, H, .08, .5) * L, b.y + Math.sin(T * .9 + b.p) * b.h, T);
    for (const m of mouettes) mouette(x, m, vol(m, dt, H, .16, .62) * L, m.y + Math.sin(T * .5 + m.p) * 9, T);
    const souffle = (Math.sin(T * .23) * 7 + Math.sin(T * .61 + 2) * 4 + (vent > 1 ? 5 : 0)) * vent;
    for (const f of morceaux) {
      const bord = f.t + 6;
      f.y += f.v * dt * (reglage.rond ? 1 : .8 + .35 * Math.abs(Math.sin(T * f.vf + f.f)));
      f.x += (souffle * f.v / 22 + Math.cos(T * f.w + f.p) * f.b * (reglage.rond ? .5 : 1.3)) * dt;
      if (f.y > H + bord) { f.y = -bord; f.x = entre(-20, L); }
      if (f.x > L + bord) f.x = -bord;
      if (f.x < -bord) f.x = L + bord;
      x.globalAlpha = f.o;
      if (reglage.rond) { x.drawImage(f.s, f.x - f.t / 2, f.y - f.t / 2, f.t, f.t); continue; }
      x.save();
      x.translate(f.x, f.y);
      x.rotate(f.a + Math.sin(T * f.w + f.p) * .7 + T * f.va * .5);
      x.scale(.22 + .78 * Math.abs(Math.cos(T * f.vf + f.f)), 1);
      x.drawImage(f.s, -f.t * .68, -f.t * .68, f.t * 1.36, f.t * 1.36);
      x.restore();
    }
    x.globalAlpha = 1;
    if (!calme) boucle = requestAnimationFrame(pas);
  };
  if (image.complete && image.naturalWidth) lireCiel();
  else image.addEventListener("load", () => { lireCiel(); if (calme) pas(4000); }, {once: true});
  if (calme) pas(4000);
  else boucle = requestAnimationFrame(pas);
  return () => cancelAnimationFrame(boucle);
}

// La vitre à poser en haut de la carte. « start » lance ce qui bouge une fois la carte à l'écran, « stop » l'arrête.
export function fenetre(saison, calme) {
  const vue = document.createElement("div");
  vue.className = "qz-vue";
  vue.setAttribute("aria-hidden", "true");
  const image = Object.assign(new Image(), {alt: "", decoding: "async", src: `./art/fenetre/${PHRASES[saison] ? saison : "noel"}.webp`});
  const canvas = document.createElement("canvas");
  const vitre = document.createElement("div");
  vitre.className = "qz-vitre";
  vue.append(image, canvas, vitre);
  let stop = null;
  return {
    vue,
    start() { stop?.(); stop = animer(canvas, image, PHRASES[saison] ? saison : "noel", calme); },
    stop() { stop?.(); stop = null; },
  };
}
