const prefix = "entre-les-pages-shell-" + self.registration.scope + "-";
const version = prefix + "c033e8fa40de9d23";
const files = ["add-book.css","add-book.js","annee-dessins.js","annee-histoire.css","annee-histoire.js","annee-lecture.js","annee-polices.css","annotation-pdf.js","annotation-recap.css","annotation-recap.js","app.css","app.js","app.webmanifest","art/add-book/closed.png","art/add-book/cours.png","art/add-book/fin-avis.png","art/add-book/fin-dates.png","art/add-book/fin-note.png","art/add-book/fin-resume.png","art/add-book/lu.png","art/add-book/open.png","art/add-book/pal-etoile.webp","art/add-book/pile.png","art/add-book/reader.png","art/add-book/star-dark-empty.png","art/add-book/star-dark-full.png","art/add-book/star-dark-half.png","art/add-book/star-light-empty.png","art/add-book/star-light-full.png","art/add-book/star-light-half.png","art/book-detail/book.png","art/book-detail/note.png","art/carnet-etoile.webp","art/catalogue-illustrations.png","art/collections-line-art-supplementaire.webp","art/collections-line-art.webp","art/creation-dossier.webp","art/de-lectures.png","art/dossier-favorites.png","art/dossier-new.png","art/dossier-reread.png","art/dossier-sagas.png","art/dossier-short.png","art/dossiers-lineart.webp","art/etoile-entete.png","art/liseuse-ajout.webp","art/liste-livres-vignette.png","art/livre-et-coeur.png","art/livre-imprime.webp","art/livre-titre.png","art/loupe-recherche.png","art/ornement-filets.png","art/ornement-livre-etoiles.png","art/pal-decors/autre-monde.webp","art/pal-decors/campagne.webp","art/pal-decors/campus.webp","art/pal-decors/chateau.webp","art/pal-decors/ete.webp","art/pal-decors/foret-ancienne.webp","art/pal-decors/hiver.webp","art/pal-decors/manoir.webp","art/pal-decors/mer.webp","art/pal-decors/petite-ville.webp","art/pal-decors/ville-autrefois.webp","art/pal-decors/ville-nuit.webp","art/questionnaire/de.webp","art/questionnaire/decor-autre-monde.webp","art/questionnaire/decor-campagne.webp","art/questionnaire/decor-campus.webp","art/questionnaire/decor-chateau.webp","art/questionnaire/decor-mer.webp","art/questionnaire/decor-plaid-hiver.webp","art/questionnaire/decor-soleil-ete.webp","art/questionnaire/decor-ville-nuit.webp","art/questionnaire/emo-coeur-fond.webp","art/questionnaire/emo-emerveillee.webp","art/questionnaire/emo-frissons.webp","art/questionnaire/emo-moins-seule.webp","art/questionnaire/emo-peur.webp","art/questionnaire/emo-pleurer.webp","art/questionnaire/emo-rire.webp","art/questionnaire/emo-sourire.webp","art/questionnaire/genre-dark-romance.webp","art/questionnaire/genre-fantasy.webp","art/questionnaire/genre-fiction-contemporaine.webp","art/questionnaire/genre-romance-contemporaine.webp","art/questionnaire/genre-romantasy.webp","art/questionnaire/genre-thriller.webp","art/questionnaire/humeur-calin.webp","art/questionnaire/humeur-calme.webp","art/questionnaire/humeur-coeur-lourd.webp","art/questionnaire/humeur-energie.webp","art/questionnaire/humeur-secoue-moi.webp","art/questionnaire/je-ne-sais-pas.webp","art/questionnaire/noirceur-dark.webp","art/questionnaire/noirceur-doux-amer.webp","art/questionnaire/noirceur-feel-good.webp","art/questionnaire/piment.webp","art/questionnaire/surprends-moi.webp","art/questionnaire/temps-1-semaine.webp","art/questionnaire/temps-1-soiree.webp","art/questionnaire/temps-3-a-5-jours.webp","art/questionnaire/trope-enemies-to-lovers.webp","art/questionnaire/trope-forced-proximity.webp","art/questionnaire/trope-found-family.webp","art/questionnaire/trope-grumpy-sunshine.webp","art/questionnaire/trope-huis-clos.webp","art/questionnaire/trope-second-chance.webp","art/questionnaire/trope-slow-burn.webp","art/rappel/rappel-tome-nuit.webp","art/rappel/rappel-tome.webp","art/rayon-etoile.png","art/reading-feelings/coeur-fond.webp","art/reading-feelings/depaysage.webp","art/reading-feelings/frissons.webp","art/reading-feelings/pleurer.webp","art/reading-feelings/reconnaitre.webp","art/reading-feelings/revoltee.webp","art/reading-feelings/rire.webp","art/reading-feelings/songeuse.webp","art/reading-feelings/sourire.webp","art/reading-feelings/surprise.webp","art/reading-moods/angoissante.webp","art/reading-moods/emerveille.webp","art/reading-moods/energie.webp","art/reading-moods/epique.webp","art/reading-moods/glacante.webp","art/reading-moods/melancolie.webp","art/reading-moods/reconfort.webp","art/reading-moods/romantique.webp","art/reading-moods/sensuelle.webp","art/reading-moods/tension.webp","art/reading-sheet/book-night.webp","art/reading-sheet/book.webp","art/reading-sheet/follow.webp","art/reading-sheet/ink-night.webp","art/reading-sheet/ink.webp","art/reading-sheet/mood-0.webp","art/reading-sheet/mood-1.webp","art/reading-sheet/mood-2.webp","art/reading-sheet/mood-3.webp","art/reading-sheet/mood-4.webp","art/reading-sheet/mood-5.webp","art/reading-sheet/mood-6.webp","art/reading-sheet/mood-7.webp","art/reading-sheet/mood-8.webp","art/reading-sheet/mood-9.webp","art/reading-sheet/recommend.webp","art/reading-sheet/saga.webp","art/signature-ma.png","bibliotheque-supabase.js","book-detail.css","book-detail.js","book-document.js","book-folders.css","book-folders.js","book-metadata.js","book-scan.js","book-tags.js","catalogue-engine.js","catalogue.css","compte.css","compte.js","copie-secours.js","cover-thumbs.js","decouverte.css","decouverte.js","drive-ajout.css","drive-ajout.js","etiquettes.css","etiquettes.js","fonts/alegreya-LICENSE.txt","fonts/alegreya.woff","fonts/baskervville.woff2","fonts/cormorant-garamond.woff2","fonts/dm-sans-LICENSE.txt","fonts/dm-sans.woff","fonts/instrument-latin-ext.woff2","fonts/instrument.woff2","fonts/italianno-catalogue.woff2","fonts/italianno-fiche-LICENSE.txt","fonts/italianno-fiche.ttf","fonts/italianno-initial-m.ttf","fonts/pal-typewriter.woff","fonts/playfair-LICENSE.txt","fonts/playfair.woff","fonts/sceaux-jp.woff2","fonts/source-sans.woff2","icone-onglet-auteurs.png","icone-onglet-manquants.png","icone-onglet-sorties.png","icone-onglet-tout.png","icone-recherche-sorties.png","icone-retires.png","icons/android-maskable.png","icons/app-192.png","icons/app-512.png","icons/apple-touch-icon.png","index.html","library-sync.js","manga-ajout.css","manga-ajout.js","manga-serie.css","manga-serie.js","mobile-surface.css","mobile-surface.js","pal-identity.css","pal-identity.js","promesse-form.js","promesse.js","questionnaire.css","questionnaire.js","rar-worker.js","reader-edition.js","reader-pagination.js","reader-webtoon.css","reader-webtoon.js","reader.css","reader.js","reading-balances.css","reading-balances.js","reading-journal.css","reading-journal.js","reading-sheet-tablet.css","reading-sheet-tablet.js","reading-status.js","reglages.css","reglages.js","sans-fichier.css","sans-fichier.js","storage.js","succes-engine.js","succes.css","succes.js","tome-recap.css","tome-recap.js","veille-parutions.js","vendor/LUCIDE-LICENSE","vendor/PDF-FONTKIT-LICENSE","vendor/PDF-LIB-LICENSE","vendor/PDFJS-LICENSE","vendor/SUPABASE-LICENSE","vendor/UNRAR-LICENSE","vendor/ZIPJS-LICENSE","vendor/lucide.min.js","vendor/pdf-fontkit.min.js","vendor/pdf-lib.min.js","vendor/pdf.min.mjs","vendor/pdf.worker.min.mjs","vendor/supabase-2.119.1.js","vendor/unrar.min.mjs","vendor/unrar.wasm","vendor/zip-reader.min.js"];

const urls = files.map(path => new URL(path,self.registration.scope).href);
const index = new URL('index.html',self.registration.scope).href;
// Réseau d'abord. Si une page ne reçoit rien du réseau en 3 secondes, elle s'ouvre depuis le cache,
// et ses fichiers viennent ensuite du cache aussi, pour ne pas mélanger deux versions de l'app.
const patience = 3000;
const fromCache = new Set();
const cached = async path => (await caches.open(version)).match(path);
function remember(clientId) {
  fromCache.add(clientId);
  if (fromCache.size > 100) fromCache.delete(fromCache.values().next().value);
}
async function openPage(request,path,clientId) {
  const network = fetch(request);
  network.catch(() => {});
  const response = await Promise.race([network,new Promise(resolve => setTimeout(resolve,patience))]).catch(() => undefined);
  if (response) {
    // Même page que celle gardée sur l'appareil : ses fichiers y sont déjà, inutile de les redemander un par un.
    if (clientId && response.ok) {
      const kept = await cached(path);
      if (kept && await kept.text() === await response.clone().text()) remember(clientId);
    }
    return response;
  }
  const copy = await cached(path);
  if (!copy) return network;
  if (clientId) remember(clientId);
  return copy;
}
async function openFile(request,path,clientId) {
  if (clientId && fromCache.has(clientId)) return (await cached(path)) || fetch(request);
  return fetch(request).catch(() => cached(path));
}
self.addEventListener('install',event => event.waitUntil((async () => {
  const cache = await caches.open(version);
  await cache.addAll(urls.map(url => new Request(url,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event => event.waitUntil((async () => {
  const keys = await caches.keys();
  for (const key of keys) if (key.startsWith(prefix) && key !== version) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== location.origin || request.method !== 'GET') return;
  url.search = '';
  const path = request.mode === 'navigate' && url.href === self.registration.scope ? index : url.href;
  if (path === new URL('app.webmanifest', self.registration.scope).href) {
    event.respondWith(fetch(request, {cache: 'no-cache'}).catch(async () => (await caches.open(version)).match(path)));
    return;
  }
  if (urls.includes(path)) event.respondWith(request.mode === 'navigate'
    ? openPage(request,path,event.resultingClientId)
    : openFile(request,path,event.clientId));
});
