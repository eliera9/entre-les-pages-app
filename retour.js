// Bouton ou geste « Retour » d'Android : il ferme ce qui est ouvert, puis revient d'un écran, au lieu de fermer l'app.
//
// L'app tient dans une seule page. Dès qu'un écran ou un volet s'ouvre, on ajoute des entrées d'avance dans l'historique ;
// chaque « Retour » en consomme une, et on ferme ou on quitte l'écran du dessus. À l'Accueil, sans rien d'ouvert, on les
// retire : « Retour » quitte l'app comme avant. Les entrées sont ajoutées après un toucher et d'avance, parce que Chrome
// saute celles qu'une page ajoute seule.
const RESERVE = 8;
const place = () => Number(history.state?.elp) || 0;
const shown = node => Boolean(node) && !node.closest('[hidden], [inert]') && (node.checkVisibility?.({visibilityProperty: true}) ?? node.offsetParent !== null);

// atHome() : l'Accueil est affiché, sans fiche ni page par-dessus. steps : pour chaque écran, une fonction qui rend vrai si
// elle est revenue en arrière. layers : ce qui peut être ouvert par-dessus l'Accueil.
export function mountBack({atHome, steps, layers}) {
  // iPhone et iPad : pas de bouton Retour, et le geste montrerait l'ancien écran en glissant.
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || !history.pushState) return;
  history.scrollRestoration = 'manual';
  // Page rechargée : app.js est déjà en train de retirer les anciennes entrées.
  let at = place(), leaving = at > 0;
  const timers = {true: [], false: []};

  const top = () => [...document.querySelectorAll('dialog[open]')].filter(shown).at(-1);
  const opened = () => Boolean(top()) || [...document.querySelectorAll(layers)].some(shown);

  // touched : l'écran vient d'être touché. Les entrées ne s'ajoutent qu'à ce moment-là (voir plus haut).
  function sync(touched) {
    if (leaving) return;
    if (atHome() && !opened()) {
      if (at > 0) { leaving = true; history.go(-at); }
      return;
    }
    if (!touched) return;
    while (at < RESERVE) history.pushState({elp: ++at}, '');
  }
  const later = touched => {
    for (const timer of timers[touched]) clearTimeout(timer);
    timers[touched] = [60, 450, 900, 1800, 2800, 5000].map(delay => setTimeout(sync, delay, touched));
  };
  const touch = () => later(true);

  // La touche Échap ferme déjà chaque volet de l'app. Un volet a répondu si la page a changé.
  function escape(target) {
    const watch = new MutationObserver(() => {});
    watch.observe(document.documentElement, {subtree: true, childList: true, attributes: true, attributeOldValue: true, characterData: true});
    target.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', code: 'Escape', bubbles: true, cancelable: true, composed: true}));
    const changed = watch.takeRecords().some(record => record.type === 'attributes'
      ? record.target.getAttribute(record.attributeName) !== record.oldValue
      : record.type === 'characterData' || record.addedNodes.length + record.removedNodes.length > 0);
    watch.disconnect();
    return changed;
  }
  function closeLayer() {
    const dialog = top();
    if (dialog) {
      if (dialog.dispatchEvent(new Event('cancel', {cancelable: true}))) dialog.close();
      return true;
    }
    const x = innerWidth / 2;
    const targets = new Set([document.activeElement, ...[.85, .5, .2].map(part => document.elementFromPoint(x, innerHeight * part)), document.body]);
    for (const target of targets) if (target && escape(target)) return true;
    return false;
  }
  function back() {
    if (closeLayer()) return;
    for (const step of steps) if (step(shown)) return;
  }

  addEventListener('popstate', () => {
    const now = place();
    if (leaving) { leaving = false; at = now; later(false); return; }
    const before = at;
    at = now;
    if (now < before) back();
    later(false);
  });
  for (const name of ['click', 'pointerup', 'keyup']) document.addEventListener(name, touch, true);
  sync(false);
}
