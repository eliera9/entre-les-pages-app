// Les questions du quiz « Ta prochaine lecture » (refait le 22 décembre 2026) : neuf pour un roman, six pour un manga.
// Une réponse : [id, la réponse en une phrase, "", dessin (ou sceau), ce qu'elle cherche, ce que ta copine répond, morceau de « Pourquoi lui ? »
// pour un roman]. « vue » dit comment la page la montre (« cartes » ou « familles » dans quiz-cartes.js, « curseur » dans quiz-curseur.js).
// Ce qu'elle cherche rend 1 (il colle), 0,5 (à moitié) ou 0 ; null pour « Je ne sais pas ».
// Les livres reçus sont des copies préparées par questionnaire.js : _suite (série déjà commencée), _premier (tome 1),
// _apres (la suite est aussi dans la pile) et, pour un manga, _reste (tomes à lire), _sceau (shōnen, shōjo…), moods et univers.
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
// Le genre principal compte en entier, un simple sous-genre compte pour moitié.
const M = re => b => some(b.genres, re);
const plein = (principal, partiel) => b => principal(b) ? 1 : partiel(b) ? 0.5 : 0;
const MAGIE = /fantasy|romantasy|paranormal/, DARK = /dark romance|mafia|bratva|stalker/, SUSPENSE = /romantic suspense|romance à suspense/;
const magie = plein(b => M(MAGIE)(b) || E(/monde imaginaire|royaume imaginaire/)(b), G(/fantasy|romantasy|paranormal|vampir|fantasti/));
const ecroule = G(/dystop|post-apoc/);
const polar = M(/thriller|polici|enquête|mystery/);
const vrai = b => magie(b) < 1 && !ecroule(b);
/* Le décor, en grandes familles : le lieu écrit dans « Époque », l'ambiance et les genres. Des mots entiers, jamais un bout de mot
   (« aimer » n'est pas la mer, « tranche » n'est pas un ranch). Un livre peut être dans plusieurs familles. */
const mots = list => new RegExp(`(?:^|[^\\p{L}])(?:${list})(?!\\p{L})`, "u");
const ou = (...tests) => b => tests.some(test => test(b));
const EL = re => ou(E(re), b => re.test(low(b.ambiance)));
const MER = mots("plages?|(?:[a-z-]+ )?beach|[iî]les?|mer|oc[ée]an|hawa[iï]i?|key west|miami|malibu|santa barbara|newport|port [a-z]+|bretagne|camaret(?:-sur-mer)?|sausset(?:-les-pins)?|cara[iï]bes|cairns|blackpool|eastbourne|(?:[a-z]+ )?harbour|riviera|c[ôo]te d'azur|nice|cape cod|cornouailles");
const BORD = mots("plages?|oc[ée]an|mer|[iî]les?|vagues|falaises?|port|bord de l'eau|surf");
const COTE = ou(E(MER), b => BORD.test(low(b.ambiance)));
const GRANDE = mots("new york|manhattan|brooklyn|chicago|los angeles|beverly hills|londres|paris|boston|san francisco|san diego|sacramento|washington|s[ée]oul|las vegas|macao|seattle|atlanta|dallas|houston|austin|nashville|memphis|charleston|minneapolis|philadelphie|denver|portland|saint-louis|miami|orlando|ottawa|toronto|vancouver|montr[ée]al|rome|naples|milan|marseille|lyon|bordeaux|toulouse|[ée]dimbourg|dublin|berlin|madrid|barcelone|amsterdam|moscou|saint-p[ée]tersbourg|tokyo|sydney|melbourne|grandes? villes?");
const VILLE = mots("gratte-ciels?|penthouse|new-yorkais(?:es?)?|grande ville|manhattan|m[ée]tropole"), VILLAGE = mots("petites? villes?|villages?");
const VERT = mots("for[êe]ts?|montagnes?|ranch|chalets?|lacs?|cabanes?|prairies?|sommets|grands espaces"), NEIGE = mots("neiges?|enneig[ée]e?s?");
const NATURE = ou(E(mots("for[êe]ts?|montagnes?|alpes|alaska|ranch|colorado|montana|wyoming|highlands|lacs?|oregon|alberta|amazonie(?:nne)?|(?:[a-z]+ )?lakes?|campagne")), b => VERT.test(low(b.ambiance)), G(/cowboy|western/));
const CAMPUS = ou(G(/campus|university|college/), EL(mots("campus|universit[ée]s?|universitaires?")));
const ECOLE = ou(G(/academia|campus|high school|college|pensionnat|university/), EL(mots("campus|universit[ée]s?|universitaires?|pensionnat|internat|lyc[ée]e|amphis?")), E(mots("oxford|princeton|yale|harvard|[ée]cole|scolaire")));
const AILLEURS = mots("italie|sicile|naples|rome|milan|russie|moscou|irlande|dublin|[ée]cosse|[ée]cossais|[ée]dimbourg|highlands|suisses?|qu[ée]bec|canada|ottawa|toronto|vancouver|montr[ée]al|alberta|colombie-britannique|japon|tokyo|br[ée]sil|cor[ée]e|s[ée]oul|gr[èe]ce|espagne|barcelone|madrid|portugal|allemagne|berlin|londres|angleterre|royaume-uni|oxford|cambridge|surrey|cornouailles|australie|sydney|macao|chine|inde|ukraine|guyane|mexique|venezuela|cuba|cara[iï]bes|norv[èe]ge|su[èe]de|islande|afrique|maroc|[ée]gypte|europe");
const ROYAUME = ou(b => some([...(b.genres || []), ...(b.subgenres || [])].filter(x => !/urban|contemporary|vampir|paranormal/i.test(x)), /royal|court intrigue|fantasy|romantasy|fae/), E(/royaume(?!-uni)|empire|monde imaginaire/));
// La priorité de lecture écrite dans la fiche, et le temps passé depuis la sortie. Une date à venir est une erreur ou un livre pas encore
// paru : elle ne compte pas.
const priorite = nom => b => b.readingPriority === nom;
const jour = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, "0")).join("-");
const ilYa = mois => { const date = new Date(); date.setMonth(date.getMonth() - mois); return jour(date); };
const sorti = b => { const date = String(b.publicationDate || ""); return /^\d{4}/.test(date) && date <= jour(new Date()) ? date : ""; };
// Le mood et l'univers d'une série de manga (quiz-mangas.js).
const mood = (...ids) => b => ids.some(id => (b.moods || []).includes(id));
const univers = (...ids) => b => ids.some(id => (b.univers || []).includes(id));
const sceau = signe => b => b._sceau?.[1] === signe;
const pasIdee = (dit = "", dessin = "livre-question") => ["libre", "Je ne sais pas", "", dessin, null, dit];
const surprise = dit => ["libre", "Je ne sais pas, choisis pour moi", "", "livre-question", null, dit, ""];
export const QUESTIONS = {
  genre: {text: "Plutôt roman ou plutôt manga ?", kind: "pioches", choices: [
    ["roman", "Un roman", "", "", null, "", ""],
    ["manga", "Un manga", "", "", null, "", ""],
  ]},
  mood: {tete: "Côté mood", text: "Un livre doudou ou un livre qui te brise le cœur ?", kind: "vue", vue: "cartes", choices: [
    ["doux", "Un doudou, j'ai besoin de douceur", "", "lapin", plein(b => env("blottir")(b) && noir(b) <= 3 && !env("sombre", "frissons")(b), b => env("blottir")(b) && noir(b) <= 4 && !env("sombre")(b)), "Promis, ce soir on protège ton cœur.", "Il va te faire du bien."],
    ["rire", "Fais-moi rire, surtout", "", "masque", plein(b => env("rire")(b) && !polar(b) && !env("sombre")(b), env("rire")), "Attention aux fous rires dans le bus.", "Il va te faire rire."],
    ["repare", "Brise-moi le cœur, mais recolle-le après", "", "coeur-recousu", b => env("pleurer")(b) && guerit(b), "Je prépare les mouchoirs, et le plaid pour après.", "Il va te faire pleurer, puis te réparer."],
    ["brise", "Brise-moi le cœur, j'assume", "", "coeur-casse", plein(b => env("pleurer")(b) && !guerit(b), env("pleurer")), "Tu l'auras voulu.", "Il va te détruire, et tu vas t'en souvenir."],
    ["frissons", "Fais-moi peur, je laisserai la lumière allumée", "", "bougie-fantome", env("frissons"), "Tu vas trembler un peu, alors.", "Tu vas avoir peur pour eux."],
    ["retourne", "Surprends-moi, je ne veux rien voir venir", "", "livre-cadeau", env("retournee"), "Préviens tout le monde que tu n'es plus joignable.", "Tu ne vas plus pouvoir le lâcher."],
    ["dark", "Le plus sombre que tu as, je suis prête", "", "rose", plein(b => noir(b) === 5, b => noir(b) === 4 && env("sombre")(b)), "Toi, tu n'as peur de rien.", "Il est très sombre, tu es prévenue."],
    surprise("D'accord, laisse-moi faire."),
  ]},
  // Le genre, rangé en trois familles : l'amour, le suspense, la magie.
  histoire: {tete: "Ce soir", text: "Tu veux de l'amour, du suspense ou de la magie ?", kind: "vue", vue: "familles", familles: [["livre-coeur", ["amour", "dark", "suspense"]], ["cle-serrure", ["thriller"]], ["dragon-couronne", ["magie", "ecroule"]]], choices: [
    ["amour", "De l'amour", "", "", b => !vrai(b) || polar(b) || M(DARK)(b) ? 0 : G(DARK)(b) || M(SUSPENSE)(b) || M(/dark academia/)(b) || noir(b) === 5 ? 0.5 : 1, "Toi, ce soir, tu veux y croire.", "une histoire qui pourrait t'arriver"],
    ["dark", "De l'amour, version dark", "", "", b => magie(b) === 1 && !M(/dark romantasy/)(b) ? 0 : plein(M(/dark roman|mafia|bratva|stalker/), G(DARK))(b), "Dans un livre, on a le droit.", "des hommes que tu devrais fuir"],
    ["suspense", "De l'amour et du suspense", "", "", b => !vrai(b) || polar(b) ? 0 : plein(M(SUSPENSE), G(/romantic suspense|romance à suspense|mystery romance|crime romance/))(b), "Un œil sur lui, un œil sur la porte.", "de l'amour et du suspense"],
    ["thriller", "Du suspense, et personne à qui faire confiance", "", "", plein(polar, b => vrai(b) && G(/thriller|suspens|myst|policier|crime/)(b)), "Tu vas te méfier de tout le monde.", "une histoire qui va te faire douter de tout le monde"],
    ["magie", "De la magie, emmène-moi ailleurs", "", "", magie, "Fais ta valise, on part loin.", "un monde qui n'existe pas"],
    ["ecroule", "Un monde où tout s'est écroulé", "", "", ecroule, "Prends un sac, on ne reviendra pas.", "un monde où tout s'est écroulé"],
    surprise("D'accord, je m'en occupe."),
  ]},
  couple: {tete: "Avoue", text: "Quel début d'histoire te fait craquer ?", kind: "vue", vue: "cartes", choices: [
    ["haine", "Ils se détestent, enfin c'est ce qu'ils disent", "", "rose-dague", T(/enemies (to|with)|dislike to|hate to|love-hate|rivals to|academic rivals|childhood enemies/), "Moi non plus, je ne les crois pas.", "deux personnes qui jurent se détester"],
    ["amis", "Ils étaient amis, et tout change", "", "papillon", T(/friends? to (lovers|enemies)|childhood (friend|best|sweet|crush|connection)|first love|boy and girl best friends/), "Il était temps qu'ils ouvrent les yeux.", b => T(/childhood|first love/)(b) ? "deux personnes qui se connaissent depuis toujours" : "deux amis qui tombent amoureux"],
    ["coinces", "Ils sont coincés ensemble", "", "flamme", T(/forced proximity|only one bed|roommates to|captor|captive|snowed|forced to work together/), "Ça ne va pas durer.", "deux personnes obligées de rester ensemble"],
    ["faux", "Un faux couple ou un mariage forcé", "", "infini", T(/fake (dating|relationship|engagement|courtship)|(arranged|forced) marriage|marriage (of|before)/), "Ils vont très bien jouer le jeu.", b => T(/marriage/)(b) ? "deux personnes qui se marient sans s'aimer" : "un faux couple qui joue très bien le jeu"],
    ["interdit", "Ils n'ont pas le droit, et ils le savent", "", "coeur-cadenas", T(/forbidden|secret relationship|brother's best friend|best friend's (brother|sister)|(teacher|professor|teaching assistant|boss) x|x (teacher|professor|employ)|stepbrother romance|age gap/), "Évidemment qu'ils vont craquer.", "deux personnes qui n'ont pas le droit de s'aimer"],
    ["finmal", "Ils se sont déjà aimés, et ça s'est mal fini", "", "coeur-casse", T(/second chance|^exes|ex-husband|years apart|separated/), "Celui-là va faire mal.", "deux personnes qui se sont déjà aimées"],
    ["oppose", "Ils n'ont rien en commun, et pourtant", "", "planete", T(/opposites|grumpy|class difference|x ordinary|good girl|introvert/), "Et pourtant, tu les vois déjà ensemble.", "deux personnes qui n'ont rien en commun"],
    ["premier", "Il est déjà fou d'elle, elle n'a rien vu", "", "rose", T(/^he falls first/), "Elle est bien la seule.", "un homme qui tombe amoureux le premier"],
    ["intrigue", "Pas d'amour ce soir, je veux l'intrigue", "", "livre-lunettes", b => !env("amour", "brule")(b), "Alors on suit l'histoire d'abord.", ""],
    surprise("D'accord, je te fais la surprise."),
  ]},
  // Une seule réponse, choisie en faisant glisser une étoile : la flamme d'une bougie grandit avec elle.
  spice: {tete: "Promis, je ne dis rien", text: "Ça doit chauffer jusqu'où ?", kind: "vue", vue: "curseur", choices: [
    ["sage", "Sage", "", "", b => spice(b) >= 0 && spice(b) <= 2, "C'est mignon, je prends.", "ça reste sage"],
    ["scenes", "Quelques scènes, au bon moment", "", "", b => spice(b) === 3, "Au bon moment, bien sûr.", "ça chauffe un peu"],
    ["brulant", "Brûlant, et tu ne me juges pas", "", "", b => spice(b) >= 4, "Je n'ai rien vu.", "c'est brûlant (je ne te juge pas)"],
    surprise("D'accord, tu verras bien."),
  ]},
  endroit: {tete: "Ferme les yeux", text: "Tu vois quoi par la fenêtre ?", kind: "vue", vue: "cartes", choices: [
    ["mer", "La mer", "", "vague-coquillage", plein(COTE, ou(G(/summer/), E(/floride/))), "Garde-moi une place sur ta serviette.", b => COTE(b) ? "au bord de la mer" : "au soleil"],
    ["grande", "Une grande ville qui ne dort jamais", "", "immeubles-lune", ou(E(GRANDE), b => VILLE.test(low(b.ambiance))), "On ne dort pas beaucoup, là-bas.", "dans une grande ville"],
    ["petite", "Une petite ville où tout le monde se connaît", "", "maison", ou(G(/small town/), b => VILLAGE.test(low(`${b.epoque} | ${b.ambiance}`).replace("greenwich village", ""))), "La voisine sait déjà que tu arrives.", "dans une petite ville"],
    ["nature", "La nature, loin de tout", "", "boussole-montagnes", plein(NATURE, b => NEIGE.test(low(`${b.epoque} | ${b.ambiance}`).replace("comme la neige", ""))), "Il n'y a pas de réseau, et c'est parfait.", b => NATURE(b) ? "en pleine nature" : "sous la neige"],
    ["ecole", "Un campus", "", "toque", ECOLE, "Et personne ne va en cours.", b => CAMPUS(b) ? "sur un campus" : "dans une école"],
    ["coulisses", "Les coulisses, avec des sportifs ou des stars", "", "raquette-livre", G(/sport|celebrity|music|rock ?star|formule 1|motorsport|football|hockey|baseball|basket/), "Tu as ton pass, suis-moi.", b => G(/sport|formule 1|motorsport|football|hockey|baseball|basket/)(b) ? "dans les coulisses du sport" : G(/music|rock/)(b) ? "dans les coulisses de la musique" : "dans les coulisses, avec une star"],
    ["travail", "Un bureau, avec un collègue trop charmant", "", "tableau-notes", G(/workplace|office romance|billionaire|medical romance|business|boss/), "La réunion va être longue.", "au travail"],
    ["royaume", "Un royaume où je ne fais confiance à personne", "", "chateau-lune", ROYAUME, "Pas même au prince.", "dans un royaume où tout le monde complote"],
    ["voyage", "Un autre pays, ma valise est prête", "", "globe-lettre", E(AILLEURS), "Tu voyages sans quitter ton plaid.", "loin de chez toi"],
    surprise("D'accord, je t'emmène quelque part."),
  ]},
  taille: {tete: "Côté pages", text: "Plutôt petit livre ou plutôt gros pavé ?", kind: "vue", vue: "cartes", choices: [
    ["court", "Un petit, je veux le finir ce week-end", "", "tasse-livre", b => pages(b) > 0 && pages(b) <= 420, "Un café, un plaid, et c'est plié.", "tu peux le finir ce week-end"],
    ["gros", "Un gros, j'aime prendre mon temps", "", "livres-bougie", b => pages(b) > 420 && pages(b) <= 600, "Un chapitre tous les soirs. Ou trois.", "tu as le temps de t'attacher à eux"],
    ["enorme", "Un énorme, je ne veux pas les quitter", "", "pile-livres", b => pages(b) > 600, "On ne va plus te voir pendant un moment.", "tu vas rester avec eux un bon moment"],
    surprise("D'accord, on ne regarde pas le nombre de pages."),
  ]},
  suite: {tete: "Parlons engagement", text: "Un seul livre ou toute une saga ?", kind: "vue", vue: "cartes", choices: [
    ["fin", "Un seul, je veux dormir tranquille", "", "livre-ruban-lune", b => !b.saga, "Promis, aucun tome 2 caché.", "tout se termine à la dernière page"],
    ["nouvelle", "Une nouvelle saga, je suis faible", "", "livre-ruban-coeur", b => b.saga && !b._suite && b._premier, "On l'est toutes.", "c'est le début d'une nouvelle saga"],
    ["sousmain", "Une saga, et la suite est déjà chez moi", "", "gros-livre-coeur", b => b.saga && !b._suite && b._premier && b._apres, "Tu vas pouvoir enchaîner sans attendre.", "la suite est déjà dans ta pile"],
    ["commencee", "Une saga commencée, ils m'attendent", "", "livre-enveloppe", b => b._suite, "Ils se demandaient où tu étais passée.", ""],
    surprise("D'accord, on verra à la dernière page."),
  ]},
  priorite: {tete: "Dans ta pile", text: "Une priorité ou un livre gardé pour plus tard ?", kind: "vue", vue: "cartes", choices: [
    ["premier", "Une priorité, il passe devant tout le monde", "", "carnet-plume", priorite("En premier"), "Les autres attendront.", "il est en tête de ta pile"],
    ["bientot", "Un que je voulais lire bientôt", "", "montre-gousset", priorite("Bientôt"), "Bientôt, c'est ce soir.", "tu voulais le lire bientôt"],
    ["tard", "Un que je gardais pour plus tard", "", "gros-livre-cadenas", priorite("Plus tard"), "Plus tard, c'est maintenant.", "tu le gardais pour plus tard"],
    surprise("D'accord, je regarde qui lève la main."),
  ]},
  sortie: {tete: "Côté sortie", text: "Tu suis l'actu ou tu rattrapes ton retard ?", kind: "vue", vue: "familles", familles: [["avion-papier", ["neuf"]], ["sablier", ["recent"]], ["escargot-fleuri", ["ancien"]]], choices: [
    ["neuf", "Je suis l'actu, il\u00a0vient de sortir", "", "", b => sorti(b) >= ilYa(6), "Toujours à la page, toi.", "il vient de sortir"],
    ["recent", "Je suis presque à jour", "", "", b => sorti(b) >= ilYa(24) && sorti(b) < ilYa(6), "Personne ne verra la différence.", "il n'est pas sorti depuis longtemps"],
    ["ancien", "Je rattrape mon retard", "", "", b => sorti(b) !== "" && sorti(b) < ilYa(24), "Il n'est jamais trop tard.", "il est sorti depuis un moment"],
    surprise("D'accord, on ne regarde pas la date."),
  ]},
  // Les mangas (refaits du 30 décembre 2026 au 1er janvier 2027) : une carte par série. Peu de réponses et de grandes familles, pour qu'elles
  // aillent à n'importe quelle série. Sans phrase de la copine, une réponse cochée garde ses mots.
  m_suite: {tete: "Je ne juge pas", text: "Tu finis ce que tu as commencé ou tu craques pour une nouvelle ?", kind: "vue", vue: "cartes", choices: [
    ["suite", "Je finis, promis", "", "tasse-livre", b => b._suite, "J'attends de voir."],
    ["nouveau", "Je craque, ma volonté m'a\u00a0quittée", "", "livre-cadeau", b => !b._suite, "On ne va pas la rappeler."],
    surprise("Quelle confiance. J'en profite."),
  ]},
  m_mood: {tete: "Ton cœur, ce soir", text: "On le câline,\u00a0on\u00a0le\u00a0secoue ou\u00a0on\u00a0le\u00a0terrifie ?", kind: "vue", vue: "cartes", choices: [
    ["bien", "Câline-le, il ne supportera rien d'autre", "", "lapin", mood("doux", "rire", "quotidien"), "On va y aller doucement, alors."],
    ["bouge", "Secoue-le, je veux de l'action", "", "rose-dague", mood("combats", "aventure", "sport"), "Ça va voler dans tous les sens."],
    ["fond", "Fais-le fondre, je veux m'attacher", "", "tasse-coeur", mood("amour", "amitie", "famille"), "Trop tard, tu\u00a0les\u00a0aimes\u00a0déjà."],
    ["brise", "Brise-le, j'ai déjà sorti les mouchoirs", "", "coeur-casse", mood("pleurer"), "Tu aimes souffrir, je respecte."],
    ["frissons", "Terrifie-le, je veux du sombre", "", "bougie-fantome", mood("sombre", "mystere", "horreur"), "Laisse une lumière allumée, on\u00a0ne\u00a0sait\u00a0jamais."],
    pasIdee("D'accord, fais-moi confiance."),
  ]},
  m_univers: {tete: "Plan d'évasion", text: "On change de rue, de\u00a0monde ou\u00a0de\u00a0siècle ?", kind: "vue", vue: "cartes", choices: [
    ["notre", "Ici, je reste dans notre\u00a0monde", "", "maison", univers("lycee", "quotidien"), "Alors on ne part pas loin."],
    ["cloche", "Ici, mais prévois des\u00a0monstres", "", "porte-entrouverte", univers("monstres"), "Vérifie sous ton lit, au\u00a0cas\u00a0où."],
    ["autre", "Ailleurs, je veux tout découvrir", "", "carte-boussole", univers("royaume", "ninjas", "immense"), "Je\u00a0prends\u00a0la\u00a0carte, tu\u00a0prends\u00a0le\u00a0plaid."],
    ["epoque", "Autrefois, je veux remonter le\u00a0temps", "", "montre-gousset", univers("royaume", "manoir", "autrefois"), "Ne change\u00a0rien, on\u00a0a\u00a0besoin du\u00a0présent."],
    pasIdee("D'accord, je t'emmène avec\u00a0moi."),
  ]},
  m_longueur: {tete: "Sois réaliste", text: "Une série que tu\u00a0finis ou\u00a0une\u00a0série\u00a0qui\u00a0te\u00a0finit ?", kind: "vue", vue: "cartes", choices: [
    ["courte", "Une que je\u00a0finis, dix tomes au\u00a0maximum", "", "livre-ruban", b => b._reste > 0 && b._reste <= 10, "Promis, rien\u00a0de\u00a0sérieux entre\u00a0vous."],
    ["longue", "Entre les\u00a0deux, je reste raisonnable", "", "livres-bougie", b => b._reste > 10 && b._reste <= 30, "Raisonnable,\u00a0toi\u00a0? D'accord."],
    ["infinie", "Une qui me\u00a0finit, je veux des\u00a0dizaines de\u00a0tomes", "", "pile-livres", b => b._reste > 30, "Dis au\u00a0revoir à\u00a0tes\u00a0week-ends."],
    pasIdee("Je\u00a0compte, tu\u00a0lis."),
  ]},
  // Le genre, au sceau de la fiche manga.
  m_type: {tete: "Choisis ton camp", text: "Shōnen, shōjo, seinen\u00a0ou\u00a0manhwa ?", kind: "vue", vue: "cartes", sceaux: true, choices: [
    ["shonen", "Shōnen, des combats et\u00a0des\u00a0copains", "", "少年", sceau("少年"), "Et un héros qui mange pour\u00a0dix."],
    ["shojo", "Shōjo, je veux rougir à\u00a0chaque\u00a0page", "", "少女", sceau("少女"), "Tu vas crier « embrasse-la » toute\u00a0seule."],
    ["seinen", "Seinen, du plus adulte", "", "青年", sceau("青年"), "Personne n'en sort indemne, toi\u00a0non\u00a0plus."],
    ["manhwa", "Manhwa, direction la\u00a0Corée", "", "만화", sceau("만화"), ""],
    ["josei", "Josei, des histoires de\u00a0femmes\u00a0adultes", "", "女性", sceau("女性"), ""],
    ["manhua", "Manhua, direction la\u00a0Chine", "", "漫画", sceau("漫画"), ""],
    ["bl", "Boys' love, deux garçons qui\u00a0s'aiment", "", "BL", sceau("BL"), ""],
    ["yuri", "Yuri, deux filles qui\u00a0s'aiment", "", "百合", sceau("百合"), ""],
    ["kodomo", "Kodomo, tout mignon", "", "子供", sceau("子供"), ""],
    pasIdee("", "?"),
  ]},
  m_priorite: {tete: "Dans ta pile", text: "La chouchoute ou\u00a0celle que\u00a0tu ignores depuis\u00a0des\u00a0mois ?", kind: "vue", vue: "cartes", choices: [
    ["premier", "La\u00a0chouchoute, elle passe devant", "", "gros-livre-coeur", priorite("En premier"), ""],
    ["bientot", "Celle à\u00a0qui je\u00a0dis « bientôt » depuis\u00a0trop\u00a0longtemps", "", "sablier", priorite("Bientôt"), ""],
    ["tard", "Celle que\u00a0j'ignore, je\u00a0lui\u00a0dois des\u00a0excuses", "", "livre-enveloppe", priorite("Plus tard"), ""],
    pasIdee(),
  ]},
};
// Jamais un « : » ou un « ? » seul en début de ligne.
for (const question of Object.values(QUESTIONS)) question.text = question.text.replace(/ ([:?])/g, "\u00a0$1");
export const ORDRE = ["mood", "histoire", "couple", "spice", "endroit", "taille", "suite", "priorite", "sortie"];
export const ORDRE_MANGA = ["m_suite", "m_mood", "m_univers", "m_longueur", "m_type", "m_priorite"];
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
    ? `${genre?.id === "dark" ? `une histoire avec ${histoire}` : genre?.id === "suspense" ? "une histoire de suspense" : histoire || "une histoire"}, où l'intrigue compte plus que l'amour`
    : [histoire, couple?.texte].filter(Boolean).join(genre?.id === "dark" ? ", et " : ", avec ");
  if (short) return trouve ? `${maj(trouve)}.` : dit("mood")?.texte || "";
  const saga = book._suite && book.saga ? `tu as déjà commencé la saga ${book.saga}` : "";
  if (!ORDRE.some(dit)) return `Tu m'as laissée choisir, alors je te donne celui-là.${saga ? ` ${maj(saga)}.` : ""}`;
  const details = [saga, dit("spice")?.texte, dit("taille")?.texte, dit("suite")?.texte, dit("priorite")?.texte, dit("sortie")?.texte].filter(Boolean);
  const suite = [endroit ? `ça se passe ${endroit}` : "", ...details].filter(Boolean).slice(0, 2).join(", et ");
  return [trouve ? `Je t'ai trouvé ${trouve}.` : "", suite ? `${maj(suite)}.` : "", dit("mood")?.texte].filter(Boolean).join(" ");
}
