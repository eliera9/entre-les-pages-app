// Read typography from the EPUB without adopting its stylesheets in the application.
function createEpubEditionStyles(readCss) {
  const cache = new Map();
  const properties = ['text-align','text-indent','font-weight','font-style','font-variant','font-size','line-height','letter-spacing','hyphens',
    'margin-top','margin-bottom','margin-left','margin-right','padding-top','padding-bottom','padding-left','padding-right','vertical-align'];
  const numeric = /^(?:0|(?:\d+(?:\.\d+)?|\.\d+)(?:%|em|rem|px|pt)?|normal|auto|inherit)$/i;
  function declarations(style) {
    const list = [];
    for (const prop of properties) {
      const val = style.getPropertyValue(prop).trim();
      if (!val || val.length > 28 || !/^[\w.%-]+$/.test(val)) continue;
      if (/^(margin|padding|text-indent|font-size|line-height|letter-spacing)/.test(prop) && !numeric.test(val)) continue;
      list.push({prop,val,important:style.getPropertyPriority(prop) === 'important'});
    }
    return list;
  }
  function parse(css) {
    const rules = [];
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      for (const rule of sheet.cssRules) {
        if (!rule.selectorText || rules.length >= 800) continue;
        const values = declarations(rule.style);
        if (!values.length) continue;
        for (const selector of rule.selectorText.split(',')) {
          // Structural selectors target the detached XHTML, never the app.
          if (selector.length > 180 || !/^[\w.#*\-\s>+~]+$/.test(selector)) continue;
          const ids = (selector.match(/#/g) || []).length;
          const classes = (selector.match(/\./g) || []).length;
          const tags = selector.split(/[\s>+~]+/).filter(part => /^[a-z]/i.test(part)).length;
          rules.push({selector,score:ids*10000+classes*100+tags,values});
        }
      }
    } catch { /* EPUBs with no usable stylesheet still display their contents. */ }
    return rules;
  }
  return async function forDocument(doc,path,info) {
    const matched = new WeakMap();
    function assign(el,score,values) {
      let map = matched.get(el);
      if (!map) {map=new Map();matched.set(el,map);}
      for (const item of values) {
        const priority = score + (item.important ? 100000000 : 0);
        if (priority >= (map.get(item.prop)?.priority ?? -1)) map.set(item.prop,{value:item.val,priority});
      }
    }
    for (const source of doc.querySelectorAll('head link,head style')) {
      let rules;
      if (source.localName === 'style') rules=parse(source.textContent);
      else {
        if (!source.getAttribute('rel')?.toLowerCase().split(/\s+/).includes('stylesheet')) continue;
        const ref = source.getAttribute('href');
        // The archive reader normalizes relative paths and resolves only embedded files.
        rules = await readCss(path,ref,cache,parse);
      }
      for (const rule of rules) {
        try {for (const el of doc.querySelectorAll(rule.selector)) assign(el,rule.score,rule.values);} catch { /* Optional selector. */ }
      }
    }
    const inline = document.createElement('span');
    return function apply(source,target) {
      if (source.hasAttribute('style')) {
        inline.style.cssText=source.getAttribute('style');
        assign(source,1000000,declarations(inline.style));
      }
      const values=matched.get(source);
      const align=source.getAttribute('align');
      if (/^(center|left|right|justify)$/i.test(align || '')) target.style.textAlign=align;
      if (!values) return;
      for (const [prop,{value}] of values) {
        if (info.plate) continue;
        if (!info.preview && info.kind !== 'matter') {
          // Keep intentional alignment and italic/bold inside the reader's validated novel typography.
          if (prop === 'font-size' && source.localName === 'span' && value.endsWith('%') && parseFloat(value) >= 200 && source.textContent.trim().length === 1) {target.style.fontSize=value;target.style.lineHeight='.92';continue;}
          if (!['text-align','font-style','font-weight','font-variant','vertical-align','text-indent'].includes(prop)) continue;
          if (source.matches('h1,h2,h3,h4,h5,h6')) continue;
        }
        if (!info.preview && info.center && /^(padding|margin)-top$/.test(prop) && value.endsWith('%') && parseFloat(value)>=20) {
          target.dataset.editionOpeningSpace=value;
          continue;
        }
        if (!info.preview && prop === 'font-size' && /^(p|h[1-6])$/.test(source.localName) && /[0-9](?:%|em|rem|px|pt)$/.test(value)) {
          target.style.fontSize='max(var(--reader-label-size),'+value+')';
        } else target.style.setProperty(prop,value);
      }
    };
  };
}

function editionLabel(text = '') {
  return text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}

function editionChapterLabel(text) {
  return /^(?:chapitre|chapter|capitulo|capitolo|kapitel) (?:\p{L}+|\d+[a-z]?)(?: |$)/u.test(editionLabel(text));
}

function editionChapterOrdinal(text) {
  const number = editionLabel(text);
  return /^(?:\d+[a-z]?|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix(?: (?:sept|huit|neuf))?|onze|douze|treize|quatorze|quinze|seize|vingt|one|two|three|four|five|six|seven|eight|nine|ten)$/u.test(number)
    || /^[IVXLCDM]{1,8}\.?$/u.test(text.trim());
}

function epubChapterHeadings(body, chapters) {
  const headings = new Map();
  const ids = new Map([...body.querySelectorAll('[id]')].map(node => [node.id,node]));
  const heading = 'h1,h2,h3,h4,h5,h6,[role="heading"]';
  const label = element => editionLabel(element?.textContent);
  const shortTitle = element => element && element.textContent.trim().length <= 150 && label(element);
  const chapterNumber = node => editionChapterLabel(node.textContent) || editionChapterOrdinal(node.textContent);
  const opening = body.querySelector(heading) || [...body.querySelectorAll('p')].slice(0,3).find(el =>
    chapterNumber(el) || chapters.some(chapter => label(el) && label(el) === editionLabel(chapter.label)));

  for (const chapter of chapters) {
    const anchor = ids.get(chapter.anchor);
    const direct = anchor?.closest(heading) || anchor?.querySelector(heading);
    const adjacent = anchor?.nextElementSibling;
    const candidate = direct || (!chapter.anchor ? opening : [anchor,adjacent].find(node =>
      node && (node.matches(heading) || node.matches('p') && (label(node) === editionLabel(chapter.label) || chapterNumber(node)))));
    if (shortTitle(candidate)) headings.set(candidate,'title');
  }
  const ordered = [...body.querySelectorAll(heading)];
  for (const node of [...headings.keys()]) {
    const following = node.nextElementSibling;
    // Le narrateur, la date ou le lieu, dans un ou deux titres plus petits juste après, sans texte entre les deux.
    for (let from=node, left=2; left; left--) {
      const next = ordered.find(item => from.compareDocumentPosition(item) & 4 && !from.contains(item));
      if (!next || headings.has(next) || !shortTitle(next) || chapterNumber(next)) break;
      const between = body.ownerDocument.createRange();
      between.setStartAfter(from);
      between.setEndBefore(next);
      if (between.toString().trim()) break;
      headings.set(next,'subtitle');
      from = next;
    }
    // Titre fait de deux lignes de texte simples (« 2 », puis « Vipères et Musclor »), de la même classe.
    if (node.matches('p') && following?.matches('p') && node.className && following.className === node.className &&
        chapterNumber(node) && label(following) && following.textContent.trim().length <= 80 && !chapterNumber(following)) {
      headings.set(following,'subtitle');
      continue;
    }
    if (shortTitle(following) && !headings.has(following) && !chapterNumber(following) &&
        (following.matches(heading+', [role="doc-subtitle"]') || following.getAttribute('epub:type') === 'subtitle' ||
         /(?:^|[\s_-])(?:sous-?titre|subtitle)(?:$|[\s_-])/iu.test(following.className))) {
      headings.set(following,'subtitle');
    }
  }
  return headings;
}

// Où finit l'histoire : l'épilogue ou le dernier chapitre numéroté. -1 si un long texte sans nom connu suit
// (on ne sait pas s'il fait partie de l'histoire) : dans ce cas, pas de « Fin ».
function epubStoryEnd(sections, weights) {
  const after = /^(?:remerciements?|merci|acknowledg|playlist|bande[- ]son|notes?(?=$|[\s.:])|mots? de|lettre d|biographie|bio(?=$|[\s.:])|[àa] propos|l['’]aut|sommaire|table |glossaire|index|personnages|lexique|appendice|annexe|bibliographie|du m[eê]me|de la m[eê]me|d[ée]j[àa] paru|d[ée]couvr|dans la m[eê]me|extrait|excerpt|bonus|chapitre bonus|sneak|[àa] para[iî]tre|copyright|mentions|cr[ée]dits|trigger|avertissement|suivez|newsletter|r[ée]seaux|postface|inconnu|suite de la page)/iu;
  let last = -1;
  sections.forEach((info,position) => {
    if (info.story && !/^(?:prologue|interlude)/iu.test(info.label) || info.kind === 'body' && info.chapters.some(chapter => chapter.printedNumber)) last = position;
  });
  if (last < 0 || sections[last].chapters.length > 1) return -1;
  for (let position=last+1;position<sections.length;position++) {
    const info = sections[position];
    if (after.test(info.label)) break;
    if ((weights[position] || 0) < 600) continue;
    // L'éditeur a mis le titre « Épilogue » seul sur sa page : le texte vient juste après.
    if ((weights[last] || 0) > 20) return -1;
    last = position;
  }
  return last;
}

// Les lignes d'un en-tête, dans l'ordre de la page. Chacune reçoit son rôle (data-reader-ligne) :
// « haut » (petit, avant le trait), « nom » (grand, après le trait), « titre » (grand, le trait dessous), « bas » (petit, après).
function dressEpubTitle(label, subtitles, language) {
  const text = node => (node?.textContent || '').replace(/\s+/gu,' ').trim();
  // Enveloppe une partie du titre, comptée en caractères, sans toucher au texte.
  const wrap = (from,to,className) => {
    const range = document.createRange();
    const place = (offset,start) => {
      const walker = document.createTreeWalker(label,NodeFilter.SHOW_TEXT);
      let left = offset;
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (start ? left < node.length : left <= node.length) return [node,left];
        left -= node.length;
      }
      return [label,label.childNodes.length];
    };
    if (from === 0) range.setStart(label,0); else range.setStart(...place(from,true));
    if (to === label.textContent.length) range.setEnd(label,label.childNodes.length); else range.setEnd(...place(to,false));
    const box = document.createElement('span');
    box.className = className;
    box.append(range.extractContents());
    range.insertNode(box);
    return box;
  };
  const word = '(?:chapitre|chapter|cap[ií]tulo|capitolo|kapitel)\\s+[\\p{L}\\d]+(?:-[\\p{L}]+)*|prologue|[ée]pilogue|interlude';
  const raw = label.textContent;
  let head, part = null;
  const cut = [...label.childNodes].find((node,at,all) => node.nodeName === 'BR' && all.slice(0,at).some(text) && all.slice(at+1).some(text));
  // « 2 » puis « Sierra » à la ligne, ou « I – Le tartuffe » d'un seul tenant.
  const joined = !cut && raw.match(new RegExp('^(\\s*(?:'+word+'|\\d{1,3}|[IVX]{1,7}))(\\s*[–—:.]\\s+|\\s+-\\s+)(?=\\S)(.+)$','isu'));
  if (cut) {
    const range = document.createRange();
    range.setStart(label,0);
    range.setEndAfter(cut);
    const before = range.toString().length;
    head = document.createElement('span');
    head.className = 'reader-chapter-tete';
    head.append(range.extractContents());
    part = wrap(0,raw.length-before,'reader-chapter-part');
    label.prepend(head);
  } else if (joined) {
    part = wrap(joined[1].length+joined[2].length,raw.length,'reader-chapter-part');
    wrap(joined[1].length,joined[1].length+joined[2].length,'reader-chapter-mute');
    head = wrap(0,joined[1].length,'reader-chapter-tete');
  } else {
    const dot = raw.match(/^\s*(?:\d{1,3}|[IVX]{1,7})(\s*\.\s*)$/u);
    if (dot) wrap(raw.length-dot[1].length,raw.length,'reader-chapter-mute');
    head = wrap(0,raw.length-(dot ? dot[1].length : 0),'reader-chapter-tete');
  }
  const first = text(head);
  const number = /^(?:\d{1,3}|[IVX]{1,7})\.?$/u.test(first) || /^\p{Lu}/u.test(first) && editionChapterOrdinal(first);
  if (number) {
    const chapter = /^en/iu.test(language) ? 'Chapter' : !language || /^fr/iu.test(language) ? 'Chapitre' : '';
    if (chapter) head.dataset.readerMot = chapter;
  }
  const numbered = number || new RegExp('^(?:'+word+')$','iu').test(first);
  const date = /\b(?:janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b|\b1[5-9]\d\d\b|\b20\d\d\b/iu;
  const later = /\bplus t(?:ard|[ôo]t)\W*$|\bavant\W*$/iu;
  const lines = [head,...(part ? [part] : []),...subtitles];
  const rest = lines.slice(1).filter(line => !date.test(text(line)));
  // Le nom ou le titre : la première ligne qui n'est ni une date, ni « Quatre ans plus tôt » quand un vrai nom suit.
  const name = numbered || later.test(first) ? rest.find(line => !later.test(text(line))) || (numbered ? rest[0] : null) : null;
  const main = name || head;
  const place = lines.indexOf(main);
  lines.forEach((line,at) => {
    line.dataset.readerLigne = at < place ? 'haut' : at > place ? 'bas' : name ? 'nom' : 'titre';
  });
  const length = text(main).length + (main.dataset.readerMot ? 9 : 0);
  if (length > 16) main.dataset.readerLong = length > 48 ? '3' : length > 26 ? '2' : '1';
  (subtitles.at(-1) || label.closest('[data-reader-chapter]') || label).dataset.readerDerniere = '';
}

// Présentation choisie par la lectrice le 27 décembre : « Chapitre 2 » en petit, un trait long, puis le nom ou le titre
// en grand ; sans nom, « Chapitre 3 » ou « Prologue » en grand et le trait dessous. Une grande première lettre sur deux
// lignes, « Fin » après la dernière phrase. Aucun texte n'est ajouté à la page (le mot « Chapitre » vient du style) :
// les repères et les annotations gardent leur place.
function dressEpubChapter(frame, {words = 0, end = false, language = ''} = {}) {
  const text = node => (node.textContent || '').replace(/\s+/gu,' ').trim();
  const titles = [...frame.querySelectorAll('[data-reader-chapter="title"]')];
  const paragraphs = [...frame.querySelectorAll('p')];
  const marked = [...frame.querySelectorAll('[data-reader-chapter]')];
  titles.forEach((title,rank) => {
    const label = title.querySelector('.reader-chapter-label') || title;
    const subtitles = [];
    for (let at=marked.indexOf(title)+1; marked[at]?.dataset.readerChapter === 'subtitle'; at++) subtitles.push(marked[at]);
    dressEpubTitle(label,subtitles,language);
    // Le filet et les lignes vides de l'éditeur, entre le titre et le récit, feraient double emploi avec le trait et ses marges.
    const nextTitle = titles[rank+1];
    for (const node of frame.querySelectorAll('p,hr')) {
      if (!(title.compareDocumentPosition(node) & 4) || title.contains(node) || node.dataset.readerChapter) continue;
      if (text(node) || node.querySelector('img') || nextTitle && nextTitle.compareDocumentPosition(node) & 4) break;
      node.dataset.readerFilet = '';
    }

    if (words < 250) return;
    let skipped = 0;
    for (const paragraph of paragraphs) {
      if (!(title.compareDocumentPosition(paragraph) & 4)) continue;
      if (nextTitle && nextTitle.compareDocumentPosition(paragraph) & 4) break;
      const line = text(paragraph);
      if (!line || title.contains(paragraph) || paragraph.dataset.readerChapter) continue;
      if (paragraph.closest('li,table,blockquote')) break;
      // Une date, un lieu, « Lettre n° 1 », « Chère Ella, » : le récit commence plus bas.
      if (skipped < 4 && line.length < 60 && (!/[.!?…»”"]$/u.test(line) || /plus t(?:ard|[ôo]t)\W*$/iu.test(line))) {skipped++;continue;}
      if (line.length < 20 || !/^\p{L}/u.test(line)) break;
      const initial = paragraph.querySelector('span');
      if (initial?.style.fontSize && text(initial).length === 1) {initial.style.removeProperty('font-size');initial.style.removeProperty('line-height');}
      paragraph.dataset.readerFirst = /^[JQÇ]/iu.test(line) ? 'longue' : '';
      break;
    }
  });
  if (!end) return;
  const blocks = [...frame.querySelectorAll('p,h1,h2,h3,h4,h5,h6,div,li')].filter(node => text(node) && !node.querySelector('p,h1,h2,h3,h4,h5,h6,div,li'));
  const last = blocks.at(-1);
  if (!last || last.closest('[data-reader-chapter]') || /^[àa] suivre|[àa] suivre\W*$/iu.test(text(last))) return;
  // Déjà écrit par l'éditeur : la même présentation, sans le répéter.
  if (/^(?:fin|the end)\W*$/iu.test(text(last))) last.dataset.readerFin = 'editeur';
  else frame.dataset.readerFin = '';
}

// Read only the uniform white matte around a small, standalone mark.
function clearPublisherMatte(image) {
  const {data,width,height} = image;
  const paper = i => data[i+3] >= 248 && Math.min(data[i],data[i+1],data[i+2]) >= 240 &&
    Math.max(data[i],data[i+1],data[i+2]) - Math.min(data[i],data[i+1],data[i+2]) <= 9;
  let border = 0, borderWhite = 0, white = 0, neutral = 0;
  for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
    const i = 4*(y*width+x);
    if (data[i+3] < 248) return null;
    if (x === 0 || x === width-1 || y === 0 || y === height-1) {
      border += 1;
      if (paper(i)) borderWhite += 1;
    }
    if (paper(i)) white += 1;
    else if (Math.max(data[i],data[i+1],data[i+2])-Math.min(data[i],data[i+1],data[i+2]) <= 12) neutral += 1;
  }
  const total = width*height;
  if (borderWhite < border*.85 || white < total*.52 || total-white < Math.max(12,total*.008) || white <= border) return null;
  const monochrome = neutral === total-white;
  if (monochrome) {
    // Recover antialiased ink and the paper inside letterforms.
    for (let i=0;i<data.length;i+=4) {
      const lightness = (data[i]+data[i+1]+data[i+2])/3;
      const alpha = 255-lightness;
      data[i] = data[i+1] = data[i+2] = 0;
      data[i+3] = lightness >= 240 ? 0 : alpha;
    }
  } else {
    const queue = new Uint32Array(total);
    let first = 0, last = 0;
    function add(offset) {
      if (!paper(offset*4)) return;
      data[offset*4+3] = 0;
      queue[last++] = offset;
    }
    for (let x=0;x<width;x++) {add(x);add(total-width+x);}
    for (let y=1;y<height-1;y++) {add(y*width);add(y*width+width-1);}
    while (first < last) {
      const offset = queue[first++];
      if (offset % width) add(offset-1);
      if ((offset+1) % width) add(offset+1);
      if (offset >= width) add(offset-width);
      if (offset < total-width) add(offset+width);
    }
    if (last < total*.46) return null;
  }
  return {monochrome};
}

async function adaptEpubPublisherMarks(fragment, pageWidth) {
  const decoded = [];
  for (const image of fragment.querySelectorAll('img')) {
    const width = image.naturalWidth, height = image.naturalHeight;
    if (width < 12 || height < 8 || width > Math.min(360,pageWidth*.5) || height > 130) continue;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d',{willReadFrequently:true});
      context.drawImage(image,0,0);
      const pixels = context.getImageData(0,0,width,height);
      const mark = clearPublisherMatte(pixels);
      if (!mark) continue;
      context.putImageData(pixels,0,0);
      image.src = canvas.toDataURL('image/png');
      image.dataset.readerPublisherMark = mark.monochrome ? 'ink' : 'colour';
      decoded.push(image.decode());
    } catch { /* Keep the embedded image when canvas processing is unavailable. */ }
  }
  await Promise.allSettled(decoded);
}

function pdfTitlePage(items, {titles,authors}) {
  const pageText = ' '+editionLabel(items.map(item => item.str || '').join(' '))+' ';
  const words = pageText.trim().split(/\s+/u);
  const matches = values => values.some(value => value && pageText.includes(' '+editionLabel(value)+' '));
  return words.length <= 85 && matches(titles) && matches(authors);
}

function uniformPdfPaper(context, left, top, width, height) {
  const {width:pageWidth,height:pageHeight} = context.canvas;
  if (left < 2 || top < 2 || left+width+2 >= pageWidth || top+height+2 >= pageHeight) return null;
  const edges = [
    context.getImageData(left-2,top-2,width+4,1),context.getImageData(left-2,top+height+1,width+4,1),
    context.getImageData(left-2,top,1,height),context.getImageData(left+width+1,top,1,height)
  ];
  const reference = edges[0].data.slice(0,3);
  return edges.every(({data}) => data.every((value,index) => index%4===3 ||
    Math.abs(value-reference[index%4]) <= 12)) ? reference : null;
}

function fullPdfIllustration(coordinates) {
  for (let i=0;i+5<coordinates.length;i+=6) {
    const points = coordinates.slice(i,i+6);
    const xs = [points[0],points[2],points[4]], ys = [points[1],points[3],points[5]];
    if (Math.max(...xs)-Math.min(...xs) >= .64 && Math.max(...ys)-Math.min(...ys) >= .38) return true;
  }
  return false;
}

function adaptPdfPublisherMarks(context, coordinates) {
  const {width:pageWidth,height:pageHeight} = context.canvas;
  const patches = [];
  for (let i=0;i+5<coordinates.length;i+=6) {
    // PDF.js records the top-left, bottom-left and top-right corners in page units.
    const [x,y,x2,y2,x3,y3] = coordinates.slice(i,i+6);
    if (Math.abs(x-x2) > .002 || Math.abs(y-y3) > .002) continue;
    const left = Math.round(x*pageWidth), top = Math.round(y*pageHeight);
    const width = Math.round(x3*pageWidth)-left, height = Math.round(y2*pageHeight)-top;
    if (width < 12 || height < 8 || width > pageWidth*.42 || height > pageHeight*.14) continue;
    const paper = uniformPdfPaper(context,left,top,width,height);
    if (!paper || Math.min(...paper) >= 240) continue;
    const pixels = context.getImageData(left,top,width,height);
    const mark = clearPublisherMatte(pixels);
    if (!mark) continue;
    const ink = mark.monochrome && Math.max(...paper) < 100 ? [197,174,203] : null;
    for (let p=0;p<pixels.data.length;p+=4) {
      const alpha = pixels.data[p+3]/255;
      for (let channel=0;channel<3;channel++) {
        pixels.data[p+channel] = alpha*(ink?.[channel] ?? pixels.data[p+channel]) + (1-alpha)*paper[channel];
      }
      pixels.data[p+3]=255;
    }
    patches.push({pixels,left,top});
  }
  for (const patch of patches) context.putImageData(patch.pixels,patch.left,patch.top);
  return patches.length;
}

function decoratePdfChapter(result, context, viewport, items, outlineLabel) {
  if (viewport.rotation) return;
  const lines = [];
  for (const item of items) {
    if (!item.str?.trim() || !item.transform || Math.abs(item.transform[1]) > .1) continue;
    const [x,y] = viewport.convertToViewportPoint(item.transform[4],item.transform[5]);
    const size = item.height*viewport.scale;
    const right = x+item.width*viewport.scale;
    if (y <= 0 || y > viewport.height*.48 || size <= 0) continue;
    const row = lines.find(line => Math.abs(line.y-y) <= Math.max(1,size*.12));
    if (row) {
      row.left=Math.min(row.left,x); row.right=Math.max(row.right,right);
      row.text.push(item.str);
    } else lines.push({left:x,right,y,size,text:[item.str]});
  }
  for (const row of lines.sort((a,b) => a.y-b.y).slice(0,5)) {
    const label = row.text.join(' ');
    if (!editionChapterLabel(label) && (!outlineLabel || editionLabel(label)!==editionLabel(outlineLabel))) continue;
    const middle = (row.left+row.right)/2;
    const {width,height} = context.canvas;
    if (Math.abs(middle-width/2)>width*.025) continue;
    const length = width*.05, gap = width*.025;
    const y = Math.round(row.y-row.size*.35);
    const starts = [Math.round(row.left-gap-length),Math.round(row.right+gap)];
    if (starts[0]<width*.04 || starts[1]+length>width*.96) continue;
    const paper = starts.map(x => uniformPdfPaper(context,x,y,Math.ceil(length),1));
    if (paper.some(value => !value)) continue;
    for (const [index,x] of starts.entries()) {
      const rule = document.createElement('i');
      rule.setAttribute('aria-hidden','true');
      rule.className='reader-pdf-chapter-rule';
      rule.style.left = 100*x/width+'%';
      rule.style.top = 100*y/height+'%';
      rule.style.width = 100*length/width+'%';
      rule.style.color = Math.max(...paper[index]) < 115 ? '#b79abd' : '#8e5368';
      result.append(rule);
    }
    break;
  }
}

function formatRemainingReadingTime(minutes) {
  const hours=Math.floor(minutes/60), remainder=minutes%60;
  if (!hours) return remainder+' min';
  return hours+' h'+(remainder?' '+String(remainder).padStart(2,'0')+' min':'');
}

// Rythme de lecture (choix de la lectrice, 16 décembre) : appris à part pour chaque façon de lire.
// Romans : mots par minute. Mangas : secondes par page. Webtoons : secondes par longueur de bande,
// comptée en largeurs d'image (hauteur ÷ largeur), pour ne pas dépendre de l'écran.
// Chaque rythme garde les 60 dernières mesures ; le temps restant se calcule sur la moitié du milieu,
// pour qu'une pause (téléphone posé) ou des pages tournées en vitesse ne faussent pas l'estimation.
function createReadingPace() {
  const key = 'elp-rythme-lecture-v1';
  const KEEP = 60, NEEDED = 5;
  const RULES = {
    roman: {
      least: 20, // mots lus au moins entre deux mesures
      measure: (amount, ms) => amount * 60000 / ms,
      valid: (amount, ms, value) => ms >= 2000 && ms <= 600000 && value >= 40 && value <= 2000,
      minutes: (amount, value) => amount / value,
    },
    manga: {
      least: 0.5,
      measure: (amount, ms) => ms / 1000 / amount,
      valid: (amount, ms, value) => amount <= 3 && ms <= 300000 && value >= 1 && value <= 300,
      minutes: (amount, value) => amount * value / 60,
    },
    webtoon: {
      least: 0.3,
      measure: (amount, ms) => ms / 1000 / amount,
      valid: (amount, ms, value) => ms <= 600000 && value >= 0.5 && value <= 300,
      minutes: (amount, value) => amount * value / 60,
    },
  };
  let state = {roman: [], manga: [], webtoon: []};
  let legacy = null, seen, previous, stamp = 0;
  const clean = list => Array.isArray(list) ? list.map(Number).filter(value => Number.isFinite(value) && value > 0).slice(-KEEP) : [];
  // Rythme partagé entre les appareils du compte (réglages synchronisés), sinon celui gardé sur l'appareil.
  function adopt(stored) {
    if (!stored || typeof stored !== 'object') return;
    if (stored.words > 0 && stored.minutes > 0 && Number.isFinite(stored.words + stored.minutes)) legacy = {words: stored.words, minutes: stored.minutes};
    if (stored.v === 2) state = {roman: clean(stored.roman), manga: clean(stored.manga), webtoon: clean(stored.webtoon)};
    stamp = Math.max(stamp, Number(stored.at) || 0);
  }
  try {
    const shared = globalThis.ElpSharedPreferences?.get('readingPace');
    seen = shared;
    adopt(shared && typeof shared === 'object' ? shared : JSON.parse(localStorage.getItem(key) || '{}'));
  } catch {}
  // Mesures arrivées d'un autre appareil pendant que la liseuse était ouverte : reprises seulement si elles
  // sont plus récentes que les dernières pages lues ici (une copie plus ancienne du serveur ne les efface pas).
  function refresh() {
    const shared = globalThis.ElpSharedPreferences?.get('readingPace');
    if (!shared || shared === seen) return;
    seen = shared;
    if ((Number(shared.at) || 0) > stamp) adopt(shared);
  }
  function typical(kind) {
    const values = state[kind] || [];
    if (values.length < NEEDED) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const from = Math.floor(sorted.length / 4), to = Math.max(from + 1, Math.ceil(sorted.length * 3 / 4));
    const middle = sorted.slice(from, to);
    return middle.reduce((sum, value) => sum + value, 0) / middle.length;
  }
  function save() {
    // words et minutes restent pour les versions précédentes de l'app, le temps qu'elles se mettent à jour.
    const roman = typical('roman');
    stamp = Math.max(Date.now(), stamp + 1);
    const value = {...(roman ? {words: Math.round(roman * 10), minutes: 10} : legacy || {}), samples: Math.min(10, state.roman.length),
      v: 2, at: stamp, roman: state.roman, manga: state.manga, webtoon: state.webtoon};
    seen = value;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
    globalThis.ElpSharedPreferences?.put('readingPace', value);
  }

  // position : mots lus (roman), pages passées (manga) ou largeurs de bande passées (webtoon).
  function observe(kind, position, forward) {
    if (document.hidden || !RULES[kind] || !Number.isFinite(position)) { previous = undefined; return; }
    refresh();
    const now = performance.now();
    const last = previous;
    previous = {kind, position, time: now};
    if (!forward || !last || last.kind !== kind) return;
    const rule = RULES[kind];
    const amount = position - last.position, ms = now - last.time;
    if (!(amount > 0) || !(ms > 0)) return;
    // Trop peu lu depuis la dernière mesure : on continue de compter depuis elle.
    if (amount < rule.least) { if (ms <= 600000) previous = last; return; }
    const value = rule.measure(amount, ms);
    if (!Number.isFinite(value) || !rule.valid(amount, ms, value)) return;
    state[kind] = [...state[kind], Math.round(value * 10) / 10].slice(-KEEP);
    save();
  }

  return {
    observe,
    pause() { previous = undefined; },
    // Minutes restantes pour la quantité donnée (mots, pages ou largeurs de bande), ou null tant que le rythme s'apprend.
    remaining(kind, amount) {
      refresh();
      const value = typical(kind);
      if (value === null || !RULES[kind] || !Number.isFinite(amount)) return null;
      return Math.max(1, Math.ceil(RULES[kind].minutes(Math.max(0, amount), value)));
    },
  };
}

// Page de titre ou de garde numérisée : papier clair (même teinté ou en dégradé), encre sombre, presque pas de couleur.
// Le papier devient transparent et l'encre reprend la couleur du texte en mode Nuit. Les photos et couvertures en couleur restent intactes.
async function adaptEpubScanPage(image) {
  const width = image.naturalWidth, height = image.naturalHeight;
  if (width < 200 || height < 200 || image.dataset.readerPublisherMark) return;
  try {
    const probe = document.createElement('canvas');
    probe.width = probe.height = 48;
    const probeContext = probe.getContext('2d',{willReadFrequently:true});
    probeContext.drawImage(image,0,0,48,48);
    const sample = probeContext.getImageData(0,0,48,48).data;
    const levels = [];
    let calm = 0, opaque = 0;
    for (let p=0;p<sample.length;p+=4) {
      if (sample[p+3] < 245) continue;
      opaque++;
      const r = sample[p], g = sample[p+1], b = sample[p+2];
      if (Math.max(r,g,b)-Math.min(r,g,b) < 42) calm++;
      levels.push(r*.2126+g*.7152+b*.0722);
    }
    if (opaque < 2000) return;
    const sorted = [...levels].sort((a,b) => a-b);
    const paper = sorted[Math.floor(sorted.length*.8)], ink = sorted[Math.floor(sorted.length*.02)];
    const paperShare = levels.filter(level => level > paper-45).length/opaque;
    if (!(paper > 165 && paper-ink > 70 && calm/opaque > .96 && paperShare > .7)) return;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1,2000/Math.max(width,height));
    canvas.width = Math.max(1,Math.round(width*scale));
    canvas.height = Math.max(1,Math.round(height*scale));
    const context = canvas.getContext('2d',{willReadFrequently:true});
    context.drawImage(image,0,0,canvas.width,canvas.height);
    const bitmap = context.getImageData(0,0,canvas.width,canvas.height), pixels = bitmap.data;
    const top = paper-45, floor = Math.min(ink,top-60);
    for (let p=0;p<pixels.length;p+=4) {
      const gray = pixels[p]*.2126+pixels[p+1]*.7152+pixels[p+2]*.0722;
      pixels[p+3] = Math.round(pixels[p+3]*Math.max(0,Math.min(1,(top-gray)/Math.max(1,top-floor))));
      pixels[p] = 73; pixels[p+1] = 58; pixels[p+2] = 59;
    }
    context.putImageData(bitmap,0,0);
    image.src = canvas.toDataURL('image/png');
    image.dataset.readerPublisherMark = 'ink';
    await image.decode();
  } catch { /* L'image d'origine reste affichée si le canevas est indisponible. */ }
}
