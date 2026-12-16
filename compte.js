const compteLecture = (() => {
  const url = 'https://onbizlpuzybodnmdtacx.supabase.co';
  const key = 'sb_publishable_TsYbLk6rT_NxbGM4kXPGLw_UM1_oldZ';
  const storageKey = 'entre-les-pages-auth';
  // Compte de la bibliothèque rangée sur l'appareil (empreinte gardée par la synchro) et dernier compte ouvert ici.
  const libraryKey = 'entre-les-pages-library-account';
  const lastUserKey = 'entre-les-pages-last-user';
  // Un serveur qui refuse (forfait dépassé, panne, trop de demandes) n'est pas une déconnexion.
  // Ces réponses sont traitées comme une coupure de réseau : l'appareil garde la session et réessaie plus tard,
  // au lieu de l'effacer et de renvoyer vers la page de connexion.
  const serverBusy = status => status === 402 || status === 408 || status === 425 || status === 429 || status >= 500;
  async function authFetch(...args) {
    const response = await fetch(...args);
    if (serverBusy(response.status)) throw new TypeError('Le serveur ne répond pas pour l’instant (' + response.status + ').');
    return response;
  }
  const client = supabase.createClient(url, key, {auth: {storageKey, detectSessionInUrl: false}, global: {fetch: authFetch}});
  let owner;
  // Lecture sans connexion : la bibliothèque de l'appareil, sans aucune demande au serveur.
  let deviceOnly = false;
  const {auth} = client;

  const read = name => { try { return localStorage.getItem(name); } catch { return null; } };
  const write = (name, value) => {
    try { if (value) localStorage.setItem(name, value); else localStorage.removeItem(name); } catch { /* Stockage local refusé par le navigateur. */ }
  };
  // Session encore rangée sur l'appareil, même quand le serveur n'a pas pu la renouveler.
  function storedUser() {
    try {
      const value = JSON.parse(read(storageKey) || 'null');
      return typeof value?.user?.id === 'string' && value.refresh_token ? value.user.id : null;
    } catch { return null; }
  }
  // Le dernier compte ouvert ici, si la bibliothèque de l'appareil est bien la sienne.
  async function deviceReader() {
    const user = read(lastUserKey);
    const library = read(libraryKey);
    if (!user || !/^[a-f\d]{64}$/.test(library ?? '') || !crypto.subtle) return null;
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(user));
    const hash = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
    return hash === library ? user : null;
  }
  const unavailable = () => Object.assign(new Error('Le serveur de l’app ne répond pas pour l’instant.'), {status: 503, unavailable: true});

  async function token() {
    if (deviceOnly) throw unavailable();
    const {data, error} = await auth.getSession();
    const session = data.session;
    if (!error && session && owner && session.user.id === owner) return session.access_token;
    // La session est toujours sur l'appareil : c'est le serveur ou le réseau qui manque, pas le compte.
    if (owner && storedUser() === owner) throw unavailable();
    throw Object.assign(new Error('Reconnecte-toi pour ouvrir ta bibliothèque.'), {status: 401});
  }

  // An in-flight operation always belongs to the account that opened this page.
  const db = supabase.createClient(url, key, {accessToken: token});
  const accountScreen = document.querySelector('#elp-connexion');
  const libraryScreen = document.querySelector('#app-lecture');
  const form = accountScreen.querySelector('form');
  const field = name => form.elements.namedItem(name);
  const alternate = form.querySelector('[data-switch]');
  const message = form.querySelector('[data-auth-error]');
  const title = accountScreen.querySelector('h1');
  const offlineEntry = form.querySelector('[data-offline-entry]');
  let signup = true;
  function setMode(next) {
    signup = next;
    title.textContent = signup ? 'Créer ton compte' : 'Se connecter';
    field('confirmation').closest('[data-confirm-password]').hidden = !signup;
    field('confirmation').disabled = !signup;
    field('password').minLength = signup ? 8 : 1;
    field('password').autocomplete = signup ? 'new-password' : 'current-password';
    form.querySelector('[data-minimum]').hidden = !signup;
    form.querySelector('[data-submit-text]').textContent = signup ? 'Créer mon compte' : 'Se connecter';
    form.querySelector('[data-switch-lead]').textContent = signup ? 'Déjà un compte ?' : 'Première visite ?';
    alternate.textContent = signup ? 'Se connecter' : 'Créer un compte';
    message.hidden = true;
    field('password').value = field('confirmation').value = '';
  }
  const showMessage = text => {message.textContent = text; message.hidden = false;};
  alternate.addEventListener('click', () => setMode(!signup));
  form.querySelector('[data-visibility]').addEventListener('click', event => {
    const visible = field('password').type === 'password';
    field('password').type = visible ? 'text' : 'password';
    event.currentTarget.setAttribute('aria-pressed', String(visible));
    event.currentTarget.setAttribute('aria-label', visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const credentials = {email: field('email').value.trim(), password: field('password').value};
    if (signup && credentials.password !== field('confirmation').value) return showMessage('Les deux mots de passe doivent être identiques.');
    const button = form.querySelector('[data-submit]');
    button.disabled = alternate.disabled = true;
    message.hidden = true;
    try {
      const {data, error} = signup ? await auth.signUp(credentials) : await auth.signInWithPassword(credentials);
      if (error) {
        const feedback = {invalid_credentials:'Adresse e-mail ou mot de passe incorrect.', email_not_confirmed:'Confirme ton adresse depuis le lien reçu, puis connecte-toi.', over_email_send_rate_limit:'Trop de demandes. Réessaie un peu plus tard.', weak_password:'Choisis un mot de passe plus long et difficile à deviner.'};
        // Serveur injoignable ou qui refuse : ni l'adresse ni le mot de passe ne sont en cause.
        const down = error.name === 'AuthRetryableFetchError' || error.status === 0;
        showMessage(feedback[error.code] || (down
          ? (navigator.onLine ? 'Le serveur de l’app ne répond pas pour l’instant. Ton mot de passe n’y est pour rien : réessaie un peu plus tard.' : 'Pas de connexion Internet. Réessaie quand le réseau revient.')
          : 'Connexion impossible. Vérifie ton adresse et réessaie.'));
      } else if (!data.session) {
        setMode(false);
        showMessage('Si cette adresse vient d’être inscrite, ouvre le lien de confirmation reçu puis connecte-toi.');
      } else form.reset();
    } catch { showMessage('Impossible de joindre le serveur de l’app. Vérifie ta connexion.'); }
    finally {button.disabled = alternate.disabled = false;}
  });

  let openLibraryOnce;
  function openAs(id, offline = false) {
    owner = id;
    deviceOnly = offline;
    if (!offline) write(lastUserKey, id);
    accountScreen.hidden = true;
    libraryScreen.hidden = false;
    setTimeout(async () => {
      await openLibraryOnce();
      libraryScreen.removeAttribute('data-starting');
    }, 0);
  }
  // Page de connexion : « Se connecter » d'abord quand cet appareil a déjà une bibliothèque,
  // avec un lien pour la lire sans connexion.
  async function showAccount() {
    accountScreen.hidden = false;
    const reader = await deviceReader().catch(() => null);
    if (reader) setMode(false);
    if (offlineEntry) offlineEntry.hidden = !reader;
  }
  offlineEntry?.querySelector('button')?.addEventListener('click', async () => {
    const reader = await deviceReader().catch(() => null);
    if (reader && !owner) openAs(reader, true);
  });

  async function start(openLibrary) {
    openLibraryOnce = openLibrary;
    const adapt = () => {
      accountScreen.dataset.format = matchMedia('(min-width: 650px)').matches ? 'tablet' : 'phone';
      accountScreen.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    };
    adapt();
    addEventListener('resize', adapt);
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', adapt);
    setMode(true);
    window.lucide?.createIcons();
    // Session déjà sur l'appareil : la bibliothèque s'ouvre tout de suite, sans attendre le serveur,
    // qui peut mettre jusqu'à 30 secondes à répondre quand il est en difficulté (ou ne pas répondre du tout).
    const kept = storedUser();
    if (kept) openAs(kept);
    auth.onAuthStateChange((event, session) => {
      const id = session?.user?.id;
      if (id) {
        if (owner && owner !== id) {
          libraryScreen.hidden = true;
          location.reload();
        } else if (!owner) openAs(id);
        // Session renouvelée (par exemple quand le serveur revient) : la synchro reprend tout de suite.
        else if (event === 'TOKEN_REFRESHED') window.dispatchEvent(new Event('elp:session-renouvelee'));
        return;
      }
      // Aucune session utilisable pour l'instant.
      const kept = storedUser();
      if (owner) {
        // Effacée pour de bon (déconnexion, session refusée par le serveur) : retour à la page de connexion.
        // Si elle est toujours sur l'appareil, c'est le réseau ou le serveur qui manque : l'app continue sans connexion.
        if (!deviceOnly && kept !== owner) {
          libraryScreen.hidden = true;
          location.reload();
        }
        return;
      }
      // Ouverture sans réseau, ou serveur indisponible : la session est gardée, la bibliothèque de l'appareil s'ouvre.
      if (kept) openAs(kept);
      else void showAccount();
    });
  }
  async function logout() {
    libraryScreen.hidden = true;
    try { await auth.signOut({scope:'local'}); }
    finally {
      localStorage.removeItem(storageKey);
      write(lastUserKey, null);
      location.reload();
    }
  }
  // Lecture sans connexion : retour à la page de connexion, sans rien effacer de l'appareil.
  function signIn() {
    libraryScreen.hidden = true;
    location.reload();
  }
  // Réglages · Compte : l'adresse e-mail et la date de création du compte, lues dans la session de l'appareil.
  async function user() {
    if (deviceOnly) return null;
    const {data} = await auth.getSession();
    return data.session?.user ?? null;
  }
  return {db, start, logout, signIn, user, get owner() {return owner;}, get deviceOnly() {return deviceOnly;}};
})();
