// Read typography from the EPUB without adopting its stylesheets in the application.
function createEpubEditionStyles(readCss) {
  const cache = new Map();
  const properties = ['text-align','text-indent','font-weight','font-style','font-variant','font-size','line-height','letter-spacing','hyphens',
    'margin-top','margin-bottom','margin-left','margin-right','padding-top','padding-bottom','padding-left','padding-right','vertical-align'];
  const numeric = /^(?:0|(?:\d+(?:\.\d+)?|\.\d+)(?:%|em|rem|px|pt)?|normal|auto|inherit)$/i;
  function declarations(style) {
    const list = [];
    for (const prop of properties) {
      const val = style.getPropertyValue(prop).trim();
      if (!val || val.length > 28 || !/^[\w.%-]+$/.test(val)) continue;
      if (/^(margin|padding|text-indent|font-size|line-height|letter-spacing)/.test(prop) && !numeric.test(val)) continue;
      list.push({prop,val,important:style.getPropertyPriority(prop) === 'important'});
    }
    return list;
  }
  function parse(css) {
    const rules = [];
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      for (const rule of sheet.cssRules) {
        if (!rule.selectorText || rules.length >= 800) continue;
        const values = declarations(rule.style);
        if (!values.length) continue;
        for (const selector of rule.selectorText.split(',')) {
          // Structural selectors target the detached XHTML, never the app.
          if (selector.length > 180 || !/^[\w.#*\-\s>+~]+$/.test(selector)) continue;
          const ids = (selector.match(/#/g) || []).length;
          const classes = (selector.match(/\./g) || []).length;
          const tags = selector.split(/[\s>+~]+/).filter(part => /^[a-z]/i.test(part)).length;
          rules.push({selector,score:ids*10000+classes*100+tags,values});
        }
      }
    } catch { /* EPUBs with no usable stylesheet still display their contents. */ }
    return rules;
  }
  return async function forDocument(doc,path,info) {
    const matched = new WeakMap();
    function assign(el,score,values) {
      let map = matched.get(el);
      if (!map) {map=new Map();matched.set(el,map);}
      for (const item of values) {
        const priority = score + (item.important ? 100000000 : 0);
        if (priority >= (map.get(item.prop)?.priority ?? -1)) map.set(item.prop,{value:item.val,priority});
      }
    }
    for (const source of doc.querySelectorAll('head link,head style')) {
      let rules;
      if (source.localName === 'style') rules=parse(source.textContent);
      else {
        if (!source.getAttribute('rel')?.toLowerCase().split(/\s+/).includes('stylesheet')) continue;
        const ref = source.getAttribute('href');
        // The archive reader normalizes relative paths and resolves only embedded files.
        rules = await readCss(path,ref,cache,parse);
      }
      for (const rule of rules) {
        try {for (const el of doc.querySelectorAll(rule.selector)) assign(el,rule.score,rule.values);} catch { /* Optional selector. */ }
      }
    }
    const inline = document.createElement('span');
    return function apply(source,target) {
      if (source.hasAttribute('style')) {
        inline.style.cssText=source.getAttribute('style');
        assign(source,1000000,declarations(inline.style));
      }
      const values=matched.get(source);
      const align=source.getAttribute('align');
      if (/^(center|left|right|justify)$/i.test(align || '')) target.style.textAlign=align;
      if (!values) return;
      for (const [prop,{value}] of values) {
        if (info.plate) continue;
        if (!info.preview && info.kind !== 'matter') {
          // Keep intentional alignment and italic/bold inside the reader's validated novel typography.
          if (prop === 'font-size' && source.localName === 'span' && value.endsWith('%') && parseFloat(value) >= 200 && source.textContent.trim().length === 1) {target.style.fontSize=value;target.style.lineHeight='.92';continue;}
          if (!['text-align','font-style','font-weight','font-variant','vertical-align','text-indent'].includes(prop)) continue;
          if (source.matches('h1,h2,h3,h4,h5,h6')) continue;
        }
        if (!info.preview && info.center && /^(padding|margin)-top$/.test(prop) && value.endsWith('%') && parseFloat(value)>=20) {
          target.dataset.editionOpeningSpace=value;
          continue;
        }
        if (!info.preview && prop === 'font-size' && /^(p|h[1-6])$/.test(source.localName) && /[0-9](?:%|em|rem|px|pt)$/.test(value)) {
          target.style.fontSize='max(var(--reader-label-size),'+value+')';
        } else target.style.setProperty(prop,value);
      }
    };
  };
}

// Replace a light paper field with transparency. A colour photograph keeps its original interior.
async function adaptEpubIllustration(image) {
  if (!image.naturalWidth || !image.naturalHeight) return;
  const probe=document.createElement('canvas');
  probe.width=probe.height=40;
  const probeContext=probe.getContext('2d',{willReadFrequently:true});
  if (!probeContext) return;
  probeContext.drawImage(image,0,0,40,40);
  const sampled=probeContext.getImageData(0,0,40,40).data;
  let neutral=0, light=0, edge=0, opaque=0;
  for (let i=0;i<1600;i++) {
    const p=i*4,r=sampled[p],g=sampled[p+1],b=sampled[p+2];
    if (sampled[p+3]<245) continue;
    opaque++;
    if (Math.max(r,g,b)-Math.min(r,g,b)<14) neutral++;
    if (Math.min(r,g,b)>226) {
      light++;
      if (i<40 || i>=1560 || i%40===0 || i%40===39) edge++;
    }
  }
  const ink=opaque>0 && neutral/opaque>.975 && (light/opaque>.38 || opaque<1400);
  const paperCorners=[0,39,1560,1599].filter(i => {
    const p=i*4;
    return sampled[p+3]>245 && Math.min(sampled[p],sampled[p+1],sampled[p+2])>230;
  }).length;
  if (!ink && edge<124 && (paperCorners<3 || edge<12)) return;
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,2200/Math.max(image.naturalWidth,image.naturalHeight));
  const width=canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
  const height=canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if (!ctx) return;
  ctx.drawImage(image,0,0,width,height);
  const bitmap=ctx.getImageData(0,0,width,height),pixels=bitmap.data;
  if (ink) {
    for (let p=0;p<pixels.length;p+=4) {
      const gray=(pixels[p]*.2126+pixels[p+1]*.7152+pixels[p+2]*.0722);
      pixels[p+3]=Math.round(pixels[p+3]*Math.max(0,1-gray/250));
      pixels[p]=73;pixels[p+1]=58;pixels[p+2]=59;
    }
  } else {
    const queue=new Uint32Array(width*height);
    let begin=0,end=0;
    function clear(i) {
      const p=i*4;
      if (pixels[p+3]===0 || Math.min(pixels[p],pixels[p+1],pixels[p+2])<237) return;
      pixels[p+3]=0;queue[end++]=i;
    }
    for (let x=0;x<width;x++) {clear(x);clear((height-1)*width+x);}
    for (let y=1;y<height-1;y++) {clear(y*width);clear(y*width+width-1);}
    while (begin<end) {
      const i=queue[begin++],x=i%width;
      if (x>0) clear(i-1);
      if (x<width-1) clear(i+1);
      if (i>=width) clear(i-width);
      if (i<width*(height-1)) clear(i+width);
    }
    if (!end) return;
  }
  ctx.putImageData(bitmap,0,0);
  image.src=canvas.toDataURL('image/png');
  image.dataset.editionPaper='transparent';
  if (ink) image.dataset.editionInk='';
  await image.decode();
}

// Locate continuous-tone illustrations on a small preview so their colours and internal whites stay intact.
function pdfPaperRegions(canvas) {
  const probe=document.createElement('canvas');
  const scale=Math.min(1,320/Math.max(canvas.width,canvas.height));
  const w=probe.width=Math.max(1,Math.round(canvas.width*scale));
  const h=probe.height=Math.max(1,Math.round(canvas.height*scale));
  const ctx=probe.getContext('2d',{willReadFrequently:true});
  if (!ctx) return null;
  ctx.drawImage(canvas,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h).data;
  const marks=new Uint8Array(w*h), art=new Uint8Array(w*h);
  const edgeLevels=[];
  for (let i=0;i<marks.length;i++) {
    const p=i*4, low=Math.min(pixels[p],pixels[p+1],pixels[p+2]), high=Math.max(pixels[p],pixels[p+1],pixels[p+2]);
    marks[i]=low<228 || high-low>18;
    if (i<w || i>=w*(h-1) || i%w===0 || i%w===w-1) edgeLevels.push(low);
  }
  edgeLevels.sort((a,b)=>a-b);
  if (edgeLevels[Math.floor(edgeLevels.length*.45)]<228) return null;
  const paper=Math.min(253,edgeLevels[Math.floor(edgeLevels.length*.75)]);
  const queue=new Int32Array(w*h);
  for (let start=0;start<marks.length;start++) {
    if (!marks[start]) continue;
    let end=1, tones=0, colour=0, x0=w,x1=0,y0=h,y1=0;
    marks[start]=0;queue[0]=start;
    for (let n=0;n<end;n++) {
      const i=queue[n], x=i%w,y=Math.floor(i/w),p=i*4;
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
      const low=Math.min(pixels[p],pixels[p+1],pixels[p+2]),high=Math.max(pixels[p],pixels[p+1],pixels[p+2]);
      if (high-low>18) colour++;
      if (low>36 && high<212) tones++;
      for (let ny=Math.max(0,y-1);ny<=Math.min(h-1,y+1);ny++) {
        for (let nx=Math.max(0,x-1);nx<=Math.min(w-1,x+1);nx++) {
          const j=ny*w+nx;
          if (marks[j]) {marks[j]=0;queue[end++]=j;}
        }
      }
    }
    const width=x1-x0+1,height=y1-y0+1, area=width*height;
    if (width<8 || height<8 || (colour<area*.09 && tones<area*.40)) continue;
    for (let y=y0;y<=y1;y++) art.fill(1,y*w+x0,y*w+x1+1);
  }
  return {w,h,art,paper};
}

// Keep the PDF page coordinates and text selection layer. Only the identifiable paper and neutral ink are themed.
function applyPdfPaper(canvas,container) {
  const region=pdfPaperRegions(canvas);
  if (!region) return;
  const ctx=canvas.getContext('2d');
  const ink=document.createElement('canvas');
  ink.width=canvas.width;ink.height=canvas.height;
  const inkCtx=ink.getContext('2d');
  if (!ctx || !inkCtx) return;
  const original=ctx.getImageData(0,0,canvas.width,canvas.height);
  const pixels=original.data, mask=inkCtx.createImageData(canvas.width,canvas.height);
  const inkPixels=mask.data, columns=new Uint16Array(canvas.width);
  for (let x=0;x<columns.length;x++) columns[x]=Math.floor(x*region.w/columns.length);
  let hasInk=false;
  for (let y=0;y<canvas.height;y++) {
    const row=Math.floor(y*region.h/canvas.height)*region.w;
    for (let x=0;x<canvas.width;x++) {
      const p=4*(y*canvas.width+x);
      if (region.art[row+columns[x]]) continue;
      const r=pixels[p],g=pixels[p+1],b=pixels[p+2];
      if (Math.max(r,g,b)-Math.min(r,g,b)>18) continue;
      const alpha=Math.round(pixels[p+3]*Math.max(0,1-(r*.2126+g*.7152+b*.0722)/region.paper));
      pixels[p+3]=0;
      if (!alpha) continue;
      inkPixels[p]=73;inkPixels[p+1]=58;inkPixels[p+2]=59;inkPixels[p+3]=alpha;
      hasInk=true;
    }
  }
  if (hasInk) inkCtx.putImageData(mask,0,0);
  ctx.putImageData(original,0,0);
  if (hasInk) {
    ink.className='pdf-ink';
    ink.setAttribute('aria-hidden','true');
    container.append(ink);
  }
}

function formatRemainingReadingTime(minutes) {
  const hours=Math.floor(minutes/60), remainder=minutes%60;
  if (!hours) return remainder+' min';
  return hours+' h'+(remainder?' '+String(remainder).padStart(2,'0')+' min':'');
}

function createReadingPace() {
  const key = 'elp-rythme-lecture-v1';
  let words = 0, minutes = 0, samples = 0, previous;
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '{}');
    if (stored.words > 0 && stored.minutes > 0 && Number.isFinite(stored.words + stored.minutes)) {
      ({words, minutes} = stored);
      samples = Math.min(10, Number(stored.samples) || 0);
    }
  } catch {}

  function observe(position, totalWords, forward) {
    if (document.hidden) { previous = undefined; return; }
    const now = performance.now();
    const last = previous;
    previous = {position, time:now};
    if (!forward || !last) return;
    const elapsed = now - last.time;
    const read = (position - last.position) * totalWords;
    const rate = read * 60000 / elapsed;
    if (elapsed < 3000 || elapsed > 300000 || rate < 30 || rate > 900 || !Number.isFinite(rate)) return;
    // Give more weight to recent pages so the estimate follows changes in pace.
    words = words * .92 + read;
    minutes = minutes * .92 + elapsed / 60000;
    samples = Math.min(10, (Number(samples) || 0) + 1);
    try { localStorage.setItem(key, JSON.stringify({words, minutes, samples})); } catch {}
  }

  return {
    observe,
    pause() { previous = undefined; },
    remaining(remainingWords) {
      if (samples < 3 || !(minutes > 0) || !(words > 0) || !Number.isFinite(remainingWords)) return null;
      return Math.max(1, Math.ceil(remainingWords * minutes / words));
    }
  };
}
