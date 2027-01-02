// Livres audio (1er janvier 2027) : ouvrir un ZIP de pistes sans le télécharger en entier, et lire ce que ces pistes disent d'elles.
// Essayé sur un vrai livre de 58 pistes (1,1 Go). Script simple, sans lien avec l'écran : lecteur-audio.js et ajout-audio.js s'en servent.

// La table du ZIP est à la fin du fichier, elle dit où commence chaque piste.
(root => {
  const AUDIO = /\.(mp3|m4b|m4a|mp4|aac|ogg|opus|flac|wav)$/i, IMAGE = /\.(jpe?g|png|webp)$/i;
  const view = data => new DataView(data.buffer, data.byteOffset, data.byteLength);
  // Noms écrits à l'ancienne (Windows) : les lettres accentuées du français.
  const old = {0x80: 'Ç', 0x82: 'é', 0x83: 'â', 0x84: 'ä', 0x85: 'à', 0x87: 'ç', 0x88: 'ê', 0x89: 'ë', 0x8a: 'è', 0x8b: 'ï', 0x8c: 'î', 0x90: 'É', 0x93: 'ô', 0x94: 'ö', 0x96: 'û', 0x97: 'ù', 0x81: 'ü', 0xb5: 'Á', 0xb7: 'À', 0xd4: 'È'};
  function name(data) {
    try { return new TextDecoder('utf-8', {fatal: true}).decode(data); }
    catch (error) { return Array.from(data, byte => byte < 128 ? String.fromCharCode(byte) : old[byte] || '_').join(''); }
  }
  // source : {size, readBytes(début, fin)}, un fichier de l'appareil ou un fichier du Drive lu par morceaux.
  async function open(source) {
    const tail = Math.min(source.size, 66000), end = await source.readBytes(source.size - tail, source.size), look = view(end);
    let at = end.length - 22;
    while (at >= 0 && look.getUint32(at, true) !== 0x06054b50) at--;
    if (at < 0) throw Error('ZIP illisible');
    let count = look.getUint16(at + 10, true), size = look.getUint32(at + 12, true), from = look.getUint32(at + 16, true);
    if (at >= 20 && look.getUint32(at - 20, true) === 0x07064b50) {
      const place = Number(look.getBigUint64(at - 12, true)), long = view(await source.readBytes(place, place + 56));
      count = Number(long.getBigUint64(32, true)); size = Number(long.getBigUint64(40, true)); from = Number(long.getBigUint64(48, true));
    }
    const data = await source.readBytes(from, from + size), table = view(data), list = [];
    for (let i = 0, p = 0; i < count && p + 46 <= data.length && table.getUint32(p, true) === 0x02014b50; i++) {
      const flags = table.getUint16(p + 8, true), method = table.getUint16(p + 10, true);
      let packed = table.getUint32(p + 20, true), full = table.getUint32(p + 24, true), start = table.getUint32(p + 42, true);
      const names = table.getUint16(p + 28, true), extra = table.getUint16(p + 30, true), note = table.getUint16(p + 32, true);
      for (let e = p + 46 + names; e + 4 <= p + 46 + names + extra;) {
        const length = table.getUint16(e + 2, true);
        if (table.getUint16(e, true) === 1) { let v = e + 4; if (full === 0xffffffff) { full = Number(table.getBigUint64(v, true)); v += 8; } if (packed === 0xffffffff) { packed = Number(table.getBigUint64(v, true)); v += 8; } if (start === 0xffffffff) start = Number(table.getBigUint64(v, true)); }
        e += 4 + length;
      }
      const path = name(data.subarray(p + 46, p + 46 + names));
      if (!path.endsWith('/') && !/(^|\/)(__MACOSX|\.)/.test(path)) list.push({path, name: path.split('/').pop(), start, packed, size: full, method, secret: Boolean(flags & 1)});
      p += 46 + names + extra + note;
    }
    return {audio: list.filter(one => AUDIO.test(one.name)), images: list.filter(one => IMAGE.test(one.name)), others: list.filter(one => !AUDIO.test(one.name) && !IMAGE.test(one.name))};
  }
  // Où commencent vraiment les octets d'une piste dans le ZIP.
  async function begin(source, entry) {
    if (entry.from) return entry.from;
    const head = view(await source.readBytes(entry.start, entry.start + 30));
    return entry.from = entry.start + 30 + head.getUint16(26, true) + head.getUint16(28, true);
  }
  // Une piste entière, prête à être jouée. Compressée, elle est décompressée seule, sans le reste du livre.
  async function track(source, entry) {
    if (entry.whole) return source.readBlob(0, source.size);
    if (entry.secret || entry.method !== 0 && entry.method !== 8) throw Error('ZIP protégé');
    const from = await begin(source, entry), raw = await source.readBlob(from, from + entry.packed);
    return entry.method === 0 ? raw : new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
  }
  // Le début d'une piste seulement (titre, voix, couverture, débit) : « wanted » octets une fois décompressés.
  async function head(source, entry, wanted) {
    const from = await begin(source, entry), raw = await source.readBlob(from, from + Math.min(entry.packed, wanted));
    if (entry.method === 0) return raw;
    const reader = raw.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [];
    // Coupée au milieu, la piste finit sur une erreur : ce qui est déjà sorti suffit.
    try { for (;;) { const {done, value} = await reader.read(); if (done) break; parts.push(value); } } catch (error) { /* fin du morceau */ }
    return new Blob(parts);
  }
  const device = file => ({size: file.size, readBlob: async (from, to) => file.slice(Math.max(0, from), to),
    readBytes: async (from, to) => new Uint8Array(await file.slice(Math.max(0, from), to).arrayBuffer())});
  root.ElpAudioZip = {open, begin, track, head, device};
})(globalThis);

// Lit ce qu'un fichier audio dit de lui : titre, auteur, voix, durée, chapitres, couverture.
// Seuls les morceaux utiles sont lus, jamais le fichier entier : un livre audio pèse souvent plusieurs centaines de Mo.
(root => {
  const bytes = async (file, from, to) => new Uint8Array(await file.slice(Math.max(0, from), Math.min(file.size, to)).arrayBuffer());
  const view = data => new DataView(data.buffer, data.byteOffset, data.byteLength);
  const latin = data => new TextDecoder('windows-1252').decode(data);
  const utf8 = data => new TextDecoder('utf-8').decode(data);
  const clean = text => String(text || '').replace(/\u0000+/g, ' ').replace(/\s+/g, ' ').trim();

  // ——— MP3 ———
  const syncsafe = (data, at) => (data[at] & 127) << 21 | (data[at + 1] & 127) << 14 | (data[at + 2] & 127) << 7 | data[at + 3] & 127;
  function text(data) {
    const body = data.subarray(1);
    if (data[0] === 1 || data[0] === 2) {
      const big = data[0] === 2 || body[0] === 0xfe && body[1] === 0xff;
      return clean(new TextDecoder(big ? 'utf-16be' : 'utf-16le').decode(body).replace(/\ufeff/g, ''));
    }
    return clean(data[0] === 3 ? utf8(body) : latin(body));
  }
  function picture(data, short) {
    let at = 1, mime = 'image/jpeg';
    if (short) { mime = latin(data.subarray(1, 4)) === 'PNG' ? 'image/png' : mime; at = 4; }
    else { const end = data.indexOf(0, at); if (end < 0) return null; mime = latin(data.subarray(at, end)) || mime; at = end + 1; }
    at += 1;
    if (data[0] === 1 || data[0] === 2) { while (at + 1 < data.length && (data[at] || data[at + 1])) at += 2; at += 2; }
    else { while (at < data.length && data[at]) at += 1; at += 1; }
    return at < data.length ? new Blob([data.slice(at)], {type: mime.includes('/') ? mime : 'image/' + mime.toLowerCase()}) : null;
  }
  function frames(data, version) {
    const found = [], short = version === 2, head = short ? 6 : 10;
    for (let at = 0; at + head <= data.length;) {
      const id = latin(data.subarray(at, at + (short ? 3 : 4)));
      if (!/^[A-Z0-9]{3,4}$/.test(id)) break;
      const size = short ? data[at + 3] << 16 | data[at + 4] << 8 | data[at + 5] : version === 4 ? syncsafe(data, at + 4) : view(data).getUint32(at + 4);
      if (size <= 0 || at + head + size > data.length) break;
      found.push([id, data.subarray(at + head, at + head + size)]);
      at += head + size;
    }
    return found;
  }
  async function mp3(file, head) {
    const version = head[3], size = syncsafe(head, 6), infos = {format: 'MP3', chapters: [], tag: 10 + size};
    let data = await bytes(file, 10, 10 + size);
    if (head[5] & 128 && version < 4) { const kept = []; for (let i = 0; i < data.length; i++) { kept.push(data[i]); if (data[i] === 0xff && data[i + 1] === 0) i++; } data = new Uint8Array(kept); }
    if (head[5] & 64) data = data.subarray(version === 4 ? syncsafe(data, 0) : view(data).getUint32(0) + 4);
    const names = {TIT2: 'title', TT2: 'title', TPE1: 'author', TP1: 'author', TALB: 'album', TAL: 'album', TCOM: 'voice', TCM: 'voice', TRCK: 'track', TRK: 'track', TPOS: 'disc', TPA: 'disc'};
    for (const [id, body] of frames(data, version)) {
      if (names[id]) infos[names[id]] = text(body);
      else if ((id === 'APIC' || id === 'PIC') && !infos.cover) infos.cover = picture(body, id === 'PIC');
      else if (id === 'CHAP') {
        const end = body.indexOf(0), start = view(body).getUint32(end + 1);
        const title = frames(body.subarray(end + 17), version).find(([name]) => name === 'TIT2');
        infos.chapters.push({start: start / 1000, title: title ? text(title[1]) : ''});
      }
    }
    infos.chapters.sort((a, b) => a.start - b.start);
    return infos;
  }

  // Le débit d'un MP3, pour connaître sa durée sans le lire en entier : {seconds} s'il le dit lui-même, sinon {perSecond} octets.
  const RATES = [[0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]];
  async function pace(file, from = 0) {
    const data = await bytes(file, from, from + 64 * 1024);
    for (let at = 0; at + 200 < data.length; at++) {
      if (data[at] !== 0xff || (data[at + 1] & 0xe6) !== 0xe2) continue;      // couche III
      const version = data[at + 1] >> 3 & 3, bits = RATES[version === 3 ? 0 : 1][data[at + 2] >> 4], hertz = [44100, 48000, 32000][data[at + 2] >> 2 & 3] / (version === 3 ? 1 : version === 2 ? 2 : 4);
      if (version === 1 || !bits || !hertz) continue;
      const mono = (data[at + 3] >> 6) === 3, mark = at + 4 + (version === 3 ? mono ? 17 : 32 : mono ? 9 : 17);
      if (/^(Xing|Info)$/.test(latin(data.subarray(mark, mark + 4))) && data[mark + 7] & 1) return {seconds: view(data).getUint32(mark + 8) * (version === 3 ? 1152 : 576) / hertz, perSecond: bits * 125};
      return {perSecond: bits * 125};
    }
    return null;
  }

  // ——— M4B, M4A, MP4 ———
  function* boxes(data, from = 0, to = data.length) {
    const look = view(data);
    for (let at = from; at + 8 <= to;) {
      let size = look.getUint32(at), head = 8;
      if (size === 1) { size = Number(look.getBigUint64(at + 8)); head = 16; } else if (size === 0) size = to - at;
      if (size < head || at + size > to) return;
      yield {type: latin(data.subarray(at + 4, at + 8)), from: at + head, to: at + size};
      at += size;
    }
  }
  const inside = (data, box, ...path) => path.reduce((found, type) => {
    if (!found) return null;
    for (const child of boxes(data, found.from + (found.type === 'meta' ? 4 : 0), found.to)) if (child.type === type) return child;
    return null;
  }, box);
  async function moov(file) {
    for (let at = 0; at + 8 <= file.size;) {
      const head = await bytes(file, at, at + 16), look = view(head);
      let size = look.getUint32(0);
      if (size === 1 && head.length === 16) size = Number(look.getBigUint64(8)); else if (size === 0) size = file.size - at;
      if (size < 8) return null;
      if (latin(head.subarray(4, 8)) === 'moov') return size > 80e6 ? null : bytes(file, at, at + size);
      at += size;
    }
    return null;
  }
  function table(data, box, width, read) {
    if (!box) return [];
    const look = view(data), count = look.getUint32(box.from + 4), list = [];
    for (let i = 0; i < count && box.from + 8 + (i + 1) * width <= box.to; i++) list.push(read(look, box.from + 8 + i * width));
    return list;
  }
  // Chapitres écrits comme une piste de texte (la façon d'Apple) : durée et place de chaque titre dans le fichier.
  async function chapterTrack(file, data, track) {
    const look = view(data), media = inside(data, track, 'mdia'), clock = inside(data, media, 'mdhd'), samples = inside(data, media, 'minf', 'stbl');
    if (!clock || !samples) return [];
    const scale = look.getUint32(clock.from + (data[clock.from] === 1 ? 20 : 12)) || 1;
    const durations = table(data, inside(data, samples, 'stts'), 8, (l, at) => [l.getUint32(at), l.getUint32(at + 4)]);
    const packs = table(data, inside(data, samples, 'stsc'), 12, (l, at) => [l.getUint32(at), l.getUint32(at + 4)]);
    const long = inside(data, samples, 'co64');
    const places = long ? table(data, long, 8, (l, at) => Number(l.getBigUint64(at))) : table(data, inside(data, samples, 'stco'), 4, (l, at) => l.getUint32(at));
    const sizes = inside(data, samples, 'stsz');
    if (!sizes || !places.length || !packs.length) return [];
    const same = look.getUint32(sizes.from + 4), count = Math.min(look.getUint32(sizes.from + 8), 5000), chapters = [];
    const sizeOf = i => same || look.getUint32(sizes.from + 12 + i * 4);
    const starts = []; let time = 0;
    for (const [many, each] of durations) for (let i = 0; i < many && starts.length < count; i++) { starts.push(time / scale); time += each; }
    let sample = 0;
    for (let chunk = 1; chunk <= places.length && sample < count; chunk++) {
      const many = packs.filter(pack => pack[0] <= chunk).at(-1)[1];
      let at = places[chunk - 1];
      for (let i = 0; i < many && sample < count; i++, sample++) {
        const size = sizeOf(sample), body = await bytes(file, at, at + size);
        const length = body.length > 1 ? view(body).getUint16(0) : 0, words = body.subarray(2, 2 + length);
        const wide = words[0] === 0xfe && words[1] === 0xff || words[0] === 0xff && words[1] === 0xfe;
        chapters.push({start: starts[sample] || 0, title: clean(wide ? new TextDecoder(words[0] === 0xfe ? 'utf-16be' : 'utf-16le').decode(words.subarray(2)) : utf8(words))});
        at += size;
      }
    }
    return chapters;
  }
  async function mp4(file, head) {
    const infos = {format: /\.m4b$/i.test(file.name) ? 'M4B' : /\.m4a$/i.test(file.name) ? 'M4A' : 'MP4', chapters: []};
    if (/^aaxc? ?/.test(latin(head.subarray(8, 12)))) infos.locked = true;
    const data = await moov(file);
    if (!data) return infos;
    const look = view(data);
    const top = {...[...boxes(data)][0]};
    const clock = inside(data, top, 'mvhd');
    if (clock) infos.duration = data[clock.from] === 1 ? Number(look.getBigUint64(clock.from + 24)) / look.getUint32(clock.from + 20) : look.getUint32(clock.from + 16) / look.getUint32(clock.from + 12);
    const tracks = [...boxes(data, top.from, top.to)].filter(box => box.type === 'trak');
    const number = track => { const head = inside(data, track, 'tkhd'); return head ? look.getUint32(head.from + (data[head.from] === 1 ? 20 : 12)) : 0; };
    let wanted = 0;
    for (const track of tracks) {
      const kind = inside(data, track, 'mdia', 'minf', 'stbl', 'stsd');
      if (kind && ['drms', 'aavd', 'enca'].includes(latin(data.subarray(kind.from + 12, kind.from + 16)))) infos.locked = true;
      const link = inside(data, track, 'tref', 'chap');
      if (link) wanted = look.getUint32(link.from);
    }
    const track = wanted && tracks.find(one => number(one) === wanted);
    if (track) infos.chapters = await chapterTrack(file, data, track).catch(() => []);
    const nero = inside(data, top, 'udta', 'chpl');
    if (!infos.chapters.length && nero) {
      let at = nero.from + 4 + (data[nero.from] ? 4 : 0);
      for (let left = data[at++]; left-- && at + 9 <= nero.to;) {
        const size = data[at + 8];
        infos.chapters.push({start: Number(look.getBigUint64(at)) / 1e7, title: clean(utf8(data.subarray(at + 9, at + 9 + size)))});
        at += 9 + size;
      }
    }
    const list = inside(data, top, 'udta', 'meta', 'ilst');
    const names = {'©nam': 'title', '©ART': 'author', 'aART': 'author', '©alb': 'album', '©nrt': 'voice', '©wrt': 'voice'};
    if (list) for (const box of boxes(data, list.from, list.to)) {
      const value = inside(data, box, 'data');
      if (!value) continue;
      const body = data.subarray(value.from + 8, value.to);
      if (box.type === 'covr') infos.cover ||= new Blob([body.slice()], {type: body[0] === 0x89 ? 'image/png' : 'image/jpeg'});
      else if (box.type === 'trkn') infos.track = String(view(body).getUint16(2));
      else if (box.type === 'disk') infos.disc = String(view(body).getUint16(2));
      else if (names[box.type]) infos[names[box.type]] ||= clean(utf8(body));
    }
    return infos;
  }

  async function read(file) {
    const head = await bytes(file, 0, 16), sign = latin(head);
    const format = (file.name.match(/\.([a-z0-9]{2,5})$/i)?.[1] || '').toUpperCase();
    try {
      if (sign.startsWith('ID3')) return await mp3(file, head);
      if (sign.slice(4, 8) === 'ftyp') return await mp4(file, head);
    } catch (error) { return {format, chapters: [], unread: true}; }
    return {format, chapters: [], locked: format === 'AAX' || format === 'AAXC' || format === 'AA'};
  }
  // L'ordre des fichiers d'un même livre : disque, puis piste, puis le nom (2 avant 10).
  const sort = parts => {
    const path = part => part.entry?.path || part.name || part.file.name;
    const first = value => parseInt(value, 10) || 0, tracks = parts.map(part => first(part.infos.disc) * 1e4 + first(part.infos.track));
    const sure = tracks.every(Boolean) && new Set(tracks).size === tracks.length;
    return parts.map((part, i) => [part, tracks[i]]).sort((a, b) => (sure ? a[1] - b[1] : 0) || path(a[0]).localeCompare(path(b[0]), 'fr', {numeric: true})).map(([part]) => part);
  };
  // Un type clair pour le lecteur : sur iPhone, un .m4b arrive souvent sans type ou avec un type inconnu.
  const type = file => ({mp3: 'audio/mpeg', m4b: 'audio/mp4', m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', wav: 'audio/wav'})[(file.name.split('.').pop() || '').toLowerCase()] || file.type;
  root.ElpAudio = {read, pace, sort, type};
})(globalThis);
