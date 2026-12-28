// Line icons for every menu of the platform: Icon('bag').
(function () {
  'use strict';
  var P = {
    mic: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zM6 11v1a6 6 0 0 0 12 0v-1M12 18v3',
    home: 'M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', box: 'm12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
    target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01', filter: 'M4 6h16M7 12h10M10 18h4', bot: 'M12 4v4M6 8h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM9 13v1M15 13v1M2 12v3M22 12v3',
    chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', tools: 'M14.5 6.5a4 4 0 0 0-5.3 5L4 16.7 7.3 20l5.2-5.2a4 4 0 0 0 5-5.3L15 12l-3-3z', spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15v4M17 17h4M5 4v3M3.500 5.500h3',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c.6-4 3.800-6 8-6s7.400 2 8 6', users: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c.5-3.600 3-5.500 6.500-5.500s6 1.900 6.500 5.500M16 4.500a3.500 3.500 0 0 1 0 6.200M18 14.800c2 .8 3.200 2.600 3.500 5.200', bag: 'M6 8h12l1 12H5zM9 10V7a3 3 0 0 1 6 0v3',
    phone: 'M6 3h3l2 5-2.500 1.800a12 12 0 0 0 5.700 5.700L16 13l5 2v3a3 3 0 0 1-3 3C10 21 3 14 3 6a3 3 0 0 1 3-3z', chat: 'M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', bolt: 'M13 3 5 13h6l-1 8 8-10h-6z', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5',
    menu: 'M4 7h16M4 12h16M4 17h16', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6 6 18', check: 'm5 12 5 5 9-10', back: 'M15 5l-7 7 7 7', next: 'm9 5 7 7-7 7', down: 'm6 9 6 6 6-6', file: 'M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h5', folder: 'M3 6h6l2 2h10v11H3z', plug: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4',
    send: 'M4 12 20 4l-5 16-4-7z', settings: 'M4 7h10M18 7h2M16 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM4 17h2M10 17h10M8 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', book: 'M5 4h13v16H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h11M9 8h5', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    clip: 'm20 11-8.500 8.500a5 5 0 0 1-7-7L13 4a3.400 3.400 0 0 1 5 5l-8.500 8.400a1.700 1.700 0 0 1-2.500-2.400L15 7', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', key: 'M8 19a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM11 12l8-8M16 7l3 3', store: 'M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM10 20v-5h4v5', palette: 'M12 3a9 9 0 0 0 0 18c1.500 0 2-1 1.600-2.200-.5-1.500.4-2.800 2-2.800H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10zM7.500 12h.01M9.500 8h.01M14 7.500h.01',
    mail: 'M3 6h18v12H3zM3 7l9 6 9-6', card: 'M3 6h18v12H3zM3 10h18M7 15h3', table: 'M4 5h16v14H4zM4 10h16M4 14.500h16M10 5v14', flow: 'M4 5h6v5H4zM14 14h6v5h-6zM10 7.500h5a2 2 0 0 1 2 2V14', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', copy: 'M9 9h11v11H9zM15 9V4H4v11h5', link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'
  };
  window.Icon = function (n, cls) { return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (P[n] || P.spark) + '"/></svg>'; };
  var ROWS = [['home', './', 'grid', 'Marketplace'], ['campaigns', './#campaigns', 'target', 'Campaigns'], ['agents', 'agents.html', 'bot', 'Agent teams'], ['data', 'data-library.html', 'chart', 'Prospect data'], ['godz', 'automation-godz.html', 'bolt', 'Automation Godz'], ['studio', 'studio.html', 'tools', 'Studio'], ['os', 'os.html', 'spark', 'Business OS']];
  // Pages inside a row: the arrow opens them, and on the narrow menu they show beside the icon.
  var SUBS = {
    agents: [['agents.html', 'Ready-made teams'], ['agent-builder.html', 'Build your own team'], ['team-studio.html', 'Executive teams']],
    data: [['data-library.html', 'Mastermind data'], ['lead-engine.html', 'Lead Engine'], ['data.html', 'Order a list']],
    studio: [['build-a-biz.html', 'Build a Biz'], ['campaign-builder.html', '360 Programs'], ['agency/brand', 'Brand'], ['client-portal.html', 'Client Portal'], ['meetings/overview', 'Meetings'], ['inbox.html', 'Inbox'], ['mail.html', 'Bulk email']]
  };
  var doc = document, root = doc.documentElement, page = function (u) { return new URL(u, doc.baseURI).pathname.replace(/\.html$/, '').replace(/\/(meetings)\/.*/, '/$1'); };
  var here = function (u) { return page(u) === page(location.href); };
  // The rows of the side menu. "now" is the page people are on, "only" and "without" pick rows, "more" is added at the end.
  window.CSNav = function (now, only, without, more) {
    // A page that has its own line under another row marks that row, not the one of the frame it runs in.
    var under = ROWS.filter(function (r) { return (SUBS[r[0]] || []).some(function (s) { return here(s[0]); }); })[0]; if (under) now = under[0];
    return '<nav class="cs-nav" aria-label="' + (only ? 'Marketplace' : 'Pages') + '">' + ROWS.filter(function (r) { return (!only || only.indexOf(r[0]) > -1) && (!without || without.indexOf(r[0]) < 0); }).map(function (r) {
      var subs = SUBS[r[0]] || [], open = r[0] === now, a = '<a href="' + r[1] + '"' + (open ? ' aria-current="page"' : '') + '>' + Icon(r[2]) + '<span>' + r[3] + '</span></a>';
      return subs.length ? '<div class="cs-item' + (open ? ' open' : '') + '">' + a + '<button type="button" class="cs-more" aria-expanded="' + open + '" aria-label="Pages in ' + r[3] + '">' + Icon('down') + '</button><div class="cs-subs">' + subs.map(function (s) { return '<a href="' + s[0] + '"' + (here(s[0]) ? ' class="on" aria-current="page"' : '') + '>' + s[1] + '</a>'; }).join('') + '</div></div>' : a;
    }).join('') + (more || '') + '</nav>';
  };
  // A page inside the Studio changes the address without loading again.
  window.CSNavMark = function () { doc.querySelectorAll('.cs-subs a').forEach(function (a) { var on = here(a.href); a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    var on = doc.querySelector('.cs-subs a.on'), item = on && on.closest('.cs-item'); if (item) doc.querySelectorAll('.cs-item>a').forEach(function (a) { if (a.parentNode === item) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); };

  // ---- the menu gets narrow and wide; the choice stays ----
  var wide = matchMedia('(min-width:1025px)');
  function min(on, keep) {
    root.classList.toggle('side-min', on); if (keep) try { localStorage.setItem('cs_side', on ? '1' : '0'); } catch (e) { /* storage is blocked */ }
    doc.querySelectorAll('.cs-fold').forEach(function (b) { b.setAttribute('aria-expanded', !on); b.setAttribute('aria-label', on ? 'Open the menu' : 'Make the menu narrow'); }); tip();
  }
  // "side" gets the button at its foot. "rest" names what the narrow menu leaves out, with an icon that brings it back.
  window.CSSide = function (side, rest) {
    if (window.CSHide) CSHide();
    if (rest) side.querySelector('.cs-nav').insertAdjacentHTML('beforeend', '<button type="button" class="cs-rest">' + Icon('filter') + '<span>' + rest + '</span></button>');
    side.insertAdjacentHTML('beforeend', '<div class="cs-foot"><button type="button" class="cs-fold">' + Icon('back') + '<span class="w">Collapse menu</span></button><button type="button" class="cs-shut">' + Icon('close') + '<span>Close menu</span></button></div>');
    var saved; try { saved = localStorage.getItem('cs_side'); } catch (e) { /* storage is blocked */ }
    min(saved ? saved === '1' : doc.body.classList.contains('studio') || innerWidth < 1240);
    side.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.className === 'cs-fold') min(!root.classList.contains('side-min'), true);
      else if (b.className === 'cs-rest') min(false, true);
      else if (b.className === 'cs-shut') { side.classList.remove('mobile-open'); doc.body.classList.remove('menu-open'); var m = doc.querySelector('.bar .menu,#csMobBtn'); if (m) { m.setAttribute('aria-expanded', false); m.focus(); } }
      else if (b.className === 'cs-more') b.setAttribute('aria-expanded', b.parentNode.classList.toggle('open'));
    });
    ['mouseover', 'focusin'].forEach(function (n) { side.addEventListener(n, function (e) { tip(e.target.closest('.cs-item,.cs-nav>a,.cs-nav>button,.cs-foot button,.sidebar-360-btn,.member,.fresh')); }); });
    side.addEventListener('mouseleave', away); side.addEventListener('scroll', function () { tip(); }, true);
  };
  // ---- the card beside an icon of the narrow menu ----
  var card, from, wait;
  function away() { clearTimeout(wait); wait = setTimeout(function () { if (!card || !card.matches(':hover')) tip(); }, 180); }
  function tip(row) {
    clearTimeout(wait); if (row && row === from) return; from = row || null; if (card) { card.remove(); card = null; }
    if (!row || !wide.matches || !root.classList.contains('side-min')) return;
    var t = row.querySelector('a>span,:scope>span:not(.s360-icon,.s360-badge,.ico)'), subs = row.querySelector('.cs-subs'), r = row.getBoundingClientRect(); if (!t) return;
    card = doc.createElement('div'); card.className = 'cs-tip' + (subs ? ' more' : ''); card.innerHTML = '<b></b>' + (subs ? subs.innerHTML : ''); card.firstChild.textContent = row.closest('.cs-foot') ? 'Open menu' : t.textContent;
    if (!subs) card.setAttribute('aria-hidden', 'true'); doc.body.appendChild(card); card.style.left = r.right + 8 + 'px'; card.style.top = Math.max(8, Math.min(subs ? r.top : r.top + (r.height - card.offsetHeight) / 2, innerHeight - card.offsetHeight - 8)) + 'px';
    card.addEventListener('mouseleave', away);
  }
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') tip();
    if (e.key === 'ArrowRight' && card && from && from.contains(doc.activeElement) && card.querySelector('a')) { e.preventDefault(); card.querySelector('a').focus(); }
    if (e.key === 'ArrowLeft' && card && card.contains(doc.activeElement)) { e.preventDefault(); from.querySelector('a').focus(); }
  });
  doc.addEventListener('focusin', function (e) { if (card && !card.contains(e.target) && !(from && from.contains(e.target))) tip(); });
})();
