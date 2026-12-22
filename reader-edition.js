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
  for (const node of [...headings.keys()]) {
    const following = node.nextElementSibling;
    if (shortTitle(following) && !headings.has(following) && !chapterNumber(following) &&
        (following.matches(heading+', [role="doc-subtitle"]') || following.getAttribute('epub:type') === 'subtitle' ||
         /(?:^|[\s_-])(?:sous-?titre|subtitle)(?:$|[\s_-])/iu.test(following.className))) {
      headings.set(following,'subtitle');
    }
  }
  return headings;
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
