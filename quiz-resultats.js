// Ce que les fiches donnent à la fin du quiz « Ta prochaine lecture » : où se passe un roman, combien de livres montrer, le genre, les tomes,
// le monde et l'ambiance d'un manga, et un résumé coupé en deux. La page elle-même est dans quiz-livres.js, son volet dans quiz-volet.js.
const maj = text => text.charAt(0).toUpperCase() + text.slice(1);

/* ---------- Où se passe l'histoire, d'après « Époque » dans la fiche ---------- */
const MOIS = "(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|noël|printemps|été|automne|hiver|rentrée)";
const QUAND = new RegExp([
  "(?:puis )?de nos jours", "futur(?![\\p{L}])", "monde imaginaire", "univers imaginaire", "x[vix]+e siècle", "\\d{4}(?:-\\d{4})?$", "(?:de|en|vers|l'été|l'hiver|été|hiver) \\d",
  "sur plusieurs années", "avec (?:des retours|une? )", "années? \\d", "pendant ", "en (?:deux|trois|quatre) parties", "dans l'une des familles",
  // « de l'été à décembre », « d'octobre au printemps », « jusqu'à Noël », « en plein hiver »
  `(?:de |d'|du |dès |au |à |en plein |jusqu'(?:à |au |en ))(?:(?:la |le )?(?:début|fin|milieu) (?:de |du |d'))?(?:la |le |l')?${MOIS}(?![\\p{L}])`,
  "sur (?:près de |presque |plus de |environ )?(?:une?|deux|trois|quatre|cinq|six|dix|\\d+) (?:ans?|années?|mois)(?![\\p{L}])",
].map(quand => `^${quand}`).join("|"), "iu");
// Ce qui n'est pas un lieu, au début ou à la fin d'un morceau
const net = bout => bout.replace(/^\d{4} (?=(à|au|aux|en|dans|entre) )/i, "").replace(/^(principalement|surtout) /i, "")
  .replace(/^avec des séjours /i, "").replace(/^(le temps d'une? (été|hiver|saison)( de formule 1)?|une (dernière )?année( scolaire)?) (?=(à|au|aux|en|dans|derrière|sur) )/i, "")
  .replace(/ (qui n'est pas nommée|très proche de la nôtre)$/i, "").replace(/, ([^,]+) et le jour d.+$/i, " et $1");
export function lieu(epoque, titre = "") {
  const bouts = String(epoque || "").replaceAll("’", "'").replace(/\s*\([^)]*\)/g, "").replace(/\.\s*$/, "").split(/,\s*/).filter(Boolean);
  // « entre Paris, New York et Boston » reste d'un seul tenant
  const suites = [];
  for (const bout of bouts) {
    const avant = suites.at(-1);
    if (/^entre /i.test(avant || "") && !/ et /.test(avant)) suites[suites.length - 1] = `${avant}, ${bout}`;
    else suites.push(bout);
  }
  const lieux = suites.map(net).filter(bout => !QUAND.test(bout));
  if (!lieux.length) return /monde imaginaire|univers imaginaire/i.test(epoque || "") ? {long: "Dans un monde imaginaire", court: "Dans un monde imaginaire"} : null;
  // Sous une petite couverture : la région ou le pays, sans répéter le titre du livre
  const libres = lieux.filter(bout => !titre || !bout.toLowerCase().includes(titre.toLowerCase()));
  const choix = libres.length ? libres : lieux;
  const court = choix.length > 1 ? choix.find(bout => /^(en|au|aux) /i.test(bout)) || choix.find(bout => /^(dans (le|la|les) |dans l'|près de )/i.test(bout)) || choix.reduce((a, b) => b.length < a.length ? b : a) : choix[0];
  return {long: maj(lieux.join(", ")), court: maj(court.length > 34 && / et /.test(court) && !/^entre /i.test(court) ? court.split(" et ")[0] : court)};
}

/* ---------- Combien de livres : trois, et un quatrième ou un cinquième s'ils collent aussi bien que le troisième ---------- */
// ecarts : ce que chaque livre manque de tes réponses, du meilleur au moins bon.
export function combien(ecarts, hasard = false) {
  let n = Math.min(3, ecarts.length);
  if (!hasard) while (n > 2 && n < Math.min(5, ecarts.length) && ecarts[n] <= ecarts[2]) n++;
  return n;
}

// Un manga est toute une série : celles qui ratent une seule de tes réponses ne sont pas montrées, même s'il n'en reste qu'une.
export function justes(series) {
  const bonnes = series.filter(({rate}) => !rate);
  return bonnes.length ? bonnes : series.slice(0, 1);
}

/* ---------- Un manga (choisi le 1er janvier 2027) : son genre, son monde, les tomes qu'il reste, son ambiance ---------- */
const MONDE = {
  lycee: "Au lycée", quotidien: "Dans la vie de tous les jours", monstres: "Des monstres parmi nous", royaume: "Un royaume d'autrefois", ninjas: "Un monde de ninjas",
  immense: "Un monde à explorer", manoir: "Un vieux manoir", autrefois: "Il y a longtemps",
};
const AMBIANCE = {
  combats: "des combats", aventure: "de l'aventure", sport: "du sport", amour: "de l'amour", amitie: "de l'amitié", famille: "des liens de famille", pleurer: "des larmes",
  rire: "des fous rires", doux: "de la douceur", quotidien: "du quotidien", sombre: "du sombre", mystere: "du mystère", horreur: "des frissons",
};
export function mangaFiche(serie) {
  const n = serie._reste || serie._chapitres || 0, mot = serie._reste ? "tome" : "chapitre", numero = serie._chapitre || Number(String(serie.volume ?? "").replace(",", ".")) || 0;
  const genre = (serie._sceau?.[0] || (serie._serie ? "Manga" : "Webtoon")).replace("’ L", "' l");
  const reste = n ? `${n} ${mot}${n > 1 ? "s" : ""}${serie._suite ? " à lire" : ""}` : "";
  const monde = (serie.univers || []).find(id => MONDE[id]), ambiance = (serie.moods || []).filter(id => AMBIANCE[id] && !(id === "quotidien" && monde === id)).slice(0, 2).map(id => AMBIANCE[id]);
  const ou = `${serie._chapitre ? "chapitre" : "tome"} ${String(numero).replace(".", ",")}`;
  return {
    genre, ligne: [genre, reste].filter(Boolean).join(", "), infos: [MONDE[monde], reste, maj(ambiance.join(" et "))].filter(Boolean),
    bouton: !numero || !serie._serie ? "Je le commence" : serie._suite ? `Je reprends au ${ou}` : `Je commence le ${ou}`,
  };
}

/* ---------- Le résumé : la première phrase, puis le reste ---------- */
export function resume(texte) {
  let [accroche, ...reste] = String(texte || "").split(/\n+/).map(ligne => ligne.trim()).filter(Boolean);
  if (accroche?.length > 240) { // le résumé d'une série n'a pas toujours sa phrase d'accroche : on garde sa première phrase
    const premiere = accroche.match(/^.{40,}?[.!?…]+(?=\s)/)?.[0];
    if (premiere) { reste = [accroche.slice(premiere.length).trim(), ...reste]; accroche = premiere; }
  }
  const typo = ligne => ligne.replace(/\s+/g, " ").replace(/ ([.,])(?=\s|$)/g, "$1").replace(/ ([!?;:»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
  return {accroche: accroche ? typo(accroche) : "", reste: reste.map(typo)};
}
