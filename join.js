// The login page of an agency's client: only the name, logo and colour of the agency.
(async function () {
  'use strict';
  const q = new URLSearchParams(location.search), space = q.get('c'), key = q.get('k') || '', { api, esc, write } = Platform, $ = id => document.getElementById(id); let d, mode;
  const enter = async () => { if (key && d.invited) await api('osJoin', { key }); write('cs_space', space); write('cs_brand', { ...d.brand, space }); location.replace('os.html'); };
  try { d = await api('osDoor', { space, key }); } catch (e) { $('page').innerHTML = '<h1>This page is not available</h1><p>' + esc(e.message) + '</p>'; return; }
  const n = parseInt(d.brand.accent.slice(1), 16), light = [n >> 16, n >> 8 & 255, n & 255].map(v => ((v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0) > .3;
  document.documentElement.style.setProperty('--a', d.brand.accent); document.documentElement.style.setProperty('--on', light ? '#17171c' : '#fff'); document.title = d.brand.name;
  await Platform.me(); if (Platform.user && d.inside) return enter();
  mode = d.invited ? 'signup' : 'login';
  const WORDS = { signup: ['Welcome to ' + d.brand.name, 'Make your login for ' + d.name + '.', 'Create login', 'I already have a login', 'login'], login: ['Log in to ' + d.brand.name, d.invited ? 'Then you can open ' + d.name + '.' : 'Open the workspace of ' + d.name + '.', 'Log in', d.invited ? 'I am new here' : '', 'signup'] };
  function draw() {
    const w = WORDS[mode], f = (k, t, type, more) => '<label>' + t + '<input name="' + k + '" type="' + type + '" required ' + more + '></label>', u = Platform.user;
    $('page').innerHTML = (d.brand.logo ? '<img src="' + esc(d.brand.logo) + '" alt="' + esc(d.brand.name) + '">' : '') + '<h1>' + esc(w[0]) + '</h1><p>' + esc(w[1]) + '</p>'
      + (u && d.invited ? '<form><p>You are logged in as ' + esc(u.email) + '.</p><p class="err" role="alert"></p><button>Open the workspace</button></form><button type="button" class="link" id="out">Use another login</button>'
        : '<form>' + (mode === 'signup' ? f('name', 'Your name', 'text', 'autocomplete="name" maxlength="100"') : '') + f('email', 'Email', 'email', 'autocomplete="email" value="' + esc(d.email) + '"') + f('password', 'Password', 'password', 'autocomplete="' + (mode === 'signup' ? 'new-password" minlength="8' : 'current-password') + '"') + '<p class="err" role="alert"></p><button>' + w[2] + '</button></form>' + (w[3] ? '<button type="button" class="link" id="other">' + w[3] + '</button>' : ''));
    if ($('other')) $('other').onclick = () => { mode = w[4]; draw(); }; if ($('out')) $('out').onclick = async () => { await Platform.signOut(); draw(); };
    document.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const b = e.submitter, err = document.querySelector('.err'); b.disabled = true; err.textContent = '';
      try {
        if (!Platform.user) { Platform.signedIn(await api(mode, Object.fromEntries(new FormData(e.target)))); if (!d.invited) d.inside = (await api('osDoor', { space })).inside; }
        if (d.invited || d.inside) await enter(); else { await Platform.signOut(); throw new Error('This login has no access here. Ask ' + d.brand.name + ' for an invitation.'); }
      } catch (x) { err.textContent = x.message; b.disabled = false; }
    };
  }
  draw();
})();
