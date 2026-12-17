const bookTagSuggestionLimits = {genres: 3, subgenres: 4, tropes: 5};

function bookTagKey(value) {
  return typeof value === 'string'
    ? value.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu, '')
      .replace(/œ/g, 'oe').replace(/[-’']/g, ' ').replace(/\s+/g, ' ').trim()
    : '';
}

function uniqueBookTags(values) {
  const seen = new Set();
  return values.filter(value => {
    const key = bookTagKey(value);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// hidden : les étiquettes qu'elle a supprimées des propositions (Réglages › Genres et tropes), jamais suggérées.
function suggestBookTags(books, field, genre, hidden = new Set()) {
  const withinGenre = field !== 'genres';
  const genreKey = bookTagKey(genre);
  if (withinGenre && !genreKey) return [];

  const counts = new Map();
  for (const book of books) {
    if (book.status !== 'Terminé' && book.status !== 'Lu') continue;
    if (withinGenre && bookTagKey(book.genres?.[0]) !== genreKey) continue;

    const values = Array.isArray(book[field]) ? book[field] : [];
    for (const value of uniqueBookTags(withinGenre ? values : values.slice(0, 1))) {
      const key = bookTagKey(value);
      if (hidden.has(key)) continue;
      const entry = counts.get(key);
      if (entry) entry.count++;
      else counts.set(key, {label: value.trim(), count: 1});
    }
  }
  return [...counts.values()]
    .filter(entry => entry.count >= 2)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'fr'))
    .slice(0, bookTagSuggestionLimits[field])
    .map(entry => entry.label);
}

// The same tabbed picker edits the classification before and after a book is added.
function mountBookTags(container, options, refreshIcons) {
  const names = {genres: 'Genres', subgenres: 'Sous-genres', tropes: 'Tropes'};
  const placeholders = {genres: 'Chercher ou écrire un genre', subgenres: 'Chercher ou écrire un sous-genre', tropes: 'Chercher ou écrire un trope'};
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const tabs = element('div', 'ep-tag-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Genres, sous-genres et tropes');
  const panel = element('div', 'ep-tag-panel');
  panel.id = container.closest('form').id + '-tag-panel';
  panel.setAttribute('role', 'tabpanel');
  const search = element('label', 'ep-tag-search');
  const icon = element('i', '');
  icon.dataset.lucide = 'search';
  icon.setAttribute('aria-hidden', 'true');
  const input = element('input', 'ep-tag-query');
  input.type = 'search';
  input.autocomplete = 'off';
  search.append(icon, input);
  const picked = element('div', 'ep-tag-values');
  const suggestions = element('div', 'ep-tag-suggestions');
  const live = element('span', 'sr-only');
  live.setAttribute('role', 'status');
  panel.append(search, suggestions, picked);
  container.append(tabs, panel, live);
  const changed = new Set();
  let active = 'genres';
  let values;
  let matches;
  let newTag;

  function select(value, remove) {
    changed.add(active);
    if (remove) values[active] = values[active].filter(item => bookTagKey(item) !== bookTagKey(value));
    else {
      values[active].push(value);
      input.value = '';
    }
    render();
    live.textContent = value + (remove ? ' retiré.' : ' ajouté.');
    input.focus({preventScroll: true});
  }

  function chip(value, remove, create = false) {
    const button = element('button', 'ep-tag cursor-interaction', create ? '+ Ajouter « ' + value + ' »' : value);
    button.type = 'button';
    button.dataset.tagValue = value;
    if (create) button.dataset.etNoHold = '';
    button.setAttribute('aria-label', (remove ? 'Retirer ' : 'Ajouter ') + value);
    if (remove) {
      const mark = element('span', 'ep-tag-symbol', '×');
      mark.setAttribute('aria-hidden', 'true');
      button.append(mark);
    }
    button.addEventListener('click', () => select(value, remove));
    return button;
  }

  function render() {
    const term = bookTagKey(input.value);
    const selected = values[active];
    const chosen = new Set(selected.map(bookTagKey));
    picked.hidden = !selected.length;
    picked.replaceChildren(...selected.map(value => chip(value, true)));

    const candidates = term ? options.used(active) : options.suggestions(active, values.genres[0]);
    matches = candidates.filter(value => !chosen.has(bookTagKey(value)) && bookTagKey(value).includes(term));
    if (term) matches.sort((a, b) => Number(bookTagKey(b).startsWith(term)) - Number(bookTagKey(a).startsWith(term)));
    newTag = term && !chosen.has(term) && !matches.some(value => bookTagKey(value) === term)
      ? input.value.trim().slice(0, 120)
      : '';
    suggestions.replaceChildren(...matches.slice(0, 8).map(value => chip(value, false)));
    if (newTag) suggestions.append(chip(newTag, false, true));
    if (!term && active !== 'genres' && !values.genres.length) {
      suggestions.append(element('p', '', 'Choisis le genre du livre pour voir tes suggestions.'));
    } else if (term && !suggestions.childElementCount) {
      suggestions.append(element('p', '', 'Aucune suggestion.'));
    }
    suggestions.hidden = !suggestions.childElementCount;
  }

  function chooseTab(name) {
    active = name;
    for (const button of tabs.children) {
      const selected = button.dataset.tab === name;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    panel.setAttribute('aria-labelledby', panel.id + '-' + name);
    input.placeholder = placeholders[name];
    input.setAttribute('aria-label', placeholders[name]);
    input.value = '';
    render();
  }

  for (const [name, label] of Object.entries(names)) {
    const button = element('button', 'cursor-interaction', label);
    button.type = 'button';
    button.id = panel.id + '-' + name;
    button.dataset.tab = name;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', panel.id);
    button.addEventListener('click', () => chooseTab(name));
    button.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const keys = Object.keys(names);
      const index = keys.indexOf(active);
      const target = event.key === 'Home' ? keys[0] : event.key === 'End' ? keys.at(-1)
        : keys[(index + (event.key === 'ArrowLeft' ? -1 : 1) + keys.length) % keys.length];
      chooseTab(target);
      tabs.querySelector('[aria-selected="true"]').focus();
    });
    tabs.append(button);
  }

  // Appui long sur une pastille : Retirer de ce livre, Supprimer des propositions, Remplacer par… (comme dans Réglages).
  const manage = options.manage;
  if (manage) manage.ui.hold(panel, '.ep-tag', chip => {
    const value = chip.dataset.tagValue, field = active;
    const onBook = values[field].some(item => bookTagKey(item) === bookTagKey(value));
    manage.ui.chipMenu(manage.store, chip, {
      field, label: value, onBook,
      removeFromBook: () => select(value, true),
      refresh: render,
      onReplaced(to, undone) {
        if (undone) return render();
        if (values[field].some(item => bookTagKey(item) === bookTagKey(value))) {
          values[field] = uniqueBookTags(values[field].map(item => bookTagKey(item) === bookTagKey(value) ? to : item));
          changed.add(field);
        }
        render();
      },
    });
  });

  input.addEventListener('input', render);
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const term = bookTagKey(input.value);
      const choice = matches.find(value => bookTagKey(value) === term) || newTag;
      if (choice) select(choice, false);
    } else if (event.key === 'Escape' && input.value) {
      event.preventDefault();
      input.value = '';
      render();
    }
  });

  function set(book) {
    values = Object.fromEntries(Object.keys(names).map(name => {
      const initial = Array.isArray(book[name]) ? book[name] : String(book[name] ?? '').split(';');
      return [name, uniqueBookTags(initial).map(value => value.trim())];
    }));
    changed.clear();
    live.textContent = '';
    chooseTab('genres');
  }
  set({});
  refreshIcons();
  return {set, update(book) {
    for (const name of Object.keys(names)) if (!changed.has(name)) values[name] = [...(book[name] || [])];
    render();
  }, changed: () => [...changed], values: () => Object.fromEntries(Object.keys(names).map(name => [name, [...values[name]]]))};
}
