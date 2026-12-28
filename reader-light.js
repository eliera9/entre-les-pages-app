// Liseuse : la luminosité de la page, réglée à la main et gardée sur l'appareil (choix de la lectrice, 28 décembre 2026).
// L'app ne commande pas la lumière de l'écran : elle assombrit la page avec un voile, en dessous du réglage de l'appareil.
(() => {
  const STORE = 'elp-liseuse-luminosite';
  const LOW = 25;
  const kept = () => {
    try {
      const value = Number(localStorage.getItem(STORE) ?? 100);
      return value >= LOW && value <= 100 ? Math.round(value) : 100;
    } catch { return 100; }
  };
  window.createReaderLight = ({root, reader, signal}) => {
    const button = reader.querySelector('[data-reader-light]');
    const sheet = reader.querySelector('[data-light-sheet]');
    const range = sheet.querySelector('input');
    const number = sheet.querySelector('output');
    const on = (target, type, run) => target.addEventListener(type, run, {signal});
    function show(value) {
      const text = `${value}\u00a0%`;
      root.style.setProperty('--luminosite', String(value / 100));
      root.toggleAttribute('data-luminosite', value < 100);
      range.value = String(value);
      range.style.setProperty('--rempli', `${(value - LOW) / (100 - LOW) * 100}%`);
      range.setAttribute('aria-valuetext', text);
      number.textContent = text;
      button.setAttribute('aria-label', value < 100 ? `Luminosité, ${text}` : 'Luminosité');
    }
    on(range, 'input', () => show(Number(range.value)));
    on(range, 'change', () => { try { localStorage.setItem(STORE, range.value); } catch {} });
    on(button, 'click', () => {
      show(kept());
      button.setAttribute('aria-expanded', 'true');
      sheet.showModal();
      range.focus({preventScroll: true});
    });
    // Toucher la page referme la fenêtre, sans tourner la page.
    on(sheet, 'click', event => {
      event.stopPropagation();
      if (event.target === sheet && event.clientY < sheet.getBoundingClientRect().top) sheet.close();
    });
    on(sheet, 'close', () => button.setAttribute('aria-expanded', 'false'));
    // Les flèches et le doigt règlent la lumière : la liseuse, derrière, ne tourne pas ses pages.
    for (const type of ['keydown', 'pointerdown', 'pointerup', 'touchstart', 'touchend']) on(sheet, type, event => event.stopPropagation());
    show(kept());
  };
})();
