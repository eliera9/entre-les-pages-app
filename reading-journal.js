function mountReadingJournal(host) {
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `
    <link rel="stylesheet" href="./reading-journal.css?v=zones-1">
    <fieldset class="ongoing-progress ongoing-progress-form">
      <legend><span>✧ Ma progression</span></legend>
      <div class="progress-values">
        <label>Page<span class="progress-value"><input name="page" type="number" inputmode="numeric" min="0" step="1" placeholder="—"></span></label>
        <label>Chapitre<span class="progress-value"><input name="chapter" type="number" inputmode="numeric" min="0" step="1" placeholder="—"></span></label>
        <label>Pourcentage<span class="progress-value"><input name="percent" type="number" inputmode="numeric" min="0" max="100" step="1" placeholder="—"><span class="progress-unit" aria-hidden="true">%</span></span></label>
      </div>
      <div class="progress-ribbon" aria-hidden="true"><div class="progress-fill"></div></div>
    </fieldset>`;
  const positions = [...root.querySelectorAll('input')];
  const percentInput = root.querySelector('[name="percent"]');
  const ribbon = root.querySelector('.progress-ribbon');
  const number = input => input.value === '' ? null : input.valueAsNumber;
  let book;
  let initialPositions;

  function updateRibbon() {
    const percent = percentInput.validity.valid ? number(percentInput) : null;
    ribbon.style.setProperty('--reading-percent', (percent ?? 0) + '%');
  }
  percentInput.addEventListener('input', updateRibbon);

  // Manga : pas de case Chapitre (les fichiers CBZ et CBR n'ont pas de chapitres).
  const chapterLabel = root.querySelector('[name="chapter"]').closest('label');
  const values = root.querySelector('.progress-values');
  return {
    chapter(show) {
      if (chapterLabel.hidden === !show) return;
      chapterLabel.hidden = !show;
      if (!show) chapterLabel.querySelector('input').value = '';
      values.style.gridTemplateColumns = show ? '' : 'repeat(2,minmax(0,1fr))';
    },
    open(next) {
      if (book === next) return;
      book = next;
      const data = book.readingJournal || {};
      const previous = book.readingPosition;
      for (const input of positions) {
        const name = input.name;
        const legacy = name === 'chapter' ? book.chapter : name === 'percent' ? book.progress : null;
        // Quand la liseuse a noté ce champ, même vide (chapitre inconnu), on ne le remplace pas par son
        // compteur de position : le crayon affiche alors « — » comme la fiche.
        const counted = previous && name in previous ? null : previous?.unit === name ? previous.value : legacy;
        input.value = previous?.[name] ?? data[name] ?? counted ?? '';
      }
      initialPositions = positions.map(input => input.value);
      updateRibbon();
    },
    values() {
      for (const input of positions) {
        if (!input.reportValidity()) return null;
      }
      const [page, chapter, percent] = positions.map(number);
      const readingJournal = {...book.readingJournal, page, chapter, percent};
      const marker = page !== null ? {unit:'page', value:page}
        : chapter !== null ? {unit:'chapter', value:chapter}
        : percent !== null ? {unit:'percent', value:percent} : null;
      const changed = positions.some((input, index) => input.value !== initialPositions[index]);
      return {
        readingJournal,
        ...(marker && (!book.readingPosition || changed) ? {readingPosition:marker} : {}),
        ...(chapter !== null ? {chapter} : {}),
        ...(percent !== null ? {progress:percent} : {})
      };
    }
  };
}
