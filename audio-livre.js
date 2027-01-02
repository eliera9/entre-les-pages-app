// Un livre audio, vu par l'app : ses pistes, leur durée, et le nom de leurs chapitres, pris dans l'EPUB du même livre.
//   book.audio = {
//     archive: {lieu: 'google-drive', id, nom, taille, le},     le ZIP (ou le fichier) resté dans son Drive
//     seconds: 71460, type: 'mp3',
//     tracks: [{s: début dans le ZIP, p: taille dans le ZIP, m: 0 ou 8 (ou i: fichier du Drive, pour un dossier de pistes), z: taille réelle, d: secondes, x: 1 si la durée est exacte,
//               t: titre du chapitre, v: [[section de l'EPUB, de, à, signes]], g: [% au début, % à la fin]}],
//     marks: [{a: secondes, t, v, g}],                          chapitres écrits dans un fichier unique
//     map: 1 (chapitres reliés au texte) ou 0 (durées trop différentes), text: poids des sections quand map vaut 0
//   }
// Le temps écouté et l'endroit où elle en est sont dans book.listening (ecoutes.js). Script simple.
(root => {
  const Zip = root.ElpAudioZip, Infos = root.ElpAudio;
  const AUDIO = /\.(mp3|m4b|m4a|aac|ogg|opus|flac|wav)$/i;
  const isAudioFile = name => AUDIO.test(name || '');

  // ---------- Ouvrir le fichier choisi ----------
  // source : {size, readBytes, readBlob}. Seuls la table du ZIP et le début de la première piste sont lus.
  async function examine(source, name, {onStep} = {}) {
    const zip = /\.zip$/i.test(name);
    if (!zip) {
      const view = {name, size: source.size, slice: (from, to) => ({arrayBuffer: () => source.readBytes(from, Math.min(to, source.size)).then(data => data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength))})};
      const infos = await Infos.read(view);
      onStep?.(1, 2);
      const pace = infos.duration ? null : await Infos.pace(view, infos.tag || 0);
      const seconds = infos.duration || pace?.seconds || (pace ? (source.size - (infos.tag || 0)) / pace.perSecond : 0);
      onStep?.(2, 2);
      return {infos, locked: Boolean(infos.locked), seconds, marks: (infos.chapters || []).map(one => ({a: Math.round(one.start), t: one.title})),
        tracks: [{n: name, s: 0, p: source.size, z: source.size, m: 0, d: Math.round(seconds), ...(infos.duration || pace?.seconds ? {x: 1} : {})}]};
    }
    const inside = await Zip.open(source);
    onStep?.(1, 3);
    if (!inside.audio.length) return {empty: true, tracks: [], infos: {}, others: inside.others.length + inside.images.length};
    if (inside.audio.some(one => one.secret)) return {locked: true, tracks: [], infos: {}};
    const list = [...inside.audio].sort((a, b) => a.path.localeCompare(b.path, 'fr', {numeric: true}));
    const first = list[0], started = await Zip.head(source, first, 3 * 1024 * 1024);
    onStep?.(2, 3);
    const file = Object.assign(new Blob([started]), {name: first.name}), infos = await Infos.read(file);
    const tag = infos.tag || 0, pace = infos.duration ? null : await Infos.pace(file, tag);
    // Toutes les pistes d'un livre sortent du même encodage : la taille donne leur durée, corrigée à la première écoute.
    // La couverture est parfois dans toutes les pistes, parfois seulement dans la première : la deuxième le dit.
    const second = tag && list[1] ? await Infos.read(Object.assign(new Blob([await Zip.head(source, list[1], 64 * 1024)]), {name: list[1].name})).catch(() => null) : null, others = second ? second.tag || 0 : tag;
    const perSecond = infos.duration ? first.size / infos.duration : pace?.seconds ? (first.size - tag) / pace.seconds : pace?.perSecond || 16000;
    if (!infos.cover && inside.images.length) infos.cover = await Zip.track(source, [...inside.images].sort((a, b) => b.size - a.size)[0]).catch(() => null);
    onStep?.(3, 3);
    const tracks = list.map((one, n) => ({n: one.name, s: one.start, p: one.packed, z: one.size, m: one.method, d: Math.max(1, Math.round((one.size - Math.min(n ? others : tag, one.size / 2)) / perSecond))}));
    return {infos, tracks, marks: [], seconds: tracks.reduce((sum, one) => sum + one.d, 0)};
  }

  // Un dossier de pistes : chaque piste est un fichier du Drive {id, name, size}. Seul le début de la première est lu.
  async function examineFolder(parts, open, {onStep} = {}) {
    const first = await open(parts[0]), started = await first.readBlob(0, Math.min(first.size, 3 * 1024 * 1024));
    onStep?.(1, 2);
    const file = Object.assign(new Blob([started]), {name: parts[0].name}), infos = await Infos.read(file), tag = infos.tag || 0;
    const pace = infos.duration ? null : await Infos.pace(file, tag);
    const perSecond = infos.duration ? parts[0].size / infos.duration : pace?.seconds ? (parts[0].size - tag) / pace.seconds : pace?.perSecond || 16000;
    onStep?.(2, 2);
    const tracks = parts.map(part => ({n: part.name, i: part.id, z: part.size, d: Math.max(1, Math.round((part.size - Math.min(tag, part.size / 2)) / perSecond))}));
    return {infos, locked: Boolean(infos.locked), tracks, marks: [], seconds: tracks.reduce((sum, one) => sum + one.d, 0)};
  }
  // Ce que la fiche garde d'un fichier examiné.
  const describe = (archive, {tracks, marks, seconds}, name) => ({archive, type: (/\.([a-z0-9]+)$/i.exec(tracks[0]?.n || name) || [])[1]?.toLowerCase() || 'mp3', seconds: Math.round(seconds),
    tracks: tracks.map(({n, ...track}) => track), ...(marks?.length ? {marks} : {})});

  // ---------- Les chapitres ----------
  const simple = text => String(text || '').replace(/\s+/g, ' ').trim();
  const plain = text => simple(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  // « PROLOGUE » s'écrit « Prologue » ; un vrai titre garde ses majuscules.
  const calm = text => { const title = simple(text); return title.length > 3 && title === title.toUpperCase() && /\p{L}/u.test(title) ? title[0] + title.slice(1).toLowerCase() : title; };
  const numberOf = text => { const found = /^(?:chapitre|chapter)?\s*(\d{1,3})(?=$|[\s.:)\-–—])/i.exec(simple(text)); return found ? Number(found[1]) : 0; };
  // {name: « 17. La Lune et le Soleil », short: « Chapitre 17 », tiny: « Ch. 17 »}
  function label(title, place) {
    const name = calm(title), number = numberOf(name);
    if (!name) return {name: `Piste ${place}`, short: `Piste ${place}`, tiny: `P. ${place}`};
    if (number) return {name: /^\d+\.?$/.test(name) ? `Chapitre ${number}` : name, short: `Chapitre ${number}`, tiny: `Ch. ${number}`};
    const known = {prologue: 'Prol.', epilogue: 'Épil.', introduction: 'Intro', preface: 'Préf.', remerciements: 'Merci', generique: 'Gén.'}[plain(name)];
    return {name, short: name, tiny: known || (name.length > 8 ? name.slice(0, 6).trim() + '…' : name)};
  }
  // La liste que montre la page d'écoute : [{track, from, seconds, name, short, tiny, v, g}].
  function chapters(audio) {
    const tracks = audio?.tracks || [], marks = audio?.marks || [];
    if (tracks.length === 1 && marks.length > 1) {
      const whole = tracks[0].d;
      return marks.map((mark, i) => ({track: 0, from: mark.a, seconds: Math.max(1, (marks[i + 1]?.a ?? whole) - mark.a), v: mark.v, g: mark.g, ...label(mark.t, i + 1)}));
    }
    return tracks.map((one, i) => ({track: i, from: 0, seconds: one.d, v: one.v, g: one.g, ...label(one.t, i + 1)}));
  }

  // ---------- Le sommaire de l'EPUB ----------
  const decode = text => simple(String(text || '').replace(/<[^>]+>/g, ' ').replace(/&(#x?[\da-f]+|\w+);/gi, (all, code) => code[0] === '#'
    ? String.fromCodePoint(/^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1))) : {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', agrave: 'à', rsquo: '’', laquo: '«', raquo: '»', hellip: '…'}[code] ?? all));
  const textOf = html => simple(html.replace(/<(style|script|title)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '));
  // Le même compte que la liseuse (app.js) : les pourcentages tombent au même endroit.
  const wordsOf = html => Math.max(1, textOf(html).match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)?.length || 0);
  const round = value => Math.round(value * 1e4) / 1e4;
  const resolve = (base, path) => { const parts = base.split('/').slice(0, -1); for (const part of decodeURIComponent(path).split('/')) { if (part === '..') parts.pop(); else if (part && part !== '.') parts.push(part); } return parts.join('/'); };
  const attribute = (tag, name) => new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag)?.[1] || '';
  // Chaque entrée du sommaire et le texte jusqu'à la suivante : {list: [{title, chars, parts: [[section, de, à, signes]]}], weights: [mots]}.
  async function sections(blob) {
    // Un gros EPUB du Drive arrive par morceaux (readBytes) ; un EPUB déjà là est un fichier ordinaire.
    const source = blob.readBytes ? {size: blob.size, readBytes: (from, to) => blob.readBytes(from, Math.min(blob.size, to)), readBlob: async (from, to) => new Blob([await blob.readBytes(from, Math.min(blob.size, to))])} : Zip.device(blob);
    const inside = await Zip.open(source), files = new Map([...inside.others, ...inside.images, ...inside.audio].map(one => [one.path, one]));
    const text = async path => { const entry = files.get(path); return entry ? (await Zip.track(source, entry)).text() : ''; };
    const packagePath = attribute(/<rootfile\b[^>]*>/i.exec(await text('META-INF/container.xml'))?.[0] || '', 'full-path') || [...files.keys()].find(path => /\.opf$/i.test(path));
    const book = await text(packagePath), items = new Map();
    for (const [tag] of book.matchAll(/<(?:\w+:)?item\b[^>]*>/gi)) items.set(attribute(tag, 'id'), {path: resolve(packagePath, attribute(tag, 'href')), type: attribute(tag, 'media-type'), role: attribute(tag, 'properties')});
    const spine = [...book.matchAll(/<(?:\w+:)?itemref\b[^>]*>/gi)].map(([tag]) => items.get(attribute(tag, 'idref'))?.path).filter(Boolean);
    const ncx = [...items.values()].find(item => /ncx/i.test(item.type)), nav = [...items.values()].find(item => /\bnav\b/.test(item.role));
    let entries = [];
    if (ncx) entries = [...(await text(ncx.path)).matchAll(/<(?:\w+:)?text>([\s\S]*?)<\/(?:\w+:)?text>[\s\S]*?<(?:\w+:)?content\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)].map(found => [decode(found[1]), resolve(ncx.path, found[2].split('#')[0]), found[2].split('#')[1] || '']);
    if (!entries.length && nav) {
      const page = await text(nav.path), toc = /<nav\b[^>]*\btoc\b[^>]*>([\s\S]*?)<\/nav>/i.exec(page)?.[1] || page;
      entries = [...toc.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)].map(found => [decode(found[2]), resolve(nav.path, found[1].split('#')[0]), found[1].split('#')[1] || '']);
    }
    const list = [], weights = [];
    for (const [n, path] of spine.entries()) {
      const here = entries.filter(entry => entry[1] === path), html = await text(path), whole = textOf(html).length;
      weights.push(wordsOf(html));
      const cuts = here.map(([title, , id]) => ({title, at: Math.max(0, id ? html.search(new RegExp(`\\b(?:id|name)\\s*=\\s*["']${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`)) : 0)}))
        .sort((a, b) => a.at - b.at);
      // Ce qui précède le premier titre appartient au chapitre d'avant ; un fichier hors du sommaire aussi.
      const marks = cuts.map((cut, i) => ({title: cut.title, from: i || list.length ? textOf(html.slice(0, html.lastIndexOf('<', cut.at) > 0 ? html.lastIndexOf('<', cut.at) : 0)).length : 0}));
      const first = marks[0]?.from ?? whole;
      const give = (section, from, to) => { if (to > from) { section.chars += to - from; section.parts.push([n, round(from / whole), round(to / whole), to - from]); } };
      if (list.length) give(list.at(-1), 0, first);
      marks.forEach((mark, i) => { const section = {title: mark.title, chars: 0, parts: []}; list.push(section); give(section, mark.from, marks[i + 1]?.from ?? whole); });
    }
    return {list, weights};
  }

  // ---------- Quelle piste pour quel chapitre ? ----------
  // Un chapitre long donne une piste longue : on cherche le rangement où les durées suivent le mieux la longueur du texte,
  // en laissant de côté ce qui n'est pas lu (avertissement, remerciements) et ce qui n'est pas écrit (générique).
  function pair(durations, parts) {
    const n = durations.length, m = parts.length;
    if (n < 2 || m < 2) return null;
    let best = null;
    for (const start of [13, 16, 19, 22]) {
      let rate = start, found = null;
      for (let turn = 0; turn < 4; turn++) {
        const price = Array.from({length: n + 1}, () => new Float64Array(m + 1).fill(Infinity)), came = Array.from({length: n + 1}, () => new Uint8Array(m + 1));
        const leave = part => part.chars < 3000 ? .05 : .7;
        price[0][0] = 0;
        for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
          const now = price[i][j];
          if (now === Infinity) continue;
          if (i < n && now + .7 < price[i + 1][j]) { price[i + 1][j] = now + .7; came[i + 1][j] = 1; }
          if (j < m && now + leave(parts[j]) < price[i][j + 1]) { price[i][j + 1] = now + leave(parts[j]); came[i][j + 1] = 2; }
          if (i < n && j < m) { const gap = now + Math.min(3, Math.abs(Math.log(durations[i] * rate / Math.max(1, parts[j].chars)))); if (gap < price[i + 1][j + 1]) { price[i + 1][j + 1] = gap; came[i + 1][j + 1] = 3; } }
        }
        const pairs = [];
        for (let i = n, j = m; i || j;) { const step = came[i][j]; if (step === 3) { pairs.unshift([i - 1, j - 1]); i--; j--; } else if (step === 1) i--; else j--; }
        const speeds = pairs.map(([i, j]) => parts[j].chars / durations[i]).sort((a, b) => a - b);
        found = {pairs, price: price[n][m], rate};
        const next = speeds[speeds.length >> 1];
        if (!next || Math.abs(next - rate) < .05) break;
        rate = next;
      }
      if (!best || found.price < best.price) best = found;
    }
    const gaps = best.pairs.map(([i, j]) => Math.abs(Math.log(durations[i] * best.rate / Math.max(1, parts[j].chars))));
    const sure = best.pairs.length >= n * .8 && best.rate > 9 && best.rate < 30 && gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length < .2;
    return sure ? best.pairs : null;
  }
  // Donne leurs noms aux pistes et les relie au texte. Dans le doute, rien ne change : « Piste 12 » vaut mieux qu'un mauvais chapitre.
  function link(audio, {list, weights}) {
    const marked = audio.tracks.length === 1 && audio.marks?.length > 1, units = marked ? audio.marks : audio.tracks;
    const pairs = pair(chapters(audio).map(one => one.seconds), list), before = [0];
    for (const weight of weights) before.push(before.at(-1) + weight);
    const at = (n, part) => Math.round((before[n] + weights[n] * part) / before.at(-1) * 1e4) / 100;
    const names = new Map((pairs || []).map(([i, j]) => [i, list[j]]));
    const linked = units.map((unit, i) => {
      const {v, g, ...rest} = unit, section = names.get(i);
      if (!section?.parts.length) return rest;
      const last = section.parts.at(-1);
      return {...rest, t: section.title, v: section.parts, g: [at(section.parts[0][0], section.parts[0][1]), at(last[0], last[2])]};
    });
    const {text, ...kept} = audio;
    return {...kept, [marked ? 'marks' : 'tracks']: linked, map: pairs ? 1 : 0, ...(pairs ? {} : {text: {w: weights, ...story(list, at)}})};
  }
  // Sans chapitres reliés : du premier long chapitre au dernier, le reste n'est pas lu à voix haute.
  function story(list, at) {
    const long = list.filter(section => section.chars >= 3000), told = long.length ? long : list;
    const first = told[0]?.parts[0], last = told.at(-1)?.parts.at(-1);
    return {from: first ? at(first[0], first[1]) : 0, to: last ? at(last[0], last[2]) : 100};
  }

  // ---------- Du texte à la voix, et de la voix au texte ----------
  const seconds = audio => (audio?.tracks || []).reduce((sum, one) => sum + one.d, 0);
  const elapsed = (audio, place) => audio.tracks.slice(0, place.t).reduce((sum, one) => sum + one.d, 0) + place.s;
  function placeAt(audio, moment) {
    let left = Math.max(0, moment);
    for (let t = 0; t < audio.tracks.length; t++) { if (left < audio.tracks[t].d || t === audio.tracks.length - 1) return {t, s: Math.min(left, Math.max(0, audio.tracks[t].d - 1))}; left -= audio.tracks[t].d; }
    return {t: 0, s: 0};
  }
  const chapterAt = (list, place) => Math.max(0, list.findLastIndex(one => one.track < place.t || one.track === place.t && one.from <= place.s + .05));
  // Où en est la voix dans le livre écrit : {percent, value, part, chapter}, comme la liseuse range sa page.
  function toText(audio, place) {
    const list = chapters(audio), whole = seconds(audio);
    if (!audio.map) {
      const text = audio.text, done = whole ? elapsed(audio, place) / whole : 0;
      if (!text) return {percent: done * 100};
      const percent = text.from + (text.to - text.from) * done, goal = percent / 100 * text.w.reduce((sum, one) => sum + one, 0);
      let n = 0, sum = 0;
      while (n < text.w.length - 1 && sum + text.w[n] <= goal) sum += text.w[n++];
      return {percent, value: n + 1, part: Math.min(1, Math.max(.0001, (goal - sum) / text.w[n]))};
    }
    let i = chapterAt(list, place), part = Math.min(1, Math.max(0, (place.s - list[i].from) / list[i].seconds));
    // Générique, remerciements : ils ne sont pas dans le texte, on reste au bord du chapitre voisin.
    while (i >= 0 && !list[i].v) { i--; part = 1; }
    if (i < 0) { i = list.findIndex(one => one.v); part = 0; }
    const one = list[i], goal = part * one.v.reduce((sum, [, , , chars]) => sum + chars, 0);
    let sum = 0, k = 0;
    while (k < one.v.length - 1 && sum + one.v[k][3] <= goal) sum += one.v[k++][3];
    const [n, from, to, chars] = one.v[k];
    return {percent: one.g[0] + (one.g[1] - one.g[0]) * part, value: n + 1, part: Math.max(.0001, from + (to - from) * Math.min(1, (goal - sum) / chars)), chapter: numberOf(one.name) || null, index: i};
  }
  // Où reprendre la voix d'après la page lue : position = {value, part, percent}. Rend {t, s}, ou null si rien ne permet de le dire.
  function toVoice(audio, position) {
    const list = chapters(audio), whole = seconds(audio), n = Number(position?.value) - 1, percent = Number(position?.percent);
    if (audio.map && position?.unit === 'chapter' && n >= 0) {
      let part = Math.min(1, Math.max(0, Number(position.part) || 0));
      for (const one of list) {
        let sum = 0;
        for (const [section, from, to, chars] of one.v || []) {
          // Une page gardée avant les livres audio : sa place dans le texte, en signes.
          if (section === n && position.part == null && position.offset > 0) part = Math.min(1, position.offset / (chars / Math.max(.0001, to - from)));
          if (section === n && part >= from && part < to + .0001) return inside(one, (sum + chars * (part - from) / Math.max(.0001, to - from)) / one.v.reduce((all, item) => all + item[3], 0));
          sum += chars;
        }
      }
    }
    if (!Number.isFinite(percent)) return null;
    if (audio.map) {
      const one = list.find(item => item.g && percent < item.g[1]) || list.findLast(item => item.g);
      return inside(one, Math.max(0, percent - one.g[0]) / Math.max(.01, one.g[1] - one.g[0]));
    }
    const {from = 0, to = 100} = audio.text || {};
    return placeAt(audio, Math.min(1, Math.max(0, (percent - from) / Math.max(1, to - from))) * whole);
  }
  const inside = (one, part) => ({t: one.track, s: one.from + Math.min(one.seconds - 1, one.seconds * Math.min(1, part))});
  root.ElpAudioLivre = {isAudioFile, examine, examineFolder, describe, chapters, label, sections, pair, link, seconds, elapsed, placeAt, chapterAt, toText, toVoice};
})(globalThis);
