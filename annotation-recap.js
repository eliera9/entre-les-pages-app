const annotationAnalysisRubrics = new Map([
  ['characters', 'Personnages'], ['plot', 'Intrigue'], ['relationships', 'Relations'],
  ['world', 'Univers et décors'], ['themes', 'Thèmes'], ['style', 'Style d’écriture'],
]);
const annotationRecapTypes = new Map([
  ['note','Notes'], ['highlight','Surlignages'], ['underline','Soulignements'], ['circle','Contours'],
  ['bracket','Crochets'], ['citation','Citations'], ['favorite','Favoris'], ['tag','Repères'],
  ['symbol','Symboles'], ['bookmark','Marque-pages'],
]);

function mountAnnotationRecap({dialog,book,rows,chapter,metadata,saveMetadata,jump,remove,onClosed}) {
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
    const actions = el('div','recap-card-actions');
    const classifyButton = button('Classer','recap-classify-action');
    classifyButton.setAttribute('aria-haspopup','dialog');
    classifyButton.addEventListener('click',() => openClassification(row));
    if (remove) {
      // Supprimer : une confirmation dans la carte, puis le passage et tout ce qui y est lié disparaissent.
      const removeButton = button('Supprimer','recap-remove-action');
      removeButton.setAttribute('aria-label','Supprimer · ' + (row.quote || row.label));
      removeButton.addEventListener('click',() => {
        const confirm = el('div','recap-remove-confirm');
        confirm.setAttribute('role','group');
        const linked = row.types.length > 1 ? ' et tout ce qui y est associé' : '';
        confirm.append(el('p','',(row.quote ? 'Supprimer ce passage' : 'Supprimer ' + row.label.toLocaleLowerCase('fr')) + linked + ' ?'));
        const yes = button('Supprimer','recap-remove-yes'), no = button('Garder','recap-remove-no');
        no.addEventListener('click',() => {confirm.replaceWith(actions); removeButton.focus({preventScroll:true});});
        yes.addEventListener('click',async () => {
          yes.disabled = no.disabled = true;
          const done = await remove(row);
          if (!done) {
            confirm.replaceChildren(el('p','','Suppression non enregistrée. Vérifie ta connexion et réessaie.'),no);
            no.disabled = false;
            no.textContent = 'Fermer';
            return;
          }
          render();
          showNotice(notice,'Annotation supprimée.');
          setTimeout(() => { if (notice.textContent === 'Annotation supprimée.') showNotice(notice); },4000);
        });
        confirm.append(yes,no);
        actions.replaceWith(confirm);
        no.focus({preventScroll:true});
      });
      actions.append(removeButton);
    }
    actions.append(classifyButton);
    node.append(actions);
    return node;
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
