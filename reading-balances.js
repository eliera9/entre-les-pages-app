/* Reading balances use the library's stored completion dates and history. */
function mountReadingBalances(host, {books, goal, onBook, cover, now = new Date()}) {
  const monthNames = Array.from({length: 12}, (_, i) =>
    new Intl.DateTimeFormat('fr', {month: 'long'}).format(new Date(2020, i, 1)));
  const formatDate = new Intl.DateTimeFormat('fr', {day: 'numeric', month: 'short'});
  const yearNow = now.getFullYear();
  let year = yearNow, month = now.getMonth(), view = 'year', selectedGenre = null;
  const container = document.createElement('section');
  container.className = 'reading-balances';
  host.append(container);
  function node(parent, tag, className = '', value = '') {
    const child = document.createElement(tag);
    child.className = className;
    child.textContent = value;
    parent.append(child);
    return child;
  }
  function button(parent, caption, takeAction, className = '') {
    const control = node(parent, 'button', className, caption);
    control.type = 'button';
    control.addEventListener('click', takeAction);
    return control;
  }
  function date(parts, fallback) {
    if (parts?.year && parts.month && parts.day) {
      const value = new Date(+parts.year, +parts.month - 1, +parts.day);
      if (value.getMonth() === +parts.month - 1 && value.getDate() === +parts.day) return value;
    }
    const value = new Date(Number(fallback));
    return fallback && !Number.isNaN(+value) ? value : null;
  }
  function entries(book) {
    const current = book.status === 'Terminé' && !book.finishDateUnknown ? [book] : [];
    return [...(book.readingHistory || []), ...current].flatMap(record => {
      const end = date(record.readingEnd, record.finishedAt || (record === book && book.updatedAt));
      return end ? [{book, end, start: date(record.readingStart), rating: record.rating,
        favorite: record.coupDeCoeur ?? book.coupDeCoeur}] : [];
    });
  }
  const all = books.flatMap(entries).sort((a, b) => b.end - a.end);
  const years = [...new Set([yearNow, ...all.map(entry => entry.end.getFullYear())])].sort((a,b) => b-a);
  const count = (n, name, plural = name + 's') => `${n} ${n === 1 ? name : plural}`;
  function uniqueBooks(list) {
    return [...new Map(list.map(item => [item.book.id, item.book])).values()];
  }
  function go(next) {
    view = next;
    render();
    window.scrollTo({top: 0, behavior: 'instant'});
    container.querySelector('h2')?.focus({preventScroll: true});
  }
  function covers(parent, list) {
    const rail = node(parent, 'div', 'rb-covers');
    rail.tabIndex = 0;
    rail.setAttribute('aria-label', 'Couvertures des livres');
    for (const book of list) {
      const tile = button(rail, '', () => onBook?.(book), 'rb-cover-button');
      tile.setAttribute('aria-label', book.title);
      tile.append(cover(book));
    }
  }
  function chronology(parent, list) {
    if (!list.length) node(parent,'p','rb-empty','Aucun livre terminé pour cette période.');
    for (let m=11; m>=0; m--) {
      const group = list.filter(entry => entry.end.getMonth() === m);
      if (!group.length) continue;
      const section = node(parent,'section','rb-month');
      const heading = node(section,'header','rb-month-heading');
      node(heading,'h3','',monthNames[m]);
      node(heading,'span','',count(group.length,'livre'));
      const timeline = node(section,'ul','rb-timeline');
      for (const item of group) {
        const {book,start,end,rating,favorite} = item;
        const row = node(timeline,'li','rb-row');
        const endLabel = formatDate.format(end);
        const dateLabel = start && +start !== +end ?
          (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear() ?
            `${start.getDate()}–${endLabel}` : `${formatDate.format(start)}–${endLabel}`) : endLabel;
        node(row,'span','rb-date',dateLabel);
        const coverButton = button(row,'',() => onBook?.(book),'rb-cover-button');
        coverButton.setAttribute('aria-label',book.title);
        coverButton.append(cover(book));
        const meta = node(row,'div','rb-meta');
        node(meta,'strong','',book.title);
        if (book.author) node(meta,'span','',book.author);
        const series = [book.saga,book.volume ? `T. ${String(book.volume).replace('.',',')}` : ''].filter(Boolean).join(' · ');
        node(meta,'span',series ? 'rb-series' : '',series || 'Livre indépendant');
        const marks = node(row,'div','rb-marks');
        const score = Math.max(0,Math.min(5,Number(String(rating ?? 0).replace(',','.')) || 0));
        const stars = node(marks,'span','rb-stars');
        stars.setAttribute('role','img');
        stars.setAttribute('aria-label',score ? `${score} sur 5` : 'Sans note');
        for (let value=1; value<=5; value++) {
          const star = node(stars,'span','',score >= value ? '★' : '☆');
          if (score > value-1 && score < value) star.className = 'rb-half-star';
          star.setAttribute('aria-hidden','true');
        }
        const heart = node(marks,'span',`rb-heart${favorite ? ' rb-favorite' : ''}`,favorite ? '♥' : '♡');
        heart.setAttribute('role','img');
        heart.setAttribute('aria-label',favorite ? 'Coup de cœur' : 'Sans coup de cœur');
      }
    }
  }
  function render() {
    container.replaceChildren();
    const annual = all.filter(item => item.end.getFullYear() === year);
    const total = uniqueBooks(annual).length;
    const header = node(container,'header','rb-header');
    if (view === 'books') button(header,'‹',() => go('year'),'rb-return').setAttribute('aria-label','Revenir au bilan annuel');
    const title = node(header,'h2','',view === 'books' ? 'Bilans des livres' : 'Bilans de lecture');
    title.tabIndex = -1;
    if (view === 'books') {
      node(header,'strong','rb-year-display',String(year));
      node(header,'p','rb-caption',count(annual.length,'livre terminé','livres terminés'));
      chronology(container,annual);
      return;
    }
    const tabs = node(container,'div','rb-tabs');
    for (const [mode, label] of [['month','Mois'],['year','Année']]) {
      button(tabs,label,() => go(mode)).setAttribute('aria-pressed',String(view === mode));
    }
    const period = node(container,'div','rb-period');
    if (view === 'month') {
      const select = node(period,'select');
      select.setAttribute('aria-label','Mois');
      monthNames.forEach((name,index) => {const option=node(select,'option','',name);option.value=index;});
      select.value=month;
      select.addEventListener('change',() => {month=+select.value;render();container.querySelector('[aria-label="Mois"]')?.focus();});
    }
    const yearSelect = node(period,'select');
    yearSelect.setAttribute('aria-label','Année');
    years.forEach(value => {const option=node(yearSelect,'option','',`Année ${value}`);option.value=value;});
    yearSelect.value=year;
    yearSelect.addEventListener('change',() => {year=+yearSelect.value;selectedGenre=null;render();container.querySelector('[aria-label="Année"]')?.focus();});
    if (view === 'month') {
      chronology(container,annual.filter(entry => entry.end.getMonth() === month));
      return;
    }
    const target = Math.max(1,Number(goal) || 1);
    const objective = node(container,'section','rb-objective');
    const ring = node(objective,'span','rb-ring');
    ring.style.setProperty('--completion',`${Math.min(100,total/target*100)}%`);
    node(ring,'strong','',String(total));
    node(ring,'small','',`sur ${target}`);
    const summary=node(objective,'div');
    node(summary,'h3','','Livres terminés');
    const remaining = target-total;
    node(summary,'p','',remaining > 0 ? `Encore ${count(remaining,'livre')} pour atteindre mon objectif` : 'Objectif atteint !');
    const months=monthNames.map((_,i) => annual.filter(entry => entry.end.getMonth()===i).length);
    const peak=Math.max(0,...months);
    const chart=node(container,'section','rb-chart');
    const chartHeader=node(chart,'header','rb-section-head');
    node(chartHeader,'h3','','Livres terminés par mois');
    if (peak) node(chartHeader,'span','rb-series',`Record · ${monthNames[months.indexOf(peak)]} · ${peak}`);
    const bars=node(chart,'div','rb-bars');
    monthNames.forEach((name,i) => {
      const control=button(bars,'',() => {month=i;go('month');},months[i]===peak && peak ? 'rb-peak' : '');
      control.setAttribute('aria-label',`${name} : ${count(months[i],'livre terminé','livres terminés')}`);
      const field=node(control,'span','rb-bar-field');
      const bar=node(field,'span','rb-bar');
      bar.style.setProperty('--height',`${Math.max(3,months[i]/(peak || 1)*75)}%`);
      node(bar,'span','',String(months[i]));
      node(control,'span','',name.slice(0,name==='juin'||name==='juillet'?4:3)+'.');
    });
    const recap=node(container,'div','rb-recap');
    const hearts=node(recap,'section');
    const favorites=uniqueBooks(annual.filter(item=>item.favorite));
    node(hearts,'h3','',count(favorites.length,'coup de cœur','coups de cœur'));
    if (favorites.length) covers(hearts,favorites);
    const sagas=node(recap,'section');
    const series = new Map();
    books.filter(book=>book.saga).forEach(book=>{
      const key=book.saga.trim().toLocaleLowerCase('fr');
      if(!series.has(key)) series.set(key,[]);
      series.get(key).push(book);
    });
    const completed=[...series.values()].filter(group=>{
      const target=Math.max(0,...group.map(book=>Number(book.seriesTotal)||0));
      if (!Number.isInteger(target) || target < 1 || target > group.length) return false;
      const completionYears=new Map();
      for (const book of group) {
        const volume=Number(String(book.volume).replace(',','.'));
        const first=all.findLast(item=>item.book===book);
        if(first && Number.isInteger(volume) && volume>=1 && volume<=target) {
          completionYears.set(volume,Math.min(first.end.getFullYear(),completionYears.get(volume)??Infinity));
        }
      }
      return completionYears.size===target && Math.max(...completionYears.values())===year;
    });
    node(sagas,'h3','',count(completed.length,'saga terminée','sagas terminées'));
    const list=node(sagas,'ul','rb-sagas');
    completed.forEach(group=>node(list,'li','',group[0].saga));
    const genres=node(container,'section','rb-genres');
    node(genres,'h3','','Genres en tête');
    const byGenre=new Map();
    for(const book of uniqueBooks(annual)) for(const genre of new Set(book.genres || [])) {
      if(!byGenre.has(genre)) byGenre.set(genre,[]);
      byGenre.get(genre).push(book);
    }
    const ranked=[...byGenre].sort((a,b)=>b[1].length-a[1].length || a[0].localeCompare(b[0],'fr'));
    if (!ranked.length) node(genres,'p','rb-empty','Aucun genre à afficher.');
    const rail = node(genres,'div','rb-genre-rail');
    ranked.forEach(([genre,list],index)=>{
      const control=button(rail,'',() => {
        selectedGenre=selectedGenre===genre?null:genre;
        render();
        [...container.querySelectorAll('.rb-genre-rail button')].find(item=>item.dataset.genre===genre)?.focus();
      });
      control.dataset.genre=genre;
      control.dataset.tint=index%4;
      control.setAttribute('aria-expanded',String(selectedGenre===genre));
      control.setAttribute('aria-label',`${genre}, ${count(list.length,'livre')}`);
      node(control,'span','rb-genre-mark',['✧','☾','♧','◇'][index%4]).setAttribute('aria-hidden','true');
      node(control,'span','',genre);
    });
    const selection=ranked.find(([genre])=>genre===selectedGenre);
    if(selection) {
      node(genres,'h4','',selection[0]);
      covers(genres,selection[1]);
    }
    ranked.slice(0,3).forEach(([genre,list])=>{
      const row=node(genres,'div','rb-genre-summary');
      node(row,'span','',genre);
      const track=node(row,'span','rb-genre-track');
      node(track,'span').style.setProperty('--width',`${list.length/ranked[0][1].length*100}%`);
      node(row,'span','',String(list.length));
    });
    if (ranked.length) node(genres,'p','rb-genre-caption',
      `${ranked[0][0]} · ${count(ranked[0][1].length,'livre')} sur ${total}`);
    const access=button(container,'',() => go('books'),'rb-access');
    node(access,'strong','','Bilans des livres');
    node(access,'small','','Livres lus de l’année');
  }
  render();
}
