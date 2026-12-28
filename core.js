// Shared by every page: talks to the backend, remembers the login and the cart.
(function () {
  'use strict';
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage is full or blocked */ } };
  let token = read('cryptic_token', '');

  async function call(url, init) {
    const headers = { ...init.headers, ...(token ? { authorization: 'Bearer ' + token } : {}) };
    let r;
    try { r = await fetch(url, { method: 'POST', ...init, headers }); } catch { throw new Error('No connection to the server. Check your internet and try again.'); }
    const b = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(b.error || 'The server had a problem. Please try again.'), { status: r.status, body: b });
    return b;
  }

  // The team still opens pages that are hidden for everyone else (theme.js).
  const known = u => { write('cs_boss', u?.role === 'admin' ? 1 : 0); return (Platform.user = u); };
  const Platform = window.Platform = {
    user: null, settings: null, read, write,
    api: (action, body) => call(window.CS_API, { headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, action }) }),
    upload: (file, o) => call(window.CS_API + '?' + new URLSearchParams({ upload: 1, name: file.name, ...o }), { headers: { 'content-type': file.type || 'application/octet-stream' }, body: file }),
    signedIn(r) { token = r.token; write('cryptic_token', token); return known(r.user); },
    async signOut() { if (token) await Platform.api('logout').catch(() => {}); token = ''; localStorage.removeItem('cryptic_token'); known(null); },
    // Returns the logged-in person, or null. A dropped connection keeps the login.
    async me() {
      if (!token) return null;
      try { return known((await Platform.api('me')).user); } catch (e) { if (e.status === 401) await Platform.signOut(); return null; }
    },
    // Puts the live catalog into CS_CATALOG. The built-in copy stays when the server is down.
    async load() {
      const r = await Platform.api('catalog');
      Object.assign(window.CS_CATALOG, r.catalog);
      try { localStorage.setItem('cs_wall', r.settings.wall === false ? 'off' : 'on'); } catch { /* storage is blocked */ }
      if (window.CSHide && CSHide(r.settings.hidden || [])) { if (token && !Platform.user) await Platform.me(); if (CSHide()) location.replace('./'); }
      return (Platform.settings = r.settings);
    },
    cart: { get: () => read('cryptic_cart', []), set: v => write('cryptic_cart', v), add(item) { Platform.cart.set([...Platform.cart.get(), item]); } },
    esc: s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'),
    money: n => (n < 0 ? '−$' : '$') + Math.abs(Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })
  };
})();
