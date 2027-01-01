// Ouvre un livre audio rangé dans un ZIP sans le décompresser : la table du ZIP est à la fin du fichier,
// elle dit où commence chaque piste. Une piste rangée telle quelle se lit directement dans le ZIP.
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
  // Une piste d'un ZIP gardé sur l'appareil, prête à être jouée. Compressée, elle est décompressée seule, sans le reste du livre.
  async function track(file, source, entry) {
    if (entry.secret || entry.method !== 0 && entry.method !== 8) throw Error('ZIP protégé');
    const from = await begin(source, entry), raw = file.slice(from, from + entry.packed);
    return entry.method === 0 ? raw : new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
  }
  const device = file => ({size: file.size, readBytes: async (from, to) => new Uint8Array(await file.slice(Math.max(0, from), to).arrayBuffer())});
  root.ElpAudioZip = {open, begin, track, device};
})(globalThis);
