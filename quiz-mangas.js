// Les mangas du quiz « Ta prochaine lecture » : une carte par série, avec le prochain tome à lire.
// Le mood et l'univers d'une série sont rangés avec elle (mangaSeries). Quand ils manquent, l'app les demande
// une fois à la fonction « mangas » (genres et mots-clés de MangaUpdates).
import {chapterOf, isManga, isScanChapter, isSoloWebtoon, mangaContext, saveSeries, sealOf, seriesData, seriesKey, seriesName} from "./manga-serie.js?v=voix-1";

const list = value => Array.isArray(value) ? value : value ? [value] : [];
const isRead = book => book.status === "Terminé" || book.status === "Lu";
const volumeOf = book => Number(String(book.volume ?? "").replace(",", ".")) || 0;

// La série vue par le quiz : le tome à ouvrir garde sa fiche dans _livre.
function card(book, ctx) {
  const data = ctx?.data || {};
  const read = ctx ? ctx.read.length : 0;
  const owned = ctx ? ctx.numbered.filter(tome => !isRead(tome)).length : 0;
  return {
    ...book,
    title: data.name || ctx?.name || book.title,
    summary: String(data.summary || "").trim() || book.summary || "",
    moods: list(data.moods), univers: list(data.univers),
    _livre: book, _manga: true, _serie: ctx?.name || "",
    _chapitre: isScanChapter(book) ? chapterOf(book) : 0,
    _suite: Boolean(ctx && (read || ctx.chapters.some(isRead))),
    _reste: ctx?.numbered.length ? Math.max(ctx.total - read, owned) : 0,
    // Une série qu'elle lit seulement en chapitres : ceux qu'il reste.
    _chapitres: ctx && !ctx.numbered.length ? ctx.chapters.filter(chapter => !isRead(chapter)).length : 0,
    // Shōnen, shōjo, seinen… : [son nom, le sceau de sa fiche].
    _sceau: ctx ? ctx.seal : [...list(book.genres), ...list(book.subgenres)].map(sealOf).find(Boolean) || null,
  };
}

export function mangaCards(books) {
  const cards = new Map();
  for (const book of books) {
    if (book.status !== "À lire" || !isManga(book)) continue;
    const name = seriesName(book);
    if (!name) { if (isSoloWebtoon(book)) cards.set(book.id, card(book, null)); continue; }
    const key = seriesKey(name);
    if (cards.has(key)) continue;
    const ctx = mangaContext(book, books);
    cards.set(key, null);
    // Un tome est déjà en cours : la série n'est pas une prochaine lecture.
    if (!ctx || ctx.volumes.some(tome => tome.status === "En cours")) continue;
    const next = ctx.numbered.find(tome => tome.status === "À lire") || ctx.chapters.find(chapter => chapter.status === "À lire") || ctx.extras.find(extra => extra.status === "À lire");
    if (!next) continue;
    // Le tome d'avant n'est ni lu ni dans la pile : la série attend qu'il soit ajouté.
    const last = Math.max(0, ...ctx.read.map(volumeOf));
    if (ctx.numbered.includes(next) && volumeOf(next) > last + 1.5) continue;
    cards.set(key, card(next, ctx));
  }
  return [...cards.values()].filter(Boolean);
}

// Ce qu'il y a dans la pile : les romans un par un, les mangas par série.
export function pileCompte(books) {
  const series = new Set();
  let romans = 0;
  for (const book of books) {
    if (book.status !== "À lire") continue;
    if (!isManga(book)) { romans += 1; continue; }
    const name = seriesName(book);
    series.add(name ? seriesKey(name) : book.id);
  }
  return {romans, mangas: series.size};
}

/* ---------- Le mood et l'univers, d'après les genres de la série ---------- */
export function deduce(genres = [], words = []) {
  const has = (...names) => names.some(name => genres.includes(name));
  const says = re => words.some(word => re.test(word));
  const moods = [
    [has("Action", "Martial Arts"), "combats"], [has("Adventure"), "aventure"], [has("Sports"), "sport"],
    [has("Romance"), "amour"], [says(/friendship|non-romantic relationship|teamwork|banding together/i), "amitie"], [says(/^family$|family drama|siblings?\b/i), "famille"],
    [has("Tragedy"), "pleurer"], [has("Comedy"), "rire"], [has("Slice of Life"), "quotidien"],
    [has("Horror"), "horreur"], [has("Mystery"), "mystere"], [has("Psychological"), "sombre"],
  ].filter(([yes]) => yes).map(([, id]) => id);
  const odd = has("Fantasy", "Supernatural", "Sci-fi"), school = has("School Life");
  const ours = school || says(/^(modern era|21st century)$/i) || !has("Fantasy");
  const univers = [];
  if (odd) univers.push(ours ? "monstres" : says(/^ninja/i) ? "ninjas" : says(/^(royalty|princess|prince|kingdom)/i) ? "royaume" : "immense");
  if (has("Historical")) univers.push("autrefois");
  if (!odd && !has("Historical")) univers.push(school ? "lycee" : "quotidien");
  return genres.length ? {moods, univers} : {moods: [], univers: []};
}

// Même auteur, quel que soit l'ordre du nom et du prénom : deux séries portent parfois le même titre.
const letters = value => String(value || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^a-z]+/).filter(part => part.length > 1);
const sameAuthor = (author, others) => !letters(author).length || !others.length || others.some(other => letters(author).some(part => letters(other).includes(part)));

const asked = new Set();
// Les séries de la pile qui n'ont encore ni mood ni univers : dix au plus par ouverture, jamais deux fois la même.
export async function fillMoods(books, signal) {
  const db = typeof compteLecture !== "undefined" ? compteLecture.db : null;
  if (!db || !navigator.onLine) return;
  const missing = mangaCards(books()).filter(serie => serie._serie && !serie.moods.length && !serie.univers.length && !asked.has(seriesKey(serie._serie))).slice(0, 10);
  for (const serie of missing) {
    if (signal?.aborted) return;
    const wait = new Promise((_, fail) => setTimeout(() => fail(new Error("timeout")), 15000));
    const {data, error} = await Promise.race([db.functions.invoke("mangas", {body: {action: "serie", params: {title: serie._serie}}}), wait]).catch(cause => ({error: cause}));
    if (error || data?.failed) return; // le serveur ne répond pas : rien n'est écrit, nouvel essai à la prochaine ouverture
    asked.add(seriesKey(serie._serie));
    const found = data?.mangaupdates;
    if (!found?.genres?.length || !sameAuthor(serie.author, found.authors || [])) continue;
    const now = seriesData(serie._serie);
    if (!list(now.moods).length && !list(now.univers).length) saveSeries(now.name || serie._serie, deduce(found.genres, found.words || []));
  }
}
