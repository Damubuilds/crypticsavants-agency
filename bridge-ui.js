// Part 5: menus, Take Action, floating card pictures, the phone bar, and an own address for every page.
(function () {
  'use strict';
  var B = Bridge, $ = B.$, all = B.all, after = B.after, doc = document;

  // ---- line icons in every menu ----
  var EMO = { '🎯': 'target', '👜': 'bag', '🛒': 'bag', '✨': 'spark', '🤖': 'bot', '💬': 'chat', '📞': 'phone', '👤': 'user', '🔑': 'key', '⚡': 'bolt', '💾': 'folder', '📦': 'box', '🔧': 'tools', '⚙️': 'settings', '🌐': 'globe', '📊': 'chart', '🔌': 'plug', '📢': 'mail', '🚀': 'send', '💥': 'palette', '🎓': 'book' };
  all('.sticky-top-nav :is(.nab-icon,.btn-icon),.s360-icon,.cfn-icon,.floating-cart .save-solution-btn,.top-pull-card-icon').forEach(function (e) { var n = EMO[e.textContent.trim()]; if (n) e.innerHTML = Icon(n); });
  all('.bottom-banner .icon').forEach(function (e) { var n = { '💬': 'chat', '👤': 'user', '🎯': 'target', '⚡': 'bolt', '+': 'plus', '📅': 'clock', '🤝': 'users', '✉️': 'mail', '💼': 'link' }[e.textContent.trim()]; if (n) e.innerHTML = Icon(n); });
  all('.fsp-btn,.floating-cart .cart-btn').forEach(function (b) { var t = b.firstChild; if (t && t.nodeType === 3) { var n = EMO[t.textContent.trim()]; if (n) t.replaceWith(doc.createRange().createContextualFragment(Icon(n))); } b.setAttribute('aria-label', b.dataset.title || 'Shopping bag'); });
  all('.sticky-top-nav button:not([aria-label])').forEach(function (b) { if (b.title) b.setAttribute('aria-label', b.title); else if (/showLogin/.test(b.getAttribute('onclick'))) b.setAttribute('aria-label', b.title = 'Log in'); else if (/showMessages/.test(b.getAttribute('onclick'))) b.setAttribute('aria-label', b.title = 'Messages'); else if (/showAccount/.test(b.getAttribute('onclick'))) b.setAttribute('aria-label', b.title = 'Account'); });
  doc.querySelector('.s360-icon').innerHTML = Icon('flow');
  $('csMobBtn').innerHTML = Icon('menu'); $('csMobBtn').setAttribute('aria-label', 'Menu');
  all('.nav-search-input').forEach(function (i) { i.placeholder = 'Search solutions'; i.setAttribute('aria-label', 'Search solutions'); });
  // Words in capitals inside the category row are written the normal way.
  all('.cfn-btn').forEach(function (b) { b.childNodes.forEach(function (n) { if (n.nodeType === 3 && n.textContent.trim()) n.textContent = ({ 'SUPREME AI': 'Supreme AI', 'WEB & DIGITAL': 'Web & digital', 'BRANDZ': 'Brandz' })[n.textContent.trim()] || n.textContent.trim()[0] + n.textContent.trim().slice(1).toLowerCase(); }); });
  // The row V6 showed after scrolling had four choices the normal row did not have.
  var first = doc.querySelector('.cat-filter-inner>.cfn-btn');
  if (first) { first.outerHTML = '<div class="cfn-dropdown">' + first.outerHTML + '<div class="cfn-menu">' + [['all', 'grid', 'All solutions'], ['popular', 'spark', 'Popular'], ['new', 'plus', 'New'], ['campaigns', 'target', 'Campaigns']].map(function (x) { return '<a href="javascript:void(0)" class="cfn-menu-item" onclick="' + (x[0] === 'campaigns' ? 'switchListingView(\'campaigns\')' : 'filterByCategory(\'' + x[0] + '\')') + '"><span class="mi">' + Icon(x[1]) + '</span>' + x[2] + '</a>'; }).join('') + '</div></div>'; }
  // A tap opens a list and closes it again after a choice.
  doc.addEventListener('click', function (e) { var i = e.target.closest('.cfn-menu-item'); if (i && doc.activeElement) doc.activeElement.blur(); });
  doc.querySelector('.sidebar-360-wrap').insertAdjacentHTML('afterbegin', CSNav('home', ['home', 'campaigns']));
  // The first two rows switch the list on this page instead of loading it again.
  all('.sidebar-360-wrap .cs-nav')[0].addEventListener('click', function (e) { var a = e.target.closest('a'); if (!a) return; e.preventDefault(); $('sidebar').classList.remove('mobile-open'); goHome(); switchListingView(/campaigns/.test(a.href) ? 'campaigns' : 'solutions'); });
  after('switchListingView', function (v) { all('.sidebar-360-wrap .cs-nav')[0].querySelectorAll('a').forEach(function (a, i) { a.toggleAttribute('aria-current', i === (v === 'campaigns' ? 1 : 0)); }); });

  // ---- Take Action ----
  var wrap = $('topPullWrapper'), cover = $('pullOverlay'), back = null;
  var ABOUT = ['Compare every single solution', 'Ready-made packages of solutions', 'Mix solutions into one campaign', 'Three questions, then a match', 'Pick a day and time', 'Orders, files and messages'];
  var RUN = [function () { goHome(); switchListingView('solutions'); }, function () { goHome(); switchListingView('campaigns'); }];
  doc.querySelector('.top-pull-title').textContent = 'What do you want to do?';
  all('.top-pull-card').forEach(function (c, i) {
    var b = doc.createElement('button'), run = c.getAttribute('onclick'); b.type = 'button'; b.className = c.className; b.innerHTML = c.innerHTML + '<small>' + ABOUT[i] + '</small>';
    if (RUN[i]) b.onclick = function () { closePullTab(); RUN[i](); $('serviceGrid').scrollIntoView({ block: 'start' }); window.scrollBy(0, -130); }; else b.setAttribute('onclick', run);
    c.replaceWith(b);
  });
  wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-label', 'Take action');
  // V6 opened this above the visible page and closed it on every scroll near the top.
  var isOpen = false;
  function show(on) { isOpen = on; wrap.classList.toggle('open', on); cover.classList.toggle('active', on); all('.take-action-btn,.cs-tabs .go').forEach(function (b) { b.setAttribute('aria-expanded', on); }); }
  window.togglePullTab = function () { if (isOpen) return closePullTab(); back = doc.activeElement; show(true); wrap.querySelector('button').focus({ preventScroll: true }); };
  window.closePullTab = function () { if (!isOpen) return; show(false); if (back && back.isConnected) back.focus({ preventScroll: true }); };
  window.addEventListener('scroll', function () { if (isOpen) wrap.classList.add('open'); });
  // On a phone, a tap beside the open menu closes it and does nothing else.
  doc.addEventListener('click', function (e) { var s = $('sidebar'); if (!e.isTrusted || !s.classList.contains('mobile-open') || s.contains(e.target) || e.target.closest('#csMobBtn')) return; e.preventDefault(); e.stopPropagation(); s.classList.remove('mobile-open'); }, true);
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (isOpen) closePullTab(); $('sidebar').classList.remove('mobile-open'); } });

  // ---- the bar at the bottom of a phone ----
  doc.body.insertAdjacentHTML('beforeend', '<nav class="cs-tabs" aria-label="Main">' + [['home', 'Home', 'goHome()'], ['target', '360 builder', 'open360BuilderPage()', 'tab360'], ['bolt', 'Take action', 'togglePullTab()', '', 'go'], ['bag', 'Bag', 'toggleCart()', 'tabBag'], ['user', 'Account', 'showAccount()']].map(function (x) { return '<button type="button"' + (x[4] ? ' class="go"' : '') + ' onclick="' + x[2] + '">' + Icon(x[0]) + x[1] + (x[3] ? '<b id="' + x[3] + '"></b>' : '') + '</button>'; }).join('') + '</nav>');
  // A zero is not news, so counters only show when there is something in them.
  function counters() {
    all('.nab-badge,.fsp-badge,.s360-badge,.cart-count').forEach(function (b) { b.toggleAttribute('data-zero', b.textContent.trim() === '0'); });
    [['tabBag', 'fspCartBadge'], ['tab360', 'fsp360Badge']].forEach(function (x) { var t = $(x[1]).textContent.trim(); $(x[0]).textContent = t === '0' ? '' : t; });
  }
  all('.nab-badge,.fsp-badge,.s360-badge,.cart-count').forEach(function (b) { new MutationObserver(counters).observe(b, { childList: true, characterData: true, subtree: true }); }); counters();

  // ---- banner, moving line, side menu groups and category menu that the admin wrote ----
  var MENU = ['settings', 'bot', 'globe', 'chart', 'plug', 'mail', 'send', 'palette'], esc = Platform.esc, drawn = '';
  function drawSite() {
    var s = CS_CATALOG.site; if (!s || JSON.stringify(s) === drawn) return; drawn = JSON.stringify(s);
    if (s.slides.length) {
      $('heroSliderTrack').innerHTML = s.slides.map(function (x) { return '<div class="hero-slide"><div class="hero-slide-content"><h2>' + esc(x.title) + '</h2><p>' + esc(x.text) + '</p></div></div>'; }).join('');
      $('heroSliderDots').innerHTML = s.slides.map(function (x, i) { return '<span class="hero-slider-dot' + (i ? '' : ' active') + '" onclick="goToHeroSlide(' + i + ')"></span>'; }).join('');
      window.nextHeroSlide = function () { goToHeroSlide((heroCurrentSlide + 1) % s.slides.length); }; goToHeroSlide(0);
    }
    all('.ticker-track,.ticker-content').forEach(function (t) { if (!t.querySelector('.ticker-item') || t.querySelector('.ticker-track,.ticker-content')) return; var one = s.ticker.map(function (x) { return '<div class="ticker-item ' + esc(x.kind) + '"><span>' + esc(x.icon) + '</span> ' + esc(x.text) + '</div>'; }).join(''); t.innerHTML = one + one; });
    all('.filter-option[data-cat]').forEach(function (o) { if (o.dataset.cat !== 'all') o.remove(); });
    doc.querySelector('.filter-option[data-cat=all]').insertAdjacentHTML('afterend', s.groups.map(function (g) { return '<div class="filter-option" data-cat="' + esc(g.id) + '" onclick="filterByCategory(\'' + esc(g.id) + '\')"><input type="radio" name="category" value="' + esc(g.id) + '"><label>' + esc(g.name) + '<span class="sub-label">' + esc(g.about) + '</span></label><span class="filter-count">' + services.filter(function (x) { return Details.under(x, g.id); }).length + '</span></div>'; }).join(''));
    all('.cat-filter-inner>.cfn-dropdown').slice(1).forEach(function (d) { d.remove(); }); all('.cat-filter-inner>.cfn-sep').forEach(function (d) { d.remove(); });
    doc.querySelector('.cat-filter-inner').insertAdjacentHTML('beforeend', s.menu.map(function (m, i) { return '<div class="cfn-dropdown"><button class="cfn-btn"><span class="cfn-icon">' + Icon(MENU[i % MENU.length]) + '</span>' + esc(m.name) + '<span class="cfn-arrow">▾</span></button><div class="cfn-menu">' + m.items.map(function (x) { return '<a href="javascript:void(0)" class="cfn-menu-item" onclick="filterByCategory(\'' + esc(x.id) + '\')"><span class="mi">' + esc(x.icon) + '</span>' + esc(x.name) + '</a>'; }).join('') + '</div></div>'; }).join(''));
  }
  var more = B.onCatalog; B.onCatalog = function () { if (more) more(); drawSite(); }; drawSite();

  // ---- floating pictures ----
  function art() {
    all('#serviceGrid .service-card').forEach(function (c) {
      var m = c.querySelector('.card-media'), x = c.dataset.id ? B.svc(c.dataset.id) : presetCampaigns[c.dataset.campaignId]; if (!m || m.querySelector('.cs-art')) return;
      m.insertAdjacentHTML('beforeend', CSArt(x || { name: c.querySelector('.card-title').textContent }));
    });
  }
  // The words of the cards and the names of the builder steps, as the admin wrote them.
  function put(e, t) { if (e && e.textContent.trim() !== t) e.textContent = t; }
  function cardWords() {
    var w = Details.words(CS_CATALOG).card;
    all('#serviceGrid .service-card[data-id]').forEach(function (c) { ['price', 'time', 'growth'].forEach(function (k, i) { put(c.querySelectorAll('.meta-label')[i], w[k]); }); var b = c.querySelectorAll('.card-actions button'); put(b[0], w.details); put(b[1], w.build); });
  }
  function stepWords(kind) { return function () { var w = Details.words(CS_CATALOG)[kind]; Object.keys(w).forEach(function (id) { put(doc.querySelector('#' + id + '>.step-header .step-label'), w[id]); }); }; }
  after('renderSteps', stepWords('solution')); after('renderCBSteps', stepWords('campaign')); after('renderServices', cardWords); cardWords();
  after('renderServices', art); after('renderCampaignCards', art); art();
  // The picture leans towards the pointer.
  $('serviceGrid').addEventListener('pointermove', function (e) {
    var c = e.target.closest('.service-card'); if (!c || e.pointerType === 'touch') return;
    var r = c.getBoundingClientRect(); c.style.setProperty('--rx', ((e.clientX - r.left) / r.width - 0.5) * 34 + 'deg'); c.style.setProperty('--ry', (0.5 - Math.min(1, (e.clientY - r.top) / 172)) * 26 + 'deg');
  });
  after('showServiceModal', function (id) { var h = doc.querySelector('#modal .modal-header-content') || doc.querySelector('#modal .modal-header'), old = h.querySelector('.cs-art'), s = B.svc(id); if (old) old.remove(); if (s) h.insertAdjacentHTML('afterbegin', CSArt(s)); });

  // ---- an own address for every page ----
  // The address follows what is on the screen, so every button of V6 gets it without being changed.
  var base = location.pathname.replace(/[^/]*$/, ''), last = null, quiet = false, want = '', camp = '', NAME = 'CrypticSavants';
  var on = function (id) { var e = $(id); return !!e && e.classList.contains('active'); };
  var TAB = { dashboard: 'account', messages: 'messages', booking: 'booking' };
  function where() {
    var s, t;
    if (on('accountView')) { t = doc.querySelector('.account-pane.active'); t = t ? t.id.replace(/Pane$/, '') : 'dashboard'; return [TAB[t] || 'account-' + t, t === 'dashboard' ? 'My account' : t[0].toUpperCase() + t.slice(1)]; }
    if (on('modal') && (s = state.lastModalService)) return ['solution-' + s.id, s.name];
    if ($('campaignDetailModal') && camp) { s = B.camp(camp); return ['campaign-' + camp, s ? s.name : 'Campaign']; }
    if (on('checkoutView')) return ['order', 'Details and payment'];
    if (on('projectDetailsView')) return ['project-details', 'Your project'];
    if (on('campaign360Page')) return ['360-builder', '360 campaign builder'];
    if (on('campaignBuilderView')) return ['build-campaign' + (camp ? '-' + camp : ''), 'Build your campaign'];
    if (on('builderView') && (s = state.currentService)) return ['build-' + s.id, 'Build ' + s.name];
    return currentListingView === 'campaigns' ? ['campaigns', 'Campaigns'] : ['', ''];
  }
  function follow(replace) {
    if (B.walled || quiet || want || doc.documentElement.classList.contains('cs-preview')) return;
    if (on('loginView')) return;
    var w = where(); doc.title = (w[1] ? w[1] + ' | ' : '') + NAME;
    if (w[0] === last) return; last = w[0];
    history[replace ? 'replaceState' : 'pushState']({ cs: w[0] }, '', base + w[0]);
  }
  var timer; function soon() { clearTimeout(timer); timer = setTimeout(follow, 60); }
  function open(p) {
    var m; quiet = true; clearTimeout(timer); last = p; if (location.pathname !== base + p) history.replaceState({ cs: p }, '', base + p);
    try {
      B.leave(); if (p !== 'campaigns') goHome();
      if ((m = p.match(/^solution-(.+)/)) && B.svc(m[1])) showServiceModal(m[1]);
      else if ((m = p.match(/^build-campaign(?:-(.+))?$/))) openCampaignBuilder(Math.max(0, presetCampaigns.findIndex(function (c) { return c.id === m[1]; })));
      else if ((m = p.match(/^build-(.+)/)) && B.svc(m[1])) startBuilder(m[1]);
      else if (p === 'campaigns' || (m = p.match(/^campaign-(.+)/))) { goHome(); switchListingView('campaigns'); var i = m ? presetCampaigns.findIndex(function (c) { return c.id === m[1]; }) : -1; if (i > -1) viewPresetCampaign(i); }
      else if (p === '360-builder') open360BuilderPage();
      else if (p === 'project-details' || p === 'order') { if (state.cart.length) goToCheckout(); }
      else if (p === 'login') showLogin();
      else if (p === 'signup') location.hash = 'signup';
      else if (/^account|^messages$|^booking$/.test(p)) { if (p === 'account') showAccount(); else B.goTab(p.replace('account-', '')); }
      else if (currentListingView !== 'solutions') switchListingView('solutions');
    } finally { setTimeout(function () { quiet = false; follow(true); }, 1300); } // V6 changes some views after a short animation
  }
  B.open = open;
  window.pushState = function () { soon(); }; // V6 wrote #listing and #builder here
  ['viewPresetCampaign', 'openCampaignBuilder'].forEach(function (n) { B.patch(n, function (o) { return function (i) { var c = presetCampaigns[i]; camp = c && c.id || ''; var r = o.apply(this, arguments); soon(); return r; }; }); });
  after('switchListingView', soon); after('switchAccountTab', soon);
  ['accountView', 'modal', 'checkoutView', 'projectDetailsView', 'campaign360Page', 'campaignBuilderView', 'builderView'].forEach(function (id) { new MutationObserver(soon).observe($(id), { attributes: true, attributeFilter: ['class'] }); });
  new MutationObserver(soon).observe(doc.body, { childList: true });
  window.addEventListener('popstate', function (e) { if (e.state && 'cs' in e.state) open(e.state.cs); else if (!location.hash) open(location.pathname.slice(base.length)); });

  // A page opened by its address: 404.html hands the address over as ?p=.
  var q = new URLSearchParams(location.search); want = (q.get('p') || '').replace(/^\//, '').split(/[?#]/)[0];
  if (/^[\w-]*$/.test(want) && want) { last = want; history.replaceState({ cs: want }, '', base + want); } else { want = ''; }
  var start = B.onStart; B.onStart = async function () { await start(); if (doc.documentElement.classList.contains('cs-preview')) return; if (!want) { if (!location.hash) follow(true); } else if (!B.walled) go(); };
  function go() { var p = want; want = ''; open(p); }
  after('updateAuthUI', function () { if (want && !B.walled && Platform.user) setTimeout(function () { if (want) go(); }, 50); });
})();
