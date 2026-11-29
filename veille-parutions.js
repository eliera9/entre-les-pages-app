/* Les dates des ebooks sont des dates civiles françaises. */
const EbookReleases = (() => {
  const dayMs = 86400000;
  const paris = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'});
  const today = () => paris.format(new Date());
  const stamp = iso => Date.parse(iso + 'T00:00:00Z');
  const normalize = name => String(name || '').trim().toLocaleLowerCase('fr');
  function visible(date, now) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const release = new Date(stamp(date));
    if (isNaN(release) || release.toISOString().slice(0,10) !== date) return false;
    const year = release.getUTCFullYear(), month = release.getUTCMonth();
    const last = new Date(Date.UTC(year,month,0)).getUTCDate();
    const start = Date.UTC(year,month-1,Math.min(last,release.getUTCDate()));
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
    let names=[], items=[], loadedAt=0, pending, settings, currentDay=today(), lastOffer='';
    function cache(){try{localStorage.setItem(api.key,JSON.stringify({names,items}));}catch{}}
    try {
      const cached=JSON.parse(localStorage.getItem(api.key));
      if (Array.isArray(cached?.items) && Array.isArray(cached.names)) ({items,names}=cached);
    } catch {}
    const has=name=>names.some(n=>normalize(n)===normalize(name));
    function refresh(force=false) {
      if (pending) return pending;
      if (!force && Date.now()-loadedAt<15*60000) return Promise.resolve();
      loadedAt=Date.now();
      pending=Promise.all([api.authors(),api.feed()]).then(([nextNames,nextItems])=>{
        names=nextNames; items=Array.isArray(nextItems)?nextItems:[]; cache(); drawList(); changed();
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
      for(const item of items){
        if(!visible(item.date,now))continue;
        const key=releaseKey(item);
        try { if (localStorage.getItem(ignoredKey(key))) continue; } catch {}
        if(seen.has(key))continue;
        seen.add(key);output.push({...item,days:(stamp(item.date)-stamp(now))/dayMs});
      }
      return output.sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title,'fr'));
    }
    const discoveryKey = item => api.key + '-decouverte-retiree-' + releaseKey(item);
    function discoveries() {
      const now = today();
      const result = new Map();
      const library = books();
      const finished = book => book.status === 'Terminé' || book.status === 'Lu';
      const matches = (item, book) => {
        const itemIsbn = BookMetadata.editionIsbn(item.isbn);
        const bookIsbn = BookMetadata.editionIsbn(book.isbn ?? book.editionIsbn);
        return Boolean(itemIsbn && itemIsbn === bookIsbn) || releaseKey(item) === releaseKey(book);
      };
      for (const item of items) {
        if (!item.title || !item.author || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) continue;
        try { if (localStorage.getItem(discoveryKey(item))) continue; } catch {}
        const saved = library.find(book => matches(item, book));
        const hasDocument = saved && (saved.fileFingerprint || saved.document || saved.remoteDocument);
        if (hasDocument) continue;
        const authorInterest = item.interest === 'auteur' || (!item.interest && names.some(n => normalize(item.author) === normalize(n)));
        const saga = item.saga || '';
        const readSaga = saga && library.some(book => normalize(book.saga || book.series) === normalize(saga) && finished(book));
        const categories = new Set();
        if (visible(item.date, now)) {
          try {
            if (!localStorage.getItem(ignoredKey(releaseKey(item)))) categories.add('upcoming');
          } catch { categories.add('upcoming'); }
        }
        if (saga && readSaga && item.interest === 'saga' && item.date <= now) categories.add('missing');
        if (authorInterest && (!saved || !finished(saved)) && (item.date <= now || visible(item.date, now))) categories.add('author');
        if (!categories.size) continue;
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
            item.optional && 'Facultatif',
            saga && item.position == null && !parsed.volume && 'Ordre à confirmer',
          ].filter(Boolean).join(' · ') || previous?.readingOrderNote || '',
          categories: new Set([...(previous?.categories ?? []), ...categories]),
          discoverySource: item,
        };
        result.set(identity, book);
      }
      return [...result.values()];
    }
    function hideDiscovery(book) { localStorage.setItem(discoveryKey(book.discoverySource), '1'); }
    function restoreDiscovery(book) { localStorage.removeItem(discoveryKey(book.discoverySource)); }
    function tick(){
      if(document.hidden)return;
      const now=today();if(now!==currentDay){currentDay=now;changed();}
      void refresh();
    }
    function start(){
      void refresh(true);setInterval(tick,60000);document.addEventListener('visibilitychange',tick);
      window.addEventListener('online',()=>refresh(true));window.addEventListener('pageshow',tick);
    }
    return {feed,ignore,discoveries,hideDiscovery,restoreDiscovery,authorSettings,start,has,follow,refresh,
      syncStart:api.syncStart,syncStatus:api.syncStatus};
  }
  return {visible,today,accountApi,mount};
})();
