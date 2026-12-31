// Où finit l'histoire : l'épilogue ou le dernier chapitre numéroté. -1 si un long texte sans nom connu suit
// (on ne sait pas s'il fait partie de l'histoire) : dans ce cas, pas de « Fin ».
function epubStoryEnd(sections, weights) {
  const after = /^(?:remerciements?|merci|acknowledg|playlist|bande[- ]son|notes?(?=$|[\s.:])|mots? de|lettre d|biographie|bio(?=$|[\s.:])|[àa] propos|l['’]aut|sommaire|table |glossaire|index|personnages|lexique|appendice|annexe|bibliographie|du m[eê]me|de la m[eê]me|d[ée]j[àa] paru|d[ée]couvr|dans la m[eê]me|extrait|excerpt|bonus|chapitre bonus|sneak|[àa] para[iî]tre|copyright|mentions|cr[ée]dits|trigger|avertissement|suivez|newsletter|r[ée]seaux|postface|inconnu|suite de la page)/iu;
  let last = -1;
  sections.forEach((info,position) => {
    if (info.story && !/^(?:prologue|interlude|(?:chapitre )?bonus)/iu.test(info.label) || info.kind === 'body' && info.chapters.some(chapter => chapter.printedNumber)) last = position;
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

// Page qui ne porte qu'un titre (« Chapitre 1 » d'un côté, le texte sur la page d'après) ou nouvelle partie du livre,
// numéro à rappeler, titre dessiné : ce que chaque section doit aux autres, une fois tout le livre lu.
function epubLinks(sections,weights,book) {
  const real = label => label && !/^(?:inconnu.*|[a-z]{1,4}[\dA-Z]+[a-zA-Z\d]*|part\d+|chapitre|chapter)$/u.test(label);
  sections.forEach((info,position) => {
    // Un épilogue nommé par un prénom ou une date, un chapitre bonus : encore l'histoire.
    if (info.kind === 'matter' && !info.story && !info.cover && !info.plate && !info.titlePage && weights[position] >= 250 && info.lines.length &&
        (/^(?:chapitre )?bonus/iu.test(info.label) || info.lines.some(line => book.known(epubName(line,true)) || epubWhen(line)))) info.story = true;
  });
  // « 2. Enfin prête » : le numéro, puis le nom.
  const lead = text => {
    const cut = (text || '').match(/^((?:chapitre|chapter)\s+[\p{L}\d]+(?:-\p{L}+)*(?:\s+et\s+une?)?|\d{1,3}|[IVXLC]{1,7})\s*[.:–—-]\s*(\S.*)$/iu);
    return cut && epubNumberLine(cut[1]) ? epubNamedPart(cut[2]) ? cut[2] : cut[1] : epubNumberLine(text || '') || epubNamedPart(text || '') ? text : '';
  };
  sections.forEach((info,position) => {
    const next = sections[position+1], first = info.lines[0] || info.label || '';
    if (!(info.kind === 'body' || info.story) || info.plate || info.cover || info.titlePage || info.images || !next || weights[position] > 60) return;
    const number = info.lines.map(lead).find(Boolean) || lead(info.label);
    const bare = weights[position] <= info.lines.join(' ').split(/\s+/u).length+4;
    if ([first,info.label].some(line => epubPartLine(line.replace(/\s*[:–—-]\s.*$/u,''))) || !number && bare && info.lines.length && position > 2 && (epubNumberLine(next.label) || next.chapters[0]?.printedNumber || epubWhen(first)) ||
        number && bare && /^[IVX]+$/u.test(first) && /^\d/u.test(next.label)) info.alone = 'partie';
    else if (number && (next.kind === 'body' || next.story) && weights[position+1] > 100) {
      info.alone = 'chapitre';
      if (!next.lines.some(lead) && !lead(next.label)) next.reminder = number;
    }
  });
  // Le numéro que seul le sommaire donne (« Chapitre 1 - La voleuse » pour un titre « La voleuse » sous un dessin).
  for (const info of sections) {
    if (!info.listed || !real(info.label) || info.lines.some(line => epubNumberLine(line) || epubNamedPart(line))) continue;
    const cut = info.label.match(/^((?:[Cc]hapitre|CHAPITRE|[Cc]hapter|CHAPTER)\s+[\p{L}\d]+(?:-\p{L}+)*|\d{1,3}|[IVXLC]{1,7})(?:\s*[–—:.]\s+|\s+-\s+|$)(.*)$/u);
    const told = info.label.match(/^(\p{Lu}[\p{L}'’ -]{1,24}?)\s+-\s+(\d{1,3})\.\s*(.+)$/u);
    if (told) info.drawn = {number:told[2],title:told[3],teller:told[1]};
    else if (cut) info.drawn = {number:cut[1],title:cut[2]};
    else if (epubNamedPart(info.label)) info.drawn = {number:info.label,title:''};
  }
}

// Coupe un titre en lignes, comptées en caractères, sans toucher au texte.
function epubTitleLines(node,book) {
  const heading = /^h\d$/u.test(node.localName);
  const wrap = (from,to,className) => {
    const range = document.createRange();
    const place = (offset,start) => {
      const walker = document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
      let left = offset;
      while (walker.nextNode()) {
        const item = walker.currentNode;
        if (start ? left < item.length : left <= item.length) return [item,left];
        left -= item.length;
      }
      return [node,node.childNodes.length];
    };
    range.setStart(...place(from,true));
    range.setEnd(...place(to,false));
    const box = document.createElement('span');
    box.className = className;
    box.append(range.extractContents());
    range.insertNode(box);
    return box;
  };
  const raw = node.textContent;
  const breaks = [];
  const walker = document.createTreeWalker(node,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
  let size = 0;
  while (walker.nextNode()) {
    const item = walker.currentNode;
    if (item.nodeType === 3) size += item.length; else if (item.localName === 'br') breaks.push({at:size,node:item});
  }
  let parts = [];
  [0,...breaks.map(item => item.at)].forEach((from,at,all) => {
    const to = all[at+1] ?? size;
    const said = raw.slice(from,to);
    if (said.trim()) parts.push({from:from+said.length-said.trimStart().length,to:to-said.length+said.trimEnd().length});
  });
  const said = part => raw.slice(part.from,part.to).replace(/\s+/gu,' ').trim();
  const kindOf = text => parts.length === 1 && node.dataset.readerGenre !== undefined ? node.dataset.readerGenre : epubLineKind(text,book,{heading});
  const word = '(?:chapitre|chapter|cap[ií]tulo|capitolo|kapitel)\\s+[\\p{L}\\d]+(?:-[\\p{L}]+)*(?:\\s+et\\s+une?)?|(?:partie|part|acte|livre)\\s+[\\p{L}\\d]+|prologue|[ée]pilogue|interlude|(?:chapitre\\s+)?bonus';
  const joined = parts.length === 1 && raw.match(new RegExp('^(\\s*(?:'+word+'|\\d{1,3}|[IVXLC]{1,7}))(\\s*[–—:]\\s*|\\s*\\.\\s*|\\s+-\\s+|\\s+(?=[«“]))(?=\\S)(.+)$','isu'));
  let hush = null;
  if (joined && /[\p{L}\p{N}…]/u.test(joined[3])) {
    const cut = joined[1].length, rest = cut+joined[2].length;
    parts = [{from:0,to:cut},{from:rest,to:size}];
    hush = {from:cut,to:rest};
  }
  const lines = [];
  for (const part of parts) {
    const kind = kindOf(said(part)), last = lines.at(-1);
    // « 13 janvier 2018 », à la ligne « Québec » : la date et son lieu.
    if (last?.kind === 'moment' && !kind) {lines.push({...part,kind:'moment'});continue;}
    const chapterWord = last && /^(?:chapitre|chapter)$/iu.test(said(last)) && kind === 'numero';
    if (last && (chapterWord || !last.kind && !kind)) {last.to = part.to;last.kind = chapterWord ? 'numero' : '';}
    else lines.push({...part,kind});
  }
  // Un retour à la ligne au milieu d'un titre devient une espace : la ligne se recoupe toute seule selon l'écran.
  for (const item of breaks) {
    const inside = lines.some(line => line.from < item.at && item.at < line.to);
    if (inside && !/\s$/u.test(raw.slice(0,item.at)) && !/^\s/u.test(raw.slice(item.at))) {
      const space = document.createElement('span');
      space.className = 'reader-chapter-espace';
      item.node.before(space);
    }
    item.node.classList.add('reader-chapter-mute');
  }
  if (hush && hush.to > hush.from) wrap(hush.from,hush.to,'reader-chapter-mute');
  for (const line of lines) {
    line.text = said(line);
    // « 43. », « - 3 - » : le numéro seul, sans le point ni les tirets.
    if (line.kind === 'numero' || line.kind === 'mot') {
      const text = raw.slice(line.from,line.to);
      const lead = text.match(/^[\s–—-]*/u)[0].length, tail = text.match(/[\s.:–—-]*$/u)[0].length;
      if (tail && lead+tail < text.length) wrap(line.to-tail,line.to,'reader-chapter-mute');
      if (lead && lead+tail < text.length) wrap(line.from,line.from+lead,'reader-chapter-mute');
    }
    line.node = lines.length > 1 || node.querySelector('img') ? wrap(line.from,line.to,'reader-chapter-part') : node;
  }
  return lines;
}

function dressEpubChapter(frame,{words = 0,end = false,language = '',book = null,alone = '',reminder = '',drawn = null} = {}) {
  const text = epubText;
  const groups = new Map();
  for (const node of frame.querySelectorAll('[data-reader-chapter]')) {
    const key = node.dataset.readerGroupe;
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(node);
  }
  const chapterWord = /^en/iu.test(language) ? 'Chapter' : !language || /^(?:fr|und)/iu.test(language) ? 'Chapitre' : '';
  const bare = value => /^(?:\d{1,3}|[IVXLC]{1,8})$/u.test(value) || !/^(?:chapitre|chapter)/iu.test(value) && /^\p{Lu}/u.test(value) && editionChapterOrdinal(value);
  const follows = (node,other) => Boolean(node.compareDocumentPosition(other) & 4);
  let rank = 0;
  const openings = [];
  const gap = (from,to) => {const range = document.createRange();range.setStartAfter(from);range.setEndBefore(to);return range.toString().trim();};
  // Le titre dessiné manque dans le fichier : le sommaire le donne quand même.
  if (!groups.size && drawn && words > 100) {
    const box = document.createElement('p');
    box.dataset.readerChapter = 'image';
    frame.prepend(box);
    groups.set('1',[box]);
  }
  for (const [key,nodes] of groups) {
    const middle = key.startsWith('m');
    const titled = nodes.some(node => node.dataset.readerChapter === 'titre');
    let lines = [];
    for (const node of nodes) {
      const role = node.dataset.readerChapter;
      if (role === 'image') {
        if (/1001 ?ebook|1001\.|z-?lib|epubor/iu.test(node.dataset.source || '')) {node.dataset.readerFilet='';continue;}
        lines.push({node,kind:'image',missing:node.localName !== 'img'});
      } else if (role === 'filet') node.dataset.readerFilet = '';
      else if (role === 'citation' || role === 'signature') lines.push({node,kind:role,text:text(node)});
      else for (const line of epubTitleLines(node,book)) lines.push(line);
    }
    lines.sort((a,b) => a.node === b.node ? 0 : follows(a.node,b.node) ? -1 : 1);
    // Une petite note dessinée juste avant « Titre, Artiste » : c'est la chanson du chapitre.
    const icon = image => {
      const wide = Number(image?.node.getAttribute('width')), high = Number(image?.node.getAttribute('height'));
      return image?.kind === 'image' && wide > 0 && wide <= 220 && wide/high > .5 && wide/high < 2;
    };
    lines.forEach((line,at) => {
      const note = [lines[at-1],lines[at+1]].find(image => icon(image) && (image === lines[at-1] || line.node?.contains(image.node)));
      if (note && !/^(?:citation|signature|image|numero|narrateur)$/u.test(line.kind) && !epubWhen(line.text)) line.kind = 'chanson';
    });
    // Un second dessin collé à « Titre, Artiste » est la note de musique de l'éditeur (Embrumes).
    lines.forEach((line,at) => {
      const mark = lines[at+1];
      if (/^(?:|moment|bas)$/u.test(line.kind) && mark?.kind === 'image' && !mark.missing && lines.slice(0,at).some(other => other.kind === 'image') && line.node.closest('h1,h2,h3,h4,h5,h6,p')?.contains(mark.node) && /^[^,]{2,}, [^,]{2,}$/u.test(line.text) && !epubWhen(line.text)) {
        line.kind = 'chanson';
        mark.song = true;
      }
    });
    // Lignes que le livre n'écrit pas ici : le numéro du sommaire, le rappel de la page d'avant, le titre d'un dessin.
    const told = [];
    const tell = (value,kind) => {
      const node = document.createElement('span');
      node.dataset.readerTexte = value;
      told.push({node,kind,text:value,told:true});
    };
    const numbered = lines.some(line => line.kind === 'numero' || line.kind === 'mot');
    // Une page sans titre : le prénom écrit sous la citation est celui de la narratrice (« Moon »).
    const signed = lines.filter(line => line.kind === 'signature');
    if (!titled && !numbered && signed.length === 1 && epubName(signed[0].text) && !/\s/u.test(signed[0].text) && !lines.some(line => line.kind === 'narrateur')) signed[0].kind = 'narrateur';
    if (!middle && !rank && !numbered) {
      if (reminder) tell(reminder.replace(/\W+$/u,''),'numero');
      else if (drawn && (titled || lines[0]?.kind === 'image')) {
        tell(drawn.number,'numero');
        const dated = lines.every(line => !line.text || line.kind === 'moment' || /^(?:citation|signature)$/u.test(line.kind));
        if ((!titled || dated) && drawn.title) tell(drawn.title,'');
        if (!titled && drawn.teller) tell(drawn.teller,'narrateur');
      }
    }
    if (!lines.length) continue;
    // Un seul prénom raconte : le nom suivant, dans un titre, est un lieu.
    lines.filter(line => line.kind === 'narrateur').slice(1).forEach(line => {if (/^h\d$/u.test(line.node.closest('h1,h2,h3,h4,h5,h6')?.localName || '') && !/\d ans/u.test(line.text)) line.kind = 'moment';});
    const all = [...told,...lines];
    const number = all.find(line => line.kind === 'numero' || line.kind === 'mot');
    const main = middle && lines[0].kind === 'moment' && !lines.some(line => line.kind === 'narrateur') ? lines[0] : all.find(line => line !== number && (line.kind === '' || line.kind === 'narrateur')) || number ||
      all.find(line => line.kind === 'moment') || null;
    if (!main) {
      for (const node of nodes) {delete node.dataset.readerChapter;delete node.dataset.readerGroupe;}
      continue;
    }
    // « Jeudi soir », « Naples » : une ligne sans genre collée à une date en fait partie.
    lines.forEach((line,at) => {
      if (!line.kind && line !== main && line.text.length < 60 && [lines[at-1],lines[at+1]].some(other => other?.kind === 'moment' && other !== main)) line.kind = 'moment';
    });
    for (const line of all) {
      if (line.kind !== 'image') line.node.dataset.readerLigne = line === main ? number && number !== main ? 'nom' : 'titre' : line === number ? 'haut' :
        line.kind === 'numero' && /^jour/iu.test(line.text) ? 'moment' : {'':'bas',mot:'bas',numero:'bas',avis:'bas'}[line.kind] ?? line.kind;
    }
    if (number && chapterWord && alone !== 'partie' && number.kind === 'numero') {
      const value = number.text.replace(/^\W+|\W+$/gu,'');
      if (bare(value)) number.node.dataset.readerMot = chapterWord;
    }
    lines.forEach((line,at) => {
      if (line.kind === 'citation' && lines[at-1]?.kind !== 'citation') line.node.dataset.readerCitation = 'debut';
      const under = other => /^(?:bas|moment|narrateur)$/u.test(other.node.dataset.readerLigne);
      if (under(line) && !lines.slice(0,at).some((other,rank) => under(other) && lines.slice(0,rank).some(item => item.kind === 'citation')) && lines.slice(0,at).some(item => item.kind === 'citation')) line.node.dataset.readerCitation = 'apres';
      if (line.kind === 'chanson' && /^[♫♪🎵🎶#]/u.test(line.text)) line.node.dataset.readerNote = '';
    });
    const length = main.text.length+(main.node.dataset.readerMot ? 9 : 0);
    if (length > 16) main.node.dataset.readerLong = length > 48 ? '3' : length > 26 ? '2' : '1';
    // Une petite note de musique dessinée ferait double emploi avec celle de la chanson.
    const song = lines.find(line => line.kind === 'chanson');
    for (const line of lines) if (line.kind === 'image' && !line.missing) {
      if (line.song || song && icon(line) || lines.some(other => /^(?:chanson|citation|signature)$/u.test(other.kind) && other.node.closest('p')?.contains(line.node))) line.node.dataset.readerFilet = '';
      else line.node.dataset.readerDessin = drawn && !titled ? 'titre' : '';
    }
    const shown = lines.filter(line => !('readerFilet' in line.node.dataset) && !lines.some(other => other !== line && other.node.contains(line.node)));
    const boxes = envelop(shown.map(line => line.node));
    boxes[0].prepend(...told.map(line => line.node));
    // La chanson passe avant « Chapitre 3 », même écrite dans un bloc plus bas : elle s'affiche en haut et sa ligne se cache.
    if (!middle && lines.filter(line => line.kind === 'chanson').length === 1) for (const line of lines) if (line.kind === 'chanson' && !boxes[0].contains(line.node)) {
      const node = document.createElement('span');
      Object.assign(node.dataset,{readerTexte:line.text,readerLigne:'chanson'},'readerNote' in line.node.dataset ? {readerNote:''} : {});
      boxes[0].append(node);
      line.node.dataset.readerRepris = '';
    }
    // Rangé dans un autre bloc que le titre, le dessin le rejoint : il se place au-dessus. Une image ne porte aucun texte.
    if (!middle) boxes[0].append(...lines.filter(line => line.kind === 'image' && 'readerDessin' in line.node.dataset && !boxes[0].contains(line.node)).map(line => line.node));
    // Le prénom est dans une autre partie de la page, après la citation : « Chapitre 1 » reste le titre.
    const quoted = lines.findIndex(line => line.kind === 'citation');
    if (number && main !== number && boxes.length > 1 && quoted > lines.indexOf(number) && quoted < lines.indexOf(main) && !boxes.find(box => box.contains(number.node)).contains(main.node)) {
      number.node.dataset.readerLigne = 'titre';
      main.node.dataset.readerLigne = 'narrateur';
      delete main.node.dataset.readerLong;
    }
    const chars = lines.reduce((sum,line) => sum+(line.text?.length || 0),0);
    for (const box of boxes) {
      if (chars > 700) box.dataset.readerEtendu = '';
      if (middle) box.dataset.readerMilieu = '';
      else if (rank && gap(openings.at(-1),box)) box.dataset.readerSuivant = '';
    }
    boxes[0].dataset.readerDebut = '';
    boxes.at(-1).dataset.readerDerniere = '';
    joinMoments(lines);
    if (!middle) {rank++;openings.push(boxes.at(-1));}
    // Les lignes vides et les filets de l'éditeur avant le récit feraient double emploi avec les marges.
    if (openings.length < 2 && !middle) for (const node of frame.querySelectorAll('p,hr')) {
      if (!follows(node,boxes[0])) break;
      if (!text(node) && !node.querySelector('img')) node.dataset.readerFilet = '';
    }
    for (const node of frame.querySelectorAll('p,hr,div')) {
      if (!follows(boxes.at(-1),node) || boxes.at(-1).contains(node)) continue;
      if (text(node) || node.querySelector('img')) break;
      node.dataset.readerFilet = '';
    }
  }

  // Réunit les lignes d'un en-tête dans une boîte, sans changer l'ordre du texte : la mise en page range seulement ce qui se voit.
  function envelop(nodes) {
    let parent = nodes[0].parentNode;
    while (!parent.contains(nodes.at(-1)) || nodes.some(node => node === parent)) parent = parent.parentNode;
    const child = node => {let at=node;while (at.parentNode !== parent) at = at.parentNode;return at;};
    const first = child(nodes[0]), last = child(nodes.at(-1));
    const rest = (from,to) => {const range = document.createRange();from(range);to(range);return range.toString().trim();};
    if (first !== last && rest(range => range.setStartAfter(nodes.at(-1)),range => range.setEndAfter(last))) {
      const inner = nodes.filter(node => last.contains(node));
      return [...envelop(nodes.filter(node => !last.contains(node))),...envelop(inner)];
    }
    if (first !== last && rest(range => range.setStartBefore(first),range => range.setEndBefore(nodes[0]))) {
      const inner = nodes.filter(node => first.contains(node));
      return [...envelop(inner),...envelop(nodes.filter(node => !first.contains(node)))];
    }
    const box = document.createElement('div');
    box.className = 'reader-entete';
    first.before(box);
    for (let at=first;at;) {const next = at === last ? null : at.nextSibling;box.append(at);at = next;}
    for (const node of nodes) for (let at=node.parentNode;at !== box;at=at.parentNode) at.dataset.readerConteneur = '';
    for (const node of box.querySelectorAll('p,hr,div,h1,h2,h3,h4,h5,h6')) {
      if (!text(node) && !node.querySelector('img,[data-reader-texte]') && !('readerConteneur' in node.dataset)) node.dataset.readerFilet = '';
    }
    return [box];
  }

  // « Quelques jours plus tard · Naples · 21 h 02 » : ces lignes tiennent sur une seule.
  function joinMoments(lines) {
    for (let at=0;at<lines.length;at++) {
      if (lines[at].kind !== 'moment' || lines[at].node.dataset.readerLigne !== 'moment') continue;
      const run = [lines[at]];
      while (lines[at+1]?.kind === 'moment' && lines[at+1].node.dataset.readerLigne === 'moment') run.push(lines[++at]);
      if (run.length < 2 || run.reduce((sum,line) => sum+line.text.length,0) > 120) continue;
      // Une virgule sépare déjà deux lignes : « 12 décembre 2016, Manhattan ».
      const joint = at => /[,;:]$/u.test(run[at-1].text) ? ' ' : ' \u00b7 ';
      // Rangées dans des blocs séparés, elles ne peuvent pas être réunies : la première affiche les suivantes.
      if (run.some(line => line.node.parentNode !== run[0].node.parentNode)) {
        run[0].node.dataset.readerSuite = run.slice(1).map((line,rank) => joint(rank+1)+line.text).join('');
        for (const line of run.slice(1)) line.node.dataset.readerRepris = '';
        continue;
      }
      const box = document.createElement('div');
      box.dataset.readerMoments = '';
      run[0].node.before(box);
      run.slice(1).forEach((line,rank) => {line.node.dataset.readerJoint = joint(rank+1);});
      for (let node=run[0].node;node;) {const next = node === run.at(-1).node ? null : node.nextSibling;box.append(node);node = next;}
    }
  }

  if (alone && rank) {
    frame.dataset.editionCenter = '';
    frame.dataset.readerSeul = alone;
  }
  const paragraphs = [...frame.querySelectorAll('p')];
  openings.forEach((opening,at) => {
    if (words < 250) return;
    let skipped = 0;
    for (const paragraph of paragraphs) {
      if (!follows(opening,paragraph) || opening.contains(paragraph)) continue;
      if (openings[at+1] && follows(openings[at+1],paragraph)) break;
      const line = text(paragraph);
      if (!line || paragraph.closest('.reader-entete')) continue;
      if (paragraph.closest('li,table,blockquote')) break;
      if (/center|right/u.test(paragraph.style.textAlign) && skipped < 4) {skipped++;continue;}
      // Une date, un lieu, « Lettre n° 1 », « Chère Ella, » : le récit commence plus bas.
      if (skipped < 4 && line.length < 60 && (!/[.!?…»”"]$/u.test(line) || epubWhen(line))) {skipped++;continue;}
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
  if (!last || last.closest('.reader-entete') || /^[àa] suivre|[àa] suivre\W*$/iu.test(text(last))) return;
  // Déjà écrit par l'éditeur : la même présentation, sans le répéter.
  if (/^(?:fin|the end)\W*$/iu.test(text(last))) last.dataset.readerFin = 'editeur';
  else frame.dataset.readerFin = '';
}

// Un dessin près du titre : son papier blanc devient transparent et son encre prend la couleur du texte.
// Une photo, ou un dessin qui remplit toute son image, reste comme elle est.
async function adaptEpubDrawing(image) {
  const width = image.naturalWidth, height = image.naturalHeight;
  const tiny = Math.min(width,height) < 60, band = tiny ? 1 : 2;
  if (width < 8 || height < 8 || image.dataset.readerPublisherMark) return;
  try {
    const scale = Math.min(1,1100/Math.max(width,height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(width*scale));
    canvas.height = Math.max(1,Math.round(height*scale));
    const context = canvas.getContext('2d',{willReadFrequently:true});
    context.drawImage(image,0,0,canvas.width,canvas.height);
    const bitmap = context.getImageData(0,0,canvas.width,canvas.height), pixels = bitmap.data;
    let edge = 0, edgeClear = 0, clear = 0, grey = 0, ink = 0, empty = 0;
    const total = canvas.width*canvas.height;
    for (let y=0,p=0;y<canvas.height;y++) for (let x=0;x<canvas.width;x++,p+=4) {
      const low = Math.min(pixels[p],pixels[p+1],pixels[p+2]), high = Math.max(pixels[p],pixels[p+1],pixels[p+2]);
      const paper = pixels[p+3] < 20 || low >= 236;
      if (pixels[p+3] < 20) empty++;
      if (x < band || y < band || x >= canvas.width-band || y >= canvas.height-band) {edge++;if (paper) edgeClear++;}
      if (paper) clear++; else {ink++;if (high-low <= 26) grey++;}
    }
    if (edgeClear < edge*(tiny ? .55 : .8) || clear < total*(tiny ? .25 : .4) || !ink) return;
    const monochrome = grey > ink*.97;
    if (empty > total*.3) {
      // Déjà sans papier : une encre noire serait invisible la nuit.
      if (monochrome) image.dataset.readerPublisherMark = 'ink';
      return;
    }
    for (let p=0;p<pixels.length;p+=4) {
      const low = Math.min(pixels[p],pixels[p+1],pixels[p+2]);
      const alpha = Math.max(0,Math.min(1,(246-low)/(monochrome ? 226 : 246)));
      for (let c=0;c<3;c++) pixels[p+c] = monochrome ? [58,42,46][c] : alpha ? Math.max(0,Math.min(255,(pixels[p+c]-255*(1-alpha))/alpha)) : 0;
      pixels[p+3] = Math.round(pixels[p+3]*alpha);
    }
    context.putImageData(bitmap,0,0);
    image.src = canvas.toDataURL('image/png');
    image.dataset.readerPublisherMark = monochrome ? 'ink' : 'colour';
    await image.decode();
  } catch { /* L'image d'origine reste affichée si le canevas est indisponible. */ }
}
