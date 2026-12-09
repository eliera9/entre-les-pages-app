import "./book-metadata.js";
const metadata=globalThis.BookMetadata;
// « Ce qu'il me promet » : les réponses possibles, et comment l'app les devine.
// Ce module sert à la fois dans l'app et dans la fonction Supabase « catalogue ».

export const HUMEURS = [
  ["reconfort", "Une lecture doudou", "Une histoire qui fait du bien."],
  ["energie", "Une lecture pétillante", "Une histoire pleine de vie qui te donne le sourire."],
  ["melancolie", "Une lecture triste", "Une histoire qui te met les larmes aux yeux."],
  ["tension", "Une lecture sous tension", "Tu sens que quelque chose peut basculer à tout moment."],
  ["sensuelle", "Une lecture sensuelle", "Les regards et les frôlements te font ressentir le désir."],
  ["angoissante", "Une lecture angoissante", "Tu redoutes ce qui pourrait arriver aux personnages."],
  ["glacante", "Une lecture glaçante", "Une scène ou une révélation te donne froid dans le dos."],
  ["emerveille", "Une lecture qui émerveille", "Chaque découverte du monde ou de sa magie te laisse les yeux grands ouverts."],
  ["epique", "Une lecture épique", "Les épreuves et les grands choix des personnages te donnent envie de les suivre jusqu’au bout."],
  ["romantique", "Une lecture romantique", "Tu t’attaches à leur histoire d’amour et tu espères qu’ils se choisiront."],
];
export const EMOTIONS = [
  ["sourire", "Garder le sourire"],
  ["pleurer", "Avoir les larmes aux yeux"],
  ["surprise", "Rester bouche bée"],
  ["frissons", "Avoir encore des frissons"],
  ["depaysage", "Me sentir dépaysée"],
  ["coeur-fond", "Avoir le cœur réchauffé"],
  ["reconnaitre", "Me reconnaître dans l’histoire"],
  ["rire", "Rire aux éclats"],
  ["songeuse", "Rester songeuse"],
  ["revoltee", "Me sentir révoltée"],
];
export const DECORS = [
  ["hiver", "Au cœur de l’hiver"],
  ["ete", "En plein été"],
  ["mer", "Au bord de la mer"],
  ["campagne", "À la campagne"],
  ["ville-nuit", "Après minuit"],
  ["campus", "Sur un campus"],
  ["chateau", "Dans un château enchanté"],
  ["autre-monde", "Dans un autre monde"],
  ["petite-ville", "Dans une petite ville"],
  ["manoir", "Dans un manoir isolé"],
  ["foret-ancienne", "Dans une forêt ancienne"],
  ["ville-autrefois", "Dans une ville d’autrefois"],
];
export const NOIRCEUR = [
  [1, "Doux", "aucune ombre, on reste dans la lumière"],
  [2, "Tendre", "quelques moments durs, vite apaisés"],
  [3, "Nuancé", "un peu d'ombre"],
  [4, "Sombre", "des thèmes lourds"],
  [5, "Dark", "le noir, sans détour"],
];
export const SPICE = [
  [0, "Pas de spice", "aucune scène"],
  [1, "Une étincelle", "des baisers, rien de plus"],
  [2, "Tiède", "des scènes suggérées, porte fermée"],
  [3, "Ça chauffe", "quelques scènes explicites"],
  [4, "Brûlant", "des scènes explicites fréquentes"],
  [5, "Incendie", "très explicite, c'est le cœur du livre"],
];

// Les envies : les mêmes mots dans « Ce qu'il me promet » et dans le quiz « Ta prochaine lecture ».
// [id, mot, petite phrase, famille du dessin, dessin]
export const ENVIES = [
  ["blottir", "Me blottir", "une histoire douce qui fait du bien", "moods", "reconfort"],
  ["rire", "Rire", "du léger, du pétillant", "feelings", "rire"],
  ["pleurer", "Pleurer un bon coup", "une histoire qui serre le cœur", "feelings", "pleurer"],
  ["amour", "Tomber amoureuse", "une romance qui fait battre le cœur", "moods", "romantique"],
  ["brule", "Que ça brûle", "une romance spicy", "moods", "sensuelle"],
  ["frissons", "Frissonner", "du suspense, de la peur", "feelings", "frissons"],
  ["sombre", "Du sombre", "des thèmes durs, du dark", "moods", "glacante"],
  ["evasion", "M'évader", "un autre monde, de la magie, de l'aventure", "moods", "emerveille"],
  ["retournee", "Être retournée", "des rebondissements qui laissent bouche bée", "feelings", "surprise"],
];
// Petits dessins au trait des saisons (viewBox 24).
export const SAISON_ICONES = {
  hiver: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.6 4.6 12 6l2.4-1.4M9.6 19.4 12 18l2.4 1.4"/>',
  noel: '<path d="M12 3.5 7 10h2.5L6 15h3l-3.5 4.5h13L15 15h3l-3.5-5H17z"/><path d="M12 19.5V22"/>',
  "saint-valentin": '<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  printemps: '<circle cx="12" cy="12" r="2.2"/><path d="M12 9.8c-2.2-2.6-.8-5.8 0-6.3.8.5 2.2 3.7 0 6.3zM14.1 11.3c1.5-3.1 5-3.4 5.7-2.8-.1.9-2.4 3.5-5.7 2.8zM13.3 14c3.3.5 4.6 3.8 4.2 4.6-.9.2-4.1-.9-4.2-4.6zM10.7 14c-.1 3.7-3.3 4.8-4.2 4.6-.4-.8.9-4.1 4.2-4.6zM9.9 11.3C6.6 12 4.3 9.4 4.2 8.5c.7-.6 4.2-.3 5.7 2.8z"/>',
  ete: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  rentree: '<path d="M5 5.5h9.5A2.5 2.5 0 0 1 17 8v12H7.5A2.5 2.5 0 0 1 5 17.5z"/><path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H17M9 8.5h5"/><path d="m19.5 4-1.8 6"/>',
  automne: '<path d="M5 19c0-8 5.5-13.5 14-14 .5 8.5-5.5 14-14 14z"/><path d="M5 19 14 10M9 15h4M11 13V9"/>',
  halloween: '<path d="M12 7.5c-4.3 0-7.5 2.6-7.5 6.3S7.7 20 12 20s7.5-2.5 7.5-6.2S16.3 7.5 12 7.5z"/><path d="M9 8.2c-1.1 3-1.1 8.4 0 11.4M15 8.2c1.1 3 1.1 8.4 0 11.4M12 7.5c0-2 .8-3.3 2.6-3.8"/>',
};
export const SAISONS = [
  ["hiver", "Hiver"], ["noel", "Noël"], ["saint-valentin", "Saint-Valentin"], ["printemps", "Printemps"],
  ["ete", "Été"], ["rentree", "Rentrée"], ["automne", "Automne"], ["halloween", "Halloween"],
];
// Un livre noté avec l'ancienne fiche : ses envies se déduisent de l'humeur, du ressenti et des curseurs.
// Les premiers mots de chaque liste pèsent plus lourd ; on garde les 3 envies les plus marquées.
function envieScores(p = {}) {
  const at = (list, id) => { const i = (list || []).indexOf(id); return i < 0 ? 0 : i === 0 ? 3 : i === 1 ? 2 : 1; };
  const h = p.humeur || [], e = p.emotions || [], d = p.decor || [];
  const n = Number(p.noirceur) || 0, s = Number(p.spice) || 0;
  return {
    sombre: n >= 5 ? 5 : n === 4 ? 3 : 0,
    brule: s >= 5 ? 6 : s === 4 ? 5 : s === 3 ? 3 : 0,
    frissons: at(h, "angoissante") + at(h, "glacante") + at(e, "frissons") + at(e, "peur"),
    amour: at(h, "romantique") + at(e, "coeur-fond"),
    pleurer: at(h, "melancolie") + at(e, "pleurer"),
    evasion: at(h, "emerveille") + at(h, "epique") + at(e, "emerveillee") + at(e, "depaysage") + (d.includes("autre-monde") ? 3 : 0),
    blottir: n <= 3 ? at(h, "reconfort") + at(h, "calme") + at(e, "coeur-fond") + at(e, "moins-seule") : 0,
    rire: n <= 3 ? at(h, "energie") + at(e, "rire") + at(e, "sourire") : 0,
    retournee: at(e, "surprise"),
  };
}
export function deriveEnvies(p = {}) {
  return Object.entries(envieScores(p)).filter(([, score]) => score >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id);
}
// Saisons proposées d'après le décor, le genre et les envies (3 au plus, les fêtes d'abord).
export function deriveSaisons(p = {}, genres = []) {
  const score = envieScores(p);
  const d = p.decor || [];
  const n = Number(p.noirceur) || 0;
  const academia = genres.some(name => /dark academia/i.test(name));
  return [
    ["noel", d.includes("hiver") && (score.blottir >= 3 || (score.amour >= 3 && n <= 3))],
    ["halloween", (score.frissons >= 4 && n >= 4) || (d.includes("manoir") && score.frissons >= 2)],
    ["saint-valentin", score.amour >= 4 && n <= 3],
    ["hiver", d.includes("hiver")],
    ["ete", d.includes("ete") || d.includes("mer")],
    ["rentree", d.includes("campus") || academia],
    ["automne", academia || d.includes("foret-ancienne")],
    ["printemps", d.includes("campagne") || (score.rire >= 3 && n <= 2)],
  ].filter(([, ok]) => ok).slice(0, 3).map(([id]) => id);
}
export const enviesOf = book => Array.isArray(book?.promesse?.envies) ? book.promesse.envies : deriveEnvies(book?.promesse || {});
export const saisonsOf = book => Array.isArray(book?.promesse?.saisons) ? book.promesse.saisons : deriveSaisons(book?.promesse || {}, book?.genres || []);

const ids = list => list.map(item => item[0]);
export const ANSWERS = {humeur: ids(HUMEURS), emotions: ids(EMOTIONS), decor: ids(DECORS), envies: ids(ENVIES), saisons: ids(SAISONS)};

export function normalizeHumeurs(values) {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.map(value => value === "calme" ? "reconfort" : value))]
    .filter(value => ANSWERS.humeur.includes(value));
}

export function emptyPromesse() {
  return {humeur: [], emotions: [], decor: [], envies: [], saisons: [], noirceur: null, spice: null, pages: null, avertissements: []};
}

// Une romance (ou romantasy, dark romance…) garde la slide « Ça chauffe ? »
export function isRomance(book = {}) {
  const words = [...(book.genres || []), ...(book.subgenres || []), ...(book.tropes || [])].join(" ");
  return /romance|romantasy|new adult|sentimental|amour|love/i.test(words);
}

// Table de correspondance : un mot trouvé dans les genres, sujets ou tags coche une réponse précise.
const RULES = [
  [/\bangoi[sn]|dread|anxiogène|inquiétant/i, {humeur: ["angoissante"]}],
  [/\bglaçant|\bchilling\b|froid dans le dos/i, {humeur: ["glacante"]}],
  [/érotique|erotic|sensual|sensuel|steamy/i, {humeur: ["sensuelle"]}],
  [/high fantasy|epic fantasy|fantasy épique|saga épique/i, {humeur: ["epique"]}],
  [/\bwhimsical\b|merveilleux|fairy tale|conte de fées/i, {humeur: ["emerveille"]}],
  [/dark romance/i, {noirceur: 5, spice: 4, humeur: ["tension"]}],
  [/cosy|cozy|feel[- ]?good|doudou|comfort|réconfort|heartwarming|wholesome/i, {noirceur: 1, humeur: ["reconfort"]}],
  [/romance|romantic|love stor|sentimental|histoire d'amour/i, {humeur: ["romantique"], unless: /dark romance|bully|mafia/i}],
  [/humou?r|funny|comedy|comédie|comique|drôle|hilarious/i, {humeur: ["energie"]}],
  [/thriller|suspense|mystery|mystère|polar|policier|crime|detective|enquête/i, {noirceur: 4, humeur: ["tension"]}],
  [/horror|horreur|épouvante|ghost|fantôme|haunted|gothic|gothique/i, {noirceur: 5, humeur: ["tension"]}],
  [/romantasy|fantasy|fantastique|magic|magie|fae|fées|dragon|witch|sorcière|wizard|sorcier/i, {decor: ["chateau"]}],
  [/high fantasy|epic fantasy|fantasy épique|science[- ]fiction|\bsf\b|space|espace|dystop|other world|autre monde|portal|portail/i, {decor: ["autre-monde"]}],
  [/dystop|post-apo|apocalyp/i, {noirceur: 4, humeur: ["tension"]}],
  [/christmas|noël|winter|hiver|snow|neige|holiday/i, {decor: ["hiver"], humeur: ["reconfort"]}],
  [/summer|été|vacances|vacation|beach|plage|\bsun\b|soleil/i, {decor: ["ete"]}],
  [/\bsea\b|\bmer\b|ocean|océan|island|\bîle\b|coast|côte|beach|plage/i, {decor: ["mer"]}],
  [/small town|village|countryside|campagne|farm|ferme|ranch|rural/i, {decor: ["campagne"], humeur: ["reconfort"]}],
  [/college|university|université|campus|academy|académie|school|école|lycée|fac\b/i, {decor: ["campus"]}],
  [/grief|deuil|death|mort|loss|perte|illness|maladie|cancer|tragedy|tragédie|tearjerker|sad|triste/i, {noirceur: 3, humeur: ["melancolie"]}],
  [/friendship|amitié|found family|famille choisie|loneliness|solitude|coming of age|apprentissage/i, {humeur: ["reconfort"]}],
  [/adventure|aventure|action|quest|quête|heist/i, {humeur: ["energie"]}],
  [/literary|littéraire|contemplati|poetic|poétique|slow|lent|quiet/i, {humeur: ["reconfort"]}],
  // Humeurs des lecteurs (Hardcover)
  [/\badventurous\b|\bfast-paced\b/i, {humeur: ["energie"]}],
  [/\bfunny\b|\blighthearted\b|\blight-hearted\b/i, {humeur: ["energie"]}],
  [/\bdark\b/i, {noirceur: 4, humeur: ["tension"]}],
  [/\btense\b|\bsuspenseful\b/i, {humeur: ["tension"]}],
  [/\bsad\b/i, {noirceur: 3, humeur: ["melancolie"]}],
  [/\bhopeful\b|\bheartwarming\b/i, {humeur: ["reconfort"]}],
  [/\breflective\b|\brelaxing\b/i, {humeur: ["reconfort"]}],
  [/\bchallenging\b/i, {noirceur: 3}],
  [/war|guerre|violence|abuse|maltraitance|trauma|assault|agression|torture|murder|meurtre/i, {noirceur: 4, avertissements: true}],
  [/erotic|érotique|erotica|steamy|spicy|explicit|explicite|smut/i, {spice: 4}],
  [/sweet romance|clean romance|closed door|porte fermée|christian|chrétien/i, {spice: 1}],
];

// Les suggestions reposent sur la présentation du livre, jamais sur un extrait de sa fin.
const FEELING_SIGNALS = [
  ["sourire", /feel[- ]?good|comédie romantique|rom[ -]?com|bonne humeur|light[- ]?hearted/i],
  ["pleurer", /tearjerker|déchirant|bouleversant|(?:aux|jusqu’aux|jusqu'aux) larmes|(?:récit|roman|lecture) triste/i],
  ["surprise", /plot twist|retournements? de situation|rebondissements? inattendu|révélations? inattendue|surprises? à répétition/i],
  ["frissons", /glaçant|frissons?|chilling|épouvante|\bhorreur\b|\bhorror\b|angoissant|terrifiant/i],
  ["depaysage", /high fantasy|worldbuilding|monde imaginaire|monde inédit|royaumes? imaginaires?|univers.{0,20}(?:foisonnant|imaginaire|dépaysant)|portail vers un autre monde/i],
  ["coeur-fond", /romance tendre|comédie romantique tendre|heartwarming|bienveillance|pleine de tendresse|tendresse entre/i],
  ["reconnaitre", /mettre des mots sur|se reconna[îi]tre dans|\bautofiction\b|(?:témoignage|récit intime).{0,30}(?:deuil|solitude|reconstruction)/i],
  ["rire", /rire aux éclats|éclats? de rire|hilarant|\bhilarious\b|laugh[- ]out[- ]loud|\bburlesque\b/i],
  ["songeuse", /dilemme moral|question éthique|fait réfléchir|invite à réfléchir|interroge nos|questionne notre/i],
  ["revoltee", /\binjustices?\b|discriminations?|abus de pouvoir|oppression|\bimpunité\b/i],
];
const PRECISE_DECOR_SIGNALS = [
  ["petite-ville", /small[- ]town|petite ville|bourgade/i],
  ["manoir", /isolated manor|remote manor|secluded manor|manoir isolé|manoir à l'écart|manoir reculé/i],
  ["foret-ancienne", /ancient forest|old-growth forest|forêt ancienne|forêt primordiale|forêt millénaire/i],
  ["ville-autrefois", /victorian london|londres victorien|ville d'autrefois|historical city|paris (?:de la belle époque|du xixe siècle)|ville au xixe siècle/i],
  ["ville-nuit", /after midnight|après minuit|à la tombée de la nuit|nightlife|vie nocturne|ville la nuit|city at night|ville.{0,30}la nuit|la nuit.{0,30}ville/i],
];

export function readingPresentation(book = {}) {
  const fields = [book.genres, book.subgenres, book.tropes];
  const tags = fields.flatMap(values => Array.isArray(values) ? values : []);
  return [book.summary, ...tags].filter(value => typeof value === "string").join(" · ").replaceAll("’", "'");
}

export function inferReadingFeelings(presentation = "") {
  return FEELING_SIGNALS.filter(([, pattern]) => pattern.test(presentation)).map(([id]) => id).slice(0, 3);
}

export function inferPreciseDecors(presentation = "") {
  return PRECISE_DECOR_SIGNALS.filter(([, pattern]) => pattern.test(presentation)).map(([id]) => id);
}

const WARNINGS = [
  [/grief|deuil|loss|perte/i, "deuil"], [/death|mort/i, "mort"], [/violence|violent/i, "violence"],
  [/abuse|maltraitance/i, "maltraitance"], [/assault|agression/i, "agression"], [/war|guerre/i, "guerre"],
  [/suicid/i, "suicide"], [/illness|maladie|cancer/i, "maladie"], [/murder|meurtre/i, "meurtre"],
  [/addiction|drug|drogue/i, "addiction"], [/torture/i, "torture"],
];

// signals : {words: [genres, sujets, tags…], pages}
export function mapSignals(signals = {}) {
  const result = emptyPromesse();
  const words = (signals.words || []).filter(word => typeof word === "string" && word.length < 120);
  const text = words.join(" · ");
  let darkest = null;
  for (const [pattern, effect] of RULES) {
    if (!pattern.test(text) || effect.unless?.test(text)) continue;
    for (const key of ["humeur", "decor"]) {
      for (const value of effect[key] || []) if (!result[key].includes(value)) result[key].push(value);
    }
    if (effect.noirceur) darkest = Math.max(darkest || 0, effect.noirceur);
    if (effect.spice !== undefined && result.spice === null) result.spice = effect.spice;
  }
  // Un « cosy mystery » reste doux : le côté doudou plafonne la noirceur à Tendre
  if (darkest) result.noirceur = /cosy|cozy|feel[- ]?good|doudou|wholesome/i.test(text) ? Math.min(darkest, 2) : darkest;
  for (const [pattern, label] of WARNINGS) if (pattern.test(text) && !result.avertissements.includes(label)) result.avertissements.push(label);
  const pages = Number(signals.pages);
  if (metadata.editionPages(pages)) result.pages = pages;
  result.humeur = normalizeHumeurs(result.humeur).slice(0, 2);
  const presentation = typeof signals.presentation === "string" ? signals.presentation : "";
  result.emotions = inferReadingFeelings(presentation);
  result.decor = [...new Set([...inferPreciseDecors(presentation), ...result.decor])].slice(0, 2);
  return result;
}

// Ne remplit que ce qui manque dans « base »
export function fillGaps(base, extra) {
  const next = {...emptyPromesse(), ...base};
  next.humeur = normalizeHumeurs(next.humeur);
  if (!next.humeur.length) next.humeur = normalizeHumeurs(extra?.humeur);
  for (const key of ["emotions", "decor", "envies", "saisons", "avertissements"]) {
    if (!next[key]?.length && extra?.[key]?.length) next[key] = extra[key].filter(value => key === "avertissements" || ANSWERS[key].includes(value));
  }
  for (const key of ["noirceur", "spice", "pages"]) if (next[key] == null && extra?.[key] != null) next[key] = extra[key];
  return next;
}

const clean = value => String(value || "").replace(/\s+/g, " ").trim().slice(0, 200);

const normalized = value => clean(value).normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export function sameNotice(book, title, authors, ids = []) {
  const isbn = clean(book.isbn).replace(/[ -]/g, "");
  if (isbn && ids.includes(isbn)) return true;
  const name = value => normalized(value).split(" ").sort().join(" ");
  return Boolean(book.title && book.author && normalized(title) === normalized(book.title) &&
    authors.some(author => name(author) === name(book.author)));
}

async function getJson(url, signal, init) {
  const response = await fetch(url, {...init, signal});
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

// Google Books : genres, nombre de pages (sans clé, ou avec GOOGLE_BOOKS_KEY côté serveur)
export async function fromGoogleBooks(book, signal, key = "") {
  const isbn = metadata.editionIsbn(book.isbn);
  const q = /^97[89]\d{10}$/.test(isbn) ? `isbn:${isbn}` : `intitle:${clean(book.title)}${book.author ? ` inauthor:${clean(book.author)}` : ""}`;
  const params = new URLSearchParams({q, maxResults: "3", printType: "books", fields: "items(volumeInfo(title,authors,industryIdentifiers,categories,pageCount,description,language,publisher,publishedDate),saleInfo(isEbook))"});
  if (key) params.set("key", key);
  const data = await getJson("https://www.googleapis.com/books/v1/volumes?" + params, signal);
  const info = (data.items || []).map(item => ({...item.volumeInfo, ebook:item.saleInfo?.isEbook})).filter(item =>
    sameNotice(book, item.title, item.authors || [], (item.industryIdentifiers || []).map(id => id.identifier)));
  const edition = info.filter(item => {
    if (isbn) return (item.industryIdentifiers || []).some(id=>metadata.editionIsbn(id.identifier)===isbn);
    const format = normalized(book.format);
    return Boolean(book.publisher && book.language &&
      normalized(book.publisher) === normalized(item.publisher) && metadata.language(book.language) === metadata.language(item.language) &&
      (["epub","pdf","numerique"].includes(format) ? item.ebook===true : format==="papier" && item.ebook===false) &&
      (!book.volume || metadata.separateTitle({title:item.title}).volume===String(book.volume)));
  });
  const unique = values => {const found=[...new Set(values.filter(Boolean))];return found.length===1?found[0]:undefined;};
  const selected=isbn || edition.length===1 ? edition : [];
  const description=unique(selected.filter(row=>!book.language || metadata.language(row.language)===metadata.language(book.language))
    .map(row=>metadata.editorialText(row.description))) || "";
  return {publicationDate:unique(edition.map(row=>row.publishedDate)) || "",
    words:info.length===1 ? info[0].categories || [] : [],
    pages:unique(selected.map(row=>metadata.editionPages(row.pageCount))),description};
}

// Open Library : sujets donnés par les lecteurs et bibliothèques
export async function fromOpenLibrary(book, signal) {
  const code=metadata.editionIsbn(book.isbn);
  const params = new URLSearchParams({title:clean(book.title),limit:"2",fields:"title,author_name,isbn,subject"});
  if (book.author) params.set("author",clean(book.author));
  const [work,edition]=await Promise.allSettled([
    getJson("https://openlibrary.org/search.json?"+params,signal),
    code ? getJson("https://openlibrary.org/isbn/"+code+".json",signal) : null
  ]);
  if (work.status==="rejected" && (edition.status==="rejected" || !edition.value)) throw work.reason;
  const docs=(work.status==="fulfilled"?work.value.docs || []:[]).filter(item=>sameNotice(book,item.title,item.author_name || [],item.isbn || []));
  const row=edition.status==="fulfilled"?edition.value:null;
  const ids=[...(row?.isbn_10||[]),...(row?.isbn_13||[])].map(metadata.editionIsbn).filter(Boolean);
  return {words:docs.length===1?(docs[0].subject || []).slice(0,40):[],
    pages:code && row && (!ids.length || ids.includes(code)) ? metadata.editionPages(row.number_of_pages):undefined};
}

// Devine tout ce qu'on peut sans IA : genres de l'app + Google Books + Open Library
export async function guessPromesse(book, signal, {googleKey = ""} = {}) {
  const sources = await Promise.allSettled([fromGoogleBooks(book, signal, googleKey), fromOpenLibrary(book, signal)]);
  const status = {};
  ["Google Books", "Open Library"].forEach((name, i) => {
    const source = sources[i];
    status[name] = source.status === "fulfilled" ? `${source.value.words.length} mots${source.value.pages ? ", pages" : ""}` : `erreur ${String(source.reason?.message || "").slice(0, 40)}`;
  });
  const found = sources.filter(source => source.status === "fulfilled").map(source => source.value);
  // Le titre compte aussi : « Unknown (dark romance) », « Noël à… »
  const words = [book.title || "", book.series || book.saga || "", ...(book.genres || []), ...(book.subgenres || []), ...(book.tropes || []), ...found.flatMap(item => item.words || [])];
  const counts=[...new Set(found.map(item=>item.pages).filter(Boolean))];
  const pages=counts.length===1?counts[0]:undefined;
  const description = found.find(item => item.description)?.description || "";
  return {promesse: mapSignals({words, pages, presentation: readingPresentation(book)}), words, description, catalogueWords:found.flatMap(item=>item.words || []), publicationDate:found.find(item=>item.publicationDate)?.publicationDate || "", romance: isRomance({genres: words}), sources: status};
}
