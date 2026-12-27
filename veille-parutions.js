/* Les dates des ebooks sont des dates civiles françaises. */
const EbookReleases = (() => {
  const dayMs = 86400000;
  const paris = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'});
  const today = () => paris.format(new Date());
  const stamp = iso => Date.parse(iso + 'T00:00:00Z');
  // Mémoïsé : appelé des milliers de fois par affichage de l'Accueil et de Découverte.
  const memoText = fn => { const seen = new Map(); return value => { const text = String(value ?? ''); let out = seen.get(text); if (out === undefined) { if (seen.size > 6000) seen.clear(); out = fn(text); seen.set(text, out); } return out; }; };
  const normalize = memoText(name => name.trim().toLocaleLowerCase('fr'));
  function shifted(date, months) {
    const year = Number(date.slice(0,4)), month = Number(date.slice(5,7)) - 1 + months, day = Number(date.slice(8,10));
    const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return Date.UTC(year, month, Math.min(last, day));
  }
  // Une librairie numérote parfois un tome d'après sa petite série : « Les Âmes Damnées… », tome 4 des Couronnes de Nyaxia,
  // y est « 2 » alors que deux tomes sans numéro sont sortis avant lui. Quand un livre sans numéro tombe entre les tomes n et n + 1,
  // et qu'aucun titre ne donne de numéro, la saga est numérotée dans l'ordre des parutions.
  const volumeMark = /(?:\b(?:tome|vol(?:ume)?\.?)\s*|\bT\.?\s*|#\s*)0*(\d+(?:[.,]\d+)?)/i;
  const besideTitle = /coffret|bundle|int[ée]grale|guide|univers|nouvelle|pr[ée]quel/i;
  function settleVolumes(items) {
    const sagas = new Map();
    for (const item of items) {
      if (!item?.saga || !item.title || !item.date) continue;
      const saga = normalize(item.saga), title = normalize(item.title);
      if (!sagas.has(saga)) sagas.set(saga, new Map());
      const known = sagas.get(saga).get(title);
      const position = item.position == null || item.position === '' ? null : Number(item.position);
      const aside = ['préquelle', 'nouvelle', 'intermédiaire'].includes(item.relation) || besideTitle.test(item.title);
      sagas.get(saga).set(title, {date: known && known.date < item.date ? known.date : item.date,
        position: known?.position ?? position, aside: Boolean(known?.aside || aside)});
    }
    const settled = new Map();
    for (const [saga, titles] of sagas) {
      if ([...titles.keys()].some(title => volumeMark.test(title))) continue;
      const main = [...titles].filter(([, entry]) => !entry.aside).sort((a, b) => a[1].date.localeCompare(b[1].date));
      if (main[0]?.[1].position !== 1) continue;
      let last = 1, waiting = false, wrong = false;
      for (const [, {position}] of main.slice(1)) {
        if (position == null) waiting = true;
        else { if (waiting && position === last + 1) wrong = true; last = position; waiting = false; }
      }
      if (wrong) settled.set(saga, new Map(main.map(([title], index) => [title, index + 1])));
    }
    if (!settled.size) return items;
    return items.map(item => {
      const position = settled.get(normalize(item?.saga || ''))?.get(normalize(item?.title || ''));
      return position ? {...item, position} : item;
    });
  }
  // Le titre seul, sans la saga, le numéro ni « Numérique » : « ACOTAR - Tome 7 - Un Palais… » devient « Un Palais… ».
  function displayTitle(title, saga = '') {
    const plain = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
      .replace(/\b(?:serie|saga)\b/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const series = plain(saga);
    const text = String(title || '').trim()
      .replace(/\s*[-–—(]\s*(?:(?:version|[ée]dition)\s+)?(?:num[ée]rique|e-?book|fran[çc]aise|vf)\s*\)?\s*$/i, '');
    const parts = text
      .replace(/[\s,(–—-]*(?:\b(?:tome|vol(?:ume)?\.?)\s*\d+(?:[.,]\d+)?|\bT\.?\d+(?:[.,]\d+)?|#\s*\d+(?:[.,]\d+)?)\b\s*\)?\s*[:–—-]?\s*/gi, ' | ')
      .split(/\s+[-–—|]+\s*(?:\|\s*)?|^\s*\|\s*/).map(part => part.trim()).filter(Boolean)
      .filter(part => !series || plain(part) !== series)
      .map(part => { const cut = part.lastIndexOf(', '); return series && cut > 0 && plain(part.slice(cut)) === series ? part.slice(0, cut) : part; });
    return parts.join(' - ') || String(saga || '').trim() || text;
  }
  // Découverte : une sortie apparaît 6 mois avant et reste un an après (27 déc.).
  function soon(date, now) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(stamp(date))) return false;
    return stamp(now) >= shifted(date, -6) && stamp(now) <= shifted(date, 12);
  }
  function visible(date, now) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const release = new Date(stamp(date));
    if (isNaN(release) || release.toISOString().slice(0,10) !== date) return false;
    const year = release.getUTCFullYear(), month = release.getUTCMonth();
    // Une sortie se montre 3 mois avant sa date, et jusqu'à une semaine après.
    const last = new Date(Date.UTC(year,month-2,0)).getUTCDate();
    const start = Date.UTC(year,month-3,Math.min(last,release.getUTCDate()));
    return stamp(now) >= start && stamp(now) <= +release + 7 * dayMs;
  }
  function accountApi(compte) {
    async function checked(query) {
      const {data,error} = await query;
      if (error) throw error;
      return data;
    }
    return {
      key:'elp-veille-ebook-'+compte.owner,
      feed:() => checked(compte.db.rpc('elp_ebook_releases')),
      discoveryArchive:(candidates,changes) => checked(compte.db.rpc('elp_discovery_archive',{candidates,changes})),
      correct:(book_key,kind,saga) => checked(compte.db.rpc('elp_discovery_correct',{book_key,kind,saga})),
      syncStart:() => checked(compte.db.rpc('elp_release_sync_start').abortSignal(AbortSignal.timeout(12000))),
      syncStatus:() => checked(compte.db.rpc('elp_release_sync_status').abortSignal(AbortSignal.timeout(12000))),
      authors:async () => (await checked(compte.db.from('elp_auteurs_suivis').select('nom').order('nom'))).map(a=>a.nom),
      async follow(name, yes) {
        const table=compte.db.from('elp_auteurs_suivis');
        if (!yes) return checked(table.delete().eq('cle',normalize(name)));
        const {error}=await table.insert({nom:name});
        if (error && error.code!=='23505') throw error;
      },
    };
  }
  function mount({root,storage,books,api,changed}) {
    // Le calcul des découvertes est réutilisé pendant un même affichage (l'Accueil le demandait une
    // trentaine de fois) ; toute modification de la veille l'efface.
    let discoveryMemo=null;
    const notifyChanged=changed;
    changed=(...args)=>{discoveryMemo=null;return notifyChanged(...args);};
    let names=[], items=[], hiddenBooks=[], loadedAt=0, pending, settings, currentDay=today(), lastOffer='';
    const archive=new Map(), dismissals=new Map();
    const savedInArchive=new Set();
    let archiveRequest, archiveRevision=0;
    function cache(){
      try {
        const text=JSON.stringify({names,items,archive:[...archive],dismissals:[...dismissals]});
        if(text===cache.last)return;
        localStorage.setItem(api.key,text);cache.last=text;
      }catch{}
    }
    try {
      const cached=JSON.parse(localStorage.getItem(api.key));
      if (Array.isArray(cached?.items) && Array.isArray(cached.names)) {names=cached.names;items=settleVolumes(cached.items);}
      for(const [key,value] of cached?.archive||[]) archive.set(key,value);
      for(const [key,value] of cached?.dismissals||[]) dismissals.set(key,value);
    } catch {}
    const has=name=>names.some(n=>normalize(n)===normalize(name));
    function refresh(force=false) {
      if (pending) return pending;
      if (!force && Date.now()-loadedAt<15*60000) return Promise.resolve();
      loadedAt=Date.now();
      pending=Promise.all([api.authors(),api.feed()]).then(async ([nextNames,nextItems])=>{
        // Conserve aussi les propositions calculées à partir du cache avant de le rafraîchir.
        discoveries();
        names=nextNames; items=settleVolumes(Array.isArray(nextItems)?nextItems:[]); cache(); drawList(); changed();
        await syncArchive();
      }).catch(()=>{loadedAt=Date.now()-14*60000;}).finally(()=>{pending=null;});
      return pending;
    }
    async function follow(name, yes) {
      if(pending) await pending;
      await api.follow(name,yes);
      names=names.filter(n=>normalize(n)!==normalize(name));
      if(yes)names.push(name);
      cache();drawList();await refresh(true);
    }
    const create=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
    const button=(label,fn)=>{const b=create('button',label);b.type='button';b.className='plain';b.onclick=fn;return b;};
    const dialog=create('dialog');
    dialog.className='acc-saga-details veille-dialog';
    dialog.setAttribute('aria-labelledby','veille-auteur-titre');
    const title=create('h2','Suivre cet auteur ?');title.id='veille-auteur-titre';
    const detail=create('p'), status=create('p');status.setAttribute('role','status');
    const accept=button('Suivre',async()=>{
      accept.disabled=true;
      try{await follow(dialog.dataset.author,true);dialog.close();}
      catch{status.textContent='Suivi non enregistré. Vérifie ta connexion et réessaie.';}
      finally{accept.disabled=false;}
    });
    dialog.append(title,detail,status,button('Pas maintenant',()=>dialog.close()),accept);root.append(dialog);
    function offer(name) {
      if(!name||has(name)||dialog.open)return;
      dialog.dataset.author=name;detail.textContent='Retrouver les nouveaux ebooks de '+name+' dans « Les prochaines sorties » ?';
      status.textContent='';dialog.showModal();
    }
    for(const method of ['putBook','patchBook']){
      const write=storage[method];if(!write)continue;
      storage[method]=async function(...args){
        const patch=method==='putBook'?args[0]:args[1];
        const id=method==='putBook'?patch.id:args[0];
        const newFavorite=patch?.coupDeCoeur===true&&!books().find(b=>b.id===id)?.coupDeCoeur;
        const saved=await write.apply(this,args);
        if(newFavorite&&patch?.readingSheet?.answers?.follow!=='Oui'&&saved?.coupDeCoeur&&saved.author&&!has(saved.author)&&lastOffer!==id){
          lastOffer=id;setTimeout(()=>{offer(saved.author);lastOffer='';},0);
        }
        return saved;
      };
    }
    // Réglages · Auteurs suivis (déc. 2026) : champ à plume avec un + rond, une carte avec un nom par ligne et une croix ;
    // retirer est immédiat, avec une bulle « Annuler » quelques secondes. Même bloc dans Réglages et dans Réglages de Découverte.
    const svg=(paths,size)=>`<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
    const FEATHER='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5.1 19.2 16.7 7.3M7.5 16.8C5.7 11.8 11 5.1 18.8 4.8 18.7 12.3 13.5 18.1 7.5 16.8Z"/><path d="M12.5 11.5 12.2 8.7M15 9 17.3 9.3"/></svg>';
    const alphabetical=list=>[...list].sort((a,b)=>a.localeCompare(b,'fr',{sensitivity:'base'}));
    let undoTimer=0;
    function drawList(){
      if(!settings?.isConnected)return;
      const list=settings.querySelector('.vs-list');
      settings.querySelector('.vs-count').textContent=names.length?String(names.length):'';
      settings.querySelector('.vs-empty').hidden=names.length>0;
      list.hidden=!names.length;
      list.replaceChildren(...alphabetical(names).map(name=>{
        const li=create('li');li.className='vs-row';
        const label=create('span',name);label.className='vs-name';
        const remove=create('button');remove.type='button';remove.className='vs-remove cursor-interaction';
        remove.setAttribute('aria-label','Ne plus suivre '+name);remove.innerHTML=svg('<path d="M6 6l12 12M18 6 6 18"/>',14);
        remove.onclick=async()=>{
          remove.disabled=true;li.hidden=true;
          try{await follow(name,false);offerUndo(name);}
          catch{li.hidden=false;remove.disabled=false;settings.querySelector('.vs-status').textContent='Le suivi n’a pas pu être modifié. Vérifie ta connexion et réessaie.';}
        };
        li.append(label,remove);return li;
      }));
    }
    function offerUndo(name){
      const bubble=settings?.querySelector('.vs-undo');
      if(!bubble)return;
      clearTimeout(undoTimer);
      bubble.querySelector('span').textContent='Tu ne suis plus '+name;
      const again=bubble.querySelector('button');
      again.disabled=false;
      again.onclick=async()=>{
        clearTimeout(undoTimer);again.disabled=true;
        try{await follow(name,true);bubble.hidden=true;}
        catch{bubble.querySelector('span').textContent='Impossible d’annuler. Vérifie ta connexion.';again.disabled=false;}
      };
      bubble.hidden=false;
      undoTimer=setTimeout(()=>{bubble.hidden=true;},5000);
    }
    function authorSettings(){
      settings=create('section');settings.className='veille-settings vs';
      const followCap=create('p');followCap.className='vs-cap';followCap.append(create('span','Suivre quelqu’un'));
      const form=create('form');form.className='vs-card vs-field';
      const medal=create('span');medal.className='vs-medal';medal.setAttribute('aria-hidden','true');medal.innerHTML=FEATHER;
      const input=create('input');
      input.placeholder='Une autrice, un auteur…';input.setAttribute('aria-label','Nom de l’autrice ou de l’auteur à suivre');input.maxLength=200;input.required=true;
      input.autocomplete='off';input.enterKeyHint='done';
      const submit=create('button');submit.type='submit';submit.className='vs-add cursor-interaction';submit.setAttribute('aria-label','Suivre');
      submit.innerHTML=svg('<path d="M12 5v14M5 12h14"/>',18);
      const status=create('p');status.className='vs-status';status.setAttribute('role','status');
      form.append(medal,input,submit);form.onsubmit=async e=>{
        e.preventDefault();const name=input.value.trim();if(!name)return;
        submit.disabled=true;
        try{await follow(name,true);input.value='';status.textContent=name+' figure dans tes auteurs suivis.';}
        catch{status.textContent='Suivi non enregistré. Vérifie ta connexion et réessaie.';}
        finally{submit.disabled=false;}
      };
      const listCap=create('p');listCap.className='vs-cap';
      const count=create('span');count.className='vs-count';
      listCap.append(create('span','Mes auteurs suivis'),count);
      const list=create('ul');list.className='vs-card vs-list';
      const empty=create('p','Aucun auteur suivi pour l’instant.');empty.className='vs-empty';
      const bubble=create('div');bubble.className='vs-undo';bubble.hidden=true;
      bubble.append(create('span'),button('Annuler',()=>{}));
      settings.append(followCap,form,status,listCap,list,empty,bubble);queueMicrotask(drawList);return settings;
    }
    const ignoredKey = key => api.key + '-ignore-' + key;
    const releaseKey = item => normalize(item.title)+'|'+normalize(item.author);
    function ignore(item) {
      localStorage.setItem(ignoredKey(releaseKey(item)), '1');
      changed();
    }
    function feed(){
      const now=today(), seen=new Set(), output=[];
      // Mêmes règles que Découverte : jamais un livre de la bibliothèque, ni une sortie retirée ou signalée.
      const proposed=new Set(discoveries().map(book=>book.id));
      for(const item of items){
        if(!proposed.has(releaseKey(item)))continue;
        if(!visible(item.date,now))continue;
        const key=releaseKey(item);
        try { if (localStorage.getItem(ignoredKey(key))) continue; } catch {}
        if(seen.has(key))continue;
        seen.add(key);output.push({...item,days:(stamp(item.date)-stamp(now))/dayMs});
      }
      return output.sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title,'fr'));
    }
    const discoveryKey = item => api.key + '-decouverte-retiree-' + releaseKey(item);
    // Un livre déjà présent dans la bibliothèque n'est jamais proposé, même si la librairie l'écrit autrement :
    // « Les Couronnes de Nyaxia, T1 : Le Serpent… » ou « Onyx Storm - Version française ».
    const plainKey = memoText(value => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr').replace(/[^\p{L}\p{N}]+/gu, ' ').trim());
    const coreTitle = (title, saga) => {
      let text = plainKey(title).replace(/\b(?:version|edition|traduction) francaise\b|\bvf\b/g, ' ');
      const series = plainKey(saga);
      if (series.length > 2) text = text.split(series).join(' ');
      return text.replace(/\b(?:tome|t|vol|volume|livre|partie)\s*\d+(?:[.,]\d+)?\b/g, ' ')
        .replace(/\b(?:roman|ebook|integrale)\b/g, ' ').replace(/\s+/g, ' ').trim();
    };
    const volumeOf = value => {
      const number = Number(String(value ?? '').replace(',', '.'));
      return String(value ?? '').trim() !== '' && Number.isFinite(number) ? number : null;
    };
    const sameWriter = (a, b) => {
      const left = plainKey(a), right = plainKey(b);
      return Boolean(left && right) && (left === right || (' ' + left + ' ').includes(' ' + right + ' ') || (' ' + right + ' ').includes(' ' + left + ' '));
    };
    // « Kings of sin - tome 03 » ou « The Royal Thorns T01 » : le numéro se lit aussi dans le titre.
    const titleVolume = title => String(title || '').match(/\b(?:tome|t)\.?\s*(\d+(?:[.,]\d+)?)\b/i)?.[1];
    // Ce qui sert à comparer une sortie et un livre, préparé une seule fois : chaque écran compare toute la bibliothèque
    // à toutes les sorties (des centaines de milliers de fois), donc rien ne doit être recalculé à chaque comparaison.
    // Une fiche déjà préparée est reprise tant que ses champs n'ont pas changé.
    const prepared = new WeakMap();
    // Deux noms d'auteurs ne sont comparés qu'une fois : chaque nom a son numéro, la réponse est gardée par paire.
    const writerIds = new Map(), writerPairs = new Map();
    const writerId = name => { const text = plainKey(name); let id = writerIds.get(text); if (id === undefined) writerIds.set(text, id = writerIds.size); return id; };
    const writersMatch = (item, book) => {
      const pair = item.writer * 1048576 + book.writer;
      let answer = writerPairs.get(pair);
      if (answer === undefined) writerPairs.set(pair, answer = sameWriter(item.author, book.author));
      return answer;
    };
    function prepare(object, kind) {
      const isbn = kind === 'item' ? object.isbn : object.isbn ?? object.editionIsbn;
      const volume = kind === 'item' ? object.position ?? object.volume : object.volume ?? object.tome;
      const {title, author} = object, saga = object.saga || object.series;
      const known = prepared.get(object);
      if (known && known.kind === kind && known.rawIsbn === isbn && known.rawVolume === volume && known.title === title
        && known.author === author && known.rawSaga === saga && known.sagaOnly === object.saga) return known;
      const inTitle = titleVolume(title);
      const fresh = {
        kind, rawIsbn: isbn, rawVolume: volume, title, author, rawSaga: saga, sagaOnly: object.saga,
        isbn: BookMetadata.editionIsbn(isbn), volume: volumeOf(volume ?? inTitle),
        // Un fichier qui se contredit (tome 1 dans ses infos, « T3 » dans son titre) ne prend rien non plus.
        volumes: [volume, inTitle].map(volumeOf).filter(value => value != null),
        key: releaseKey(object), saga: plainKey(saga), writer: writerId(author),
      };
      prepared.set(object, fresh);
      return fresh;
    }
    const same = (item, book) => {
      if (item.isbn && item.isbn === book.isbn) return true;
      // Deux tomes différents d'une même saga ne se confondent jamais (Valentina 2 n'est pas Valentina 3).
      if (item.volume != null) for (const value of book.volumes) if (value !== item.volume) return false;
      if (item.key === book.key) return true;
      if (!writersMatch(item, book)) return false;
      if (item.saga && item.saga === book.saga && item.volume != null && item.volume === book.volume) return true;
      const a = coreTitle(item.title, item.sagaOnly || book.sagaOnly), b = coreTitle(book.title, book.sagaOnly || item.sagaOnly);
      if (!a || !b) return false;
      if (a === b) return true;
      const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
      return shorter.length >= 8 && (' ' + longer + ' ').includes(' ' + shorter + ' ');
    };
    // Ajout d'un livre : ce que la veille sait déjà de lui (date, résumé, couverture, ISBN, saga), venu de 7switch ou d'Apple Books.
    // La réponse est gardée tant que la fiche et la veille ne changent pas.
    let answers=new WeakMap(), answered=null;
    function lookup(book){
      if(!book?.title)return null;
      if(answered!==items){answered=items;answers=new WeakMap();}
      const sign=[book.title,book.author,book.saga||book.series,book.saga,book.volume??book.tome,book.isbn??book.editionIsbn].join('\u0001');
      const known=answers.get(book);
      if(known?.sign===sign)return known.answer;
      const answer=search(book);
      answers.set(book,{sign,answer});
      return answer;
    }
    function search(book){
      const wanted=prepare({...book,saga:book.saga||book.series},'book');
      const found=items.find(item=>item.title&&item.author&&same(prepare(item,'item'),wanted));
      if(!found)return null;
      return {date:found.date||'',summary:BookMetadata.editorialText(found.summary)||'',summarySource:found.summarySource||'',
        image:BookMetadata.coverUrl(found.image)||'',isbn:found.isbn||'',saga:found.saga||found.series||'',position:found.position??null};
    }
    function discoveries() {
      const library=books(), now=today();
      if(discoveryMemo&&discoveryMemo.library===library&&discoveryMemo.size===library.length&&discoveryMemo.now===now&&discoveryMemo.items===items)
        return discoveryMemo.result.slice();
      const result=computeDiscoveries();
      discoveryMemo={library,size:library.length,now,items,result};
      queueMicrotask(()=>{discoveryMemo=null;});
      return result.slice();
    }
    function computeDiscoveries() {
      const now = today();
      const result = new Map();
      // Les chapitres en scan ne sont pas des tomes : la veille ne les voit pas.
      const library = books().filter(book => !(Number(book?.scanChapter) > 0));
      const shelf = library.map(book => prepare(book, 'book'));
      const owned = item => { const wanted = prepare(item, 'item'), at = shelf.findIndex(book => same(wanted, book)); return at < 0 ? undefined : library[at]; };
      const sagasOwned = new Set(library.map(book => normalize(book.saga||book.series)));
      const finished = book => book.status === 'Terminé' || book.status === 'Lu';
      const hidden = new Map();
      function append(item, saved, categories, result) {
        const saga = item.saga || '';
        const identity = releaseKey(item);
        const previous = result.get(identity);
        const parsed = BookMetadata.separateTitle({title: item.title, series: saga, volume: item.volume});
        const isSaga = Boolean(saga || previous?.saga);
        const book = {
          ...saved, ...item, id: identity, title: isSaga ? parsed.title : item.title,
          saga: saga || previous?.saga || '', volume: item.position ?? parsed.volume ?? previous?.volume,
          publicationDate: item.date, addedAt: item.detectedAt ?? previous?.addedAt ?? 0,
          coverData: saved?.coverData || BookMetadata.coverUrl(item.image) || previous?.coverData,
          summary: BookMetadata.editorialText(item.summary) || previous?.summary || '',
          readingOrderNote: [
            ({'spin-off': 'Spin-off', 'préquelle': 'Préquelle', 'nouvelle': 'Nouvelle liée', 'intermédiaire': 'Tome intermédiaire'})[item.relation],
            item.optional && 'Facultatif',
            saga && item.position == null && !parsed.volume && !['spin-off', 'préquelle', 'nouvelle'].includes(item.relation) && 'Ordre à confirmer',
          ].filter(Boolean).join(' · ') || previous?.readingOrderNote || '',
          categories: new Set([...(previous?.categories ?? []), ...categories]),
          discoverySource: item,
        };
        result.set(identity, book);
      }
      let revised=false;const before=new Map(archive);
      // La saga trouvée par la recherche d'une saga de la bibliothèque prime sur le rangement fait pour un auteur suivi.
      const sagaOf=new Map(items.filter(item=>item.interest==='saga'&&item.saga).map(item=>[releaseKey(item),item.saga]));
      for (const raw of items) {
        const item=sagaOf.has(releaseKey(raw))&&raw.interest!=='saga'?{...raw,saga:sagaOf.get(releaseKey(raw))}:raw;
        if (!item.title || !item.author || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) continue;
        const identity=releaseKey(item);
        const saved=owned(item);
        const hasDocument=Boolean(saved);
        const isUpcoming=soon(item.date,now);
        const saga=item.saga||'';
        const readSaga=saga&&sagasOwned.has(normalize(saga));
        const authorInterest=item.interest==='auteur'||(!item.interest&&names.some(name=>normalize(item.author)===normalize(name)));
        const categories=new Set();
        if (!hasDocument && isUpcoming) {
          try {
            if(!localStorage.getItem(ignoredKey(identity)))categories.add('upcoming');
          }catch{categories.add('upcoming');}
        }
        if (!hasDocument&&readSaga&&item.interest==='saga'&&item.date<=now)categories.add('missing');
        if (!hasDocument&&authorInterest&&(!saved||!finished(saved))&&(item.date<=now||isUpcoming))categories.add('author');
        const retained=archive.get(identity);
        if(categories.size||retained){
          const old=retained?.item;
          const sameEdition=!item.isbn||!old?.isbn||item.isbn===old.isbn;
          const updated={
            ...old,...item,saga:item.saga||old?.saga,
            image:BookMetadata.coverUrl(item.image)||(sameEdition?old?.image:'')||'',
            summary:item.summary||old?.summary,
            summarySource:item.summarySource||old?.summarySource,
          };
          if(!retained||JSON.stringify(old)!==JSON.stringify(updated)){
            archive.set(identity,{item:updated,removed:retained?.removed||false});
            revised=true;
          }
          if(categories.size||!hasDocument)append(updated,saved,categories,removed(identity,updated)?hidden:result);
        }
      }
      for(const [identity,{item}] of archive){
        if(result.has(identity)||hidden.has(identity))continue;
        const saved=owned(item);
        if(saved)continue;
        append(item,saved,new Set(),removed(identity,item)?hidden:result);
      }
      // Deux annonces d'un même livre se remplaçaient à chaque passage : on n'enregistre que si le résultat a vraiment changé.
      if(revised&&(before.size!==archive.size||[...archive].some(([identity,entry])=>before.get(identity)!==entry&&
        JSON.stringify(before.get(identity)?.item)!==JSON.stringify(entry.item))))cache();
      hiddenBooks=[...hidden.values()];
      return [...result.values()];
    }
    function removed(identity,item){
      if(dismissals.has(identity))return dismissals.get(identity);
      if(archive.get(identity)?.removed)return true;
      try {return Boolean(localStorage.getItem(discoveryKey(item)));}catch{return false;}
    }
    function syncArchive(){
      if(!api.discoveryArchive||archiveRequest)return archiveRequest;
      discoveries();
      const revision=archiveRevision;
      for(const [key,{item,removed:serverRemoved}] of archive){
        if(serverRemoved||dismissals.has(key))continue;
        try{
          if(localStorage.getItem(discoveryKey(item)))dismissals.set(key,true);
        }catch{}
      }
      const changes=new Map([...dismissals].slice(0,100));
      const candidates=[...archive.keys()].sort((a,b)=>Number(savedInArchive.has(a))-Number(savedInArchive.has(b))).slice(0,400);
      archiveRequest=api.discoveryArchive(candidates,Object.fromEntries(changes)).then(rows=>{
        let revised=false;
        const activeKeys=new Set(items.map(releaseKey));
        // Le serveur fait foi : une découverte qu'il ne garde plus disparaît aussi de ce téléphone.
        if(Array.isArray(rows)){
          const kept=new Set(rows.map(row=>row?.key).filter(Boolean));
          for(const key of [...archive.keys()]){
            if(!kept.has(key)&&!activeKeys.has(key)&&!dismissals.has(key)){archive.delete(key);revised=true;}
          }
        }
        for(const row of rows||[]){
          if(!row.key||!row.item)continue;
          savedInArchive.add(row.key);
          const current=archive.get(row.key);
          const item=current&&activeKeys.has(row.key)?current.item:row.item;
          if(!current||current.removed!==row.removed||JSON.stringify(current.item)!==JSON.stringify(item)){
            archive.set(row.key,{item,removed:row.removed});
            revised=true;
          }
          if(changes.get(row.key)===row.removed&&dismissals.get(row.key)===row.removed){
            dismissals.delete(row.key);
            try{localStorage.removeItem(discoveryKey(row.item));}catch{}
            revised=true;
          }
        }
        if(revised){cache();changed();}
      }).catch(()=>{}).finally(()=>{
        archiveRequest=null;
        if(revision!==archiveRevision)void syncArchive();
      });
      return archiveRequest;
    }
    function setDiscoveryRemoved(book,hidden){
      const item=book.discoverySource;
      const identity=releaseKey(item);
      if(hidden)localStorage.setItem(discoveryKey(item),'1');
      else localStorage.removeItem(discoveryKey(item));
      dismissals.set(identity,hidden);
      archiveRevision++;
      cache();
      changed();
      void syncArchive();
    }
    // « Une erreur sur ce livre ? » : le serveur garde la correction, ce téléphone l'applique tout de suite.
    async function correctDiscovery(book,kind){
      const item=book.discoverySource;
      const identity=releaseKey(item);
      if(!api.correct)throw new Error('indisponible');
      await api.correct(identity,kind,item.saga||'');
      const saga=normalize(item.saga);
      items=kind==='saga'
        ?items.filter(raw=>!(releaseKey(raw)===identity&&raw.interest==='saga'&&normalize(raw.saga)===saga))
          .map(raw=>releaseKey(raw)===identity&&normalize(raw.saga)===saga?{...raw,saga:''}:raw)
        :items.filter(raw=>releaseKey(raw)!==identity);
      archive.delete(identity);dismissals.delete(identity);
      try{localStorage.removeItem(discoveryKey(item));}catch{}
      cache();changed();
      void refresh(true);
    }
    // Un tome annoncé mais pas encore paru ne compte pas dans « lus sur le total ».
    function awaited(saga,volume){
      const name=normalize(saga||'');
      const dates=items.filter(item=>item.saga&&normalize(item.saga)===name&&Number(item.position??titleVolume(item.title)?.replace(',','.'))===volume).map(item=>item.date);
      return dates.length>0&&dates.every(date=>date>today());
    }
    function removedDiscoveries(){discoveries();return hiddenBooks;}
    function hideDiscovery(book){setDiscoveryRemoved(book,true);}
    function restoreDiscovery(book){setDiscoveryRemoved(book,false);}
    function tick(){
      if(document.hidden)return;
      const now=today();if(now!==currentDay){currentDay=now;changed();}
      void refresh();
    }
    function start(){
      void refresh(true);setInterval(tick,60000);document.addEventListener('visibilitychange',tick);
      window.addEventListener('online',()=>refresh(true));window.addEventListener('pageshow',tick);
    }
    return {feed,ignore,lookup,awaited,discoveries,removedDiscoveries,correctDiscovery,hideDiscovery,restoreDiscovery,authorSettings,authors:()=>[...names],start,has,follow,refresh,
      syncStart:api.syncStart,syncStatus:api.syncStatus};
  }
  return {visible,today,accountApi,mount,settleVolumes,displayTitle};
})();
