// Les questions du quiz « Ta prochaine lecture » (refait le 22 décembre 2026) : huit pour un roman, quatre pour un manga.
// Une réponse : [id, début de la phrase, suite, dessin, ce qu'elle cherche, ce que l'app répond, morceau de « Pourquoi lui ? »].
// Ce qu'elle cherche rend 1 (il colle), 0,5 (à moitié) ou 0 ; null pour « Je ne sais pas ».
// Les livres reçus sont des copies préparées par questionnaire.js : _suite (série déjà commencée), _premier (tome 1),
// _apres (la suite est aussi dans la pile) et, pour un manga, _reste (tomes à lire), moods et univers.
const low = v => String(v || "").trim().toLowerCase().replaceAll("’", "'");
const some = (list, re) => (list || []).some(x => re.test(low(x)));
const G = re => b => some([...(b.genres || []), ...(b.subgenres || [])], re);
const T = re => b => some(b.tropes, re);
const E = re => b => re.test(low(b.epoque));
const env = (...ids) => b => ids.some(id => (b.promesse?.envies || []).includes(id));
const noir = b => Number(b.promesse?.noirceur) || 0;
const pages = b => { const n = Number(b.promesse?.pages || b.pageCount) || 0; return n > 2000 ? 0 : n; };
// Le niveau « Ça chauffe » de la fiche, de 0 à 5 ; -1 quand elle ne dit rien.
const spice = b => b.promesse?.spice == null ? -1 : Number(b.promesse.spice);
const guerit = T(/heal|hurt|redemption|second chance/);
const monde = b => G(/fantasy|romantasy/)(b) || E(/monde imaginaire|royaume imaginaire/)(b);
const ecroule = G(/dystop|post-apoc/);
const vrai = b => !monde(b) && !ecroule(b);
// Le genre principal compte en entier, un simple sous-genre compte pour moitié.
const M = re => b => some(b.genres, re);
const plein = (principal, partiel) => b => principal(b) ? 1 : partiel(b) ? 0.5 : 0;
const fuir = G(/mafia|bratva|yakuza|crime romance|dark romance|stalker/);
const POLAR = /thriller|suspens|myst|polici|enquête/;
// Le mood et l'univers d'une série de manga (quiz-mangas.js).
const mood = (...ids) => b => ids.some(id => (b.moods || []).includes(id));
const univers = (...ids) => b => ids.some(id => (b.univers || []).includes(id));
const choisis = (id, suite, dit) => [id, "Je ne sais pas", "choisis pour moi", "surprends-moi", null, dit, ""];
export const QUESTIONS = {
  genre: {text: "Sous ton plaid ce soir, tu veux un roman ou un manga ?", kind: "frise", choices: [
    ["roman", "Un roman", "je veux m'installer dans une histoire", "roman", null, "", ""],
    ["manga", "Un manga", "je veux que ça se lise vite", "manga", null, "", ""],
  ]},
  mood: {text: "Ce soir, je te cherche un livre qui finit bien, ou un de ceux qui te détruisent et dont tu parles encore des mois après ?", kind: "cartes", choices: [
    ["bien", "Un qui finit bien", "j'ai besoin qu'il me fasse du bien", "humeur-calme", b => (noir(b) > 0 && noir(b) <= 3) || (noir(b) === 4 && !env("frissons", "sombre")(b) && env("blottir", "rire")(b)), "Promis, ce soir on protège ton cœur.", "Il va te faire du bien."],
    ["peur", "Un qui finit bien", "mais je veux avoir peur pour eux avant", "emo-peur", b => noir(b) === 4 && env("amour")(b), "Tu vas trembler un peu, alors.", "Tu vas avoir peur pour eux."],
    ["repare", "Fais-moi pleurer", "mais répare-moi à la fin", "humeur-coeur-lourd", b => env("pleurer")(b) && guerit(b), "Je prépare les mouchoirs, et le plaid pour après.", "Il va te faire pleurer, puis te réparer."],
    ["lacher", "Peu importe la fin", "je veux ne plus pouvoir le lâcher", "humeur-energie", env("retournee", "frissons"), "Préviens tout le monde que tu n'es plus joignable.", "Tu ne vas plus pouvoir le lâcher."],
    ["detruit", "Un qui me détruit", "je veux m'en souvenir", "emo-coeur-fond", b => noir(b) === 5 || (noir(b) >= 4 && env("pleurer")(b) && !guerit(b)), "Tu l'auras voulu.", "Il va te détruire, et tu vas t'en souvenir."],
    choisis("libre", "", "D'accord, laisse-moi faire."),
  ]},
  histoire: {text: "Tu veux une histoire qui pourrait t'arriver demain, ou une histoire que tu ne vivras jamais ?", kind: "cartes", choices: [
    ["vie", "Une qui pourrait m'arriver", "j'aime me reconnaître dedans", "emo-moins-seule", b => !vrai(b) || G(/mafia|bratva|dark romance|stalker/)(b) || (b.genres || []).every(x => POLAR.test(low(x))) ? 0 : noir(b) === 5 || M(/dark academia/)(b) ? 0.5 : 1, "Toi, ce soir, tu veux y croire.", "une histoire qui pourrait t'arriver"],
    ["cache", "Une qui pourrait m'arriver", "et j'espère vraiment que non", "genre-thriller", plein(b => vrai(b) && M(POLAR)(b) && !M(/romantic suspense|romance à suspense/)(b), b => vrai(b) && G(/thriller|suspens|myst|policier|crime/)(b)), "Tu vas te méfier de tout le monde.", "une histoire qui va te faire douter de tout le monde"],
    ["fuir", "Une que je ne vivrai jamais", "avec des hommes que je devrais fuir", "genre-dark-romance", plein(b => vrai(b) && M(/mafia|bratva|dark romance|stalker/)(b), b => vrai(b) && fuir(b)), "Dans un livre, on a le droit.", "des hommes que tu devrais fuir"],
    ["monde", "Une que je ne vivrai jamais", "dans un monde qui n'existe pas", "genre-fantasy", monde, "Fais ta valise, on part loin.", "un monde qui n'existe pas"],
    ["ecroule", "Une que je ne vivrai jamais", "quand tout s'est écroulé", "decor-autre-monde", ecroule, "Prends un sac, on ne reviendra pas.", "un monde où tout s'est écroulé"],
    choisis("libre", "", "D'accord, je m'en occupe."),
  ]},
  couple: {text: "Et côté amour, tu veux un couple que tout le monde voit venir, ou un couple qui n'aurait jamais dû s'aimer ?", kind: "cartes", choices: [
    ["haine", "Ils jurent qu'ils se détestent", "et personne ne les croit", "trope-enemies-to-lovers", T(/enem|rivals|love-hate/), "Moi non plus, je ne les crois pas.", "deux personnes qui jurent se détester"],
    ["lent", "Ils mettent trois cents pages", "à se l'avouer", "trope-slow-burn", T(/slow burn|pining|^friends to lovers/), "Prépare-toi à crier sur ton livre.", "deux personnes qui mettent trois cents pages à se l'avouer"],
    ["ensemble", "Ils vivent ensemble", "et font comme si de rien n'était", "trope-found-family", T(/forced proximity|only one bed|marriage|roommates|fake|captor|captive/), "Ça ne va pas durer.", "deux personnes obligées de rester ensemble"],
    ["toujours", "Ils se connaissent", "depuis toujours", "trope-forced-proximity", T(/childhood (friend|best|sweet|crush|connection|rivals|enem)|first love|friends to lovers/), "Il était temps qu'ils ouvrent les yeux.", "deux personnes qui se connaissent depuis toujours"],
    ["interdit", "Ils n'ont pas le droit", "de s'aimer", "trope-huis-clos", T(/forbidden|secret relationship|brother|teacher|professor|student|age gap/), "Évidemment qu'ils vont craquer.", "deux personnes qui n'ont pas le droit de s'aimer"],
    ["finmal", "Ils se sont déjà aimés", "et ça s'est mal fini", "trope-second-chance", T(/second chance|exes|years apart|separated/), "Celui-là va faire mal.", "deux personnes qui se sont déjà aimées"],
    ["intrigue", "Pas d'amour ce soir", "je veux surtout l'intrigue", "genre-thriller", b => !env("amour", "brule")(b), "Alors on suit l'histoire d'abord.", ""],
    choisis("libre", "", "D'accord, je te fais la surprise."),
  ]},
  spice: {text: "Sois honnête, niveau spice, tu veux un livre que tu lis devant tout le monde, ou un livre que tu caches ?", kind: "cartes", choices: [
    ["sage", "Sage", "je veux surtout des papillons", "humeur-calin", b => spice(b) >= 0 && spice(b) <= 2, "C'est mignon, je prends.", "ça reste sage"],
    ["scenes", "Quelques scènes", "au bon moment", "emo-frissons", b => spice(b) === 3, "Au bon moment, bien sûr.", "ça chauffe un peu"],
    ["brulant", "Brûlant", "et tu ne me juges pas", "piment", b => spice(b) >= 4, "Je n'ai rien vu.", "c'est brûlant (je ne te juge pas)"],
    choisis("libre", "", "D'accord, tu verras bien."),
  ]},
  endroit: {text: "Pour le décor, tu veux un endroit qui te fait rêver, ou un endroit où tu regardes derrière toi ?", kind: "cartes", choices: [
    ["petite", "Une petite ville", "où tout le monde se connaît", "decor-campagne", G(/small town/), "La voisine sait déjà que tu arrives.", "dans une petite ville"],
    ["soleil", "Au soleil", "au bord de la mer", "decor-mer", b => G(/summer/)(b) || E(/key west|hawa|beach|port isabel|port bolivar|miami|cara[iï]bes|friday harbour/)(b), "Je prends mes lunettes de soleil.", "au soleil"],
    ["grande", "Une grande ville", "le genre où l'on rentre très tard", "decor-ville-nuit", E(/new york|chicago|los angeles|londres|paris|boston|san francisco|washington|s[ée]oul|las vegas|macao|seattle/), "On ne dort pas beaucoup, là-bas.", "dans une grande ville"],
    ["voyage", "En Italie, en Écosse ou au Japon", "je veux voyager", "decor-soleil-ete", E(/italie|sicile|naples|russie|irlande|[ée]cos|alpes|qu[ée]bec|japon|br[ée]sil|cor[ée]e|grèce|espagne/), "Tu voyages sans quitter ton plaid.", "loin de chez toi"],
    ["ecole", "Une école", "où il se passe des choses bizarres", "decor-campus", b => G(/academia|campus|high school/)(b) || E(/universit|campus|oxford/)(b), "Et personne ne va en cours.", "dans une école"],
    ["coulisses", "Dans les coulisses", "avec des sportifs ou des stars", "emo-emerveillee", G(/sport|celebrity|music/), "Tu as ton pass, suis-moi.", b => G(/sport/)(b) ? "dans les coulisses du sport" : G(/music/)(b) ? "dans les coulisses de la musique" : "dans les coulisses, avec une star"],
    ["travail", "Au travail", "là où ils devraient rester professionnels", "genre-romance-contemporaine", G(/workplace|billionaire|medical/), "Ils ne le resteront pas.", "au travail"],
    ["royaume", "Un royaume", "où tout le monde complote", "decor-chateau", b => G(/royal|court intrigue|high fantasy|fae/)(b) || E(/royaume|empire|prythian|adarlan|dominions/)(b), "Ne fais confiance à personne.", "dans un royaume où tout le monde complote"],
    choisis("libre", "", "D'accord, je t'emmène quelque part."),
  ]},
  taille: {text: "Tu as du temps devant toi ? Tu veux un livre que tu avales en un week-end, ou un livre que tu ne veux pas quitter ?", kind: "cartes", choices: [
    ["court", "Un court", "je veux le finir ce week-end", "temps-1-soiree", b => pages(b) > 0 && pages(b) <= 420, "Dimanche soir, tu seras fière de toi.", "tu peux le finir ce week-end"],
    ["gros", "Un gros", "j'aime prendre mon temps avec eux", "temps-3-a-5-jours", b => pages(b) > 420 && pages(b) <= 600, "Vous allez avoir le temps de vous attacher.", "tu as le temps de t'attacher à eux"],
    ["enorme", "Un énorme", "je ne veux jamais leur dire au revoir", "temps-1-semaine", b => pages(b) > 600, "On ne va plus te voir pendant un moment.", "tu vas rester avec eux un bon moment"],
    choisis("libre", "", "D'accord, on ne regarde pas le nombre de pages."),
  ]},
  suite: {text: "Dernière question, promis : tu veux une histoire qui se termine à la dernière page, ou une histoire qui te réclame le tome suivant ?", kind: "cartes", choices: [
    ["fin", "Une vraie fin", "je veux dormir tranquille", "emo-sourire", b => !b.saga, "Promis, aucun tome 2 caché.", "tout se termine à la dernière page"],
    ["nouvelle", "Une nouvelle saga", "je suis faible", "emo-emerveillee", b => b.saga && !b._suite && b._premier, "On l'est toutes.", "c'est le début d'une nouvelle saga"],
    ["sousmain", "Une saga dont j'ai déjà la suite", "sous la main", "decor-plaid-hiver", b => b.saga && !b._suite && b._premier && b._apres, "Tu vas pouvoir enchaîner sans attendre.", "la suite est déjà dans ta pile"],
    ["commencee", "Une saga", "que j'ai déjà commencée", "trope-second-chance", b => b._suite, "Ils se demandaient où tu étais passée.", ""],
    choisis("libre", "", "D'accord, on verra à la dernière page."),
  ]},
  // Les mangas : une carte par série. Peu de réponses et de grandes familles, pour qu'elles aillent à n'importe quelle série.
  m_suite: {text: "Tu veux retrouver des personnages que tu connais déjà, ou en rencontrer de nouveaux ?", kind: "cartes", choices: [
    ["suite", "La suite", "ils me manquent", "trope-second-chance", b => b._suite, "Toi aussi, tu leur manquais.", ""],
    ["nouveau", "Du nouveau", "présente-moi quelqu'un", "emo-moins-seule", b => !b._suite, "Installe-toi, je fais les présentations.", ""],
    choisis("libre", "", "D'accord, je regarde qui t'attend."),
  ]},
  m_mood: {text: "Tu veux un manga qui te change les idées, ou un manga qui te reste en tête ?", kind: "cartes", choices: [
    ["bouge", "Un qui bouge", "je ne veux pas m'ennuyer une seconde", "humeur-secoue-moi", mood("combats", "aventure", "sport"), "Accroche-toi à ton plaid.", "qui bouge"],
    ["touche", "Un qui me touche", "je veux m'attacher à eux", "emo-coeur-fond", mood("amour", "amitie", "famille", "pleurer"), "Tu vas avoir du mal à les quitter.", "qui va te toucher"],
    ["bien", "Un qui me fait du bien", "je veux me détendre", "humeur-calme", mood("rire", "doux", "quotidien"), "Respire, je m'occupe du reste.", "qui va te faire du bien"],
    ["frissons", "Un qui me fait frissonner", "j'aime quand c'est sombre", "emo-peur", mood("sombre", "mystere", "horreur"), "Laisse une lumière allumée, on ne sait jamais.", "qui va te faire frissonner"],
    choisis("libre", "", "D'accord, fais-moi confiance."),
  ]},
  m_univers: {text: "Et côté univers, tu veux un monde qui ressemble au tien, ou un monde où tu ne connais rien ?", kind: "cartes", choices: [
    ["notre", "Notre monde", "comme je le connais", "genre-fiction-contemporaine", univers("lycee", "quotidien"), "Alors on ne part pas loin.", "dans notre monde"],
    ["cloche", "Notre monde", "mais avec un truc qui cloche", "trope-huis-clos", univers("monstres"), "Vérifie sous ton lit, au cas où.", "dans notre monde, avec un truc qui cloche"],
    ["autre", "Un autre monde", "je veux tout découvrir", "decor-autre-monde", univers("royaume", "ninjas", "immense"), "Je prends la carte, tu prends le plaid.", "dans un autre monde"],
    ["epoque", "Une autre époque", "je veux remonter le temps", "decor-chateau", univers("royaume", "manoir", "autrefois"), "Range ton téléphone, il ne capte pas là-bas.", "à une autre époque"],
    choisis("libre", "", "D'accord, je t'emmène avec moi."),
  ]},
  m_longueur: {text: "Dernière question, promis : tu veux une série que tu finis vite, ou une série qui t'accompagne longtemps ?", kind: "cartes", choices: [
    ["courte", "Une courte", "je n'ai pas envie de m'engager", "temps-1-soiree", b => b._reste > 0 && b._reste <= 10, "Promis, rien de sérieux entre vous.", ""],
    ["longue", "Une longue", "je veux m'attacher pour de bon", "temps-3-a-5-jours", b => b._reste > 10 && b._reste <= 30, "Ils vont faire partie de la famille.", ""],
    ["infinie", "Une très longue", "je ne veux jamais qu'elle s'arrête", "temps-1-semaine", b => b._reste > 30, "On se revoit dans quelques mois.", ""],
    choisis("libre", "", "D'accord, on ne compte pas les tomes."),
  ]},
};
// Jamais un « : » ou un « ? » seul en début de ligne.
for (const question of Object.values(QUESTIONS)) question.text = question.text.replace(/ ([:?])/g, "\u00a0$1");
export const ORDRE = ["mood", "histoire", "couple", "spice", "endroit", "taille", "suite"];
export const ORDRE_MANGA = ["m_suite", "m_mood", "m_univers", "m_longueur"];
// Ce que tes réponses valent pour un livre : 1 il colle, 0,5 à moitié, 0 non. Quand sa fiche ne dit rien, on ne le punit presque pas.
export function valeur(key, ids, book) {
  const tests = QUESTIONS[key].choices.filter(c => ids.includes(c[0])).map(c => c[4]);
  if (!tests.length || tests.includes(null)) return 1;
  const best = Math.max(...tests.map(test => Number(test(book)) || 0));
  return best || (QUESTIONS[key].choices.some(c => c[4] && c[4](book)) ? 0 : 0.5);
}
// Une question est posée si au moins deux réponses différentes mènent encore à des livres différents.
const utile = (key, pool) => {
  const list = QUESTIONS[key].choices.filter(c => c[4]).map(c => pool.filter(c[4]).length).filter(Boolean);
  return list.length > 1 && !list.every(n => n === pool.length);
};
export function nextQuestion(path, pool, manga, answers = {}) {
  if (manga) return ORDRE_MANGA.find(key => !path.includes(key) && utile(key, pool)) || null;
  // « Pas d'amour ce soir » : la question sur le spice n'aurait plus de sens.
  const sansAmour = answers.couple?.length === 1 && answers.couple[0] === "intrigue";
  return ORDRE.find(key => !path.includes(key) && !(key === "spice" && sansAmour) && utile(key, pool)) || null;
}

// « Pourquoi lui ? », dit par ta copine : seulement ce qui est vrai pour ce livre, et seulement ce que tu as demandé.
const maj = text => text.charAt(0).toUpperCase() + text.slice(1);
const repond = (key, book, answers) => {
  const mine = QUESTIONS[key].choices.filter(c => c[4] && (answers[key] || []).includes(c[0])).map(c => [Number(c[4](book)) || 0, c]);
  const best = mine.filter(([value]) => value).sort((a, b) => b[0] - a[0])[0]?.[1];
  return best ? {id: best[0], texte: typeof best[6] === "function" ? best[6](book) : best[6]} : null;
};
export function copine(book, answers, short = false) {
  const dit = key => repond(key, book, answers);
  const genre = dit("histoire"), histoire = genre?.texte, couple = dit("couple"), endroit = dit("endroit")?.texte;
  const trouve = couple?.id === "intrigue"
    ? `${genre?.id === "fuir" ? `une histoire avec ${histoire}` : histoire || "une histoire"}, où l'intrigue compte plus que l'amour`
    : [histoire, couple?.texte].filter(Boolean).join(genre?.id === "fuir" ? ", et " : ", avec ");
  if (short) return trouve ? `${maj(trouve)}.` : dit("mood")?.texte || "";
  const saga = book._suite && book.saga ? `tu as déjà commencé la saga ${book.saga}` : "";
  if (!ORDRE.some(dit)) return `Tu m'as laissée choisir, alors je te donne celui-là.${saga ? ` ${maj(saga)}.` : ""}`;
  const details = [saga, dit("spice")?.texte, dit("taille")?.texte, dit("suite")?.texte].filter(Boolean);
  const suite = [endroit ? `ça se passe ${endroit}` : "", ...details].filter(Boolean).slice(0, 2).join(", et ");
  return [trouve ? `Je t'ai trouvé ${trouve}.` : "", suite ? `${maj(suite)}.` : "", dit("mood")?.texte].filter(Boolean).join(" ");
}

// La même copine pour un manga : la série, ce qu'il te fait et où, puis les tomes qui restent.
export function copineManga(serie, answers, short = false) {
  const dit = key => repond(key, serie, answers), n = serie._reste, tomes = n > 1 ? `${n} tomes` : "un seul tome", ou = serie._chapitre ? `au chapitre ${serie._chapitre}` : `au tome ${serie.volume}`;
  const effet = dit("m_mood")?.texte, lieu = dit("m_univers")?.texte, longueur = dit("m_longueur")?.id;
  const manga = [effet, lieu].filter(Boolean).join(effet && lieu ? ", " : "");
  if (short) return manga ? `${effet ? "Un manga " : ""}${effet ? manga : maj(manga)}.` : n ? `${maj(tomes)} à lire.` : "";
  const libre = !ORDRE_MANGA.some(dit);
  const debut = serie._suite
    ? libre ? `Tu m'as laissée choisir, alors tu retrouves ${serie.title} ${ou}.` : `${serie.title} t'attend ${ou}.`
    : `${libre ? "Tu m'as laissée choisir, alors je" : "Je"} te présente ${serie.title}.`;
  const fin = !n ? "" : longueur === "courte" ? (serie._suite ? `Il te reste ${tomes}, rien de sérieux entre vous.` : `Il y a ${tomes}, rien de sérieux entre vous.`)
    : longueur === "longue" ? `Tu as ${tomes} pour t'attacher à eux.`
    : longueur === "infinie" ? `Avec ${tomes}, tu n'es pas près de leur dire au revoir.`
    : serie._suite ? `Il te reste ${tomes}.` : `Il y a ${tomes} à lire.`;
  return [debut, effet ? `C'est un manga ${manga}.` : lieu ? `Ça se passe ${lieu}.` : "", fin].filter(Boolean).join(" ");
}
