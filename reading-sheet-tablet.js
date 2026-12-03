(function() {
  const icons = {
    sidebar: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    book: '<path d="M12 20c-3-1.6-6-2-9-1.3V6.5c3-.6 6-.3 9 1.4V20Zm0 0c3-1.6 6-2 9-1.3V6.5c-3-.6-6-.3-9 1.4"/>',
    save: '<path d="m5 12 4 4L19 6"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
    pencil: '<path d="m13.5 6.5 4 4M5 19l1-5L16 4a2.8 2.8 0 0 1 4 4L10 18z"/>',
    calendar: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-12 5h2m4 0h2m-8 3h2"/>',
    heart: '<path d="M12 21S3 15 3 8.5a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1C21 15 12 21 12 21Z"/>'
  };
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${icons[name]}</svg>`;
  const toolbarButton = (key,label) => `<button type="button" class="round cursor-interaction" data-rs="${key}" aria-label="${label}" title="${label}">${icon(key)}</button>`;
  const categories = [['rules','Règles'],['places','Lieux'],['objects','Objets'],['clues','Indices']];
  const nextFields = [['ending','À la dernière page'],['continuation','À suivre dans le prochain tome']];
  const sides = [['left','Gauche'],['right','Droite']];
  const stepLabels = ['En-tête','L’histoire du tome','Personnages et relations','Univers, indices et détails','Avant de lire la suite'];
  const months = new Intl.DateTimeFormat('fr',{month:'long'});
  const monthLabel = month => months.format(new Date(2024,month-1,1));
  const monthLength = (year,month) => new Date(year || 2024,month,0).getDate();
  const string = value => typeof value === 'string' ? value : '';
  const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const rows = value => Array.isArray(value) ? value : [];
  const lines = value => (Array.isArray(value) ? value : string(value).split('\n')).map(string).map(text=>text.trim()).filter(Boolean);
  const image = value => /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(string(value)) ? value : '';
  const personTemplate = () => ({role:'',name:'',description:'',ties:[],quote:'',image:''});
  const repereTemplate = () => ({title:'',body:'',image:''});
  const hasPerson = person => Boolean(person.image || person.ties.some(line=>line.trim()) ||
    [person.role,person.name,person.description,person.quote].some(text=>text.trim()));
  const hasRepere = item => Boolean(item.image || item.title.trim() || item.body.trim());
  const displayQuote = text => /^[«“"]/.test(text.trim()) ? text : '« '+text.trim()+' »';

  function element(tag,className='',text='') {
    const node=document.createElement(tag);
    node.className=className;
    node.textContent=text;
    return node;
  }
  function button(className,label,text,action) {
    const node=element('button',className,text);
    node.type='button';
    node.setAttribute('aria-label',label);
    node.onclick=action;
    return node;
  }
  function picture(source,className='') {
    const img=element('img',className);
    img.alt='';
    img.src=source;
    return img;
  }
  function list(values,className='') {
    const ul=element('ul',className);
    ul.append(...values.map(value=>element('li','',value)));
    return ul;
  }
  function divider() {
    const node=element('div','rs-rule','✧');
    node.setAttribute('aria-hidden','true');
    return node;
  }
  function dateFor(book) {
    if (book.readingEnd?.unknown) return {};
    if (book.readingEnd && ['day','month','year'].some(key=>book.readingEnd[key])) {
      return Object.fromEntries(['day','month','year'].filter(key=>book.readingEnd[key]).map(key=>[key,Number(book.readingEnd[key])]));
    }
    if (book.finishDateUnknown) return {};
    const date=new Date(book.finishedAt || NaN);
    return Number.isNaN(date.getTime()) ? {} : {day:date.getDate(),month:date.getMonth()+1,year:date.getFullYear()};
  }
  function formatDate({day,month,year}) {
    return [day,month ? monthLabel(month) : '',year].filter(Boolean).join(' ');
  }
  function readDraft(book) {
    const previous=book.readingSheet;
    const source=object(previous);
    const rawArt=object(source.illustrations);
    return {
      previous:{...source,text:typeof previous==='string'?previous:string(source.text ?? book.readingOpinion),
        answers:{...object(source.answers)}},
      title:string(book.title), author:string(book.author), date:dateFor(book),
      rating:Number.isFinite(Number(book.rating))?Math.min(5,Math.max(0,Number(book.rating))):0,
      favorite:book.coupDeCoeur===true,
      illustrations:Object.fromEntries(sides.map(([key])=>[key,image(rawArt[key])])),
      story:string(source.story),
      people:rows(source.characters).map(person=>({
        ...object(person),role:string(person?.role),name:string(person?.name),description:string(person?.description),
        ties:lines(person?.ties),quote:string(person?.quote),image:image(person?.image)
      })).filter(hasPerson),
      reperes:Object.fromEntries(categories.map(([key])=>[
        key,rows(source.reperes?.[key]).map(item=>({...object(item),title:string(item?.title),body:string(item?.body),image:image(item?.image)})).filter(hasRepere)
      ])),
      next:Object.fromEntries(nextFields.map(([key])=>[key,lines(source.next?.[key])]))
    };
  }
  function savePatch(draft) {
    const patch={
      title:draft.title.trim(),author:draft.author.trim(),rating:draft.rating,coupDeCoeur:draft.favorite,
      readingSheet:{
        ...draft.previous,
        story:draft.story.trim(),illustrations:{...draft.illustrations},
        characters:draft.people.filter(hasPerson).map(person=>({...person,ties:lines(person.ties)})),
        reperes:Object.fromEntries(categories.map(([key])=>[key,draft.reperes[key].filter(hasRepere).map(item=>({...item}))])),
        next:Object.fromEntries(nextFields.map(([key])=>[key,lines(draft.next[key])]))
      }
    };
    const {day,month,year}=draft.date;
    if (day || month || year) {
      patch.readingEnd={...draft.date};
      if (day && month && year) {
        patch.finishedAt=new Date(year,month-1,day,12).getTime();
        patch.finishDateUnknown=false;
      }
    }
    return patch;
  }

  function grow(field) {
    if (CSS.supports('field-sizing','content') || !field.getClientRects().length) return;
    field.style.height='auto';
    field.style.height=field.scrollHeight+'px';
  }
  function writer(label,value,update,singleLine=false,placeholder=label) {
    const field=element(singleLine?'input':'textarea','rs-writer');
    if (!singleLine) field.rows=1;
    field.value=value;
    field.placeholder=placeholder;
    field.setAttribute('aria-label',label);
    field.oninput=()=>{
      update(field.value);
      if (!singleLine) grow(field);
    };
    return field;
  }
  function pager(host,length,active,label,move) {
    host.replaceChildren(...Array.from({length},(_,index)=>{
      const dot=button('rs-dot',label(index),'',()=>move(index,true));
      if (index===active) dot.setAttribute('aria-current','step');
      return dot;
    }));
  }
  function bindSwipe(host,move,exclude='button,input,textarea,select,[contenteditable]') {
    let start;
    host.addEventListener('touchstart',event=>{
      start=undefined;
      if (event.touches.length!==1 || event.target.closest(exclude)) return;
      const {clientX,clientY}=event.touches[0];
      start={x:clientX,y:clientY};
    },{passive:true});
    host.addEventListener('touchend',event=>{
      if (!start) return;
      const {clientX,clientY}=event.changedTouches[0];
      const dx=clientX-start.x,dy=clientY-start.y;
      start=undefined;
      if (Math.abs(dx)>=42 && Math.abs(dx)>Math.abs(dy)*1.3) move(dx<0?1:-1);
    },{passive:true});
    host.addEventListener('touchcancel',()=>{start=undefined;},{passive:true});
  }
  function editTies(person) {
    const ties=element('ul','rs-ties');
    function update(){
      person.ties=[...ties.querySelectorAll('textarea')].map(field=>field.value);
    }
    function addLine(value,after) {
      const row=element('li');
      const field=writer('Lien ou évolution',value,()=>{},false,'Ajouter un lien');
      row.append(field);
      if (after) after.after(row);
      else ties.append(row);
      field.oninput=()=>{
        const [first,...rest]=field.value.split('\n');
        field.value=first;
        let anchor=row;
        for (const text of rest) anchor=addLine(text,anchor).parentElement;
        grow(field);
        update();
      };
      field.onkeydown=event=>{
        if (event.isComposing) return;
        if (event.key==='Enter') {
          event.preventDefault();
          const remainder=field.value.slice(field.selectionEnd);
          field.value=field.value.slice(0,field.selectionStart);
          const following=addLine(remainder,row);
          following.focus();
          following.setSelectionRange(0,0);
          grow(field);
          update();
        }
        if (event.key==='Backspace' && !field.value && ties.children.length>1) {
          event.preventDefault();
          const neighbour=row.previousElementSibling || row.nextElementSibling;
          row.remove();
          neighbour.querySelector('textarea').focus();
          update();
        }
      };
      return field;
    }
    (person.ties.length?person.ties:['']).forEach(value=>addLine(value));
    return ties;
  }

  function mountReadingSheet({node,book,onBack,onSidebar,onSave}) {
    node.innerHTML=`
      <section class="rs-tablet" hidden aria-label="Ma fiche de lecture">
        <nav class="toolbar rs-toolbar" aria-label="Navigation de la fiche de lecture">
          <div class="toolbar-group">${toolbarButton('sidebar','Ouvrir la barre latérale')}${toolbarButton('book','Afficher la fiche du livre')}</div>
          <div class="toolbar-group">
            ${toolbarButton('pencil','Modifier')}${toolbarButton('save','Enregistrer')}${toolbarButton('download','Télécharger')}
            <div class="rs-download" hidden>
              <button type="button" data-rs="pdf">Télécharger en PDF</button>
              <button type="button" data-rs="world">Envoyer au Monde d’Eli</button>
            </div>
          </div>
        </nav>
        <div class="rs-page-frame">
          <nav class="rs-step-top" aria-label="Étapes du formulaire" hidden><span class="rs-step-count"></span><div class="rs-step-dots"></div></nav>
          <header class="rs-hero" data-step="0">
            <div class="rs-hero-title">
              <h2>Ma fiche de lecture</h2><p>Mon album de souvenirs</p>
              <div class="rs-rule" aria-hidden="true">✧</div>
              <div class="rs-header-art" data-side="left"></div><div class="rs-header-art" data-side="right"></div>
            </div>
            <div class="rs-book-info">
              <div class="rs-cover"></div>
              <div class="rs-book-labels">
                <h3 data-rs="title-view"></h3><div data-rs="title-editor"></div>
                <p data-rs="author-view"></p><div data-rs="author-editor"></div>
                <p class="rs-saga"></p>
              </div>
            </div>
            <div class="rs-metadata">
              <div class="rs-date">${icon('calendar')}<span data-rs="date-view"></span><div data-rs="date"></div></div>
              <div class="rs-meta-part"><span>Ma note</span><div class="rs-stars" aria-label="Note sur cinq"></div></div>
              <div class="rs-meta-part"><span>Coup de cœur</span><div class="rs-heart"></div></div>
            </div>
          </header>
          <section class="rs-story" data-step="1">
            <h2>L’histoire du tome</h2><div class="rs-rule" aria-hidden="true">✧</div><div class="rs-story-content"></div>
          </section>
          <section class="rs-people" data-step="2">
            <h2>Personnages et relations</h2><div class="rs-people-grid rs-swipe"></div>
            <div class="rs-people-controls"><div class="rs-people-dots" aria-label="Pages des personnages"></div></div>
          </section>
          <section class="rs-universe" data-step="3">
            <h2>Univers, indices et détails</h2><div class="rs-rule" aria-hidden="true">✧</div><div class="rs-groups"></div>
          </section>
          <section class="rs-ending" data-step="4">
            <h2>Avant de lire la suite</h2><div class="rs-rule" aria-hidden="true">✧</div><div class="rs-next-fields"></div>
          </section>
          <nav class="rs-step-bottom" aria-label="Navigation du formulaire" hidden>
            <button type="button" data-rs="previous">Précédent</button><button type="button" data-rs="next">Suivant</button>
            <button type="button" data-rs="finish">Voir la fiche</button>
          </nav>
        </div>
        <p class="rs-status" role="status"></p>
      </section>`;
    const sheet=node.firstElementChild;
    const query=selector=>sheet.querySelector(selector);
    const control=name=>query('[data-rs="'+name+'"]');
    const frame=query('.rs-page-frame');
    const library=node.closest('#bibliotheque-app');
    const peopleGrid=query('.rs-people-grid');
    const peopleDots=query('.rs-people-dots');
    const stepDots=query('.rs-step-dots');
    const stepControls=[query('.rs-step-top'),query('.rs-step-bottom')];
    const panels=[...sheet.querySelectorAll('[data-step]')];
    const menu=query('.rs-download');
    const status=query('.rs-status');
    const dateEditor=control('date');
    const uploads=new Set();
    const latestImage=new WeakMap();
    let draft,editing=false,mobile=false,saving=false,revision=0,step=0,peoplePage=0;
    let groupPages={};

    function announce(text=''){status.textContent=text;}
    function setDownload(visible){
      menu.hidden=!visible;
      control('download').setAttribute('aria-expanded',String(visible));
    }
    function jumpTop(){
      window.scrollTo({top:0,behavior:'instant'});
    }
    function visibleWritingFields(){
      sheet.querySelectorAll('textarea.rs-writer').forEach(grow);
    }

    const yearNow=new Date().getFullYear();
    const dateOptions=[
      ['day','Jour','jj',Array.from({length:31},(_,i)=>[i+1,String(i+1).padStart(2,'0')])],
      ['month','Mois','mois',Array.from({length:12},(_,i)=>[i+1,monthLabel(i+1)])],
      ['year','Année','aaaa',Array.from({length:yearNow-1899},(_,i)=>[yearNow+1-i,String(yearNow+1-i)])]
    ];
    const dateParts=dateOptions.map(([key,label,placeholder,options])=>{
      const wrapper=element('div','rs-date-part');
      const choices=element('div','rs-date-options');
      choices.hidden=true;
      const trigger=button('rs-date-trigger',label,placeholder,()=>{
        const show=choices.hidden;
        closeDate();
        if (!show) return;
        choices.hidden=false;
        trigger.setAttribute('aria-expanded','true');
        const selected=choices.querySelector('[aria-pressed=true]');
        if (selected) choices.scrollTop=selected.offsetTop-choices.offsetTop;
      });
      trigger.setAttribute('aria-expanded','false');
      wrapper.append(trigger,choices);
      dateEditor.append(wrapper);
      return {key,placeholder,options,trigger,choices};
    });
    function closeDate(){
      for (const {trigger,choices} of dateParts) {
        choices.hidden=true;
        trigger.setAttribute('aria-expanded','false');
      }
    }
    function renderDate(){
      control('date-view').hidden=editing;
      dateEditor.hidden=!editing;
      control('date-view').textContent=formatDate(draft.date)||'Date de fin';
      if (!editing) return;
      for (const {key,placeholder,options,trigger,choices} of dateParts) {
        const eligible=key==='day' && draft.date.month
          ? options.slice(0,monthLength(draft.date.year,draft.date.month)) : options;
        const selected=eligible.find(([id])=>id===draft.date[key]);
        trigger.textContent=selected?.[1]||placeholder;
        choices.replaceChildren(...eligible.map(([id,text])=>{
          const choice=button('rs-date-choice',text,text,()=>{
            draft.date[key]=id;
            if (draft.date.month && draft.date.day>monthLength(draft.date.year,draft.date.month)) delete draft.date.day;
            closeDate();
            renderDate();
            trigger.focus();
          });
          choice.setAttribute('aria-pressed',String(id===draft.date[key]));
          return choice;
        }));
      }
    }
    function renderRating(){
      const stars=query('.rs-stars');
      stars.replaceChildren(...Array.from({length:5},(_,i)=>{
        const star=button('rs-star',(i+1)+' sur 5',draft.rating>i?'★':'☆',()=>{
          draft.rating=draft.rating===i+1?i+.5:i+1;
          renderRating();
          stars.children[i].focus();
        });
        star.classList.toggle('rs-half',draft.rating>i && draft.rating<i+1);
        star.setAttribute('aria-pressed',String(draft.rating===i+1));
        star.disabled=!editing;
        return star;
      }));
      const heart=button('rs-heart-button','Coup de cœur','',()=>{
        draft.favorite=!draft.favorite;
        renderRating();
        query('.rs-heart-button').focus();
      });
      heart.innerHTML=icon('heart');
      heart.disabled=!editing;
      heart.setAttribute('aria-pressed',String(draft.favorite));
      query('.rs-heart').replaceChildren(heart);
    }

    function chooseImage(container,trigger,target,key,maxSide,refresh) {
      const file=element('input');
      file.type='file';
      file.accept='image/jpeg,image/png,image/webp,image/gif';
      file.hidden=true;
      trigger.onclick=()=>file.click();
      file.onchange=()=>{
        const selected=file.files[0];
        file.value='';
        if (!selected || !editing) return;
        const version=revision;
        const marker={};
        const requests=latestImage.get(target)||new Map();
        requests.set(key,marker);
        latestImage.set(target,requests);
        const current=()=>version===revision && requests.get(key)===marker;
        const url=URL.createObjectURL(selected);
        const task=(async()=>{
          try {
            const img=new Image();
            img.src=url;
            await img.decode();
            if (!current()) return;
            const canvas=document.createElement('canvas');
            const scale=Math.min(1,maxSide/Math.max(img.naturalWidth,img.naturalHeight));
            canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
            canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
            canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
            target[key]=canvas.toDataURL('image/webp',.88);
            announce();
            if (!saving) refresh();
          } catch {
            if (current()) announce('Cette image n’a pas pu être ouverte.');
          } finally {
            URL.revokeObjectURL(url);
          }
        })();
        uploads.add(task);
        task.finally(()=>uploads.delete(task));
      };
      container.append(file);
    }
    function renderIllustrations(){
      for (const [key,label] of sides) {
        const host=query('.rs-header-art[data-side="'+key+'"]');
        const source=draft.illustrations[key];
        if (!editing) {
          host.replaceChildren(...(source?[picture(source)]:[]));
          continue;
        }
        const trigger=button('rs-illustration-trigger','Illustration '+label.toLowerCase(),'');
        if (source) trigger.append(picture(source));
        else trigger.append(element('span','','+'),element('small','',label));
        host.replaceChildren(trigger);
        chooseImage(host,trigger,draft.illustrations,key,560,renderIllustrations);
      }
    }
    function renderHeader(){
      const cover=query('.rs-cover');
      cover.replaceChildren(book.coverData?picture(book.coverData):element('div','rs-cover-empty','Couverture'));
      control('title-view').hidden=editing;
      control('author-view').hidden=editing;
      control('title-view').textContent=draft.title;
      control('author-view').textContent=draft.author;
      control('title-editor').hidden=!editing;
      control('author-editor').hidden=!editing;
      control('title-editor').replaceChildren(...(editing?[writer('Titre du livre',draft.title,value=>{draft.title=value.replace(/\s*\n\s*/g,' ');})]:[]));
      control('author-editor').replaceChildren(...(editing?[writer('Auteur ou autrice',draft.author,value=>{draft.author=value;},true)]:[]));
      const saga=book.saga || book.series || '';
      const volume=String(book.volume??'').trim();
      const series=[saga,volume?'Tome '+volume:''].filter(Boolean).join(' · ');
      query('.rs-saga').textContent=series;
      query('.rs-saga').title=series;
      renderIllustrations();
      renderDate();
      renderRating();
    }
    function renderStory(){
      const content=query('.rs-story-content');
      if (editing) {
        const field=writer('L’histoire du tome',draft.story,value=>{draft.story=value;},false,'');
        field.dataset.rs='story';
        content.replaceChildren(field);
      } else {
        content.replaceChildren(...draft.story.split(/\n\s*\n/).filter(text=>text.trim()).map(text=>element('p','',text)));
      }
      content.hidden=!editing && !draft.story.trim();
    }
    const peoplePerPage=()=>mobile?1:2;
    const totalPeoplePages=()=>Math.ceil(draft.people.length/peoplePerPage());
    function goToPersonPage(index,focusDot){
      if (index<0 || index>=totalPeoplePages() || index===peoplePage || saving) return;
      peoplePage=index;
      renderPeople();
      if (focusDot) peopleDots.children[index]?.focus({preventScroll:true});
    }
    function renderPerson(person,index){
      const card=element('article','rs-person');
      const portrait=element(editing?'button':'div','rs-portrait');
      if (person.image) portrait.append(picture(person.image));
      if (editing) {
        const remove=button('rs-remove',person.name?'Supprimer '+person.name:'Supprimer ce personnage','×',()=>{
          draft.people.splice(index,1);
          renderPeople();
          (peopleGrid.querySelector('.rs-remove') || query('.rs-add-person'))?.focus({preventScroll:true});
        });
        const role=writer('Intitulé du personnage',person.role,value=>{person.role=value;},true);
        role.classList.add('rs-person-role');
        card.append(remove,role,divider(),portrait);
        portrait.type='button';
        portrait.classList.toggle('rs-portrait-empty',!person.image);
        portrait.setAttribute('aria-label','Portrait du personnage');
        if (!person.image) portrait.textContent='+';
        chooseImage(card,portrait,person,'image',420,renderPeople);
        const name=writer('Nom du personnage',person.name,value=>{person.name=value;},true);
        name.classList.add('rs-person-name');
        card.append(name);
      } else {
        card.append(element('h3','rs-person-role',person.role || (!person.name?'Personnage':'')),divider());
        if (person.image) card.append(portrait);
        if (person.name) card.append(element('h3','rs-person-name',person.name));
      }
      if (editing || person.description) {
        const field=element('div','rs-person-field');
        field.append(element('span','rs-field-label','Rôle dans le tome'),
          editing?writer('Rôle dans le tome',person.description,value=>{person.description=value;},false,''):element('p','',person.description));
        card.append(field);
      }
      if (editing || lines(person.ties).length) {
        const field=element('div','rs-person-field');
        field.append(element('span','rs-field-label','Liens et évolution'),editing?editTies(person):list(lines(person.ties),'rs-ties'));
        card.append(field);
      }
      if (editing || person.quote) {
        const quote=element('blockquote','rs-quote',editing?'':displayQuote(person.quote));
        if (editing) quote.append(writer('Citation du personnage',person.quote,value=>{person.quote=value;}));
        card.append(quote);
      }
      return card;
    }
    function renderPeople(){
      const per=peoplePerPage(),total=totalPeoplePages();
      peoplePage=Math.max(0,Math.min(peoplePage,total-1));
      const start=peoplePage*per;
      peopleGrid.replaceChildren(...draft.people.slice(start,start+per).map((person,index)=>renderPerson(person,start+index)));
      pager(peopleDots,total,peoplePage,i=>'Personnages · Page '+(i+1)+' sur '+total,goToPersonPage);
      const controls=query('.rs-people-controls');
      controls.querySelector('.rs-add-person')?.remove();
      if (editing) controls.append(button('rs-plus rs-add-person','Ajouter un personnage','+',()=>{
        draft.people.push(personTemplate());
        peoplePage=totalPeoplePages()-1;
        renderPeople();
        peopleGrid.lastElementChild.querySelector('.rs-person-role').focus();
      }));
      controls.hidden=!editing && total<=1;
      visibleWritingFields();
    }
    bindSwipe(peopleGrid,delta=>goToPersonPage(peoplePage+delta));

    function renderGroup(key,title){
      const section=element('section','rs-group');
      const heading=element('div','rs-group-heading');
      const view=element('div','rs-swipe');
      const dots=element('div','rs-group-dots');
      const entries=draft.reperes[key];
      heading.append(element('h3','',title));
      if (editing) heading.append(button('rs-plus','Ajouter un repère · '+title,'+',()=>{
        entries.push(repereTemplate());
        show(entries.length-1);
        view.querySelector('input.rs-writer')?.focus();
      }));
      function show(index,focusDot){
        const current=Math.max(0,Math.min(index,entries.length-1));
        groupPages[key]=current;
        const entry=entries[current];
        if (!entry) {
          view.replaceChildren();
          dots.replaceChildren();
          dots.hidden=true;
          return;
        }
        const row=element('figure','rs-repere');
        row.classList.toggle('rs-repere-alternate',current%2!==0);
        if (editing || entry.image) {
          const art=element(editing?'button':'div','rs-repere-art');
          if (entry.image) art.append(picture(entry.image));
          if (editing) {
            art.type='button';
            art.setAttribute('aria-label','Illustration · '+title);
            if (!entry.image) art.textContent='+';
          }
          row.append(art);
          if (editing) chooseImage(row,art,entry,'image',460,()=>show(groupPages[key]));
        }
        const caption=element('figcaption');
        if (editing) {
          caption.append(writer('Titre du repère',entry.title,value=>{entry.title=value;},true),
            writer('Texte du repère',entry.body,value=>{entry.body=value;}),
            button('rs-small-action','Retirer ce repère','Retirer',()=>{
              entries.splice(current,1);
              show(current);
              (view.querySelector('input.rs-writer')||heading.querySelector('button'))?.focus({preventScroll:true});
            }));
        } else {
          if (entry.title) caption.append(element('h4','',entry.title));
          if (entry.body) caption.append(element('p','',entry.body));
        }
        row.append(caption);
        view.replaceChildren(row);
        pager(dots,entries.length,current,i=>title+' · Repère '+(i+1)+' sur '+entries.length,show);
        dots.hidden=entries.length<=1;
        if (focusDot) dots.children[current]?.focus({preventScroll:true});
        visibleWritingFields();
      }
      section.append(heading,view,dots);
      bindSwipe(view,delta=>show(groupPages[key]+delta));
      show(groupPages[key]||0);
      section.hidden=!editing && !entries.length;
      return section;
    }
    function renderGroups(){
      query('.rs-groups').replaceChildren(...categories.map(([key,title])=>renderGroup(key,title)));
    }
    function renderNext(){
      query('.rs-next-fields').replaceChildren(...nextFields.map(([key,title])=>{
        const values=draft.next[key];
        const section=element('div','rs-next-rubric');
        section.append(element('h3','',title));
        if (!editing) {
          const entries=lines(values);
          if (entries.length===1) section.append(element('p','',entries[0]));
          if (entries.length>1) section.append(list(entries));
          section.hidden=!entries.length;
          return section;
        }
        const stack=element('div','rs-note-rows');
        const add=button('rs-small-action','Ajouter une note · '+title,'+ Ajouter une note',()=>{
          values.push('');
          show();
          stack.lastElementChild.querySelector('textarea').focus();
        });
        function show(){
          stack.replaceChildren(...values.map((text,index)=>{
            const row=element('div','rs-note-row');
            row.append(writer(title+' · Note '+(index+1),text,value=>{values[index]=value;}),
              button('rs-note-remove','Retirer la note '+(index+1),'×',()=>{
                values.splice(index,1);
                show();
                (stack.children[index]?.querySelector('textarea') || stack.lastElementChild?.querySelector('textarea') || add).focus({preventScroll:true});
              }));
            return row;
          }));
          visibleWritingFields();
        }
        section.append(stack,add);
        show();
        return section;
      }));
    }

    function wizard(){return editing && mobile;}
    function stepVisible(index){
      if (editing) return !wizard() || index===step;
      return [true,Boolean(draft.story.trim()),draft.people.length>0,
        categories.some(([key])=>draft.reperes[key].length),nextFields.some(([key])=>lines(draft.next[key]).length)][index];
    }
    function renderLayout(){
      const active=wizard();
      sheet.toggleAttribute('data-rs-mobile',mobile);
      sheet.toggleAttribute('data-rs-wizard',active);
      sheet.toggleAttribute('data-rs-editing',editing);
      for (const item of stepControls) item.hidden=!active;
      panels.forEach((panel,index)=>{panel.hidden=!stepVisible(index);});
      control('save').hidden=!editing;
      control('pencil').hidden=editing;
      control('download').hidden=editing;
      control('previous').hidden=step===0;
      control('next').hidden=step===panels.length-1;
      control('finish').hidden=step!==panels.length-1;
      if (active) {
        query('.rs-step-count').textContent='Étape '+(step+1)+' sur '+panels.length;
        pager(stepDots,panels.length,step,index=>stepLabels[index],goToStep);
      }
      visibleWritingFields();
    }
    function goToStep(index,focusDot){
      if (!wizard() || index<0 || index>=panels.length || saving) return;
      step=index;
      closeDate();
      renderLayout();
      jumpTop();
      if (focusDot) stepDots.children[step]?.focus({preventScroll:true});
      else {
        const heading=panels[step].querySelector('h2');
        heading.tabIndex=-1;
        heading.focus({preventScroll:true});
      }
    }
    bindSwipe(frame,delta=>goToStep(step+delta),'.rs-swipe,button,input,textarea,select,[contenteditable]');
    function render(){
      renderLayout();
      renderHeader();
      renderStory();
      renderPeople();
      renderGroups();
      renderNext();
      visibleWritingFields();
    }
    function beginEditing(){
      if (!draft.people.length) draft.people.push(personTemplate());
      editing=true;
      step=0;
    }
    control('pencil').onclick=()=>{
      beginEditing();
      setDownload(false);
      render();
      (wizard()?stepDots.firstElementChild:control('save')).focus({preventScroll:true});
    };
    control('book').onclick=()=>{if(!saving)onBack();};
    control('sidebar').setAttribute('aria-expanded','false');
    control('sidebar').onclick=event=>{if(!saving)onSidebar(event.currentTarget);};
    control('previous').onclick=()=>goToStep(step-1);
    control('next').onclick=()=>goToStep(step+1);
    control('download').onclick=()=>setDownload(menu.hidden);
    control('world').onclick=()=>{
      setDownload(false);
      announce('L’envoi direct au Monde d’Eli n’est pas encore disponible.');
    };
    sheet.addEventListener('pointerdown',event=>{
      if (!dateEditor.contains(event.target)) closeDate();
      if (!menu.contains(event.target) && !control('download').contains(event.target)) setDownload(false);
    });
    sheet.addEventListener('keydown',event=>{
      if (event.key==='Escape' && (!menu.hidden || dateParts.some(part=>!part.choices.hidden))) {
        event.stopPropagation();
        closeDate();
        setDownload(false);
      }
    });

    control('save').onclick=control('finish').onclick=async()=>{
      if (!editing || saving) return;
      if (!draft.title.trim()) {
        if(wizard())goToStep(0);
        control('title-editor').querySelector('textarea').focus();
        return;
      }
      const version=revision;
      saving=true;
      frame.inert=true;
      control('save').disabled=true;
      try {
        await Promise.all(uploads);
        if (version!==revision) return;
        const patch=savePatch(draft);
        const result=await onSave(patch);
        if (version!==revision) return;
        if (!result) {
          announce('La fiche n’a pas pu être enregistrée. Réessaie.');
          return;
        }
        draft.people=patch.readingSheet.characters;
        draft.reperes=patch.readingSheet.reperes;
        draft.next=patch.readingSheet.next;
        editing=false;
        peoplePage=0;
        groupPages={};
        closeDate();
        setDownload(false);
        render();
        jumpTop();
        control('book').focus({preventScroll:true});
        announce(result.followError
          ? 'Fiche enregistrée. Le suivi de l’auteur a échoué. Tu peux réessayer depuis Modifier.'
          : 'Fiche enregistrée.');
      } catch {
        if (version===revision) announce('La fiche n’a pas pu être enregistrée. Réessaie.');
      } finally {
        if (version===revision) {
          saving=false;
          frame.inert=false;
          control('save').disabled=false;
        }
      }
    };

    control('pdf').onclick=()=>{
      if (document.body.classList.contains('rs-printing')) return;
      setDownload(false);
      const paper=element('article','rs-print');
      const add=(parent,tag,text='',className='')=>{
        const item=element(tag,className,text);
        parent.append(item);
        return item;
      };
      const part=(title,text)=>{
        const panel=add(paper,'section','','rs-print-card');
        add(panel,'h2',title);
        if (text) add(panel,'p',text);
        return panel;
      };
      const header=add(paper,'header','','rs-print-heading');
      if (book.coverData) header.append(picture(book.coverData,'rs-print-cover'));
      const info=add(header,'div');
      add(info,'h1',draft.title);
      if (draft.author) add(info,'p',draft.author);
      if (formatDate(draft.date)) add(info,'p','Terminé le '+formatDate(draft.date));
      if (draft.rating || draft.favorite) add(info,'p',[
        draft.rating?'Ma note · '+String(draft.rating).replace('.',',')+' / 5':'', draft.favorite?'Coup de cœur':''
      ].filter(Boolean).join(' · '));
      for (const [key] of sides) if(draft.illustrations[key])header.append(picture(draft.illustrations[key],'rs-print-art'));
      if (draft.story.trim()) part('L’histoire du tome',draft.story);
      if (draft.people.length) {
        const people=part('Personnages et relations');
        for (const person of draft.people) {
          const card=add(people,'article','','rs-print-card');
          add(card,'h3',[person.role,person.name].filter(Boolean).join(' · ') || 'Personnage');
          if (person.image) card.append(picture(person.image,'rs-print-portrait'));
          if (person.description) add(card,'p',person.description);
          if (lines(person.ties).length) card.append(list(lines(person.ties)));
          if (person.quote) add(card,'blockquote',displayQuote(person.quote));
        }
      }
      if (categories.some(([key])=>draft.reperes[key].length)) {
        const universe=part('Univers, indices et détails');
        for (const [key,title] of categories) {
          if (!draft.reperes[key].length) continue;
          add(universe,'h3',title);
          for (const item of draft.reperes[key]) {
            const entry=add(universe,'article','','rs-print-card');
            if(item.title) add(entry,'h4',item.title);
            if(item.image) entry.append(picture(item.image,'rs-print-art'));
            if(item.body) add(entry,'p',item.body);
          }
        }
      }
      if (nextFields.some(([key])=>lines(draft.next[key]).length)) {
        const next=part('Avant de lire la suite');
        for (const [key,title] of nextFields) {
          const entries=lines(draft.next[key]);
          if (!entries.length) continue;
          add(next,'h3',title);
          if (entries.length===1) add(next,'p',entries[0]);
          else next.append(list(entries));
        }
      }
      if (draft.previous.text.trim()) part('Mon avis',draft.previous.text);
      if (rows(draft.previous.moods).length) part('Ce que j’ai ressenti',draft.previous.moods.join(' · '));
      for (const row of rows(draft.previous.passages)) {
        if (!row?.chapter && !row?.title && !row?.text) continue;
        const passage=part(row.chapter?'Chapitre '+row.chapter:'Passage');
        if (row.title) add(passage,'h3',row.title);
        if (row.text) add(passage,'p',row.text);
      }
      const answers=[['recommend','Est-ce que je le recommanderais ?'],['follow','Est-ce que je veux suivre l’autrice ou l’auteur ?'],['saga','Est-ce que je veux continuer cette saga ?']];
      if (answers.some(([key])=>draft.previous.answers[key])) {
        const panel=part('Dernières questions');
        for (const [key,prompt] of answers) if(draft.previous.answers[key])add(panel,'p',prompt+' '+draft.previous.answers[key]);
      }
      document.body.append(paper);
      document.body.classList.add('rs-printing');
      const title=document.title;
      document.title='Fiche de lecture — '+draft.title;
      window.addEventListener('afterprint',()=>{
        paper.remove();
        document.body.classList.remove('rs-printing');
        document.title=title;
      },{once:true});
      window.print();
    };

    const layoutObserver=new MutationObserver(()=>{
      const phone=library.dataset.format==='phone';
      if (sheet.hidden || mobile===phone) return;
      const activePerson=peoplePage*peoplePerPage();
      mobile=phone;
      peoplePage=Math.floor(activePerson/peoplePerPage());
      closeDate();
      setDownload(false);
      renderLayout();
      renderPeople();
    });
    let measuredWidth=0;
    const writingObserver=new ResizeObserver(([entry])=>{
      const width=entry.contentRect.width;
      if (!width || width===measuredWidth) return;
      measuredWidth=width;
      visibleWritingFields();
    });
    return {
      open(onMobile){
        revision++;
        mobile=onMobile;
        draft=readDraft(book);
        peoplePage=0;
        groupPages={};
        step=0;
        saving=false;
        frame.inert=false;
        control('save').disabled=false;
        const existing=object(book.readingSheet);
        editing=!Array.isArray(existing.characters) && !Object.hasOwn(existing,'story');
        if (editing) beginEditing();
        sheet.hidden=false;
        setDownload(false);
        announce();
        render();
        jumpTop();
        (wizard()?stepDots.firstElementChild:control('book')).focus({preventScroll:true});
        measuredWidth=0;
        writingObserver.observe(sheet);
        if (library) layoutObserver.observe(library,{attributes:true,attributeFilter:['data-format']});
      },
      close(){
        revision++;
        writingObserver.disconnect();
        layoutObserver.disconnect();
        uploads.clear();
        closeDate();
        setDownload(false);
        sheet.hidden=true;
      },
      get visible(){return !sheet.hidden;}
    };
  }

  window.mountReadingSheet=mountReadingSheet;
})();
