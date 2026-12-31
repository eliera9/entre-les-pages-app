// Les débuts de chapitre des romans (choix de la lectrice, 30 décembre, d'après 121 de ses livres).
// 1. epubLines : ce que le livre répète d'un chapitre à l'autre (prénoms, dates, présentation de chaque ligne).
// 2. epubOpenings : le rôle de chaque ligne au-dessus du récit, lu dans la page d'origine.
// 3. dressEpubChapter : la mise en page. Aucun texte n'est ajouté ni déplacé : les notes gardent leur place.
const EPUB_BLOCKS = 'p,h1,h2,h3,h4,h5,h6,div,blockquote,li,td,dt,dd';
const EPUB_HEADING = 'h1,h2,h3,h4,h5,h6,[role="heading"]';
const epubText = node => (node?.textContent || '').replace(/\s+/gu,' ').trim();

function editionChapterLabel(text) {
  return /^(?:chapitre|chapter|capitulo|capitolo|kapitel) (?:\p{L}+|\d+[a-z]?)(?: |$)/u.test(editionLabel(text));
}

const EDITION_NUMBER_WORDS = new Set(('un une premier premiere deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize vingt vingts trente quarante cinquante soixante cent et ' +
  'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty').split(' '));
function editionChapterOrdinal(text) {
  if (text.length > 60) return false;
  const words = editionLabel(text).split(' ');
  return words.length === 1 && /^\d{1,3}[a-z]?$/u.test(words[0]) || /^[IVXLCDM]{1,8}\.?$/u.test(text.trim()) ||
    words.length < 6 && words[0] !== 'et' && words.every(word => EDITION_NUMBER_WORDS.has(word));
}

// « Chapitre 8 », « VIII », « Vingt-deux », « - 3 - », « Jour 7 ».
const epubNumberLine = text => text.length < 80 && !/[←→()[\]{}*]/u.test(text) && (editionChapterOrdinal(text) ||
  /^(?:chapitre|chapter|cap[ií]tulo|capitolo|kapitel|jour)$/iu.test(text.replace(/[\s.:–—-]*(?:\d+[a-z]?|[IVXLCDM]+|premier)?\W*$/u,'').trim()) && /\d|[IVXLCDM]$|premier/u.test(text) ||
  editionChapterLabel(text) && editionChapterOrdinal(text.replace(/^\s*\p{L}+\s+/u,'')));
const epubNamedPart = text => /^(?:prologue|[ée]pilogue|interlude|intersaison|(?:chapitre )?bonus)(?:\s*(?:n[o°º]\s*)?\d+)?\W*$/iu.test(text);
const epubPartLine = text => /^(?:(?:premi|deuxi|troisi|quatri|cinqui|sixi|septi|derni)[èe]re?|second[e]?|\p{L}+i[eè]me)?\s*(?:partie|part|livre|acte|tome|volume)(?:\s+(?:\d+|[IVXLC]+|un|une|deux|trois|quatre|cinq|six|one|two|three|four|five))?\W*$/iu.test(text) && !/^(?:partie|part|livre|acte|tome|volume)\W*$/iu.test(text);

const EPUB_MONTH = '(?:janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre)';
const EPUB_DAY = '(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)';
const EPUB_WHEN = [
  new RegExp('^(?:(?:le|en|fin|d[ée]but|mi[- ])\\s*)?(?:'+EPUB_DAY+'\\s*,?\\s*(?:le\\s+)?)?(?:\\d{1,2}(?:er)?\\s+)?'+EPUB_MONTH+'(?:\\s*,?\\s*\\d{4})?(?:\\s*[,–—-].{0,40})?\\W*$','iu'),
  new RegExp('^'+EPUB_DAY+'(?:\\s*,?\\s*(?:\\d{1,2}\\s*(?:h|heures).{0,8}|matin|midi|soir))?\\W*$','iu'),
  /^(?:(?:au|en|à l['’]|l['’])\s*)?(?:printemps|[ée]t[ée]|automne|hiver)(?:[ ,]+(?:encore[ ,]+)?\d{4})?\W*$/iu,
  /^\d{1,2}\s*(?:h|heures?|:)\s*\d{0,2}(?:\s*(?:[,–—-]|du |de l['’]|et ).{0,40})?…?$/iu,
  /^(?:\p{L}|\d)[^.!?«»]{1,45}\s(?:plus tard|plus t[ôo]t|auparavant|avant|apr[èe]s)(?:\s*[,–—-].{0,40}|(?:,? ?(?:dans|à|au) .{0,30})?)\W*$/iu,
  /^il y a [^.!?]{1,24}\b(?:ans?|ann[ée]es?|mois|semaines?|jours?|nuits?|heures?|minutes?|si[èe]cles?|longtemps)\b[^.!?]{0,30}\W*$/iu,
  /^(?:(?:de|à) nos jours|dans le (?:pass[ée]|pr[ée]sent)|(?:retour au |au )?pr[ée]sent|pass[ée]|le jour pr[ée]sent|aujourd['’]hui|maintenant|le (?:lendemain(?: (?:matin|midi|apr[èe]s-midi|soir)(?!,))?|m[êe]me jour|jour m[êe]me|soir m[êe]me)|la (?:veille|nuit)(?: (?:de|du|des|d['’]|où|tomb[ée]e|derni[èe]re|suivante).{0,30})?|le jour (?:j|des? .{0,30}))(?:\s*[-,–—+].{0,40})?\W*$/iu,
  /^(?:en )?(?:1[5-9]|20)\d\d\W*$/iu,
  /^jour j\W.{0,8}$/iu, /^(?:janv|f[ée]vr|sept|oct|nov|d[ée]c)\.? \d{4}$/iu, /^\d{1,2}[/.]\d{1,2}[/.]\d{2,4}$/u,
  /^(?:avant|apr[èe]s|pendant ce temps(?:[ -]l[àa])?)(?:,.{0,40})?\W*$/iu,
];
const epubWhen = text => text.length < 90 && !/^(?:[—–«“"-]|maintenant,)/iu.test(text) &&
  text.replace(/\.$/u,'').split(/\.\s+/u).every(part => EPUB_WHEN.some(rule => rule.test(part)));

// « Kate », « May-Lee, 14 ans », « Charlize (flash-back) », « Point de vue de Maddy. »
function epubName(text,heading = false) {
  const base = text.replace(/^(?:point de vue|pov)\s*(?:de\s+|d['’]|:\s*)?/iu,'').replace(/\s*(?:\(.{1,40}\)|[,–—-]\s*(?:\d+|\p{L}+(?:-\p{L}+)?) ans(?: et demi)?)\W*$/iu,'').replace(/[.:]$/u,'').trim();
  if (!base || base.length > 32 || epubNumberLine(base) || epubNamedPart(base) || epubPartLine(base) || epubWhen(base)) return '';
  const words = base.split(/\s+/u);
  if (words.length > 4 || !words.every((word,at) => /^\p{Lu}[\p{L}'’.-]*(?<!-)$/u.test(word) || heading && words.length < 3 && /^\p{Ll}[\p{L}'’-]+$/u.test(word) || at && /^(?:de|du|des|la|le|van|von|et|&)$/iu.test(word))) return '';
  return /^(?:playlist|disponible|note|remerciements|table|sommaire|fin|lettre|toi|merci)\b/iu.test(base) ? '' : editionLabel(base);
}

// Une ligne et la façon dont le livre l'habille : la balise, sa classe, puis celles de ses enfants uniques.
function epubLook(node) {
  let look = node.localName+'.'+(node.getAttribute('class') || '')+(node.getAttribute('style') || '');
  for (let at=node;at.firstElementChild;) {
    let kind = '', inner = null, many = false;
    for (const child of at.childNodes) {
      if (child.nodeType === 3) {if (/\S/u.test(child.nodeValue)) return look;continue;}
      if (child.nodeType !== 1 || !/\S/u.test(child.textContent)) continue;
      const own = child.localName+'.'+(child.getAttribute('class') || '');
      if (inner && own !== kind) return look;
      many = Boolean(inner);
      inner = child;
      kind = own;
    }
    if (!inner) return look;
    look += '>'+kind;
    if (many) return look;
    at = inner;
  }
  return look;
}

function epubBlocks(body) {
  const list = [];
  const holders = new Set([...body.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(node => node.firstElementChild && epubText(node)));
  for (const node of body.querySelectorAll(EPUB_BLOCKS+',hr,img,image,svg')) {
    // Un titre est une seule ligne, même quand l'éditeur y a glissé un bloc ou un logo.
    if (holders.size && holders.has(node.parentElement?.closest('h1,h2,h3,h4,h5,h6'))) continue;
    const tag = node.localName;
    if (tag === 'hr') {list.push({node,kind:'filet',text:''});continue;}
    if (tag === 'img' || tag === 'image' || tag === 'svg') {
      const block = node.closest(EPUB_BLOCKS);
      if (node.closest('svg') !== node && node.closest('svg') || block && epubText(block) && !block.querySelector(EPUB_BLOCKS)) continue;
      list.push({node:node.localName === 'svg' ? node.querySelector('image') || node : node,kind:'image',text:''});
      continue;
    }
    const text = epubText(node);
    const heading = /^h[1-6]$/u.test(tag) || node.getAttribute('role') === 'heading';
    if (tag !== 'p' && node.firstElementChild && !(text && heading) && node.querySelector(EPUB_BLOCKS)) continue;
    if (!text) {if (!node.querySelector('img,image')) list.push({node,kind:'vide',text});continue;}
    list.push({node,kind:'texte',text,look:epubLook(node),heading});
  }
  return list;
}

// L'habillage le plus fréquent des longs paragraphes : celui du récit.
function epubStoryLook(blocks) {
  const sizes = new Map();
  for (const block of blocks) if (block.text.length > 60 && !block.heading) sizes.set(block.look,(sizes.get(block.look) || 0)+block.text.length);
  return [...sizes].sort((a,b) => b[1]-a[1])[0]?.[0] || '';
}
const epubStory = (block,story) => block.kind === 'texte' && !block.heading &&
  (block.look === story && (block.text.length > 60 || /^[—–-]\s|[.!?…]$/u.test(block.text)) || block.text.length > 420);

// Les lignes d'un titre écrit d'un seul tenant (« 43. », à la ligne, « La douceur de ta peau »).
function epubSplit(node) {
  const lines = [''];
  const walk = item => {
    if (item.nodeType === 3) lines[lines.length-1] += item.nodeValue;
    else if (item.localName === 'br') lines.push('');
    else for (const child of item.childNodes) walk(child);
  };
  walk(node);
  return lines.map(line => line.replace(/\s+/gu,' ').trim()).filter(Boolean);
}

// La ligne que vise un repère du sommaire.
function epubAt(body,blocks,id) {
  const node = id && body.querySelector('[id="'+CSS.escape(id)+'"]');
  return node ? blocks.findIndex(block => block.node === node || block.node.contains(node) || node.contains(block.node)) : -1;
}

function epubLines() {
  const names = new Map(), looks = new Map(), nameLooks = new Set(), places = new Map(), numbers = new Map(), pairs = new Map();
  let songs = ' ', french = 0, english = 0, ready = null;
  const count = (map,key,value=1) => map.set(key,(map.get(key) || 0)+value);
  return {
    add(body,label,anchors) {
      const blocks = epubBlocks(body);
      if (/playlist|bande[- ]son|musique/iu.test(label+' '+(blocks.find(block => block.text)?.text || '').slice(0,40)) || /^(?:playlist)/iu.test(label)) songs += editionLabel(body.textContent)+' ';
      const story = epubStoryLook(blocks);
      if (!story) return;
      const sample = blocks.slice(0,40).map(block => block.text).join(' ');
      french += sample.match(/\b(?:les?|la|des|une?|est|pas|que|dans)\b/giu)?.length || 0;
      english += sample.match(/\b(?:the|and|was|you|of|that|with|her)\b/giu)?.length || 0;
      const seen = new Set();
      for (const block of blocks) if (block.look) {
        const item = looks.get(block.look) || looks.set(block.look,{total:0,head:0,twice:0,max:0}).get(block.look);
        item.total++;
        item.max = Math.max(item.max,block.text.length);
        if (!block.heading && editionChapterOrdinal(block.text)) count(numbers,block.look);
      }
      const starts = [0,...anchors.map(id => epubAt(body,blocks,id)).filter(at => at > 0)];
      if (starts.length < 3) for (const [at,block] of blocks.entries()) if (at && !block.heading && editionChapterOrdinal(block.text) && block.look !== story) starts.push(at);
      const counted = new Set();
      for (const start of new Set(starts)) {
        let met = 0, before = '';
        for (let at=start;at<blocks.length && met<10;at++) {
          const block = blocks[at];
          if (block.kind !== 'texte') continue;
          if (epubStory(block,story) && !/^[«“]/u.test(block.text)) break;
          met++;
          if (counted.has(block)) continue;
          counted.add(block);
          looks.get(block.look).head++;
          if (block.look === before) looks.get(block.look).twice++;
          before = block.look;
          for (const line of epubSplit(block.node)) {
            const name = epubName(line,block.heading);
            if (name && !seen.has(start+name)) {seen.add(start+name);count(names,name);block.name = name;}
            if (/^\p{L}.+(?: [–—-] |, )\p{Lu}/u.test(line)) count(places,editionLabel(line));
            if (epubWhen(line) || /^\p{Lu}[^.!?«»]{1,40}, \p{Lu}[^.!?«»,]{1,40}$/u.test(line)) looks.get(block.look).where = (looks.get(block.look).where || 0)+1;
            if (/^[^«»]{2,60} [–—-] [^«»]{2,50}$/u.test(line)) (pairs.get(block.look) || pairs.set(block.look,new Set()).get(block.look)).add(editionLabel(line));
          }
        }
        for (const block of blocks) if (block.name) {nameLooks.add(block.name+'|'+block.look);delete block.name;}
      }
    },
    known:name => (names.get(name) || 0) >= 3,
    nameLook(look) {
      if (!ready) ready = new Set([...nameLooks].filter(key => names.get(key.slice(0,key.indexOf('|'))) >= 3).map(key => key.slice(key.indexOf('|')+1)));
      return ready.has(look);
    },
    head(look) {const item = looks.get(look);return Boolean(item && item.head >= 3 && item.head >= item.total*.6);},
    number(look) {return (numbers.get(look) || 0) >= 3 && numbers.get(look) >= (looks.get(look)?.total || 0)*.8;},
    song:line => songs.length > 2 && editionLabel(line).length > 6 && songs.includes(' '+editionLabel(line)+' '),
    places:line => places.get(editionLabel(line)) || 0,
    // Des « Titre – Artiste » tous différents, toujours habillés pareil : les chansons des chapitres.
    songs(look) {const set = pairs.get(look);return Boolean(set) && set.size >= 3 && [...set].filter(line => places.get(line) > 1).length < set.size*.3;},
    // Le premier paragraphe du récit, que certains éditeurs habillent à part.
    opening(look) {const item = looks.get(look);return Boolean(item && item.head >= 3 && item.max > 200 && item.twice < item.head*.2);},
    longest:look => looks.get(look)?.max || 0,
    // Des lieux ou des dates, toujours habillés pareil.
    place(look) {const item = looks.get(look);return Boolean(item && item.where >= 3 && item.where >= item.head*.5);},
    language:declared => french+english < 60 ? declared : french > english*2 ? /^fr/iu.test(declared) ? declared : 'fr' : english > french*2 && /^fr/iu.test(declared) ? 'en' : declared,
  };
}

// Ce que dit une ligne d'en-tête.
function epubLineKind(text,book,{look = '',heading = false} = {}) {
  if (epubNumberLine(text)) return 'numero';
  if (epubPartLine(text) || epubNamedPart(text)) return 'mot';
  if (/[♫♪🎵🎶]/u.test(text) || /^#.+#$/u.test(text) || book?.song(text.replace(/^#|#$/gu,'')) && /\S(?:,| [–—-]| by) \S/u.test(text)) return 'chanson';
  if (/^(?:tw|trigger warnings?|attention)\b.{0,3}:/iu.test(text)) return 'avis';
  if (epubWhen(text)) return 'moment';
  const name = epubName(text,heading);
  if (name && (book?.known(name) || look && book?.nameLook(look))) return 'narrateur';
  if (/^[^«»]{2,60} [–—-] [^«»]{2,50}$/u.test(text) && text.length < 90) {
    if (text.split(/ [–—-] /u).some(part => epubWhen(part.trim())) || (book?.places(text) || 0) > 1) return 'moment';
    if (book?.head(look) && book?.songs(look)) return 'chanson';
  }
  if (/^\p{Lu}[^.!?«»]{1,40}, \p{Lu}[^.!?«»,]{1,40}\.?$/u.test(text) && (book?.place(look) || (book?.places(text) || 0) > 1)) return 'moment';
  // « Angleterre, octobre 1848 ».
  if (/^\p{Lu}[^.!?«»,]{1,30}, \S/u.test(text) && epubWhen(text.slice(text.indexOf(', ')+2))) return 'moment';
  return '';
}

// Le rôle de chaque ligne avant le récit. Renvoie Map(élément → {role,groupe}).
function epubOpenings(body,chapters,{book,label = '',numero = '',alone = ''} = {}) {
  const roles = new Map();
  const blocks = epubBlocks(body), story = epubStoryLook(blocks);
  const short = block => block?.kind === 'texte' && block.text.length <= 150;
  const outer = look => look.split('>')[0];
  const listedName = value => value.replace(/^(?:\d{1,3}|[IVXLC]{1,7})\s*[.:–—-]\s*/u,'');
  const same = (text,other) => editionLabel(text) && editionLabel(text) === editionLabel(other);
  const isStory = block => epubStory(block,story) || block.kind === 'texte' && !block.heading && block.look !== story && book?.opening(block.look) && !/^[«“]/u.test(block.text) && !epubLineKind(block.text,book,block);
  const firstStory = blocks.findIndex(isStory);
  const head = blocks.slice(0,firstStory < 0 ? 12 : Math.min(firstStory,12));
  const starts = new Map();
  const add = (at,chapter) => {if (at >= 0 && short(blocks[at]) && !starts.has(at)) starts.set(at,chapter);};
  // Le titre d'une page : le premier vrai titre avant le récit, sinon une ligne qui est un numéro ou le nom du sommaire.
  const opening = () => {
    const texts = head.map((block,at) => ({block,at})).filter(item => item.block.kind === 'texte');
    const listed = texts.find(({block}) => !block.heading && (epubNumberLine(block.text) || epubNamedPart(block.text) || epubPartLine(block.text)));
    const heading = texts.find(({block}) => block.heading && short(block));
    if (listed && (!heading || listed.at < heading.at && texts.filter(item => item.at < heading.at).length < 3)) return listed.at;
    if (heading) return heading.at;
    return texts.slice(0,3).find(({block}) => !block.heading && (chapters.some(chapter => same(block.text,chapter.label)) || same(block.text,label) || same(block.text,listedName(label)) || book?.number(block.look)))?.at ?? -1;
  };
  for (const chapter of chapters) {
    if (!chapter.anchor) {add(opening(),chapter);continue;}
    let at = epubAt(body,blocks,chapter.anchor);
    // Un repère vide posé entre deux lignes : le titre est juste après.
    if (at < 0) {
      const node = body.querySelector('[id="'+CSS.escape(chapter.anchor)+'"]');
      if (node) at = blocks.findIndex(block => node.compareDocumentPosition(block.node) & 4);
    }
    if (at < 0) {if (chapters.length === 1) add(opening(),chapter);continue;}
    let next = at;
    while (next < at+3 && blocks[next] && (blocks[next].kind !== 'texte')) next++;
    const block = blocks[next];
    if (block && (block.heading || epubNumberLine(block.text) || epubNamedPart(block.text) || same(block.text,chapter.label))) add(next,chapter);
    else if (chapters.length === 1) add(opening(),chapter);
  }
  // Des chapitres à la suite dans le même fichier, absents du sommaire : le même numéro habillé pareil à chaque fois.
  if (!starts.size) blocks.forEach((block,at) => {
    if (block.kind === 'texte' && !block.heading && at > firstStory && firstStory >= 0 && editionChapterOrdinal(block.text) && book?.number(block.look)) add(at,null);
  });
  const order = [...starts.keys()].sort((a,b) => a-b).filter((at,rank,all) => {
    // « - 24 - » puis « Chelsea », deux entrées du sommaire pour un seul titre.
    const last = all[rank-1];
    return last === undefined || !epubNumberLine(blocks[last].text) || epubNumberLine(blocks[at].text) || blocks.slice(last+1,at).some(block => block.kind === 'texte');
  });
  let groupe = 0;
  const mark = (block,role,chapitre) => {
    roles.set(block.node,{role,groupe,chapitre,genre:block.kind === 'texte' && epubSplit(block.node).length === 1 ? epubLineKind(block.text,book,block) : undefined});
    // Le dessin ou la petite note glissés dans le titre lui-même.
    if (block.kind === 'texte') for (const image of block.node.querySelectorAll('img,image')) roles.set(image,{role:'image',groupe});
  };
  // Une page qui énumère les chapitres n'est pas un début de chapitre.
  if (order.length === 1 && blocks.slice(order[0]+1).filter(block => block.kind === 'texte').slice(0,2).filter(block => epubNumberLine(block.text) && !block.heading).length === 2) return roles;

  // Une citation : elle s'ouvre par des guillemets, ou elle est écrite dans un style réservé au haut des chapitres.
  function quote(from,limit,named) {
    const texts = [];
    for (let at=from;at<limit && texts.length<16;at++) if (blocks[at].kind === 'texte') texts.push(at); else if (blocks[at].kind === 'image') break;
    if (!texts.length || blocks[from].heading || /^\p{Lu}[\p{L} .'’-]{0,24}\s?:/u.test(blocks[from].text) && !/^\p{Lu}{4,}/u.test(blocks[from].text)) return null;
    const kind = at => epubLineKind(blocks[at].text,book,blocks[at]);
    const opened = /^[«“"‘]/u.test(blocks[from].text);
    let last = -1;
    if (opened) {
      last = texts.findIndex(at => /[»”"](?:\s*\{?\[?\d*\]?\}?)?\W*$|[»”"]\s*[^»”"]{0,60}$/u.test(blocks[at].text) && !/^[»]/u.test(blocks[at].text));
      if (last < 0 || last > 12) return null;
    } else {
      if (!book?.head(blocks[from].look) || blocks[from].look === story || book.opening(blocks[from].look) ||
          outer(blocks[from].look) === outer(story) || /^[—–-]\s/u.test(blocks[from].text)) return null;
      const kin = look => outer(look).split(' ')[0];
      while (texts[last+1] !== undefined && (blocks[texts[last+1]].look === blocks[from].look && (blocks[texts[last+1]].text.length <= 120 || last < 0) ||
          kin(blocks[texts[last+1]].look) === kin(blocks[from].look) && blocks[texts[last+1]].text.length <= 110 && !isStory(blocks[texts[last+1]]) && book.head(blocks[texts[last+1]].look)) &&
          !blocks[texts[last+1]].heading && !kind(texts[last+1])) last++;
      const sentences = last > 0 || texts.slice(0,last+1).some(at => /[.!?…»”,]$/u.test(blocks[at].text) || blocks[at].text.length > 70);
      if (last < 0 || !sentences) return null;
      // Une seule ligne courte, ou suivie d'un prénom : le nom du chapitre plutôt qu'une citation.
      const after = texts[last+1];
      if (!last && (book.longest(blocks[from].look) <= 60 || after !== undefined && (blocks[after].heading || kind(after)))) return null;
    }
    const signed = [];
    for (let at=last+1;at<texts.length && signed.length<4;at++) {
      const block = blocks[texts[at]], after = texts[at+1];
      // « Voltaire » sous la citation, quand le chapitre a déjà son prénom ou qu'un autre suit.
      if (!block.heading && !signed.length && block.look !== story && (kind(texts[at]) === 'narrateur' && (named || after !== undefined && kind(after) === 'narrateur') ||
          kind(texts[at]) === 'moment' && !epubWhen(block.text))) {signed.push(texts[at]);continue;}
      if (block.heading || block.text.length > 90 || isStory(block) || ['narrateur','moment','numero'].includes(kind(texts[at])) && !signed.length && block.look !== blocks[texts[at-1]].look) break;
      const quoted = /^\(.+\)$|^[—–-]\s*\p{Lu}[^.!?]{2,60}$/u.test(block.text);
      if (!quoted && block.look === story || ['narrateur','moment','numero'].includes(kind(texts[at]))) break;
      if (signed.length && blocks[texts[at-1]].look !== block.look) break;
      signed.push(texts[at]);
    }
    const next = texts[last+1+signed.length];
    const size = texts.slice(0,last+1).reduce((sum,at) => sum+blocks[at].text.length,0);
    const followed = next !== undefined && (blocks[next].heading || kind(next));
    // Rien après : un poème ou une lettre qui occupe la page, pas une citation d'en-tête.
    if (next === undefined) return null;
    if (size > 900 || opened && !signed.length && !followed && !(book?.head(blocks[from].look) && !book.opening(blocks[from].look) && blocks[from].look !== story)) return null;
    return {lines:texts.slice(0,last+1),signed,end:(signed.at(-1) ?? texts[last])+1};
  }

  function zone(from,limit,titled) {
    // Un poème ou un avertissement, sans récit à la suite : la page garde sa mise en page.
    if (titled && !blocks.slice(from,limit).some(isStory) && blocks.slice(from,limit).filter(block => block.kind === 'texte').length > 2) return from;
    let lines = 0, named = false;
    for (let at=from;at<limit;at++) {
      const block = blocks[at];
      if (block.kind === 'vide' || block.kind === 'filet') continue;
      if (block.kind === 'image') {
        const after = blocks.slice(at+1,at+8).find(item => item.kind === 'texte');
        if (lines < 14) {mark(block,'image');continue;}
        if (!after) return at;
        return at;
      }
      if (++lines > 14) return at;
      if (epubLineKind(block.text,book,block) === 'avis' && short(block)) {mark(block,'ligne');continue;}
      // Des messages (« Kip : … ») ouvrent le chapitre : c'est déjà le récit.
      if (!block.heading && /^\p{Lu}[\p{Ll}][\p{L}'’ .-]{0,22}\s?:\s\S/u.test(block.text)) return at;
      if (!/[\p{L}\p{N}]/u.test(block.text)) {roles.set(block.node,{role:'filet',groupe});continue;}
      const cited = quote(at,limit,named);
      if (cited) {
        cited.lines.forEach(line => mark(blocks[line],'citation'));
        cited.signed.forEach(line => mark(blocks[line],'signature'));
        at = cited.end-1;
        continue;
      }
      const kind = epubLineKind(block.text,book,block) || epubLineKind(epubSplit(block.node)[0],book,block);
      if (kind === 'narrateur') named = true;
      if (block.heading) {
        if (!short(block) || kind === 'numero' && titled) return at;
        mark(block,'ligne');continue;
      }
      if (kind === 'numero' && titled && !/^jour/iu.test(block.text)) return at;
      if (block.text.length > 110 || /^[—–-]\s/u.test(block.text)) return at;
      const plain = block.look === story || !kind && outer(block.look) === outer(story) && /[.!?…]$/u.test(block.text);
      if (kind === 'moment' && plain && /\.$/u.test(block.text) && !/plus t(?:ard|[ôo]t)|auparavant|aujourd|lendemain/iu.test(block.text)) return at;
      if (kind === 'narrateur' && plain && /[.!?…]$/u.test(block.text)) return at;
      const following = blocks.slice(at+1,limit).find(item => item.kind === 'texte');
      const lone = !kind && block.look !== story && block.text.length <= 60 && !/[.,;:!?…»]$/u.test(block.text) && titled && lines === 1 &&
        following && ['narrateur','moment'].includes(epubLineKind(following.text,book,following));
      if (kind || lone || !plain && !/^[«“]/u.test(block.text) && book?.head(block.look) && !isStory(block) || same(block.text,label)) {mark(block,'ligne');continue;}
      return at;
    }
    return limit;
  }

  const before = order.length ? order[0] : 0;
  if (order.length) {
    // Au-dessus du titre : un dessin, un numéro écrit à part, le prénom, une citation.
    groupe = 1;
    const lead = blocks.slice(0,before), said = lead.filter(block => block.kind === 'texte');
    if (!lead.some(isStory) && said.length < 5) {
      // Un prénom ou une citation avant le numéro : une page à part, qui garde son propre en-tête.
      const apart = said.some(block => !['numero','mot','chanson'].includes(epubLineKind(block.text,book,block)));
      if (!apart || said.some(block => epubLineKind(block.text,book,block) === 'narrateur')) {
        if (apart) groupe = 'avant';
        zone(0,before,false);
      }
    }
  }
  order.forEach((at,rank) => {
    groupe = rank+1;
    const limit = order[rank+1] ?? blocks.length;
    mark(blocks[at],'titre',starts.get(at));
    // Une playlist, un avertissement : des listes, pas des lignes de titre.
    if (/^(?:playlist|bande[- ]son|sommaire|table |avertissement|trigger|tw$|remerciements?|merci|note|d[ée]dicace|pr[ée]face|avant-propos|[àa] propos|biblio|mise en garde|informations?|content|du m[êe]me)/iu.test(blocks[at].text)) return;
    if (alone) {
      // Page d'un seul titre : son nom, ou la phrase et sa source.
      blocks.slice(at+1,limit).filter(block => block.kind === 'texte').forEach((block,line) => {
        mark(block,/^\(.*\)$/u.test(block.text) ? 'signature' : block.heading || !line && block.text.length <= 45 && !/[.!?…»”]$/u.test(block.text) ? 'ligne' : 'citation');
      });
      blocks.slice(at+1,limit).filter(block => block.kind === 'image').forEach(block => mark(block,'image'));
      return;
    }
    const end = zone(at+1,limit,true);
    middle(end,limit);
  });
  if (!order.length) {
    groupe = 1;
    const end = zone(0,blocks.length,false);
    const marks = [...roles.values()].map(item => item.role);
    const lines = [...roles].filter(([,item]) => item.role === 'ligne').map(([node]) => epubLineKind(epubText(node),book,{look:epubLook(node)}));
    // Une page sans titre n'est habillée que si un prénom ou une date l'ouvre, ou si le sommaire donne son nom.
    if (!numero && !lines.some(kind => kind === 'narrateur' || kind === 'moment')) roles.clear();
    if (!marks.length && !numero) roles.clear();
    middle(end,blocks.length);
  }
  // Un autre prénom, une autre date en plein chapitre : habillé comme en haut des chapitres de ce livre.
  function middle(from,limit) {
    if (blocks.reduce((sum,block) => sum+block.text.length,0) < 1500) return;
    for (let at=from;at<limit;at++) {
      const block = blocks[at];
      if (block.kind !== 'texte' || block.text.length > 90 || block.look === story) continue;
      const kinds = epubSplit(block.node).map(line => epubLineKind(line,book,block));
      const name = kinds[0] === 'narrateur' && (block.heading || book?.nameLook(block.look));
      const when = kinds[0] === 'moment' && (block.heading || book?.head(block.look));
      if (/^\p{Lu}\p{L}{1,20}\s?:\s\S/u.test(block.text)) continue;
      if (!name && !when || !block.heading && (name && /[.!?…:]$/u.test(block.text) || when && /^\d{1,2}\s*(?:h|:)/u.test(block.text)) || /:$/u.test(block.text)) continue;
      const following = blocks.slice(at+1,limit).find(item => item.kind === 'texte');
      if (!following) continue;
      groupe = 'm'+at;
      mark(block,'milieu');
      let next = at+1;
      for (;next<limit && next<at+6;next++) {
        const item = blocks[next];
        if (item.kind !== 'texte') continue;
        const kind = item.text.length < 90 && item.look !== story && epubLineKind(item.text,book,item);
        if (!(kind === 'moment' || kind === 'narrateur' && name === false || item.heading && short(item) && kind !== 'numero')) break;
        mark(item,'ligne');
      }
      at = next-1;
    }
  }
  return roles;
}
