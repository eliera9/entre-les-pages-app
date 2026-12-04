(function () {
  const sides = ['left', 'right'];
  const sideLabels = {left: 'gauche', right: 'droite'};
  const defaultAngle = {left: -7, right: 7};
  const limits = {left: [-47, 24], right: [-24, 47]};
  let nextEditorId = 0;

  const string = value => typeof value === 'string' ? value : '';
  const safeImage = value => /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(string(value)) ? value : '';
  const clamp = (value, min, max, fallback = 0) =>
    Number.isFinite(value) ? Math.round(Math.max(min, Math.min(max, value))) : fallback;

  function normalizeRecap(source) {
    const illustrations = {};
    for (const side of sides) {
      const art = source?.illustrations?.[side];
      const src = safeImage(typeof art === 'string' ? art : art?.src);
      if (!src) continue;
      illustrations[side] = {
        src,
        offset: clamp(art?.offset, ...limits[side]),
        angle: clamp(art?.angle, -35, 35, defaultAngle[side]),
        size: clamp(art?.size, 100, 145, 100),
      };
      // Line art changé en encre : l’app lui donne la couleur du thème (prune en Clair, lilas en Nuit).
      if (art?.ink === true) illustrations[side].ink = true;
    }
    const characters = (Array.isArray(source?.characters) ? source.characters : [])
      .map(person => ({name: string(person?.name).trim(), src: safeImage(person?.src ?? person?.image)}))
      .filter(person => person.name || person.src);
    return {text: string(source?.text).trim(), illustrations, characters};
  }

  function readTomeRecap(book) {
    if (book && Object.hasOwn(book, 'tomeRecap')) return normalizeRecap(book.tomeRecap);
    const sheet = book?.readingSheet;
    return normalizeRecap({text: sheet?.story, illustrations: sheet?.illustrations, characters: sheet?.characters});
  }

  function decodeImage(file, maximum) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      const release = () => URL.revokeObjectURL(url);
      image.onload = () => {
        try {
          const longest = Math.max(image.naturalWidth, image.naturalHeight);
          if (!longest) throw new Error('Image vide');
          const scale = Math.min(1, maximum / longest);
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
          canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
          const src = safeImage(canvas.toDataURL('image/webp', .88));
          if (!src) throw new Error('Image illisible');
          resolve(src);
        } catch (error) {
          reject(error);
        } finally {
          release();
        }
      };
      image.onerror = () => {
        release();
        reject(new Error('Image illisible'));
      };
      image.src = url;
    });
  }

  // Un line art sur fond clair ou transparent devient une encre : le trait garde sa finesse,
  // le fond disparaît, et la couleur vient du thème. Une image sur fond sombre reste telle quelle.
  function inkFromLineArt(src) {
    return new Promise(resolve => {
      const image = new Image();
      image.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          const context = canvas.getContext('2d', {willReadFrequently: true});
          context.drawImage(image, 0, 0);
          const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
          const data = pixels.data;
          const total = data.length / 4;
          let light = 0, dark = 0;
          const lightness = new Float32Array(total);
          for (let i = 0, p = 0; i < data.length; i += 4, p++) {
            const alpha = data[i + 3] / 255;
            const r = data[i] * alpha + 255 * (1 - alpha);
            const g = data[i + 1] * alpha + 255 * (1 - alpha);
            const b = data[i + 2] * alpha + 255 * (1 - alpha);
            const value = (.2126 * r + .7152 * g + .0722 * b) / 255;
            lightness[p] = value;
            if (value > .82) light++;
            else if (value < .55) dark++;
          }
          if (light / total < .55 || dark / total < .005) {
            resolve({src, ink: false});
            return;
          }
          for (let i = 0, p = 0; i < data.length; i += 4, p++) {
            const ink = Math.max(0, Math.min(1, (.9 - lightness[p]) / .7));
            data[i] = data[i + 1] = data[i + 2] = 0;
            data[i + 3] = Math.round(ink * 255);
          }
          context.putImageData(pixels, 0, 0);
          const inked = safeImage(canvas.toDataURL('image/webp', .9));
          resolve(inked ? {src: inked, ink: true} : {src, ink: false});
        } catch {
          resolve({src, ink: false});
        }
      };
      image.onerror = () => resolve({src, ink: false});
      image.src = src;
    });
  }

  // Affiche une illustration en encre : l’image sert de masque, la couleur vient de --medallion-ink.
  function paintInk(element, src) {
    element.style.setProperty('--ink-src', 'url("' + src + '")');
  }

  function mountTomeRecap({host, book, signal, onBack, onSave, saveLabel = 'Ajouter à mes livres lus',
    backLabel = 'Revenir à Fin de lecture'}) {
    const id = 'tome-recap-' + ++nextEditorId;
    const lifetime = new AbortController();
    const options = {signal: lifetime.signal};
    const node = document.createElement('section');
    node.className = 'tome-page';
    node.dataset.tomePage = '';
    node.setAttribute('aria-labelledby', id + '-title');
    node.innerHTML = `
      <div class="tome-page-inner">
        <nav class="tome-nav" aria-label="Retour au formulaire">
          <button type="button" class="tome-back" data-tome-back>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>
          </button>
          <h1 id="${id}-title" tabindex="-1">L’histoire du tome</h1>
        </nav>
        <div class="tome-content">
          <header class="tome-identity">
            <div class="tome-side-slot">
              <button type="button" class="tome-side-art" data-tome-side="left">
                <span class="tome-art-empty" aria-hidden="true">+</span><img alt="" draggable="false" hidden><span class="tome-ink" aria-hidden="true" hidden></span>
              </button>
              <span class="tome-art-legend" aria-hidden="true">Illustration</span>
            </div>
            <div class="tome-book"><h2></h2><p></p></div>
            <div class="tome-side-slot">
              <button type="button" class="tome-side-art" data-tome-side="right">
                <span class="tome-art-empty" aria-hidden="true">+</span><img alt="" draggable="false" hidden><span class="tome-ink" aria-hidden="true" hidden></span>
              </button>
              <span class="tome-art-legend" aria-hidden="true">Illustration</span>
            </div>
          </header>
          <div class="tome-art-controls" role="group" aria-label="Réglages de l’illustration" hidden>
            <div class="tome-art-control">
              <label for="${id}-size">Taille</label>
              <input id="${id}-size" type="range" min="100" max="145" step="5" value="100">
              <output data-tome-size-value for="${id}-size"></output>
            </div>
            <div class="tome-art-control tome-art-rotation">
              <label for="${id}-rotation">Rotation</label>
              <input id="${id}-rotation" type="range" min="-35" max="35" step="1">
              <output data-tome-angle-value for="${id}-rotation"></output>
            </div>
            <button type="button" class="tome-art-replace" data-art-replace>Remplacer</button>
          </div>
          <textarea class="tome-writing" rows="7" aria-labelledby="${id}-title"></textarea>
          <section class="tome-people" aria-labelledby="${id}-people">
            <header class="tome-people-head">
              <h2 id="${id}-people">Personnages</h2>
              <button type="button" class="tome-add" aria-label="Ajouter un personnage" hidden>+</button>
            </header>
            <ul class="tome-images" aria-label="Carrousel des personnages" tabindex="0"></ul>
          </section>
        </div>
        <footer class="tome-footer">
          <button type="button" class="tome-primary" data-tome-save><img src="./art/add-book/lu.png" alt=""><span></span></button>
          <p class="tome-message" role="status" aria-live="polite"></p>
        </footer>
      </div>
      <input type="file" accept="image/*" aria-label="Choisir le line art" data-tome-art-file hidden>
      <input type="file" accept="image/*" aria-label="Choisir un portrait" data-tome-portrait-file hidden>
      <template data-tome-character-template>
        <li class="tome-image">
          <button type="button" class="tome-arch tome-arch-empty" aria-label="Ajouter un portrait"><span aria-hidden="true">+</span><small class="tome-arch-legend" aria-hidden="true">Portrait</small><img alt="" hidden></button>
          <button type="button" class="tome-remove" aria-label="Retirer le personnage" hidden>×</button>
          <input type="text" class="tome-character-name" placeholder="Nom du personnage" aria-label="Nom du personnage" autocomplete="off">
        </li>
      </template>`;

    const q = selector => node.querySelector(selector);
    const on = (target, type, listener) => target.addEventListener(type, listener, options);
    const initial = readTomeRecap(book);
    const initialValue = JSON.stringify(initial);
    const text = q('.tome-writing');
    const pictures = q('.tome-images');
    const back = q('[data-tome-back]');
    const save = q('[data-tome-save]');
    const message = q('.tome-message');
    const content = q('.tome-content');
    const size = q('#' + id + '-size');
    const rotate = q('#' + id + '-rotation');
    const artControls = q('.tome-art-controls');
    const identity = q('.tome-identity');
    const artPicker = q('[data-tome-art-file]');
    const portraitPicker = q('[data-tome-portrait-file]');
    const addCharacter = q('.tome-add');
    const template = q('[data-tome-character-template]');
    const tablet = matchMedia('(min-width: 700px)');
    const art = Object.fromEntries(sides.map(side => [side, initial.illustrations[side] || {src: '', offset: 0, angle: defaultAngle[side], size: 100}]));
    const artButtons = Object.fromEntries(sides.map(side => [side, q('[data-tome-side="' + side + '"]')]));
    const cards = [];
    let selectedSide;
    let artTarget;
    let portraitTarget;
    let drag;
    let pending = 0;
    let saving = false;

    function destroy() {
      lifetime.abort();
      resizeObserver?.disconnect();
      node.remove();
    }

    // Hors saga, on parle de « L’histoire du livre ».
    const inSaga = Boolean(string(book?.saga ?? book?.series).trim() || string(book?.spinOffOf).trim());
    q('.tome-nav h1').textContent = inSaga ? 'L’histoire du tome' : 'L’histoire du livre';
    q('.tome-writing').placeholder = 'Ce qui s’est passé, comment ça se termine, ce que tu veux te rappeler' + (inSaga ? ' avant la suite…' : '…');
    back.setAttribute('aria-label', backLabel);
    q('.tome-book h2').textContent = string(book?.title);
    const volume = String(book?.volume ?? '').trim();
    const volumeLabel = typeof sagaPlaceLabel === 'function' ? sagaPlaceLabel(book) : volume && 'Tome ' + volume;
    q('.tome-book p').textContent = [string(book?.author), volumeLabel].filter(Boolean).join(' · ');
    save.querySelector('span').textContent = saveLabel;
    text.value = initial.text;
    host.append(node);

    const automaticHeight = CSS.supports('field-sizing', 'content');
    function resizeText() {
      if (automaticHeight || node.hidden || !text.clientWidth) return;
      text.style.height = 'auto';
      text.style.height = (text.scrollHeight + 2) + 'px';
    }
    const resizeObserver = automaticHeight || typeof ResizeObserver !== 'function' ? null : new ResizeObserver(resizeText);
    resizeObserver?.observe(content);
    if (!automaticHeight && !resizeObserver) on(window, 'resize', resizeText);
    on(text, 'input', resizeText);
    resizeText();

    function snapshot() {
      return normalizeRecap({text: text.value, illustrations: art, characters: cards.map(card => ({
        name: card.name.value, src: card.src,
      }))});
    }

    function syncBusy() {
      save.disabled = Boolean(pending || saving);
      back.disabled = saving;
      content.inert = saving;
    }

    async function importImage(input, target, maximum, apply) {
      const file = input.files[0];
      input.value = '';
      if (!file || !target) return;
      const ticket = (target.ticket || 0) + 1;
      target.ticket = ticket;
      pending++;
      syncBusy();
      message.textContent = '';
      try {
        const src = await decodeImage(file, maximum);
        if (!lifetime.signal.aborted && target.ticket === ticket) await apply(src);
      } catch {
        if (!lifetime.signal.aborted && target.ticket === ticket) {
          message.textContent = 'Cette image ne peut pas être ouverte. Choisis une autre image.';
          message.scrollIntoView({block: 'nearest'});
        }
      } finally {
        pending--;
        if (!lifetime.signal.aborted) syncBusy();
      }
    }

    function renderArt(side) {
      const button = artButtons[side];
      const current = art[side];
      const image = button.querySelector('img');
      if (current.src && image.getAttribute('src') !== current.src) image.src = current.src;
      else if (!current.src) image.removeAttribute('src');
      const ink = button.querySelector('.tome-ink');
      image.hidden = !current.src || Boolean(current.ink);
      ink.hidden = !current.src || !current.ink;
      if (current.src && current.ink) paintInk(ink, current.src);
      else ink.style.removeProperty('--ink-src');
      button.querySelector('.tome-art-empty').hidden = Boolean(current.src);
      button.style.setProperty('--tome-offset', current.offset + 'px');
      button.style.setProperty('--tome-angle', current.angle + 'deg');
      button.style.setProperty('--tome-scale', current.size / 100);
      button.toggleAttribute('data-filled', Boolean(current.src));
      button.toggleAttribute('data-active', selectedSide === side);
      const action = current.src ? 'Ajuster' : 'Ajouter';
      button.setAttribute('aria-label', action + ' le line art de ' + sideLabels[side]);
    }

    function selectArt(side) {
      selectedSide = side;
      artControls.hidden = !side;
      if (side) {
        const current = art[side];
        const label = ' de l’illustration de ' + sideLabels[side];
        size.value = current.size;
        rotate.value = current.angle;
        q('[data-tome-size-value]').value = current.size + ' %';
        q('[data-tome-angle-value]').value = current.angle + '°';
        size.setAttribute('aria-label', 'Taille' + label);
        size.setAttribute('aria-valuetext', current.size + ' pour cent');
        rotate.setAttribute('aria-label', 'Rotation' + label);
      }
      const largest = Math.max(art.left.size, art.right.size);
      identity.style.setProperty('--tome-art-space', Math.ceil((largest - 100) * .9) + 'px');
      sides.forEach(renderArt);
    }

    function chooseArt(side) {
      artTarget = side;
      artPicker.click();
    }

    function moveArt(side, offset) {
      art[side].offset = clamp(offset, ...limits[side]);
      renderArt(side);
    }

    for (const side of sides) {
      const button = artButtons[side];
      on(button, 'click', () => {
        if (art[side].src) selectArt(side);
        else chooseArt(side);
      });
      on(button, 'pointerdown', event => {
        if (!tablet.matches || !art[side].src || !event.isPrimary || event.button !== 0) return;
        drag = {side, pointer: event.pointerId, x: event.clientX, offset: art[side].offset};
        button.setPointerCapture(event.pointerId);
      });
      on(button, 'pointermove', event => {
        if (drag?.side !== side || drag.pointer !== event.pointerId) return;
        const delta = event.clientX - drag.x;
        if (!button.hasAttribute('data-dragging') && Math.abs(delta) < 4) return;
        if (selectedSide !== side) selectArt(side);
        button.setAttribute('data-dragging', '');
        moveArt(side, drag.offset + delta);
      });
      function endDrag(event) {
        if (drag?.side !== side || drag.pointer !== event.pointerId) return;
        drag = null;
        button.removeAttribute('data-dragging');
      }
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on(button, type, endDrag);
      on(button, 'keydown', event => {
        if (!tablet.matches || !art[side].src || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        selectArt(side);
        moveArt(side, art[side].offset + (event.key === 'ArrowLeft' ? -2 : 2));
      });
    }
    on(artPicker, 'change', () => {
      const side = artTarget;
      if (!side) return;
      void importImage(artPicker, art[side], 560, async src => {
        const result = await inkFromLineArt(src);
        if (lifetime.signal.aborted) return;
        art[side].src = result.src;
        if (result.ink) art[side].ink = true;
        else delete art[side].ink;
        selectArt(side);
      });
    });
    on(size, 'input', () => {
      if (!selectedSide) return;
      art[selectedSide].size = size.valueAsNumber;
      selectArt(selectedSide);
    });
    on(rotate, 'input', () => {
      if (!selectedSide) return;
      art[selectedSide].angle = rotate.valueAsNumber;
      selectArt(selectedSide);
    });
    on(q('[data-art-replace]'), 'click', () => {
      if (selectedSide) chooseArt(selectedSide);
    });
    selectArt(undefined);

    function syncCards() {
      const hasEntry = cards.some(card => card.name.value.trim() || card.src);
      addCharacter.hidden = !hasEntry;
      for (const card of cards) {
        card.remove.hidden = cards.length === 1 && !card.name.value.trim() && !card.src;
      }
    }

    function makeCard(person = {}) {
      const cardNode = template.content.firstElementChild.cloneNode(true);
      const name = cardNode.querySelector('input');
      const portrait = cardNode.querySelector('.tome-arch');
      const remove = cardNode.querySelector('.tome-remove');
      const card = {node: cardNode, name, portrait, remove, src: person.src || ''};
      name.value = person.name || '';
      pictures.append(cardNode);
      cards.push(card);
      renderPortrait(card);
      on(name, 'input', syncCards);
      on(portrait, 'click', () => {
        portraitTarget = card;
        portraitPicker.click();
      });
      on(remove, 'click', () => {
        const index = cards.indexOf(card);
        if (index < 0) return;
        cards.splice(index, 1);
        cardNode.remove();
        if (!cards.length) makeCard();
        syncCards();
        cards[Math.min(index, cards.length - 1)].name.focus({preventScroll: true});
      });
      syncCards();
      return card;
    }

    function renderPortrait(card) {
      const image = card.portrait.querySelector('img');
      if (card.src) image.src = card.src;
      card.portrait.querySelector('span').hidden = Boolean(card.src);
      card.portrait.querySelector('.tome-arch-legend').hidden = Boolean(card.src);
      image.hidden = !card.src;
      card.portrait.classList.toggle('tome-arch-empty', !card.src);
      card.portrait.setAttribute('aria-label', (card.src ? 'Remplacer' : 'Ajouter') + ' un portrait');
    }

    for (const person of initial.characters.length ? initial.characters : [{}]) makeCard(person);
    on(addCharacter, 'click', () => {
      const last = cards.at(-1);
      const target = last.src || last.name.value.trim() ? makeCard() : last;
      target.node.scrollIntoView({block: 'nearest', inline: 'nearest'});
      target.name.focus({preventScroll: true});
    });
    on(portraitPicker, 'change', () => {
      const card = portraitTarget;
      void importImage(portraitPicker, card, 420, src => {
        if (!cards.includes(card)) return;
        card.src = src;
        renderPortrait(card);
        syncCards();
      });
    });
    on(pictures, 'keydown', event => {
      if (event.target !== pictures || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
      pictures.scrollBy({left: (cards[0].node.offsetWidth + 11) * direction, behavior});
    });

    on(back, 'click', onBack);
    on(save, 'click', async () => {
      if (saving || pending) return;
      saving = true;
      syncBusy();
      message.textContent = 'Enregistrement en cours…';
      try {
        const draft = snapshot();
        const value = draft.text || draft.characters.length || Object.keys(draft.illustrations).length ? draft : null;
        const result = await onSave(value);
        if (result === false) throw new Error('Enregistrement impossible');
        if (!lifetime.signal.aborted) message.textContent = '';
      } catch {
        if (!lifetime.signal.aborted) message.textContent = 'Enregistrement impossible. Réessaie.';
      } finally {
        saving = false;
        if (!lifetime.signal.aborted) syncBusy();
      }
    });

    if (signal?.aborted) destroy();
    else signal?.addEventListener('abort', destroy, {once: true, signal: lifetime.signal});
    return {
      node,
      dirty: () => Boolean(pending) || JSON.stringify(snapshot()) !== initialValue,
      destroy,
    };
  }

  window.readTomeRecap = readTomeRecap;
  window.mountTomeRecap = mountTomeRecap;
})();
