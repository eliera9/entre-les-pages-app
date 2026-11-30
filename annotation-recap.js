const annotationAnalysisRubrics = new Map([
  ['characters', 'Personnages'], ['plot', 'Intrigue'], ['relationships', 'Relations'],
  ['world', 'Univers et décors'], ['themes', 'Thèmes'], ['style', 'Style d’écriture'],
]);
const annotationRecapTypes = new Map([
  ['note','Notes'], ['highlight','Surlignages'], ['underline','Soulignements'], ['circle','Contours'],
  ['bracket','Crochets'], ['citation','Citations'], ['favorite','Favoris'], ['tag','Repères'],
  ['symbol','Symboles'], ['bookmark','Marque-pages'],
]);

function mountAnnotationRecap({dialog,book,rows,chapter,metadata,saveMetadata,jump,remove,reperes,onClosed}) {
  const find = selector => dialog.querySelector(selector);
  const back = find('[data-recap-back]');
  const download = find('[data-recap-pdf]');
  const query = find('[data-recap-query]');
  const search = find('.recap-search');
  const searchToggle = find('[data-recap-search-button]');
  const clearSearch = find('[data-recap-clear]');
  const filterTrigger = find('[data-recap-filter-button]');
  const filter = find('#recap-filter');
  const filterBody = find('[data-recap-filter-body]');
  const filterReset = find('[data-recap-reset]');
  const classify = find('[data-recap-classify]');
  const classifyBody = find('[data-recap-classify-body]');
  const classifyTitle = find('#recap-classify-title');
  const classifyNotice = find('[data-recap-classify-notice]');
  const classifySave = find('[data-recap-save]');
  const classifyCancel = find('[data-recap-cancel]');
  const content = find('[data-recap-content]');
  const groups = find('[data-recap-groups]');
  const results = find('[data-recap-results]');
  const notice = find('[data-recap-notice]');
  const modes = [...dialog.querySelectorAll('[data-recap-mode]')];
  const expanded = new Set();
  let mode = 'chapter';
  let filterValues = {types:new Set(),chapters:new Set()};
  let classification = null;
  let saving = false;
  const passageKey = row => 'recap:passage:' + row.id;
  const childrenOf = parent => Object.values(metadata()).filter(value =>
    value?.kind === 'subcategory' && value.parent === parent && typeof value.name === 'string');
  const assignments = row => new Set((metadata()[passageKey(row)]?.categories || []).filter(id =>
    annotationAnalysisRubrics.has(id) || metadata()['recap:category:' + id]?.kind === 'subcategory'));
  const activeFilters = () => filterValues.types.size > 0 || filterValues.chapters.size > 0;
  const normalize = value => String(value || '').normalize('NFD').replace(/\p{Mark}/gu,'').toLocaleLowerCase('fr');

  function el(tag,className,text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function button(text,className) {
    const node = el('button',className,text);
    node.type = 'button';
    return node;
  }
  function showNotice(node,message = '') {
    node.hidden = !message;
    node.textContent = message;
  }
  function chapterGroups(entries,withCurrent) {
    const map = new Map();
    const active = chapter();
    if (withCurrent && active) map.set(active.key,{key:active.key,title:active.label,position:active.position,offset:active.offset,rows:[]});
    for (const row of entries) {
      if (!map.has(row.chapterKey)) map.set(row.chapterKey,{key:row.chapterKey,title:row.chapter,position:row.position,offset:row.offset,rows:[]});
      map.get(row.chapterKey).rows.push(row);
    }
    return [...map.values()].sort((a,b) => a.position - b.position || a.offset - b.offset);
  }
  function analysisGroups(entries) {
    const byRow = new Map(entries.map(row => [row,assignments(row)]));
    const result = [...annotationAnalysisRubrics].map(([key,title]) => ({key,title,
      rows:entries.filter(row => byRow.get(row).has(key)),
      children:childrenOf(key).map(({id,name}) => ({key:id,title:name,rows:entries.filter(row => byRow.get(row).has(id))})),
    }));
    result.push({key:'unclassified',title:'À classer',rows:entries.filter(row => !byRow.get(row).size)});
    return result;
  }
  function filterEntries(entries) {
    const terms = normalize(query.value).trim().split(/\s+/).filter(Boolean);
    return entries.filter(row => {
      if (filterValues.types.size && !row.types.some(type => filterValues.types.has(type))) return false;
      if (filterValues.chapters.size && !filterValues.chapters.has(row.chapterKey)) return false;
      const haystack = normalize([row.quote,...row.notes,...row.details].join(' '));
      return terms.every(term => haystack.includes(term));
    });
  }

  // Bulle « supprimé · Annuler » de 3 s, comme dans la liseuse.
  const undoToast = el('div','recap-undo');
  undoToast.hidden = true;
  const undoText = el('span','');
  undoText.setAttribute('role','status');
  const undoAction = button('Annuler','recap-undo-action');
  const undoTimer = el('span','recap-undo-timer');
  undoToast.append(undoText,undoAction,undoTimer);
  dialog.append(undoToast);
  let undoHandler = null, undoClock = 0;
  function hideUndo() { clearTimeout(undoClock); undoToast.hidden = true; undoToast.removeAttribute('data-counting'); undoHandler = null; }
  function showUndo(message,handler) {
    hideUndo();
    undoText.textContent = message;
    undoHandler = handler;
    undoAction.hidden = !handler;
    undoToast.hidden = false;
    void undoTimer.offsetWidth;
    undoToast.setAttribute('data-counting','');
    undoClock = setTimeout(hideUndo,3000);
  }
  undoAction.addEventListener('click',async () => {
    const handler = undoHandler;
    hideUndo();
    if (!handler) return;
    const ok = await handler();
    render();
    if (ok) showUndo('Annotation restaurée.',null);
    else showNotice(notice,'Restauration non enregistrée. Vérifie ta connexion.');
  });

  // Onglet « Repères » : les repères du livre, rangés par type, à créer, renommer ou supprimer au calme.
  const openTypes = new Set();
  function repereView() {
    if (!reperes) return [el('p','recap-status','Les repères ne sont pas disponibles.')];
    const terms = normalize(query.value.trim());
    const all = reperes.list().filter(item => !terms || normalize(item.name).includes(terms));
    const nodes = [];
    for (const {type,label,symbol} of reperes.types) {
      const items = all.filter(item => item.type === type);
      if (terms && !items.length) continue;
      const section = el('details','recap-group recap-repere-type');
      section.open = openTypes.has(type) || Boolean(items.length) || Boolean(terms);
      section.addEventListener('toggle',() => { if (section.open) openTypes.add(type); else openTypes.delete(type); });
      const summary = el('summary','');
      summary.append(el('span','',label + (items.length ? ' · ' + items.length : '')),el('span','recap-chevron'));
      section.append(summary);
      const list = el('div','recap-repere-list');
      for (const item of items) list.append(repereRow(item));
      const add = button('Ajouter','recap-repere-add');
      add.setAttribute('aria-label','Ajouter : ' + label.toLocaleLowerCase('fr'));
      add.addEventListener('click',() => {
        const form = inlineName('', 'Nom', async name => {
          const created = await reperes.add(type,name);
          if (!created) { showNotice(notice,'Ajout non enregistré. Vérifie ta connexion.'); return false; }
          openTypes.add(type);
          render();
          showUndo('« ' + created.name + ' » ajouté.',null);
          return true;
        },() => form.replaceWith(add));
        add.replaceWith(form);
        form.querySelector('input').focus({preventScroll:true});
      });
      list.append(add);
      section.append(list);
      nodes.push(section);
    }
    if (!nodes.length) nodes.push(el('p','recap-status','Aucun repère ne correspond.'));
    return nodes;
  }
  function inlineName(value,placeholder,onSave,onCancel) {
    const form = el('form','recap-repere-form');
    const field = el('input');
    field.type = 'text';
    field.value = value;
    field.placeholder = placeholder;
    field.setAttribute('aria-label',placeholder);
    const ok = button('OK','recap-repere-ok');
    ok.type = 'submit';
    const cancel = button('Annuler','recap-repere-cancel');
    cancel.addEventListener('click',onCancel);
    field.addEventListener('keydown',event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onCancel(); } });
    form.addEventListener('submit',async event => {
      event.preventDefault();
      if (!field.value.trim()) { field.focus(); return; }
      ok.disabled = true;
      if (!await onSave(field.value)) ok.disabled = false;
    });
    form.append(field,ok,cancel);
    return form;
  }
  function repereRow(item) {
    const row = el('div','recap-repere-row');
    const name = el('span','recap-repere-name');
    name.append(reperes.emblem(item.symbol),el('span','',item.name));
    const uses = el('span','recap-repere-uses',item.uses ? item.uses + ' passage' + (item.uses > 1 ? 's' : '') : 'pas encore posé');
    const actions = el('span','recap-repere-actions');
    const rename = button('Renommer','recap-repere-link');
    const removeButton = button('Supprimer','recap-repere-link');
    actions.append(rename,removeButton);
    row.append(name,uses,actions);
    rename.addEventListener('click',() => {
      const form = inlineName(item.name,'Nouveau nom',async value => {
        const ok = await reperes.rename(item.id,value);
        if (!ok) { showNotice(notice,'Changement non enregistré. Vérifie ta connexion.'); return false; }
        render();
        return true;
      },() => form.replaceWith(row));
      row.replaceWith(form);
      const field = form.querySelector('input');
      field.focus({preventScroll:true});
      field.select();
    });
    removeButton.addEventListener('click',() => {
      const ask = el('div','recap-remove-ask');
      ask.append(el('p','',item.uses ? 'Supprimer « ' + item.name + ' » ? Il est posé sur ' + item.uses + ' passage' + (item.uses > 1 ? 's' : '') + ' ; leurs surlignages restent.' : 'Supprimer « ' + item.name + ' » ?'));
      const yes = button('Supprimer','recap-ask-all'), no = button('Garder','recap-ask-keep');
      no.addEventListener('click',() => ask.replaceWith(row));
      yes.addEventListener('click',async () => {
        yes.disabled = no.disabled = true;
        if (!await reperes.remove(item.id)) { yes.disabled = no.disabled = false; showNotice(notice,'Suppression non enregistrée. Vérifie ta connexion.'); return; }
        render();
        showUndo('« ' + item.name + ' » supprimé.',null);
      });
      ask.append(yes,no);
      row.replaceWith(ask);
      no.focus({preventScroll:true});
    });
    return row;
  }

  function card(row) {
    const node = el('article','recap-card');
    if (mode === 'analysis') node.append(el('p','recap-card-chapter',row.chapter));
    const target = button('', 'recap-passage');
    const passage = el('span','recap-quote',row.quote || row.label);
    if (row.quote && ['highlight','underline','circle','bracket'].includes(row.mark?.kind)) {
      passage.dataset.mark = row.mark.kind;
      if (row.mark.kind === 'underline') passage.dataset.line = row.mark.line || 'simple';
      if (/^#[\da-f]{6}$/i.test(row.mark.color)) passage.style.setProperty('--recap-mark',row.mark.color);
    }
    target.setAttribute('aria-label','Aller au passage · ' + (row.quote || row.label));
    target.append(passage);
    target.addEventListener('click',() => {close(false); void jump(row);});
    node.append(target);
    for (const detail of row.details) node.append(el('p','recap-entry-detail',detail));
    for (const note of row.notes) {
      const block = el('div','recap-note');
      block.append(el('span','recap-note-caption','Ma note'),el('p','',note));
      node.append(block);
    }
    const classifyButton = button('Classer','recap-classify-action');
    classifyButton.setAttribute('aria-haspopup','dialog');
    classifyButton.addEventListener('click',() => openClassification(row));
    node.append(classifyButton);
    if (!remove) return node;
    // Variante B choisie par Eli : glisser la carte vers la gauche pour la supprimer.
    const swipe = el('div','recap-swipe');
    const behind = el('div','recap-swipe-behind');
    behind.setAttribute('aria-hidden','true');
    behind.append(el('span','recap-swipe-icon'),el('span','','Supprimer'));
    const track = el('div','recap-swipe-track');
    track.append(behind,node);
    swipe.append(track);
    node.tabIndex = -1;
    node.setAttribute('aria-keyshortcuts','Delete');
    let start = null, dx = 0, swiped = false;
    node.addEventListener('pointerdown',event => {
      if (event.button !== 0 || swipe.dataset.asking != null) return;
      start = {x:event.clientX,y:event.clientY,id:event.pointerId,locked:null};
      dx = 0; swiped = false;
    });
    node.addEventListener('pointermove',event => {
      if (!start || event.pointerId !== start.id) return;
      const mx = event.clientX - start.x, my = event.clientY - start.y;
      if (start.locked === null && Math.hypot(mx,my) > 8) {
        start.locked = Math.abs(mx) > Math.abs(my) * 1.3 && mx < 0 ? 'x' : 'y';
        if (start.locked === 'x') { node.setPointerCapture(event.pointerId); swipe.dataset.dragging = ''; }
      }
      if (start.locked !== 'x') return;
      dx = Math.min(0,mx);
      node.style.transform = `translateX(${dx}px)`;
      swipe.toggleAttribute('data-armed',-dx > Math.min(110,node.offsetWidth * .35));
    });
    const settle = () => {
      if (!start) return;
      const commit = start.locked === 'x' && -dx > Math.min(110,node.offsetWidth * .35);
      swiped = start.locked === 'x';
      start = null;
      delete swipe.dataset.dragging;
      swipe.removeAttribute('data-armed');
      if (commit) { node.style.transform = 'translateX(-100%)'; askOrRemove(); }
      else node.style.transform = '';
    };
    node.addEventListener('pointerup',settle);
    node.addEventListener('pointercancel',() => { if (start) { dx = 0; settle(); } });
    node.addEventListener('click',event => { if (swiped) { event.stopPropagation(); event.preventDefault(); swiped = false; } },true);
    node.addEventListener('keydown',event => {
      if ((event.key === 'Delete' || event.key === 'Backspace') && swipe.dataset.asking == null) { event.preventDefault(); askOrRemove(); }
    });
    const markNames = {highlight:'le surlignage',underline:'le soulignement',circle:'le contour',bracket:'le crochet'};
    function askOrRemove() {
      const others = row.types.filter(type => type !== row.mark?.kind);
      if (!row.mark || !others.length) { void commitRemoval(false); return; }
      // Le passage porte d'autres annotations : on demande à chaque fois (choix d'Eli).
      node.style.transform = '';
      swipe.dataset.asking = '';
      const ask = el('div','recap-remove-ask');
      ask.setAttribute('role','group');
      ask.setAttribute('aria-label','Que supprimer ?');
      const names = others.map(type => annotationRecapTypes.get(type)?.replace(/s$/,'').toLocaleLowerCase('fr') || type);
      ask.append(el('p','','Ce passage a aussi : ' + [...new Set(names)].join(', ') + '.'));
      const onlyButton = button('Seulement ' + (markNames[row.mark.kind] || 'le trait'),'recap-ask-only');
      const allButton = button('Tout le passage','recap-ask-all');
      const keep = button('Garder','recap-ask-keep');
      const close = () => { ask.remove(); delete swipe.dataset.asking; node.focus({preventScroll:true}); };
      keep.addEventListener('click',close);
      onlyButton.addEventListener('click',() => { close(); void commitRemoval(true); });
      allButton.addEventListener('click',() => { close(); void commitRemoval(false); });
      ask.append(onlyButton,allButton,keep);
      swipe.append(ask);
      onlyButton.focus({preventScroll:true});
    }
    async function commitRemoval(only) {
      node.style.transform = 'translateX(-100%)';
      const result = await remove(row,{only});
      if (!result?.saved) {
        node.style.transform = '';
        showNotice(notice,'Suppression non enregistrée. Vérifie ta connexion et réessaie.');
        return;
      }
      showNotice(notice);
      render();
      const done = {highlight:'Surlignage supprimé.',underline:'Soulignement supprimé.',circle:'Contour supprimé.',bracket:'Crochet supprimé.'};
      showUndo(only ? done[row.mark.kind] || 'Trait supprimé.' : 'Annotation supprimée.',result.undo);
    }
    return swipe;
  }

  function groupElement(group,{sub = false,filtered = false} = {}) {
    const node = el('details',sub ? 'recap-group recap-subgroup' : 'recap-group');
    node.dataset.recapGroup = group.key;
    const summary = el('summary','',group.title);
    summary.append(el('span','recap-chevron'));
    node.append(summary);
    node.open = expanded.has(group.key) || (filtered && Boolean(group.rows.length || group.children?.some(child => child.rows.length)));
    const list = el('div','recap-cards');
    for (const row of group.rows) list.append(card(row));
    for (const child of group.children || []) list.append(groupElement(child,{sub:true,filtered}));
    if (!list.childElementCount) list.append(el('p','recap-status',mode === 'chapter' ? 'Aucune annotation dans ce chapitre.' : 'Aucun passage dans cette rubrique.'));
    node.append(list);
    node.addEventListener('toggle',() => {
      if (!node.isConnected || filtered) return;
      if (node.open) expanded.add(group.key); else expanded.delete(group.key);
    });
    return node;
  }

  function render(scrollTo = null) {
    const all = rows();
    const visible = filterEntries(all);
    const filtered = Boolean(query.value.trim()) || activeFilters();
    results.hidden = !filtered;
    results.textContent = `${visible.length} résultat${visible.length > 1 ? 's' : ''}`;
    clearSearch.hidden = !query.value;
    filterTrigger.classList.toggle('recap-active',activeFilters());
    for (const toggle of modes) toggle.setAttribute('aria-pressed',String(toggle.dataset.recapMode === mode));
    if (mode === 'reperes') { results.hidden = true; groups.replaceChildren(...repereView()); return; }
    const grouped = mode === 'chapter' ? chapterGroups(visible,!filtered && Boolean(all.length)) : analysisGroups(visible);
    groups.replaceChildren(...(visible.length || (mode === 'analysis' && !filtered)
      ? grouped.filter(group => !filtered || group.rows.length || group.children?.some(child => child.rows.length))
        .map(group => groupElement(group,{filtered}))
      : [el('p','recap-status',filtered ? 'Aucune annotation ne correspond.' : 'Aucune annotation dans ce livre.')]));
    if (scrollTo) {
      const group = [...groups.querySelectorAll('details')].find(node => node.dataset.recapGroup === scrollTo);
      if (group) content.scrollTop += group.getBoundingClientRect().top - content.getBoundingClientRect().top - 12;
    }
  }

  function choice(title,checked,onChange) {
    const row = el('label','library-facet-choice');
    const field = el('input');
    field.type = 'checkbox';
    field.checked = checked;
    field.addEventListener('change',() => onChange(field.checked));
    row.append(el('span','',title),field,el('span','library-choice-check'));
    return row;
  }
  function facet(title,icon,selected = false) {
    const details = el('details');
    details.open = selected;
    const heading = el('summary');
    const symbol = el('span','library-medallion');
    symbol.setAttribute('aria-hidden','true');
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    const outline = document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('fill','none');
    svg.setAttribute('stroke','currentColor');
    svg.setAttribute('stroke-linecap','round');
    svg.setAttribute('stroke-linejoin','round');
    outline.setAttribute('d',icon);
    svg.append(outline); symbol.append(svg);
    heading.append(symbol,el('span','',title),el('span','library-chevron'));
    const options = el('div','library-facet-options');
    details.append(heading,options);
    return {details,options};
  }
  function drawFilters(draft) {
    const chapters = chapterGroups(rows(),false);
    const typeList = facet('Type d’annotation','M6 3h8l4 4v14H6zM14 3v4h4M9 12h6m-6 4h6',draft.types.size > 0);
    const chapterList = facet('Chapitre','M3 5c4-1 6 0 9 2 3-2 5-3 9-2v14c-4-1-6 0-9 2-3-2-5-3-9-2zM12 7v14',draft.chapters.size > 0);
    function display(list,items,set) {
      for (const [key,title] of items) list.options.append(choice(title,set.has(key),checked => {
        if (checked) set.add(key); else set.delete(key);
        filterReset.disabled = !draft.types.size && !draft.chapters.size;
      }));
    }
    display(typeList,annotationRecapTypes,draft.types);
    display(chapterList,chapters.map(group => [group.key,group.title]),draft.chapters);
    if (!chapters.length) chapterList.options.append(el('p','recap-status','Aucun chapitre annoté.'));
    filterReset.disabled = !draft.types.size && !draft.chapters.size;
    filterBody.replaceChildren(typeList.details,chapterList.details);
  }
  let filterDraft;
  filterTrigger.addEventListener('click',() => {
    filterDraft = {types:new Set(filterValues.types),chapters:new Set(filterValues.chapters)};
    drawFilters(filterDraft);
    filter.showModal();
  });
  filterReset.addEventListener('click',() => {
    filterDraft.types.clear(); filterDraft.chapters.clear();
    drawFilters(filterDraft);
  });
  find('[data-recap-apply]').addEventListener('click',() => {
    filterValues = filterDraft;
    filter.close(); render();
  });
  for (const overlay of [filter,classify]) overlay.addEventListener('click',event => {
    if (event.target !== overlay || saving) return;
    const bounds = overlay.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) overlay.close();
  });

  function drawClassification() {
    const {selected,parent} = classification;
    showNotice(classifyNotice);
    classifyTitle.textContent = 'Classer le passage';
    classifySave.textContent = 'Enregistrer';
    classifySave.disabled = false;
    classifyBody.replaceChildren();
    for (const [key,title] of annotationAnalysisRubrics) {
      const children = childrenOf(key);
      const list = facet(title,'M4 5h8l8 8-7 7-9-9zM8 9h.01',parent === key || children.some(child => selected.has(child.id)));
      list.options.append(choice('Dans ' + title,selected.has(key),checked => markChoice(key,checked)));
      for (const {id,name} of children) list.options.append(choice(name,selected.has(id),checked => markChoice(id,checked)));
      const create = button('+ Nouvelle sous-rubrique','recap-new-subcategory');
      create.addEventListener('click',() => drawNewSubcategory(key));
      list.options.append(create);
      classifyBody.append(list.details);
    }
  }
  function markChoice(key,checked) {
    if (checked) classification.selected.add(key); else classification.selected.delete(key);
  }
  function drawNewSubcategory(parent) {
    classification.parent = parent;
    showNotice(classifyNotice);
    classifyTitle.textContent = 'Nouvelle sous-rubrique';
    const form = el('form','recap-subcategory-form');
    const context = el('p','recap-context','Dans ' + annotationAnalysisRubrics.get(parent));
    const field = el('label','','Nom de la sous-rubrique');
    const input = el('input');
    input.required = true;
    input.maxLength = 80;
    input.value = classification.name || '';
    field.append(input);
    form.append(context,field);
    form.addEventListener('submit',event => {event.preventDefault(); void storeClassification();});
    input.addEventListener('input',() => {
      classification.name = input.value;
      classifySave.disabled = !input.value.trim();
    });
    classifyBody.replaceChildren(form);
    classifySave.textContent = 'Créer et classer';
    classifySave.disabled = !input.value.trim();
    input.focus();
  }
  function openClassification(row) {
    classification = {row,selected:assignments(row),parent:null,name:null};
    drawClassification(); classify.showModal();
  }
  async function storeClassification() {
    if (saving || !classification) return;
    const {row,selected,parent,name} = classification;
    const changes = {};
    const next = new Set(selected);
    let created;
    if (name !== null) {
      const title = name.trim().replace(/\s+/g,' ');
      if (!title) return;
      created = childrenOf(parent).find(child => normalize(child.name) === normalize(title));
      if (!created) {
        created = {kind:'subcategory',id:crypto.randomUUID(),parent,name:title};
        changes['recap:category:' + created.id] = created;
      }
      next.add(created.id);
    }
    changes[passageKey(row)] = {kind:'assignment',categories:[...next]};
    saving = true;
    classifySave.disabled = true;
    classifyCancel.disabled = true;
    let saved = false;
    try { saved = await saveMetadata(changes); }
    catch { saved = false; }
    finally { saving = false; classifySave.disabled = false; classifyCancel.disabled = false; }
    if (!classify.open) return;
    if (!saved) { showNotice(classifyNotice,'Les choix n’ont pas été enregistrés. Réessaie.'); return; }
    classify.close();
    if (created) {
      mode = 'analysis'; expanded.add(created.parent); expanded.add(created.id);
    }
    render(created?.id);
    showNotice(notice,created ? 'Passage classé dans « ' + created.name + ' ».' : 'Classement enregistré.');
  }
  classifySave.addEventListener('click',() => {void storeClassification();});
  classifyCancel.addEventListener('click',() => {
    if (saving) return;
    if (classification.name === null) classify.close();
    else {classification.name = null; drawClassification();}
  });
  classify.addEventListener('cancel',event => {if (saving) event.preventDefault();});

  function setMode(value) {
    if (mode === value) return;
    mode = value;
    expanded.clear();
    if (mode === 'chapter' && chapter()) expanded.add(chapter().key);
    render();
    content.scrollTop = 0;
  }
  for (const item of modes) item.addEventListener('click',() => setMode(item.dataset.recapMode));
  searchToggle.addEventListener('click',() => {
    search.hidden = !search.hidden;
    searchToggle.setAttribute('aria-expanded',String(!search.hidden));
    if (search.hidden) {query.value = ''; render();}
    else query.focus();
  });
  query.addEventListener('input',() => render());
  clearSearch.addEventListener('click',() => {query.value = '';query.focus();render();});
  back.addEventListener('click',() => close());
  dialog.addEventListener('cancel',event => {event.preventDefault();close();});
  async function exportPdf() {
    download.disabled = true;
    try {
      const all = rows();
      const report = mode === 'analysis' ? analysisGroups(all) : chapterGroups(all,false);
      await downloadAnnotationPdf(book.title,mode,report);
      showNotice(notice,'Le PDF est prêt.');
    } catch {
      showNotice(notice,'Le PDF n’a pas pu être téléchargé. Réessaie.');
    } finally {download.disabled = false;}
  }
  download.addEventListener('click',() => {void exportPdf();});

  function close(focus = true) {
    hideUndo();
    if (!dialog.open) return;
    for (const item of [filter,classify]) if (item.open) item.close();
    dialog.close(); onClosed(focus);
  }
  function open() {
    if (dialog.open) return;
    showNotice(notice);
    mode = 'chapter'; expanded.clear();
    query.value = ''; search.hidden = true; searchToggle.setAttribute('aria-expanded','false');
    filterValues = {types:new Set(),chapters:new Set()};
    const active = chapter();
    if (active) expanded.add(active.key);
    find('[data-recap-book]').textContent = book.title;
    dialog.showModal();
    content.scrollTop = 0;
    const earlier = active && rows().some(row => row.chapterKey !== active.key &&
      (row.position < active.position || row.position === active.position && row.offset < active.offset));
    render(earlier ? active.key : null);
    back.focus({preventScroll:true});
  }
  return {open,close,render,isOpen:() => dialog.open};
}
