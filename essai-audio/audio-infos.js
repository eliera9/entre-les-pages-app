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
    const version = head[3], size = syncsafe(head, 6), infos = {format: 'MP3', chapters: []};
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
  root.ElpAudio = {read, sort, type};
})(globalThis);
