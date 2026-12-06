/* Prépare, hors de l'écran principal, les couvertures à la taille d'affichage des grilles et listes.
   Reçoit {id, data} (couverture en data: ou fichier Blob), renvoie {id, blob} ou {id, error}. */
const MAX_WIDTH = 440;
const MAX_HEIGHT = 660;

function dataToBlob(data) {
  const comma = data.indexOf(',');
  const head = data.slice(5, comma);
  const type = head.split(';')[0] || 'image/png';
  if (!head.endsWith(';base64')) return new Blob([decodeURIComponent(data.slice(comma + 1))], {type});
  const bytes = atob(data.slice(comma + 1));
  const buffer = new Uint8Array(bytes.length);
  for (let index = 0; index < bytes.length; index++) buffer[index] = bytes.charCodeAt(index);
  return new Blob([buffer], {type});
}

async function shrink(data) {
  const source = data instanceof Blob ? data : dataToBlob(data);
  const bitmap = await createImageBitmap(source);
  const scale = Math.min(1, MAX_WIDTH / bitmap.width, MAX_HEIGHT / bitmap.height);
  if (scale >= 1 && source.size < 160000) {
    bitmap.close();
    return source;
  }
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const webp = await canvas.convertToBlob({type: 'image/webp', quality: .9});
  // Safari ne sait pas encoder le WebP : il rend du PNG, plus lourd ; le JPEG suffit alors.
  return webp.type === 'image/webp' ? webp : canvas.convertToBlob({type: 'image/jpeg', quality: .9});
}

self.addEventListener('message', async event => {
  const {id, data} = event.data || {};
  try {
    self.postMessage({id, blob: await shrink(data)});
  } catch (error) {
    self.postMessage({id, error: String(error?.message || error)});
  }
});
