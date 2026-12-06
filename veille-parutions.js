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
  // Découverte : une sortie apparaît 6 mois avant et reste un mois après.
  function soon(date, now) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(stamp(date))) return false;
    return stamp(now) >= shifted(date, -6) && stamp(now) <= shifted(date, 1);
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
        localStorage.setItem(api.key,JSON.stringify({names,items,archive:[...archive],dismissals:[...dismissals]}));
      }catch{}
    }
    try {
      const cached=JSON.parse(localStorage.getItem(api.key));
      if (Array.isArray(cached?.items) && Array.isArray(cached.names)) ({items,names}=cached);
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
        names=nextNames; items=Array.isArray(nextItems)?nextItems:[]; cache(); drawList(); changed();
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
    function drawList(){
      if(!settings?.isConnected)return;
      const list=settings.querySelector('ul');
      list.replaceChildren(...names.map(name=>{
        const li=create('li');li.append(create('span',name),button('Ne plus suivre',async e=>{
          e.target.disabled=true;
          try{await follow(name,false);}catch{settings.querySelector('[role=status]').textContent='Le suivi n’a pas pu être modifié.';}
          finally{e.target.disabled=false;}
        }));return li;
      }));
    }
    function authorSettings(){
      settings=create('section');settings.className='veille-settings';
      const h=create('h3','Auteurs suivis'),list=create('ul'),form=create('form'),input=create('input');
      const status=create('p');status.setAttribute('role','status');
      input.placeholder='Nom de l’auteur ou de l’autrice';input.setAttribute('aria-label',input.placeholder);input.maxLength=200;input.required=true;
      const submit=create('button','Suivre');submit.type='submit';
      form.append(input,submit);form.onsubmit=async e=>{
        e.preventDefault();const name=input.value.trim();if(!name)return;
        submit.disabled=true;
        try{await follow(name,true);input.value='';status.textContent=name+' figure dans tes auteurs suivis.';}
        catch{status.textContent='Suivi non enregistré. Vérifie ta connexion et réessaie.';}
        finally{submit.disabled=false;}
      };
      settings.append(h,form,status,list);queueMicrotask(drawList);return settings;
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
    const matches = (item, book) => {
      const itemIsbn = BookMetadata.editionIsbn(item.isbn);
      const bookIsbn = BookMetadata.editionIsbn(book.isbn ?? book.editionIsbn);
      if (itemIsbn && itemIsbn === bookIsbn) return true;
      if (releaseKey(item) === releaseKey(book)) return true;
      if (!sameWriter(item.author, book.author)) return false;
      const itemSaga = plainKey(item.saga || item.series), bookSaga = plainKey(book.saga || book.series);
      const sameSaga = Boolean(itemSaga && itemSaga === bookSaga);
      // « Kings of sin - tome 03 » ou « The Royal Thorns T01 » : le numéro se lit aussi dans le titre.
      const titleVolume = title => String(title || '').match(/\b(?:tome|t)\.?\s*(\d+(?:[.,]\d+)?)\b/i)?.[1];
      const itemVolume = volumeOf(item.position ?? item.volume ?? titleVolume(item.title)), bookVolume = volumeOf(book.volume ?? book.tome ?? titleVolume(book.title));
      if (sameSaga && itemVolume != null && itemVolume === bookVolume) return true;
      const a = coreTitle(item.title, item.saga || book.saga), b = coreTitle(book.title, book.saga || item.saga);
      if (!a || !b) return false;
      if (a === b) return true;
      const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
      return shorter.length >= 8 && (' ' + longer + ' ').includes(' ' + shorter + ' ');
    };
    // Ajout d'un livre : ce que la veille sait déjà de lui (date, résumé, couverture, ISBN, saga), venu de 7switch ou d'Apple Books.
    function lookup(book){
      if(!book?.title)return null;
      const found=items.find(item=>item.title&&item.author&&matches(item,{...book,saga:book.saga||book.series}));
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
      const library = books();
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
      let revised=false;
      // La saga trouvée par la recherche d'une saga de la bibliothèque prime sur le rangement fait pour un auteur suivi.
      const sagaOf=new Map(items.filter(item=>item.interest==='saga'&&item.saga).map(item=>[releaseKey(item),item.saga]));
      for (const raw of items) {
        const item=sagaOf.has(releaseKey(raw))&&raw.interest!=='saga'?{...raw,saga:sagaOf.get(releaseKey(raw))}:raw;
        if (!item.title || !item.author || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) continue;
        const identity=releaseKey(item);
        const saved=library.find(book=>matches(item,book));
        const hasDocument=Boolean(saved);
        const isUpcoming=soon(item.date,now);
        const saga=item.saga||'';
        const readSaga=saga&&library.some(book=>normalize(book.saga||book.series)===normalize(saga));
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
        const saved=library.find(book=>matches(item,book));
        if(saved)continue;
        append(item,saved,new Set(),removed(identity,item)?hidden:result);
      }
      if(revised)cache();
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
    return {feed,ignore,lookup,discoveries,removedDiscoveries,correctDiscovery,hideDiscovery,restoreDiscovery,authorSettings,start,has,follow,refresh,
      syncStart:api.syncStart,syncStatus:api.syncStatus};
  }
  return {visible,today,accountApi,mount};
})();
