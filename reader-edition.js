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
