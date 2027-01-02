function mountAddBook(stage, {initialBook, finishing=false, initialSlide=null, engine, veille, folderOptions, initialFolder, saveBook, close, home, openSidebar, bookTagOptions, refreshIcons, findTwin=null, linkAudio=null, openTwin=null, replaceTwinFile=null, libraryBooks=null, saveTomes=null, replaceChapters=null, linkFile=null, fileGone=null, linkTo=null, linkStart=null, patchTomes=null}) {
  // linkTo : « Ajouter le fichier » depuis la fiche d'un livre sans fichier ; le fichier choisi est relié à cette fiche.
  if (linkTo) findTwin=()=>({book:linkTo,sameFile:false});
  const root=stage;
  const copy=selector=>root.querySelector(selector).content.cloneNode(true);
  const lifecycle=new AbortController();
  let selectedStatus="to-read";
  // Mode Manga (manga-ajout.js), monté plus bas une fois le formulaire prêt.
  let manga=null;
  // Un chapitre en scan passe par le mode Manga (plus bas, « manga » désigne aussi « ce livre est un manga »).
  const chapterToManga=files=>{if (!manga?.asManga) return false;manga.asManga(files);return true;};
  // Série de manga ajoutée ici, ou tome de manga (fin de lecture) : pas de petit livre « Précédemment… ».
  const isMangaBook=book=>Boolean(book) && (Boolean(manga?.owns(book)) || Boolean(globalThis.ElpMangaSerie?.isManga(book)));
  function mountPickers(following,form) {
    const menus=new Map([...following.querySelectorAll("[data-picker]")].map(button=>{
      const list=following.querySelector("#"+button.getAttribute("aria-controls"));
      return [button,{button,list}];
    }));
    let openedMenu=null;

    function closeMenu(returnFocus=false) {
      if (!openedMenu) return false;
      const menu=openedMenu;
      openedMenu=null;
      menu.list.hidden=true;
      menu.button.setAttribute("aria-expanded","false");
      if (returnFocus) menu.button.focus({preventScroll:true});
      return true;
    }
    function positionMenu(menu) {
      const anchor=menu.button.getBoundingClientRect();
      const frame=form.getBoundingClientRect();
      const below=Math.min(frame.bottom,window.innerHeight)-anchor.bottom-8;
      const above=anchor.top-Math.max(frame.top,0)-8;
      menu.list.style.maxBlockSize="";
      const opensAbove=menu.list.offsetHeight>below && above>below;
      menu.list.dataset.side=opensAbove ? "above" : "below";
      menu.list.style.maxBlockSize=Math.max(44,Math.min(205,opensAbove ? above : below))+"px";
    }
    function openMenu(menu) {
      if (menu.button.disabled) return;
      if (openedMenu===menu) return;
      closeMenu();
      openedMenu=menu;
      menu.list.hidden=false;
      positionMenu(menu);
      menu.button.setAttribute("aria-expanded","true");
    }
    function setOptions(button,choices,value,onPick) {
      const menu=menus.get(button);
      menu.button.querySelector("[data-value]").textContent=choices.find(([id])=>id===value)?.[1] || choices[0][1];
      menu.list.replaceChildren(...choices.map(([id,label,optionLabel=label]) => {
        const option=document.createElement("button");
        option.type="button";
        option.className="ep-picker-option cursor-interaction";
        option.textContent=optionLabel;
        option.setAttribute("aria-pressed",String(id===value));
        option.addEventListener("click",()=>{
          closeMenu();
          onPick(id);
          menu.button.focus({preventScroll:true});
        });
        return option;
      }));
    }
    for (const menu of menus.values()) {
      menu.button.addEventListener("click",()=>{
        if (openedMenu===menu) closeMenu();
        else openMenu(menu);
      });
      menu.button.addEventListener("keydown",event=>{
        if (menu.button.disabled || (event.key!=="ArrowDown" && event.key!=="ArrowUp")) return;
        event.preventDefault();
        openMenu(menu);
        const options=[...menu.list.children];
        const selected=options.find(option=>option.getAttribute("aria-pressed")==="true");
        (selected || options[event.key==="ArrowDown" ? 0 : options.length-1])?.focus();
      });
      menu.list.addEventListener("keydown",event=>{
        if (!["ArrowDown","ArrowUp","Home","End"].includes(event.key)) return;
        const options=[...menu.list.children];
        const current=options.indexOf(event.target);
        if (current===-1) return;
        event.preventDefault();
        const next=event.key==="Home" ? 0 : event.key==="End" ? options.length-1 :
          (current+(event.key==="ArrowDown" ? 1 : -1)+options.length)%options.length;
        options[next].focus();
      });
    }
    function dismissOutside(target) {
      if (openedMenu && !openedMenu.button.contains(target) && !openedMenu.list.contains(target)) closeMenu();
    }
    root.addEventListener("pointerdown",event=>dismissOutside(event.target));
    following.addEventListener("focusout",event=>dismissOutside(event.relatedTarget));
    window.addEventListener("resize",()=>{if (openedMenu) positionMenu(openedMenu);},{signal:lifecycle.signal});
    return {setOptions,closeMenu};
  }

  const datePartLabels={day:"Jour",month:"Mois",year:"Année"};

  function mountDatePickers(row) {
    const date=row.dataset.readingDate;
    const context={start:" de début",finish:" de fin",release:" de sortie"}[date] || "";
    const group=row.querySelector(".ep-date-parts");
    for (const [part,label] of Object.entries(datePartLabels)) {
      const fragment=copy(".ep-date-picker-template");
      const button=fragment.querySelector("[data-picker]");
      const value=fragment.querySelector("[data-value]");
      const list=fragment.querySelector(".ep-picker-list");
      const prefix="ep-"+date+"-"+part;
      button.dataset.datePart=part;
      button.setAttribute("aria-label",label+context);
      button.setAttribute("aria-describedby",prefix+"-value");
      button.setAttribute("aria-controls",prefix+"-options");
      value.setAttribute("id",prefix+"-value");
      list.setAttribute("id",prefix+"-options");
      list.setAttribute("aria-label",label+context);
      group.append(fragment);
    }
  }

  function mountReadingDate(row,setOptions,{futureYears=0,onChange}={}) {
    const buttons=[...row.querySelectorAll("[data-picker]")];
    const feedback=row.querySelector("[data-date-feedback]");
    const months=["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
    const currentYear=new Date().getFullYear();
    const lastYear=currentYear+futureYears;
    const years=Array.from({length:lastYear-1899},(_,index)=>{
      const year=String(lastYear-index);
      return [year,year];
    });
    let date={day:"",month:"",year:""};
    let original;

    function monthLength() {
      return date.month ? new Date(Date.UTC(Number(date.year) || 2000,Number(date.month),0)).getUTCDate() : 31;
    }
    function render() {
      const parts={
        day:Array.from({length:monthLength()},(_,index)=>[String(index+1),String(index+1)]),
        month:months.map((name,index)=>[String(index+1),name]),
        year:years,
      };
      for (const button of buttons) {
        const part=button.dataset.datePart;
        setOptions(button,[["",datePartLabels[part],"Laisser vide"],...parts[part]],date[part],value=>{
          original=undefined;
          date[part]=value;
          const invalidDay=Number(date.day)>monthLength();
          if (invalidDay) date.day="";
          feedback.textContent=invalidDay ? "Le jour a été effacé car il n’existe pas pour ce mois et cette année." : "";
          feedback.hidden=!invalidDay;
          render();
          onChange?.();
          // Un choix de date compte comme un changement (alerte en quittant, pastille Enregistrer).
          row.dispatchEvent(new Event("change",{bubbles:true}));
        });
      }
      // Date encore vide (sortie, début, fin) : « À choisir » comme les autres cases, le reste en petit.
      {
        const none=!date.day && !date.month && !date.year;
        for (const button of buttons) {
          const part=button.dataset.datePart;
          button.toggleAttribute("data-empty",!date[part]);
          if (!date[part]) button.querySelector("[data-value]").textContent=part==="day" && none ? "À choisir" : datePartLabels[part].toLowerCase();
        }
      }
    }
    function set(value) {
      original=value;
      const iso=typeof value==="string" && value.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/);
      const source=iso ? {year:iso[1],month:iso[2],day:iso[3]} : value;
      date={day:"",month:"",year:""};
      if (source && !source.unknown) {
        for (const part of Object.keys(date)) {
          if (Number(source[part])>0) date[part]=String(Number(source[part]));
        }
      }
      feedback.textContent="";
      feedback.hidden=true;
      render();
    }
    function parts() {
      return original !== undefined ? original : Object.values(date).some(Boolean) ? {...date} : null;
    }

    return {set,parts,value:()=>({...date}),refresh:render};
  }

  function mountRating(following) {
    const controlGroup=following.querySelector(".ep-rating-controls");
    const group=following.querySelector("[data-rating-stars]");
    const status=following.querySelector("[data-rating-status]");
    const controls=[...following.querySelectorAll("[data-rating-step]")];
    const numbers=new Intl.NumberFormat("fr-FR");
    const stars=Array.from({length:5},(_,index)=>{
      const fragment=copy(".ep-rating-star-template");
      const star=fragment.querySelector("button");
      star.setAttribute("aria-label","Étoile "+(index+1)+" sur 5");
      group.append(fragment);
      return star;
    });
    let score=0;
    // Une note changée à la main compte comme un changement (alerte en quittant, pastille Enregistrer).
    const changed=()=>controlGroup.dispatchEvent(new Event("change",{bubbles:true}));

    function setScore(next) {
      score=Math.min(5,Math.max(0,next));
      stars.forEach((star,index)=>{
        const fill=score-index;
        const state=fill>=1 ? "full" : fill===0.5 ? "half" : "empty";
        star.dataset.fill=state;
        star.setAttribute("aria-pressed",String(fill>0 && fill<=1));
      });
      for (const control of controls) {
        const step=Number(control.dataset.ratingStep);
        control.setAttribute("aria-disabled",String(step<0 ? score===0 : score===5));
      }
      status.textContent=score ? " · "+numbers.format(score)+" sur 5" : " · sur 5";
    }

    for (const control of controls) {
      control.addEventListener("click",()=>{
        if (control.getAttribute("aria-disabled")==="true") return;
        setScore(score+Number(control.dataset.ratingStep));
        changed();
      });
    }
    stars.forEach((star,index)=>{
      star.addEventListener("click",event=>{
        const box=star.getBoundingClientRect();
        const half=event.detail>0 && event.clientX<box.left+(box.right-box.left)/2;
        const next=index+(half ? 0.5 : 1);
        setScore(next===score ? 0 : next);
        changed();
      });
    });
    controlGroup.addEventListener("keydown",event=>{
      const steps={ArrowRight:0.5,ArrowUp:0.5,ArrowLeft:-0.5,ArrowDown:-0.5};
      if (Object.hasOwn(steps,event.key)) setScore(score+steps[event.key]);
      else if (event.key==="End") setScore(5);
      else if (event.key==="Home" || event.key==="Delete") setScore(0);
      else return;
      event.preventDefault();
      changed();
      stars[Math.max(0,Math.ceil(score)-1)].focus({preventScroll:true});
    });

    return {
      set:value=>setScore(Number(value) || 0),
      value:()=>score || null,
    };
  }

  function mountReadingFields(following,{setOptions,closeMenu}) {
    const panel=following.querySelector("[data-reading-fields]");
    const conditionalFields=[...panel.querySelectorAll("[data-reading-for]")];
    const statusOptions=[...following.querySelectorAll('input[type="radio"]')];
    const progress=following.querySelector("[data-progress]");
    const unitButton=following.querySelector("[data-progress-unit]");
    const startDate=mountReadingDate(panel.querySelector('[data-reading-date="start"]'),setOptions);
    const finishDate=mountReadingDate(panel.querySelector('[data-reading-date="finish"]'),setOptions);
    // Crayon : « ✦ 5 jours de lecture ✦ » sous les dates, quand le début et la fin sont complets.
    const duration=document.createElement("p");
    duration.className="ep-reading-duration";
    duration.setAttribute("aria-live","polite");
    duration.hidden=true;
    panel.querySelector('[data-reading-date="finish"]').after(duration);
    function updateDuration() {
      const utc=({day,month,year})=>day && month && year ? Date.UTC(Number(year),Number(month)-1,Number(day)) : NaN;
      const days=Math.round((utc(finishDate.value())-utc(startDate.value()))/864e5)+1;
      duration.hidden=!(days>=1);
      if (duration.hidden) return;
      duration.innerHTML='<span aria-hidden="true">✦</span> '+new Intl.NumberFormat("fr-FR").format(days)+(days>1?" jours":" jour")+' de lecture <span aria-hidden="true">✦</span>';
    }
    panel.addEventListener("change",updateDuration);
    const rating=mountRating(following);
    const favorite=following.querySelector("[data-favorite]");
    const opinion=following.querySelector("[data-reading-opinion]");
    const mirror=following.querySelector("[data-opinion-mirror]");
    const spoilers=following.querySelector("[data-reading-spoilers]");
    const spoilerMirror=following.querySelector("[data-spoiler-mirror]");
    const resizeOpinion=()=>{mirror.textContent=opinion.value+" ";spoilerMirror.textContent=spoilers.value+" ";};
    opinion.addEventListener("input",resizeOpinion);
    spoilers.addEventListener("input",resizeOpinion);
    const units=[["page","Page"],["chapter","Chapitre"],["percent","Pourcentage"]];
    let unit="page";
    let progressByUnit={};
    let statusChosen=false;

    function selectUnit(nextUnit) {
      progressByUnit[unit]=progress.value;
      unit=nextUnit;
      progress.max=unit==="percent" ? "100" : "";
      progress.value=progressByUnit[unit] || "";
      setOptions(unitButton,units,unit,selectUnit);
    }

    function renderStatus() {
      panel.hidden=selectedStatus==="to-read";
      panel.dataset.readingStatus=selectedStatus;
      for (const field of conditionalFields) field.hidden=field.dataset.readingFor!==selectedStatus;
      for (const option of statusOptions) option.checked=option.value===selectedStatus;
    }
    for (const status of statusOptions) {
      status.addEventListener("click",()=>{statusChosen=true;});
      status.addEventListener("change",()=>{
        if (!status.checked) return;
        closeMenu();
        selectedStatus=status.value;
        statusChosen=true;
        renderStatus();
      });
    }
    renderStatus();

    function clear() {
      selectedStatus="to-read";
      statusChosen=false;
      renderStatus();
      progress.value="";
      setFinishedDetails({});
      progressByUnit={};
      selectUnit("page");
    }


    function setFinishedDetails(book) {
      startDate.set(book.readingStart);
      finishDate.set(book.readingEnd);
      updateDuration();
      rating.set(book.rating);
      favorite.checked=book.coupDeCoeur===true;
      const sheet=book.readingSheet;
      const parts=splitOpinion((typeof sheet==="string" ? sheet : sheet?.text) ?? book.readingOpinion ?? "");
      opinion.value=parts.avis;
      spoilers.value=parts.spoilers;
      resizeOpinion();
    }

    function values() {
      const completed=selectedStatus==="finished";
      const draftSpoilers=spoilers.value.trim();
      const draftOpinion=(opinion.value.trim()+(draftSpoilers ? "\n\n⚠️ Spoilers\n"+draftSpoilers : "")).trim();
      if (selectedStatus==="reading" && !progress.reportValidity()) return null;
      return {
        statusChosen,
        status:{"to-read":"À lire",reading:"En cours",finished:"Terminé"}[selectedStatus],
        ...(selectedStatus!=="to-read" ? {readingStart:startDate.parts()} : {}),
        ...(selectedStatus==="reading" && progress.value!=="" ? {readingPosition:{unit,value:Number(progress.value)}} : {}),
        ...(completed ? {
          readingEnd:finishDate.parts(),rating:rating.value(),coupDeCoeur:favorite.checked,
          ...(initialBook || draftOpinion ? {readingOpinion:draftOpinion} : {})
        } : {}),
      };
    }

    // Livre en cours, crayon : la date de début se modifie dans « Progression ».
    function setStart(book) {
      startDate.set(book.readingStart);
    }

    // Série de manga : la date de fin suit le dernier tome fini.
    function setFinish(value) {
      finishDate.set(value);
      updateDuration();
    }

    return {clear,values,setFinishedDetails,setStart,setFinish,refreshStart:()=>startDate.refresh()};
  }

  // L'avis garde ses spoilers à la fin, après une ligne « ⚠️ Spoilers ».
  function splitOpinion(text) {
    const lines=String(text || "").split("\n");
    const at=lines.findIndex(line=>/^\s*(?:\u26a0\ufe0f?|\u26a0\ufe0e)?\s*spoilers?\s*:?\s*$/iu.test(line));
    if (at<0) return {avis:String(text || "").trim(),spoilers:""};
    return {avis:lines.slice(0,at).join("\n").trim(),spoilers:lines.slice(at+1).join("\n").trim()};
  }

  const meta=globalThis.BookMetadata;
  const separateSeriesTitle=meta.separateTitle;
  const selectedCovers=new WeakSet();
  const coverAreas=new WeakMap();
  // Nom d'une série déjà là, comparé sans accents, apostrophes, tirets ni espaces.
  const compactName=value=>String(value || "").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g,"");
  function librarySeries(name) {
    const key=compactName(name);
    if (!key) return "";
    return (libraryBooks?.() || []).map(book=>String(book.saga || book.series || "").trim()).find(other=>other && compactName(other)===key) || "";
  }
  // Fichier avec sa propre couverture : ISBN lu dans le fichier (vide s'il n'en a pas),
  // et images devinées par la veille sans preuve d'être la même édition.
  const ownCovers=new WeakMap();
  const guessedCovers=new WeakMap();

  function loadedCover(url, request, cors=false) {
    return new Promise(resolve=>{
      if (request.aborted) return resolve(null);
      const img=new Image();
      const done=result=>{
        img.onload=img.onerror=null;
        request.removeEventListener("abort",stop);
        resolve(result);
      };
      const stop=()=>{done(null);img.removeAttribute("src");};
      request.addEventListener("abort",stop,{once:true});
      img.referrerPolicy="no-referrer";
      if (cors) img.crossOrigin="anonymous";
      img.onload=()=>done(img.naturalWidth>=40 && img.naturalHeight>=60 ? img : null);
      img.onerror=()=>done(null);
      img.src=url;
    });
  }
  // La couverture du fichier n'est remplacée que par une image de la même édition (même ISBN que le fichier).
  function trustedCovers(book,candidates) {
    if (!ownCovers.has(book)) return candidates;
    const own=ownCovers.get(book);
    if (!own || isbn(book.isbn)!==own) return [];
    const guessed=guessedCovers.get(book);
    return guessed ? candidates.filter(url=>!guessed.has(url)) : candidates;
  }
  async function improveCover(book,candidates,activeSignal=signal) {
    if (selectedCovers.has(book)) return;
    candidates=trustedCovers(book,candidates);
    const urls=[...new Set([book.coverData,...candidates].map(meta.coverUrl).filter(Boolean))].slice(0,6);
    if (!urls.length) return;
    const request=AbortSignal.any([activeSignal,AbortSignal.timeout(6000)]);
    const images=await Promise.all(urls.map(async url=>({url,img:await loadedCover(url,request)})));
    const best=images.filter(x=>x.img).sort((a,b)=>b.img.naturalWidth*b.img.naturalHeight-a.img.naturalWidth*a.img.naturalHeight)[0];
    if (!best || activeSignal.aborted || selectedCovers.has(book)) return;
    const area=best.img.naturalWidth*best.img.naturalHeight;
    if (area<=(coverAreas.get(book) || 0)) return;
    // Readable originals can also have actual blank scan margins removed. A CORS-inaccessible
    // image remains usable at full resolution by URL, including when the application comes back online.
    let chosen=best.url;
    const readable=await loadedCover(best.url,request,true);
    if (readable && typeof engine.trimCover==="function") {
      const ratio=Math.min(1,(engine.longEdge || 1800)/Math.max(readable.naturalWidth,readable.naturalHeight));
      const canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(readable.naturalWidth*ratio));
      canvas.height=Math.max(1,Math.round(readable.naturalHeight*ratio));
      try {
        canvas.getContext("2d").drawImage(readable,0,0,canvas.width,canvas.height);
        const trimmed=engine.trimCover(canvas);
        if (trimmed!==canvas) chosen=trimmed.toDataURL("image/jpeg",.95);
      } catch { /* The original remains available. */ }
    }
    if (!activeSignal.aborted && !selectedCovers.has(book) && area>(coverAreas.get(book) || 0)) {
      book.coverData=chosen;
      coverAreas.set(book,area);
    }
  }

  function seriesLine(book) {
    return sagaLine(book);
  }

  function drawBook(book,showSeries=false) {
    const fragment = copy(".ep-book-template");
    const image=fragment.querySelector("[data-book-cover]");
    const frame=fragment.querySelector(".ep-cover");
    fragment.querySelector("[data-cover-caption]").textContent=book.title;
    const cover=book.coverData;
    if (cover) {
      image.referrerPolicy="no-referrer";
      image.src=cover;
      image.hidden=false;
      for (const part of [".ep-cover-mark","[data-cover-caption]"]) frame.querySelector(part).hidden=true;
      image.addEventListener("error",()=>{
        image.hidden=true;
        for (const part of [".ep-cover-mark","[data-cover-caption]"]) frame.querySelector(part).hidden=false;
      },{once:true});
    }
    fragment.querySelector(".ep-book-name").textContent = book.title;
    fragment.querySelector(".ep-book-author").textContent = book.author;
    const series = fragment.querySelector(".ep-book-series");
    series.textContent = showSeries ? (book.spinOffOf ? "Spin-Off de "+book.spinOffOf : seriesLine(book)) : "";
    series.hidden = !series.textContent;
    return fragment;
  }

  function drawRecap(book) {
    const fragment=drawBook(book,true);
    fragment.querySelector(".ep-book-snapshot").classList.add("ep-book-recap");
    const info=fragment.querySelector(".ep-book-copy");
    const identity=document.createElement("span");
    identity.className="ep-book-identity";
    identity.append(...info.children);
    info.append(identity);

    const author=identity.querySelector(".ep-book-author");
    author.hidden=!book.author;
    if (book.author) author.prepend("Par ");
    if (book.pageCount) {
      const pagination=document.createElement("span");
      pagination.textContent=book.pageCount+" pages";
      identity.append(pagination);
    }

    const series=identity.querySelector(".ep-book-series");
    series.textContent=series.textContent.replace(/\bTome (?=\d+$)/i,"Tome\u00a0");
    if (book.genres?.length) info.append(tagGroup("Genres",book.genres,"genres"));
    if (book.subgenres?.length) info.append(tagGroup("Sous-genres",book.subgenres,"subgenres"));
    if (book.tropes?.length) info.append(tagGroup("Tropes",book.tropes,"tropes"));
    return fragment;
  }

  function tagGroup(label,values,kind) {
    const group=document.createElement("span");
    group.className="ep-tag-group";
    group.dataset.category=kind;
    const heading=document.createElement("span");
    heading.className="ep-tag-label";
    heading.textContent=label;
    const list=document.createElement("span");
    list.className="ep-tag-values";
    list.setAttribute("role","list");
    list.setAttribute("aria-label",label);
    for (const value of values) {
      const tag=document.createElement("span");
      tag.className="ep-tag";
      tag.setAttribute("role","listitem");
      tag.textContent=value;
      list.append(tag);
    }
    group.append(heading,list);
    return group;
  }



  const get=selector=>stage.querySelector(selector);
  let unsaved=false;
  const form=get(".ep-form");
  const paper=get(".ep-paper");
  const digital=get(".ep-digital");
  const following=get(".ep-following");
  const back=get(".ep-back");
  const paperBack=get("[data-add-paper-back]");
  const nav=get(".ep-top-nav");
  const actions=get("[data-add-nav-actions]");
  const legacyHeader=get(".ep-header");
  const decoration=get(".ep-tablet-decoration");
  const exit=get(".ep-close");
  const editToolbar=get(".ep-edit-toolbar");
  const editButton=get(".ep-edit-toggle");
  const editForm=get("#ep-book-editor");
  const editSummary=get("#ep-summary-editor");
  const editCover=get("[data-edit-cover]");
  const editCoverPreview=get("[data-edit-cover-preview]");
  const editCoverStatus=get("[data-edit-cover-status]");
  const nextBook=get("[data-next-book]");
  const summary=get(".ep-next-summary");
  const editFields=["title","author","series","volume","spinOffOf"].map(name=>editForm.elements.namedItem(name));
  const tags=mountBookTags(editForm.querySelector("[data-book-tags]"),bookTagOptions,refreshIcons);
  const cards=[...form.querySelectorAll("[data-book]")];
  const searchForm=get(".ep-paper-search");
  const query=get(".ep-search-input");
  const results=get(".ep-results");
  const empty=get("[data-empty]");
  const searchMessage=get("[data-scan-message]");
  const retrySearch=get("[data-retry-paper]");
  const moreSearch=get("[data-more-paper]");
  const startButtons=[...stage.querySelectorAll("[data-start-status]")];
  const addButton=get("[data-confirm-book]");
  const saveStatus=document.createElement("p");
  saveStatus.className="ep-message";
  saveStatus.setAttribute("role","status");
  addButton.after(saveStatus);
  const fileInput=get("[data-ep-document]");
  // Les sélecteurs mobiles n’attribuent pas tous un type MIME au CBZ et au CBR.
  if (navigator.maxTouchPoints>0) fileInput.removeAttribute("accept");
  const fileChoice=get("[data-ep-file-choice]");
  const fileLimit=get("[data-ep-file-limit]");
  const drop=get(".ep-drop");
  const importStatus=get("[data-ep-import-status]");
  const digitalPreview=get("[data-ep-digital-preview]");
  const recovery=get("[data-ep-recovery]");
  const manualTitle=get("[data-ep-manual-title]");
  const titleField=get("[data-ep-title-field]");
  const coverTools=get("[data-ep-cover-tools]");
  const pages=get("[data-ep-pages]");
  const pagesLabel=get("[data-ep-pages-label]");
  const coverModes=get("[data-ep-cover-modes]");
  const cropped=get("[data-ep-cropped]");
  const original=get("[data-ep-original]");
  const imageInput=get("[data-ep-image]");
  // Livre déjà dans la bibliothèque : la question devient l’avertissement, les liseuses laissent place à deux boutons.
  const readingQuestion=get("#ep-reading-question");
  const startStatuses=get(".ep-start-statuses");
  const twins=new WeakMap();
  const twinNote=document.createElement("div");
  twinNote.className="ep-twin";
  twinNote.hidden=true;
  twinNote.innerHTML=`<span class="ep-twin-state" data-twin-state></span>
    <div class="ep-twin-actions">
      <button type="button" class="ep-twin-button is-main cursor-interaction" data-twin-open>Voir sa fiche</button>
      <button type="button" class="ep-twin-button cursor-interaction" data-twin-replace>Remplacer le fichier</button>
      <button type="button" class="ep-twin-button is-other cursor-interaction" data-twin-other>C’est un autre livre</button>
    </div>
    <p class="ep-message" data-twin-message role="status" hidden></p>`;
  startStatuses.after(twinNote);
  // « Pas le bon fichier ? » : rouvre le choix de fichier sans quitter la page.
  const otherFile=document.createElement("p");
  otherFile.className="ep-other-file";
  otherFile.innerHTML=`Pas le bon fichier ? <button type="button" class="cursor-interaction">Choisir un autre fichier</button>`;
  twinNote.after(otherFile);
  otherFile.querySelector("button").addEventListener("click",()=>fileInput.click());
  const twinState=twinNote.querySelector("[data-twin-state]");
  const twinOpen=twinNote.querySelector("[data-twin-open]");
  const twinReplace=twinNote.querySelector("[data-twin-replace]");
  const twinMessage=twinNote.querySelector("[data-twin-message]");
  const twinOther=twinNote.querySelector("[data-twin-other]");
  const monthYear=(month,year)=>year ? (month ? new Intl.DateTimeFormat("fr",{month:"long"}).format(new Date(2000,Number(month)-1,1))+" " : "")+year : "";
  const stampMonth=time=>time ? new Intl.DateTimeFormat("fr",{month:"long",year:"numeric"}).format(new Date(time)) : "";
  function twinStateText(book) {
    if (book.status==="Terminé") {
      const end=book.readingEnd;
      const when=end?.year ? monthYear(end.month,end.year) : book.finishDateUnknown ? "" : stampMonth(book.finishedAt);
      return when ? "Lu en "+when : "Livre lu";
    }
    if (book.status==="En cours") {
      const start=book.readingStart;
      const when=start?.year ? monthYear(start.month,start.year) : "";
      return when ? "En cours depuis "+when : "En cours";
    }
    const added=stampMonth(book.addedAt);
    return added ? "Dans ta pile depuis "+added : "Dans ta pile à lire";
  }
  // Une fois le livre choisi, la question laisse place à « Voici ton livre ».
  const pageQuestion=get(".ep-question");
  const askedQuestion=pageQuestion.textContent;
  let linkQuestion="",audioQuestion="";
  // Fiche déjà là, sans fichier (maquettes F2 et page 6, choix C du 18 déc.) : on voit la fiche à relier, pas le fichier.
  const twinFiche=document.createElement("div");
  twinFiche.className="ep-twin-fiche";
  twinFiche.hidden=true;
  twinFiche.innerHTML='<span class="ep-twin-cover"></span><span class="ep-twin-copy"><span class="ep-twin-title"></span><span class="ep-twin-author"></span><span class="ep-twin-chip"></span></span>';
  readingQuestion.before(twinFiche);
  function drawTwinFiche(book) {
    const art=drawBook(book,false).querySelector(".ep-cover");
    twinFiche.querySelector(".ep-twin-cover").replaceChildren(...(art ? [art] : []));
    const tome=String(book.volume ?? "").trim();
    twinFiche.querySelector(".ep-twin-title").textContent=book.title || "";
    twinFiche.querySelector(".ep-twin-author").textContent=[book.author,tome && (book.saga || book.series) ? "Tome "+tome : ""].filter(Boolean).join(" · ");
    const status=book.status==="Terminé" ? "Lu" : book.status==="En cours" ? "En cours" : "À lire";
    twinFiche.querySelector(".ep-twin-chip").textContent=status+" · sans fichier";
  }
  function drawTwin() {
    pageQuestion.textContent=digitalBook ? "Voici ton livre" : audioQuestion || linkQuestion || manga?.question() || askedQuestion;
    const twin=digitalBook && twins.get(digitalBook);
    twinNote.hidden=!twin;
    startStatuses.hidden=Boolean(twin);
    readingQuestion.textContent=twin ? "Ce livre est déjà dans ta bibliothèque" : "Où en es-tu dans ta lecture\u00a0?";
    // Livre ajouté « Sans fichier » : le fichier se relie à sa fiche (ses dates, sa note et ses notes restent).
    const bare=Boolean(twin) && !twin.sameFile && !twin.book.fileFingerprint && !twin.book.archive?.id && !twin.book.hasDocument;
    stage.toggleAttribute("data-twin-bare",bare);
    twinFiche.hidden=!bare;
    if (!twin) return;
    const tome=String(twin.book.volume ?? "").trim();
    twinState.textContent="✦ "+(tome ? "Tome "+tome+" · " : "")+twinStateText(twin.book)+" ✦";
    twinReplace.hidden=twin.sameFile || !replaceTwinFile;
    twinReplace.textContent=bare ? "Relier le fichier à cette fiche" : "Remplacer le fichier";
    if (bare) {
      drawTwinFiche(twin.book);
      pageQuestion.textContent="Ce livre est déjà dans ta bibliothèque";
      const name=digitalBook.file?.name || "";
      readingQuestion.textContent=(name ? "Le fichier choisi «\u00a0"+name+"\u00a0» sera relié à cette fiche." : "Le fichier choisi sera relié à cette fiche.")+" Ta lecture, tes dates et ta note restent.";
    }
    twinOther.hidden=twin.sameFile || Boolean(linkTo);
    // Venue de la fiche, ou fiche sans fichier : « Relier » est le bouton principal (la croix ramène à la fiche).
    twinOpen.hidden=!openTwin || Boolean(linkTo) || bare;
    twinReplace.classList.toggle("is-main",Boolean(linkTo) || bare);
    twinMessage.hidden=true;
  }
  twinOpen.addEventListener("click",()=>{
    const twin=digitalBook && twins.get(digitalBook);
    if (twin) openTwin?.(twin.book);
  });
  twinOther.addEventListener("click",()=>{
    const imported=digitalBook;
    if (!imported || !twins.has(imported)) return;
    imported.distinct=true;
    twins.delete(imported);
    drawTwin();
  });
  twinReplace.addEventListener("click",async()=>{
    const imported=digitalBook;
    const twin=imported && twins.get(imported);
    if (!twin || !replaceTwinFile) return;
    twinOpen.disabled=twinReplace.disabled=true;
    const label=twinReplace.textContent;
    twinReplace.textContent=label.startsWith("Relier") ? "Je relie le fichier…" : "Remplacement…";
    twinMessage.hidden=true;
    try {
      await replaceTwinFile(twin.book,imported.file,imported.format);
    } catch (error) {
      if (digitalBook!==imported) return;
      twinMessage.textContent=error?.message || "Le fichier n’a pas pu être remplacé.";
      twinMessage.hidden=false;
      twinOpen.disabled=twinReplace.disabled=false;
      twinReplace.textContent=label;
    }
  });
  const signal=lifecycle.signal;
  const mangaImports=new WeakSet();
  const pendingMetadata=new WeakMap();
  const editedSummaries=new WeakSet();
  const completedMetadata=new WeakSet();
  const editedFields=new WeakMap();
  const analysisIssue=new WeakMap();
  const ebookSamples=new WeakMap();
  const lookupStatus=get("[data-book-lookup]");
  const retryAnalysis=document.createElement("button");
  retryAnalysis.type="button";
  retryAnalysis.textContent="Relancer la recherche";
  retryAnalysis.className="ep-access";
  retryAnalysis.hidden=true;
  // Le message de recherche et son bouton restent ensemble ; livre à lire avec onglets : une seule fois, au-dessus des onglets.
  const analysisNote=document.createElement("div");
  analysisNote.className="ep-analysis-note";
  const analysisHome=document.createComment("message de recherche");
  lookupStatus.before(analysisHome);
  analysisHome.after(analysisNote);
  analysisNote.append(lookupStatus,retryAnalysis);
  retryAnalysis.addEventListener("click",async()=>{
    const book=currentBook;
    retryAnalysis.hidden=true;
    if (manga?.owns(book)) {manga.retry(book);return;}
    const module=await analysisModule;
    if (signal.aborted || currentBook!==book) return;
    module.forgetAnalysis(book);
    pendingMetadata.delete(book);
    completedMetadata.delete(book);
    analysisIssue.delete(book);
    const ready=prepareMetadata(book);
    renderBook(book);
    if (selectedStatus==="to-read" && promesseForm) pendingPromesse=promesseForm.retry(book,ready);
  });
  for (const field of editFields) field.addEventListener("input",()=>{
    if (!currentBook) return;
    if (!editedFields.has(currentBook)) editedFields.set(currentBook,new Set());
    editedFields.get(currentBook).add(field.name);
  });
  const editedTags=new WeakMap();
  const normTag=value=>String(value).normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
  const tropeNames=["Slow burn","Enemies to lovers","Friends to lovers","Found family","Fake dating","Forced proximity","Second chance","Grumpy / Sunshine","Forbidden love","Only one bed","Marriage of convenience","Love triangle","Touch her and die","Secret identity","Rivals to lovers","Brother’s best friend","Opposites attract","Who did this to you"];
  const aliases=new Map(Object.entries({"proximite forcee":"Forced proximity","faux couple":"Fake dating","famille choisie":"Found family","seconde chance":"Second chance","amour interdit":"Forbidden love","triangle amoureux":"Love triangle","mariage de convenance":"Marriage of convenience","un seul lit":"Only one bed","science fiction":"Science-fiction","historical fiction":"Fiction historique","contemporary romance":"Romance contemporaine","cozy mystery":"Cozy mystery"}));
  function classify(book,data,prefer=false) {
    const fields=["genres","subgenres","tropes"];
    const indexes=fields.map(name=>new Map([...(name==="tropes" ? tropeNames : []),...bookTagOptions[name]].map(label=>[normTag(label),label])));
    const result=Object.fromEntries(fields.map(name=>[name,new Map()]));
    function add(name,label) {
      if (typeof label==="string" && label.trim()) result[name].set(normTag(label),label.trim());
    }
    function subject(label) {
      const key=normTag(aliases.get(normTag(label)) || label);
      // An explicit trope can also be present in the historical subgenre index.
      for (const i of [2,0,1]) if (indexes[i].has(key)) { add(fields[i],indexes[i].get(key)); return true; }
      return false;
    }
    for (const name of fields) {
      const values=prefer ? [...(data[name] || []),...(book[name] || [])] : [...(book[name] || []),...(data[name] || [])];
      for (const label of values) {
        if (typeof label!=="string" || /^(?:books?|livres?|fiction|literature|littérature|juvenile fiction|young adult fiction|general|non classé|inconnu)$/i.test(label.trim())) continue;
        const canonical=aliases.get(normTag(label)) || label;
        const k=normTag(canonical);
        if (indexes[2].has(k)) add("tropes",indexes[2].get(k));
        else if (name==="genres" && subject(canonical)) continue;
        else if (name==="genres" && label.includes("/")) label.split(/\s*\/\s*/).forEach(subject);
        else if (name!=="genres" || prefer || ["romance","manga","bande dessinee"].includes(k) || indexes[0].has(k)) add(name,canonical);
      }
    }
    for (const label of [...(book.subjects || []),...(data.subjects || [])]) {
      if (typeof label==="string" && !subject(label)) label.split(/[/;,>|]/).forEach(subject);
    }
    // Ce qu'elle a supprimé des propositions (Réglages › Genres et tropes) n'est pas ajouté tout seul ; ce que la fiche avait déjà reste.
    for (const name of fields) if (!editedTags.get(book)?.has(name)) {
      const had=new Set((book[name] || []).map(normTag));
      book[name]=[...result[name].values()].filter(label=>had.has(normTag(label)) || !bookTagOptions.isHidden?.(name,label));
    }
  }

  digital.id="ep-fiche-numerique";
  paper.id="ep-fiche-papier";
  for (const card of cards) card.setAttribute("aria-controls",card.dataset.book==="digital" ? digital.id : paper.id);
  for (const date of following.querySelectorAll("[data-reading-date]")) mountDatePickers(date);
  // Crayon d'un livre en cours : l'onglet « En bref » réunit, comme celui de la fiche, la sortie, les pages,
  // le côté sombre, le piment et l'univers (époque, ambiance), tous modifiables.
  const briefBox=document.createElement("div");
  briefBox.className="ep-brief-extras";
  briefBox.innerHTML='<div class="ep-brief-tile ep-brief-dark"><span class="ep-brief-label" id="ep-dark-label">Côté sombre</span>'
    +'<span class="ep-brief-art" aria-hidden="true">'+"<svg viewBox=\"0 0 32 32\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M20 6a10 10 0 1 0 6.5 15.5A8 8 0 0 1 20 6z\"/><path d=\"M24 9l.6 1.2 1.2.6-1.2.6-.6 1.2-.6-1.2-1.2-.6 1.2-.6z\"/><path d=\"M27 15l.4.8.8.4-.8.4-.4.8-.4-.8-.8-.4.8-.4z\"/></svg>"+'</span><span class="ep-brief-text" data-dark-name></span><span class="ep-brief-dark-control" role="group" aria-labelledby="ep-dark-label"></span></div>'
    +'<div class="ep-brief-tile ep-brief-spice"><span class="ep-brief-label" id="ep-spice-label">Ça chauffe</span>'
    +'<span class="ep-brief-art ep-brief-piment" aria-hidden="true">'+"<svg viewBox=\"0 0 32 32\" aria-hidden=\"true\"><path d=\"M16 9c0-2.5 1.8-4 4-4\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\"/><path class=\"piment-body\" d=\"M10.5 11.5c3.5-2.6 9-2.1 11 1.4 2.5 4.2-.7 12-7.5 16.9-1.4 1-3.2 0-2.8-1.6.9-4.6-.7-8.1-2.8-10.9-1.4-1.9-.4-4.6 2.1-5.8z\" stroke=\"currentColor\" stroke-width=\"1.3\" stroke-linejoin=\"round\"/></svg>"+'</span>'
    +'<span class="ep-brief-text" data-spice-name></span><span class="ep-brief-dots" role="group" aria-labelledby="ep-spice-label"></span></div>'
    +'<div class="ep-brief-tile ep-brief-wide"><span class="ep-brief-label">✦ L’univers ✦</span>'
    +'<label class="ep-brief-field"><span>Époque</span><input type="text" data-brief-epoque autocomplete="off" placeholder="Monde imaginaire, Régence, de nos jours…"></label>'
    +'<label class="ep-brief-field"><span>Ambiance</span><textarea rows="2" data-brief-ambiance placeholder="En quelques mots…"></textarea></label></div>';
  following.querySelector("[data-edition-section]").append(briefBox);
  const pickers=mountPickers(following,form);
  const folderPicker=mountBookFolders({host:stage, ...folderOptions, initialFolder, signal,
    triggerClass:"ep-icon-button cursor-interaction"});
  const readingFields=mountReadingFields(following,pickers);
  // L'édition : date de sortie et nombre de pages d'un livre lu ou en cours.
  // Pour un livre de la pile, « Mes repères de lecture » les montre déjà : la section se cache.
  // Chaque saisie est écrite tout de suite dans le livre, comme dans « Mes repères de lecture » :
  // les deux endroits restent d'accord quand on change de statut.
  const edition=(()=>{
    const section=following.querySelector("[data-edition-section]");
    const pagesInput=following.querySelector("[data-edition-pages-input]");
    const mark=name=>{
      if (!currentBook) return false;
      if (!editedFields.has(currentBook)) editedFields.set(currentBook,new Set());
      editedFields.get(currentBook).add(name);
      unsaved=true;
      return true;
    };
    const release=mountReadingDate(following.querySelector('[data-reading-date="release"]'),pickers.setOptions,{futureYears:3,onChange(){
      if (!mark("publicationDate")) return;
      const parts=release.parts() || {};
      const pad=value=>String(Number(value)).padStart(2,"0");
      currentBook.publicationDate=Number(parts.year)>0
        ? [parts.year,Number(parts.month)>0 ? pad(parts.month) : "",Number(parts.month)>0 && Number(parts.day)>0 ? pad(parts.day) : ""].filter(Boolean).join("-")
        : "";
      // « Mes repères de lecture » garde sa propre copie de la date : elle suit la même valeur.
      currentBook.publicationDateParts={jour:Number(parts.day)||0,mois:Number(parts.month)||0,annee:Number(parts.year)||0};
    }});
    pagesInput.addEventListener("input",()=>{
      if (!mark("pageCount")) return;
      const pages=Number(pagesInput.value);
      currentBook.pageCount=Number.isInteger(pages) && pages>0 ? pages : null;
      // La fiche lit d'abord les pages de « Ce qu'il me promet » : les deux restent identiques.
      if (currentBook.promesse && typeof currentBook.promesse==="object") currentBook.promesse={...currentBook.promesse,pages:currentBook.pageCount};
    });
    const statusInputs=[...following.querySelectorAll('input[name="ep-statut-lecture"]')];
    const syncStatus=()=>{
      const wasHidden=section.hidden;
      // Livre à lire : la section n'apparaît que dans le crayon, pour les cases de « En bref ».
      section.hidden=(statusInputs.find(input=>input.checked)?.value || "to-read")==="to-read" && !stage.hasAttribute("data-crayon");
      if (wasHidden && !section.hidden && currentBook) show(currentBook);
    };
    for (const input of statusInputs) input.addEventListener("change",syncStatus);
    function show(book) {
      const date=String(book.publicationDate || "").match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/);
      release.set(date ? {year:date[1],month:date[2] || "",day:date[3] || ""} : null);
      // Le nombre de pages du livre passe avant celui de « Ce qu'il me promet », comme dans la fiche.
      const pages=Number(book.pageCount || book.promesse?.pages);
      pagesInput.value=Number.isInteger(pages) && pages>0 ? String(pages) : "";
      showBrief(book);
      syncStatus();
    }
    // Les cases « Côté sombre », « Ça chauffe » et « L'univers » de l'onglet « En bref ».
    const darkNames=["Doux","Tendre","Nuancé","Sombre","Dark"];
    const spiceNames=["Pas de spice","Une étincelle","Tiède","Ça chauffe","Brûlant","Incendie"];
    const darkName=briefBox.querySelector("[data-dark-name]");
    const darkControl=briefBox.querySelector(".ep-brief-dark-control");
    const moonArt='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6a10 10 0 1 0 6.5 15.5A8 8 0 0 1 20 6z"/></svg>';
    let shownDark=null;
    // Côté sombre : cinq petites lunes sous le nom ; toucher la dernière allumée l'éteint, comme pour le piment.
    const darkSteps=darkNames.map((name,index)=>{
      const step=document.createElement("button");
      step.type="button";
      step.className="ep-brief-moon cursor-interaction";
      step.innerHTML=moonArt;
      step.setAttribute("aria-label",name);
      step.addEventListener("click",()=>{
        const level=(Number(shownDark) || 0)===index+1 ? index : index+1;
        setPromise("noirceur",level || null);
        paintDark(level || null);
        darkControl.dispatchEvent(new Event("change",{bubbles:true}));
      });
      darkControl.append(step);
      return step;
    });
    function paintDark(value){
      const level=Number(value)>=1 && Number(value)<=5 ? Number(value) : null;
      shownDark=level;
      darkName.textContent=level===null ? emptyName() : darkNames[level-1];
      darkName.toggleAttribute("data-empty",level===null);
      darkSteps.forEach((step,index)=>step.setAttribute("aria-pressed",String(level!==null && index<level)));
    }
    const spiceName=briefBox.querySelector("[data-spice-name]");
    const dots=briefBox.querySelector(".ep-brief-dots");
    const epoque=briefBox.querySelector("[data-brief-epoque]");
    const ambiance=briefBox.querySelector("[data-brief-ambiance]");
    const setPromise=(name,value)=>{
      if (!mark(name)) return;
      // Livre à lire : la valeur rejoint « Ce qu'il me promet », enregistré avec le livre.
      if (selectedStatus==="to-read") {promesseForm?.setMood?.(name,value);promiseMood={...promiseMood,[name]:value};return;}
      currentBook.promesse={...(currentBook.promesse && typeof currentBook.promesse==="object" ? currentBook.promesse : {}),[name]:value};
    };
    let shownSpice=null;
    const spiceDots=Array.from({length:5},(_,index)=>{
      const dot=document.createElement("button");
      dot.type="button";
      dot.className="ep-brief-dot cursor-interaction";
      dot.setAttribute("aria-label","Piment "+(index+1)+" sur 5");
      dot.addEventListener("click",()=>{
        const current=Number(shownSpice) || 0;
        const next=current===index+1 ? index : index+1;
        setPromise("spice",next);
        paintSpice(next);
        dot.dispatchEvent(new Event("change",{bubbles:true}));
      });
      dots.append(dot);
      return dot;
    });
    function paintSpice(value){
      const level=Number.isInteger(value) ? value : null;
      shownSpice=level;
      spiceName.textContent=level===null ? emptyName() : spiceNames[level];
      spiceName.toggleAttribute("data-empty",level===null);
      spiceDots.forEach((dot,index)=>dot.setAttribute("aria-pressed",String(level!==null && index<level)));
    }

    // Livre à lire : ce que « Ce qu'il me promet » contient déjà (trouvé par la recherche ou réglé ici).
    let promiseMood=null;
    function showBrief(book){
      const promesse=selectedStatus==="to-read" && promiseMood ? promiseMood : book.promesse;
      paintDark(promesse?.noirceur);
      const spice=Number(promesse?.spice);
      paintSpice(Number.isInteger(spice) && spice>=0 && spice<=5 && promesse?.spice!=null ? spice : null);
      epoque.value=book.epoque || "";
      ambiance.value=book.ambiance || "";
    }
    epoque.addEventListener("input",()=>{if(mark("epoque"))currentBook.epoque=epoque.value.trim();});
    ambiance.addEventListener("input",()=>{if(mark("ambiance"))currentBook.ambiance=ambiance.value.trim();});
    // « À choisir » quand rien n'est encore réglé, comme sur la fiche.
    function emptyName(){return "À choisir";}
    // Livre à lire : les cases suivent les valeurs de « Ce qu'il me promet » (celles du livre ou trouvées par l'analyse).
    function mood({noirceur,spice}){
      promiseMood={noirceur,spice};
      if (selectedStatus!=="to-read") return;
      paintDark(noirceur);
      const level=Number(spice);
      paintSpice(spice!=null && Number.isInteger(level) && level>=0 && level<=5 ? level : null);
    }
    syncStatus();
    return {show,sync:syncStatus,mood};
  })();
  // « Ce qu'il me promet » : seulement pour un livre de la pile, pré-rempli par l'app
  const promesseSection=following.querySelector("[data-promesse]");
  let promesseForm=null;
  let pendingPromesse;
  function syncPromesse() {
    if (!promesseForm) return;
    // Une série de manga n'a pas d'onglet Promesse.
    if (manga?.owns(currentBook)) {promesseForm.setVisible(false);return;}
    const pile=selectedStatus==="to-read";
    promesseForm.setVisible(pile);
    if (pile && currentBook) pendingPromesse=promesseForm.prefill(currentBook,prepareMetadata(currentBook));
  }
  const analysisModule=import("./promesse-form.js?v=voix-1");
  // Vocabulaire de l'analyse : ses propres étiquettes (les plus utilisées d'abord), puis celles de l'app, sans doublons.
  {
    const id=value=>normTag(value).replace(/\s+(?:x|\/|&)\s+/g," x ");
    const merge=(...lists)=>{const seen=new Map();for(const value of lists.flat())if(typeof value==="string"&&value.trim()&&!seen.has(id(value)))seen.set(id(value),value.trim());return [...seen.values()];};
    const ranked=field=>bookTagOptions.ranked?.(field) || bookTagOptions.used?.(field) || [];
    const shown=(field,labels)=>bookTagOptions.visible?.(field,labels) || labels;
    analysisModule.then(module=>module.setVocabulary?.({
      genres:merge(ranked("genres"),bookTagOptions.genres),
      subgenres:merge(ranked("subgenres"),bookTagOptions.subgenres),
      tropes:shown("tropes",merge(ranked("tropes"),tropeNames)),
      exemples:bookTagOptions.examples?.() || [],
    })).catch(()=>{});
  }
  const formReady=analysisModule.then(module=>{
    if (signal.aborted) return;
    promesseForm=module.mountPromesse(promesseSection,{signal,moodElsewhere:true,onMood:mood=>edition.mood(mood),onPages(book,pages) {
      if (book!==currentBook || editedFields.get(book)?.has('pageCount') || !Number.isInteger(pages) || pages<1) return;
      book.pageCount ||= pages;
      if (!palHost.hidden) palIdentity.update(book);
    }});
    syncPromesse();
  }).catch(()=>{promesseSection.hidden=true;});
  for (const option of following.querySelectorAll('input[name="ep-statut-lecture"]')) option.addEventListener("change",()=>{syncPromesse();if(stage.dataset.step==='next')showStep('next',false)});
  let lastStep="";
  let currentBook;
  let tomeEditor;
  let origin;
  let originScroll=0;
  let editCoverCanvas;
  let editCoverVersion=0;
  let editCoverBusy=false;
  let editSummaryChanged=false;
  let digitalBook;
  let documentVersion=0;
  let documentLookup;
  let importLookupPending=false;
  let coverVersion=0;
  let pdfTask;
  let renderTask;
  let pdfDocument;
  let sourceCanvas;
  let trimmedCanvas;
  let searchTimer;
  let searchRequest;
  let searchPage=0;
  let retryPage=1;

  const isbn=value=>{
    const code=(value || "").replace(/[\s-]/g,"").toUpperCase();
    if (!/^\d{9}[\dX]$/.test(code)) return code;
    const base="978"+code.slice(0,9);
    return base+(10-[...base].reduce((sum,digit,index)=>sum+Number(digit)*(index%2 ? 3 : 1),0)%10)%10;
  };

  const palHost=document.createElement('section');
  palHost.hidden=true;
  palHost.setAttribute('aria-label','Informations du livre à ajouter dans ma PAL');
  nextBook.before(palHost);
  const palTitle=document.createElement('h2');
  palTitle.className='pal-nav-title';
  palTitle.textContent='Ajouter dans ma PAL';
  actions.before(palTitle);
  const palIdentity=mountPalIdentity(palHost,{
    tagOptions:bookTagOptions,signal,
    coverOf:book=>drawBook(book,true).querySelector('.ep-cover'),
    editCover:()=>manga?.owns(currentBook) ? manga.pickCover() : chooseEditionCover(),
    change(book,name,value){
      if(stage.dataset.step==='next')unsaved=true;
      const edits=['genres','subgenres','tropes'].includes(name)?editedTags:editedFields;
      if(!edits.has(book))edits.set(book,new Set());
      edits.get(book).add(name);
      book[name]=value;
      // La saga trouvée par l’app est rangée dans « saga » : le nom tapé la remplace, sinon l’ancien revenait.
      if(name==='series')book.saga=value;
    }
  });
  // Crayon (et ajout d'un livre en cours) : comme la fiche, Genre, Sous-genres et Tropes dans un même cadre.
  const genreButton=palHost.querySelector('[data-champ="genre"]');
  const genreHome=genreButton?.parentElement;
  const subgenresBox=palHost.querySelector('.collection[data-champ="subgenres"]');
  const tropesBox=palHost.querySelector('.collection[data-champ="tropes"]');
  const genreFrame=document.createElement('div');
  genreFrame.className='collection-groupe';
  const genreRow=document.createElement('div');
  genreRow.className='collection collection-genre';
  if (subgenresBox) {
    const label=subgenresBox.querySelector('.libelle-groupe').cloneNode(true);
    label.lastChild.textContent='Genre';
    genreRow.append(label);
  }
  // Toucher la ligne entière ouvre le choix du genre, comme pour les deux autres lignes.
  // Manga et webtoon : la ligne porte les sceaux, et toucher un sceau ne doit pas ouvrir le choix du genre.
  genreRow.addEventListener('click',event=>{if(!stage.hasAttribute('data-manga-form') && !genreButton.contains(event.target))genreButton.click();});
  function groupGenres(grouped){
    if (!genreButton || !subgenresBox || !tropesBox) return;
    if (grouped && !genreFrame.isConnected) {
      subgenresBox.before(genreFrame);
      genreRow.append(genreButton);
      genreFrame.append(genreRow,subgenresBox,tropesBox);
    } else if (!grouped && genreFrame.isConnected) {
      genreHome.append(genreButton);
      genreFrame.after(subgenresBox,tropesBox);
      genreFrame.remove();
    }
  }
  // « Je l'écoute dans une autre appli » (choix de la lectrice, 1er janvier 2027) : sa propre carte, sous les genres et les tropes,
  // pour un roman ajouté sans fichier. Une autre fiche repart toujours d'un interrupteur éteint.
  let heardBook=null,heardMinutes=0;
  const heardLine=globalThis.ElpEcouteAilleurs?.toggleRow('ec-line','Je l’écoute dans une autre appli',false);
  heardLine?.addEventListener('click',()=>{
    heardBook=heardBook===currentBook ? null : currentBook;
    heardMinutes=0;
    heardLine.setAttribute('aria-checked',String(heardBook===currentBook));
    // Déjà lu : sa fiche n'aura plus de crayon, l'app demande donc tout de suite combien de temps il dure.
    if (heardBook && selectedStatus==='finished' && globalThis.ElpVolet) globalThis.ElpEcouteAilleurs.openNote({sheet:globalThis.ElpVolet,book:{},
      askLength:listening=>{if (listening) heardMinutes=listening.minutes;heardLine.focus({preventScroll:true});}});
  });
  function syncHeardLine(shown,finished){
    if (!heardLine) return;
    if (genreFrame.isConnected && genreFrame.nextElementSibling!==heardLine) genreFrame.after(heardLine);
    heardLine.hidden=!shown || !genreFrame.isConnected || Boolean(currentBook?.audio);
    heardLine.querySelector('span').textContent=finished ? 'Je l’ai écouté ailleurs' : 'Je l’écoute dans une autre appli';
    heardLine.setAttribute('aria-checked',String(Boolean(currentBook) && heardBook===currentBook));
  }
  const summaryFrame=get('.ep-pal-summary');
  const summaryToggle=get('#ep-pal-summary-toggle');
  const summaryCopy=get('#ep-pal-summary-copy');
  const summaryPanel=get('#ep-pal-summary-panel');
  let summaryBook=null;
  const autoSizeSummary=CSS.supports('field-sizing','content');
  function resizeSummary() {
    if (autoSizeSummary || !summaryCopy.getClientRects().length) return;
    summaryCopy.style.height='auto';
    summaryCopy.style.height=summaryCopy.scrollHeight+'px';
  }
  if (!autoSizeSummary) {
    let width;
    const watcher=new ResizeObserver(([entry])=>{
      if (width===entry.contentRect.width) return;
      width=entry.contentRect.width;
      resizeSummary();
    });
    watcher.observe(summaryCopy);
    signal.addEventListener('abort',()=>watcher.disconnect(),{once:true});
  }
  summaryToggle.addEventListener('click',()=>{
    summaryPanel.inert=!summaryPanel.inert;
    summaryToggle.setAttribute('aria-expanded',String(!summaryPanel.inert));
  });
  summaryCopy.addEventListener('input',()=>{
    if (!currentBook) return;
    currentBook.summary=summaryCopy.value.trim();
    resizeSummary();
    summaryCopy.toggleAttribute('data-empty', !currentBook.summary);
    currentBook.summarySource='manual';
    editedSummaries.add(currentBook);
  });
  function updatePalSummary(book){
    if (!book) return;
    if (summaryBook!==book){
      summaryBook=book;
      summaryPanel.inert=false;
      summaryToggle.setAttribute('aria-expanded','true');
    } else if (document.activeElement===summaryCopy && editedSummaries.has(book)) return;
    const value=book.summary || '';
    if (summaryCopy.value!==value) summaryCopy.value=value;
    resizeSummary();
    summaryCopy.toggleAttribute('data-empty', !value.trim());
  }
  const journalHost=document.createElement('section');
  summaryFrame.after(journalHost);
  // Crayon d'un livre en cours : « Commencé le » en haut de « Progression », modifiable.
  const progressStart=document.createElement('div');
  progressStart.className='ep-progress-start';
  progressStart.hidden=true;
  journalHost.before(progressStart);
  const startField=following.querySelector('[data-reading-date="start"]');
  const startHome=document.createComment('début de lecture');
  startField.before(startHome);
  const startLabel=startField.querySelector('.ep-field-label');
  const startCaption=startLabel.textContent;
  const journal=mountReadingJournal(journalHost);
  const confirmZone=addButton.closest('.ep-confirm-zone');
  const confirmAnchor=document.createComment('confirmation');
  confirmZone.before(confirmAnchor);
  const defaultIcon=addButton.querySelector('img').getAttribute('src');
  function syncPal(){
    const isPal=stage.dataset.step==='next' && selectedStatus==='to-read';
    const inProgress=stage.dataset.step==='next' && selectedStatus==='reading';
    const finished=stage.dataset.step==='next' && selectedStatus==='finished';
    const useBookHeader=isPal||inProgress||finished;
    stage.toggleAttribute('data-finished',finished);
    get('[data-reading-section-title]').textContent=finished?'Mes dates de lecture':'Statut de lecture';
    stage.toggleAttribute('data-pal',useBookHeader);
    stage.toggleAttribute('data-in-progress',inProgress);
    journalHost.hidden=!inProgress||!editForm.hidden;
    if(!journalHost.hidden && currentBook)journal.open(currentBook);
    // « Remplir ma fin de lecture » : un livre déjà lu reprend le parcours Fin de lecture puis l’histoire du tome.
    const editing=initialBook && !finishing;
    stage.toggleAttribute('data-editing',Boolean(editing));
    // Le crayon et l'ajout d'un livre (à lire, en cours ou lu) partagent la même présentation (onglets, « En bref », genres réunis).
    stage.toggleAttribute('data-crayon',Boolean(editing) || useBookHeader);
    // Livre à lire : Sortie et Pages sont des cases d'« En bref », sans le cadre « Mes repères de lecture ».
    stage.toggleAttribute('data-brief-cases',isPal);
    // La priorité passe dans l'en-tête, à côté de la couverture, dans un petit cadre comme sur la fiche.
    {
      const priority=palHost.querySelector('.repere-priorite');
      const infos=palHost.querySelector('.texte-infos');
      if (priority && infos) {
        let head=palHost.querySelector('.ep-head-priority');
        if (stage.hasAttribute('data-brief-cases')) {
          if (!head) {head=document.createElement('div');head.className='ep-head-priority';infos.append(head);}
          if (priority.parentElement!==head) head.append(priority);
          const label=priority.querySelector('.intitule-sortie');
          if (label) {label.dataset.full ||= label.textContent; label.textContent='Priorité';}
        } else if (head && priority.parentElement===head) {
          palHost.querySelector('.reperes-champs .bloc-parution')?.after(priority);
          const label=priority.querySelector('.intitule-sortie');
          if (label?.dataset.full) label.textContent=label.dataset.full;
          head.remove();
        }
      }
    }
    groupGenres(stage.hasAttribute('data-crayon'));
    syncHeardLine(useBookHeader && !initialBook && lastStep==='paper' && !isMangaBook(currentBook),finished);
    edition.sync();
    palTitle.textContent=editing?'Modifier ma fiche':inProgress?'Ma lecture en cours':finished?'Fin de lecture':'Ajouter dans ma PAL';
    const caption=addButton.querySelector('.collection-submit');
    // Manga lu : pas de petit livre « Précédemment… » (choix de la lectrice, 15 déc.) : le bouton enregistre directement.
    const noRecap=finished && isMangaBook(currentBook);
    caption.lastChild.textContent=editing?'Enregistrer les modifications':inProgress?'Ajouter à mes lectures en cours':noRecap?'Ajouter à mes livres lus':finished?'Suivant':'Ajouter à ma PAL';
    caption.querySelector('img').hidden=finished && !editing && !noRecap;
    if(finished){
      get('.ep-status-section').after(addButton.closest('.ep-confirm-zone'));
      caption.querySelector('img').src='./art/add-book/lu.png';

    } else {
      confirmAnchor.after(confirmZone);
      caption.querySelector('img').src=defaultIcon;
    }
    palHost.setAttribute('aria-label','Informations du livre');
    palHost.querySelector('.reperes').hidden=inProgress||finished;

    folderPicker.trigger.hidden=!useBookHeader;
    palHost.hidden=!(useBookHeader)||!editForm.hidden;
    if(stage.dataset.step==='next')nextBook.hidden=useBookHeader||!editForm.hidden;
    summaryFrame.hidden=palHost.hidden;
    if (!summaryFrame.hidden) updatePalSummary(currentBook);
    manga?.sync();
    if(!useBookHeader){palIdentity.close();return}
    nav.hidden=false;legacyHeader.hidden=true;decoration.hidden=true;back.hidden=true;
    paperBack.hidden=false;paperBack.setAttribute('aria-label',initialBook?'Revenir à la fiche du livre':lastStep==='digital'?'Retour aux trois cartes de statut':'Revenir aux résultats de recherche');
    actions.append(folderPicker.trigger,exit);exit.hidden=false;
    editToolbar.append(editButton);editToolbar.hidden=editForm.hidden;editButton.hidden=editForm.hidden;
    if(!palHost.hidden)palIdentity.update(currentBook);
  }

  function showStep(step,animate=true) {
    const wasFinished=stage.hasAttribute("data-finished");
    pickers.closeMenu();
    const pane={digital,paper,next:following}[step];
    const changed=pane?.hidden;
    stage.dataset.step=step;
    paperBack.setAttribute("aria-label","Revenir aux résultats de recherche");
    const recap=step==="next";
    const paperRecap=recap && lastStep==="paper";
    const digitalRecap=recap && !paperRecap;
    stage.toggleAttribute("data-paper-recap",paperRecap);
    nav.hidden=digitalRecap;
    legacyHeader.hidden=decoration.hidden=paperRecap;
    back.hidden=!digitalRecap;
    paperBack.hidden=!paperRecap;
    exit.hidden=paperRecap;
    editButton.hidden=!recap;
    (digitalRecap ? legacyHeader : actions).append(exit);
    (paperRecap ? actions : editToolbar).append(editButton);
    editToolbar.hidden=!digitalRecap;
    for (const item of [digital,paper,following]) item.hidden=item!==pane;
    for (const card of cards) card.setAttribute("aria-expanded",String(card.dataset.book===step));
    syncPal();
    if (changed && animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      pane.animate?.([{opacity:0,transform:"translateY(4px)"},{opacity:1,transform:"translateY(0)"}],{duration:260,easing:"ease"});
    }
    if (!initialBook && !wasFinished && stage.hasAttribute("data-finished")) folderPicker.trigger.click();
  }

  function renderBook(book) {
    retryAnalysis.hidden=true;
    nextBook.replaceChildren(drawRecap(book));
    edition.show(book);
    if (!palHost.hidden) palIdentity.update(book);
    summary.textContent=book.summary || (editedSummaries.has(book) ? "Résumé indisponible." : "Recherche du résumé…");
    lookupStatus.hidden=completedMetadata.has(book);
    lookupStatus.textContent=lookupStatus.hidden ? "" : "Analyse du livre et recherche des informations de l’édition…";
    prepareMetadata(book).then(()=>{
      if (signal.aborted || currentBook!==book) return;
      nextBook.replaceChildren(drawRecap(book));
      edition.show(book);
    if (!palHost.hidden) palIdentity.update(book);
      const issue=analysisIssue.get(book);
      lookupStatus.hidden=!issue;
      retryAnalysis.hidden=!issue;
      if (issue) lookupStatus.textContent=issue;
      if (!editForm.hidden) {
        tags.update(book);
        for (const field of editFields) {
          if (!editedFields.get(book)?.has(field.name) && (book===digitalBook || !field.value)) field.value=book[field.name] || "";
        }
      }
      if (!summaryFrame.hidden) updatePalSummary(book);
      summary.textContent=book.summary || "Résumé indisponible.";
      if (!editForm.hidden && !editSummaryChanged) editSummary.value=book.summary || "";
    });
  }

  function openBook(book,step,trigger) {
    if (currentBook!==book) {
      tomeEditor?.destroy();
      tomeEditor=undefined;
      readingFields.clear();
      promesseForm?.clear();
      folderPicker.reset(initialFolder);
    }
    currentBook=book;
    syncPromesse();
    lastStep=step;
    origin=trigger;
    originScroll=window.scrollY;
    renderBook(book);
    saveStatus.textContent="";
    back.setAttribute("aria-label","Revenir à l’aperçu du livre");
    showStep("next");
    window.scrollTo({top:0,behavior:"instant"});
    (stage.hasAttribute("data-pal") || step==="paper" ? paperBack : back).focus({preventScroll:true});
  }

  function setEditing(editing) {
    const label=editing ? "Terminer les modifications" : "Modifier la fiche";
    editButton.setAttribute("aria-expanded",String(editing));
    editButton.setAttribute("aria-label",label);
    editButton.title=label;
    get("[data-edit-pencil]").hidden=editing;
    get("[data-edit-check]").hidden=!editing;
    editForm.hidden=editSummary.hidden=!editing;
    nextBook.hidden=summary.hidden=editing;
    syncPal();
    if (!editing) {
      ++editCoverVersion;
      editCoverCanvas=null;
      editCoverBusy=false;
      editCoverPreview.replaceChildren();
      editCoverStatus.hidden=true;
    }
  }

  // Toucher la couverture d'un roman ouvre toutes ses éditions (choix de la lectrice, 28 déc.).
  async function chooseEditionCover(book=currentBook) {
    if (!book || book===currentBook && addButton.disabled) return;
    pickers.closeMenu();
    const {openCoverChooser}=await import("./cover-editions.js?v=editions-1");
    if (signal.aborted || book!==currentBook && book!==digitalBook) return;
    openCoverChooser({book,current:book.coverData || "",onPick(data) {
      selectedCovers.add(book);
      book.coverData=data;
      unsaved=true;
      if (book===currentBook) renderBook(book);
      if (book===digitalBook) drawDigital();
      syncTouched();
    }});
  }

  function startEditing() {
    if (!currentBook || addButton.disabled) return;
    pickers.closeMenu();
    for (const field of editFields) {
      const value=currentBook[field.name];
      field.value=Array.isArray(value) ? value.join("; ") : value || "";
    }
    editFields[0].setCustomValidity("");
    tags.set(currentBook);
    editSummary.value=currentBook.summary || "";
    editSummaryChanged=false;
    editCoverPreview.replaceChildren(drawBook(currentBook).querySelector(".ep-cover"));
    setEditing(true);
    editFields[0].focus();
  }

  function applyBookEdits(restoreFocus=false) {
    if (editForm.hidden) return true;
    if (editCoverBusy) return false;
    const title=editFields[0];
    title.setCustomValidity(title.value.trim() ? "" : "Renseigne le titre du livre.");
    if (!editForm.reportValidity()) return false;
    for (const field of editFields) currentBook[field.name]=field.value.trim();
    const changed=editedTags.get(currentBook) || new Set();
    for (const name of tags.changed()) changed.add(name);
    editedTags.set(currentBook,changed);
    Object.assign(currentBook,tags.values());
    if (editSummaryChanged) {
      currentBook.summary=editSummary.value.trim();
      currentBook.summarySource='manual';
      editedSummaries.add(currentBook);
    }
    if (editCoverCanvas) selectedCovers.add(currentBook);
    if (currentBook===digitalBook) {
      manualTitle.value=currentBook.title;
      titleField.hidden=true;
      if (editCoverCanvas) setCover(editCoverCanvas,true);
      else drawDigital();
    } else if (editCoverCanvas) {
      currentBook.coverData=coverImage(engine.trimCover(editCoverCanvas));
    }
    setEditing(false);
    renderBook(currentBook);
    if (restoreFocus) editButton.focus({preventScroll:true});
    return true;
  }

  const catalogueCache=new Map();
  async function queryCatalogues(action, query, requestSignal) {
    const params=new URLSearchParams(query);
    let serverData;
    try {
      const {data,error}=await compteLecture.db.functions.invoke("catalogue", {
        body:{action,params:Object.fromEntries(params)},signal:requestSignal
      });
      if (!error && data) {
        serverData=data;
        if (action==="details" ? (serverData.subjects || serverData.summary) : Array.isArray(serverData.books) && (serverData.books.length || !serverData.partial)) return serverData;
      }
    } catch (error) {
      if (requestSignal.aborted) throw error;
    }
    try {
      // The same catalogue adapters can reach the public sources from the device.
      if (action==="details") return serverData || {};
      const {createCatalogue}=await import("./catalogue-engine.js?v=edition-officielle-1");
      if (query.paper && Number(query.page)>1) {
        if (serverData) return serverData;
        throw new Error("Recherche complémentaire indisponible.");
      }
      const local=createCatalogue([],requestSignal);
      const fallback=await (action==="details" ? local.details(params) : local.search(params));
      return fallback;
    } catch (error) {
      if (requestSignal.aborted || !serverData) throw error;
      return serverData;
    }
  }
  async function catalogue(query,requestSignal=signal) {
    const key=new URLSearchParams(query).toString();
    const cached=catalogueCache.get(key);
    if (cached && cached.until>Date.now()) return cached.data;
    const data=await queryCatalogues("catalogue",query,requestSignal);
    for (const book of data.books || []) {
      separateSeriesTitle(book);
      book.publicationDate=meta.publicationDate(book.publicationDate || book.publishedDate);
    }
    if (!Array.isArray(data.books)) throw new Error("Catalogue indisponible.");
    if (!data.partial && !requestSignal.aborted) {
      if (catalogueCache.size>=30) catalogueCache.delete(catalogueCache.keys().next().value);
      catalogueCache.set(key,{until:Date.now()+300000,data});
    }
    return data;
  }

  function analyse(book,context,activeSignal=signal) {
    return analysisModule.then(module=>module.beginAnalysis(book,context,activeSignal)).catch(()=>null);
  }

  // Les informations de l'éditeur complètent le fichier, sans remplacer une correction.
  async function mangaRequest(params,request) {
    const {data,error}=await compteLecture.db.functions.invoke("mangas",{body:{action:"tome",params},signal:request});
    if (!error) return data;
    return null;
  }
  async function mangaNotice(book,activeSignal,hint={}) {
    const params={title:book.series || hint.series || book.title || "",volume:String(book.volume || hint.volume || ""),
      isbn:book.isbn || "",publisher:book.publisher || ""};
    if (activeSignal.aborted || !navigator.onLine || (!params.volume && !params.isbn)) return null;
    const controller=new AbortController();
    const stop=()=>controller.abort();
    activeSignal.addEventListener("abort",stop,{once:true});
    try {
      return await bookDocument.bounded(mangaRequest(params,controller.signal),8500);
    } catch { return null; }
    finally { stop(); activeSignal.removeEventListener("abort",stop); }
  }
  function applyManga(book,data) {
    const edited=editedFields.get(book);
    if (!data || ["title","volume","series","isbn"].some(key=>edited?.has(key))) return;
    if (data.summary && !editedSummaries.has(book) && book.summarySource!=="manual" &&
        !(book===currentBook && editSummaryChanged && !editForm.hidden)) {
      book.summary=data.summary;
      book.summarySource=data.summarySource;
    }
    for (const key of ["author","publisher","series","volume"]) {
      if (!book[key] && data[key] && !edited?.has(key)) book[key]=data[key];
    }
    const tags=editedTags.get(book);
    if (!tags?.has("genres")) book.genres=["Manga"];
    if (!tags?.has("subgenres") && data.subgenres?.length) book.subgenres=data.subgenres;
  }
  function prepareManga(book,activeSignal) {
    if (!pendingMetadata.has(book)) {
      const labels={comedy:"Comédie",drama:"Drame",mystery:"Mystère",shounen:"Shōnen",shonen:"Shōnen",
        "school life":"Vie scolaire","sci fi":"Science-fiction",shoujo:"Shōjo",shojo:"Shōjo"};
      const tags=editedTags.get(book);
      if (!tags?.has("genres")) book.genres=["Manga"];
      if (!tags?.has("subgenres")) book.subgenres=[...new Set((book.subjects || []).filter(label=>typeof label==="string" && label.length<=50 && normTag(label)!=="manga")
        .map(label=>labels[normTag(label)] || label))].slice(0,12);
      book.tropes ||= [];
      const ready=mangaNotice(book,activeSignal).then(data=>{
        if (!activeSignal.aborted) {
          if (data?.summary) applyManga(book,data);
          if (!book.summary) analysisIssue.set(book,"Aucun résumé confirmé pour ce tome. Tu peux continuer.");
          completedMetadata.add(book);
        }
        return book.summary;
      });
      pendingMetadata.set(book,ready);
      analysisModule.then(module=>module.reuseAnalysis(book,Promise.resolve({sources:{},promesse:{}}))).catch(()=>{});
    }
    return pendingMetadata.get(book);
  }
  function prepareMetadata(book,started,activeSignal=signal) {
    // Série de manga : sa fiche est cherchée par manga-ajout.js (fonction « mangas », action serie).
    if (manga?.owns(book)) return pendingMetadata.get(book) || Promise.resolve(book.summary);
    if (mangaImports.has(book)) return prepareManga(book,activeSignal);
    if(initialBook) return Promise.resolve(book.summary);
    if (!pendingMetadata.has(book)) {
      classify(book,{});
      // Ce que la veille de Découverte sait déjà du livre (7switch, Apple Books) : date, résumé, ISBN, saga, couverture.
      const known=veille?.(book);
      if (known) {
        const changed=editedFields.get(book);
        // Image de la veille : sûre seulement si son ISBN est celui que le livre avait déjà.
        if (known.image && !(known.isbn && book.isbn && isbn(known.isbn)===isbn(book.isbn))) guessedCovers.set(book,new Set([known.image]));
        if (known.date && !changed?.has("publicationDate")) book.publicationDate=meta.refineDate(book.publicationDate,known.date);
        if (known.summary && !book.summary && !editedSummaries.has(book)) {book.summary=known.summary;book.summarySource=known.summarySource || "7switch";}
        if (known.isbn && !book.isbn && !changed?.has("isbn")) book.isbn=known.isbn;
        if (known.saga && !book.series && !changed?.has("series")) book.series=known.saga;
        if (known.position!=null && !book.volume && !changed?.has("volume")) book.volume=String(known.position);
        if (known.image) book.coverCandidates=[known.image,...(book.coverCandidates || [])];
      }
      const primary=started || analyse(book,ebookSamples.get(book),activeSignal);
      pendingMetadata.set(book,primary.then(result=>{
        if (activeSignal.aborted) return book.summary;
        const literary=result?.literature;
        if (!result || result.sources?.gemini && result.sources.gemini!=="ok")
          analysisIssue.set(book,"Impossible de chercher plus loin pour l’instant. Les infos trouvées restent là.");
        else if (!literary?.summary && !literary?.genres?.length && !literary?.tropes?.length)
          analysisIssue.set(book,"Ce livre se fait discret : pas assez d’infos pour remplir sa fiche.");
        if (literary) {
          const changed=editedFields.get(book);
          if (!changed?.has("publicationDate")) book.publicationDate=meta.refineDate(book.publicationDate,literary.publicationDate);
          for (const key of ["series","volume","spinOffOf"]) {
            if (!book[key] && !editedFields.get(book)?.has(key) && literary[key]) book[key]=literary[key];
          }
          if (!["title","series","volume"].some(key=>changed?.has(key))) {
            separateSeriesTitle(book);
            if (typeof literary.title==="string" && literary.title.trim()) {
              const original=normTag(book.title), proposed=normTag(literary.title);
              const series=normTag(book.series || ""), volume=normTag(book.volume || "");
              const remainder=original.startsWith(proposed+" ") ? original.slice(proposed.length).trim()
                : original.endsWith(" "+proposed) ? original.slice(0,-proposed.length).trim() : "";
              const markers=[series,volume,series+" "+volume,volume+" "+series];
              if (!original || (remainder && markers.includes(remainder.replace(/\b(tome|t|vol|volume|book|livre) (?=\d)/g,"").trim()))) book.title=literary.title.trim();
            }
          }
          classify(book,literary,true);
          if (!book.summarySource && literary.summarySource && literary.summary && !editedSummaries.has(book) && book.summarySource!=='manual') {
            book.summary=literary.summary;
            book.summarySource=literary.summarySource;
          }
          if (!book.pageCount && !changed?.has('pageCount') && meta.editionPages(literary.pageCount)) book.pageCount=literary.pageCount;
          if (literary.ambiance) book.ambiance=literary.ambiance;
          if (literary.epoque) book.epoque=literary.epoque;
        }
        const query={id:book.id || "",title:book.title,author:book.author || "",volume:book.volume || "",
          isbn:book.isbn || (book.isbns?.length===1 ? book.isbns[0] : ""),metadata:"1",format:book.format || "",publisher:book.publisher || "",language:book.language || ""};
        const request=AbortSignal.any([activeSignal,AbortSignal.timeout(36000)]);
        const sample=false;
        const eligible=book.id || query.isbn || query.author;
        const server=eligible ? queryCatalogues("details",query,request) : {};
        const catalogues=eligible && !sample ? import("./catalogue-engine.js?v=edition-officielle-1").then(({createCatalogue})=>
          createCatalogue([],request).details(new URLSearchParams(query))) : {};
        const stop=new Promise(resolve=>request.addEventListener("abort",()=>resolve({}),{once:true}));
        const sources=Promise.all([server,catalogues].map(source=>Promise.race([Promise.resolve(source).catch(()=>({})),stop])));
        return sources.then(async notices=>{
          if (!activeSignal.aborted) {
            const labels={volume:"tome",isbn:"ISBN",pageCount:"pagination",publicationDate:"date de sortie",publisher:"éditeur"};
            const conflicts=new Set();
            for (const data of notices) {
              for (const [key,label] of Object.entries(labels)) {
                if (book[key] && data[key] && normTag(String(book[key]))!==normTag(String(data[key]))) {
                  conflicts.add(label);
                }
              }
              classify(book,data);
              if (!editedFields.get(book)?.has("publicationDate")) book.publicationDate=meta.refineDate(book.publicationDate,data.publicationDate);
              if (!editedSummaries.has(book) && !book.summarySource && data.summarySource && data.summary) {
                book.summary=data.summary;book.summarySource=data.summarySource;
              }
              for (const name of ["title","author","series","volume","isbn","publisher","language","pageCount"]) {
                if (book[name] || editedFields.get(book)?.has(name) || !data[name]) continue;
                if (name==="pageCount" && (!Number.isInteger(data[name]) || data[name]<1)) continue;
                book[name]=data[name];
              }
            }
            if (!["title","series","volume"].some(key=>editedFields.get(book)?.has(key))) separateSeriesTitle(book);
            const covers=[...(book.coverCandidates || []),...notices.flatMap(row=>[...(row.coverCandidates || []),row.coverData])];
            await improveCover(book,covers,activeSignal);
            if (activeSignal.aborted) return book.summary;
            book.importReview=Array.from(conflicts);
            completedMetadata.add(book);
          }
          return book.summary;
        });
      }));
    }
    return pendingMetadata.get(book);
  }

  async function matchDocument(info,fileName,activeSignal) {
    const code=isbn(info.isbn);
    const title=info.title || fileName;
    if (!code && !(title && info.author)) return null;
    try {
      const request=AbortSignal.any([activeSignal,AbortSignal.timeout(21000)]);
      const numbered=/\b(?:tome|vol(?:ume)?\.?|t(?=\d))\s*(\d+(?:[.,]\d+)?)/i;
      const volume=info.volume || info.title?.match(numbered)?.[1] || fileName.match(numbered)?.[1] || "";
      const {books}=await catalogue({q:title || code,match:"1",author:info.author || "",series:info.series || "",volume,isbn:code},request);
      return books.length===1 ? books[0] : null;
    } catch {
      return null;
    }
  }

  // Les résultats papier proposent les mêmes trois statuts que l’aperçu numérique.
  const paperQuestion=get('.ep-reading-question').cloneNode(true);
  paperQuestion.id='ep-paper-reading-question';
  const paperChoices=get('.ep-start-statuses').cloneNode(true);
  paperChoices.setAttribute('aria-labelledby',paperQuestion.id);
  const paperPreview=document.createElement('div');
  paperPreview.append(paperQuestion,paperChoices);
  let selectedPaper=null;
  function choosePaper(book,button){
    const previous=paperPreview.parentElement?.querySelector('.ep-result');
    previous?.setAttribute('aria-expanded','false');
    if (previous===button){paperPreview.remove();selectedPaper=null;return}
    selectedPaper=book;
    button.after(paperPreview);
    button.setAttribute('aria-expanded','true');
    paperChoices.querySelector('button').focus({preventScroll:true});
  }
  paperChoices.addEventListener('click',event=>{
    const choice=event.target.closest('[data-start-status]');
    if (!choice || !selectedPaper) return;
    openBook(selectedPaper,'paper',choice);
    following.querySelector('input[name="ep-statut-lecture"][value="'+choice.dataset.startStatus+'"]').click();
  });

  function appendSearchResults(books) {
    const seen=new Set([...results.children].map(item=>item.dataset.catalogueId));
    for (const info of books) {
      if (seen.has(info.id)) continue;
      seen.add(info.id);
      const typed=isbn(query.value.trim());
      const known=info.isbns || [];
      const selectedIsbn=info.isbn || (known.includes(typed) ? typed : known.length===1 ? known[0] : "");
      const book={...info,isbn:selectedIsbn,format:"Papier",summary:info.summarySource ? info.summary : ""};
      const item=document.createElement("li");
      item.dataset.catalogueId=book.id;
      const button=document.createElement("button");
      button.type="button";
      button.className="ep-result cursor-interaction";
      button.append(drawBook(book,true));
      button.setAttribute("aria-expanded","false");
      button.addEventListener("click",()=>choosePaper(book,button));
      item.append(button);
      results.append(item);
    }
    results.hidden=!results.children.length;
  }

  function showSearch({page=1, delay=400}={}) {
    clearTimeout(searchTimer);
    searchRequest?.abort();
    const text=query.value.trim();
    paper.dataset.searchState="idle";
    empty.hidden=true;
    retrySearch.hidden=true;
    moreSearch.hidden=true;
    searchMessage.textContent="";
    if (page===1) {
      searchPage=0;
      paperPreview.remove();
      selectedPaper=null;
      results.replaceChildren();
      results.hidden=true;
    }
    if (text.length<2) return;
    searchTimer=setTimeout(async()=>{
      const request=new AbortController();
      searchRequest=request;
      const timeout=setTimeout(()=>request.abort("timeout"),19000);
      const active=()=>!signal.aborted && searchRequest===request && !request.signal.aborted;
      const canFinish=()=>!signal.aborted && searchRequest===request &&
        (!request.signal.aborted || request.signal.reason==="timeout");
      const code=isbn(text);
      const params={q:text,paper:"1",page:String(page),...(/^97[89]\d{10}$/.test(code) ? {isbn:code} : {})};
      const originalCount=results.children.length;
      let complete=false;
      let hasMore=false;
      paper.dataset.searchState="loading";
      searchMessage.textContent=page===1 ? "Recherche en cours…" : "";
      try {
        for (const retry of [false,true]) {
          try {
            const batch=await catalogue(params,request.signal);
            if (!active()) break;
            appendSearchResults(batch.books);
            hasMore ||= Boolean(batch.hasMore);
            complete=!batch.partial;
            if (complete) break;
          } catch {
            if (!active()) break;
          }
          if (!retry) {
            paper.dataset.searchState="recovering";
            if (!results.hidden) searchMessage.textContent="";
            await new Promise(resolve=>setTimeout(resolve,550));
            if (!active()) break;
          }
        }
        if (!canFinish()) return;
        const hasNewResults=results.children.length>originalCount;
        if (complete || hasNewResults) searchPage=page;
        retryPage=page;
        empty.hidden=!complete || !results.hidden;
        retrySearch.hidden=complete || hasNewResults;
        moreSearch.hidden=!hasMore || !retrySearch.hidden;
        searchMessage.textContent="";
        paper.dataset.searchState=complete ? "ready" : hasNewResults ? "partial" : "unavailable";
      } finally {
        clearTimeout(timeout);
      }
    },delay);
  }

  const progress=document.createElement("ol");
  progress.className="ep-import-progress";
  progress.hidden=true;
  progress.setAttribute("aria-label","Préparation du livre");
  const steps=["Analyse et recherche","Vérification","Fiche prête"].map(label=>{
    const li=document.createElement("li");
    li.textContent=label;
    progress.append(li);
    return li;
  });
  const reviewNotice=document.createElement("p");
  reviewNotice.className="ep-message";
  reviewNotice.hidden=true;
  importStatus.before(progress,reviewNotice);
  function importStep(index) {
    progress.hidden=index<0;
    if (index<2) reviewNotice.hidden=true;
    steps.forEach((item,i)=>{
      item.classList.toggle("complete",i<index);
      if(i===index) item.setAttribute("aria-current","step");
      else item.removeAttribute("aria-current");
    });
  }

  const dropError=drop.querySelector(".ep-drop-error");
  const lookupMessage="Recherche des informations…";
  function message(text=importLookupPending ? lookupMessage : "") {
    if (fileLimit) fileLimit.hidden=Boolean(text);
    dropError.hidden=true;
    dropError.querySelector("[data-drop-error-text]").textContent="";
    importStatus.textContent=text;
    importStatus.hidden=!text;
  }
  function showDropError(text) {
    message();
    dropError.hidden=false;
    dropError.querySelector("[data-drop-error-text]").textContent=text;
  }
  function current(version) {
    return !signal.aborted && version===documentVersion;
  }
  function releasePdf() {
    renderTask?.cancel();
    renderTask=null;
    pdfDocument=null;
    pdfTask?.destroy().catch(()=>{});
    pdfTask=null;
  }
  function drawDigital() {
    const showTransition=digitalBook && digitalPreview.hidden && drop.getClientRects().length &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (showTransition) {
      const outgoing=drop.cloneNode(true);
      outgoing.querySelector("input").remove();
      outgoing.classList.add("ep-drop-leaving");
      outgoing.inert=true;
      outgoing.setAttribute("aria-hidden","true");
      digital.append(outgoing);
      const exit=outgoing.animate([{opacity:1,transform:"translateY(0)"},{opacity:0,transform:"translateY(-16px)"}],
        {duration:550,easing:"ease",fill:"forwards"});
      exit.finished.then(()=>outgoing.remove(),()=>outgoing.remove());
    }
    fileChoice.hidden=Boolean(digitalBook);
    digitalPreview.hidden=!digitalBook;
    if (showTransition) {
      digitalPreview.animate([{opacity:0,transform:"translateY(24px)"},{opacity:1,transform:"translateY(0)"}],
        {duration:650,delay:50,easing:"ease",fill:"backwards"});
    }
    if (digitalBook) {
      const snapshot=drawBook(digitalBook,true);
      coverTools.hidden=true;
      const frame=snapshot.querySelector(".ep-cover");
      const button=document.createElement("button");
      button.type="button";
      button.className="ep-cover ep-cover-picker";
      // Dès le premier écran, un roman montre toutes ses éditions (demande de la lectrice, 28 déc.) ; un tome de manga garde le choix d'une image.
      button.addEventListener("click",()=>mangaImports.has(digitalBook) || isMangaBook(digitalBook) ? imageInput.click() : void chooseEditionCover(digitalBook));
      if (digitalBook.coverData) {
        button.setAttribute("aria-label","Changer la couverture");
        const band=document.createElement("span");
        band.className="ep-cover-change";
        band.setAttribute("aria-hidden","true");
        band.textContent="Changer";
        button.append(frame.querySelector("img"),band);
      } else {
        button.innerHTML=`<svg aria-hidden="true" viewBox="0 0 64 72" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path class="ep-binding" d="M12 6Q7 6 7 12v45q0 6 5 7h35V12q0-6-6-6Z"/>
          <path d="M13 7v2m0 3v2m0 3v2m0 3v2m0 3v2m0 3v2m0 3v2m0 3v2m0 3v2m0 3v2M30 17l3 4-3 4-3-4Z"/>
          <path class="ep-page-edges" d="M47 55H14q-7 0-7 5t7 5h33M14 60l27-2"/>
          <path class="ep-cover-plus" d="M52 51v15m-7.5-7.5h15" stroke-width="2.6"/>
        </svg><span>Ajouter une couverture</span>`;
      }
      frame.replaceWith(button);
      const preview=get("[data-ep-snapshot]");
      const focusedCover=preview.contains(document.activeElement);
      preview.replaceChildren(snapshot);
      if (focusedCover) button.focus({preventScroll:true});
      for (const button of startButtons) button.disabled=!digitalBook.title;
    }
    drawTwin();
  }
  // Une couverture gardée en PNG pèse 2 à 5 Mo ; la même en JPEG, dix fois moins, sans différence à l'écran.
  function coverImage(source) {
    const ratio=Math.min(1,1400/source.width), canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(source.width*ratio));
    canvas.height=Math.max(1,Math.round(source.height*ratio));
    const context=canvas.getContext("2d");
    context.fillStyle="#fff";
    context.fillRect(0,0,canvas.width,canvas.height);
    context.imageSmoothingQuality="high";
    context.drawImage(source,0,0,canvas.width,canvas.height);
    return canvas.toDataURL("image/jpeg",.92);
  }
  function showCover(canvas) {
    digitalBook.coverData=mangaImports.has(digitalBook) ? canvas.toDataURL("image/jpeg",.9) : coverImage(canvas);
    const useTrimmed=canvas===trimmedCanvas;
    cropped.setAttribute("aria-pressed",String(useTrimmed));
    original.setAttribute("aria-pressed",String(!useTrimmed));
    drawDigital();
    if (!following.hidden && currentBook===digitalBook) {
      nextBook.replaceChildren(drawRecap(digitalBook));
      if (!palHost.hidden) palIdentity.update(digitalBook);
    }
  }
  function setCover(canvas,manual=false) {
    if (!manual && (selectedCovers.has(digitalBook) || (coverAreas.get(digitalBook)||0)>canvas.width*canvas.height)) return;
    if (manual) selectedCovers.add(digitalBook);
    coverAreas.set(digitalBook,canvas.width*canvas.height);
    sourceCanvas=canvas;
    trimmedCanvas=engine.trimCover(canvas);
    coverModes.hidden=sourceCanvas===trimmedCanvas;
    showCover(trimmedCanvas);
  }

  async function readCoverImage(file) {
    if (file.size>24*1024*1024) throw new Error("Cette image dépasse 24 Mo.");
    return engine.imageCanvas(new Uint8Array(await file.arrayBuffer()));
  }

  async function choosePdfPage(number,version=documentVersion,manual=false) {
    const ticket=++coverVersion;
    renderTask?.cancel();
    message("Préparation de la couverture…");
    try {
      const canvas=await engine.renderPage(pdfDocument,number,engine.longEdge,task=>{
        if (!current(version) || ticket!==coverVersion) task.cancel();
        else renderTask=task;
      });
      if (!current(version) || ticket!==coverVersion) return;
      renderTask=null;
      setCover(canvas,manual);
      for (const button of pages.querySelectorAll("button")) button.setAttribute("aria-pressed",String(Number(button.dataset.page)===number));
      message();
    } catch (error) {
      if (current(version) && ticket===coverVersion && error.name!=="RenderingCancelledException") {
        message("Touche l’encadré pour choisir une image.");
      }
    }
  }

  function digitalDraft(info,file,fileName,format,matched) {
    const title=info.title || matched?.title || fileName;
    const fileIsbn=isbn(info.isbn);
    const identifiers=[matched?.isbn,...(matched?.isbns || [])].filter(Boolean).map(isbn);
    const sameEdition=matched && (fileIsbn ? (isbn(matched.isbn)===fileIsbn || [...new Set(identifiers)].length===1 && identifiers.includes(fileIsbn)) :
      info.publisher && normTag(info.publisher)===normTag(matched.publisher || "") &&
      (matched.format===format || format==="EPUB" && matched.ebook===true) &&
      (!info.language || !matched.language || normTag(info.language)===normTag(matched.language)));
    const edition=sameEdition ? matched : {};
    const code=fileIsbn || isbn(edition.isbn || (edition.isbns?.length===1 ? edition.isbns[0] : ""));
    const book={...matched,id:sameEdition ? matched.id : "",isbns:edition.isbns || [],
      coverData:edition.coverData || "",coverCandidates:edition.coverCandidates || [],
      pageCount:info.pageCount || edition.pageCount,publisher:info.publisher || edition.publisher,language:info.language || edition.language,
      publicationDate:meta.refineDate(info.publicationDate,edition.publicationDate || edition.publishedDate),title,author:info.author || matched?.author || "",series:info.series || matched?.series || "",
      volume:info.volume || matched?.volume || "",isbn:code,format,file,
      summary:info.summarySource ? info.summary : edition.summarySource ? edition.summary : "",
      summarySource:info.summarySource || edition.summarySource || "",
      subjects:[...(info.subjects || []),...(matched?.subjects || [])]};
    if (info.rarIndex) book.rarIndex=info.rarIndex;
    const spinPattern=/\s*\(spin[- ]off\s+de\s+([^()]+)\)/i;
    const spin=title.match(spinPattern) || fileName.match(spinPattern);
    if (spin) {
      book.spinOffOf=spin[1].trim();
      book.title=title.replace(spinPattern,"").trim() || title;
    }
    separateSeriesTitle(book);
    return book;
  }
  function applyDocumentMatch(book,initial,matched) {
    const changes=editedFields.get(book);
    const seriesChanged=["title","series","volume"].some(name=>changes?.has(name));
    const details=digitalDraft(initial.info,book.file,initial.fileName,book.format,matched);
    for (const [name,value] of Object.entries(details)) {
      if (value==null || value==="" || changes?.has(name) || !Object.is(book[name],initial.fields[name])) continue;
      if (seriesChanged && ["title","series","saga","volume","spinOffOf"].includes(name)) continue;
      if (["summary","summarySource"].includes(name) && (editedSummaries.has(book) || book===currentBook && editSummaryChanged && !editForm.hidden)) continue;
      if (name==="coverData" && (selectedCovers.has(book) || coverAreas.has(book))) continue;
      if (["genres","subgenres","tropes","coverCandidates"].includes(name)) continue;
      book[name]=value;
    }
    book.coverCandidates=[...new Set([...(book.coverCandidates || []),...details.coverCandidates])];
    classify(book,details);
  }
  async function analyseImport(info,identity,activeSignal) {
    const context={...info.analysisContext};
    if (identity.format==="PDF") {
      const sample=[];
      for (let n=1;n<=Math.min(3,info.document.numPages) && !activeSignal.aborted;n++) {
        const page=await info.document.getPage(n).catch(()=>null);
        const content=await page?.getTextContent().catch(()=>null);
        if (content) sample.push(content.items.map(item=>item.str || "").join(" ").slice(0,4500));
      }
      context.opening=sample.join("\n");
    }
    if (activeSignal.aborted) return null;
    const web=await analysisModule.then(module=>module.searchImportWeb(identity,context,activeSignal)).catch(()=>null);
    if (activeSignal.aborted) return null;
    context.rechercheWeb=web?.notes || "";
    return analyse(identity,context,activeSignal);
  }

  async function importDocument(file) {
    if (!file) return;
    // Un livre audio pèse souvent plus d'1 Go : il se lit depuis son Drive, jamais depuis une copie dans l'app.
    if (globalThis.ElpAudioLivre?.isAudioFile(file.name) || /\.zip$/i.test(file.name || "")) {
      showDropError("Un livre audio s’ajoute depuis ton Drive : mets ce fichier dans « Ma bibliothèque », puis touche « Choisir dans mon Drive ».");
      return;
    }
    const version=++documentVersion;
    documentLookup?.abort();
    documentLookup=new AbortController();
    const controller=documentLookup;
    const activeSignal=controller.signal;
    const cancel=()=>controller.abort();
    signal.addEventListener("abort",cancel,{once:true});
    activeSignal.addEventListener("abort",()=>signal.removeEventListener("abort",cancel),{once:true});
    importLookupPending=false;
    ++coverVersion;
    releasePdf();
    sourceCanvas=trimmedCanvas=null;
    digitalBook=null;
    drawDigital();
    recovery.hidden=coverModes.hidden=pages.hidden=pagesLabel.hidden=true;
    coverTools.open=false;
    pages.replaceChildren();
    importStep(0);
    message();
    try {
      // Un fichier choisi dans le Drive y reste (relié sans copie) : pas de limite de taille.
      if (file.size>bookDocument.maxBytes && !file.driveArchive) throw new Error("Ce fichier dépasse 500 Mo.");
      if (!file.size || /\.cac$/i.test(file.name)) throw Error("Fichier vide ou incomplet. Enregistre le livre complet dans Téléchargements, puis réessaie.");
      const header=await bookDocument.bounded(bookDocument.bytes(file,0,Math.min(file.size,1024)),10000);
      if (!current(version)) return;
      const format=engine.formatOf(header,file.name);
      // Chapitre en scan (« L'Atelier des Sorciers Ch 99.cbz », choix de la lectrice du 20 déc.) : rangé par le mode Manga.
      if (/^(CBZ|CBR|PDF)$/.test(format) && bookDocument.identify(file.name).chapter && chapterToManga([file])) return;
      const track=task=>{
        if (current(version) && !activeSignal.aborted) pdfTask=task;
        else task.destroy().catch(()=>{});
      };
      // CBR : l'app repère d'abord où commence chaque page dans le fichier (une petite lecture par page).
      const rar=format==="CBR" ? {signal:activeSignal,onProgress:part=>{
        if (current(version)) message(`Repérage des pages du CBR… ${Math.floor(part*100)} %`);
      }} : undefined;
      const illustrated=await bookDocument.bounded(bookDocument.imagePages(file,format,header,engine,track,rar),rar ? 15*60*1000 : 20000);
      if (!current(version)) return;
      let info;
      if (illustrated) info=illustrated.info;
      else if (format==="EPUB") info=await engine.fromEpub(file);
      else if (format==="PDF") {
        importStep(-1);
        message("Ouverture du PDF…");
        info=await bookDocument.bounded(engine.fromPdf(file,track),30000);
      } else throw Error("Choisis un EPUB, un PDF, un CBZ ou un CBR reconnu.");
      if (!current(version)) return;
      const hint=bookDocument.identify(file.name);
      const fileName=file.name.replace(/\.(epub|pdf|cbz|cbr)$/i,"").trim();
      const manga=Boolean(illustrated || /\b(?:mangas?|sh[oō]nen|seinen|sh[oō]jo|josei)\b/i.test([info.publisher,...(info.subjects || [])].join(" ")) ||
        (format==="PDF" && hint.volume && !info.author && (!info.title || file.size>50*1024*1024)));
      if (manga) {
        const embedded=bookDocument.identify(info.title);
        info.series ||= embedded.series || hint.series;
        info.title=embedded.series || info.title || info.series || hint.title;
        info.volume ||= embedded.volume || hint.volume;
        // Série déjà dans la bibliothèque, écrite un peu autrement (« L Atelier Des Sorciers T15.cbz ») : elle garde son nom.
        const known=librarySeries(info.series);
        if (known && known!==info.series) {
          if (info.title===info.series) info.title=known;
          info.series=known;
        }
      }
      separateSeriesTitle(info);
      const imported=digitalDraft(info,file,fileName,format);
      if (info.cover || illustrated) ownCovers.set(imported,isbn(info.isbn));
      digitalBook=imported;
      const initial={info,fileName,fields:{...imported}};
      if (info.analysisContext) ebookSamples.set(imported,info.analysisContext);
      importLookupPending=true;
      importStep(-1);
      manualTitle.value=imported.title;
      titleField.hidden=Boolean(imported.title);
      recovery.hidden=Boolean(imported.title) && format!=="PDF";
      message();

      let ready;
      if (manga) {
        mangaImports.add(imported);
        ready=prepareMetadata(imported,null,activeSignal);
      } else {
        const identity={...info,title:info.title || fileName,format};
        const matching=matchDocument(info,fileName,activeSignal).then(matched=>{
          if (matched && !activeSignal.aborted) applyDocumentMatch(imported,initial,matched);
        });
        const started=Promise.all([analyseImport(info,identity,activeSignal),matching]).then(([result])=>result).catch(()=>null);
        analysisModule.then(module=>module.reuseAnalysis(imported,started)).catch(()=>{});
        ready=prepareMetadata(imported,started,activeSignal);
        if (hint.volume || imported.volume) {
          const notice=mangaNotice(imported,activeSignal,hint);
          ready=Promise.all([ready,notice]).then(([,data])=>{
            if (!activeSignal.aborted && data?.summary) applyManga(imported,data);
          });
        }
      }
      drawDigital();

      let cover;
      if (illustrated) {
        cover=illustrated.cover().then(canvas=>{
          if (current(version) && !sourceCanvas && !selectedCovers.has(imported)) setCover(canvas);
        }).catch(()=>{
          if (current(version)) { recovery.hidden=false; message("Couverture indisponible. Tu peux choisir une image."); }
        });
      } else if (format==="PDF") {
        pdfDocument=info.document;
        cover=choosePdfPage(1,version);
      } else if (info.cover) {
        cover=engine.imageCanvas(info.cover).then(canvas=>{
          if (current(version) && !sourceCanvas) setCover(canvas);
        }).catch(()=>{});
      }
      const firstTwin=Promise.resolve(cover).then(()=>current(version) ? findTwin?.(imported) : null).catch(()=>null);
      void firstTwin.then(twin=>{
        if (twin?.sameFile && current(version)) {
          twins.set(imported,twin);
          drawTwin();
        }
      });
      await Promise.all([ready,cover]);
      if (current(version) && manga) {
        importLookupPending=false;
        if (importStatus.textContent===lookupMessage) message();
        drawDigital();
      }
      if (!current(version)) return;
      if (!twins.has(imported) && !imported.distinct) {
        const twin=await Promise.resolve(findTwin?.(imported)).catch(()=>null);
        if (!current(version)) return;
        if (twin && !imported.distinct) twins.set(imported,twin);
      }
      importLookupPending=false;
      manualTitle.value=imported.title;
      titleField.hidden=Boolean(imported.title);
      if (!imported.coverData || !imported.title) recovery.hidden=false;
      const review=imported.importReview || [];
      reviewNotice.textContent=review.length ? "À vérifier : "+review.join(", ")+"." : "";
      reviewNotice.hidden=!review.length;
      if (importStatus.textContent===lookupMessage) message();
      drawDigital();
    } catch (error) {
      if (!current(version)) return;
      importLookupPending=false;
      importStep(-1);
      controller.abort();
      releasePdf();
      const reason=error.message || "Impossible d’ouvrir ce fichier.";
      if (error.name==="PasswordException") {
        showDropError("Ce PDF est protégé par un mot de passe. Choisis une copie sans mot de passe.");
      } else if (!file.size || /\.cac$/i.test(file.name) || error.name==="TimeoutError" || /^(?:Aucune page|Ce CBR )/.test(reason)) {
        showDropError(reason);
      } else if (fileChoice.hidden || file.size>bookDocument.maxBytes && !file.driveArchive) {
        message(reason);
      } else {
        showDropError("Ce fichier est illisible. Choisis un autre EPUB, PDF, CBZ ou CBR.");
      }
    }
  }

  // Livre audio (ajout-audio.js) : « C'est bien ce livre ? », puis l'audio se relie à sa fiche.
  // Pas encore dans la bibliothèque : une fiche complète, comme avec un EPUB (choix de la lectrice, 1er janvier 2027).
  if (linkAudio) globalThis.ElpAjoutAudio?.mount(stage,{books:libraryBooks,link:linkAudio,create:found=>void importAudio(found),
    ask(question){audioQuestion=question;stage.toggleAttribute("data-au-step",Boolean(question));drawTwin();}});
  async function importAudio(found) {
    const version=++documentVersion;
    documentLookup?.abort();
    const controller=documentLookup=new AbortController();
    const activeSignal=controller.signal;
    signal.addEventListener("abort",()=>controller.abort(),{once:true});
    ++coverVersion;
    releasePdf();
    sourceCanvas=trimmedCanvas=null;
    coverTools.open=false;
    pages.replaceChildren();
    recovery.hidden=coverModes.hidden=pages.hidden=pagesLabel.hidden=true;
    const info=globalThis.ElpAjoutAudio.describe(found);
    const imported=digitalDraft(info,undefined,info.title,"Audio");
    imported.audio=found.audio;
    imported.voices=globalThis.ElpAjoutAudio.voices(found);
    // « C'est un autre livre » est déjà dit : elle vient de chercher dans sa bibliothèque.
    imported.distinct=true;
    digitalBook=imported;
    const initial={info,fileName:info.title,fields:{...imported}};
    importLookupPending=true;
    manualTitle.value=imported.title;
    titleField.hidden=Boolean(imported.title);
    message(lookupMessage);
    const matching=matchDocument(info,info.title,activeSignal).then(matched=>{
      if (!matched || activeSignal.aborted) return null;
      applyDocumentMatch(imported,initial,matched);
      return matched;
    }).catch(()=>null);
    const started=Promise.all([analyseImport(info,{...info,format:"Audio"},activeSignal),matching]).then(([result])=>result).catch(()=>null);
    analysisModule.then(module=>module.reuseAnalysis(imported,started)).catch(()=>{});
    const ready=prepareMetadata(imported,started,activeSignal);
    drawDigital();
    // Sa vraie couverture si le catalogue la connaît, sinon l'image rangée dans l'audio.
    const matched=await matching;
    if (!current(version)) return;
    const art=matched?.coverData || found.infos.cover;
    if (!imported.coverData && art) {
      const canvas=await (typeof art==="string" ? loadedCover(art,activeSignal,true).then(image=>{const c=document.createElement("canvas");c.width=image.naturalWidth;c.height=image.naturalHeight;c.getContext("2d").drawImage(image,0,0);return c;}) : engine.imageCanvas(art)).catch(()=>null)
        || (found.infos.cover ? await engine.imageCanvas(found.infos.cover).catch(()=>null) : null);
      if (current(version) && canvas && !sourceCanvas) setCover(canvas);
    }
    await ready.catch(()=>{});
    if (!current(version)) return;
    importLookupPending=false;
    message();
    if (!imported.coverData || !imported.title) recovery.hidden=false;
    drawDigital();
  }

  fileInput.addEventListener("click",()=>{fileInput.value="";});
  fileInput.addEventListener("change",()=>{
    if (manga?.on()) {manga.importFiles(fileInput.files);return;}
    const file=fileInput.files?.[0];
    importDocument(file);
  });
  for (const type of ["dragover","dragleave","drop"]) drop.addEventListener(type,event=>{
    event.preventDefault();
    drop.dataset.dragging=String(type==="dragover");
    if (type!=="drop") return;
    if (manga?.on()) manga.importFiles(event.dataTransfer.files);
    else importDocument(event.dataTransfer.files?.[0]);
  });
  // Plusieurs tomes choisis dans la feuille « Mon Drive » (drive-ajout.js).
  drop.addEventListener("elp-tomes",event=>manga?.importFiles(event.detail?.files));
  manualTitle.addEventListener("input",()=>{
    if (!digitalBook) return;
    const changed=editedFields.get(digitalBook) || new Set();
    changed.add("title");
    editedFields.set(digitalBook,changed);
    digitalBook.title=manualTitle.value.trim();
    drawDigital();
  });
  imageInput.addEventListener("change",async()=>{
    const file=imageInput.files?.[0];
    imageInput.value="";
    if (!file || !digitalBook) return;
    const version=documentVersion;
    const ticket=++coverVersion;
    renderTask?.cancel();
    try {
      const canvas=await readCoverImage(file);
      if (!current(version) || ticket!==coverVersion) return;
      setCover(canvas,true);
      message();
      for (const page of pages.querySelectorAll("button")) page.setAttribute("aria-pressed","false");
    } catch (error) {
      if (current(version) && ticket===coverVersion) message(error.message || "Cette image est illisible.");
    }
  });
  cropped.addEventListener("click",()=>{if (trimmedCanvas){selectedCovers.add(digitalBook);showCover(trimmedCanvas);}});
  original.addEventListener("click",()=>{if (sourceCanvas){selectedCovers.add(digitalBook);showCover(sourceCanvas);}});

  editButton.addEventListener("click",()=>{
    if (editForm.hidden) startEditing();
    else applyBookEdits(true);
  });
  editForm.addEventListener("submit",event=>{
    event.preventDefault();
    applyBookEdits(true);
  });
  editFields[0].addEventListener("input",()=>editFields[0].setCustomValidity(""));
  editSummary.addEventListener("input",()=>{editSummaryChanged=true;});
  editCover.addEventListener("change",async()=>{
    const file=editCover.files?.[0];
    editCover.value="";
    if (!file || editForm.hidden) return;
    const version=++editCoverVersion;
    editCoverBusy=true;
    editCoverStatus.hidden=false;
    editCoverStatus.textContent="Préparation de la couverture…";
    try {
      const canvas=await readCoverImage(file);
      if (signal.aborted || version!==editCoverVersion) return;
      const coverData=coverImage(engine.trimCover(canvas));
      editCoverPreview.replaceChildren(drawBook({...currentBook,coverData}).querySelector(".ep-cover"));
      editCoverCanvas=canvas;
      editCoverStatus.hidden=true;
    } catch (error) {
      if (!signal.aborted && version===editCoverVersion) editCoverStatus.textContent=error.message || "Cette image est illisible.";
    } finally {
      if (version===editCoverVersion) editCoverBusy=false;
    }
  });

  const scanner=mountBookScanner(get("[data-ep-scan-dialog]"),code=>{
    query.value=code;
    showSearch();
    query.focus();
  });
  get(".ep-scan").addEventListener("click",scanner.open);
  query.addEventListener("input",()=>showSearch());
  searchForm.addEventListener("submit",event=>{event.preventDefault();showSearch({delay:0});});
  get("[data-clear-paper]").addEventListener("click",()=>{
    query.value="";
    showSearch();
    query.focus();
  });
  retrySearch.addEventListener("click",()=>showSearch({page:retryPage,delay:0}));
  moreSearch.addEventListener("click",()=>showSearch({page:searchPage+1,delay:0}));
  for (const card of cards) card.addEventListener("click",()=>showStep(card.dataset.book));
  for (const button of startButtons) {
    button.addEventListener("click",()=>{
      if (manga?.showing()) {manga.chooseStatus(button);return;}
      if (!digitalBook?.title) return;
      openBook(digitalBook,"digital",button);
      following.querySelector('input[name="ep-statut-lecture"][value="'+button.dataset.startStatus+'"]').click();
    });
  }
  // Quitter sans enregistrer : la fiche prévient avant de perdre des changements.
  const markUnsaved=event=>{
    if (stage.dataset.step!=="next" || event?.target?.name==="ep-statut-lecture") return;
    unsaved=true;
  };
  stage.addEventListener("input",markUnsaved,true);
  stage.addEventListener("change",markUnsaved,true);
  // Crayon : dès qu'un changement est fait, la pastille « Enregistrer » flotte en bas de l'écran.
  const isTouched=()=>Boolean(unsaved || tomeEditor?.dirty() || promesseForm?.isTouched?.());
  const syncTouched=()=>setTimeout(()=>stage.toggleAttribute("data-touched",stage.dataset.step==="next" && isTouched()));
  for (const type of ["input","change","click"]) stage.addEventListener(type,syncTouched);
  // Sur téléphone, « Enregistrer » qui flotte devient un rond ; arrivé à sa place, en bas, il reprend sa largeur.
  const confirmEnd=document.createElement("span");
  confirmEnd.className="ep-confirm-end";
  confirmEnd.setAttribute("aria-hidden","true");
  let floatFrame=0;
  const syncFloating=()=>{floatFrame ||= requestAnimationFrame(()=>{
    floatFrame=0;
    const zone=addButton.closest(".ep-confirm-zone");
    if (zone.nextElementSibling!==confirmEnd) zone.after(confirmEnd);
    stage.toggleAttribute("data-save-floating",stage.hasAttribute("data-touched") && confirmEnd.getBoundingClientRect().top>innerHeight-2);
  });};
  window.addEventListener("scroll",syncFloating,{passive:true,signal});
  new MutationObserver(syncFloating).observe(stage,{attributes:true,attributeFilter:["data-touched"]});
  // Crayon : chaque partie est une slide. Les onglets en haut, ou un glissé du doigt, passent de l'une à l'autre.
  const slideNames={resume:"Résumé",arcs:"Arcs",progression:"Progression",edition:"Édition",dates:"Dates",lecture:"Ma lecture",avis:"Avis",promesse:"Promesse"};
  const tabs=document.createElement("nav");
  tabs.className="ep-jump-bar";
  tabs.setAttribute("aria-label","Parties de la fiche");
  tabs.hidden=true;
  get(".ep-pal-identity").after(tabs);
  let slideKeys=[];
  let slideKey=null;
  // Ouvert depuis la fiche sur une partie précise (« Remplir ce qu'il me promet ») : on y va dès qu'elle apparaît.
  let wantedSlide=initialSlide;
  const pileCrayon=()=>stage.hasAttribute("data-crayon") && stage.hasAttribute("data-pal") && !stage.hasAttribute("data-in-progress") && !stage.hasAttribute("data-finished");
  // Les morceaux du formulaire et la partie à laquelle chacun appartient.
  function slideUnits(){
    const units=[];
    const push=(element,key)=>{if(element)units.push([element,key]);};
    push(get(".ep-pal-summary"),"resume");
    // Série de manga : l'onglet Arcs, « Où tu en es dans le tome » avec la progression, les tomes marquants avec l'avis.
    const mangaUnits=manga?.units();
    if (mangaUnits) push(mangaUnits.arcs,"arcs");
    // Livre à lire : « Mes repères de lecture » (sortie, priorité, pages) ouvre l'onglet « En bref ».
    if (pileCrayon()) push(get(".ep-pal-identity .reperes"),"edition");
    push(get(".ep-edition-section"),"edition");
    push(progressStart,"progression");
    if (mangaUnits) push(mangaUnits.where,"progression");
    if (mangaUnits?.chapters) push(mangaUnits.chapters,"progression");
    push(journalHost,"progression");
    // Série de manga modifiée : « Tome par tome » sous la progression (série en cours) ; dans « Ma lecture » quand elle est lue.
    if (mangaUnits?.tomes && selectedStatus==="reading") push(mangaUnits.tomes,"progression");
    // Livre lu : les dates, la note et le coup de cœur partagent un onglet, avant l'avis.
    const dates=stage.hasAttribute("data-finished") ? "lecture" : "dates";
    const status=get(".ep-status-section");
    const fields=status?.querySelector("[data-reading-fields]");
    for (const child of status?.children || []) {
      if (child!==fields) {push(child,dates);continue;}
      for (const field of child.children) push(field,field.matches(".ep-finished-opinion,.mg-marks")?"avis":dates);
    }
    push(get(".ep-promesse"),"promesse");
    return units;
  }
  function showSlides(){
    const ongoingCrayon=stage.hasAttribute("data-crayon") && stage.hasAttribute("data-in-progress") && !journalHost.hidden;
    if (ongoingCrayon && startField.parentElement!==progressStart) {progressStart.append(startField);startLabel.textContent="Commencé le";readingFields.refreshStart();}
    else if (!ongoingCrayon && startField.parentElement===progressStart) {startHome.after(startField);startLabel.textContent=startCaption;readingFields.refreshStart();}
    progressStart.hidden=!ongoingCrayon;
    if (ongoingCrayon) {const label=manga?.owns(currentBook) && !manga.solo?.() ? "Série commencée le" : "Commencé le";if (startLabel.textContent!==label) startLabel.textContent=label;}
    const units=slideUnits();
    for (const [element] of units) element.classList.remove("ep-slide-off");
    const keys=[];
    if (stage.hasAttribute("data-crayon")) for (const [element,key] of units) if (!keys.includes(key) && element.getClientRects().length) keys.push(key);
    if (wantedSlide && keys.includes(wantedSlide)) {slideKey=wantedSlide;wantedSlide=null;}
    else if (!keys.includes(slideKey)) slideKey=keys[0] ?? null;
    tabs.hidden=keys.length<2;
    journalHost.toggleAttribute("data-in-tabs",!tabs.hidden);
    // Une partie encore cachée (elle arrive plus tard, comme « Promesse ») n'est pas repliée : quand elle apparaît, son onglet s'ajoute.
    if (!tabs.hidden) for (const [element,key] of units) element.classList.toggle("ep-slide-off",keys.includes(key) && key!==slideKey);
    const brief=stage.hasAttribute("data-pal");
    // Livre à lire : les onglets passent juste avant « Mes repères de lecture », qui fait partie de « En bref ».
    const reperes=get(".ep-pal-identity .reperes");
    if (pileCrayon() && reperes) {if (tabs.nextElementSibling!==reperes) reperes.before(tabs);}
    else if (tabs.previousElementSibling!==get(".ep-pal-identity")) get(".ep-pal-identity").after(tabs);
    // Avec des onglets, le message de recherche passe une seule fois au-dessus d'eux.
    // Série de manga à lire : le message passe sous les onglets (validé avec la lectrice).
    if (!tabs.hidden && manga?.noteAfterTabs()) {if (tabs.nextElementSibling!==analysisNote) tabs.after(analysisNote);}
    else if (!tabs.hidden) {if (tabs.previousElementSibling!==analysisNote) tabs.before(analysisNote);}
    else if (analysisHome.nextSibling!==analysisNote) analysisHome.after(analysisNote);
    analysisNote.classList.toggle("is-above-tabs",!tabs.hidden);
    const tabsId=keys.join()+(brief ? ":en-bref" : "");
    if (tabs.dataset.keys!==tabsId) {
      tabs.dataset.keys=tabsId;
      slideKeys=keys;
      tabs.replaceChildren(...keys.flatMap((key,index)=>{
        const button=document.createElement("button");
        button.type="button";
        button.textContent=key==="edition" && brief ? "En bref" : slideNames[key];
        button.dataset.slide=key;
        if (!index) return [button];
        const star=document.createElement("span");
        star.setAttribute("aria-hidden","true");
        star.textContent="✦";
        return [star,button];
      }));
    }
    for (const button of tabs.querySelectorAll("button")) {
      if (button.dataset.slide===slideKey) button.setAttribute("aria-current","true");
      else button.removeAttribute("aria-current");
    }
  }
  function goToSlide(key){
    if (!key || key===slideKey || !slideKeys.includes(key)) return;
    const forward=slideKeys.indexOf(key)>slideKeys.indexOf(slideKey);
    slideKey=key;
    showSlides();
    // La nouvelle partie arrive du côté où l'on va.
    for (const [element,unitKey] of slideUnits()) if (unitKey===key) {
      element.classList.remove("ep-slide-in-next","ep-slide-in-prev");
      void element.offsetWidth;
      element.classList.add(forward?"ep-slide-in-next":"ep-slide-in-prev");
    }
    // Si l'on était descendue, la page revient juste sous les onglets.
    const under=(tabs.previousElementSibling || get(".ep-pal-identity")).getBoundingClientRect().bottom+scrollY;
    if (scrollY>under) window.scrollTo({top:under,behavior:"instant"});
  }
  tabs.addEventListener("click",event=>goToSlide(event.target.closest("[data-slide]")?.dataset.slide));
  let swipe=null;
  following.addEventListener("touchstart",event=>{
    const target=event.target;
    const busy=target.closest(".ep-promesse,.ep-pal-identity,.ep-jump-bar,input,[contenteditable],.ep-picker-list,[data-rating-stars]")
      || target.closest("textarea")===document.activeElement && document.activeElement;
    swipe=tabs.hidden || event.touches.length!==1 || busy ? null : {x:event.touches[0].clientX,y:event.touches[0].clientY};
  },{passive:true,signal});
  following.addEventListener("touchend",event=>{
    if (!swipe) return;
    const dx=event.changedTouches[0].clientX-swipe.x;
    const dy=event.changedTouches[0].clientY-swipe.y;
    swipe=null;
    if (Math.abs(dx)<60 || Math.abs(dx)<Math.abs(dy)*1.5) return;
    goToSlide(slideKeys[slideKeys.indexOf(slideKey)+(dx<0?1:-1)]);
  },{passive:true,signal});
  // Une fois collés en haut, les onglets couvrent aussi la zone de l'encoche.
  let stuckFrame=0;
  window.addEventListener("scroll",()=>{stuckFrame ||= requestAnimationFrame(()=>{
    stuckFrame=0;
    if (!tabs.hidden) tabs.toggleAttribute("data-stuck",tabs.getBoundingClientRect().top<=parseFloat(getComputedStyle(tabs).top)+1 && scrollY>0);
  });},{passive:true,signal});
  const slideWatch=new ResizeObserver(()=>requestAnimationFrame(showSlides));
  slideWatch.observe(following);
  signal.addEventListener("abort",()=>slideWatch.disconnect(),{once:true});
  const leaveDialog=document.createElement("dialog");
  leaveDialog.className="finished-choice ep-quitter";
  leaveDialog.setAttribute("aria-labelledby","ep-quitter-titre");
  leaveDialog.innerHTML='<h2 id="ep-quitter-titre">Quitter ?</h2><p>Tes changements ne sont pas enregistrés.</p>'+
    '<button type="button" data-leave="save">Enregistrer</button><button type="button" data-leave="quit" class="ep-quitter-perdre">Quitter sans enregistrer</button>'+
    '<button type="button" data-leave="stay" class="ep-quitter-rester">Continuer</button>';
  stage.append(leaveDialog);
  let leaveThen=null;
  // Quitter pendant l'ajout de plusieurs tomes arrête la suite : elle est prévenue, et choisit (M6).
  const stopDialog=document.createElement("dialog");
  stopDialog.className="finished-choice ep-quitter";
  stopDialog.setAttribute("aria-labelledby","ep-arreter-titre");
  stopDialog.innerHTML='<h2 id="ep-arreter-titre">L’ajout n’est pas fini</h2><p></p>'+
    '<button type="button" data-stop="stay">Laisser finir</button><button type="button" data-stop="quit" class="ep-quitter-perdre">Arrêter et quitter</button>';
  stage.append(stopDialog);
  function askStop(state,then) {
    const many=state.total>1, noun=state.chapters ? "chapitre" : "tome";
    stopDialog.querySelector("h2").textContent=state.total ? "L’ajout n’est pas fini" : "L’enregistrement n’est pas fini";
    stopDialog.querySelector("p").textContent=!state.total ? "Si tu quittes maintenant, une partie de tes changements ne sera pas enregistrée."
      : many ? (state.sent ? `${state.sent} ${noun}${state.sent>1 ? "s" : ""} sur ${state.total} ${state.sent>1 ? "sont ajoutés" : "est ajouté"}. ` : `Tes ${state.total} ${noun}s ne sont pas encore ajoutés. `)+"Si tu quittes maintenant, les suivants ne le seront pas."
      : `Ton ${noun} n’est pas encore ajouté. Si tu quittes maintenant, il ne le sera pas.`;
    stopDialog.onclick=event=>{
      const choice=event.target.closest("[data-stop]")?.dataset.stop;
      if (!choice) return;
      stopDialog.close();
      if (choice==="quit") {unsaved=false;stage.removeAttribute("data-touched");then();}
    };
    if (!stopDialog.open) stopDialog.showModal();
  }
  stopDialog.addEventListener("keydown",event=>{if(event.key==="Escape")event.stopPropagation()});
  leaveDialog.addEventListener("click",event=>{
    const choice=event.target.closest("[data-leave]")?.dataset.leave;
    if (!choice) return;
    leaveDialog.close();
    if (choice==="quit") {unsaved=false;stage.removeAttribute("data-touched");leaveThen?.();}
    else if (choice==="save") addButton.click();
    leaveThen=null;
  });
  leaveDialog.addEventListener("keydown",event=>{if(event.key==="Escape")event.stopPropagation()});
  function guardLeave(then) {
    const running=manga?.saving?.();
    if (running) {askStop(running,then);return;}
    const touched=unsaved || tomeEditor?.dirty() || promesseForm?.isTouched?.();
    if (!touched || stage.dataset.step!=="next" || addButton.disabled) {then();return;}
    leaveThen=then;
    leaveDialog.showModal();
  }
  function returnToResults() {
    if(initialBook){guardLeave(close);return;}
    if (addButton.disabled || !applyBookEdits()) return;
    showStep(lastStep);
    window.scrollTo({top:originScroll,behavior:"instant"});
    origin?.focus({preventScroll:true});
  }
  back.addEventListener("click",returnToResults);
  paperBack.addEventListener("click",returnToResults);
  exit.addEventListener("click",()=>guardLeave(close));
  get("[data-add-home]").addEventListener("click",()=>guardLeave(home));
  const menu=get("[data-add-menu]");
  menu.addEventListener("click",()=>manga?.saving?.() ? guardLeave(close) : openSidebar(menu));
  stage.addEventListener("keydown",event=>{
    if (event.defaultPrevented || event.key!=="Escape" || scanner.active()) return;
    if (pickers.closeMenu(true)) event.preventDefault();
    else if (!editForm.hidden) {
      setEditing(false);
      editButton.focus({preventScroll:true});
      event.preventDefault();
    }
    else guardLeave(close);
  });
  let tomeScroll=0;
  function writeTomeRecap() {
    if (!currentBook || addButton.disabled || !applyBookEdits() || !readingFields.values()) return;
    if (!tomeEditor) {
      tomeEditor=window.mountTomeRecap({
        host:stage.parentElement,
        book:currentBook,
        signal,
        mode:'write',
        canRead:false,
        confirmLeave:false,
        // La couverture du petit livre reprend la note, le coup de cœur et la date de fin du formulaire.
        details:()=>readingFields.values() || {},
        onSidebar:opener=>openSidebar(opener),
        onBack() {
          if (addButton.disabled) return;
          tomeEditor.node.hidden=true;
          stage.hidden=false;
          window.scrollTo({top:tomeScroll,behavior:'instant'});
          addButton.focus({preventScroll:true});
        },
        onSave(tomeRecap,report) {return submitBook(tomeRecap,report);},
      });
    }
    tomeScroll=window.scrollY;
    stage.hidden=true;
    tomeEditor.node.hidden=false;
    window.scrollTo({top:0,behavior:'instant'});
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      tomeEditor.node.animate?.([{opacity:0,transform:'translateX(9px)'},{opacity:1,transform:'translateX(0)'}],{duration:165,easing:'ease-out'});
    }
    tomeEditor.focus();
  }
  addButton.addEventListener('click',()=>{
    if ((!initialBook || finishing) && selectedStatus==='finished' && !isMangaBook(currentBook)) writeTomeRecap();
    else void submitBook();
  });
  async function submitBook(tomeRecap,report){
    if (!currentBook || addButton.disabled || !applyBookEdits()) return false;
    if (manga?.owns(currentBook)) {
      const updateStatus=text=>{saveStatus.textContent=text;report?.(text);};
      addButton.disabled=true;
      following.inert=true;
      try {return await manga.save(tomeRecap,updateStatus);}
      finally {following.inert=false;addButton.disabled=false;}
    }
    if (['to-read','reading'].includes(selectedStatus) && !currentBook.title?.trim()) {
      saveStatus.textContent="Renseigne le titre du livre avant de l’ajouter.";palIdentity.focusTitle();return;
    }
    const book=currentBook;
    const reading=readingFields.values();
    if (!reading) return false;
    // En modification, la fiche fusionne la promesse enregistrée : les pages saisies doivent y passer aussi.
    if ((initialBook && selectedStatus!=="to-read") || (!initialBook && ["reading","finished"].includes(selectedStatus))) {
      const edited=editedFields.get(book);
      const promise={};
      if (edited?.has("pageCount")) promise.pages=book.pageCount;
      // « En bref » du crayon : le côté sombre et le piment vont dans « Ce qu'il me promet ».
      if (edited?.has("noirceur")) promise.noirceur=book.promesse?.noirceur ?? null;
      if (edited?.has("spice")) promise.spice=book.promesse?.spice ?? null;
      if (Object.keys(promise).length) reading.promesse=promise;
    }
    if (selectedStatus==='finished' && tomeRecap) reading.tomeRecap=tomeRecap;
    if(selectedStatus==='reading'){const values=journal.values();if(!values)return;Object.assign(reading,values);}
    if (book.audio) reading.listening={minutes:Math.round(book.audio.seconds/60),...(book.voices?.length ? {voices:book.voices} : {})};
    else if (heardBook===book && !heardLine.hidden) reading.listening={elsewhere:true,...(heardMinutes ? {minutes:heardMinutes} : {})};
    const pile=selectedStatus==="to-read";
    const collection=initialBook && !folderPicker.changed() ? undefined : folderPicker.id();
    addButton.disabled=true;
    const updateStatus=text=>{
      saveStatus.textContent=text;
      report?.(text);
    };
    updateStatus("Préparation de la fiche…");
    following.inert=true;
    try {
      await prepareMetadata(book);
      if (pile && !signal.aborted && book===currentBook) {
        await formReady;
        await pendingPromesse;
        const promesse=promesseForm?.values();
        reading.pagesEdited=editedFields.get(book)?.has('pageCount') || false;
        if (promesse || reading.pagesEdited) reading.promesse={...promesse,pages:book.pageCount ?? (reading.pagesEdited ? null : promesse?.pages)};
      }
      if (signal.aborted || book!==currentBook) return false;
      if (book===digitalBook && !book.distinct && findTwin) {
        const twin=await findTwin(book);
        if (signal.aborted || book!==currentBook || book!==digitalBook) return false;
        if (twin) {
          twins.set(book,twin);
          if (tomeEditor) tomeEditor.node.hidden=true;
          stage.hidden=false;
          showStep("digital");
          drawDigital();
          window.scrollTo({top:0,behavior:"instant"});
          (twinOpen.hidden ? exit : twinOpen).focus({preventScroll:true});
          return false;
        }
      }
      await saveBook(book,reading,collection,()=>!signal.aborted && book===currentBook,(sent,total)=>{
        if (signal.aborted || book!==currentBook) return;
        updateStatus(sent<total ? "Envoi du fichier · "+Math.floor(100*sent/total)+" %" : "Enregistrement de la fiche…");
      });
      return true;
    } catch {
      if (!signal.aborted) updateStatus("Enregistrement impossible. Vérifie l’espace disponible, puis réessaie.");
      return false;
    } finally {
      following.inert=false;
      addButton.disabled=false;
    }
  }
  // « Modifier ma fiche » d'un tome de manga : le formulaire de la série, pré-rempli (choix de la lectrice, 19 déc.).
  const mangaSeries=initialBook && !finishing && patchTomes && globalThis.ElpMangaAjout &&
    globalThis.ElpMangaSerie?.mangaContext?.(initialBook,libraryBooks?.() || []);
  const mangaEdit=Boolean(mangaSeries && (mangaSeries.numbered.length || mangaSeries.chapters.length));
  // Webtoon sans fichier (une fiche comptée en chapitres) : le formulaire « Plus simple » (choix de la lectrice, 19 déc.).
  const webtoonEdit=Boolean(initialBook && !finishing && patchTomes && globalThis.ElpMangaAjout && !mangaEdit &&
    (initialBook.genres || []).some(genre=>/webtoon/i.test(genre)) && !String(initialBook.saga || initialBook.series || "").trim());
  if (!initialBook || mangaEdit || webtoonEdit) manga=globalThis.ElpMangaAjout?.mount({
    stage,signal,engine,drawBook,drop,fileInput,fileChoice,fileLimit,digitalPreview,readingQuestion,startStatuses,startButtons,otherFile,pageQuestion,
    following,palHost,journal,journalHost,analysisIssue,completedMetadata,pendingMetadata,message,showDropError,libraryBooks,saveTomes,replaceChapters,linkFile,fileGone,
    hasBook:()=>Boolean(digitalBook),
    currentBook:()=>currentBook,
    status:()=>selectedStatus,
    values:()=>readingFields.values(),
    journalValues:()=>journal.values(),
    folderId:()=>folderPicker.id(),
    edited:(book,name)=>Boolean(editedFields.get(book)?.has(name)),
    touched:()=>{unsaved=true;},
    refresh:book=>{if (currentBook===book) renderBook(book);},
    openSeries(book,status,trigger){
      openBook(book,"digital",trigger);
      following.querySelector('input[name="ep-statut-lecture"][value="'+status+'"]').click();
    },
    prefill(book,status){
      if (status==="finished") readingFields.setFinishedDetails(book);
      else if (status==="reading") readingFields.setStart(book);
    },
    setFinish:value=>readingFields.setFinish(value),
    folderChange:()=>folderPicker.changed() ? folderPicker.id() : undefined,
    patchTomes,
  }) || null;
  // « Sans fichier » (choix de la lectrice, 18 déc.) : onglets sous Roman | Manga | Webtoon, recherche sans fichier.
  const noFile=!initialBook && manga ? globalThis.ElpSansFichier?.mount({
    stage,signal,manga,pageQuestion,digital,paper,fileChoice,showStep,saveTomes,libraryBooks,drawBook,
    folderId:()=>folderPicker.id(),
    step:()=>stage.dataset.step,
    linkTo,
  }) : null;
  if (linkTo && manga) {
    const kind=(linkTo.genres || []).some(genre=>/webtoon/i.test(genre)) ? "webtoon" : globalThis.ElpMangaSerie?.isManga?.(linkTo) || /^(cbz|cbr)$/i.test(linkTo.format || "") ? "manga" : "roman";
    if (kind!=="roman") manga.setKind(kind);
    // On relie un fichier à une fiche précise : pas de choix Roman | Manga | Webtoon, la question nomme le livre.
    if (manga.seg) manga.seg.hidden=true;
    const series=kind==="manga" ? String(linkTo.saga || linkTo.series || "").trim() : "";
    linkQuestion=series ? "Choisis les fichiers de «\u00a0"+series+"\u00a0»" : "Choisis le fichier de «\u00a0"+(linkTo.title || "ce livre")+"\u00a0»";
    if (manga.lockQuestion) manga.lockQuestion(linkQuestion); else pageQuestion.textContent=linkQuestion;
  }
  // Volet « Ajouter le fichier » de la fiche : le fichier de l'appareil est déjà choisi, ou le Drive s'ouvre tout seul.
  if (linkTo && linkStart?.files?.length) {
    setTimeout(()=>{
      if (signal.aborted) return;
      if (manga?.on()) manga.importFiles(linkStart.files);
      else importDocument(linkStart.files[0]);
    },0);
  } else if (linkTo && linkStart?.drive) {
    const openDrive=()=>{
      const frame=stage.querySelector("[data-ep-file-choice] .ep-drop[data-drive]");
      if (frame) frame.click();
      return Boolean(frame);
    };
    if (!openDrive()) {
      const watch=new MutationObserver(()=>{ if (openDrive()) watch.disconnect(); });
      watch.observe(stage,{attributes:true,attributeFilter:["data-drive"]});
      setTimeout(()=>watch.disconnect(),5000);
      signal.addEventListener("abort",()=>watch.disconnect(),{once:true});
    }
  }
  readingFields.clear();
  if((mangaEdit && manga?.editSeries(initialBook)) || (webtoonEdit && manga?.editWebtoon(initialBook))){
    palTitle.textContent="Modifier ma fiche";
    addButton.querySelector(".collection-submit").lastChild.textContent="Enregistrer les modifications";
  }else if(initialBook){
    const draft=structuredClone(initialBook);
    draft.series=draft.saga ?? draft.series ?? "";
    draft.promesse ??= {};
    draft.pageCount ??= draft.promesse.pages || draft.pages;
    palTitle.textContent=finishing?"Fin de lecture":"Modifier ma fiche";
    const caption=addButton.querySelector(".collection-submit");
    caption.lastChild.textContent=finishing?"Suivant":"Enregistrer les modifications";
    completedMetadata.add(draft);
    openBook(draft,"digital",null);
    if(draft.status==='En cours'){
      following.querySelector('[name="ep-statut-lecture"][value="reading"]').click();
      readingFields.setStart(draft);
    }
    if(draft.status==='Terminé'){
      readingFields.setFinishedDetails(draft);
      following.querySelector('[name="ep-statut-lecture"][value="finished"]').click();
    }
  }else showStep("digital",false);
  unsaved=false;
  stage.removeAttribute("data-touched");
  refreshIcons();
  exit.focus({preventScroll:true});

  return ()=>{
    lifecycle.abort();
    tomeEditor?.destroy();
    clearTimeout(searchTimer);
    searchRequest?.abort();
    releasePdf();
    scanner.stop();
  };
}
