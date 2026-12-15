// Décompression des pages d'un CBR, à part de l'écran pour que la liseuse reste fluide.
// Reçoit une petite archive RAR qui ne contient qu'une image et renvoie l'image décompressée.
import {createExtractorFromData} from './vendor/unrar.min.mjs';

let binary;
const wasm = () => binary ??= fetch(new URL('./vendor/unrar.wasm', import.meta.url))
  .then(response => {
    if (!response.ok) throw Error('Le lecteur de CBR est indisponible.');
    return response.arrayBuffer();
  })
  .catch(error => { binary = undefined; throw error; });

async function extract(data) {
  const extractor = await createExtractorFromData({wasmBinary: await wasm(), data});
  // La liste est lue jusqu'au bout : c'est ce qui referme l'archive dans le décodeur.
  const files = [...extractor.extract().files];
  const image = files.find(file => !file.fileHeader.flags.directory && file.extraction);
  if (!image) throw Error('Cette planche du CBR est illisible.');
  return image.extraction;
}

self.addEventListener('message', async event => {
  const {id, data} = event.data || {};
  try {
    const bytes = await extract(data);
    const copy = bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength ? bytes : bytes.slice();
    self.postMessage({id, bytes: copy}, [copy.buffer]);
  } catch (error) {
    const reason = error?.reason || '';
    self.postMessage({id, error: /PASSWORD|ENCRYPT/i.test(reason) ? 'password' : String(error?.message || reason || error)});
  }
});
