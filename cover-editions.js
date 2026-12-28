// Toutes les couvertures d'un roman, édition par édition (demande de la lectrice, 28 déc.).
// Apple Books, BnF et Open Library répondent directement à l'appareil : rien ne passe par le serveur de l'app.
const clean = (value, limit = 300) => String(value ?? '').replace(/\p{Cf}/gu, '').replace(/\s+/g, ' ').trim().slice(0, limit);
export const plain = value => clean(value).normalize('NFKD').replace(/\p{M}/gu, '').replace(/œ/gi, 'oe').replace(/æ/gi, 'ae')
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const isbn13 = value => {
  const code = String(value ?? '').replace(/[^\dX]/gi, '');
  return /^97[89]\d{10}$/.test(code) ? code : '';
};
const volumeIn = value => {
  const found = plain(value).match(/\b(?:tome|livre|book|vol(?:ume)?|band|libro|t(?=\d)|livro|part|episode)\s*0*(\d+)\b/);
  return found ? Number(found[1]) : null;
};
const bundle = /\b(?:coffret|integrale?|box ?set|boxed|collection set|complete (?:series|collection)|\d+ (?:books?|livres?|tomes?|volumes?)|books? \d+ (?:a|to|et|and|\d+)|tomes? \d+ (?:a|et) \d+|bundle|sampler|extrait|guide|summary|resume de|coloring|coloriage|journal|calendrier|calendar)\b/;
const noise = new Set(('a an the le la les l un une de des du d of and et en tome livre book vol volume roman romance dark novel edition editions '
  + 'version francaise francais french english poche broche relie collector special speciale limited limitee deluxe exclusive hardcover paperback ebook '
  + 'numerique nouvelle new saison serie series saga t vf anniversary adult the integral').split(' '));

const tongues = {
  fr: 'le la les des une est dans pour qui que avec sur pas elle mais son sa ses au ce plus'.split(' '),
  en: 'the and of to in is with for her his that he she it on but was they'.split(' '),
  de: 'der die das und ist nicht ein eine mit sich auf den von zu sie er dem'.split(' '),
  es: 'el los las una que con para por su del se y pero como mas ella'.split(' '),
  it: 'il di che non una per con sono della lo gli piu ma suo nel anche'.split(' '),
  pt: 'o os uma que com para nao seu sua ele ela mais do da em um'.split(' '),
  nl: 'de het een en van ik zijn niet dat met voor haar hij maar op te'.split(' '),
  pl: 'nie sie na jest ze do to jak ale jego jej przez co z w i'.split(' '),
};
export function languageOf(value) {
  const words = plain(value).split(' ');
  if (words.length < 12) return '';
  const scores = Object.entries(tongues).map(([code, list]) => [code, words.filter(word => list.includes(word)).length]).sort((a, b) => b[1] - a[1]);
  return scores[0][1] >= 4 && scores[0][1] > scores[1][1] ? scores[0][0] : '';
}
const areas = [['97910', 'fr'], ['9782', 'fr'], ['9780', 'en'], ['9781', 'en'], ['9798', 'en'], ['9783', 'de'], ['97884', 'es'], ['97913', 'es'], ['97888', 'it'], ['97912', 'it'],
  ['97883', 'pl'], ['97887', 'da'], ['97890', 'nl'], ['97885', 'pt'], ['97865', 'pt'], ['978972', 'pt'], ['978989', 'pt'], ['97880', 'cs'], ['97882', 'no'], ['97891', 'sv'], ['978951', 'fi'], ['978952', 'fi'],
  ['978963', 'hu'], ['978615', 'hu'], ['978606', 'ro'], ['978973', 'ro'], ['978607', 'es'], ['978950', 'es'], ['978987', 'es'], ['978605', 'tr'], ['978975', 'tr'], ['978625', 'tr'], ['9785', 'ru'], ['978617', 'uk'], ['978966', 'uk'], ['9787', 'zh'], ['9784', 'ja'], ['97889', 'ko'], ['97911', 'ko'], ['978960', 'el'], ['978618', 'el'], ['978954', 'bg'], ['978619', 'bg'], ['97886', 'sr'], ['978953', 'hr']];
const languageOfIsbn = code => areas.find(([start]) => code.startsWith(start))?.[1] || '';
const libraryCodes = {fre: 'fr', eng: 'en', ger: 'de', spa: 'es', ita: 'it', por: 'pt', dut: 'nl', pol: 'pl', dan: 'da', cze: 'cs', nor: 'no', swe: 'sv', fin: 'fi', hun: 'hu', rum: 'ro', tur: 'tr', rus: 'ru', ukr: 'uk', chi: 'zh', jpn: 'ja', kor: 'ko', gre: 'el', bul: 'bg', srp: 'sr', hrv: 'hr'};
export const languageNames = {fr: 'Français', en: 'Anglais', de: 'Allemand', es: 'Espagnol', it: 'Italien', pt: 'Portugais', nl: 'Néerlandais', pl: 'Polonais', da: 'Danois', cs: 'Tchèque', no: 'Norvégien', sv: 'Suédois', fi: 'Finnois', hu: 'Hongrois', ro: 'Roumain', tr: 'Turc', ru: 'Russe', uk: 'Ukrainien', zh: 'Chinois', ja: 'Japonais', ko: 'Coréen', el: 'Grec', bg: 'Bulgare', sr: 'Serbe', hr: 'Croate'};

// Le livre cherché : son titre sans la saga ni le tome, le nom de l'autrice, son numéro de tome.
export function wanted(book) {
  const series = plain(book.series || book.saga);
  // Une précision entre parenthèses n'est pas reprise par les catalogues.
  const named = clean(book.title).replace(/\s+[([][^)\]]*[)\]]/g, '').trim() || clean(book.title);
  const bare = plain(named).replace(/\b(?:tome|livre|book|volume|vol|t)\s*\d+\b/g, ' ').replace(/\s+/g, ' ').trim();
  const title = series && bare !== series && bare.startsWith(series + ' ') ? bare.slice(series.length).trim() : bare;
  const number = Number(String(book.volume ?? '').replace(',', '.').match(/\d+(?:\.\d+)?/)?.[0]);
  const authors = String(book.author || '').split(/\s*(?:,|&|;|\bet\b)\s*/).map(plain).filter(Boolean);
  return {title: title || bare, series, volume: Number.isFinite(number) && number > 0 ? number : volumeIn(book.title), authors, named, full: plain(book.title)};
}
// Une notice parle-t-elle du même livre ? Une autre œuvre de la saga ou un coffret ne passe pas.
export function same(want, title, author, volume = null) {
  const name = plain(title);
  if (!name || bundle.test(name)) return false;
  const people = plain(author);
  if (want.authors.length && !want.authors.some(person => {
    const surname = person.split(' ').at(-1);
    return people.split(' ').includes(surname) || surname.length > 4 && people.replace(/ /g, '').includes(surname);
  })) return false;
  if (!(' ' + name + ' ').includes(' ' + want.title + ' ')) return false;
  const number = volume ?? volumeIn(title);
  if (number && want.volume && Number(number) !== want.volume) return false;
  const known = new Set([...want.full.split(' '), ...want.title.split(' '), ...want.series.split(' '), ...want.authors.flatMap(person => person.split(' '))]);
  const extra = name.split(' ').filter(word => !known.has(word) && !noise.has(word) && !/^\d+$/.test(word));
  // Titre égal au nom de la saga (« Throne of Glass ») : un sous-titre annonce un autre tome.
  if (want.title === want.series || want.title.split(' ').length < 2) {
    if (extra.length) return false;
    if (number && !want.volume) return false;
  }
  return extra.length <= 6;
}

async function read(url, signal, format = 'json') {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, {signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]), credentials: 'omit', referrerPolicy: 'no-referrer'});
      if (!response.ok) throw Error('Catalogue ' + response.status);
      return await (format === 'text' ? response.text() : response.json());
    } catch (error) {
      if (attempt || signal.aborted) throw error;
      await new Promise(resolve => setTimeout(resolve, 900));
    }
  }
}
// « Hachette Livre - BMR » → « BMR » ; une autrice qui s'édite elle-même → « Autoédition ».
function publisherName(value, want) {
  const name = clean(value, 80).replace(/^Hachette Livre\s*-\s*/i, '').split(/-(?=(?:les\s|éditions|PKJ))/i)[0]
    .replace(/^(?:les\s+)?éditions\s+(?:de\s+(?=[A-ZÉ]))?/i, '').replace(/,?\s*(?:Incorporated|Inc\.?|LLC|Limited|Ltd\.?|éditions|editions)\s*$/i, '').trim();
  const words = plain(name).split(' ');
  if (want.authors.some(person => words.includes(person.split(' ').at(-1)))) return 'Autoédition';
  return name && name[0].toUpperCase() + name.slice(1, 36);
}

const artwork = (url, size) => String(url || '').replace(/\/\d+x\d+[^/]*\.(jpg|jpeg|png)$/i, `/${size}bb.jpg`);
async function apple(want, country, signal) {
  const query = new URLSearchParams({term: [want.named, want.authors[0]].filter(Boolean).join(' '), country, media: 'ebook', entity: 'ebook', limit: '30'});
  const data = await read('https://itunes.apple.com/search?' + query, signal);
  return (data.results || []).filter(row => row.artworkUrl100 && same(want, row.trackName, row.artistName)).map(row => {
    const code = isbn13(row.artworkUrl100.match(/\/(97[89]\d{10})(?=[^\d])/)?.[1]);
    const language = languageOfIsbn(code) || languageOf(String(row.description || '').replace(/<[^>]+>/g, ' ')) || (country === 'fr' ? '' : 'en');
    return {source: 'apple', isbn: code, language, kind: 'Numérique', publisher: '', year: String(row.releaseDate || '').slice(0, 4),
      image: artwork(row.artworkUrl100, '600x900'), full: artwork(row.artworkUrl100, '1400x2100')};
  });
}

const pocket = /\b(?:pocket|j ai lu|livre de poche|folio|points|10 18|poche|babel|lgf|milady poche|ito)\b/;
async function bnf(want, signal) {
  const safe = value => value.replace(/["\\]/g, ' ').trim();
  const query = `bib.title all "${safe(want.title)}"${want.authors[0] ? ` and bib.author all "${safe(want.authors[0])}"` : ''} and bib.doctype any "a"`;
  const xml = await read('https://catalogue.bnf.fr/api/SRU?' + new URLSearchParams({version: '1.2', operation: 'searchRetrieve', query, recordSchema: 'unimarcxchange', maximumRecords: '30'}), signal, 'text');
  const found = [];
  for (const [, record] of xml.matchAll(/<(?:[\w-]+:)?record\b[^>]*\bid="[^"]*"[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?record>/gi)) {
    const fields = [...record.matchAll(/<(?:[\w-]+:)?datafield\b[^>]*\btag="(\d{3})"[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?datafield>/gi)];
    const sub = (field, code) => clean([...(field || '').matchAll(/<(?:[\w-]+:)?subfield\b[^>]*\bcode="(\w)"[^>]*>([^<]*)/gi)].filter(([, key]) => key === code).map(([, , value]) => value).join(' ')
      .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))).replace(/&amp;/g, '&').replace(/&apos;/g, '’').replace(/[\u0088\u0089\u0098\u009c]/g, ''));
    const field = tag => fields.find(([, key]) => key === tag)?.[2];
    const all = tag => fields.filter(([, key]) => key === tag).map(([, , value]) => value);
    const title = [sub(field('200'), 'a'), sub(field('200'), 'h'), sub(field('200'), 'i')].filter(Boolean).join(' ');
    const people = [...all('700'), ...all('701')].map(part => sub(part, 'b') + ' ' + sub(part, 'a')).join(' ') + ' ' + sub(field('200'), 'f');
    const volume = Number(sub(field('461'), 'v').match(/\d+/)?.[0]) || volumeIn(title);
    if (!same(want, title, people, volume)) continue;
    const imprint = field('214') || field('210');
    const size = Number(sub(field('215'), 'd').match(/\d+/)?.[0]) || 0;
    const publisher = publisherName(sub(imprint, 'c'), want);
    for (const part of all('010')) {
      const code = isbn13(sub(part, 'a'));
      if (!code) continue;
      const binding = plain(sub(part, 'b') + ' ' + sub(field('205'), 'a') + ' ' + sub(field('200'), 'e'));
      const kind = /collector|limitee/.test(binding) ? 'Collector' : /\brel/.test(binding) ? 'Relié' : pocket.test(plain(publisher)) || size && size <= 18 ? 'Poche' : /en ligne|epub|numerique/.test(binding) ? 'Numérique' : 'Broché';
      const image = 'https://openapi.bnf.fr/couverture/image/image/recupererImage?' + new URLSearchParams({ISBN: code, couverture: '1', taille: 'originale'});
      found.push({source: 'bnf', isbn: code, language: libraryCodes[sub(field('101'), 'a').slice(0, 3)] || languageOfIsbn(code), kind, publisher, year: sub(imprint, 'd').match(/(?:19|20)\d\d/)?.[0] || '', image, full: image});
    }
  }
  return found;
}

async function openLibrary(want, signal) {
  const query = new URLSearchParams({title: want.title, ...(want.authors[0] ? {author: want.authors[0]} : {}), limit: '8', fields: 'key,title,alternative_title,author_name'});
  const data = await read('https://openlibrary.org/search.json?' + query, signal);
  const works = (data.docs || []).filter(row => /^\/works\/OL\d+W$/.test(row.key || '') &&
    [row.title, ...(row.alternative_title || [])].some(title => same(want, title, (row.author_name || []).join(' ')))).slice(0, 3);
  const lists = await Promise.allSettled(works.map(work => read(`https://openlibrary.org${work.key}/editions.json?limit=80`, signal)));
  return lists.flatMap(result => result.status === 'fulfilled' ? result.value.entries || [] : []).flatMap(row => {
    const title = clean([row.title, row.subtitle].filter(Boolean).join(' '));
    const cover = (row.covers || []).find(id => Number.isSafeInteger(id) && id > 0);
    const number = volumeIn(title);
    if (!cover || bundle.test(plain(title)) || number && want.volume && number !== want.volume) return [];
    const code = isbn13([...(row.isbn_13 || [])][0]);
    const details = plain([row.edition_name, row.physical_format, title, row.publishers?.[0]].join(' '));
    if (/\b(?:audio|audiobook|cd|mp3)\b/.test(details)) return [];
    const kind = /collector|special|limited|deluxe/.test(details) ? 'Collector' : /hardcover|relie|hardback|gebunden/.test(details) ? 'Relié' : /mass market|poche|pocket/.test(details) ? 'Poche' : /ebook|kindle|electronic/.test(details) ? 'Numérique' : /paperback|broche/.test(details) ? 'Broché' : '';
    const image = `https://covers.openlibrary.org/b/id/${cover}-L.jpg?default=false`;
    return [{source: 'openlibrary', isbn: code, language: libraryCodes[(row.languages || [])[0]?.key?.split('/').pop()] || languageOfIsbn(code), kind,
      publisher: publisherName(row.publishers?.[0], want), year: clean(row.publish_date).match(/(?:19|20)\d\d/)?.[0] || '', image, full: image}];
  });
}

const kinds = ['Broché', 'Poche', 'Relié', 'Collector', '', 'Numérique'];
export const editionOrder = (a, b) => {
  const rank = row => row.language === 'fr' ? 0 : row.language === 'en' ? 1 : row.language ? 2 : 3;
  return rank(a) - rank(b) || (a.language || '').localeCompare(b.language || '') || kinds.indexOf(a.kind) - kinds.indexOf(b.kind);
};
export function editionLabel(row) {
  const main = row.language === 'fr' ? row.kind || 'Français' : [languageNames[row.language], row.kind === 'Numérique' || row.kind === 'Broché' ? '' : row.kind.toLowerCase()].filter(Boolean).join(', ') || row.kind || 'Autre édition';
  return {main, detail: [row.publisher, row.year].filter(Boolean).join(', ')};
}

// Les éditions trouvées, une seule fiche par ISBN, françaises d'abord. « partial » : un catalogue n'a pas répondu.
export async function findEditions(book, signal) {
  const want = wanted(book);
  if (!want.title) return {editions: [], partial: false};
  const answers = await Promise.allSettled([bnf(want, signal), apple(want, 'fr', signal), apple(want, 'us', signal), openLibrary(want, signal)]);
  if (signal.aborted) throw signal.reason;
  const failed = answers.filter(answer => answer.status === 'rejected').length;
  if (failed === answers.length) throw Error('Catalogues indisponibles.');
  const kept = new Map();
  for (const row of answers.flatMap(answer => answer.status === 'fulfilled' ? answer.value : [])) {
    const id = row.isbn || row.image;
    const known = kept.get(id);
    if (!known) { kept.set(id, row); continue; }
    for (const field of ['publisher', 'year', 'language']) known[field] ||= row[field];
  }
  return {editions: [...kept.values()].sort(editionOrder).slice(0, 40), partial: failed > 0};
}

// ---------- L'écran : une grande couverture à faire glisser (choix de la lectrice, 28 déc.) ----------
const make = (tag, className = '', text = '') => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};
const press = (className, text) => {
  const node = make('button', className + ' cursor-interaction', text);
  node.type = 'button';
  return node;
};
// Une image de moins de 260 points de large serait floue en grand : elle n'est pas proposée.
function loadImage(url, signal, small = 260) {
  return new Promise(resolve => {
    const image = new Image();
    let timer;
    const done = value => { clearTimeout(timer); image.onload = image.onerror = null; resolve(value); };
    timer = setTimeout(() => done(null), 15000);
    signal.addEventListener('abort', () => done(null), {once: true});
    image.referrerPolicy = 'no-referrer';
    if (/^https:/.test(url)) image.crossOrigin = 'anonymous';
    image.onload = () => done(image.naturalWidth >= small && image.naturalHeight >= small * 1.35 && image.naturalHeight > image.naturalWidth * 1.05 ? image : null);
    image.onerror = () => done(null);
    image.src = url;
  });
}
// Empreinte d'une image : deux éditions à la même couverture ne sont montrées qu'une fois.
function print(image) {
  try {
    const canvas = make('canvas');
    canvas.width = 17; canvas.height = 24;
    const context = canvas.getContext('2d', {willReadFrequently: true});
    context.drawImage(image, 0, 0, 17, 24);
    const {data} = context.getImageData(0, 0, 17, 24);
    const light = index => data[index * 4] * .3 + data[index * 4 + 1] * .59 + data[index * 4 + 2] * .11;
    const bits = [];
    for (let y = 0; y < 24; y++) for (let x = 0; x < 16; x++) bits.push(light(y * 17 + x) > light(y * 17 + x + 1) + 1);
    return bits;
  } catch { return null; }
}
const apart = (a, b) => a && b ? a.reduce((sum, bit, index) => sum + (bit !== b[index]), 0) : Infinity;
function toJpeg(image) {
  const width = image.naturalWidth || image.width, height = image.naturalHeight || image.height;
  const ratio = Math.min(1, 1400 / width, 2100 / height);
  const canvas = make('canvas');
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', .92);
}

// onPick reçoit l'image choisie (JPEG en data:) ; rien n'est changé tant qu'elle n'a pas touché « Prendre cette couverture ».
export function openCoverChooser({book, current = '', onPick}) {
  const root = document.getElementById('bibliotheque-app');
  const life = new AbortController();
  const opener = document.activeElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const dialog = make('dialog', 'cover-chooser');
  dialog.setAttribute('aria-labelledby', 'cover-chooser-title');
  dialog.innerHTML = `<header><button type="button" class="cover-chooser-close cursor-interaction" aria-label="Fermer sans changer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><h2 id="cover-chooser-title"></h2></header>
    <div class="cover-chooser-track" role="group" aria-label="Couvertures" tabindex="0"></div>
    <p class="cover-chooser-label" aria-live="polite"><strong></strong><span></span></p>
    <div class="cover-chooser-thumbs" role="group" aria-label="Toutes les couvertures"></div>
    <p class="cover-chooser-state" role="status"></p>
    <footer><button type="button" class="cover-chooser-take cursor-interaction"></button><button type="button" class="cover-chooser-photo cursor-interaction">Une photo à moi</button><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden></footer>`;
  const q = selector => dialog.querySelector(selector);
  const track = q('.cover-chooser-track'), thumbs = q('.cover-chooser-thumbs'), take = q('.cover-chooser-take');
  const state = q('.cover-chooser-state'), input = q('input'), [main, detail] = q('.cover-chooser-label').children;
  q('h2').textContent = book.title || 'Choisir la couverture';
  const slides = [];
  let chosen = 0, saving = false, frame = 0, searching = false, aiming = 0;

  // Le temps d'aller à la couverture touchée, les arrivées d'images et les étapes du trajet ne changent pas le choix.
  function travel() {
    const {node} = slides[chosen];
    clearTimeout(aiming);
    aiming = setTimeout(() => {
      aiming = 0;
      if (Math.abs(node.offsetLeft + node.offsetWidth / 2 - track.scrollLeft - track.clientWidth / 2) > 4) track.scrollTo({left: node.offsetLeft - (track.clientWidth - node.offsetWidth) / 2, behavior: 'instant'});
    }, 700);
    track.scrollTo({left: node.offsetLeft - (track.clientWidth - node.offsetWidth) / 2, behavior: calm.matches ? 'instant' : 'smooth'});
  }
  for (const start of ['touchstart', 'pointerdown', 'wheel']) track.addEventListener(start, () => { clearTimeout(aiming); aiming = 0; }, {passive: true});
  function show(index, {scroll = true} = {}) {
    if (!slides.length) return;
    chosen = Math.max(0, Math.min(slides.length - 1, index));
    slides.forEach((slide, place) => {
      slide.node.toggleAttribute('data-on', place === chosen);
      slide.thumb.setAttribute('aria-pressed', String(place === chosen));
    });
    const slide = slides[chosen];
    main.textContent = slide.current ? 'Ta couverture' : slide.label.main;
    detail.textContent = slide.current ? slide.label ? [slide.label.main, slide.label.detail].filter(Boolean).join(' · ') : '' : slide.label.detail;
    take.disabled = saving || Boolean(slide.current);
    take.textContent = saving ? 'Enregistrement…' : slide.current ? 'C’est déjà ta couverture' : 'Prendre cette couverture';
    const behavior = calm.matches ? 'instant' : 'smooth';
    if (scroll) travel();
    thumbs.scrollTo({left: slide.thumb.offsetLeft - (thumbs.clientWidth - slide.thumb.offsetWidth) / 2, behavior});
  }
  function add(slide) {
    slide.node = press('cover-chooser-slide', '');
    slide.thumb = press('cover-chooser-thumb', '');
    const picture = make('img'), small = make('img');
    picture.alt = ''; small.alt = '';
    for (const image of [picture, small]) { image.referrerPolicy = 'no-referrer'; if (/^https:/.test(slide.image)) image.crossOrigin = 'anonymous'; image.src = slide.image; image.draggable = false; }
    const name = slide.current ? 'Ta couverture' : [slide.label.main, slide.label.detail].filter(Boolean).join(', ');
    slide.node.setAttribute('aria-label', name);
    slide.thumb.setAttribute('aria-label', name);
    slide.node.append(picture);
    slide.thumb.append(small);
    slide.node.addEventListener('click', () => show(slides.indexOf(slide)));
    slide.thumb.addEventListener('click', () => show(slides.indexOf(slide)));
    slides.push(slide);
    track.append(slide.node);
    thumbs.append(slide.thumb);
    thumbs.hidden = slides.length < 2;
    if (slides.length === 1) show(0);
    else if (aiming) travel();
  }
  track.addEventListener('scroll', () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      if (aiming) return;
      const middle = track.scrollLeft + track.clientWidth / 2;
      let near = 0, gap = Infinity;
      slides.forEach((slide, index) => {
        const distance = Math.abs(slide.node.offsetLeft + slide.node.offsetWidth / 2 - middle);
        if (distance < gap) { gap = distance; near = index; }
      });
      if (near !== chosen) show(near, {scroll: false});
    });
  }, {passive: true});
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      show(chosen + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });

  const say = (text, retry = false) => {
    state.replaceChildren(text);
    if (!retry) return;
    const again = press('cover-chooser-retry', 'Réessayer');
    again.addEventListener('click', search);
    state.append(' ', again);
  };
  async function search() {
    if (searching) return;
    if (!navigator.onLine) { say('Pas de connexion : impossible de chercher les autres éditions.', true); return; }
    searching = true;
    say('Je cherche les autres éditions…');
    let found;
    try { found = await findEditions(book, life.signal); }
    catch { searching = false; if (!life.signal.aborted) say('Les catalogues ne répondent pas pour l’instant.', true); return; }
    // Toutes les images se chargent en même temps ; elles s'ajoutent dans l'ordre pour que rien ne bouge sous le doigt.
    const loading = found.editions.filter(row => !slides.some(slide => slide.image === row.image)).map(row => ({row, ready: loadImage(row.image, life.signal)}));
    for (const {row, ready} of loading) {
      const image = await ready;
      if (life.signal.aborted) return;
      if (!image) continue;
      const mark = print(image);
      const twin = slides.find(slide => apart(slide.mark, mark) <= 22 && (slide.current || slide.language === row.language || !row.language));
      if (twin) { if (twin.current && !twin.label) { twin.label = editionLabel(row); if (slides[chosen] === twin) show(chosen, {scroll: false}); } continue; }
      add({image: row.image, full: row.full, language: row.language, label: editionLabel(row), mark});
    }
    searching = false;
    const others = slides.filter(slide => !slide.current).length;
    const other = slides.some(slide => slide.current);
    const count = others ? `${others} ${other ? others > 1 ? 'autres couvertures' : 'autre couverture' : others > 1 ? 'couvertures trouvées' : 'couverture trouvée'}` : `Aucune ${other ? 'autre ' : ''}couverture trouvée pour ce livre`;
    say(found.partial ? `${count}. Un catalogue n’a pas répondu.` : `${count}.`, found.partial);
  }

  function close() {
    if (saving || !dialog.open) return;
    life.abort();
    clearTimeout(aiming);
    dialog.close();
    const leave = () => { dialog.remove(); opener?.isConnected && opener.focus?.({preventScroll: true}); };
    if (calm.matches) leave(); else setTimeout(leave, 200);
  }
  q('.cover-chooser-close').addEventListener('click', close);
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  take.addEventListener('click', async () => {
    const slide = slides[chosen];
    if (saving || !slide || slide.current) return;
    saving = true;
    show(chosen, {scroll: false});
    try {
      const image = slide.data ? null : await loadImage(slide.full, life.signal) || await loadImage(slide.image, life.signal);
      if (!slide.data && !image) throw Error('Image indisponible.');
      if (await onPick(slide.data || toJpeg(image)) === false) throw Error('Non enregistrée.');
      saving = false;
      close();
    } catch {
      saving = false;
      show(chosen, {scroll: false});
      say('La couverture n’a pas pu être enregistrée. Réessaie.');
    }
  });
  q('.cover-chooser-photo').addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const data = toJpeg(await createImageBitmap(file));
      add({image: data, data, label: {main: 'Ta photo', detail: ''}, mark: null});
      show(slides.length - 1);
    } catch { say('Cette image est illisible. Choisis-en une autre.'); }
  });

  root.append(dialog);
  dialog.showModal();
  if (current) {
    const slide = {image: current, current: true, label: null, mark: null};
    add(slide);
    say('Je cherche les autres éditions…');
    void loadImage(current, life.signal, 1).then(image => { if (image) slide.mark = print(image); }).finally(search);
  } else { thumbs.hidden = true; take.disabled = true; take.textContent = 'Prendre cette couverture'; main.textContent = 'Pas encore de couverture'; void search(); }
  track.focus({preventScroll: true});
  return {close};
}
