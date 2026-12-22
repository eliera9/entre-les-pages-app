// Reopening a book must wait for its previous reader's pending writes.
const readerAnnotationWriteQueues = new Map();

function mountReaderAnnotations({root,app,book,storage,save:saveBook,navigate,describeRecapPosition,signal,refreshIcons,onBookmark}) {
  const config = {"colors":[["Rose poudré","#d1aab6"],["Rose boisé","#b77b8d"],["Lilas doux","#c4a7cb"],["Sauge","#a7ad94"],["Miel","#d8b578"],["Sable","#d1b49c"],["Vieux rose","#c58a9c"],["Framboise","#b65c7c"],["Lavande","#ab9acf"],["Prune","#8e6384"],["Bleu brume","#adc6d8"],["Bleu ardoise","#788fa9"],["Vert amande","#c4ceaa"],["Eucalyptus","#83aea0"],["Pêche","#efb9a4"],["Terracotta","#c78772"],["Vanille","#ebd7a4"],["Taupe","#aa968b"]],"tools":[["surligner","Surligner"],["souligner","Souligner"],["entourer-le-texte","Entourer le texte"],["symbole","Symbole"],["note-de-passage","Note de passage"],["note-de-page","Note de page"],["note-de-chapitre","Note de chapitre"],["marque-page","Marque-page"],["passage-favori","Passage favori"],["citation","Citation"],["etiquette-personnalisee","Étiquette personnalisée"]]};
  const preferences = {color:config.colors[0][1],strength:"light",shape:"rounded"};
  const one = selector => root.querySelector(selector);
  const all = selector => [...root.querySelectorAll(selector)];
  const reader = one(".reader");
  const sheet = one(".sheet");
  const rail = one("[data-rail]");
  const views = all("[data-view]");
  const fiche = one("[data-fiche]");
  const savedSection = one("[data-annotation-recap]");
  fiche.setAttribute("aria-controls",savedSection.id);
  const page = one("[data-page]");
  const ribbonOpen = one("[data-ribbon-open]");
  const ribbon = one("[data-bookmark]");
  const ribbonMarker = one("[data-ribbon-note-mark]");
  const ribbonPanel = one("[data-ribbon-panel]");
  const ribbonChoices = one("[data-ribbon-choices]");
  const ribbonEntry = one("[data-ribbon-entry]");
  const ribbonText = one("[data-ribbon-text]");
  const ribbonSave = one("[data-ribbon-save]");
  const ribbonDrafts = new Map();
  let ribbonScope = null;
  const marginReperes = one("[data-margin-reperes-layer]");
  const reading = one("[data-reading]");
  let sections = [];
  let sectionTexts = [];
  let offsets = [0];
  let current = null;
  let state = {annotations:[],placement:[],bookmarked:false};
  let recapMetadata = {};
  let persisted = {};
  let writeQueue = readerAnnotationWriteQueues.get(book.id)?.promise || Promise.resolve();
  // Ce que la liseuse a déjà vu de chaque chapitre : le reste, ajouté sur l'autre appareil, n'est jamais pris pour une suppression.
  const seenEntries = new Map();
  const toolLabels = new Map(config.tools);
  toolLabels.set("crochet-en-marge","Crochet");
  toolLabels.set("repere-tampon","Repère");
  const bookmarkNoteTypes = new Set(["note-de-page","note-de-chapitre"]);
  const contextualTools = new Set(["note-de-passage","passage-favori","citation",...bookmarkNoteTypes]);
  const railTools = config.tools.filter(([slug]) => !contextualTools.has(slug) && slug !== "etiquette-personnalisee");
  railTools.push(["crochet-en-marge","Crochet"]);
  railTools.push(["repere-tampon","Repère"]);
  const toolButtons = new Map();
  const symbols = [
    ["♡","J’ai adoré ce passage"],["☺","Ça m’a fait rire"],["!","Ça m’a surprise"],
    ["ϟ","Ce passage m’a tenue en haleine"],["×","Je ne suis pas convaincue"],
    ["✧","Passage important"],["?","Quelque chose m’interroge"],["⌕","Indice ou théorie"],
    ["♙","Détail sur un personnage"],["❝","Formulation que j’aime"]
  ];
  const symbolNames = new Map(symbols);
  const notes = new Map([
    ["note-de-passage",() => ""],["note-de-page",pageLabel],["note-de-chapitre",chapterLabel]
  ]);
  const textTools = new Map([["surligner","highlight"],["souligner","underline"],["entourer-le-texte","circle"],["crochet-en-marge","bracket"]]);
  const panelViews = new Map([["etiquette-personnalisee","editor"],["symbole","symbol"]]);
  function pageLabel() { return current?.label || ""; }
  function chapterLabel() { return current?.chapter?.label || ""; }
  let leafStart = 0, leafEnd = Infinity;
  function onLeaf(item) {
    return item.range ? item.range.end > leafStart && item.range.start < leafEnd :
      (item.offset || 0) >= leafStart && (item.offset || 0) < leafEnd;
  }
  function bookmarkKey() {
    if (!current || (leafStart === 0 && bookmarkValue(current.key))) return current?.key;
    const prefix = current.key + '@';
    const saved = Object.keys(book.bookmarkMap || {}).find(key => key.startsWith(prefix) &&
      bookmarkValue(key) && onLeaf({offset:Number(key.slice(prefix.length))}));
    return saved || (leafStart ? prefix + leafStart : current.key);
  }
  function setLeaf(start,end) {
    if (!current) return;
    leafStart = start; leafEnd = end;
    state.bookmarked = bookmarkValue(bookmarkKey());
    renderRibbon();
    renderText();
    renderFooter();
    renderPageAnnotations();
    resize();
  }
  function characterRect(offset) {
    if (!sections.length || offset < 0) return null;
    let low = 0, high = sections.length - 1;
    while (low < high) {
      const mid = Math.floor((low+high)/2);
      if (offsets[mid+1] <= offset) low = mid+1;
      else high = mid;
    }
    const range = document.createRange();
    for (let i=low; i<sections.length; i++) {
      const walker = document.createTreeWalker(sections[i].slot,NodeFilter.SHOW_TEXT,{
        acceptNode(node) {return node.parentElement.closest('[data-reading-decoration]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;}
      });
      let base = offsets[i];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const at = Math.max(0,offset-base);
        base += node.length;
        if (at >= node.length) continue;
        range.setStart(node,at); range.setEnd(node,at+1);
        const rect = range.getClientRects()[0];
        if (rect) return rect;
      }
    }
    return null;
  }
  function bookmarkNoteFor(slug) {
    return slug === "note-de-chapitre" ? current?.chapter && persisted[current.chapter.key]?.note :
      state.annotations.find(item => item.slug === slug && onLeaf(item));
  }
  const assist = one("[data-tool-hint]");
  const status = one("[data-status]");
  const editor = one("[data-view=editor]");
  const tagName = one("[data-tag-name]");
  const save = one("[data-save]");
  const meaning = one("[data-meaning]");
  const pageMeaning = one("[data-page-meaning]");
  const ghost = one("[data-ghost]");
  const tagTrack = one("[data-tags]");

  let view = "reading";
  let tool = null;
  let pending = null;
  let selectedRange = null;
  let selectionTimer;
  let currentEditor = null;
  let editedAnnotation = null;
  let activeTag = null;
  let eraseMode = false;
  let deletionBusy = false;
  let deleteMessage = "";
  const NOTICE_DELAY = 3000;
  let shownNotice = "|0", noticeExpired = false, noticeTimer = 0;
  signal.addEventListener("abort",() => clearTimeout(noticeTimer),{once:true});
  const undoStack = [];
  const bookmarkOverrides = new Map();
  let annotationGeometry = [];
  let decorationFrame = 0;
  let deleteGesture = null;

  function span(className,text = "") {
    const item = document.createElement("span");
    item.className = className;
    item.textContent = text;
    return item;
  }
  function art(id) {
    if (id === "crochet-en-marge") {
      const icon = vector("svg",{class:"bracket-icon",viewBox:"0 0 20 20",width:17,height:17,"aria-hidden":"true",focusable:"false"});
      icon.append(vector("path",{d:"M13 3H8Q6 3 6 5V15Q6 17 8 17H13",fill:"none",stroke:"currentColor","stroke-width":1.5,"stroke-linecap":"round","stroke-linejoin":"round"}));
      return icon;
    }
    const icon = span("line-art");
    icon.dataset.art = id;
    icon.setAttribute("aria-hidden","true");
    return icon;
  }
  function symbolArt(glyph) {
    const icon = span("symbol-art");
    icon.dataset.symbolArt = glyph;
    icon.setAttribute("aria-hidden","true");
    return icon;
  }
  function button(label,className) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = className + " cursor-interaction";
    if (label) item.textContent = label;
    return item;
  }
  function announce(text) {
    status.textContent = text;
  }
  function vector(name,attributes = {}) {
    const node = document.createElementNS("http://www.w3.org/2000/svg",name);
    for (const [key,value] of Object.entries(attributes)) node.setAttribute(key,String(value));
    return node;
  }

  const toolbarShapes = {
    surligner:"M3 16 2 21l5-1L17 10a1.4 1.4 0 0 0 0-2l-3-3a1.4 1.4 0 0 0-2 0L3 14Zm0-2 4 4m3-11 5 5",
    souligner:"M3 9q3-2.8 6.2-.3t6.6.6M3 13q3-2.3 6.5 0t6 .6M3 18h15",
    symbole:"M5.5 19v-4h3l1.5-2-1.4-2.6a3 3 0 1 1 4.8 0L12 13l1.5 2h3v4Z",
    "marque-page":"M6 5h9v15l-4.5-3.4L6 20Z",
    "entourer-le-texte":"M10.8 4h.1M6.9 5h.1M4.2 7.8h.1M3.2 11.5h.1M4.2 15.3h.1M7 18.2h.1M10.8 19.2h.1M14.5 18.2h.1M17.3 15.3h.1M18.4 11.5h.1M7 12.3q1.8-2.2 3.4-.6t3.6-1.4",
    "crochet-en-marge":"M14 5H9q-2 0-2 2v10q0 2 2 2h5",
    "repere-tampon":"M3.5 11.2V4.6a1.1 1.1 0 0 1 1.1-1.1h6.6l8.6 8.6a1.1 1.1 0 0 1 0 1.6l-6.5 6.5a1.1 1.1 0 0 1-1.6 0ZM7.8 7.8h.1",
    corbeille:"M4.5 8h12m-10.8 0 1 12h8l1-12M8 8V5h5v3m-4 3.3v5.4m3-5.4v5.4"
  };
  function toolbarArt(id) {
    const shape = toolbarShapes[id];
    if (!shape) return art(id);
    const icon = vector("svg",{class:"reader-toolbar-icon",viewBox:"0 0 24 24",width:20,height:20,fill:"none",
      stroke:"currentColor","stroke-width":1.35,"stroke-linecap":"round","stroke-linejoin":"round",
      "aria-hidden":"true",focusable:"false"});
    icon.append(vector("path",{d:shape}));
    icon.append(vector("path",{d:"M20 2.5l.7 1.7 1.8.7-1.8.7-.7 1.7-.7-1.7-1.8-.7 1.8-.7Z","stroke-width":.85}));
    icon.append(vector("circle",{cx:22,cy:9,r:.65,fill:"currentColor",stroke:"none"}));
    return icon;
  }

  function syncChrome() {
    fiche.setAttribute("aria-expanded",String(recap.isOpen()));
    for (const [id] of panelViews) {
      const control = toolButtons.get(id);
      const inOptions = id === "symbole" && configuring === id;
      control?.setAttribute("aria-expanded",String(inOptions || (!sheet.hidden && tool === id)));
      if (id === "symbole") control?.setAttribute("aria-controls",inOptions ? options.id : sheet.id);
    }
  }

  for (const [index,[slug,label]] of railTools.entries()) {
    const item = button("","rail-button");
    item.dataset.tool = slug;
    item.setAttribute("aria-label",label);
    item.setAttribute("data-tooltip",label);
    item.setAttribute("data-tooltip-placement","left");
    item.tabIndex = index === 0 ? 0 : -1;
    item.append(toolbarArt(slug));
    if (textTools.has(slug) || slug === "marque-page") item.setAttribute("aria-pressed","false");
    if (panelViews.has(slug)) {
      item.setAttribute("aria-controls",sheet.id);
      item.setAttribute("aria-expanded","false");
    }
    item.addEventListener("focus",() => {
      for (const other of toolButtons.values()) other.tabIndex = other === item ? 0 : -1;
      deleteTool.tabIndex = -1;
    });
    item.addEventListener("click",() => {
      if (!current) return;
      if (!options.hidden) {
        closeOptions();
        return;
      }
      openTool(slug);
    });
    toolButtons.set(slug,item);
    rail.append(item);
  }
  const layout = one(".reader-layout");
  const readingColumn = one(".reading-column");
  const linkMenu = one("[data-link-actions]");
  const linkShortcuts = one("[data-link-shortcuts]");
  const linkEntry = one("[data-link-entry]");
  const linkBack = one("[data-entry-back]");
  const linkCheck = one("[data-entry-check]");
  const linkNext = one("[data-entry-next]");
  const inlineNote = one("[data-inline-note]");
  const repereFields = one("[data-repere-fields]");
  const reperePicker = one("[data-repere-picker]");
  const repereTrigger = one("[data-repere-trigger]");
  const repereTriggerLabel = one("[data-repere-trigger-label]");
  const repereOptions = one("[data-repere-options]");
  const repereCustom = one("[data-repere-custom]");
  const repereName = one("[data-repere-name]");
  let repereStep = "type";
  let repereType = "";
  let repereChoice = "";
  let matchingReperes = [];
  let pickedRepere = false;
  const repereSymbols = {
    personnage:"♙",decor:"map-pin",indice:"⌕",objet:"key-round",
    evenement:"✧",relation:"♡",autre:"etiquette-personnalisee"
  };
  let repereCatalog = [];
  const repereLabels = new Map([
    ["personnage","Personnage"],["decor","Décor"],["indice","Indice"],["objet","Objet"],
    ["evenement","Événement"],["relation","Relation"],["autre","Autre type…"]
  ]);
  const reperePlaceholders = {
    personnage:"Nom du personnage",decor:"Nom du décor",indice:"Nom de l’indice",
    objet:"Nom de l’objet",evenement:"Nom de l’événement",relation:"Nom de la relation"
  };
  const linkSave = one("[data-link-save]");
  const linkDrafts = new WeakMap();
  let linkHighlight = null;
  let activeLinkEntry = null;
  const newId = () => crypto.randomUUID();
  const options = one("[data-pin-options]");
  const pinToggle = one("[data-pin-toggle]");
  const pinClose = one("[data-pin-close]");
  const replacement = one("[data-pin-replace]");
  const pinChoices = one("[data-pin-choices]");
  const pinStatus = one("[data-pin-status]");
  const contourPreview = one("[data-contour-preview]");
  const trashHelp = one("[data-trash-help]");
  const symbolView = one('[data-view="symbol"]');
  const symbolHome = symbolView.previousElementSibling;
  let shortSymbolTab = null;
  const bookmarkNotes = one("[data-bookmark-notes]");
  const bookmarkNoteButtons = all("[data-bookmark-note]");
  const pinned = document.createElement("div");
  const rest = document.createElement("div");
  pinned.className = "rail-pinned";
  pinned.setAttribute("role","group");
  pinned.setAttribute("aria-label","Outils épinglés");
  rest.className = "rail-rest";
  rail.append(pinned,rest);
  const railFooter = document.createElement("div");
  railFooter.className = "rail-footer";
  const deleteTool = button("","rail-button");
  deleteTool.dataset.deleteTool = "";
  deleteTool.setAttribute("aria-label","Supprimer une annotation");
  deleteTool.setAttribute("data-tooltip","Supprimer une annotation");
  deleteTool.setAttribute("data-tooltip-placement","left");
  deleteTool.setAttribute("aria-pressed","false");
  deleteTool.tabIndex = -1;
  deleteTool.append(toolbarArt("corbeille"));
  deleteTool.setAttribute("aria-controls",options.id);
  deleteTool.setAttribute("aria-expanded","false");
  railFooter.append(deleteTool);
  rail.append(railFooter);
  const annotationDrawing = vector("svg",{class:"annotation-drawing","data-annotation-drawing":"","aria-hidden":"true",focusable:"false"});
  const deleteTargets = document.createElement("div");
  deleteTargets.className = "annotation-delete-targets";
  deleteTargets.dataset.deleteTargets = "";
  deleteTargets.hidden = true;
  const deleteChoice = document.createElement("div");
  deleteChoice.className = "delete-choice";
  deleteChoice.dataset.deleteChoice = "";
  deleteChoice.setAttribute("role","group");
  deleteChoice.setAttribute("aria-label","Choisir l’annotation à supprimer");
  deleteChoice.hidden = true;
  page.append(annotationDrawing,deleteTargets,deleteChoice);
  const deleteStatus = one("[data-delete-status]") || document.createElement("div");
  if (!deleteStatus.isConnected) {
    deleteStatus.className = "delete-status";
    deleteStatus.dataset.deleteStatus = "";
    const message = span("");
    message.dataset.deleteMessage = "";
    message.setAttribute("role","status");
    const undo = button("Annuler","delete-undo");
    undo.dataset.deleteUndo = "";
    deleteStatus.append(message,undo);
    readingColumn.insertBefore(deleteStatus,one(".reader-progress"));
  }
  const deleteTimer = deleteStatus.querySelector(".delete-timer") || document.createElement("span");
  if (!deleteTimer.isConnected) {
    deleteTimer.className = "delete-timer";
    deleteTimer.setAttribute("aria-hidden","true");
    deleteStatus.append(deleteTimer);
  }
  const undoButton = deleteStatus.querySelector("[data-delete-undo]");
  const undoMessage = deleteStatus.querySelector("[data-delete-message]");
  let profile = {};
  const pinnedIds = new Set(["surligner","souligner","symbole","marque-page"]);
  const highlightSettings = one("[data-highlight-settings]");
  const highlightColors = one("[data-highlight-colors]");
  const colorName = one("[data-color-name]");
  const colorStatus = one("[data-color-status]");
  const colorButtons = new Map();
  let lastHighlight = preferences.color;
  let lastUnderline = null;
  let lastBracket = null;
  let underlineLine = "simple";
  const underlineStyles = one("[data-underline-styles]");
  const bracketPreview = one("[data-bracket-preview]");
  const lineChoices = all("[data-line]");
  const underlineDefault = () => app.dataset.theme === "dark" ? "#c4a7cb" : "#b77b8d";
  const startingOrder = [...new Set([...pinnedIds,...toolButtons.keys()])];
  const useCount = new Map();
  let ranked = startingOrder.slice();
  let configuring = null;
  let optionsTrigger = null;
  let optionsY = 4;
  let hold = null;
  let holdTimer;
  let suppressedClick = -Infinity;

  function recordUse(id) {
    if (!toolButtons.has(id)) return;
    useCount.set(id,(useCount.get(id) || 0) + 1);
    saveProfile();

  }

  function arrangeRail(scroll = rest.scrollTop) {
    replaceTools(pinned,[...pinnedIds]);
    replaceTools(rest,ranked.filter(id => !pinnedIds.has(id)));
    rest.scrollTop = scroll;
  }

  function replaceTools(container,ids) {
    if (container.children.length === ids.length &&
      ids.every((id,index) => container.children[index].dataset.tool === id)) return;
    container.replaceChildren(...ids.map(id => toolButtons.get(id)));
  }

  function positionOptions() {
    if (options.hidden) return;
    const height = layout.getBoundingClientRect().height;
    const menu = options.getBoundingClientRect().height;
    const top = Math.max(4,Math.min(optionsY,height - menu - 4));
    options.style.setProperty("--pin-top",top + "px");
  }

  function refreshHighlightSettings() {
    highlightSettings.hidden = !["surligner","souligner","crochet-en-marge"].includes(configuring);
    if (highlightSettings.hidden) return;
    const isUnderline = configuring === "souligner";
    const isBracket = configuring === "crochet-en-marge";
    const color = isUnderline ? lastUnderline || underlineDefault() : isBracket ? lastBracket || underlineDefault() : lastHighlight;
    const [name] = config.colors.find(([,value]) => value === color) || ["Couleur du thème"];
    for (const [value,item] of colorButtons) item.setAttribute("aria-pressed",String(value === color));
    highlightColors.setAttribute("aria-label",isUnderline ? "Couleurs du soulignement" : isBracket ? "Couleurs du crochet" : "Couleurs de surlignage");
    colorName.textContent = name;
    underlineStyles.hidden = !isUnderline;
    bracketPreview.hidden = !isBracket;
    if (isBracket) bracketPreview.style.setProperty("--preview-ink",color);
    if (isUnderline) {
      underlineStyles.style.setProperty("--line-color",color);
      for (const choice of lineChoices) choice.setAttribute("aria-pressed",String(choice.dataset.line === underlineLine));
      drawUnderlineSamples();
    }
  }

  for (const [name,color] of config.colors) {
    const item = button("","highlight-swatch");
    item.dataset.highlightColor = color;
    item.setAttribute("aria-label",name);
    item.setAttribute("data-tooltip",name);
    const swatch = span("active-color-dot");
    swatch.setAttribute("aria-hidden","true");
    swatch.style.setProperty("--preview-color",color);
    item.append(swatch);
    item.addEventListener("click",() => {
      if (configuring === "souligner") lastUnderline = color;
      else if (configuring === "crochet-en-marge") lastBracket = color;
      else lastHighlight = color;
      colorStatus.textContent = "Couleur sélectionnée · " + name;
      refreshHighlightSettings();
      saveProfile();
    });
    colorButtons.set(color,item);
    highlightColors.append(item);
  }
  wireScroll(highlightColors);

  function updatePin() {
    pinToggle.setAttribute("aria-label","Épingler " + toolLabels.get(configuring));
    pinToggle.setAttribute("aria-pressed",String(pinnedIds.has(configuring)));
    pinToggle.setAttribute("data-tooltip",pinnedIds.has(configuring) ? "Désépingler" : "Épingler");
  }

  function openOptions(id,trigger,focus = true) {
    if (deletionBusy) return;
    const isTrash = id === "corbeille";
    closeOptions();
    if (!isTrash) setEraseMode(false);
    selectedRange = currentSelection() || selectedRange;
    closeRibbonNotes();
    closeLinkMenu();
    if (!sheet.hidden) showSheet(false);
    setPending(null);
    configuring = id;
    optionsTrigger = trigger;
    options.dataset.menuTool = id;
    const bounds = layout.getBoundingClientRect();
    optionsY = trigger.getBoundingClientRect().top - bounds.top;
    options.hidden = false;
    replacement.hidden = true;
    options.removeAttribute("data-can-drag-pin");
    pinStatus.textContent = "";
    layout.setAttribute("data-pin-open","");
    trigger.setAttribute("data-options-open","");
    const title = isTrash ? "Corbeille" : toolLabels.get(id);
    options.setAttribute("aria-label",isTrash ? "Aide sur la corbeille" : "Options · " + title);
    one("[data-pin-title]").textContent = title;
    one("[data-pin-heading-icon]").replaceChildren(toolbarArt(id));
    pinToggle.hidden = isTrash;
    trashHelp.hidden = !isTrash;
    if (isTrash) deleteTool.setAttribute("aria-expanded","true");
    contourPreview.hidden = id !== "entourer-le-texte";
    bookmarkNotes.hidden = id !== "marque-page";
    for (const control of bookmarkNoteButtons) control.hidden = control.dataset.bookmarkNote === "note-de-chapitre" && !current?.chapter;
    if (!bookmarkNotes.hidden) {
      for (const control of bookmarkNoteButtons) {
        const hasNote = Boolean(bookmarkNoteFor(control.dataset.bookmarkNote));
        control.dataset.saved = String(hasNote);
        const name = toolLabels.get(control.dataset.bookmarkNote);
        control.setAttribute("aria-label",hasNote ? name + " · Modifier" : name);
      }
    }
    if (!isTrash) updatePin();
    if (id === "symbole") {
      shortSymbolTab = symbolTabs.find(tab => tab.getAttribute("aria-selected") === "true");
      pinClose.closest("header").after(symbolView);
      symbolView.hidden = false;
      selectSymbolTab(symbolTabs[0]);
      syncChrome();
    }
    refreshHighlightSettings();
    positionOptions();
    if (!highlightSettings.hidden) {
      const selected = highlightColors.querySelector('[aria-pressed="true"]')?.getBoundingClientRect();
      const track = highlightColors.getBoundingClientRect();
      if (selected && selected.left < track.left) highlightColors.scrollLeft += selected.left - track.left;
      else if (selected && selected.right > track.right) highlightColors.scrollLeft += selected.right - track.right;
    }
    if (focus) (isTrash ? pinClose : pinToggle).focus({preventScroll:true});
  }

  function closeOptions(focus = false) {
    if (options.hidden) return;
    const trigger = optionsTrigger;
    trigger?.removeAttribute("data-options-open");
    options.hidden = true;
    layout.removeAttribute("data-pin-open");
    const previousTool = configuring;
    configuring = null;
    optionsTrigger = null;
    if (previousTool === "corbeille") deleteTool.setAttribute("aria-expanded","false");
    if (previousTool === "symbole") {
      symbolView.hidden = true;
      meaning.hidden = true;
      symbolHome.after(symbolView);
      if (shortSymbolTab) selectSymbolTab(shortSymbolTab);
      shortSymbolTab = null;
      syncChrome();
    }
    if (focus) trigger?.focus({preventScroll:true});
  }

  function togglePin(replaced) {
    const added = !pinnedIds.has(configuring);
    if (added) {
      if (replaced) {
        const order = [...pinnedIds].map(id => id === replaced ? configuring : id);
        pinnedIds.clear();
        order.forEach(id => pinnedIds.add(id));
      } else pinnedIds.add(configuring);
    } else {
      pinnedIds.delete(configuring);
    }
    replacement.hidden = true;
    options.removeAttribute("data-can-drag-pin");
    arrangeRail();
    updatePin();
    positionOptions();
    saveProfile();
    pinStatus.textContent = added ? "Raccourci épinglé." : "Raccourci désépinglé.";
  }

  const pinDrag = one(".pin-identity");
  let movingPin = null;

  function pinTarget(x,y) {
    const target = document.elementFromPoint(x,y)?.closest(".rail-pinned [data-tool]");
    return target && pinned.contains(target) ? target : null;
  }

  function finishPinDrag(event,commit) {
    if (movingPin !== event.pointerId) return;
    movingPin = null;
    pinned.querySelector("[data-pin-drop]")?.removeAttribute("data-pin-drop");
    options.removeAttribute("data-pin-dragging");
    if (!commit) return;
    const target = pinTarget(event.clientX,event.clientY);
    if (target && configuring && !pinnedIds.has(configuring)) {
      togglePin(target.dataset.tool);
      pinToggle.focus({preventScroll:true});
    }
  }

  pinDrag.addEventListener("pointerdown",event => {
    if (replacement.hidden || event.button !== 0 || movingPin !== null) return;
    movingPin = event.pointerId;
    pinDrag.setPointerCapture?.(event.pointerId);
    options.setAttribute("data-pin-dragging","");
  });
  pinDrag.addEventListener("pointermove",event => {
    if (movingPin !== event.pointerId) return;
    const target = pinTarget(event.clientX,event.clientY);
    for (const item of pinned.children) item.toggleAttribute("data-pin-drop",item === target);
  });
  pinDrag.addEventListener("pointerup",event => finishPinDrag(event,true));
  pinDrag.addEventListener("pointercancel",event => finishPinDrag(event,false));
  pinDrag.addEventListener("lostpointercapture",event => finishPinDrag(event,false));

  pinToggle.addEventListener("click",() => {
    if (pinnedIds.has(configuring) || pinnedIds.size < 4) {
      togglePin();
      return;
    }
    if (!replacement.hidden) {
      replacement.hidden = true;
      options.removeAttribute("data-can-drag-pin");
      positionOptions();
      return;
    }
    const choices = ranked.filter(id => pinnedIds.has(id)).map(id => {
      const choice = button("","pin-choice");
      const label = toolLabels.get(id);
      choice.dataset.replaceTool = id;
      choice.setAttribute("aria-label","Remplacer " + label);
      choice.setAttribute("data-tooltip",label);
      choice.append(art(id),span("",label));
      choice.addEventListener("click",() => {
        togglePin(id);
        pinToggle.focus({preventScroll:true});
      });
      return choice;
    });
    pinChoices.replaceChildren(...choices);
    replacement.hidden = false;
    options.setAttribute("data-can-drag-pin","");
    positionOptions();
    choices[0]?.focus({preventScroll:true});
  });
  pinClose.addEventListener("click",() => closeOptions(true));

  function cancelHold() {
    clearTimeout(holdTimer);
    hold = null;
  }
  rail.addEventListener("pointerdown",event => {
    const trigger = event.target.closest("[data-tool],[data-delete-tool]");
    if (!current || !trigger || event.button !== 0 || event.isPrimary === false) return;
    cancelHold();
    suppressedClick = -Infinity;
    hold = {id:event.pointerId,x:event.clientX,y:event.clientY};
    holdTimer = setTimeout(() => {
      if (!hold || root.hidden) return;
      if (event.target !== trigger && !trigger.contains(event.target)) return;
      suppressedClick = performance.now() + 800;
      openOptions(trigger.dataset.tool || "corbeille",trigger);
    },475);
  });
  rail.addEventListener("pointermove",event => {
    if (hold?.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - hold.x,event.clientY - hold.y) > 8) cancelHold();
  });
  for (const type of ["pointerup","pointercancel","pointerleave"]) rail.addEventListener(type,cancelHold);
  rail.addEventListener("click",event => {
    if (event.detail && performance.now() < suppressedClick) {
      event.preventDefault();
      event.stopPropagation();
    }
  },true);
  rail.addEventListener("contextmenu",event => {
    const trigger = event.target.closest("[data-tool],[data-delete-tool]");
    if (!trigger) return;
    event.preventDefault();
    if (!current || event.pointerType === "touch" || performance.now() < suppressedClick) return;
    openOptions(trigger.dataset.tool || "corbeille",trigger);
  });

  options.addEventListener("pointerdown",() => { selectedRange = currentSelection() || selectedRange; });
  options.addEventListener("keydown",event => {
    if (event.key === "Escape") closeOptions(true);
  });
  reader.addEventListener("pointerdown",event => {
    if (!options.hidden && !options.contains(event.target) && !rail.contains(event.target)) closeOptions();
  });
  wireScroll(rest,true);
  rail.addEventListener("keydown",event => {
    const current = event.target.closest("[data-tool],[data-delete-tool]");
    if (!current) return;
    if (event.key === "Escape" && !options.hidden) {
      event.preventDefault();
      closeOptions(true);
      return;
    }
    if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
      event.preventDefault();
      openOptions(current.dataset.tool || "corbeille",current);
      return;
    }
    const list = [...rail.querySelectorAll("[data-tool],[data-delete-tool]")];
    const index = list.indexOf(current);
    const next = {ArrowUp:index - 1,ArrowDown:index + 1,Home:0,End:list.length - 1}[event.key];
    if (next === undefined || !list[next]) return;
    event.preventDefault();
    list[next].focus();
  });

  function renderRibbon() {
    const hasNote = [...bookmarkNoteTypes].some(slug => bookmarkNoteFor(slug));
    ribbon.hidden = !state.bookmarked;
    ribbonMarker.hidden = !hasNote;
    ribbonOpen.hidden = !state.bookmarked && !hasNote;
    ribbonOpen.toggleAttribute("data-notes-only",!state.bookmarked);
    toolButtons.get("marque-page").setAttribute("aria-pressed",String(state.bookmarked));
  }

  function closeRibbonNotes() {
    ribbonScope = null;
    ribbonPanel.hidden = true;
    ribbonOpen.setAttribute("aria-expanded","false");
  }

  function ribbonDraftKey(slug) {
    return slug === "note-de-chapitre" ? current.chapter?.key : bookmarkKey();
  }

  function refreshRibbonEntry() {
    ribbonText.style.height = "auto";
    ribbonText.style.height = Math.max(32,ribbonText.scrollHeight + 2) + "px";
    ribbonSave.disabled = !ribbonText.value.trim();
  }

  function showRibbonNotes(slug = null,focus = true) {
    if (!current || (slug === "note-de-chapitre" && !current.chapter)) return;
    closeLinkMenu();
    closeOptions();
    if (!sheet.hidden) showSheet(false);
    ribbonScope = slug;
    ribbonPanel.hidden = false;
    ribbonOpen.setAttribute("aria-expanded","true");
    ribbonChoices.hidden = Boolean(slug);
    ribbonEntry.hidden = !slug;
    if (slug) {
      const name = toolLabels.get(slug);
      const context = notes.get(slug)();
      ribbonText.placeholder = name + "…";
      ribbonText.setAttribute("aria-label",name + " · " + context);
      ribbonText.value = ribbonDrafts.get(ribbonDraftKey(slug)) ?? bookmarkNoteFor(slug)?.text ?? "";
      refreshRibbonEntry();
      if (focus) ribbonText.focus({preventScroll:true});
    } else {
      for (const choice of ribbonChoices.children) {
        choice.hidden = choice.dataset.ribbonNote === "note-de-chapitre" && !current.chapter;
        choice.dataset.saved = String(Boolean(bookmarkNoteFor(choice.dataset.ribbonNote)));
      }
      if (focus) ribbonChoices.firstElementChild.focus({preventScroll:true});
    }
  }

  function saveBookmarkNote(slug,text) {
    if (deletionBusy) return;
    if (slug === "note-de-chapitre") {
      const key = current.chapter.key;
      const note = {kind:"note",slug,text,id:bookmarkNoteFor(slug)?.id || newId()};
      persisted[key] = {...persisted[key],note,label:current.chapter.label,position:current.chapter.position,chapterKey:current.chapter.key,offset:current.chapter.offset || 0,documentRevision:book.documentRevision || ""};
      enqueue({readerAnnotations:{[key]:persisted[key]}});
    } else {
      const existing = bookmarkNoteFor(slug);
      if (existing) existing.text = text;
      else state.annotations.push({kind:"note",slug,text,id:newId(),offset:leafStart});
      persistPage();
    }
    recordUse("marque-page");
  }

  ribbonOpen.addEventListener("click",() => {
    if (ribbonPanel.hidden) showRibbonNotes();
    else closeRibbonNotes();
  });
  for (const choice of ribbonChoices.children) choice.addEventListener("click",() => showRibbonNotes(choice.dataset.ribbonNote));
  for (const control of bookmarkNoteButtons) control.addEventListener("click",() => showRibbonNotes(control.dataset.bookmarkNote));
  one("[data-ribbon-back]").addEventListener("click",() => showRibbonNotes());
  ribbonText.addEventListener("input",() => {
    if (!ribbonScope) return;
    ribbonDrafts.set(ribbonDraftKey(ribbonScope),ribbonText.value);
    refreshRibbonEntry();
  });
  ribbonEntry.addEventListener("submit",event => {
    event.preventDefault();
    const text = ribbonText.value.trim();
    if (!ribbonScope || !text) return;
    saveBookmarkNote(ribbonScope,text);
    ribbonDrafts.delete(ribbonDraftKey(ribbonScope));
    closeRibbonNotes();
    renderRibbon();
    announce("Note du marque-page enregistrée.");
    ribbonOpen.focus({preventScroll:true});
  });
  reader.addEventListener("pointerdown",event => {
    if (!ribbonPanel.hidden && !ribbonPanel.contains(event.target) && !ribbonOpen.contains(event.target)) closeRibbonNotes();
  });
  ribbonPanel.addEventListener("keydown",event => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    closeRibbonNotes();
    if (ribbonOpen.hidden) toolButtons.get("marque-page").focus({preventScroll:true});
    else ribbonOpen.focus({preventScroll:true});
  });
  arrangeRail(0);

  function setPending(value) {
    pending = value;
    clearTimeout(selectionTimer);
    assist.hidden = !pending || sheet.hidden;
    assist.textContent = pending ? "Sélectionne le passage sur la page." : "";
    if (pending && assist.hidden) announce(assist.textContent);
    for (const [slug,item] of toolButtons) {
      if (slug === "marque-page" || !textTools.has(slug)) continue;
      item.setAttribute("aria-pressed",String(value?.owner === slug));
    }
  }

  function positionSymbolPanel() {
    if (configuring === "symbole") {
      positionOptions();
      return;
    }
    if (sheet.hidden || view !== "symbol") return;
    const bounds = layout.getBoundingClientRect();
    const anchor = toolButtons.get("symbole").getBoundingClientRect();
    const height = sheet.getBoundingClientRect().height;
    const top = Math.max(4,Math.min(anchor.top - bounds.top,bounds.height - height - 4));
    sheet.style.setProperty("--symbol-top",top + "px");
  }

  function setView(name,focus = false) {
    view = name;
    sheet.dataset.viewing = name;
    for (const section of views) section.hidden = section.dataset.view !== view;
    meaning.hidden = true;
    setPending(null);
    syncChrome();
    positionSymbolPanel();
    if (focus) {
      const control = name === "symbol" ? one('[data-symbol-tab][aria-selected="true"]') : one('[data-view="' + name + '"] [data-back]');
      control?.focus({preventScroll:true});
    }
  }

  function showSheet(open) {
    if (open) {
      closeRibbonNotes();
      closeLinkMenu();
    }
    const restoreFocus = !open && sheet.contains(document.activeElement);
    sheet.hidden = !open;
    if (!open) {
      const target = toolButtons.get(bookmarkNoteTypes.has(tool) ? "marque-page" : tool);
      setView("reading");
      if (restoreFocus) target?.focus({preventScroll:true});
    } else syncChrome();
  }

  function openTool(slug) {
    if (deletionBusy) return;
    setEraseMode(false);
    closeRibbonNotes();
    closeLinkMenu();
    if (!sheet.hidden && tool === slug && panelViews.has(slug)) {
      showSheet(false);
      return;
    }
    tool = slug;
    selectedRange = currentSelection() || selectedRange;
    if (panelViews.has(slug)) {
      if (panelViews.get(slug) === "editor") openEditor(slug);
      else {
        showSheet(true);
        setView(panelViews.get(slug),true);
      }
      return;
    }
    if (!sheet.hidden) showSheet(false);
    if (view !== "reading") setView("reading");
    if (slug !== "repere-tampon" && !stampPanel.hidden) closeStamp();
    if (slug === "repere-tampon") {
      setPending(null);
      if (!stampPanel.hidden) { closeStamp(); announce("Tampon rangé."); }
      else openStamp();
      return;
    }
    if (slug === "marque-page") {
      setPending(null);
      const key = bookmarkKey();
      state.bookmarked = !state.bookmarked;
      renderRibbon();
      if (state.bookmarked) recordUse(slug);
      bookmarkOverrides.set(key,state.bookmarked);
      enqueue({bookmarkMap:{[key]:state.bookmarked ? true : null}}).then(() => bookmarkOverrides.delete(key));
      announce(state.bookmarked ? pageLabel() + " marquée." : "Marque-page retiré.");
    } else if (slug === "souligner") {
      armUnderline();
    } else if (textTools.has(slug)) {
      const color = slug === "surligner" ? lastHighlight : slug === "crochet-en-marge" ? lastBracket : undefined;
      arm({kind:textTools.get(slug),owner:slug,color});
    }
  }

  function offsetFor(node,offset) {
    if (!reading.contains(node)) return null;
    const prefix = document.createRange();
    prefix.selectNodeContents(reading);
    prefix.setEnd(node,offset);
    const clone = prefix.cloneContents();
    for (const decoration of clone.querySelectorAll("[data-reading-decoration]")) decoration.remove();
    return clone.textContent.length;
  }
  function currentSelection() {
    const selection = window.getSelection();
    if (!current || !selection?.rangeCount || selection.isCollapsed) return null;
    const range = selection.getRangeAt(0);
    const start = offsetFor(range.startContainer,range.startOffset);
    const end = offsetFor(range.endContainer,range.endOffset);
    return start !== null && end !== null && end > start && quoteFor({start,end}).trim() ? {start,end} : null;
  }
  // Le texte a bougé (autre édition du fichier) : le passage est retrouvé grâce aux mots gardés avec l'annotation.
  function placeByQuote(items) {
    const moved = items.filter(item => item.range && item.quote && quoteFor(item.range) !== item.quote);
    if (!moved.length) return;
    const source = sectionTexts.join(""), flat = [], at = [];
    let space = true;
    for (let index = 0; index < source.length; index++) {
      const blank = /\s/.test(source[index]);
      if (blank && space) continue;
      flat.push(blank ? " " : source[index]); at.push(index); space = blank;
    }
    const text = flat.join("");
    for (const item of moved) {
      let best = -1;
      for (let found = text.indexOf(item.quote); found >= 0; found = text.indexOf(item.quote,found + 1)) {
        if (best < 0 || Math.abs(at[found] - item.range.start) < Math.abs(at[best] - item.range.start)) best = found;
      }
      if (best >= 0) item.range = {start:at[best],end:at[best + item.quote.length - 1] + 1};
    }
  }
  function quoteFor(range) {
    return sectionTexts.join("").slice(range.start,range.end).replace(/\s+/g," ").trim();
  }
  function contextFor(item) {
    return item.range ? "« " + quoteFor(item.range) + " »" : notes.get(item.slug)?.() || pageLabel();
  }
  function clearSelection() {
    selectedRange = null;
    window.getSelection()?.removeAllRanges();
  }
  function arm(operation) {
    if (!current?.selectable) {
      announce("Le texte de cette page n’est pas sélectionnable.");
      return;
    }
    const range = currentSelection() || selectedRange;
    if (range) applyRange(operation,range);
    else {
      const same = pending?.kind === operation.kind && pending.color === operation.color && pending.line === operation.line;
      setPending(same ? null : operation);
    }
  }

  function armUnderline() {
    arm({kind:"underline",owner:"souligner",color:lastUnderline,line:underlineLine});
  }

  function applyRange(operation,range) {
    if (deletionBusy || eraseMode) return;
    if (operation.kind === "highlight" || operation.kind === "underline") {
      applyTextMark(operation,range);
      return;
    }
    state.annotations.push({...operation,range,id:newId()});
    persistPage();
    recordUse(operation.owner);
    announce("Annotation appliquée.");
    clearSelection();
    setPending(null);
    renderText();
    renderFooter();
  }

  function annotationAt(kind,range) {
    return state.annotations.find(item => item.kind === kind &&
      item.range?.start === range.start && item.range?.end === range.end);
  }

  function linkedAnnotation(highlight,kind) {
    if (highlight.kind === kind) return highlight;
    if (kind === "favorite" || kind === "citation") return annotationAt(kind,highlight.range) || null;
    return state.annotations.find(item => item.kind === kind && item.highlightId === highlight.id) || null;
  }

  function positionLinkMenu() {
    if (!linkHighlight || root.hidden) return;
    const area = readingColumn.getBoundingClientRect();
    const visible = rect => rect.width > 0 && rect.right > area.left && rect.left < area.right;
    const anchors = [...reading.querySelectorAll('[data-linked-marks~="' + linkHighlight.id + '"]')];
    const rects = anchors.flatMap(anchor => [...anchor.getClientRects()]).filter(visible);
    if (!rects.length) return;
    const frame = layout.getBoundingClientRect();
    const {width,height} = linkMenu.getBoundingClientRect();
    // Le menu ne modifie jamais la mise en page : il se place sous le passage, ou au-dessus s'il manque de place.
    const below = rects.at(-1), above = rects[0];
    const footer = root.querySelector("[data-reader-chrome]:not([hidden])")?.getBoundingClientRect();
    const limit = Math.min(area.bottom,footer?.height ? footer.top : Infinity) - 6;
    const flip = below.bottom + 6 + height > limit && above.top - 6 - height >= area.top;
    const anchor = flip ? above : below;
    const middle = (anchor.left + anchor.right) / 2;
    const gutter = marginReperes.hidden ? 0 : marginReperes.getBoundingClientRect().width;
    const x = Math.max(frame.left + 4,Math.min(area.right - width - 5,Math.max(area.left + gutter + 5,middle - width / 2)));
    const tip = Math.max(8,Math.min(middle - x - 4,width - 15));
    linkMenu.toggleAttribute("data-above",flip);
    linkMenu.style.setProperty("--link-x",x - frame.left + "px");
    const y = flip ? anchor.top - frame.top - 6 - height : Math.min(anchor.bottom - frame.top + 6,limit - frame.top - height);
    linkMenu.style.setProperty("--link-y",Math.max(0,y) + "px");
    linkMenu.style.setProperty("--link-tip",tip + "px");
  }

  const linkActions = [
    {selector:"[data-link-note]",kind:"note",owner:"note-de-passage",add:"Ajouter une note",linked:"Modifier la note"},
    {selector:"[data-link-repere]",kind:"tag",owner:"etiquette-personnalisee",add:"Ajouter un repère",linked:"Modifier le repère"},
    {selector:"[data-link-favorite]",kind:"favorite",owner:"passage-favori",add:"Associer un passage favori",linked:"Passage favori associé"},
    {selector:"[data-link-citation]",kind:"citation",owner:"citation",add:"Associer une citation",linked:"Citation associée"}
  ];

  function showLinkMenu(highlight) {
    if (eraseMode || !highlight?.range) return;
    closeRibbonNotes();
    if (linkHighlight !== highlight) collapseLinkEntry();
    linkHighlight = highlight;
    linkMenu.setAttribute("aria-label",highlight.kind === "underline" ? "Associer au passage souligné" :
      highlight.kind === "highlight" ? "Associer au passage surligné" : "Annotations du passage");
    for (const {selector,kind,add,linked} of linkActions) {
      const control = one(selector);
      const associated = Boolean(linkedAnnotation(highlight,kind));
      control.dataset.linked = String(associated);
      control.setAttribute("aria-label",associated ? linked : add);
    }
    linkMenu.hidden = false;
    positionLinkMenu();
  }

  function collapseLinkEntry() {
    activeLinkEntry = null;
    linkEntry.hidden = true;
    linkShortcuts.hidden = false;
    setRepereOptionsOpen(false);
    one("[data-link-note]").setAttribute("aria-expanded","false");
    one("[data-link-repere]").setAttribute("aria-expanded","false");
  }

  function closeLinkMenu() {
    if (linkMenu.hidden) return;
    collapseLinkEntry();
    linkMenu.hidden = true;
    linkHighlight = null;
  }

  function repereKey(value) {
    return value.trim().normalize("NFC").replace(/\s+/g," ").toLocaleLowerCase("fr");
  }

  function readRepereForm() {
    return {type:repereType,custom:repereType === "autre" ? repereCustom.value.trim() : "",
      choice:repereChoice,name:repereName.value.trim(),step:repereStep};
  }

  function reperesForType(type,custom) {
    return repereCatalog.filter(item => item.type === type &&
      repereKey(item.custom) === repereKey(custom));
  }

  function renderRepereChoices(choice = "",name = "") {
    const {type,custom} = readRepereForm();
    const ready = Boolean(type && (type !== "autre" || custom));
    matchingReperes = ready ? reperesForType(type,custom) : [];
    repereChoice = "";
    if (ready && (!matchingReperes.length || choice === "new")) repereChoice = "new";
    else if (matchingReperes.some(repere => repere.id === choice)) repereChoice = choice;
    repereName.value = name;
    repereName.placeholder = reperePlaceholders[type] || "Nom du repère";
    repereName.setAttribute("aria-label",repereName.placeholder);
  }

  function stepAfterType() {
    const {type,custom,choice} = readRepereForm();
    if (!type) return "type";
    if (type === "autre" && !custom) return "custom";
    return "choice";
  }

  function repereField() {
    if (repereStep === "name" || repereStep === "choice") return repereName;
    if (repereStep === "custom") return repereCustom;
    return repereTrigger;
  }

  function setRepereOptionsOpen(open) {
    repereOptions.hidden = !open;
    repereTrigger.setAttribute("aria-expanded",String(open));
  }

  function repereEmblem(symbol) {
    let emblem;
    if (symbolNames.has(symbol)) emblem = symbolArt(symbol);
    else if (symbol === "etiquette-personnalisee") emblem = art(symbol);
    else {
      emblem = document.createElement("i");
      emblem.dataset.lucide = symbol;
      emblem.setAttribute("aria-hidden","true");
    }
    emblem.classList.add("repere-emblem");
    return emblem;
  }

  function paintRepereEmblems() {
    globalThis.lucide?.createIcons();
  }

  function showRepereSelection() {
    const choosingType = repereStep === "type";
    const caption = choosingType ? "Type de repère" : "Choisir un repère";
    const selected = choosingType ? repereType : repereChoice;
    let name = "";
    for (const option of repereOptions.querySelectorAll("[data-repere-value]")) {
      const isSelected = option.dataset.repereValue === selected;
      option.setAttribute("aria-pressed",String(isSelected));
      option.querySelector(".entry-check").hidden = !isSelected;
      if (isSelected) name = option.querySelector("[data-repere-option-label]").textContent;
    }
    repereTriggerLabel.textContent = name || caption;
    repereTrigger.setAttribute("aria-label",name ? caption + " · " + name : caption);
  }

  function updateReperePicker() {
    const choosingType = repereStep === "type";
    const query = repereName.value.trim();
    const found = matchingReperes.filter(repere => !query || repereKey(repere.name).includes(repereKey(query)));
    const exact = matchingReperes.some(repere => repereKey(repere.name) === repereKey(query));
    const options = choosingType ? [...repereLabels].map(([value,label]) => [value,label === "Autre type…" ? "Autre" : label,repereSymbols[value]]) :
      [...found.map(repere => [repere.id,repere.name,repere.symbol]),...(query && !exact ? [["new","Créer « " + query + " »"]] : [])];
    repereOptions.setAttribute("aria-label",choosingType ? "Types de repère" : "Repères du livre");
    repereOptions.dataset.layout = choosingType ? "grid" : "chips";
    repereOptions.replaceChildren(...options.map(([value,label,symbol]) => {
      const option = button("","repere-option");
      option.dataset.repereValue = value;
      if (value === "new" && !choosingType) option.dataset.create = "";
      const check = span("entry-check");
      check.setAttribute("aria-hidden","true");
      const title = span("repere-option-label",label);
      title.setAttribute("data-repere-option-label","");
      if (symbol) option.append(repereEmblem(symbol));
      option.append(title,check);
      option.addEventListener("click",() => {
        if (choosingType) {
          repereType = value;
          repereCustom.value = "";
          renderRepereChoices();
          setRepereStep(stepAfterType(),true);
        } else {
          repereChoice = value;
          rememberLinkDraft();
          pickedRepere = true;
          linkEntry.requestSubmit();
          return;
        }
        rememberLinkDraft();
      });
      return option;
    }));
    if (!choosingType && !options.length) {
      const empty = span("repere-empty",matchingReperes.length ? "Aucun repère à ce nom." : "Tape un nom pour créer ton premier repère de ce type.");
      repereOptions.append(empty);
    }
    showRepereSelection();
    paintRepereEmblems();
  }

  function setRepereStep(step,focus = false) {
    repereStep = step;
    // Variante A + recherche (choix d'Eli) : les types en icônes, puis « Chercher ou ajouter… » au-dessus des repères du type.
    reperePicker.hidden = step !== "type" && step !== "choice";
    reperePicker.dataset.step = step;
    repereTrigger.hidden = true;
    setRepereOptionsOpen(!reperePicker.hidden);
    repereCustom.hidden = step !== "custom";
    repereName.hidden = step !== "name" && step !== "choice";
    if (step === "choice") {
      repereName.placeholder = "Chercher ou ajouter…";
      repereName.setAttribute("aria-label","Chercher ou ajouter : " + (repereLabels.get(repereType) || "repère").toLocaleLowerCase("fr"));
      reperePicker.before(repereName);
    }
    linkMenu.toggleAttribute("data-repere-wide",step === "type" || step === "choice");
    if (!reperePicker.hidden) updateReperePicker();
    linkBack.setAttribute("aria-label",step === "type" ? "Retour aux quatre actions" : "Revenir au choix précédent");
    if (focus) repereField().focus({preventScroll:true});
  }

  function findRepere(choice) {
    if (!choice) return null;
    return repereCatalog.find(item => item.id === choice) || null;
  }

  function repereDescription(item) {
    const repere = findRepere(item.repereId);
    if (!repere) return item.text;
    return (repere.custom || repereLabels.get(repere.type)) + " · " + repere.name;
  }

  function refreshLinkEntry() {
    if (!activeLinkEntry) return;
    let mode = "save";
    if (activeLinkEntry.kind === "note") {
      inlineNote.style.height = "auto";
      inlineNote.style.height = Math.max(32,inlineNote.scrollHeight + 2) + "px";
      linkSave.disabled = !inlineNote.value.trim();
    } else {
      const {type,custom,choice,name} = readRepereForm();
      const ready = Boolean(type && (type !== "autre" || custom));
      if (repereStep === "type") {
        mode = type ? "next" : "choice";
        linkSave.disabled = !type;
      } else if (repereStep === "custom") {
        mode = "next";
        linkSave.disabled = !custom;
      } else if (repereStep === "choice") {
        linkSave.disabled = !ready || !(name || findRepere(choice));
      } else {
        linkSave.disabled = !ready || !(repereStep === "name" ? name : findRepere(choice));
      }
    }
    linkSave.dataset.mode = mode;
    linkSave.setAttribute("aria-label",mode === "next" ? "Suivant" : "Enregistrer");
    linkCheck.hidden = mode === "next";
    linkNext.hidden = mode !== "next";
    positionLinkMenu();
  }

  function openLinkEntry(action) {
    const wasOpen = activeLinkEntry === action;
    collapseLinkEntry();
    if (wasOpen) {
      positionLinkMenu();
      return;
    }
    activeLinkEntry = action;
    linkShortcuts.hidden = true;
    linkEntry.hidden = false;
    one(action.selector).setAttribute("aria-expanded","true");
    const isNote = action.kind === "note";
    inlineNote.hidden = !isNote;
    repereFields.hidden = isNote;
    const previous = linkedAnnotation(linkHighlight,action.kind);
    const draft = linkDrafts.get(linkHighlight)?.[action.kind];
    if (isNote) {
      inlineNote.value = draft ?? previous?.text ?? "";
      linkBack.setAttribute("aria-label","Retour aux quatre actions");
    } else {
      const repere = findRepere(previous?.repereId);
      const initial = draft || (repere && {type:repere.type,custom:repere.custom,choice:repere.id}) ||
        (previous && {type:"autre",custom:"Repère",choice:"new",name:previous.text}) || {};
      repereType = initial.type || "";
      repereCustom.value = initial.custom || "";
      renderRepereChoices(initial.choice,initial.name);
      setRepereStep(initial.step || stepAfterType());
    }
    refreshLinkEntry();
    const field = isNote ? inlineNote : repereField();
    field.focus({preventScroll:true});
  }

  function rememberLinkDraft() {
    if (!activeLinkEntry || !linkHighlight) return;
    const drafts = linkDrafts.get(linkHighlight) || {};
    drafts[activeLinkEntry.kind] = activeLinkEntry.kind === "note" ? inlineNote.value : readRepereForm();
    linkDrafts.set(linkHighlight,drafts);
    refreshLinkEntry();
  }

  inlineNote.addEventListener("input",rememberLinkDraft);
  repereName.addEventListener("input",() => {
    if (repereStep === "choice") { repereChoice = ""; updateReperePicker(); }
    rememberLinkDraft();
  });
  repereCustom.addEventListener("input",() => {
    renderRepereChoices();
    rememberLinkDraft();
  });
  repereTrigger.addEventListener("click",() => {
    setRepereOptionsOpen(repereOptions.hidden);
    positionLinkMenu();
  });
  reperePicker.addEventListener("keydown",event => {
    if (event.key === "Escape" && !repereOptions.hidden) {
      event.preventDefault();
      event.stopPropagation();
      setRepereOptionsOpen(false);
      positionLinkMenu();
      repereTrigger.focus({preventScroll:true});
      return;
    }
    if (!["ArrowDown","ArrowUp","Home","End"].includes(event.key)) return;
    const choices = [...repereOptions.children];
    if (!choices.length) return;
    event.preventDefault();
    if (repereOptions.hidden) {
      setRepereOptionsOpen(true);
      positionLinkMenu();
    }
    const index = choices.indexOf(document.activeElement);
    const next = {
      ArrowDown:(index + 1) % choices.length,
      ArrowUp:index <= 0 ? choices.length - 1 : index - 1,
      Home:0,End:choices.length - 1
    }[event.key];
    choices[next].focus();
  });

  linkBack.addEventListener("click",() => {
    if (!activeLinkEntry) return;
    if (activeLinkEntry.kind === "tag" && repereStep !== "type") {
      repereName.value = "";
      if (repereStep === "name" && matchingReperes.length) {
        repereChoice = "";
        setRepereStep("choice",true);
      } else if (repereType === "autre" && repereStep !== "custom") {
        setRepereStep("custom",true);
      } else {
        setRepereStep("type",true);
      }
      rememberLinkDraft();
      return;
    }
    const action = activeLinkEntry;
    collapseLinkEntry();
    positionLinkMenu();
    one(action.selector).focus({preventScroll:true});
  });

  linkEntry.addEventListener("submit",event => {
    event.preventDefault();
    if (deletionBusy || eraseMode) return;
    if (!linkHighlight || !activeLinkEntry || linkEntry.hidden) return;
    const {kind,owner} = activeLinkEntry;
    if (linkSave.disabled) return;
    if (kind === "tag" && (repereStep === "type" || repereStep === "custom")) {
      setRepereStep(stepAfterType(),true);
      rememberLinkDraft();
      return;
    }
    let text = inlineNote.value.trim();
    let repereId;
    if (kind === "tag") {
      if (repereStep === "choice" && !pickedRepere) {
        const query = repereName.value.trim();
        const match = matchingReperes.find(item => repereKey(item.name) === repereKey(query)) ||
          (query ? matchingReperes.find(item => repereKey(item.name).includes(repereKey(query))) : null);
        repereChoice = match ? match.id : query ? "new" : repereChoice;
      }
      pickedRepere = false;
      const {type,custom,choice,name} = readRepereForm();
      let repere = findRepere(choice);
      if (choice === "new") {
        repere = reperesForType(type,custom).find(item => repereKey(item.name) === repereKey(name));
        if (!repere) {
          repere = {id:newId(),type,custom,name,symbol:repereSymbols[type]};
          repereCatalog.push(repere);
        }
      }
      if (!repere) return;
      text = repere.name;
      repereId = repere.id;
    }
    const highlight = linkHighlight;
    const existing = linkedAnnotation(highlight,kind);
    if (existing) {
      existing.text = text;
      if (repereId) existing.repereId = repereId;
    } else {
      state.annotations.push({id:newId(),kind,slug:owner,text,range:highlight.range,highlightId:highlight.id,repereId});
      recordUse(owner);
    }
    persistPage(repereId ? {readerReperes:{[repereId]:findRepere(repereId)}} : {});
    const drafts = linkDrafts.get(highlight);
    if (drafts) delete drafts[kind];
    closeLinkMenu();
    renderText();
    renderFooter();
    renderPageAnnotations();
    announce(kind === "note" ? "Note enregistrée sur ce passage." : "Repère enregistré sur ce passage.");
    (toolButtons.get(highlight.owner) || toolButtons.get("surligner")).focus({preventScroll:true});
  });

  function associatePassage(highlight,kind,owner) {
    if (deletionBusy || eraseMode) return;
    let annotation = annotationAt(kind,highlight.range);
    if (!annotation) {
      annotation = {id:newId(),kind,owner,range:highlight.range};
      state.annotations.push(annotation);
      recordUse(owner);
    }
    if (annotation !== highlight) annotation.highlightId = highlight.id;
    persistPage();
    closeLinkMenu();
    renderText();
    renderFooter();
    if (recap.isOpen()) recap.render();
    announce(kind === "citation" ? "Citation associée." : "Passage favori associé.");
  }

  for (const action of linkActions) {
    one(action.selector).addEventListener("click",() => {
      if (!linkHighlight) return;
      if (action.kind === "note" || action.kind === "tag") openLinkEntry(action);
      else associatePassage(linkHighlight,action.kind,action.owner);
    });
  }
  reader.addEventListener("pointerdown",event => {
    if (activeLinkEntry?.kind === "tag") return;
    if (!linkMenu.hidden && !linkMenu.contains(event.target) && !event.target.closest("[data-linked-mark]")) closeLinkMenu();
  });
  reader.addEventListener("keydown",event => {
    if (event.key === "Escape" && !linkMenu.hidden) {
      const owner = linkHighlight.owner;
      closeLinkMenu();
      (toolButtons.get(owner) || toolButtons.get("surligner")).focus({preventScroll:true});
    }
  });
  reading.addEventListener("click",event => {
    if (eraseMode || deletionBusy) return;
    if (activeLinkEntry?.kind === "tag") return;
    const id = event.target.closest("[data-linked-mark]")?.dataset.linkedMark;
    if (!id || currentSelection() || !sheet.hidden) return;
    const highlight = state.annotations.find(item => String(item.id) === id);
    if (!highlight) return;
    if (pending) applyRange(pending,highlight.range);
    else showLinkMenu(highlight);
  });

  // Tampon à repère (variante C choisie par Eli) : un repère choisi une fois, posé sur chaque passage sélectionné.
  let stampRepere = null;
  const passageMarkKinds = new Set(["highlight","underline","circle","bracket"]);
  const stampPanel = document.createElement("div");
  stampPanel.className = "stamp-panel";
  stampPanel.dataset.stampPanel = "";
  stampPanel.setAttribute("role","dialog");
  stampPanel.setAttribute("aria-label","Tampon à repère");
  stampPanel.hidden = true;
  layout.append(stampPanel);

  function placeStamp(active) {
    const frame = layout.getBoundingClientRect();
    stampPanel.toggleAttribute("data-active",active);
    if (active) { stampPanel.style.top = ""; return; }
    const nav = root.closest("[data-reader-surface]")?.querySelector(".commandes-lecture") || document.querySelector(".commandes-lecture");
    const bottom = nav?.getBoundingClientRect().bottom ?? frame.top;
    stampPanel.style.top = Math.max(8,bottom - frame.top + 6) + "px";
  }

  function stampPassage(operation,range) {
    const repere = findRepere(operation.stamp);
    if (!repere) return;
    let mark = state.annotations.find(item => passageMarkKinds.has(item.kind) && item.range?.start === range.start && item.range?.end === range.end);
    if (!mark) {
      mark = {kind:"highlight",owner:"surligner",color:lastHighlight,range,id:newId()};
      state.annotations.push(mark);
    }
    const already = state.annotations.some(item => item.kind === "tag" && item.repereId === repere.id &&
      (item.highlightId === mark.id || (item.range?.start === range.start && item.range?.end === range.end)));
    if (!already) {
      state.annotations.push({id:newId(),kind:"tag",slug:"etiquette-personnalisee",text:repere.name,range,highlightId:mark.id,repereId:repere.id});
      recordUse("repere-tampon");
    }
    persistPage({readerReperes:{[repere.id]:repere}});
    clearSelection();
    renderText();
    renderFooter();
    renderPageAnnotations();
    if (recap.isOpen()) recap.render();
    announce(already ? "« " + repere.name + " » est déjà sur ce passage." : "« " + repere.name + " » posé. Sélectionne un autre passage ou touche Terminer.");
  }

  function closeStamp() {
    stampRepere = null;
    stampPanel.hidden = true;
    stampPanel.replaceChildren();
    toolButtons.get("repere-tampon")?.setAttribute("aria-pressed","false");
    if (pending?.stamp) setPending(null);
  }

  function armStamp(repere) {
    stampRepere = repere;
    const bar = document.createElement("div");
    bar.className = "stamp-active";
    const chip = button("","stamp-chip stamp-chip-on");
    chip.append(repereEmblem(repere.symbol),span("",repere.name));
    chip.setAttribute("aria-label","Changer de repère · " + repere.name);
    chip.addEventListener("click",() => openStamp(true));
    const hint = span("stamp-hint","Sélectionne les passages");
    const done = button("Terminer","stamp-done");
    done.addEventListener("click",() => { closeStamp(); announce("Tampon rangé."); });
    bar.append(chip,hint,done);
    stampPanel.replaceChildren(bar);
    stampPanel.hidden = false;
    placeStamp(true);
    paintRepereEmblems();
    setPending({kind:"highlight",owner:"repere-tampon",color:lastHighlight,stamp:repere.id});
    assist.hidden = true;
    toolButtons.get("repere-tampon")?.setAttribute("aria-pressed","true");
    announce("Tampon « " + repere.name + " » actif. Sélectionne les passages à marquer.");
  }

  function openStamp(changing = false) {
    if (!changing) closeStamp();
    const box = document.createElement("div");
    box.className = "stamp-choose";
    const title = span("stamp-title","Quel repère poser ?");
    const search = document.createElement("input");
    search.type = "text";
    search.className = "stamp-search";
    search.placeholder = "Chercher ou ajouter…";
    search.setAttribute("aria-label","Chercher ou ajouter un repère");
    const list = document.createElement("div");
    list.className = "stamp-list";
    const close = button("","stamp-close");
    close.setAttribute("aria-label","Fermer le tampon");
    close.append(span("chevron right"));
    close.addEventListener("click",() => { if (stampRepere) armStamp(stampRepere); else closeStamp(); });
    function draw() {
      const query = search.value.trim();
      const found = repereCatalog.filter(item => !query || repereKey(item.name).includes(repereKey(query)));
      list.replaceChildren(...found.map(item => {
        const chip = button("","stamp-chip");
        chip.append(repereEmblem(item.symbol),span("",item.name));
        chip.setAttribute("aria-label",(item.custom || repereLabels.get(item.type) || "Repère") + " · " + item.name);
        chip.addEventListener("click",() => armStamp(item));
        return chip;
      }));
      if (query && !repereCatalog.some(item => repereKey(item.name) === repereKey(query))) {
        const create = document.createElement("div");
        create.className = "stamp-create";
        create.append(span("stamp-create-label","Créer « " + query + " » comme :"));
        for (const [type,label] of repereLabels) {
          if (type === "autre") continue;
          const choice = button("","stamp-chip");
          choice.append(repereEmblem(repereSymbols[type]),span("",label));
          choice.addEventListener("click",() => {
            let repere = reperesForType(type,"").find(item => repereKey(item.name) === repereKey(query));
            if (!repere) {
              repere = {id:newId(),type,custom:"",name:query,symbol:repereSymbols[type]};
              repereCatalog.push(repere);
              persistPage({readerReperes:{[repere.id]:repere}});
            }
            armStamp(repere);
          });
          create.append(choice);
        }
        list.append(create);
      } else if (!found.length) list.append(span("repere-empty","Tape un nom pour créer ton premier repère."));
      paintRepereEmblems();
    }
    search.addEventListener("input",draw);
    search.addEventListener("keydown",event => {
      if (event.key === "Enter") { event.preventDefault(); list.querySelector(".stamp-chip")?.click(); }
      if (event.key === "Escape") { event.preventDefault(); close.click(); }
    });
    const head = document.createElement("div");
    head.className = "stamp-head";
    head.append(title,close);
    box.append(head,search,list);
    stampPanel.replaceChildren(box);
    stampPanel.hidden = false;
    placeStamp(false);
    toolButtons.get("repere-tampon")?.setAttribute("aria-pressed","true");
    draw();
    search.focus({preventScroll:true});
  }

  function applyTextMark(operation,range) {
    if (deletionBusy || eraseMode) return;
    if (operation.stamp) { stampPassage(operation,range); return; }
    let mark = annotationAt(operation.kind,range);
    const changed = !mark || mark.color !== operation.color || mark.line !== operation.line;
    if (mark) {
      mark.color = operation.color;
      mark.line = operation.line;
      mark.id ??= newId();
    } else {
      mark = {...operation,range,id:newId()};
      state.annotations.push(mark);
    }
    if (changed) recordUse(operation.owner);
    persistPage();
    clearSelection();
    setPending(null);
    renderText();
    renderFooter();
    showLinkMenu(mark);
    const result = operation.kind === "underline" ? "Passage souligné." : "Passage surligné.";
    announce(result + " Les options d’association sont disponibles.");
  }

  document.addEventListener("selectionchange",() => {
    if (root.hidden || !current || eraseMode || deletionBusy) return;
    const range = currentSelection();
    if (!range) {
      if (pending) clearTimeout(selectionTimer);
      return;
    }
    selectedRange = range;
    if (!sheet.hidden && view === "editor" && !editedAnnotation) refreshEditor();
    if (pending) {
      clearTimeout(selectionTimer);
      selectionTimer = setTimeout(() => {
        const ready = currentSelection();
        if (!root.hidden && pending && ready) applyRange(pending,ready);
      },650);
    }
  },{signal});
  reading.addEventListener("pointerdown",event => {
    if (event.target.closest(".inline-symbol")) return;
    pageMeaning.hidden = true;
    selectedRange = null;
    if (!sheet.hidden && view === "editor" && !editedAnnotation) refreshEditor();
  });
  sheet.addEventListener("pointerdown",() => { selectedRange = currentSelection() || selectedRange; });
  rail.addEventListener("pointerdown",() => { selectedRange = currentSelection() || selectedRange; });
  fiche.addEventListener("click",() => {
    setEraseMode(false);
    if (!options.hidden) closeOptions();
    if (!current) return;
    closeRibbonNotes();
    closeLinkMenu();
    showSheet(false);
    clearSelection();
    recap.open();
    syncChrome();
  });
  for (const back of all("[data-back]")) back.addEventListener("click",() => {
    showSheet(false);
    toolButtons.get(tool)?.focus({preventScroll:true});
  });
  for (const choice of lineChoices) choice.addEventListener("click",() => {
    underlineLine = choice.dataset.line;
    saveProfile();
    closeOptions(true);
    armUnderline();
  });

  function makeSymbol(glyph,className,origin) {
    const item = button("",className + " symbol-button");
    item.setAttribute("aria-label",symbolNames.get(glyph));
    if (origin) {
      origin.id ??= newId();
      item.dataset.annotationId = origin.id;
      item.dataset.annotationKind = "symbol";
    }
    item.append(symbolArt(glyph));
    wireSymbol(item,glyph,origin);
    return item;
  }
  function showMeaning(glyph) {
    const label = symbolNames.get(glyph);
    announce(label);
    if (configuring === "symbole" || (!sheet.hidden && view === "symbol")) {
      meaning.textContent = label;
      meaning.hidden = false;
      positionSymbolPanel();
    } else {
      pageMeaning.textContent = label;
      pageMeaning.hidden = false;
    }
  }
  function wordAt(clientX,clientY) {
    const at = document.caretPositionFromPoint?.(clientX,clientY);
    const legacy = at ? null : document.caretRangeFromPoint?.(clientX,clientY);
    if (!at && !legacy) return null;
    const node = at?.offsetNode || legacy.startContainer;
    const offset = at?.offset ?? legacy.startOffset;
    const absolute = offsetFor(node,offset);
    const run = offsets.findIndex((start,index) => absolute >= start && absolute < offsets[index+1]);
    if (absolute === null || run < 0) return null;
    const startOffset = offsets[run];
    const local = absolute - startOffset;
    const text = sectionTexts[run];
    for (const match of text.matchAll(/[\p{L}\p{N}’'-]+/gu)) {
      if (match.index <= local && local <= match.index + match[0].length) {
        return {start:startOffset + match.index,end:startOffset + match.index + match[0].length};
      }
    }
    return null;
  }
  function placeSymbol(glyph,clientX,clientY,origin) {
    if (deletionBusy || eraseMode) return;
    const bounds = page.getBoundingClientRect();
    const inPage = bounds.width && bounds.height && clientX >= bounds.left && clientX <= bounds.right &&
      clientY >= bounds.top && clientY <= bounds.bottom;
    const range = currentSelection() || selectedRange || (inPage ? wordAt(clientX,clientY) : null);
    if (!range && !inPage) return;
    if (origin) {
      const collection = origin.range ? state.annotations : state.placement;
      const index = collection.indexOf(origin);
      if (index >= 0) collection.splice(index,1);
    }
    if (range) state.annotations.push({id:origin?.id || newId(),kind:"symbol",glyph,range});
    else state.placement.push({id:origin?.id || newId(),glyph,offset:leafStart,x:(clientX - bounds.left)/bounds.width,y:(clientY - bounds.top)/bounds.height});
    clearSelection();
    persistPage();
    renderText();
    if (!origin) {
      recordUse("symbole");
      if (view === "symbol" || configuring === "symbole") {
        meaning.hidden = true;
        positionSymbolPanel();
      }
    }
    announce("Symbole placé.");
  }
  function wireSymbol(item,glyph,origin) {
    let gesture = null;
    let timer;
    let suppressUntil = -Infinity;
    function moveGhost(x,y) {
      const bounds = reader.getBoundingClientRect();
      ghost.style.left = (x - bounds.left) + "px";
      ghost.style.top = (y - bounds.top) + "px";
    }
    function stop() {
      clearTimeout(timer);
      ghost.hidden = true;
      gesture = null;
    }
    item.addEventListener("click",event => {
      if (eraseMode || deletionBusy) return;
      if (event.detail > 0 && performance.now() < suppressUntil) return;
      showMeaning(glyph);
    });
    item.addEventListener("pointerdown",event => {
      if (eraseMode || deletionBusy) return;
      if (event.button !== 0 || event.isPrimary === false) return;
      gesture = {id:event.pointerId,held:false,x:event.clientX,y:event.clientY};
      item.setPointerCapture?.(event.pointerId);
      timer = setTimeout(() => {
        if (!gesture) return;
        gesture.held = true;
        ghost.replaceChildren(symbolArt(glyph));
        moveGhost(gesture.x,gesture.y);
        ghost.hidden = false;
      },420);
    });
    item.addEventListener("pointermove",event => {
      if (gesture?.id !== event.pointerId) return;
      gesture.x = event.clientX;
      gesture.y = event.clientY;
      if (gesture.held) moveGhost(gesture.x,gesture.y);
    });
    item.addEventListener("pointerup",event => {
      if (gesture?.id !== event.pointerId) return;
      if (gesture.held) {
        suppressUntil = performance.now() + 500;
        placeSymbol(glyph,event.clientX,event.clientY,origin);
      }
      stop();
    });
    item.addEventListener("pointercancel",stop);
    item.addEventListener("lostpointercapture",stop);
  }
  const symbolTabs = all("[data-symbol-tab]");
  const symbolGrids = all("[data-symbol-grid]");
  for (const [index,[glyph]] of symbols.entries()) {
    const grid = symbolGrids[index < 5 ? 0 : 1];
    grid.append(makeSymbol(glyph,"symbol-picker"));
  }

  function selectSymbolTab(tab) {
    if (tab.getAttribute("aria-selected") === "true") return;
    for (const item of symbolTabs) item.setAttribute("aria-selected",String(item === tab));
    for (const grid of symbolGrids) grid.hidden = grid.dataset.symbolGrid !== tab.dataset.symbolTab;
    meaning.hidden = true;
    positionSymbolPanel();
  }

  for (const tab of symbolTabs) tab.addEventListener("click",() => selectSymbolTab(tab));
  one("[data-symbol-tabs]").addEventListener("keydown",event => {
    const index = symbolTabs.indexOf(event.target);
    if (index < 0) return;
    const direction = {ArrowLeft:1 - index,ArrowRight:1 - index,Home:0,End:1};
    if (!Object.hasOwn(direction,event.key)) return;
    event.preventDefault();
    const tab = symbolTabs[direction[event.key]];
    selectSymbolTab(tab);
    tab.focus();
  });

  function renderText() {
    ensureAnnotationIds(state);
    const marks = state.annotations.filter(item => item.range);
    sections.forEach((section,index) => {
      const {slot} = section;
      const offset = offsets[index];
      const end = offsets[index + 1];
      const overlapping = marks.filter(item => item.range.start < end && item.range.end > offset);
      // A paragraph without marks, before and now, keeps its text: a very long chapter stays quick.
      if (section.plain && !overlapping.length) return;
      section.plain = !overlapping.length;
      const cuts = new Set([offset,end]);
      for (const {range} of overlapping) {
        cuts.add(Math.max(offset,range.start));
        cuts.add(Math.min(end,range.end));
      }
      const points = [...cuts].sort((a,b) => a - b);
      const fragment = document.createDocumentFragment();
      points.slice(1).forEach((to,piece) => {
        const from = points[piece];
        const text = sectionTexts[index].slice(from - offset,to - offset);
        const applicable = overlapping.filter(item => item.range.start <= from && item.range.end >= to);
        if (!applicable.length) {
          fragment.append(text);
          return;
        }
        const part = span("text-mark",text);
        const inkMarks = applicable.filter(item => ["highlight","favorite","circle","margin","tag"].includes(item.kind));
        for (const item of inkMarks) part.classList.add("marked-" + item.kind);
        const highlight = inkMarks.findLast(item => item.kind === "highlight");
        if (highlight?.color) part.style.setProperty("--mark-color",highlight.color);
        const linked = applicable.filter(item => item.id !== undefined &&
          (item.kind === "highlight" || item.kind === "underline" ||
            (!item.highlightId && ["note","tag","favorite","citation"].includes(item.kind))));
        if (linked.length) {
          part.dataset.textFrom = from;
          part.dataset.textTo = to;
          part.dataset.linkedMark = linked.at(-1).id;
          part.dataset.linkedMarks = linked.map(item => item.id).join(" ");
          part.classList.add("cursor-interaction");
        }
        const underline = applicable.findLast(item => item.kind === "underline");
        const cited = applicable.some(item => item.kind === "citation");
        if (underline || cited) {
          const style = underline ? underline.line || "simple" : "dotted";
          part.classList.add("marked-underline","marked-" + style);
          if (underline) {
            part.classList.add("underline-ink");
            part.style.setProperty("--line-color",underline.color || "var(--line-default)");
            part.dataset.underlineId = underline.id;
            part.dataset.underlineStyle = style;
          }
          if (cited && underline && style !== "dotted") {
            part.replaceChildren(span("marked-underline marked-dotted citation-on-line",text));
          }
        }
        fragment.append(part);
        for (const item of applicable.filter(item => item.range.end === to)) {
          if (item.kind === "favorite") {
            const heart = art("passage-favori");
            heart.classList.add("favorite-heart");
            heart.dataset.readingDecoration = "";
            heart.dataset.annotationId = item.id;
            fragment.append(heart);
          }
          if (item.kind === "symbol") {
            const symbol = makeSymbol(item.glyph,"inline-symbol",item);
            symbol.dataset.readingDecoration = "";
            fragment.append(symbol);
          }
        }
      });
      slot.replaceChildren(fragment);
    });
    const layer = one("[data-free-symbols]");
    layer.replaceChildren(...state.placement.filter(onLeaf).map(item => {
      const marker = makeSymbol(item.glyph,"free-symbol",item);
      marker.style.left = (item.x * 100) + "%";
      marker.style.top = (item.y * 100) + "%";
      return marker;
    }));
    renderMarginReperes();
    scheduleDecorations();
  }

  function positionMarginReperes() {
    if (marginReperes.hidden || root.hidden) return;
    const bounds = page.getBoundingClientRect();
    const fragments = [...reading.querySelectorAll("[data-text-from]")];
    const positions = [...marginReperes.children].map(marker => {
      const start = Number(marker.dataset.marginStart);
      const fragment = fragments.find(mark => Number(mark.dataset.textFrom) <= start &&
        Number(mark.dataset.textTo) > start);
      const paragraphIndex = offsets.findIndex((offset,index) => start >= offset && start < offsets[index + 1]);
      const anchor = fragment?.getClientRects()[0] || sections[paragraphIndex]?.slot.parentElement?.getBoundingClientRect();
      return {marker,top:Math.max(0,(anchor?.top ?? bounds.top) - bounds.top - 7)};
    });
    positions.sort((a,b) => a.top - b.top);
    let nextTop = 0;
    for (const {marker,top} of positions) {
      const placed = Math.max(top,nextTop);
      marker.style.top = placed + "px";
      nextTop = placed + Math.max(marker.getBoundingClientRect().height,44) + 3;
    }
  }

  // Quand la marge apparaît ou disparaît, la page reste sur le passage en cours d'annotation.
  let passageFrame = 0;
  function keepPassageInView(preferred) {
    const start = preferred ?? (linkHighlight || activeTag)?.range?.start ?? selectedRange?.start;
    const position = current?.position;
    if (start == null || position == null) return;
    cancelAnimationFrame(passageFrame);
    passageFrame = requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!signal.aborted && current?.position === position) Promise.resolve(navigate(position,start)).catch(() => {});
    }));
  }

  function renderMarginReperes() {
    const inMargin = item => item.kind === "tag" && item.range && item.repereId;
    const markers = state.annotations.filter(onLeaf).filter(inMargin)
      .map(item => ({item,repere:findRepere(item.repereId)})).filter(({repere}) => repere);
    // La marge des repères est réservée pour tout le livre : la largeur du texte ne change pas d'une page à l'autre.
    const bookHasMargin = state.annotations.some(inMargin) ||
      Object.entries(persisted).some(([key,entry]) => key !== current?.key && entry?.annotations?.some(inMargin));
    if (page.hasAttribute("data-with-margin-reperes") !== bookHasMargin) {
      const width = reading.getBoundingClientRect().width;
      page.toggleAttribute("data-with-margin-reperes",bookHasMargin);
      const recent = [...state.annotations].reverse().find(inMargin);
      if (current && Math.abs(reading.getBoundingClientRect().width - width) > 1) keepPassageInView(recent?.range?.start);
    }
    marginReperes.hidden = !markers.length;
    marginReperes.replaceChildren(...markers.map(({item,repere}) => {
      const marker = button("","margin-repere");
      marker.dataset.marginRepere = item.repereId;
      marker.dataset.marginStart = item.range.start;
      marker.dataset.annotationId = item.id;
      const label = repereDescription(item);
      marker.setAttribute("aria-label",label);
      marker.setAttribute("data-tooltip",label);
      marker.append(repereEmblem(repere.symbol),span("margin-repere-label",repere.name));
      marker.addEventListener("click",() => {
        if (activeLinkEntry?.kind === "tag") return;
        const highlight = state.annotations.find(entry => entry.id === item.highlightId) || item;
        if (!options.hidden) closeOptions();
        if (!sheet.hidden) showSheet(false);
        showLinkMenu(highlight);
        openLinkEntry(linkActions.find(action => action.kind === "tag"));
      });
      return marker;
    }));
    if (markers.length) paintRepereEmblems();
    positionMarginReperes();
  }

  function ensureAnnotationIds(entry) {
    for (const item of [...(entry.annotations || []),...(entry.placement || []),...(entry.note ? [entry.note] : [])]) {
      item.id ??= newId();
    }
    return entry;
  }

  function bookmarkValue(key) {
    return bookmarkOverrides.has(key) ? bookmarkOverrides.get(key) : Boolean(book.bookmarkMap?.[key]);
  }

  function snapshotPage() {
    if (!current) return;
    ensureAnnotationIds(state);
    persisted[current.key] = {
      ...persisted[current.key],position:current.position,label:current.label,chapterLabel:current.chapter?.label,chapterKey:current.chapter?.key,
      annotations:state.annotations.map(item => {
        item.chapterLabel ??= current.chapter?.label;
        item.chapterKey ??= current.chapter?.key;
        return item.range ? {...item,quote:quoteFor(item.range)} : {...item};
      }),
      placement:state.placement.map(item => ({...item})),documentRevision:book.documentRevision || ""
    };
  }

  function mergeRectangles(rectangles) {
    const result = [];
    for (const rectangle of rectangles.filter(rect => rect.width > .2 && rect.height > .2)
      .map(rect => ({left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom,width:rect.width,height:rect.height}))
      .sort((a,b) => Math.abs(a.top - b.top) < 2 ? a.left - b.left : a.top - b.top)) {
      const previous = result.at(-1);
      if (previous && Math.abs(previous.top - rectangle.top) < 2 && Math.abs(previous.bottom - rectangle.bottom) < 2 && rectangle.left <= previous.right + 2) {
        previous.right = Math.max(previous.right,rectangle.right);
        previous.width = previous.right - previous.left;
      } else result.push(rectangle);
    }
    return result;
  }

  function textRange(range) {
    if (!range || !Number.isFinite(range.start) || !Number.isFinite(range.end) || range.end <= range.start) return null;
    const domRange = document.createRange();
    let began = false;
    for (let index = 0; index < sections.length; index++) {
      if (offsets[index + 1] <= range.start || offsets[index] >= range.end) continue;
      const walker = document.createTreeWalker(sections[index].slot,NodeFilter.SHOW_TEXT,{
        acceptNode(node) { return node.parentElement?.closest("[data-reading-decoration]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; }
      });
      let offset = offsets[index];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const end = offset + node.data.length;
        if (!began && range.start < end && range.start >= offset) {
          domRange.setStart(node,range.start - offset);
          began = true;
        }
        if (began && range.end <= end) {
          domRange.setEnd(node,Math.max(0,range.end - offset));
          return domRange;
        }
        offset = end;
      }
    }
    return null;
  }

  function rangeRectangles(range) {
    const selection = textRange(range);
    return selection ? mergeRectangles([...selection.getClientRects()]) : [];
  }

  function drawSoftLines(svg,rectangles,style,bounds) {
    for (const rect of rectangles) {
      const x = rect.left - bounds.left + .3;
      const y = rect.bottom - bounds.top + .25;
      const width = Math.max(.5,rect.width - .6);
      if (style === "dotted") {
        const radius = Math.min(1.1,width / 2);
        const count = Math.max(1,Math.floor(width / 5.5) + 1);
        const step = count > 1 ? Math.max(0,width - radius * 2) / (count - 1) : 0;
        for (let dot = 0; dot < count; dot++) svg.append(vector("circle",{cx:x + radius + dot * step,cy:y,r:radius,fill:"currentColor"}));
      } else {
        const stroke = style === "double" ? 1.2 : 1.5;
        svg.append(vector("line",{x1:x,y1:y,x2:x + width,y2:y,stroke:"currentColor","stroke-width":stroke,"stroke-linecap":"round"}));
        if (style === "double") svg.append(vector("line",{x1:x,y1:y + 3.2,x2:x + width,y2:y + 3.2,stroke:"currentColor","stroke-width":stroke,"stroke-linecap":"round"}));
      }
    }
  }

  function drawUnderlineSamples() {
    if (underlineStyles.hidden || options.hidden) return;
    for (const choice of lineChoices) {
      const sample = choice.querySelector(".marked-underline");
      if (!sample) continue;
      sample.querySelector(".ink-drawing")?.remove();
      sample.removeAttribute("data-ink-drawn");
      const bounds = sample.getBoundingClientRect();
      if (!bounds.width || !bounds.height) continue;
      const drawing = vector("svg",{class:"ink-drawing",width:bounds.width,height:bounds.height,viewBox:`0 0 ${bounds.width} ${bounds.height}`,"aria-hidden":"true",focusable:"false"});
      drawing.style.color = "var(--line-color,var(--line-default))";
      drawSoftLines(drawing,[bounds],choice.dataset.line,bounds);
      sample.append(drawing);
      sample.dataset.inkDrawn = "";
    }
  }

  function scheduleDecorations() {
    if (decorationFrame) cancelAnimationFrame(decorationFrame);
    decorationFrame = requestAnimationFrame(() => {
      decorationFrame = 0;
      renderDecorations();
    });
  }

  function renderDecorations() {
    if (!current || root.hidden || signal.aborted) return;
    const bounds = page.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    annotationDrawing.replaceChildren();
    annotationDrawing.setAttribute("width",bounds.width);
    annotationDrawing.setAttribute("height",bounds.height);
    annotationDrawing.setAttribute("viewBox",`0 0 ${bounds.width} ${bounds.height}`);
    const viewport = reading.closest('[data-reader-viewport]')?.getBoundingClientRect() || bounds;
    const inViewport = rect => rect.right > viewport.left && rect.left < viewport.right;
    const inkGroups = new Map();
    for (const part of reading.querySelectorAll("[data-underline-id]")) {
      const group = inkGroups.get(part.dataset.underlineId) || {parts:[],style:part.dataset.underlineStyle};
      group.parts.push(part);
      inkGroups.set(part.dataset.underlineId,group);
    }
    for (const [id,{parts,style}] of inkGroups) {
      const mark = state.annotations.find(item => item.id === id);
      if (!mark) continue;
      const rectangles = mergeRectangles(parts.flatMap(part => [...part.getClientRects()]).filter(inViewport));
      if (!rectangles.length) continue;
      const group = vector("g",{"data-annotation-id":id,"data-annotation-kind":"underline"});
      group.style.color = mark.color || "var(--line-default)";
      drawSoftLines(group,rectangles,style,bounds);
      annotationDrawing.append(group);
      for (const part of parts) part.dataset.inkDrawn = "";
    }
    const geometry = [];
    function register(type,item,rectangles,key = current.key) {
      if (!rectangles.length) return;
      geometry.push({type,item,id:item.id,key,label:annotationName(item),rectangles});
    }
    for (const item of state.annotations) {
      if (!onLeaf(item)) continue;
      let rectangles = item.range ? rangeRectangles(item.range).filter(inViewport) : [];
      if (item.kind === "bracket" && rectangles.length) {
        const textBounds = viewport;
        const x = Math.max(6,textBounds.left - bounds.left - 10);
        const top = Math.min(...rectangles.map(rect => rect.top)) - bounds.top - 2;
        const bottom = Math.max(...rectangles.map(rect => rect.bottom)) - bounds.top + 2;
        const bracket = vector("path",{class:"annotation-bracket","data-annotation-id":item.id,"data-annotation-kind":"bracket",
          d:`M ${x + 5} ${top} H ${x + 2} Q ${x} ${top} ${x} ${top + 2} V ${bottom - 2} Q ${x} ${bottom} ${x + 2} ${bottom} H ${x + 5}`,
          fill:"none",stroke:"currentColor","stroke-width":1.5,"stroke-linecap":"round","stroke-linejoin":"round"});
        bracket.style.color = item.color || "var(--line-default)";
        annotationDrawing.append(bracket);
        rectangles = [{left:bounds.left + x - 2,right:bounds.left + x + 7,top:bounds.top + top,bottom:bounds.top + bottom,width:9,height:bottom - top}];
      }
      const controls = [...root.querySelectorAll("[data-annotation-id]")].filter(element =>
        element.dataset.annotationId === item.id && !annotationDrawing.contains(element) && !deleteTargets.contains(element));
      const controlRects = controls.filter(element => !element.closest("[hidden]")).flatMap(element => [...element.getClientRects()]);
      if (item.kind === "symbol" && controlRects.length) rectangles = controlRects;
      else rectangles.push(...controlRects);
      if (!rectangles.length && bookmarkNoteTypes.has(item.slug) && !ribbonOpen.hidden) rectangles = [...ribbonOpen.getClientRects()];
      register("annotation",item,rectangles);
    }
    for (const item of state.placement) {
      const symbol = [...one("[data-free-symbols]").children].find(element => element.dataset.annotationId === item.id);
      if (symbol) register("placement",{...item,kind:"symbol"},[...symbol.getClientRects()]);
    }
    if (state.bookmarked) register("bookmark",{id:"bookmark:" + bookmarkKey(),kind:"bookmark"},[...ribbonOpen.getClientRects()],bookmarkKey());
    const chapterNote = current.chapter && persisted[current.chapter.key]?.note;
    if (chapterNote) register("chapter-note",chapterNote,[...ribbonOpen.getClientRects()],current.chapter.key);
    annotationGeometry = geometry;
    renderDeleteTargets();
    drawUnderlineSamples();
  }

  function closeDeleteChoice() {
    deleteChoice.hidden = true;
    deleteChoice.replaceChildren();
  }

  function renderDeletionChrome() {
    root.dataset.deleteMode = String(eraseMode);
    root.dataset.hasUndo = String(Boolean(undoStack.length));
    deleteTool.setAttribute("aria-pressed",String(eraseMode));
    deleteTool.setAttribute("aria-label",eraseMode ? "Quitter la suppression d’annotations" : "Supprimer une annotation");
    // La pastille « supprimé · Annuler » s'efface seule après quelques secondes ; une nouvelle suppression la rouvre.
    const notice = deleteMessage + "|" + undoStack.length;
    if (notice !== shownNotice) {
      shownNotice = notice;
      noticeExpired = false;
      clearTimeout(noticeTimer);
      noticeTimer = 0;
    }
    if (deleteMessage && !deletionBusy && !noticeTimer) {
      // Variante A choisie par Eli : la pastille reste 3 s, un trait fin montre le temps restant.
      deleteStatus.removeAttribute("data-counting");
      void deleteTimer.offsetWidth;
      deleteStatus.style.setProperty("--countdown",NOTICE_DELAY + "ms");
      deleteStatus.setAttribute("data-counting","");
      noticeTimer = setTimeout(() => {
        noticeExpired = true;
        deleteMessage = "";
        shownNotice = "|" + undoStack.length;
        deleteStatus.removeAttribute("data-counting");
        if (!signal.aborted) renderDeletionChrome();
      },NOTICE_DELAY);
    }
    if (!deleteMessage) deleteStatus.removeAttribute("data-counting");
    const quiet = noticeExpired && !deleteMessage;
    deleteStatus.hidden = !current || (eraseMode ? false : quiet || (!undoStack.length && !deleteMessage));
    undoMessage.textContent = deleteMessage || (eraseMode ? "Touche l’annotation à supprimer." : "");
    undoButton.hidden = !undoStack.length || (quiet && !eraseMode);
    undoButton.disabled = deletionBusy;
    undoButton.setAttribute("aria-label",undoStack.length ? "Annuler la suppression · " + undoStack.at(-1).label : "Annuler la suppression");
    deleteTargets.hidden = !eraseMode;
  }

  function setEraseMode(enabled) {
    if (eraseMode === enabled) return;
    eraseMode = enabled;
    closeDeleteChoice();
    if (enabled) {
      closeOptions();
      closeLinkMenu();
      closeRibbonNotes();
      if (!sheet.hidden) showSheet(false);
      setPending(null);
      clearSelection();
      deleteMessage = "";
      announce("Suppression activée. Touche une annotation pour la supprimer.");
    } else if (!undoStack.length) deleteMessage = "";
    renderDeletionChrome();
    scheduleDecorations();
  }

  function renderDeleteTargets() {
    const focused = deleteTargets.contains(document.activeElement) ? document.activeElement.dataset.deleteTarget : null;
    deleteTargets.replaceChildren();
    deleteTargets.hidden = !eraseMode;
    if (!eraseMode) return;
    const pageBounds = page.getBoundingClientRect();
    for (const entry of annotationGeometry) {
      const rect = entry.rectangles[0];
      if (!rect) continue;
      const control = button("","annotation-delete-target");
      control.dataset.deleteTarget = entry.type + ":" + entry.id;
      control.dataset.deleteKind = entry.type;
      control.dataset.annotationId = entry.id;
      control.dataset.annotationKind = entry.item.kind;
      const description = entry.item.text || entry.item.quote || (entry.item.range ? quoteFor(entry.item.range) : "");
      control.setAttribute("aria-label","Supprimer · " + entry.label + (description ? " · " + description.slice(0,90) : ""));
      control.disabled = deletionBusy;
      control.style.left = Math.max(0,rect.left - pageBounds.left - Math.max(0,44 - rect.width) / 2) + "px";
      control.style.top = Math.max(0,rect.top - pageBounds.top - Math.max(0,44 - rect.height) / 2) + "px";
      control.style.width = Math.max(44,Math.min(rect.width,pageBounds.width)) + "px";
      control.style.height = Math.max(44,Math.min(rect.height,80)) + "px";
      control.addEventListener("click",() => {
        const rect = control.getBoundingClientRect();
        chooseDeletion(rect.left + rect.width / 2,rect.top + rect.height / 2,entry,true);
      });
      deleteTargets.append(control);
      if (focused === control.dataset.deleteTarget) control.focus({preventScroll:true});
    }
  }

  function deletionOperation(entry) {
    const operation = {type:entry.type,key:entry.key,pageKey:current.key,position:current.position,offset:leafStart,
      revision:book.documentRevision || "",label:entry.label,item:structuredClone(entry.item),related:[]};
    if (entry.type === "annotation" || entry.type === "placement") {
      const collection = entry.type === "annotation" ? state.annotations : state.placement;
      operation.index = collection.findIndex(item => item.id === entry.id);
      if (operation.index < 0) return null;
      operation.item = structuredClone(collection[operation.index]);
      if (entry.type === "annotation") operation.related = state.annotations.filter(item => item.highlightId === entry.id)
        .map(item => ({id:item.id,highlightId:item.highlightId}));
    }
    return operation;
  }

  function changeDeletedAnnotation(operation,restore) {
    const {type,key,item} = operation;
    if (type === "bookmark") {
      bookmarkOverrides.set(key,restore);
      if (current && (current.key === key || key.startsWith(current.key+"@"))) state.bookmarked = restore;
      return {bookmarkMap:{[key]:restore ? true : null}};
    }
    if (type === "chapter-note") {
      persisted[key] = {...persisted[key],note:restore ? structuredClone(item) : null};
    } else {
      const entry = current?.key === key ? state : persisted[key];
      if (!entry) return null;
      const collectionName = type === "placement" ? "placement" : "annotations";
      const collection = entry[collectionName] ||= [];
      const index = collection.findIndex(candidate => candidate.id === item.id);
      if (restore) {
        if (index < 0) collection.splice(Math.min(operation.index,collection.length),0,structuredClone(item));
        for (const link of operation.related) {
          const linked = entry.annotations?.find(candidate => candidate.id === link.id);
          if (linked && !linked.highlightId) linked.highlightId = link.highlightId;
        }
      } else {
        if (index >= 0) collection.splice(index,1);
        for (const link of operation.related) {
          const linked = entry.annotations?.find(candidate => candidate.id === link.id);
          if (linked?.highlightId === item.id) linked.highlightId = null;
        }
      }
      if (current?.key === key) snapshotPage();
    }
    return {readerAnnotations:{[key]:persisted[key]}};
  }

  function refreshAfterDeletion() {
    if (current) {
      if (activeTag && !state.annotations.some(item => item.id === activeTag.id)) activeTag = null;
      renderRibbon();
      renderText();
      renderFooter();
      renderPageAnnotations();
      if (recap.isOpen()) recap.render();
    }
    renderDeletionChrome();
  }

  async function removeAnnotation(entry,keyboard = false) {
    if (!eraseMode || deletionBusy || !current) return;
    const operation = deletionOperation(entry);
    if (!operation) return;
    snapshotPage();
    deletionBusy = true;
    closeDeleteChoice();
    closeLinkMenu();
    closeRibbonNotes();
    const payload = changeDeletedAnnotation(operation,false);
    if (!payload) { deletionBusy = false; return; }
    undoStack.push(operation);
    deleteMessage = operation.label + " supprimé.";
    refreshAfterDeletion();
    const saved = await enqueue(payload,{quiet:true});
    if (signal.aborted) { deletionBusy = false; return; }
    if (!saved) {
      changeDeletedAnnotation(operation,true);
      const index = undoStack.indexOf(operation);
      if (index >= 0) undoStack.splice(index,1);
      deleteMessage = "Suppression non enregistrée. L’annotation a été restaurée.";
    }
    if (operation.type === "bookmark") bookmarkOverrides.delete(operation.key);
    deletionBusy = false;
    if (signal.aborted) return;
    refreshAfterDeletion();
    announce(deleteMessage);
    if (keyboard) (saved ? undoButton : deleteTool).focus({preventScroll:true});
  }

  function applyOperation(operation,restore) {
    if (operation.type !== "group") return changeDeletedAnnotation(operation,restore);
    const parts = (restore ? [...operation.ops].reverse() : operation.ops).map(op => changeDeletedAnnotation(op,restore));
    if (parts.some(part => !part)) return null;
    return {readerAnnotations:Object.assign({},...parts.map(part => part.readerAnnotations || {}))};
  }

  async function removePassage(mark,linked,keyboard = false) {
    if (!eraseMode || deletionBusy || !current) return;
    snapshotPage();
    deletionBusy = true;
    closeDeleteChoice();
    closeLinkMenu();
    closeRibbonNotes();
    const ops = [];
    for (const entry of [...linked,mark]) {
      const op = deletionOperation(entry);
      if (!op || !changeDeletedAnnotation(op,false)) continue;
      ops.push(op);
    }
    if (!ops.length) { deletionBusy = false; return; }
    const first = ops.at(-1);
    const operation = {...first,type:"group",ops,label:"Passage"};
    undoStack.push(operation);
    deleteMessage = "Passage supprimé.";
    refreshAfterDeletion();
    const saved = await enqueue({readerAnnotations:{[current.key]:persisted[current.key]}},{quiet:true});
    if (signal.aborted) { deletionBusy = false; return; }
    if (!saved) {
      applyOperation(operation,true);
      const index = undoStack.indexOf(operation);
      if (index >= 0) undoStack.splice(index,1);
      deleteMessage = "Suppression non enregistrée. L’annotation a été restaurée.";
    }
    deletionBusy = false;
    refreshAfterDeletion();
    announce(deleteMessage);
    if (keyboard) (saved ? undoButton : deleteTool).focus({preventScroll:true});
  }

  async function undoDeletion() {
    const operation = undoStack.at(-1);
    if (!operation || deletionBusy) return;
    if (operation.revision !== (book.documentRevision || "")) {
      announce("Cette annotation appartient à une autre version du document.");
      return;
    }
    deletionBusy = true;
    closeDeleteChoice();
    closeLinkMenu();
    closeRibbonNotes();
    const payload = applyOperation(operation,true);
    if (!payload) { deletionBusy = false; return; }
    deleteMessage = operation.label + " restauré.";
    refreshAfterDeletion();
    const saved = await enqueue(payload,{quiet:true});
    if (signal.aborted) { deletionBusy = false; return; }
    if (saved) {
      undoStack.pop();
    } else {
      applyOperation(operation,false);
      deleteMessage = "Restauration non enregistrée. Tu peux réessayer avec Annuler.";
    }
    if (operation.type === "bookmark") bookmarkOverrides.delete(operation.key);
    if (saved && (current?.key !== operation.pageKey || !onLeaf(operation.item.range ? operation.item : {offset:operation.offset})) && !signal.aborted) {
      try { await navigate(operation.position,operation.item.range?.start ?? operation.offset); }
      catch { deleteMessage = operation.label + " restauré. Reviens à la page d’origine pour le retrouver."; }
    }
    deletionBusy = false;
    if (signal.aborted) return;
    refreshAfterDeletion();
    announce(deleteMessage);
    if (saved && operation.item.range && current?.key === operation.pageKey) {
      textRange(operation.item.range)?.startContainer.parentElement?.scrollIntoView({block:"nearest"});
    }
  }

  const passageMarks = new Set(["highlight","underline","circle","bracket"]);
  function passageOf(entry) {
    // Les annotations rattachées au même passage qu'un trait : repère, note, favori, citation, symbole lié…
    if (entry.type !== "annotation" || !passageMarks.has(entry.item.kind) || !entry.item.range) return [];
    const {start,end} = entry.item.range;
    return annotationGeometry.filter(other => other !== entry && other.type === "annotation" &&
      (other.item.highlightId === entry.id || (other.item.range?.start === start && other.item.range?.end === end && !passageMarks.has(other.item.kind))));
  }
  function chooseDeletion(x,y,forced = null,keyboard = false) {
    if (deletionBusy) return;
    renderDecorations();
    const candidates = forced ? [] : annotationGeometry.map(entry => ({entry,distance:Math.min(...entry.rectangles.map(rect =>
      Math.hypot(Math.max(rect.left - x,0,x - rect.right),Math.max(rect.top - y,0,y - rect.bottom))))}))
      .filter(result => result.distance <= 12).sort((a,b) => a.distance - b.distance);
    const closest = candidates[0]?.distance;
    let selected = forced ? [annotationGeometry.find(entry => entry.id === forced.id) || forced]
      : candidates.filter(result => result.distance <= (closest === 0 ? 0 : closest + 3)).map(result => result.entry);
    closeDeleteChoice();
    if (!selected.length) return;
    // Choix d'Eli : si le passage porte d'autres annotations, on demande « Seulement le trait » ou « Tout le passage ».
    const mark = selected.find(entry => passageOf(entry).length);
    if (mark) {
      const linked = passageOf(mark);
      const names = {highlight:"le surlignage",underline:"le soulignement",circle:"le contour",bracket:"le crochet"};
      const question = document.createElement("p");
      question.className = "delete-choice-question";
      question.textContent = "Ce passage a aussi : " + [...new Set(linked.map(entry => entry.label.toLocaleLowerCase("fr")))].join(", ") + ".";
      const only = button("Seulement " + (names[mark.item.kind] || "le trait"),"delete-choice-button");
      only.addEventListener("click",() => removeAnnotation(mark,keyboard));
      const everything = button("Tout le passage","delete-choice-button delete-choice-all");
      everything.addEventListener("click",() => removePassage(mark,linked,keyboard));
      deleteChoice.append(question,only,everything);
      selected = selected.filter(entry => entry !== mark && !linked.includes(entry));
      for (const entry of selected) {
        const description = entry.item.text || (entry.item.range ? quoteFor(entry.item.range) : "");
        const choice = button(entry.label + (description ? " · " + description.slice(0,48) : ""),"delete-choice-button");
        choice.addEventListener("click",() => removeAnnotation(entry,keyboard));
        deleteChoice.append(choice);
      }
      deleteChoice.hidden = false;
      const bounds = page.getBoundingClientRect();
      deleteChoice.style.left = Math.max(8,Math.min(x - bounds.left - 20,bounds.width - deleteChoice.offsetWidth - 8)) + "px";
      deleteChoice.style.top = Math.max(8,Math.min(y - bounds.top + 6,bounds.height - deleteChoice.offsetHeight - 8)) + "px";
      only.focus({preventScroll:true});
      announce("Ce passage porte d’autres annotations. Choisis ce que tu veux supprimer.");
      return;
    }
    if (selected.length === 1) { removeAnnotation(selected[0],keyboard); return; }
    for (const entry of selected) {
      const description = entry.item.text || (entry.item.range ? quoteFor(entry.item.range) : "");
      const choice = button(entry.label + (description ? " · " + description.slice(0,48) : ""),"delete-choice-button");
      choice.addEventListener("click",() => removeAnnotation(entry));
      deleteChoice.append(choice);
    }
    deleteChoice.hidden = false;
    const bounds = page.getBoundingClientRect();
    deleteChoice.style.left = Math.max(8,Math.min(x - bounds.left - 20,bounds.width - deleteChoice.offsetWidth - 8)) + "px";
    deleteChoice.style.top = Math.max(8,Math.min(y - bounds.top + 6,bounds.height - deleteChoice.offsetHeight - 8)) + "px";
    deleteChoice.firstElementChild?.focus({preventScroll:true});
    announce("Plusieurs annotations se trouvent ici. Choisis celle à supprimer.");
  }

  function eraseSurface(target) {
    return options.hidden && target instanceof Element && !target.closest("[data-delete-choice],[data-delete-target]") &&
      (page.contains(target) || one("[data-page-foot]").contains(target));
  }
  deleteTool.addEventListener("focus",() => {
    for (const tool of toolButtons.values()) tool.tabIndex = -1;
    deleteTool.tabIndex = 0;
  });
  deleteTool.addEventListener("click",() => {
    if (!current) return;
    closeOptions();
    setEraseMode(!eraseMode);
  });
  undoButton.addEventListener("click",async event => {
    const keyboard = event.detail === 0;
    await undoDeletion();
    if (keyboard && !signal.aborted && undoButton.hidden) deleteTool.focus({preventScroll:true});
  });
  reader.addEventListener("pointerdown",event => {
    if (!eraseMode || !eraseSurface(event.target) || event.button !== 0 || event.isPrimary === false) return;
    deleteGesture = {id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
    event.stopImmediatePropagation();
  },{capture:true,signal});
  reader.addEventListener("pointermove",event => {
    if (deleteGesture?.id === event.pointerId && Math.hypot(event.clientX - deleteGesture.x,event.clientY - deleteGesture.y) > 9) deleteGesture.moved = true;
  },{capture:true,signal});
  reader.addEventListener("pointerup",event => {
    if (!eraseMode || deleteGesture?.id !== event.pointerId) return;
    const moved = deleteGesture.moved;
    deleteGesture = null;
    event.stopImmediatePropagation();
    if (!moved) { event.preventDefault(); chooseDeletion(event.clientX,event.clientY); }
  },{capture:true,signal});
  reader.addEventListener("pointercancel",() => { deleteGesture = null; },{capture:true,signal});
  reader.addEventListener("click",event => {
    if (!eraseMode || !eraseSurface(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.detail) {
      const bounds = event.target.getBoundingClientRect();
      chooseDeletion(bounds.left + bounds.width / 2,bounds.top + bounds.height / 2);
    }
  },{capture:true,signal});
  reader.addEventListener("keydown",event => {
    if (event.key !== "Escape" || !eraseMode) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!deleteChoice.hidden) closeDeleteChoice();
    else setEraseMode(false);
    deleteTool.focus({preventScroll:true});
  },{capture:true,signal});

  function target() {
    return editor.querySelector('input[name="edp-all-target"]:checked')?.value || "";
  }
  function openEditor(slug,item = null) {
    currentEditor = slug;
    editedAnnotation = item;
    tool = slug;
    editor.reset();
    one("[data-editor-title]").textContent = toolLabels.get(slug);
    one("[data-attachment]").hidden = Boolean(item);
    one("[data-tag-entry]").hidden = false;
    tagName.value = item?.text || "";
    save.textContent = item ? "Enregistrer" : "Ajouter";
    showSheet(true);
    setView("editor",true);
    refreshEditor();
  }
  function refreshEditor() {
    if (view !== "editor") return;
    const needsPassage = target() === "passage";
    const range = editedAnnotation ? editedAnnotation.range : needsPassage ? selectedRange : null;
    const excerpt = range ? quoteFor(range) : "";
    const label = needsPassage && !excerpt ? (current.selectable ? "Sélectionne le passage sur la page." : "Le texte de cette page n’est pas sélectionnable.") : pageLabel();
    one("[data-anchor]").hidden = false;
    one("[data-anchor-label]").hidden = Boolean(excerpt);
    one("[data-anchor-label]").textContent = label;
    one("[data-anchor-quote]").hidden = !excerpt;
    one("[data-anchor-quote]").textContent = excerpt;
    save.disabled = !(editedAnnotation || target()) || (needsPassage && !excerpt) || !tagName.value.trim();
  }
  editor.addEventListener("change",event => {
    if (event.target.name !== "edp-all-target") return;
    selectedRange = currentSelection() || selectedRange;
    refreshEditor();
  });
  tagName.addEventListener("input",refreshEditor);
  editor.addEventListener("submit",event => {
    event.preventDefault();
    if (save.disabled || deletionBusy || eraseMode) return;
    const value = tagName.value.trim();
    if (editedAnnotation) editedAnnotation.text = value;
    else {
      const range = target() === "passage" ? selectedRange : null;
      state.annotations.push({id:newId(),kind:"tag",slug:currentEditor,text:value,range,offset:leafStart});
      recordUse(currentEditor);
    }
    persistPage();
    announce(editedAnnotation ? "Étiquette modifiée." : "Étiquette enregistrée.");
    clearSelection();
    showSheet(false);
    renderText();
    renderFooter();
  });

  function renderPageAnnotations() {
    const container = one("[data-page-annotations]");
    const notes = state.annotations.filter(onLeaf).filter(item => item.kind === "note" && item.range);
    container.hidden = !notes.length;
    container.replaceChildren(...notes.map(item => {
      const control = button("","plain-button");
      control.dataset.annotationId = item.id;
      control.append(art(item.slug),span("","Note"));
      control.addEventListener("click",() => {
        const mark = state.annotations.find(annotation => annotation.id === item.highlightId) || item;
        if (mark) {
          showLinkMenu(mark);
          openLinkEntry(linkActions.find(action => action.kind === "note"));
        }
      });
      return control;
    }));
  }

  function annotationName(item) {
    const lineNames = {simple:"Soulignement",double:"Soulignement double",dotted:"Soulignement pointillé"};
    const labels = {symbol:"Symbole",highlight:"Surlignage",underline:lineNames[item.line || "simple"],bracket:"Crochet",circle:"Contour",bookmark:"Marque-page"};
    return labels[item.kind] || (item.repereId ? "Repère personnalisé" : toolLabels.get(item.slug || item.owner)) || "Annotation";
  }

  function recapChapter() {
    if (!current) return null;
    return {key:current.chapter?.key || current.key,label:current.chapter?.label || current.label,
      position:current.chapter?.position ?? current.position,offset:current.chapter?.offset || 0};
  }

  function recapRows() {
    if (!current) return [];
    const entries = new Map();
    function collect(key,position,item,saved,fallbackId,source = 'annotations') {
      const location = describeRecapPosition(position);
      const range = item.range;
      const id = key + ':' + (range ? range.start + '-' + range.end : item.id || fallbackId);
      const chapterLabel = item.chapterLabel || saved.chapterLabel || location.chapterLabel || saved.label || location.label;
      const chapterKey = item.chapterKey || saved.chapterKey || location.chapterKey || key;
      const offset = range?.start ?? item.offset ?? saved.offset ?? 0;
      if (!entries.has(id)) entries.set(id,{id,position,offset,chapter:chapterLabel,chapterKey,
        quote:'',label:annotationName(item),notes:[],details:[],types:[],item,mark:null});
      const row = entries.get(id);
      (row.members ||= []).push({key,item,source});
      if (item.quote) row.quote ||= item.quote;
      const kind = item.kind || (item.repereId ? 'tag' : item.slug);
      if (kind && !row.types.includes(kind)) row.types.push(kind);
      if (['highlight','underline','circle','bracket'].includes(kind)) {
        row.mark ||= item;
        row.item = row.mark;
      }
      if (kind === 'note' && item.text) row.notes.push(item.text);
      if (kind === 'tag' && item.text) row.details.push(repereDescription(item));
      if (kind === 'symbol' && item.glyph) row.details.push(item.glyph + ' · ' + (symbolNames.get(item.glyph) || 'Symbole'));
      if (row.quote && ['citation','favorite'].includes(kind)) row.details.push(annotationName(item));
    }
    for (const [key,saved] of Object.entries(persisted)) {
      if (!Number.isInteger(saved.position) || saved.position < 0 || saved.position >= current.count) continue;
      (saved.annotations || []).forEach((item,index) => collect(key,saved.position,item,saved,'legacy-' + index,'annotations'));
      if (saved.note) collect(key,saved.position,saved.note,saved,'legacy-note','note');
      (saved.placement || []).forEach((item,index) => collect(key,saved.position,{...item,kind:'symbol'},saved,'legacy-p' + index,'placement'));
    }
    const unit = current.key.split('-')[0];
    for (const [key,marked] of Object.entries(book.bookmarkMap || {})) {
      if (!marked || !key.startsWith(unit + '-')) continue;
      const [page,at] = key.slice(unit.length + 1).split('@');
      const position = Number(page) - 1;
      if (!Number.isInteger(position) || position < 0 || position >= current.count) continue;
      collect(unit + '-' + page,position,{id:'bookmark-' + key,kind:'bookmark',offset:Number(at) || 0,bookmarkKey:key},{},key,'bookmark');
    }
    return [...entries.values()].sort((a,b) => a.position - b.position || a.offset - b.offset);
  }

  async function jumpFromRecap(row) {
    await navigate(row.position,row.offset,{look:true});
    if (signal.aborted || row.position !== current?.position) return;
    const item = row.item;
    const id = item.highlightId || item.id;
    const mark = state.annotations.find(candidate => candidate.id === id);
    if (mark?.range) {
      const anchor = reading.querySelector('[data-linked-marks~="' + CSS.escape(String(id)) + '"]');
      anchor?.scrollIntoView?.({block:'nearest',inline:'nearest'});
      showLinkMenu(mark);
    } else if (bookmarkNoteTypes.has(item.slug)) showRibbonNotes(item.slug);
    else if (item.kind === 'tag') showTag(state.annotations.find(candidate => candidate.text === item.text && candidate.kind === 'tag'));
  }

  // Supprime depuis le récapitulatif un passage et tout ce qui y est rattaché (repère, note, citation, symbole…).
  // Supprime depuis le récapitulatif : tout le passage, ou seulement son trait (les autres annotations restent, détachées).
  // Renvoie {saved, undo} ; undo remet exactement l'état d'avant.
  async function removeRecapRow(row,{only = false} = {}) {
    if (!current || deletionBusy || !row.members?.length) return {saved:false};
    snapshotPage();
    const mark = row.mark;
    const members = only && mark ? row.members.filter(({item}) => item.id === mark.id) : row.members;
    const before = {}, payload = {readerAnnotations:{}}, bookmarks = {};
    for (const {key,item,source} of members) {
      if (source === 'bookmark') { bookmarks[item.bookmarkKey] = bookmarkValue(item.bookmarkKey); continue; }
      if (!(key in before)) before[key] = structuredClone(persisted[key]);
      const entry = persisted[key] ||= {};
      if (source === 'note') entry.note = null;
      else {
        entry[source] = (entry[source] || []).filter(candidate => candidate.id !== item.id);
        if (source === 'annotations') entry.annotations = only
          ? entry.annotations.map(candidate => candidate.highlightId === item.id ? {...candidate,highlightId:null} : candidate)
          : entry.annotations.filter(candidate => candidate.highlightId !== item.id);
      }
      payload.readerAnnotations[key] = entry;
    }
    for (const key of Object.keys(bookmarks)) {
      (payload.bookmarkMap ||= {})[key] = null;
      bookmarkOverrides.set(key,false);
    }
    const reload = () => {
      if (!current) return;
      const entry = persisted[current.key] || {};
      state.annotations = structuredClone(entry.annotations || []);
      state.placement = structuredClone(entry.placement || []);
      state.bookmarked = bookmarkValue(bookmarkKey());
      closeLinkMenu();
      refreshAfterDeletion();
    };
    const restore = () => {
      for (const [key,value] of Object.entries(before)) {
        if (value === undefined) delete persisted[key]; else persisted[key] = structuredClone(value);
      }
      for (const key of Object.keys(bookmarks)) bookmarkOverrides.delete(key);
      reload();
    };
    reload();
    const saved = await enqueue(payload,{quiet:true});
    if (signal.aborted) return {saved};
    if (!saved) { restore(); return {saved}; }
    return {saved,undo:async () => {
      restore();
      const back = {readerAnnotations:Object.fromEntries(Object.keys(before).map(key => [key,persisted[key] || {annotations:[],placement:[],note:null}]))};
      for (const [key,value] of Object.entries(bookmarks)) {
        (back.bookmarkMap ||= {})[key] = value ? true : null;
        bookmarkOverrides.set(key,Boolean(value));
      }
      const ok = await enqueue(back,{quiet:true});
      if (!ok && !signal.aborted) {
        for (const key of Object.keys(before)) persisted[key] = payload.readerAnnotations[key];
        reload();
      }
      return ok;
    }};
  }

  // Onglet « Repères » de la page Annotations (variante 4 choisie par Eli) : créer, renommer, supprimer les repères du livre.
  function reloadCurrentPage() {
    if (!current) return;
    const entry = persisted[current.key] || {};
    state.annotations = structuredClone(entry.annotations || []);
    closeLinkMenu();
    renderText();
    renderFooter();
    renderPageAnnotations();
  }
  function repereUses(id) {
    snapshotPage();
    return Object.values(persisted).reduce((total,entry) =>
      total + (entry?.annotations || []).filter(item => item.kind === "tag" && item.repereId === id).length,0);
  }
  const repereManager = {
    types:[...repereLabels].filter(([type]) => type !== "autre").map(([type,label]) => ({type,label,symbol:repereSymbols[type]})),
    emblem:symbol => { const node = repereEmblem(symbol); queueMicrotask(paintRepereEmblems); return node; },
    list:() => repereCatalog.map(repere => ({...repere,label:repere.custom || repereLabels.get(repere.type) || "Repère",uses:repereUses(repere.id)})),
    async add(type,name) {
      const clean = name.trim().replace(/\s+/g," ");
      if (!clean) return null;
      const existing = reperesForType(type,"").find(item => repereKey(item.name) === repereKey(clean));
      if (existing) return existing;
      const repere = {id:newId(),type,custom:"",name:clean,symbol:repereSymbols[type]};
      repereCatalog.push(repere);
      if (await enqueue({readerReperes:{[repere.id]:repere}},{quiet:true})) return repere;
      repereCatalog.splice(repereCatalog.indexOf(repere),1);
      return null;
    },
    async rename(id,name) {
      const repere = findRepere(id), clean = name.trim().replace(/\s+/g," ");
      if (!repere || !clean) return false;
      snapshotPage();
      const before = {name:repere.name,entries:{}};
      const payload = {readerReperes:{},readerAnnotations:{}};
      repere.name = clean;
      payload.readerReperes[id] = repere;
      for (const [key,entry] of Object.entries(persisted)) {
        if (!entry?.annotations?.some(item => item.kind === "tag" && item.repereId === id)) continue;
        before.entries[key] = structuredClone(entry);
        entry.annotations = entry.annotations.map(item => item.kind === "tag" && item.repereId === id ? {...item,text:clean} : item);
        payload.readerAnnotations[key] = entry;
      }
      reloadCurrentPage();
      const saved = await enqueue(payload,{quiet:true});
      if (!saved && !signal.aborted) {
        repere.name = before.name;
        Object.assign(persisted,before.entries);
        reloadCurrentPage();
      }
      return saved;
    },
    async remove(id) {
      const repere = findRepere(id);
      if (!repere) return false;
      snapshotPage();
      const before = {};
      const payload = {readerReperes:{[id]:null},readerAnnotations:{}};
      for (const [key,entry] of Object.entries(persisted)) {
        if (!entry?.annotations?.some(item => item.kind === "tag" && item.repereId === id)) continue;
        before[key] = structuredClone(entry);
        entry.annotations = entry.annotations.filter(item => !(item.kind === "tag" && item.repereId === id));
        payload.readerAnnotations[key] = entry;
      }
      const index = repereCatalog.indexOf(repere);
      repereCatalog.splice(index,1);
      reloadCurrentPage();
      const saved = await enqueue(payload,{quiet:true});
      if (!saved && !signal.aborted) {
        repereCatalog.splice(index,0,repere);
        Object.assign(persisted,before);
        reloadCurrentPage();
      }
      return saved;
    }
  };

  const recap = mountAnnotationRecap({dialog:savedSection,book,rows:recapRows,chapter:recapChapter,reperes:repereManager,
    metadata:() => recapMetadata,jump:jumpFromRecap,remove:removeRecapRow,
    onClosed:focus => {syncChrome(); if (focus) fiche.focus({preventScroll:true});},
    saveMetadata:async changes => {
      const entries = Object.fromEntries(Object.entries(changes).map(([key,value]) => [key,{...value,documentRevision:book.documentRevision || ''}]));
      if (!await enqueue({readerAnnotations:entries},{quiet:true})) return false;
      Object.assign(recapMetadata,entries);
      return true;
    }
  });

  function footerTags() {
    return state.annotations.filter(onLeaf).filter(item => item.kind === "tag" && !item.repereId);
  }

  function showTag(item) {
    activeTag = item;
    one("[data-tag-detail]").hidden = !item;
    if (item) one("[data-tag-context]").textContent = contextFor(item);
    tagTrack.querySelectorAll("button").forEach((chip,index) => {
      chip.setAttribute("aria-expanded",String(footerTags()[index] === item));
    });
  }
  function renderFooter() {
    const tags = footerTags();
    one("[data-page-foot]").hidden = !tags.length;
    one("[data-tags-foot]").hidden = !tags.length;
    const x = tagTrack.scrollLeft;
    tagTrack.replaceChildren(...tags.map(item => {
      const chip = button("","tag-chip");
      chip.dataset.annotationId = item.id;
      const label = span("");
      label.append(art(item.slug),span("one-line",repereDescription(item)));
      chip.append(label);
      chip.addEventListener("click",() => showTag(activeTag === item ? null : item));
      return chip;
    }));
    tagTrack.scrollLeft = x;
    showTag(activeTag);
  }
  one("[data-edit-tag]").addEventListener("click",() => {
    if (!activeTag) return;
    const highlight = state.annotations.find(item => item.id === activeTag.highlightId);
    if (highlight) {
      showLinkMenu(highlight);
      openLinkEntry(linkActions.find(action => action.kind === "tag"));
      linkMenu.scrollIntoView?.({block:"nearest",inline:"nearest"});
    } else {
      openEditor(activeTag.slug,activeTag);
    }
  });

  function wireScroll(track,vertical = false) {
    let drag = null;
    let lastDrag = -Infinity;
    track.addEventListener("pointerdown",event => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      drag = {id:event.pointerId,start:vertical ? event.clientY : event.clientX,scroll:vertical ? track.scrollTop : track.scrollLeft,active:false};
      lastDrag = -Infinity;
    });
    track.addEventListener("pointermove",event => {
      if (!drag || drag.id !== event.pointerId) return;
      const delta = (vertical ? event.clientY : event.clientX) - drag.start;
      if (!drag.active && Math.abs(delta) < 7) return;
      if (!drag.active) {
        drag.active = true;
        track.dataset.dragging = "";
        track.setPointerCapture?.(event.pointerId);
      }
      event.preventDefault();
      if (vertical) track.scrollTop = drag.scroll - delta;
      else track.scrollLeft = drag.scroll - delta;
    });
    function release(event) {
      if (!drag || drag.id !== event.pointerId) return;
      if (drag.active) lastDrag = performance.now();
      drag = null;
      delete track.dataset.dragging;
    }
    for (const event of ["pointerup","pointercancel","lostpointercapture"]) track.addEventListener(event,release);
    track.addEventListener("pointerleave",event => { if (drag && !drag.active) release(event); });
    track.addEventListener("click",event => {
      if (event.detail <= 0 || performance.now() - lastDrag >= 450) return;
      event.preventDefault();
      event.stopPropagation();
    },true);
    if (vertical) return;
    track.addEventListener("keydown",event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const current = event.target.closest("button");
      const next = event.key === "ArrowRight" ? current?.nextElementSibling : current?.previousElementSibling;
      if (!next) return;
      event.preventDefault();
      next.focus();
    });
  }
  wireScroll(tagTrack);

  const grip = one("[data-close]");
  let gripStart = null;
  grip.addEventListener("click",() => showSheet(false));
  grip.addEventListener("pointerdown",event => {
    if (event.button !== 0) return;
    gripStart = event.clientY;
    grip.setPointerCapture?.(event.pointerId);
  });
  grip.addEventListener("pointerup",event => {
    if (gripStart !== null && event.clientY > gripStart + 28) showSheet(false);
    gripStart = null;
  });
  grip.addEventListener("pointercancel",() => { gripStart = null; });
  sheet.addEventListener("keydown",event => {
    if (event.key === "Escape") showSheet(false);
  });

  function enqueue(changes,{quiet = false} = {}) {
    const payload = JSON.parse(JSON.stringify(changes));
    const shared = readerAnnotationWriteQueues.get(book.id) || {revision:book.documentRevision || "",confirmed:{}};
    const maps = ["readerAnnotations","readerReperes","bookmarkMap"].filter(name => payload[name]);
    const operation = writeQueue.catch(() => {}).then(async () => {
      const before = Object.fromEntries(maps.map(name => [name,Object.fromEntries(Object.keys(payload[name])
        .map(key => [key,JSON.stringify(book[name]?.[key])]))]));
      let saved = false;
      const seen = payload.readerAnnotations && {readerAnnotations:Object.fromEntries(Object.keys(payload.readerAnnotations).map(key => [key,seenEntries.get(key)]))};
      try { saved = Boolean(await saveBook(payload,seen)); }
      catch { saved = false; }
      // onSave updates this book even when disposal makes saveBook return false.
      // Retain confirmed values for a reader mounted with a separate book object.
      for (const name of maps) for (const key of Object.keys(payload[name])) {
        if (saved || before[name][key] !== JSON.stringify(book[name]?.[key])) {
          (shared.confirmed[name] ||= {})[key] = {
            present:Object.hasOwn(book[name] || {},key),value:structuredClone(book[name]?.[key])
          };
        }
      }
      if (signal.aborted) return null;
      if (saved) for (const [key,entry] of Object.entries(payload.readerAnnotations || {})) adoptEntry(key,entry);
      if (!saved && !quiet) announce("L’enregistrement n’a pas abouti. Vérifie la connexion et réessaie.");
      else if (saved && payload.bookmarkMap) onBookmark();
      return saved;
    });
    writeQueue = operation.then(() => {},() => {});
    const settled = writeQueue;
    shared.promise = settled;
    readerAnnotationWriteQueues.set(book.id,shared);
    settled.then(() => {
      if (readerAnnotationWriteQueues.get(book.id) === shared && shared.promise === settled) readerAnnotationWriteQueues.delete(book.id);
    });
    return operation;
  }

  // Annotations arrivées de l'autre appareil pendant que le livre est ouvert : ajoutées à celles d'ici. La page affichée
  // attend si elle est en train d'annoter ou d'effacer ; rien n'est perdu entre-temps (seenEntries n'avance pas).
  function adoptEntry(key,base) {
    const {same,merge,annotations} = ElpFusion;
    const received = annotations(key,book.readerAnnotations?.[key]);
    if (!received || same(received,base)) { if (base) seenEntries.set(key,structuredClone(base)); return; }
    if (key.startsWith('recap:')) { recapMetadata[key] = received; seenEntries.set(key,structuredClone(received)); return; }
    const shown = current?.key === key;
    if (shown && (deletionBusy || eraseMode || pending || selectedRange || !sheet.hidden || !options.hidden || !ribbonPanel.hidden)) {
      if (base) seenEntries.set(key,structuredClone(base));
      return;
    }
    if (shown) snapshotPage();
    persisted[key] = structuredClone(merge(base,persisted[key],received));
    seenEntries.set(key,structuredClone(received));
    if (!shown) return;
    state.annotations = structuredClone(persisted[key].annotations || []);
    state.placement = structuredClone(persisted[key].placement || []);
    closeLinkMenu();
    refreshAfterDeletion();
  }
  document.addEventListener('elp:bibliotheque-a-jour',() => {
    writeQueue.then(() => {
      if (signal.aborted) return;
      for (const [key,entry] of Object.entries(book.readerAnnotations || {})) {
        if (!entry || typeof entry !== 'object' || book.documentRevision && entry.documentRevision !== book.documentRevision) continue;
        if (!ElpFusion.same(ElpFusion.annotations(key,entry),seenEntries.get(key))) adoptEntry(key,seenEntries.get(key));
      }
    });
  },{signal});

  function persistPage(extra = {}) {
    if (!current) return Promise.resolve(false);
    snapshotPage();
    return enqueue({...extra,readerAnnotations:{[current.key]:persisted[current.key]}});
  }

  function saveProfile() {
    profile = {pinned:[...pinnedIds],highlight:lastHighlight,underline:lastUnderline,bracket:lastBracket,line:underlineLine,usage:Object.fromEntries(useCount)};
    storage.putReaderProfile?.(profile).catch(() => {});
  }

  async function initialize() {
    const previous = readerAnnotationWriteQueues.get(book.id);
    await (previous?.promise || writeQueue);
    if (signal.aborted) return;
    if (previous?.revision === (book.documentRevision || "")) {
      for (const [name,entries] of Object.entries(previous.confirmed)) {
        const merged = {...book[name]};
        for (const [key,confirmed] of Object.entries(entries)) {
          if (confirmed.present) merged[key] = structuredClone(confirmed.value);
          else delete merged[key];
        }
        book[name] = merged;
      }
    }
    profile = await storage.getReaderProfile?.().catch(() => null) || {};
    if (signal.aborted) return;
    if (Array.isArray(profile.pinned)) {
      pinnedIds.clear();
      profile.pinned.filter(id => toolButtons.has(id)).slice(0,4).forEach(id => pinnedIds.add(id));
    }
    if (colorButtons.has(profile.highlight)) lastHighlight = profile.highlight;
    if (colorButtons.has(profile.underline)) lastUnderline = profile.underline;
    if (colorButtons.has(profile.bracket)) lastBracket = profile.bracket;
    if (lineChoices.some(item => item.dataset.line === profile.line)) underlineLine = profile.line;
    for (const [id,count] of Object.entries(profile.usage || {})) if (toolButtons.has(id) && Number.isSafeInteger(count)) useCount.set(id,count);
    ranked = [...pinnedIds,...startingOrder.filter(id => !pinnedIds.has(id))
      .sort((a,b) => (useCount.get(b) || 0) - (useCount.get(a) || 0))];
    arrangeRail(0);
    // Fichier rangé dans le Drive : la fiche n'a plus de numéro de version, les annotations gardent celui d'avant (lot 1, 22 déc.).
    const entries = structuredClone(Object.entries(book.readerAnnotations || {})
      .filter(([,entry]) => entry && typeof entry === "object" && (!book.documentRevision || entry.documentRevision === book.documentRevision)));
    recapMetadata = Object.fromEntries(entries.filter(([key]) => key.startsWith('recap:')));
    persisted = Object.fromEntries(entries.filter(([key]) => !key.startsWith('recap:')));
    for (const [key,entry] of Object.entries(persisted)) {
      const items = [...(entry.annotations || []),...(entry.placement || []),...(entry.note ? [entry.note] : [])];
      items.forEach((item,index) => {item.id ??= 'legacy-' + key + '-' + index;});
    }
    for (const [key,entry] of [...Object.entries(persisted),...Object.entries(recapMetadata)]) seenEntries.set(key,structuredClone(entry));
    repereCatalog = Object.values(book.readerReperes || {}).filter(Boolean);
  }

  function clearPage() {
    current = null;
    closeDeleteChoice();
    annotationGeometry = [];
    annotationDrawing.replaceChildren();
    deleteTargets.replaceChildren();
    renderDeletionChrome();
    closeOptions();
    closeRibbonNotes();
    closeLinkMenu();
    showSheet(false);
    clearSelection();
    recap.close(false);
    one("[data-page-foot]").hidden = true;
    one("[data-page-annotations]").hidden = true;
    pageMeaning.hidden = true;
    marginReperes.hidden = true;
    marginReperes.replaceChildren();
    page.removeAttribute("data-with-margin-reperes");
    page.style.removeProperty("--repere-margin-room");
    one("[data-free-symbols]").replaceChildren();
    ribbonOpen.hidden = true;
    rail.hidden = true;
    fiche.disabled = true;
  }
  function loadPage(fragment,descriptor) {
    clearPage();
    current = descriptor;
    leafStart = 0; leafEnd = Infinity;
    activeTag = null;
    const saved = persisted[current.key] || {};
    state = ensureAnnotationIds({annotations:structuredClone(saved.annotations || []),placement:structuredClone(saved.placement || []),
      bookmarked:bookmarkValue(current.key)});
    reading.replaceChildren(fragment);
    const walker = document.createTreeWalker(reading, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) if (walker.currentNode.data) nodes.push(walker.currentNode);
    sections = nodes.map(node => {
      const slot = document.createElement("span");
      slot.style.display = "contents";
      const text = node.data;
      node.replaceWith(slot);
      return {slot,text};
    });
    sectionTexts = sections.map(section => section.text);
    offsets = [0];
    for (const text of sectionTexts) offsets.push(offsets.at(-1)+text.length);
    current.selectable = Boolean(sectionTexts.join("").trim());
    placeByQuote(state.annotations);
    for (const id of textTools.keys()) {
      const button = toolButtons.get(id);
      button.setAttribute("aria-disabled",String(!current.selectable));
      button.setAttribute("data-tooltip",current.selectable ? toolLabels.get(id) : "Texte non sélectionnable");
    }
    rail.hidden = false;
    fiche.disabled = false;
    renderRibbon();
    renderText();
    renderFooter();
    renderPageAnnotations();
    renderDeletionChrome();
    refreshIcons();
    return sectionTexts.join("").trim().split(/\s+/).filter(Boolean).length;
  }

  resize();
  function resize() {
    if (signal.aborted || root.hidden) return;
    refreshHighlightSettings();
    positionOptions();
    positionMarginReperes();
    positionLinkMenu();
    positionSymbolPanel();
    scheduleDecorations();
  }
  const contentResize = typeof ResizeObserver === "function" ? new ResizeObserver(scheduleDecorations) : null;
  contentResize?.observe(page);
  contentResize?.observe(reading);
  const themeObserver = new MutationObserver(() => { refreshHighlightSettings(); scheduleDecorations(); });
  themeObserver.observe(app,{attributes:true,attributeFilter:["data-theme"]});
  window.addEventListener("resize",resize,{signal});
  document.fonts?.ready.then(resize);
  signal.addEventListener("abort",() => {
    recap.close(false);
    clearTimeout(holdTimer);
    clearTimeout(selectionTimer);
    if (decorationFrame) cancelAnimationFrame(decorationFrame);
    contentResize?.disconnect();
    themeObserver.disconnect();
  },{once:true});
  reader.addEventListener("keydown",event => {
    if (event.key !== "Escape") return;
    if (event.target.closest("[data-repere-options],[data-repere-trigger]") && !repereOptions.hidden) return;
    if (!options.hidden || !linkMenu.hidden || !sheet.hidden || !ribbonPanel.hidden) {
      event.preventDefault();
      closeOptions(true);
      closeLinkMenu();
      closeRibbonNotes();
      showSheet(false);
    }
  },{capture:true});
  clearPage();
  return {initialize,loadPage,clearPage,resize,setLeaf,characterRect,
    closeForReading:() => {setEraseMode(false);setPending(null);closeOptions();closeLinkMenu();closeRibbonNotes();showSheet(false);clearSelection();},
    setChapter:chapter => { if (current) {current.chapter=chapter;renderRibbon();} },textLength:() => offsets.at(-1),
    allowTurn:() => !recap.isOpen() && !pending && !eraseMode && sheet.hidden && options.hidden && linkMenu.hidden && ribbonPanel.hidden};

}
