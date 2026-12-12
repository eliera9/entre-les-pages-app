// Le petit livre de « L’histoire du tome » : cinq pages à feuilleter (couverture, précédemment,
// qui est qui, le moment qui m’a marquée, ma citation), en lecture et en écriture,
// et le rappel « Précédemment… » qui monte du bas par-dessus la liseuse.
(function () {
  const sides = ['left', 'right'];
  // Dessins de la couverture : en haut à gauche contre la couverture, en bas de la page.
  const sideDefaults = {left: {angle: -35}, right: {angle: 10}};
  const months = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  let nextId = 0;

  const string = value => typeof value === 'string' ? value : '';
  const safeImage = value => /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(string(value))
    || /^elp-storage:[0-9a-f-]{36}\/recap-[0-9a-f]{32}$/.test(string(value)) ? value : '';
  const clamp = (value, min, max, fallback = 0) =>
    Number.isFinite(value) ? Math.round(Math.max(min, Math.min(max, value))) : fallback;
  const clean = (value, max = 4000) => string(value).replace(/\r\n?/g, '\n').trim().slice(0, max);
  const line = (value, max = 120) => string(value).replace(/\s+/g, ' ').trim().slice(0, max);

  function normalizeArt(art) {
    const src = safeImage(typeof art === 'string' ? art : art?.src);
    if (!src) return null;
    const result = {src};
    // Line art changé en encre : l’app lui donne la couleur du thème (prune en Clair, lilas en Nuit).
    if (art?.ink === true) result.ink = true;
    return result;
  }

  function normalizeRecap(source) {
    // Avant le petit livre, les dessins étaient penchés de ±7° : ils prennent les places du livre.
    const current = source?.v === 2;
    const illustrations = {};
    for (const side of sides) {
      const raw = source?.illustrations?.[side];
      const art = normalizeArt(raw);
      if (!art) continue;
      illustrations[side] = {
        ...art,
        angle: current ? clamp(raw?.angle, -60, 60, sideDefaults[side].angle) : sideDefaults[side].angle,
        size: clamp(raw?.size, 60, 170, 100),
      };
      // Place déplacée à la main, en part de la largeur de la page (0 = place d'origine).
      const x = Number(raw?.x), y = Number(raw?.y);
      if (current && Number.isFinite(x) && x) illustrations[side].x = Math.round(Math.max(-1, Math.min(1, x)) * 1000) / 1000;
      if (current && Number.isFinite(y) && y) illustrations[side].y = Math.round(Math.max(-1.6, Math.min(1.6, y)) * 1000) / 1000;
    }
    const characters = (Array.isArray(source?.characters) ? source.characters : [])
      .map(person => {
        const entry = {name: line(person?.name, 80), role: line(person?.role, 120), src: safeImage(person?.src ?? person?.image)};
        if (entry.src && person?.ink === true) entry.ink = true;
        return entry;
      })
      .filter(person => person.name || person.role || person.src);
    const moment = {chapter: line(source?.moment?.chapter, 12), text: clean(source?.moment?.text)};
    const momentArt = normalizeArt(source?.moment?.art);
    if (momentArt) moment.art = momentArt;
    const quote = {text: clean(source?.quote?.text, 1200), who: line(source?.quote?.who, 80), chapter: line(source?.quote?.chapter, 12)};
    const quoteArt = normalizeArt(source?.quote?.art);
    if (quoteArt) quote.art = quoteArt;
    return {v: 2, text: clean(source?.text, 12000), illustrations, characters, moment, quote};
  }

  function recapHasContent(recap) {
    return Boolean(recap && (recap.text || recap.characters?.length || Object.keys(recap.illustrations || {}).length
      || recap.moment?.text || recap.moment?.art || recap.quote?.text || recap.quote?.art));
  }
  // Le petit livre ne montre plus que le récit (« Précédemment » ou « L’histoire du livre ») :
  // c'est lui qui dit s'il y a quelque chose à lire.
  function recapHasStory(recap) {
    return Boolean(recap?.text);
  }

  function readTomeRecap(book) {
    if (book && Object.hasOwn(book, 'tomeRecap')) return normalizeRecap(book.tomeRecap);
    const sheet = book?.readingSheet;
    return normalizeRecap({text: sheet?.story, illustrations: sheet?.illustrations, characters: sheet?.characters});
  }

  function decodeImage(file, maximum) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      const release = () => URL.revokeObjectURL(url);
      image.onload = () => {
        try {
          const longest = Math.max(image.naturalWidth, image.naturalHeight);
          if (!longest) throw new Error('Image vide');
          const scale = Math.min(1, maximum / longest);
          // Réduction par moitiés successives, lissage haute qualité : le trait fin reste net.
          let source = image, width = image.naturalWidth, height = image.naturalHeight;
          const targetWidth = Math.max(1, Math.round(width * scale)), targetHeight = Math.max(1, Math.round(height * scale));
          while (width / 2 >= targetWidth * 1.05) {
            const step = document.createElement('canvas');
            step.width = Math.round(width / 2);
            step.height = Math.round(height / 2);
            const context = step.getContext('2d');
            context.imageSmoothingQuality = 'high';
            context.drawImage(source, 0, 0, step.width, step.height);
            source = step; width = step.width; height = step.height;
          }
          const canvas = document.createElement('canvas');
          canvas.width = targetWidth;
          canvas.height = targetHeight;
          const context = canvas.getContext('2d');
          context.imageSmoothingQuality = 'high';
          context.drawImage(source, 0, 0, canvas.width, canvas.height);
          const src = safeImage(canvas.toDataURL('image/webp', .95));
          if (!src) throw new Error('Image illisible');
          resolve(src);
        } catch (error) {
          reject(error);
        } finally {
          release();
        }
      };
      image.onerror = () => {
        release();
        reject(new Error('Image illisible'));
      };
      image.src = url;
    });
  }

  // Un line art sur fond clair ou transparent devient une encre : le trait garde sa finesse,
  // le fond disparaît, et la couleur vient du thème. Une image sur fond sombre reste telle quelle.
  function inkFromLineArt(src) {
    return new Promise(resolve => {
      const image = new Image();
      image.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          const context = canvas.getContext('2d', {willReadFrequently: true});
          context.drawImage(image, 0, 0);
          const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
          const data = pixels.data;
          const total = data.length / 4;
          let light = 0, dark = 0, colored = 0;
          const lightness = new Float32Array(total);
          for (let i = 0, p = 0; i < data.length; i += 4, p++) {
            const alpha = data[i + 3] / 255;
            const r = data[i] * alpha + 255 * (1 - alpha);
            const g = data[i + 1] * alpha + 255 * (1 - alpha);
            const b = data[i + 2] * alpha + 255 * (1 - alpha);
            const value = (.2126 * r + .7152 * g + .0722 * b) / 255;
            lightness[p] = value;
            if (Math.max(r, g, b) - Math.min(r, g, b) > 48) colored++;
            if (value > .82) light++;
            else if (value < .55) dark++;
          }
          // Une image en couleur (aquarelle, peinture) garde ses couleurs : seule l'encre noire devient prune ou lilas.
          if (light / total < .55 || dark / total < .005 || colored / total > .02) {
            resolve({src, ink: false});
            return;
          }
          for (let i = 0, p = 0; i < data.length; i += 4, p++) {
            const ink = Math.max(0, Math.min(1, (.9 - lightness[p]) / .7));
            data[i] = data[i + 1] = data[i + 2] = 0;
            data[i + 3] = Math.round(ink * 255);
          }
          context.putImageData(pixels, 0, 0);
          const inked = safeImage(canvas.toDataURL('image/webp', .95));
          resolve(inked ? {src: inked, ink: true} : {src, ink: false});
        } catch {
          resolve({src, ink: false});
        }
      };
      image.onerror = () => resolve({src, ink: false});
      image.src = src;
    });
  }

  const icons = {
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 5h16M4 12h16M4 19h16"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m13.5 6.5 4 4M5 19l1-5L16 4a2.8 2.8 0 0 1 4 4L10 18z"/></svg>',
    done: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    contents: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="pl-heart-fill" stroke="none" d="M10.9 11.7C10.1 7.9 7.8 3.1 5.2 3.1 2.6 3.1 2 5.5 2.5 8.9c.7 5 3.4 10.5 7.4 13.2l.7-.6c2.4-2.1 9.3-8.1 10.9-13.1 1.1-3.3-.6-5.1-3-5.1-3.5 0-6.9 4.6-7.6 8.4Z"/><path d="M10.7 14.4c.5-1.4.4-2.4 0-3.8C9.8 7.1 7.7 3.1 5.2 3.1 2.6 3.1 2 5.5 2.5 8.9c.7 5 3.4 10.5 7.4 13.2m.7-.6c2.4-2.1 9.3-8.1 10.9-13.1 1.1-3.3-.6-5.1-3-5.1-3.7 0-7.6 5.2-7.7 8.5"/><path stroke-width="1.42" d="M10.9 12.8c0 .6-.1 1.1-.2 1.6m-2.3 6.4c.5.5 1 .9 1.5 1.3"/></svg>',
  };

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  // Mise en forme du texte, gardée dans le texte lui-même : **gras**, __italique__ et
  // {#clair|#nuit}couleur{/} (une couleur pour le thème Clair, une pour le thème Nuit).
  // Une ligne peut commencer par {=l} {=c} {=r} {=j} : alignée à gauche, au centre, à droite ou justifiée.
  // Sans code, une ligne est alignée à gauche.
  // Les caractères * _ { \ écrits à la main sont protégés par une barre oblique inversée.
  const hexColor = /^#[0-9a-f]{6}$/i;
  const aligns = {l: 'left', c: 'center', r: 'right', j: 'justify'};
  const alignCode = {left: 'l', center: 'c', right: 'r', justify: 'j'};
  const sameLook = (a, b) => a.b === b.b && a.i === b.i && (a.a || '') === (b.a || '') && (a.c?.[0] || '') === (b.c?.[0] || '') && (a.c?.[1] || '') === (b.c?.[1] || '');

  function parseRich(text) {
    const source = string(text);
    const runs = [];
    const look = {b: false, i: false, c: null, a: null};
    let buffer = '';
    const flush = () => {
      if (buffer) runs.push({t: buffer, b: look.b, i: look.i, c: look.c, a: look.a});
      buffer = '';
    };
    for (let index = 0; index < source.length;) {
      const char = source[index];
      const two = source.slice(index, index + 2);
      const lineStart = index === 0 || source[index - 1] === '\n';
      const align = lineStart && source.slice(index, index + 4).match(/^\{=([lcrj])\}/);
      if (align) {
        flush();
        look.a = aligns[align[1]];
        index += 4;
      } else if (char === '\n') {
        buffer += char;
        flush();
        look.a = null;
        index++;
      } else if (char === '\\' && /[\\*_{}]/.test(source[index + 1] || '')) {
        buffer += source[index + 1];
        index += 2;
      } else if (two === '**' || two === '__') {
        flush();
        if (two === '**') look.b = !look.b; else look.i = !look.i;
        index += 2;
      } else if (char === '{') {
        const color = source.slice(index).match(/^\{(#[0-9a-fA-F]{6})\|(#[0-9a-fA-F]{6})\}/);
        if (color) {
          flush();
          look.c = [color[1], color[2]];
          index += color[0].length;
        } else if (source.startsWith('{/}', index)) {
          flush();
          look.c = null;
          index += 3;
        } else {
          buffer += char;
          index++;
        }
      } else {
        buffer += char;
        index++;
      }
    }
    flush();
    return runs;
  }

  const plainRich = text => parseRich(text).map(run => run.t).join('');

  function writeRich(runs) {
    const escape = value => value.replace(/[\\*_{]/g, '\\$&');
    const now = {b: false, i: false, c: null};
    let out = '';
    const shift = look => {
      const color = (look.c?.join('|') || '') !== (now.c?.join('|') || '');
      if (now.c && color) out += '{/}';
      if (now.b !== look.b) out += '**';
      if (now.i !== look.i) out += '__';
      if (look.c && color) out += '{' + look.c[0] + '|' + look.c[1] + '}';
      Object.assign(now, look);
    };
    const plain = {b: false, i: false, c: null};
    let lineOpen = true;
    for (const run of runs) {
      // Chaque ligne ferme ses mises en forme : les intertitres « ## » restent repérables.
      run.t.split('\n').forEach((part, index) => {
        if (index) {
          shift(plain);
          out += '\n';
          lineOpen = true;
        }
        if (part) {
          if (lineOpen && alignCode[run.a]) out += '{=' + alignCode[run.a] + '}';
          lineOpen = false;
          shift(run);
          out += escape(part);
        }
      });
    }
    shift(plain);
    return out;
  }

  // En lecture, les guillemets sont un peu plus grands et en gras.
  function quoteText(text) {
    const parts = text.split(/([“”«»])/);
    if (parts.length === 1) return document.createTextNode(text);
    const fragment = document.createDocumentFragment();
    parts.forEach((part, index) => {
      if (!part) return;
      fragment.append(index % 2 ? element('span', 'pl-q', part) : document.createTextNode(part));
    });
    return fragment;
  }

  function runNode(run, reading) {
    let node = reading ? quoteText(run.t) : document.createTextNode(run.t);
    if (run.i) {
      const em = element('em');
      em.append(node);
      node = em;
    }
    if (run.b) {
      const strong = element('strong');
      strong.append(node);
      node = strong;
    }
    if (run.c) {
      const span = element('span', 'pl-tint');
      span.dataset.light = run.c[0];
      span.dataset.dark = run.c[1];
      span.style.setProperty('--pl-tint-light', run.c[0]);
      span.style.setProperty('--pl-tint-dark', run.c[1]);
      span.append(node);
      node = span;
    }
    return node;
  }

  const opensWithQuote = runs => /^\s*[“«"]/.test(runs.map(run => run.t).join('').slice(0, 4));

  // Un paragraphe en lecture ; si une ligne a son alignement, chaque ligne devient un bloc.
  function richElement(tag, className, runs) {
    if (opensWithQuote(runs)) className = className.replace(/\s*pl-dropcap/, '');
    const node = element(tag, className);
    const lines = richLines(runs);
    if (!lines.some(line => line[0]?.a)) {
      node.append(...runs.map(run => runNode(run, true)));
      return node;
    }
    for (const line of lines) {
      const row = element('span', 'pl-line');
      if (line[0]?.a) row.style.textAlign = line[0].a;
      if (line.length) row.append(...line.map(run => runNode(run, true)));
      else row.append(document.createElement('br'));
      node.append(row);
    }
    return node;
  }

  // Les lignes d'un texte mis en forme, chacune avec ses morceaux.
  function richLines(runs) {
    const lines = [[]];
    for (const run of runs) {
      run.t.split('\n').forEach((part, index) => {
        if (index) lines.push([]);
        if (part) lines[lines.length - 1].push({...run, t: part});
      });
    }
    return lines;
  }

  // Le récit « Précédemment » : une ligne qui commence par « ## » devient un intertitre
  // en petites capitales prune ; la lettrine reste au tout début du récit.
  // Sommaire du récit : un petit bouton rond ouvre, par le bas, la liste des parties (« ## ») ;
  // toucher une partie y emmène. Il n'apparaît qu'à partir de deux parties.
  const romans = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX'];
  function storyContents({story, scroller, layerHost, buttonHost, before = null}) {
    const heads = [...story.querySelectorAll('.pl-subhead')];
    if (heads.length < 2) return null;
    const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const button = element('button', 'pl-toc-button cursor-interaction');
    button.type = 'button';
    button.innerHTML = icons.contents;
    button.setAttribute('aria-label', 'Sommaire');
    button.setAttribute('aria-haspopup', 'dialog');
    buttonHost.insertBefore(button, before);
    let layer;
    const top = head => scroller.scrollTop + head.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    const current = () => {
      const line = scroller.scrollTop + 48;
      let index = 0;
      heads.forEach((head, at) => {if (top(head) <= line) index = at;});
      return index;
    };
    function close(instant = false) {
      if (!layer) return;
      const closing = layer;
      layer = undefined;
      button.setAttribute('aria-expanded', 'false');
      if (instant || reduced()) closing.remove();
      else {
        closing.dataset.closing = '';
        setTimeout(() => closing.remove(), 200);
      }
      if (!instant && button.isConnected) button.focus({preventScroll: true});
    }
    function open() {
      if (layer) return;
      layer = element('div', 'pl-toc-layer');
      const veil = element('div', 'pl-toc-veil');
      const panel = element('div', 'pl-toc-sheet');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-label', 'Sommaire');
      panel.append(element('span', 'pl-grip'), element('p', 'pl-toc-title', 'Sommaire'));
      const list = element('div', 'pl-toc-list');
      const now = current();
      heads.forEach((head, at) => {
        const row = element('button', 'pl-toc-row cursor-interaction');
        row.type = 'button';
        row.append(element('span', 'pl-toc-number', romans[at] || String(at + 1)), element('span', 'pl-toc-name', head.textContent));
        if (at === now) row.setAttribute('aria-current', 'true');
        row.addEventListener('click', () => {
          close(true);
          scroller.scrollTo({top: Math.max(0, top(head) - 16), behavior: reduced() ? 'instant' : 'smooth'});
        });
        list.append(row);
      });
      panel.append(list);
      veil.addEventListener('click', () => close());
      layer.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        close();
      });
      layer.append(veil, panel);
      layerHost.append(layer);
      button.setAttribute('aria-expanded', 'true');
      (list.querySelector('[aria-current]') || list.firstElementChild).focus({preventScroll: true});
    }
    button.setAttribute('aria-expanded', 'false');
    button.addEventListener('click', open);
    return {button, close, isOpen: () => Boolean(layer), remove() {close(true); button.remove();}};
  }

  function storyNode(text) {
    const runs = parseRich(text);
    const lines = richLines(runs);
    const plainLine = line => line.map(run => run.t).join('');
    if (!lines.some(row => /^\s*##\s*\S/.test(plainLine(row)))) return richElement('p', 'pl-text pl-dropcap', runs);
    const story = element('div', 'pl-story');
    let buffer = [];
    let dropcap = true;
    const flush = () => {
      while (buffer.length && !plainLine(buffer[0]).trim()) buffer.shift();
      while (buffer.length && !plainLine(buffer[buffer.length - 1]).trim()) buffer.pop();
      const body = buffer.flatMap((row, index) => index ? [{t: '\n', b: false, i: false, c: null}, ...row] : row);
      buffer = [];
      if (!body.length) return;
      story.append(richElement('p', dropcap ? 'pl-text pl-dropcap' : 'pl-text', body));
      dropcap = false;
    };
    for (const row of lines) {
      if (!/^\s*##\s*\S/.test(plainLine(row))) {
        buffer.push(row);
        continue;
      }
      flush();
      story.append(element('p', 'pl-subhead', plainLine(row).replace(/^\s*##\s*/, '').trim()));
    }
    flush();
    return story;
  }

  // Un dessin : en encre (masque coloré par le thème) ou image telle quelle.
  function artNode(art, className) {
    const node = element(art.ink ? 'span' : 'img', className);
    if (art.ink) {
      node.classList.add('tome-ink', 'pl-ink');
      node.style.setProperty('--ink-src', 'url("' + art.src + '")');
      node.setAttribute('aria-hidden', 'true');
    } else {
      node.alt = '';
      node.src = art.src;
      node.draggable = false;
    }
    return node;
  }

  function coverNode(book, className) {
    const cover = element('div', className);
    if (book?.coverData) {
      const image = element('img');
      image.alt = '';
      image.src = book.coverData;
      cover.append(image);
    } else {
      cover.classList.add('pl-cover-blank');
      cover.append(element('span', 'pl-cover-blank-title', string(book?.title)));
    }
    return cover;
  }

  function finishLabel(book) {
    const end = book?.readingEnd;
    if (end?.year) {
      const month = months[Number(end.month) - 1];
      return [month && end.day ? String(Number(end.day)) : '', month || '', end.year].filter(Boolean).join(' ');
    }
    if (book?.finishDateUnknown || !book?.finishedAt) return '';
    const date = new Date(book.finishedAt);
    return Number.isNaN(date.getTime()) ? '' : date.getDate() + ' ' + months[date.getMonth()] + ' ' + date.getFullYear();
  }

  function sagaLabel(book) {
    if (typeof sagaPlaceLabel === 'function') return sagaPlaceLabel(book) || '';
    const volume = String(book?.volume ?? '').trim();
    return volume ? 'Tome ' + volume : '';
  }

  function inSaga(book) {
    if (typeof sagaName === 'function') return Boolean(sagaName(book));
    return Boolean(string(book?.saga ?? book?.series).trim() || string(book?.spinOffOf).trim());
  }

  // Un texte modifiable directement sur la page, avec sa phrase pâle.
  const plainEditing = (() => {
    const probe = document.createElement('div');
    try { probe.contentEditable = 'plaintext-only'; } catch { return false; }
    return probe.contentEditable === 'plaintext-only';
  })();

  function editable(tag, className, value, placeholder, {single = false, label} = {}) {
    const node = element(tag, 'pl-ed ' + (className || ''));
    node.contentEditable = plainEditing ? 'plaintext-only' : 'true';
    node.dataset.ph = placeholder;
    node.setAttribute('role', 'textbox');
    node.setAttribute('aria-label', label || placeholder.replace(/…$/, ''));
    if (!single) node.setAttribute('aria-multiline', 'true');
    node.spellcheck = true;
    node.textContent = value || '';
    node.addEventListener('keydown', event => {
      if (single && event.key === 'Enter') event.preventDefault();
    });
    node.addEventListener('paste', event => {
      if (plainEditing) return;
      event.preventDefault();
      const text = event.clipboardData?.getData('text/plain') || '';
      document.execCommand('insertText', false, single ? text.replace(/\s+/g, ' ') : text);
    });
    node.addEventListener('input', () => {
      if (!node.innerText.trim()) node.textContent = '';
    });
    return node;
  }
  const readEditable = (node, single) => single ? node.innerText.replace(/\s+/g, ' ').trim() : node.innerText.replace(/\n{3,}/g, '\n\n').trim();

  // ---- Texte mis en forme qu'on modifie sur la page (Précédemment, Le moment) ----
  // Le texte est relu caractère par caractère : chaque nœud garde sa place dans le texte.
  function domRuns(root) {
    const chars = [];
    const starts = new Map();
    const ends = new Map();
    const walk = (node, look) => {
      if (node.nodeType === 1 && node !== root && /^(DIV|P)$/.test(node.nodeName) && chars.length
        && (node.parentNode === root && node.previousSibling || chars[chars.length - 1].t !== '\n')) {
        chars.push({t: '\n', ...look, a: chars[chars.length - 1].a});
      }
      starts.set(node, chars.length);
      if (node.nodeType === 3) {
        for (const t of node.data.replace(/ /g, ' ')) chars.push({t, ...look});
      } else if (node.nodeName === 'BR') {
        if (!node.hasAttribute('data-end')) chars.push({t: '\n', ...look});
      } else if (node.nodeType === 1) {
        const tag = node.nodeName;
        const light = node.dataset?.light, dark = node.dataset?.dark;
        const next = {
          a: node.parentNode === root && node.dataset?.align ? node.dataset.align : look.a,
          b: look.b || tag === 'STRONG' || tag === 'B',
          i: look.i || tag === 'EM' || tag === 'I',
          c: hexColor.test(light || '') && hexColor.test(dark || '') ? [light, dark] : look.c,
        };
        node.childNodes.forEach(child => walk(child, next));
      }
      ends.set(node, chars.length);
    };
    walk(root, {b: false, i: false, c: null, a: null});
    return {chars, starts, ends};
  }

  function charsToRuns(chars) {
    const runs = [];
    for (const char of chars) {
      const last = runs[runs.length - 1];
      if (last && sameLook(last, char)) last.t += char.t;
      else runs.push({t: char.t, b: char.b, i: char.i, c: char.c, a: char.a || null});
    }
    return runs;
  }

  function richChars(runs) {
    return runs.flatMap(run => [...run.t].map(t => ({t, b: run.b, i: run.i, c: run.c, a: run.a})));
  }

  // Une ligne = un bloc (pour son alignement) ; une ligne vide garde un <br> pour le curseur.
  function renderEditing(field, runs) {
    field.replaceChildren();
    if (!runs.length) return;
    for (const line of richLines(runs)) {
      const row = element('div', 'pl-line');
      if (line[0]?.a) {
        row.dataset.align = line[0].a;
        row.style.textAlign = line[0].a;
      }
      if (line.length) row.append(...line.map(run => runNode(run)));
      else {
        const empty = document.createElement('br');
        empty.dataset.end = '';
        row.append(empty);
      }
      field.append(row);
    }
  }

  function pointOffset(map, container, offset) {
    if (container.nodeType === 3) return (map.starts.get(container) ?? 0) + offset;
    const child = container.childNodes[offset];
    if (child && map.starts.has(child)) return map.starts.get(child);
    return map.ends.get(container) ?? map.chars.length;
  }

  function selectionOffsets(field) {
    const selection = getSelection();
    if (!selection?.rangeCount) return null;
    const range = selection.getRangeAt(0);
    // Une sélection qui déborde du texte est ramenée à ses bords.
    const whole = document.createRange();
    whole.selectNodeContents(field);
    if (!range.intersectsNode(field)) return null;
    const map = domRuns(field);
    const before = range.compareBoundaryPoints(Range.START_TO_START, whole) < 0;
    const after = range.compareBoundaryPoints(Range.END_TO_END, whole) > 0;
    const a = before || !field.contains(range.startContainer) ? 0 : pointOffset(map, range.startContainer, range.startOffset);
    const b = after || !field.contains(range.endContainer) ? map.chars.length : pointOffset(map, range.endContainer, range.endOffset);
    return {a: Math.min(a, b), b: Math.max(a, b)};
  }

  function offsetPoint(field, target) {
    const map = domRuns(field);
    let fallback = null;
    for (const [node, start] of map.starts) {
      if (node.nodeType === 3 && start <= target && target <= map.ends.get(node)) return [node, target - start];
      if (!fallback && node.nodeName === 'BR' && start >= target) fallback = [node.parentNode, [...node.parentNode.childNodes].indexOf(node)];
    }
    if (fallback) return fallback;
    const end = field.querySelector('br[data-end]');
    return end ? [end.parentNode, [...end.parentNode.childNodes].indexOf(end)] : [field, field.childNodes.length];
  }

  function selectOffsets(field, a, b) {
    const range = document.createRange();
    try {
      range.setStart(...offsetPoint(field, a));
      range.setEnd(...offsetPoint(field, b));
    } catch {
      return;
    }
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function richEditable(className, value, placeholder, label) {
    const node = element('div', 'pl-ed pl-rich ' + (className || ''));
    node.contentEditable = 'true';
    node.dataset.ph = placeholder;
    node.setAttribute('role', 'textbox');
    node.setAttribute('aria-label', label || placeholder.replace(/…$/, ''));
    node.setAttribute('aria-multiline', 'true');
    node.spellcheck = true;
    renderEditing(node, parseRich(value));
    // Entrée et coller passent par le texte lui-même : pas de <div> ni de styles venus d'ailleurs.
    const insert = text => {
      const place = selectionOffsets(node);
      if (!place) return;
      const chars = domRuns(node).chars;
      const look = chars[place.a - 1] || chars[place.b] || {b: false, i: false, c: null};
      chars.splice(place.a, place.b - place.a, ...[...text].map(t => ({t, b: look.b, i: look.i, c: look.c, a: look.a})));
      renderEditing(node, charsToRuns(chars));
      selectOffsets(node, place.a + text.length, place.a + text.length);
      node.dispatchEvent(new Event('input', {bubbles: true}));
    };
    node.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      insert('\n');
    });
    node.addEventListener('paste', event => {
      event.preventDefault();
      insert((event.clipboardData?.getData('text/plain') || '').replace(/\r\n?/g, '\n'));
    });
    node.addEventListener('drop', event => event.preventDefault());
    node.addEventListener('input', () => {
      if (!node.textContent.trim() && !node.querySelector('br:not([data-end])')) node.replaceChildren();
    });
    return node;
  }

  function readRich(field) {
    const chars = domRuns(field).chars;
    while (chars.length && /\s/.test(chars[0].t)) chars.shift();
    while (chars.length && /\s/.test(chars[chars.length - 1].t)) chars.pop();
    for (let index = 2; index < chars.length; index++) {
      if (chars[index].t === '\n' && chars[index - 1].t === '\n' && chars[index - 2].t === '\n') chars.splice(index--, 1);
    }
    return writeRich(charsToRuns(chars));
  }

  // Couleurs du texte : une pour le thème Clair, une pour le thème Nuit.
  const tints = [
    // Les couleurs de l'app : la même teinte, foncée en Clair et claire en Nuit.
    {light: ['#784B5B', 'Prune'], dark: ['#B89ABE', 'Lilas']},
    {light: ['#452C35', 'Prune foncé'], dark: ['#D5BEDC', 'Lilas clair']},
    {light: ['#5E3F72', 'Violet'], dark: ['#D3C1EC', 'Lavande']},
    {light: ['#8A385A', 'Framboise'], dark: ['#EDADC6', 'Rose']},
    {light: ['#9B3B4A', 'Grenat'], dark: ['#E3A2B2', 'Rose poudré']},
    {light: ['#86596C', 'Vieux rose'], dark: ['#D5B6D1', 'Mauve']},
    {light: ['#6E5258', 'Taupe'], dark: ['#B19BB8', 'Gris lilas']},
  ];

  function mountTomeRecap({host, book, signal, details, mode: startMode, readOnly = false, canRead = true, confirmLeave = true,
    onBack, onSave, onSidebar, saveLabel = 'Ajouter à mes livres lus', backLabel = 'Revenir à Fin de lecture'}) {
    const id = 'petit-livre-' + ++nextId;
    const lifetime = new AbortController();
    const options = {signal: lifetime.signal};
    const on = (target, type, listener, extra) => target.addEventListener(type, listener, {...options, ...extra});
    const saga = inSaga(book);
    const story = saga ? 'L’histoire du tome' : 'L’histoire du livre';
    const node = element('section', 'tome-page petit-livre');
    node.dataset.tomePage = '';
    node.setAttribute('aria-labelledby', id + '-title');
    node.innerHTML = `
      <h1 class="pl-sr" id="${id}-title" tabindex="-1"></h1>
      <nav class="pl-nav" aria-label="Navigation du petit livre">
        <button type="button" class="pl-round" data-pl-menu aria-label="Ouvrir la barre latérale" aria-haspopup="dialog">${icons.menu}</button>
        <button type="button" class="pl-round" data-pl-back>${icons.back}</button>
        <span class="pl-nav-space"></span>
        <span class="pl-nav-title" aria-hidden="true">${story}</span>
        <button type="button" class="pl-round" data-pl-edit></button>
      </nav>
      <div class="pl-pages" tabindex="-1"></div>
      <div class="pl-dots" role="group" aria-label="Pages du petit livre"></div>
      <p class="pl-message" role="status" aria-live="polite"></p>
      <input type="file" accept="image/*" aria-label="Choisir une image" data-pl-file hidden>`;
    const q = selector => node.querySelector(selector);
    const pages = q('.pl-pages');
    const dots = q('.pl-dots');
    const message = q('.pl-message');
    const editButton = q('[data-pl-edit]');
    const backButton = q('[data-pl-back]');
    const menuButton = q('[data-pl-menu]');
    const picker = q('[data-pl-file]');
    q('h1').textContent = story + ' · ' + string(book?.title);
    menuButton.hidden = readOnly || typeof onSidebar !== 'function';
    editButton.hidden = readOnly;

    let saved = readTomeRecap(book);
    let draft = structuredClone(saved);
    let initialValue = JSON.stringify(draft);
    let mode = readOnly ? 'read' : startMode === 'write' || !canRead || !recapHasStory(saved) ? 'write' : 'read';
    let current = 0;
    let shown = 'story';
    let pending = 0;
    let saving = false;
    let pickTarget;
    let sheet;
    const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const facts = () => ({...book, ...(typeof details === 'function' ? details() || {} : {})});
    const writing = () => mode === 'write';
    const pageNames = {
      cover: 'Couverture', story: saga ? 'Précédemment' : 'L’histoire', people: 'Qui est qui',
      moment: 'Le moment qui m’a marquée', quote: 'Ma citation',
    };

    function destroy() {
      lifetime.abort();
      contents?.close(true);
      closeSheet(true);
      node.remove();
    }

    function visiblePages() {
      // Seul le récit reste : « Ma citation », la couverture, « Qui est qui » et « Le moment qui m’a marquée »
      // sont retirées du petit livre (ce qui y était déjà enregistré est gardé).
      return ['story'];
    }

    // ---- Pages ----
    function page(key) {
      const section = element('section', 'pl-page pl-page-' + key);
      section.dataset.page = key;
      section.setAttribute('aria-label', pageNames[key]);
      const column = element('div', 'pl-col');
      section.append(column);
      ({cover: coverPage, story: storyPage, people: peoplePage, moment: momentPage, quote: quotePage})[key](column);
      return section;
    }

    function slotButton(label, text, className) {
      const button = element('button', 'pl-slot ' + (className || ''));
      button.append(element('span', 'pl-slot-label', text));
      button.type = 'button';
      button.setAttribute('aria-label', label);
      return button;
    }

    function sideArt(side) {
      const art = draft.illustrations[side];
      const className = 'pl-side pl-side-' + side;
      let item;
      if (art) {
        item = writing() ? element('button', className) : element('span', className);
        item.append(artNode(art));
        item.style.setProperty('--pl-s', art.size / 100);
        item.style.setProperty('--pl-a', art.angle + 'deg');
        item.style.setProperty('--pl-x', art.x || 0);
        item.style.setProperty('--pl-y', art.y || 0);
        if (writing()) {
          item.type = 'button';
          item.setAttribute('aria-label', 'Modifier le dessin ' + (side === 'left' ? 'du haut' : 'du bas') + ' (glisser pour le déplacer)');
          dragArt(item, art);
        } else item.setAttribute('aria-hidden', 'true');
      } else if (writing()) {
        item = slotButton('Ajouter un dessin ' + (side === 'left' ? 'en haut' : 'en bas'), side === 'left' ? '+' : '+ Illustration', className);
        item.style.setProperty('--pl-a', sideDefaults[side].angle + 'deg');
      } else return element('span', className + ' pl-side-none');
      item.dataset.side = side;
      on(item, 'click', () => sideMenu(side));
      return item;
    }

    // Glisser un dessin de la couverture pour le déplacer à la main ; un simple toucher ouvre toujours son menu.
    function dragArt(item, art) {
      let start = null, moved = false;
      on(item, 'pointerdown', event => {
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        const width = pages.querySelector('.pl-page')?.getBoundingClientRect().width || pages.clientWidth || 1;
        start = {px: event.clientX, py: event.clientY, x: art.x || 0, y: art.y || 0, width, pointer: event.pointerId};
        moved = false;
        try { item.setPointerCapture?.(event.pointerId); } catch {}
        event.stopPropagation();
      });
      on(item, 'pointermove', event => {
        if (start?.pointer !== event.pointerId) return;
        const dx = event.clientX - start.px, dy = event.clientY - start.py;
        if (!moved && Math.hypot(dx, dy) < 6) return;
        moved = true;
        item.dataset.dragging = '';
        art.x = Math.round(Math.max(-1, Math.min(1, start.x + dx / start.width)) * 1000) / 1000;
        art.y = Math.round(Math.max(-1.6, Math.min(1.6, start.y + dy / start.width)) * 1000) / 1000;
        item.style.setProperty('--pl-x', art.x);
        item.style.setProperty('--pl-y', art.y);
        event.preventDefault();
      });
      const end = event => {
        if (start?.pointer !== event.pointerId) return;
        start = null;
        delete item.dataset.dragging;
        if (moved) {
          // Le toucher qui termine un déplacement n'ouvre pas le menu.
          item.addEventListener('click', stop => {stop.stopImmediatePropagation();stop.preventDefault();}, {capture: true, once: true});
          setTimeout(() => {moved = false;}, 0);
        }
      };
      on(item, 'pointerup', end);
      on(item, 'pointercancel', end);
    }

    function coverPage(column) {
      const info = facts();
      const wrap = element('div', 'pl-cover-wrap');
      const cover = coverNode(info, 'pl-cover');
      const date = finishLabel(info);
      if (date) cover.append(element('span', 'pl-band', 'Lu · ' + date));
      wrap.append(sideArt('left'), cover);
      const head = element('header', 'pl-cover-head');
      head.append(element('p', 'pl-small', [sagaLabel(info), string(info.author)].filter(Boolean).join(' · ')),
        element('h2', 'pl-cover-title', string(info.title)));
      const score = Number(info.rating) || 0;
      if (score || info.coupDeCoeur === true) {
        const row = element('p', 'pl-rating');
        if (score) {
          const stars = element('span', 'pl-stars');
          stars.setAttribute('role', 'img');
          stars.setAttribute('aria-label', String(score).replace('.', ',') + ' sur 5');
          for (let index = 0; index < 5; index++) {
            const star = element('span', 'pl-star');
            const fill = score - index;
            star.dataset.fill = fill >= 1 ? 'full' : fill >= .5 ? 'half' : 'empty';
            stars.append(star);
          }
          row.append(stars);
        }
        if (info.coupDeCoeur === true) {
          const heart = element('span', 'pl-heart');
          heart.setAttribute('role', 'img');
          heart.setAttribute('aria-label', 'Coup de cœur');
          heart.innerHTML = icons.heart;
          row.append(heart);
        }
        head.append(row);
      }
      column.append(wrap, head, sideArt('right'));
    }

    function storyPage(column) {
      column.append(element('p', 'pl-small', saga ? sagaLabel(facts()) : ''),
        element('h2', 'pl-heading', saga ? 'Précédemment…' : 'L’histoire du livre'));
      if (writing()) {
        const text = richEditable('pl-text', draft.text, 'Raconte ce qui s’est passé dans ' + (saga ? 'ce tome' : 'ce livre') + '…', story);
        on(text, 'input', () => {draft.text = readRich(text);});
        column.append(text);
      } else column.append(storyNode(draft.text));
      column.append(element('p', 'pl-orn', '✦'));
    }

    function portrait(person, className) {
      if (person?.src) return artNode(person, className + (person.ink ? ' pl-portrait-ink' : ' pl-portrait-photo'));
      return element('span', className + ' pl-initial', writing() && !person?.name ? '' : (person?.name || '?').charAt(0).toUpperCase());
    }

    function peoplePage(column) {
      const list = draft.characters;
      if (writing() && !list.length) list.push({name: '', role: '', src: ''});
      current = Math.max(0, Math.min(current, list.length - 1));
      const person = list[current];
      const top = element('div', 'pl-person');
      const arch = element(writing() ? 'button' : 'div', 'pl-arch');
      if (writing()) {
        arch.type = 'button';
        arch.setAttribute('aria-label', (person.src ? 'Modifier le portrait de ' : 'Portrait de ') + (person.name || 'ce personnage'));
        on(arch, 'click', portraitMenu);
      }
      if (person.src) arch.append(portrait(person, 'pl-arch-art'));
      else if (writing()) arch.append(element('span', 'pl-arch-add', '+ Portrait'));
      else arch.append(portrait(person, 'pl-arch-art'));
      const name = element('p', 'pl-name');
      name.append(element('span', 'pl-star-orn', '✦'));
      if (writing()) {
        const field = editable('span', 'pl-name-text', person.name, 'Son nom', {single: true, label: 'Nom du personnage'});
        on(field, 'input', () => {
          person.name = readEditable(field, true);
          const label = column.querySelector('.pl-med[aria-current] .pl-med-name');
          if (label) label.textContent = person.name || 'Nouveau';
          const initial = column.querySelector('.pl-med[aria-current] .pl-initial');
          if (initial) initial.textContent = person.name.charAt(0).toUpperCase();
          arch.setAttribute('aria-label', (person.src ? 'Modifier le portrait de ' : 'Portrait de ') + (person.name || 'ce personnage'));
        });
        name.append(field);
      } else name.append(element('span', 'pl-name-text', person.name));
      name.append(element('span', 'pl-star-orn', '✦'));
      top.append(arch, name);
      if (writing()) {
        const role = editable('p', 'pl-role', person.role, 'Qui est-ce ?', {single: true, label: 'Qui est ce personnage'});
        on(role, 'input', () => {person.role = readEditable(role, true);});
        top.append(role);
      } else if (person.role) top.append(element('p', 'pl-role', person.role));
      // Petit titre de page, comme « Le moment qui m'a marquée ».
      column.append(element('p', 'pl-label', 'Qui est qui'), top);
      if (!writing() && list.length < 2) return;
      const strip = element('div', 'pl-strip');
      const track = element('div', 'pl-meds');
      track.setAttribute('role', 'group');
      track.setAttribute('aria-label', 'Personnages');
      list.forEach((other, index) => {
        const med = element('button', 'pl-med');
        med.type = 'button';
        if (index === current) med.setAttribute('aria-current', 'true');
        med.setAttribute('aria-label', other.name || 'Nouveau personnage');
        const circle = element('span', 'pl-med-circle');
        circle.append(portrait(other, 'pl-med-art'));
        med.append(circle, element('span', 'pl-med-name', other.name ? other.name.split(' ').pop() : 'Nouveau'));
        on(med, 'click', () => {
          current = index;
          refresh('people', true);
        });
        track.append(med);
      });
      if (writing()) {
        const add = element('button', 'pl-med pl-med-add');
        add.type = 'button';
        add.setAttribute('aria-label', 'Ajouter un personnage');
        add.append(element('span', 'pl-med-circle'), element('span', 'pl-med-name', 'Ajouter'));
        on(add, 'click', () => {
          list.push({name: '', role: '', src: ''});
          current = list.length - 1;
          refresh('people', 'end');
          q('.pl-page-people .pl-name-text')?.focus();
        });
        track.append(add);
      }
      strip.append(track);
      column.append(strip);
    }

    function plate(art, open) {
      // Une illustration en couleur remplit tout l'encadré, à ses propres proportions.
      const frame = element(writing() ? 'button' : 'div', 'pl-plate' + (art && !art.ink ? ' pl-plate-filled' : ''));
      const inner = element('span', 'pl-plate-in');
      frame.append(inner);
      if (art) inner.append(artNode(art, 'pl-plate-art'));
      else inner.append(element('span', 'pl-slot-text', '+ Illustration'));
      if (writing()) {
        frame.type = 'button';
        frame.setAttribute('aria-label', art ? 'Modifier l’illustration' : 'Ajouter une illustration');
        on(frame, 'click', open);
      }
      return frame;
    }

    function chapterLine(value, set, className) {
      const row = element('p', 'pl-small ' + (className || ''));
      if (writing()) {
        row.append('Chapitre ');
        const field = editable('span', 'pl-chapter', value, '…', {single: true, label: 'Numéro du chapitre'});
        field.inputMode = 'numeric';
        on(field, 'input', () => set(readEditable(field, true)));
        row.append(field);
      } else row.textContent = 'Chapitre ' + value;
      return row;
    }

    function momentPage(column) {
      const moment = draft.moment;
      column.append(element('p', 'pl-label', 'Le moment qui m’a marquée'));
      if (writing() || moment.art) column.append(plate(moment.art, () => artMenu('moment')));
      if (writing() || moment.chapter) column.append(chapterLine(moment.chapter, value => {moment.chapter = value;}, 'pl-chapter-line'));
      if (writing()) {
        const text = richEditable('pl-text', moment.text, 'Raconte le moment qui t’a marquée…', 'Le moment qui m’a marquée');
        on(text, 'input', () => {moment.text = readRich(text);});
        column.append(text);
      } else if (moment.text) column.append(richElement('p', 'pl-text pl-dropcap', parseRich(moment.text)));
    }

    function quotePage(column) {
      const quote = draft.quote;
      column.append(element('p', 'pl-label', 'Ma citation'));
      const center = element('div', 'pl-quote-block');
      const text = element('p', 'pl-quote');
      const open = element('span', 'pl-mark', '“');
      const close = element('span', 'pl-mark', '”');
      open.setAttribute('aria-hidden', 'true');
      close.setAttribute('aria-hidden', 'true');
      if (writing()) {
        const field = editable('span', 'pl-quote-text', quote.text, 'Ta phrase préférée…', {label: 'Ma citation'});
        on(field, 'input', () => {quote.text = readEditable(field);});
        text.append(open, field, close);
      } else text.append(open, element('span', 'pl-quote-text', quote.text), close);
      center.append(text);
      const signature = element('p', 'pl-small pl-signature');
      if (writing()) {
        const who = editable('span', 'pl-who', quote.who, 'Qui la dit', {single: true, label: 'Qui dit cette phrase'});
        on(who, 'input', () => {quote.who = readEditable(who, true);});
        const chapter = editable('span', 'pl-chapter', quote.chapter, '…', {single: true, label: 'Numéro du chapitre'});
        chapter.inputMode = 'numeric';
        on(chapter, 'input', () => {quote.chapter = readEditable(chapter, true);});
        signature.append('— ', who, ' · Chapitre ', chapter);
        center.append(signature);
      } else {
        const parts = [quote.who, quote.chapter && 'Chapitre ' + quote.chapter].filter(Boolean);
        if (parts.length) {
          signature.textContent = '— ' + parts.join(' · ');
          center.append(signature);
        }
      }
      if (quote.art) {
        const art = element(writing() ? 'button' : 'div', 'pl-quote-art');
        art.append(artNode(quote.art));
        if (writing()) {
          art.type = 'button';
          art.setAttribute('aria-label', 'Modifier l’illustration');
          on(art, 'click', () => artMenu('quote'));
        }
        center.append(art);
      } else if (writing()) {
        const slot = slotButton('Ajouter une illustration', '+ Illustration', 'pl-quote-slot');
        on(slot, 'click', () => artMenu('quote'));
        center.append(slot);
      }
      column.append(center);
    }

    // ---- Feuilletage ----
    function pageWidth() {
      return pages.clientWidth || 1;
    }
    function goTo(index, smooth = true) {
      pages.scrollTo({left: index * pageWidth(), behavior: smooth && !reduced() ? 'smooth' : 'instant'});
    }
    function syncDots() {
      const keys = visiblePages();
      const index = Math.max(0, Math.min(keys.length - 1, Math.round(pages.scrollLeft / pageWidth())));
      shown = keys[index];
      dots.querySelectorAll('button').forEach((dot, at) => {
        if (at === index) dot.setAttribute('aria-current', 'page');
        else dot.removeAttribute('aria-current');
      });
    }
    let scrollFrame;
    on(pages, 'scroll', () => {
      cancelAnimationFrame(scrollFrame);
      scrollFrame = requestAnimationFrame(syncDots);
    }, {passive: true});
    on(pages, 'keydown', event => {
      if (event.target.closest('.pl-ed') || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const keys = visiblePages();
      const index = keys.indexOf(shown) + (event.key === 'ArrowRight' ? 1 : -1);
      if (index >= 0 && index < keys.length) goTo(index);
    });
    // Le livre garde sa page quand l’écran change de taille (rotation de la tablette).
    const keepPage = new ResizeObserver(() => {
      const index = visiblePages().indexOf(shown);
      if (index >= 0) pages.scrollLeft = index * pageWidth();
    });
    keepPage.observe(pages);
    lifetime.signal.addEventListener('abort', () => keepPage.disconnect());

    let contents = null;
    function render(keep = shown) {
      hideBar();
      contents?.remove();
      contents = null;
      const keys = visiblePages();
      pages.replaceChildren(...keys.map(page));
      // En lecture, le sommaire du récit : un bouton rond en bas à droite.
      const storyPage = pages.querySelector('.pl-page-story');
      const storyText = storyPage?.querySelector('.pl-story');
      if (!writing() && storyText) contents = storyContents({story: storyText, scroller: storyPage, layerHost: node, buttonHost: node});
      dots.replaceChildren(...keys.map((key, index) => {
        const dot = element('button', 'pl-dot');
        dot.type = 'button';
        dot.setAttribute('aria-label', 'Page ' + (index + 1) + ' : ' + pageNames[key]);
        on(dot, 'click', () => goTo(index));
        return dot;
      }));
      dots.hidden = keys.length < 2;
      const index = Math.max(0, keys.indexOf(keep));
      shown = keys[index];
      pages.scrollLeft = index * pageWidth();
      syncDots();
      node.dataset.mode = mode;
      editButton.innerHTML = writing() ? icons.done : icons.edit;
      editButton.setAttribute('aria-label', writing() ? saveLabel : 'Modifier ' + story.replace('L’', 'l’'));
      backButton.setAttribute('aria-label', writing() && canRead && recapHasStory(saved) ? 'Revenir à la lecture' : backLabel);
    }

    // Remplace une seule page, sans bouger le livre.
    function refresh(key, keepStrip) {
      const old = pages.querySelector('[data-page="' + key + '"]');
      if (!old) {
        render();
        return;
      }
      const strip = old.querySelector('.pl-meds')?.scrollLeft || 0;
      const top = old.scrollTop;
      const next = page(key);
      old.replaceWith(next);
      next.scrollTop = top;
      const track = next.querySelector('.pl-meds');
      if (track) track.scrollLeft = keepStrip === 'end' ? track.scrollWidth : keepStrip ? strip : 0;
    }

    // ---- Barre de mise en forme : elle flotte sous le texte choisi ----
    const bar = element('div', 'pl-fmt');
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Mise en forme du texte');
    bar.hidden = true;
    bar.innerHTML = `
      <div class="pl-fmt-row">
        <button type="button" data-f="b" aria-label="Gras"><b>G</b></button>
        <button type="button" data-f="i" aria-label="Italique"><i>I</i></button>
        <button type="button" data-f="q1" aria-label="Guillemets “ ”">“ ”</button>
        <button type="button" data-f="q2" aria-label="Guillemets « »">« »</button>
        <button type="button" data-f="al" aria-label="Alignement" aria-expanded="false"></button>
        <button type="button" data-f="c" aria-label="Couleur" aria-expanded="false"><span class="pl-fmt-dot"></span></button>
      </div>
      <div class="pl-fmt-aligns" role="group" aria-label="Alignement" hidden>
        <button type="button" data-f="left" aria-label="À gauche"></button>
        <button type="button" data-f="center" aria-label="Centré"></button>
        <button type="button" data-f="right" aria-label="À droite"></button>
        <button type="button" data-f="justify" aria-label="Justifié"></button>
      </div>
      <div class="pl-fmt-colors" hidden>
        <p class="pl-fmt-theme">En Clair</p>
        <div class="pl-fmt-sw pl-fmt-sw-light" role="group" aria-label="Couleur en Clair"></div>
        <p class="pl-fmt-theme">En Nuit</p>
        <div class="pl-fmt-sw pl-fmt-sw-dark" role="group" aria-label="Couleur en Nuit"></div>
        <div class="pl-fmt-actions">
          <button type="button" data-f="none">Sans couleur</button>
          <button type="button" data-f="apply">Appliquer</button>
        </div>
      </div>`;
    node.append(bar);
    const colorPanel = bar.querySelector('.pl-fmt-colors');
    const alignPanel = bar.querySelector('.pl-fmt-aligns');
    const alignButton = bar.querySelector('[data-f="al"]');
    const alignIcon = kind => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="'
      + {left: 'M4 6h16M4 10h10M4 14h16M4 18h10', center: 'M4 6h16M7 10h10M4 14h16M7 18h10',
        right: 'M4 6h16M10 10h10M4 14h16M10 18h10', justify: 'M4 6h16M4 10h16M4 14h16M4 18h16'}[kind] + '"/></svg>';
    alignPanel.querySelectorAll('button').forEach(button => {button.innerHTML = alignIcon(button.dataset.f);});
    alignButton.innerHTML = alignIcon('left');
    // L'alignement de la ligne où est le curseur, montré sur le bouton.
    function syncAlign() {
      if (!memo?.field?.isConnected) return;
      const chars = domRuns(memo.field).chars;
      let start = memo.a;
      while (start > 0 && chars[start - 1].t !== '\n') start--;
      const current = chars[start] && chars[start].t !== '\n' ? chars[start].a || 'left' : 'left';
      alignButton.innerHTML = alignIcon(current);
      alignPanel.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.f === current)));
    }
    const colorButton = bar.querySelector('[data-f="c"]');
    const tintPick = {light: 0, dark: 0, darkTouched: false};
    for (const theme of ['light', 'dark']) {
      const row = bar.querySelector('.pl-fmt-sw-' + theme);
      tints.forEach((tint, index) => {
        const swatch = element('button', 'pl-fmt-swatch');
        swatch.type = 'button';
        swatch.style.setProperty('--sw', tint[theme][0]);
        swatch.setAttribute('aria-label', tint[theme][1]);
        swatch.dataset.theme = theme;
        swatch.dataset.index = index;
        row.append(swatch);
      });
    }
    let memo = null;
    let tapShow = false;
    let barTouch = 0;

    const activeRich = () => {
      const field = document.activeElement;
      return field?.classList?.contains('pl-rich') && node.contains(field) ? field : null;
    };
    function syncSwatches() {
      bar.querySelectorAll('.pl-fmt-swatch').forEach(swatch => {
        swatch.setAttribute('aria-pressed', String(Number(swatch.dataset.index) === tintPick[swatch.dataset.theme]));
      });
    }
    function hideBar() {
      bar.hidden = true;
      bar.removeAttribute('data-open');
      colorPanel.hidden = true;
      colorButton.setAttribute('aria-expanded', 'false');
      alignPanel.hidden = true;
      alignButton.setAttribute('aria-expanded', 'false');
      tapShow = false;
    }
    function placeBar() {
      if (!memo?.field?.isConnected) return hideBar();
      const selection = getSelection();
      let rect = null;
      if (selection?.rangeCount && memo.field.contains(selection.anchorNode)) {
        const range = selection.getRangeAt(0);
        rect = range.getBoundingClientRect();
        if (!rect.width && !rect.height) rect = range.getClientRects()[0] || null;
        if (!rect && selection.anchorNode.nodeType === 3) {
          const probe = document.createRange();
          probe.selectNodeContents(selection.anchorNode);
          rect = probe.getBoundingClientRect();
        }
      }
      if (!rect || !rect.height) rect = memo.field.getBoundingClientRect();
      const wasHidden = bar.hidden;
      bar.hidden = false;
      const width = bar.offsetWidth;
      const height = bar.offsetHeight;
      const view = window.visualViewport;
      const bottom = view ? view.offsetTop + view.height : innerHeight;
      // Au doigt, la barre se met sous le texte : au-dessus, il y a le menu Copier/Coller du téléphone.
      const touch = matchMedia('(pointer: coarse)').matches;
      let top = touch ? rect.bottom + 14 : rect.top - height - 10;
      if (touch && top + height > bottom - 8) top = rect.top - height - 58;
      if (!touch && top < 8) top = rect.bottom + 10;
      top = Math.max(8, Math.min(top, bottom - height - 8));
      const left = Math.max(8, Math.min(rect.left + rect.width / 2 - width / 2, innerWidth - width - 8));
      bar.style.left = Math.round(left) + 'px';
      bar.style.top = Math.round(top) + 'px';
      if (wasHidden) requestAnimationFrame(() => {if (!bar.hidden) bar.dataset.open = '';});
    }
    function remember() {
      // Toucher la barre peut défaire la sélection sur Android : on garde celle d'avant.
      if (Date.now() - barTouch < 350) return;
      const field = activeRich();
      if (!field) {
        if (Date.now() - barTouch > 700) hideBar();
        return;
      }
      const place = selectionOffsets(field);
      if (!place) return;
      memo = {field, ...place};
      syncAlign();
      if (place.a !== place.b || tapShow) placeBar();
      else hideBar();
    }

    // Une mise en forme sur la sélection ; sans sélection, sur le mot où est le curseur.
    function wordAround(chars, at) {
      const letter = char => /[\p{L}\p{N}'’-]/u.test(char?.t || '');
      let a = at, b = at;
      while (a > 0 && letter(chars[a - 1])) a--;
      while (b < chars.length && letter(chars[b])) b++;
      return {a, b};
    }
    function format(kind, color) {
      const field = memo?.field;
      if (!field?.isConnected) return hideBar();
      const chars = domRuns(field).chars;
      let {a, b} = memo;
      a = Math.min(a, chars.length);
      b = Math.min(b, chars.length);
      if (kind === 'align') {
        let start = a, end = b;
        while (start > 0 && chars[start - 1].t !== '\n') start--;
        while (end < chars.length && chars[end].t !== '\n') end++;
        for (let index = start; index < end; index++) {
          // Le '\n' qui finit une ligne garde l'alignement de cette ligne.
          chars[index].a = color === 'left' ? null : color;
        }
        for (let index = start; index <= end && index < chars.length; index++) {
          if (chars[index].t === '\n' && index > start) chars[index].a = chars[index - 1].a;
        }
      } else if (kind === 'q1' || kind === 'q2') {
        const [open, close] = kind === 'q1' ? ['“', '”'] : ['« ', ' »'];
        const look = chars[a] && a < b ? chars[a] : chars[a - 1] || chars[a] || {b: false, i: false, c: null};
        const piece = text => [...text].map(t => ({t, b: look.b, i: look.i, c: look.c, a: look.a}));
        chars.splice(b, 0, ...piece(close));
        chars.splice(a, 0, ...piece(open));
        a += open.length;
        b += open.length;
      } else {
        if (a === b) ({a, b} = wordAround(chars, a));
        if (a === b) return;
        const part = chars.slice(a, b).filter(char => char.t !== '\n');
        if (kind === 'b' || kind === 'i') {
          const value = !part.every(char => char[kind]);
          part.forEach(char => {char[kind] = value;});
        } else part.forEach(char => {char.c = color;});
      }
      renderEditing(field, charsToRuns(chars));
      field.focus({preventScroll: true});
      selectOffsets(field, a, b);
      memo = {field, a, b};
      field.dispatchEvent(new Event('input', {bubbles: true}));
      colorPanel.hidden = true;
      colorButton.setAttribute('aria-expanded', 'false');
      alignPanel.hidden = true;
      alignButton.setAttribute('aria-expanded', 'false');
      syncAlign();
      tapShow = true;
      placeBar();
    }
    function openColors() {
      const opening = colorPanel.hidden;
      if (opening && memo?.field) {
        const chars = domRuns(memo.field).chars;
        const used = chars.slice(memo.a, Math.max(memo.b, memo.a + 1)).find(char => char.c)?.c;
        const index = kind => used ? tints.findIndex(tint => tint[kind][0].toLowerCase() === used[kind === 'light' ? 0 : 1].toLowerCase()) : -1;
        tintPick.light = Math.max(0, index('light'));
        tintPick.dark = Math.max(0, index('dark'));
        tintPick.darkTouched = Boolean(used);
        syncSwatches();
      }
      colorPanel.hidden = !opening;
      colorButton.setAttribute('aria-expanded', String(opening));
      alignPanel.hidden = true;
      alignButton.setAttribute('aria-expanded', 'false');
      placeBar();
    }
    on(bar, 'pointerdown', event => {
      barTouch = Date.now();
      event.preventDefault();
    });
    on(bar, 'mousedown', event => event.preventDefault());
    on(bar, 'touchstart', () => {barTouch = Date.now();}, {passive: true});
    on(bar, 'click', event => {
      barTouch = Date.now();
      const button = event.target.closest('button');
      if (!button) return;
      if (button.classList.contains('pl-fmt-swatch')) {
        const index = Number(button.dataset.index);
        tintPick[button.dataset.theme] = index;
        if (button.dataset.theme === 'dark') tintPick.darkTouched = true;
        else if (!tintPick.darkTouched) tintPick.dark = index;
        syncSwatches();
        return;
      }
      const kind = button.dataset.f;
      if (kind === 'c') openColors();
      else if (kind === 'al') {
        const opening = alignPanel.hidden;
        syncAlign();
        alignPanel.hidden = !opening;
        alignButton.setAttribute('aria-expanded', String(opening));
        colorPanel.hidden = true;
        colorButton.setAttribute('aria-expanded', 'false');
        placeBar();
      } else if (/^(left|center|right|justify)$/.test(kind)) format('align', kind);
      else if (kind === 'apply') format('c', [tints[tintPick.light].light[0], tints[tintPick.dark].dark[0]]);
      else if (kind === 'none') format('c', null);
      else format(kind);
    });
    on(document, 'selectionchange', remember);
    on(node, 'pointerup', event => {
      if (!event.target.closest?.('.pl-rich')) return;
      tapShow = true;
      requestAnimationFrame(remember);
    });
    on(node, 'keydown', event => {
      if (event.key === 'Escape' && !bar.hidden) {
        event.stopPropagation();
        hideBar();
        return;
      }
      if (event.target.closest?.('.pl-rich') && !event.metaKey && !event.ctrlKey) {
        tapShow = false;
        if (!bar.hidden && getSelection()?.isCollapsed !== false) hideBar();
      }
      // Raccourcis clavier : ⌘B / Ctrl+B et ⌘I / Ctrl+I.
      if ((event.metaKey || event.ctrlKey) && /^[bi]$/i.test(event.key) && event.target.closest?.('.pl-rich')) {
        event.preventDefault();
        const field = event.target.closest('.pl-rich');
        const place = selectionOffsets(field);
        if (!place) return;
        memo = {field, ...place};
        format(event.key.toLowerCase());
      }
    }, {capture: true});
    on(node, 'focusout', () => setTimeout(() => {
      if (!activeRich() && Date.now() - barTouch > 700) hideBar();
    }, 0));
    on(pages, 'scroll', () => {if (!bar.hidden) placeBar();}, {capture: true, passive: true});
    on(window, 'resize', () => {if (!bar.hidden) placeBar();});
    if (window.visualViewport) on(window.visualViewport, 'resize', () => {if (!bar.hidden) placeBar();});

    // ---- Menu du bas ----
    function closeSheet(instant) {
      if (!sheet) return;
      const {layer, opener} = sheet;
      sheet = undefined;
      if (instant || reduced()) layer.remove();
      else {
        layer.dataset.closing = '';
        setTimeout(() => layer.remove(), 220);
      }
      if (!instant && opener?.isConnected) opener.focus({preventScroll: true});
    }

    function openSheet(rows, opener = document.activeElement) {
      closeSheet(true);
      const layer = element('div', 'pl-sheet-layer');
      const veil = element('div', 'pl-veil');
      const panel = element('div', 'pl-sheet');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-label', 'Menu');
      panel.append(element('span', 'pl-grip'));
      for (const row of rows) {
        const button = element('button', 'pl-sheet-row' + (row.danger ? ' pl-danger' : ''), row.label);
        button.type = 'button';
        on(button, 'click', () => {
          if (!row.keep) closeSheet();
          row.action?.();
        });
        panel.append(button);
      }
      const done = element('button', 'pl-sheet-row pl-sheet-done', 'Terminé');
      done.type = 'button';
      on(done, 'click', () => closeSheet());
      panel.append(done);
      on(veil, 'click', () => closeSheet());
      layer.append(veil, panel);
      node.append(layer);
      sheet = {layer, opener};
      panel.querySelector('button').focus({preventScroll: true});
    }

    // Taille ou inclinaison d’un dessin de la couverture : une barre fine, loin du dessin.
    function openAdjust(side, kind, opener) {
      closeSheet(true);
      const art = draft.illustrations[side];
      const layer = element('div', 'pl-sheet-layer pl-adjust-layer');
      layer.dataset.at = side === 'right' ? 'top' : 'bottom';
      const bar = element('div', 'pl-adjust');
      bar.setAttribute('role', 'dialog');
      bar.setAttribute('aria-label', kind === 'size' ? 'Taille du dessin' : 'Inclinaison du dessin');
      const label = element('label', 'pl-adjust-label', kind === 'size' ? 'Taille' : 'Inclinaison');
      const range = element('input');
      range.type = 'range';
      range.id = id + '-adjust';
      label.htmlFor = range.id;
      Object.assign(range, kind === 'size' ? {min: 60, max: 170, step: 5, value: art.size} : {min: -60, max: 60, step: 1, value: art.angle});
      const output = element('output', 'pl-adjust-value');
      const show = () => {output.value = kind === 'size' ? art.size + ' %' : art.angle + '°';};
      show();
      on(range, 'input', () => {
        if (kind === 'size') art.size = range.valueAsNumber;
        else art.angle = range.valueAsNumber;
        const target = pages.querySelector('.pl-side[data-side="' + side + '"]');
        target?.style.setProperty('--pl-s', art.size / 100);
        target?.style.setProperty('--pl-a', art.angle + 'deg');
        show();
      });
      const done = element('button', 'pl-adjust-done', 'Terminé');
      done.type = 'button';
      on(done, 'click', () => closeSheet());
      bar.append(label, range, output, done);
      layer.append(bar);
      node.append(layer);
      sheet = {layer, opener};
      range.focus({preventScroll: true});
    }

    function sideMenu(side) {
      const opener = pages.querySelector('.pl-side[data-side="' + side + '"]');
      if (!draft.illustrations[side]) {
        openSheet([{label: 'Ajouter une illustration', action: () => pick({kind: 'side', side})}], opener);
        return;
      }
      openSheet([
        {label: 'Taille', keep: true, action: () => openAdjust(side, 'size', opener)},
        {label: 'Inclinaison', keep: true, action: () => openAdjust(side, 'angle', opener)},
        {label: 'Remplacer', action: () => pick({kind: 'side', side})},
        {label: 'Retirer', action: () => {delete draft.illustrations[side];refresh('cover');}},
      ], opener);
    }

    function artMenu(key) {
      const target = draft[key];
      openSheet(target.art ? [
        {label: 'Remplacer l’illustration', action: () => pick({kind: key})},
        {label: 'Retirer l’illustration', action: () => {delete target.art;refresh(key);}},
      ] : [{label: 'Ajouter une illustration', action: () => pick({kind: key})}]);
    }

    function portraitMenu() {
      const person = draft.characters[current];
      const index = current;
      const name = person.name || 'ce personnage';
      const remove = {label: 'Retirer ' + name + ' du livre', danger: true, action: () => {
        draft.characters.splice(index, 1);
        current = Math.max(0, index - 1);
        refresh('people', true);
      }};
      openSheet(person.src ? [
        {label: 'Remplacer le portrait', action: () => pick({kind: 'portrait', person})},
        {label: 'Retirer le portrait', action: () => {person.src = '';delete person.ink;refresh('people', true);}},
        remove,
      ] : [{label: 'Ajouter un portrait', action: () => pick({kind: 'portrait', person})}, remove]);
    }

    // ---- Images ----
    function pick(target) {
      pickTarget = target;
      picker.click();
    }
    on(picker, 'change', async () => {
      const file = picker.files[0];
      picker.value = '';
      const target = pickTarget;
      if (!file || !target) return;
      pending++;
      syncBusy();
      say('');
      try {
        const decoded = await decodeImage(file, target.kind === 'portrait' ? 2400 : 3840);
        const {src, ink} = await inkFromLineArt(decoded);
        if (lifetime.signal.aborted) return;
        const art = ink ? {src, ink: true} : {src};
        if (target.kind === 'side') {
          const before = draft.illustrations[target.side];
          draft.illustrations[target.side] = {...art, angle: before?.angle ?? sideDefaults[target.side].angle, size: before?.size ?? 100};
          refresh('cover');
        } else if (target.kind === 'portrait') {
          if (!draft.characters.includes(target.person)) return;
          target.person.src = src;
          if (ink) target.person.ink = true;
          else delete target.person.ink;
          refresh('people', true);
        } else {
          draft[target.kind].art = art;
          refresh(target.kind);
        }
      } catch {
        if (!lifetime.signal.aborted) say('Cette image ne peut pas être ouverte. Choisis une autre image.');
      } finally {
        pending--;
        if (!lifetime.signal.aborted) syncBusy();
      }
    });

    function say(text) {
      message.textContent = text;
    }
    function syncBusy() {
      editButton.disabled = Boolean(pending || saving);
      backButton.disabled = saving;
      pages.inert = saving;
    }

    // ---- Lecture, écriture, enregistrement ----
    const value = () => {
      const result = normalizeRecap(draft);
      return recapHasContent(result) ? result : null;
    };
    const dirty = () => Boolean(pending) || JSON.stringify(normalizeRecap(draft)) !== initialValue;

    function setMode(next) {
      closeSheet(true);
      mode = next;
      render(shown);
      if (!reduced()) pages.animate?.([{opacity: .55}, {opacity: 1}], {duration: 180, easing: 'ease-out'});
    }

    async function commit() {
      if (saving || pending) return;
      closeSheet(true);
      saving = true;
      syncBusy();
      say('Enregistrement en cours…');
      try {
        const result = await onSave(value(), say);
        if (result === false) throw new Error('Enregistrement impossible');
        if (lifetime.signal.aborted) return;
        say('');
        saved = readTomeRecap(book);
        if (canRead && recapHasStory(saved)) {
          draft = structuredClone(saved);
          initialValue = JSON.stringify(draft);
          setMode('read');
        } else initialValue = JSON.stringify(normalizeRecap(draft));
      } catch {
        if (!lifetime.signal.aborted) say('Enregistrement impossible. Réessaie.');
      } finally {
        saving = false;
        if (!lifetime.signal.aborted) syncBusy();
      }
    }

    function back() {
      if (saving) return;
      if (sheet) {
        closeSheet();
        return;
      }
      if (writing() && confirmLeave && dirty() && !window.confirm('Quitter sans enregistrer ' + story.replace('L’', 'l’') + ' ?')) return;
      if (writing() && canRead && recapHasStory(saved)) {
        draft = structuredClone(saved);
        setMode('read');
        return;
      }
      onBack?.();
    }

    on(editButton, 'click', () => {
      if (writing()) void commit();
      else setMode('write');
    });
    on(backButton, 'click', back);
    on(menuButton, 'click', () => onSidebar?.(menuButton));
    on(node, 'keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      back();
    });

    host.append(node);
    render('story');
    if (signal?.aborted) destroy();
    else signal?.addEventListener('abort', destroy, {once: true, signal: lifetime.signal});
    return {
      node,
      dirty,
      back,
      destroy,
      focus: () => q('h1').focus({preventScroll: true}),
    };
  }

  // ---- Le rappel « Précédemment… » : une feuille qui monte du bas ----
  function openTomeReminder({parent, source, recap, label, continueLabel = 'Continuer', onClose}) {
    const dialog = element('dialog', 'pl-reminder');
    const titleId = 'pl-reminder-' + ++nextId;
    dialog.setAttribute('aria-labelledby', titleId);
    dialog.innerHTML = `
      <div class="pl-reminder-grip" aria-hidden="true"><span></span></div>
      <div class="pl-reminder-scroll">
        <p class="pl-small"></p>
        <h2 class="pl-heading" id="${titleId}" tabindex="-1">Précédemment…</h2>
        <p class="pl-text pl-dropcap"></p>
        <p class="pl-orn" aria-hidden="true">✦</p>
      </div>
      <footer class="pl-reminder-foot">
        <button type="button" class="pl-mini"></button>
        <button type="button" class="pl-continue"></button>
      </footer>`;
    const q = selector => dialog.querySelector(selector);
    q('.pl-small').textContent = label || '';
    const text = q('.pl-text');
    let contents = null;
    if (recap.text) {
      const story = storyNode(recap.text);
      text.replaceWith(story);
      // Le même sommaire que dans le petit livre, entre la mini couverture et « Continuer ».
      if (story.classList.contains('pl-story')) contents = storyContents({story, scroller: q('.pl-reminder-scroll'), layerHost: dialog, buttonHost: q('.pl-reminder-foot'), before: q('.pl-continue')});
    } else {
      text.classList.remove('pl-dropcap');
      text.classList.add('pl-empty-note');
      text.textContent = 'Le résumé de ce livre n’est pas encore écrit.';
    }
    const mini = q('.pl-mini');
    mini.append(coverNode(source, 'pl-mini-cover'));
    mini.setAttribute('aria-label', 'Ouvrir le petit livre ' + (label ? 'du ' + label.toLowerCase() : 'de « ' + string(source.title) + ' »'));
    q('.pl-continue').textContent = continueLabel;
    const panelTimer = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    let layer;
    let closed = false;

    function finish() {
      if (dialog.open) dialog.close();
      dialog.remove();
      onClose?.();
    }
    function close(instant = false) {
      if (closed) return;
      closed = true;
      contents?.close(true);
      closeBook(true);
      if (instant || panelTimer()) {
        finish();
        return;
      }
      dialog.dataset.closing = '';
      dialog.style.transform = '';
      setTimeout(finish, 260);
    }

    function closeBook(instant) {
      if (!layer) return;
      const {box, book} = layer;
      layer = undefined;
      book.destroy();
      box.close();
      box.remove();
      if (!instant) mini.focus({preventScroll: true});
    }
    function openBook() {
      if (layer) return;
      const box = element('dialog', 'pl-book-layer');
      dialog.after(box);
      const book = mountTomeRecap({host: box, book: source, readOnly: true, mode: 'read', backLabel: 'Revenir au rappel',
        onBack: () => closeBook()});
      layer = {box, book};
      box.addEventListener('cancel', event => {event.preventDefault();closeBook();});
      box.showModal();
      book.focus();
    }

    q('.pl-continue').addEventListener('click', () => close());
    mini.addEventListener('click', openBook);
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      if (contents?.isOpen()) contents.close();
      else close();
    });
    // Toucher la lecture derrière la feuille la referme.
    dialog.addEventListener('click', event => {
      if (event.target === dialog) close();
    });

    // Glisser la feuille vers le bas pour la fermer : elle suit le doigt, un geste vif suffit.
    const grip = q('.pl-reminder-grip');
    let drag;
    grip.addEventListener('pointerdown', event => {
      if (!event.isPrimary) return;
      drag = {y: event.clientY, time: performance.now(), pointer: event.pointerId};
      grip.setPointerCapture(event.pointerId);
      dialog.dataset.dragging = '';
    });
    grip.addEventListener('pointermove', event => {
      if (drag?.pointer !== event.pointerId) return;
      const distance = event.clientY - drag.y;
      dialog.style.transform = 'translateY(' + (distance > 0 ? distance : distance * .2) + 'px)';
    });
    const release = event => {
      if (drag?.pointer !== event.pointerId) return;
      const distance = event.clientY - drag.y;
      const speed = Math.abs(distance) / Math.max(1, performance.now() - drag.time);
      drag = undefined;
      delete dialog.dataset.dragging;
      if (distance > 90 || distance > 12 && speed > .11) close();
      else dialog.style.transform = '';
    };
    grip.addEventListener('pointerup', release);
    grip.addEventListener('pointercancel', release);

    parent.append(dialog);
    dialog.showModal();
    q('h2').focus({preventScroll: true});
    return {
      get open() { return !closed; },
      close,
      escape() {
        if (layer) closeBook();
        else close();
      },
    };
  }

  window.readTomeRecap = readTomeRecap;
  window.tomeRecapHasContent = recapHasStory;
  window.mountTomeRecap = mountTomeRecap;
  window.openTomeReminder = openTomeReminder;
})();
