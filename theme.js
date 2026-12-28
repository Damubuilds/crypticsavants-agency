// Runs in <head>, before anything is drawn: light or dark, and the login wall.
(function () {
  'use strict';
  try { if (localStorage.getItem('cs_side') === '1') document.documentElement.classList.add('side-min'); } catch (e) { /* storage is blocked */ } // the narrow side menu, before the first paint
  var root = document.documentElement, get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var now = function () { return root.dataset.theme === 'light' ? 'light' : 'dark'; };
  function set(t) {
    if (root.dataset.theme && t !== root.dataset.theme) { root.classList.add('cs-switch'); setTimeout(function () { root.classList.remove('cs-switch'); }, 60); }
    root.dataset.theme = t;
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) { b.textContent = t === 'light' ? '🌙' : '☀️'; b.title = t === 'light' ? 'Dark mode' : 'Light mode'; b.setAttribute('aria-label', 'Switch to ' + (t === 'light' ? 'dark' : 'light') + ' mode'); });
  }
  window.Theme = { now: now, set: set, button: function (cls) { return '<button type="button" class="' + (cls || '') + '" data-theme-toggle></button>'; }, paint: function () { set(now()); } };
  set(get('cs_theme') === 'light' ? 'light' : 'dark');
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('[data-theme-toggle]')) return;
    set(now() === 'light' ? 'dark' : 'light'); try { localStorage.setItem('cs_theme', now()); } catch (x) { /* storage is blocked */ }
  });
  window.addEventListener('storage', function (e) { if (e.key === 'cs_theme') set(e.newValue === 'light' ? 'light' : 'dark'); });
  document.addEventListener('DOMContentLoaded', function () { set(now()); });

  // The opening screen, its confetti and the AI question belong to the first page of a visit, not to every page.
  try { if (sessionStorage.getItem('cs_seen')) { root.classList.add('cs-seen'); setTimeout(function () { var c = document.getElementById('confettiContainer'); if (c) c.textContent = ''; root.classList.remove('cs-seen'); }, 4700); } sessionStorage.setItem('cs_seen', '1'); } catch (e) { /* storage is blocked */ }

  // Pages the admin has hidden: their links disappear everywhere, and only the team still opens them.
  // shortcut: the browser hides them, the server keeps answering; refuse the actions in api.js too if a hidden page must be locked.
  var hidden = function () { try { return JSON.parse(get('cs_hidden')) || []; } catch (e) { return []; } }, client = function () { try { return !!JSON.parse(get('cs_brand')).space; } catch (e) { return false; } };
  window.CSHide = function (list) {
    if (list) try { localStorage.setItem('cs_hidden', JSON.stringify(list)); } catch (e) { /* storage is blocked */ } else list = hidden();
    var css = document.getElementById('csHide') || root.firstElementChild.appendChild(Object.assign(document.createElement('style'), { id: 'csHide' })), brand = client();
    css.textContent = list.map(function (k) { return ['', '.html'].map(function (x) { return 'a[href="' + k + x + '"],a[href="./' + k + x + '"],a[href$="/' + k + x + '"],a[href^="' + k + x + '?"],a[href^="' + k + x + '#"]'; }).join(','); }).join(',') + (list.length ? '{display:none!important}' : '');
    // A group in the side menu leads to its first page that is left, and goes when none is.
    document.querySelectorAll('.cs-item').forEach(function (d) { var key = function (a) { return a.getAttribute('href').replace(/^\.?\/|\.html$/g, ''); }, left = [].filter.call(d.querySelectorAll('.cs-subs a'), function (a) { return list.indexOf(key(a)) < 0; }), top = d.querySelector('a'); d.hidden = !left.length; if (left.length && list.indexOf(key(top)) > -1) top.setAttribute('href', left[0].getAttribute('href')); });
    var path = location.pathname.replace(/\/studio\.html$/, '') + (/\/studio\.html$/.test(location.pathname) ? new URLSearchParams(location.search).get('p') || '' : ''), here = list.some(function (k) { return new RegExp('/' + k.split('/')[0] + '(\\.html)?(/|$)').test(path); });
    return here && !(brand && /\/os(\.html)?$/.test(path)) && get('cs_boss') !== '1'; // clients of an agency keep the workspace they were invited to
  };
  if (window.CSHide()) return location.replace((document.querySelector('base') || {}).href || './');

  // The admin can switch the login wall off; the last known answer is kept so nobody sees it flash.
  // shortcut: this hides the pages, the server checks orders; move the catalog behind the login too if its prices must stay secret.
  var page = document.currentScript.dataset.wall;
  if (!page || get('cryptic_token') || (page !== 'login' && get('cs_wall') === 'off')) return;
  if (page === 'app') return root.classList.add('cs-wall');
  // The client of an agency goes to the login page of that agency.
  try { var own = JSON.parse(get('cs_brand')); if (own && own.space && /\/os(\.html)?$/.test(location.pathname)) return location.replace('join.html?c=' + encodeURIComponent(own.space)); } catch (e) { /* not a client */ }
  try { sessionStorage.setItem('cs_next', location.pathname.split('/').pop() + location.search); } catch (e) { /* they land on the main page instead */ }
  location.replace('./');
})();
