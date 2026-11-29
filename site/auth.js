(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const dialog = $('auth-dialog'), form = $('auth-form'), account = $('account-btn');
  const username = $('auth-username'), password = $('auth-password'), confirm = $('auth-confirm');
  const error = $('auth-error');
  let mode = 'signin', user = null, pending = Promise.resolve();
  // Everything saved per account; "progress" and the rest of the browser's own work are
  // copied up when an account is new (see below).
  const KEYS = ['progress', 'drafts', 'project', 'notes', 'bookmarks', 'srs', 'activity'];
  const MIGRATE = KEYS.filter(k => k !== 'project');
  window.pracStoragePrefix = 'pj:';
  function accountPrefix(name) { return 'pj:user:' + name.toLowerCase() + ':'; }
  function saveRemote(key, value) {
    if (!user) return Promise.resolve();
    const body = JSON.stringify({ value });
    const write = () => api('data/' + key, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body, keepalive: body.length < 60000 });
    pending = pending.then(write, write).catch(() => {
      alert('Could not save your progress to your account. Check your connection and try again.');
    });
    return pending;
  }
  window.pracSave = saveRemote;
  function loadApp() {
    const script = document.createElement('script'); script.src = 'app.js?v=20261129'; document.body.appendChild(script);
  }
  function setMode(next) {
    mode = next;
    const signup = mode === 'signup';
    $('auth-title').textContent = $('auth-submit').textContent = signup ? 'Sign up' : 'Sign in';
    $('auth-intro').textContent = signup ? 'Create your prac account.' : 'Welcome back to prac.';
    $('auth-confirm-wrap').hidden = !signup;
    confirm.required = signup;
    password.autocomplete = signup ? 'new-password' : 'current-password';
    $('auth-switch').textContent = signup ? 'Already have an account? Sign in' : 'Need an account? Sign up';
    error.hidden = true;
    password.value = confirm.value = '';
  }
  function setUser(name) { user = name; window.pracUser = name || null; account.innerHTML = ''; if (name) { const n = document.createElement('span'); n.textContent = name; const a = document.createElement('span'); a.className = 'acct-action'; a.textContent = ' · Sign out'; account.append(n, a); account.setAttribute('aria-label', `Sign out (${name})`); account.title = 'Sign out'; } else { account.textContent = 'Sign in'; account.removeAttribute('aria-label'); account.removeAttribute('title'); } }
  // Lets the app open the dialog, e.g. from a project step's sign-in prompt.
  window.pracSignIn = next => { form.reset(); setMode(next === 'signup' ? 'signup' : 'signin'); dialog.showModal(); username.focus(); };
  async function api(path, options) {
    const response = await fetch('/api/' + path, options);
    const data = await response.json();
    if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Something went wrong. Please try again.');
    return data;
  }
  const post = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  account.addEventListener('click', async () => {
    if (user) {
      try { await new Promise(resolve => setTimeout(resolve, 500)); await pending; await api('signout', post({})); location.reload(); }
      catch (_) { alert('Could not sign out. Please try again.'); }
    } else window.pracSignIn('signin');
  });
  $('auth-cancel').addEventListener('click', () => dialog.close());
  $('auth-switch').addEventListener('click', () => setMode(mode === 'signin' ? 'signup' : 'signin'));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    error.hidden = true;
    if (mode === 'signup' && password.value !== confirm.value) {
      error.textContent = 'Passwords do not match.'; error.hidden = false; return;
    }
    $('auth-submit').disabled = true;
    try {
      const data = await api(mode, post({ username: username.value, password: password.value, confirmPassword: confirm.value }));
      setUser(data.username);
      if (mode === 'signup') {
        for (const key of MIGRATE) {
          const saved = localStorage.getItem('pj:' + key);
          if (saved) await saveRemote(key, JSON.parse(saved));
        }
      }
      location.reload();
    } catch (e) { error.textContent = e.message || 'Could not connect. Please try again.'; error.hidden = false; }
    finally { $('auth-submit').disabled = false; }
  });
  (async () => {
    try {
      const session = await api('session');
      setUser(session.username);
      if (session.username) {
        window.pracStoragePrefix = accountPrefix(session.username);
        const data = await api('data');
        // Migrate existing browser work when an account has not saved anything yet.
        if (data.progress === undefined && data.drafts === undefined) {
          for (const key of MIGRATE) {
            const saved = localStorage.getItem('pj:' + key);
            if (saved) { data[key] = JSON.parse(saved); await saveRemote(key, data[key]); }
          }
        }
        // Study data added later (notes, review cards…) is copied up once per key for existing accounts.
        for (const key of ['notes', 'bookmarks', 'srs', 'activity']) {
          if (data[key] !== undefined) continue;
          const saved = localStorage.getItem('pj:' + key);
          if (saved) { data[key] = JSON.parse(saved); await saveRemote(key, data[key]); }
        }
        for (const key of KEYS) {
          if (data[key] !== undefined) localStorage.setItem(window.pracStoragePrefix + key, JSON.stringify(data[key]));
          else localStorage.removeItem(window.pracStoragePrefix + key);
        }
      }
    } catch (_) { alert('Could not load account progress. Please check your connection and reload.'); }
    loadApp();
  })();
})();
