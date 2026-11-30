const annotationPdfScripts = new Map();

function loadAnnotationPdfLibrary(path,globalName) {
  if (globalThis[globalName]) return Promise.resolve();
  if (annotationPdfScripts.has(path)) return annotationPdfScripts.get(path);
  const loaded = new Promise((resolve,reject) => {
    const script = document.createElement('script');
    script.src = path;
    script.onload = () => globalThis[globalName] ? resolve() : reject(new Error('Moteur PDF indisponible'));
    script.onerror = () => {script.remove();reject(new Error('Moteur PDF indisponible'));};
    document.head.append(script);
  }).catch(error => {annotationPdfScripts.delete(path);throw error;});
  annotationPdfScripts.set(path,loaded);
  return loaded;
}

async function downloadAnnotationPdf(title,mode,groups) {
  await Promise.all([
    loadAnnotationPdfLibrary('./vendor/pdf-lib.min.js','PDFLib'),
    loadAnnotationPdfLibrary('./vendor/pdf-fontkit.min.js','fontkit'),
  ]);
  const bytes = await buildAnnotationPdf(title,mode,groups);
  const filename = title.replace(/[<>:"/\\|?*\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().slice(0,120) || 'Entre les pages';
  const link = document.createElement('a');
  link.download = filename + ' – Annotations.pdf';
  const url = URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
  link.href = url;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url),60000);
}

async function buildAnnotationPdf(title,mode,groups) {
  const {PDFDocument,rgb} = globalThis.PDFLib;
  const response = await fetch(new URL('./fonts/alegreya.woff',document.baseURI));
  if (!response.ok) throw new Error('Police du PDF indisponible');
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(globalThis.fontkit);
  const font = await pdf.embedFont(await response.arrayBuffer(),{subset:true});
  pdf.setTitle(title + ' · Annotations');
  pdf.setCreator('Entre les Pages');
  const supported = new Set(font.getCharacterSet());
  const ink = rgb(.27,.21,.24);
  const accent = rgb(.47,.29,.36);
  const sheet = [595.28,841.89];
  const inset = 49;
  const textBox = sheet[0] - 2 * inset;
  let page;
  let y;

  const needsFallback = value => [...value].some(char => !supported.has(char.codePointAt(0)));
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  await document.fonts?.load('16px "Alegreya Lecture"');
  function setRasterFont(size) { ctx.font = `${size * 3}px "Alegreya Lecture", Georgia, serif`; }
  function measure(value,size) {
    if (!needsFallback(value)) return font.widthOfTextAtSize(value,size);
    setRasterFont(size);
    return ctx.measureText(value).width / 3;
  }
  function wrap(value,size,limit) {
    const lines = [];
    for (const paragraph of String(value).normalize('NFC').split(/\r?\n/)) {
      let pending = '';
      for (const word of paragraph.trim().split(/\s+/).filter(Boolean)) {
        const next = pending ? pending + ' ' + word : word;
        if (measure(next,size) <= limit) {pending = next; continue;}
        if (pending) lines.push(pending);
        pending = '';
        for (const char of word) {
          if (pending && measure(pending + char,size) > limit) {lines.push(pending);pending = '';}
          pending += char;
        }
      }
      lines.push(pending);
    }
    return lines;
  }
  function addPage() { page = pdf.addPage(sheet); y = sheet[1]-inset; }
  function requireSpace(space) { if (y - space < inset) addPage(); }
  async function write(value,{size=13,indent=0,color=ink,paint=null} = {}) {
    for (const line of wrap(value,size,textBox-indent)) {
      requireSpace(size * 1.48);
      const width = measure(line,size);
      const x = inset + indent;
      if (line && paint) page.drawRectangle({x:x-1,y:y-2,width:width+2,height:size+2,color:paint});
      if (line && needsFallback(line)) {
        canvas.width = Math.max(1,Math.ceil(width*3)+9);
        canvas.height = Math.ceil(size*5);
        setRasterFont(size);
        ctx.fillStyle = color === accent ? '#784b5b' : '#45363d';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(line,0,size*3.5);
        const textImage = await pdf.embedPng(canvas.toDataURL('image/png'));
        page.drawImage(textImage,{x,y:y-(canvas.height-size*3.5)/3,width:canvas.width/3,height:canvas.height/3});
      } else if (line) page.drawText(line,{x,y,font,size,color});
      y -= size*1.48;
    }
  }
  function markBackground(color) {
    const hex = /^#[\da-f]{6}$/i.test(color || '') ? color.slice(1) : 'd1aab6';
    return rgb(...[0,2,4].map(offset => .78 + .22*(Number.parseInt(hex.slice(offset,offset+2),16)/255)));
  }
  async function writeGroup(group,depth=0) {
    if (!group.rows.length && !group.children?.some(child => child.rows.length)) return;
    requireSpace(68);
    await write(group.title,{size:depth ? 15 : 18,indent:depth*13,color:accent});
    y -= 3;
    for (const row of group.rows) {
      requireSpace(53);
      const indent = 12 + depth*13;
      if (mode === 'analysis') await write(row.chapter,{size:10,indent,color:accent});
      await write('• ' + (row.quote || row.label),{indent,paint:row.mark?.kind === 'highlight' ? markBackground(row.mark.color) : null});
      for (const detail of row.details) await write(detail,{indent:indent+10,size:11,color:accent});
      for (const note of row.notes) {
        requireSpace(36);
        await write('Ma note',{indent:indent+10,size:10,color:accent});
        await write(note,{indent:indent+10,size:12});
      }
      y -= 8;
    }
    for (const child of group.children || []) await writeGroup(child,depth+1);
    y -= 6;
  }
  addPage();
  await write('Annotations',{size:27,color:accent});
  await write(title,{size:18});
  await write(mode === 'analysis' ? 'Par analyse' : 'Par chapitre',{size:11,color:accent});
  y -= 14;
  if (!groups.some(group => group.rows.length || group.children?.some(child => child.rows.length))) {
    await write('Aucune annotation dans ce livre.');
  }
  for (const group of groups) await writeGroup(group);
  pdf.getPages().forEach((sheet,index) => {
    sheet.drawText(String(index+1),{font,size:10,x:sheet.getWidth()/2-3,y:25,color:accent});
  });
  return pdf.save();
}
