const bookDocument = (() => {
  const MiB = 1024 * 1024;
  const maxBytes = 500 * MiB;
  const singleUploadBytes = 50 * MiB;
  const partBytes = 8 * MiB;
  const mimeTypes = {
    PDF: 'application/pdf',
    EPUB: 'application/epub+zip',
  };
  const fingerprints = new WeakMap();
  let zipModule;

  function size(file) {
    return file.size ?? file.byteLength;
  }

  async function bytes(file, start = 0, end = size(file)) {
    if (file instanceof Uint8Array) return file.slice(start, end);
    if (file.readBytes) return file.readBytes(start, end);
    return new Uint8Array(await file.slice(start, end).arrayBuffer());
  }

  async function fingerprint(file) {
    if (fingerprints.has(file)) return fingerprints.get(file);
    const pending = (async () => {
      let digest;
      if (file.size <= 100 * MiB) {
        digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
      } else {
        // Files above the former import limit use a hash of the ordered part hashes.
        const label = new TextEncoder().encode('Entre les pages: SHA-256 by part\n');
        const parts = new Uint8Array(label.length + 32 * Math.ceil(file.size / partBytes));
        parts.set(label);
        for (let offset = 0, position = label.length; offset < file.size; offset += partBytes, position += 32) {
          const part = await bytes(file, offset, Math.min(offset + partBytes, file.size));
          const hash = await crypto.subtle.digest('SHA-256', part);
          parts.set(new Uint8Array(hash), position);
        }
        digest = await crypto.subtle.digest('SHA-256', parts);
      }
      return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    })();
    fingerprints.set(file, pending);
    try { return await pending; }
    catch (error) { fingerprints.delete(file); throw error; }
  }

  async function openPdf(pdf, file, options, track) {
    const length = size(file);
    if (length <= singleUploadBytes) {
      const task = pdf.getDocument({...options, data: await bytes(file)});
      track(task);
      return task.promise;
    }
    let task;
    let failure;
    let stopped = false;
    class DocumentRanges extends pdf.PDFDataRangeTransport {
      requestDataRange(start, end) {
        void bytes(file, start, end).then(data => {
          if (stopped) return;
          if (data.byteLength !== end - start) throw Error('Une partie du fichier PDF est incomplète.');
          this.onDataRange(start, data);
        }).catch(error => {
          if (stopped) return;
          failure = error;
          void task.destroy().catch(() => {});
        });
      }
      abort() { stopped = true; }
    }
    task = pdf.getDocument({...options, range: new DocumentRanges(length), rangeChunkSize: 64 * 1024,
      disableAutoFetch: true, disableStream: true});
    track(task);
    try { return await task.promise; }
    catch (error) { throw failure ?? error; }
  }

  async function openZip(file) {
    zipModule ??= import('./vendor/zip-reader.min.js').catch(error => { zipModule = undefined; throw error; });
    await zipModule;
    const {Reader, ZipReader} = globalThis.zip;
    class DocumentReader extends Reader {
      constructor() {
        super();
        this.size = size(file);
      }
      readUint8Array(index, length) { return bytes(file, index, Math.min(this.size, index + length)); }
    }
    const archive = new ZipReader(new DocumentReader(), {useWebWorkers: false});
    const entries = new Map((await archive.getEntries()).filter(entry => !entry.directory).map(entry => [entry.filename, entry]));
    return {
      async readEntry(path, limit) {
        const entry = entries.get(path);
        if (!entry) return null;
        const length = entry.uncompressedSize;
        if (!Number.isSafeInteger(length) || length < 0 || length > limit || entry.compressedSize > limit + 64 * 1024) {
          throw Error('Cette ressource du livre est trop volumineuse pour la liseuse.');
        }
        const result = new Uint8Array(length);
        let offset = 0;
        const output = new WritableStream({
          write(data) {
            if (offset + data.byteLength > length) throw Error('Une ressource de l’EPUB est illisible.');
            result.set(data, offset);
            offset += data.byteLength;
          },
        });
        await entry.getData(output, {checkSignature: true});
        if (offset !== length) throw Error('Une ressource de l’EPUB est incomplète.');
        return result;
      },
    };
  }

  return {bytes, size, fingerprint, maxBytes, singleUploadBytes, partBytes, mimeTypes, openPdf, openZip};
})();
