// Connects the untouched V6 page to the live catalog, the price rules and the backend.
// Part 1: catalog, listing, solution builder, cart and checkout.
(function () {
  'use strict';
  var cat = window.CS_CATALOG, esc = Platform.esc, money = Platform.money;
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel, root) { return Array.from((root || document).querySelectorAll(sel)); };
  var text = function (id, v) { var e = $(id); if (e) e.textContent = v; };
  var svc = function (id) { return services.find(function (s) { return s.id === id; }); };
  var camp = function (id) { return presetCampaigns.find(function (c) { return c.id === id; }); };
  var title = function (id) { var s = svc(id); return s ? s.name : id.split('-').map(function (w) { return w[0].toUpperCase() + w.slice(1); }).join(' '); };
  // Names people type end up inside V6 markup, so they are kept to plain characters.
  var plain = function (s) { return String(s || '').replace(/[<>"'`&\\]/g, '').trim().slice(0, 120); };
  var isAdmin = function () { return !!Platform.user && Platform.user.role === 'admin'; };
  var price = function (line) { return Pricing.price(line, cat, { admin: isAdmin() }); };
  var tryPrice = function (line) { try { return price(line); } catch (e) { return null; } };
  var weeksText = function (t) { return !t ? '—' : t === 'ongoing' ? 'Ongoing' : t + ' weeks'; };
  var keep = {};
  // Replaces a V6 function and hands the original to the new one.
  function patch(name, make) { keep[name] = window[name]; window[name] = make(window[name]); }
  function after(name, fn) { patch(name, function (o) { return function () { var r = o.apply(this, arguments); fn.apply(this, arguments); return r; }; }); }
  function busy(btn, on) { if (btn && btn.classList) { btn.classList.toggle('btn-loading', on); btn.disabled = on; } }

  var B = window.Bridge = { $: $, all: all, text: text, svc: svc, camp: camp, title: title, plain: plain, isAdmin: isAdmin, price: price, tryPrice: tryPrice, weeksText: weeksText, patch: patch, after: after, busy: busy };

  // V6 calls these names but never defines them.
  ['cart', 'cartItems'].forEach(function (n) { Object.defineProperty(window, n, { configurable: true, get: function () { return state.cart; }, set: function (v) { state.cart = v; } }); });
  Object.defineProperty(window, 'campaigns', { configurable: true, get: function () { return presetCampaigns; } });
  window.updateCart = window.updateCartBadges = window.renderCartItems = function () { updateCartUI(); };
  window.openBuilder = function (i) { if (services[i]) startBuilder(services[i].id); };

  // ---- live catalog into the V6 arrays ----
  function fill(arr, from) { arr.length = 0; Array.prototype.push.apply(arr, from || []); }
  function applyCatalog() {
    [[services, cat.services], [presetCampaigns, cat.campaigns], [categoryPills, cat.categoryPills], [pageFilterTabs, cat.pageFilterTabs], [defaultTypes, cat.types], [defaultPages, cat.pages], [defaultFeatures, cat.features],
      [industries, cat.industries], [cbFocusTypes, cat.cb.focus], [cbDepartments, cat.cb.departments], [cbSpecialSectors, cat.cb.sectors], [cbTimelineOpts, cat.cb.timeline], [cbBudgetOpts, cat.cb.budget]].forEach(function (p) { fill(p[0], p[1]); });
    serviceVariables = cat.variables; defaultServiceVars = cat.defaultVariables; platformMap = cat.platformMap;
    if (state.currentService) state.currentService = svc(state.currentService.id) || state.currentService;
  }
  B.applyCatalog = applyCatalog;

  // ---- popups and messages ----
  var lastFocus = null;
  function pop(o) {
    closePop();
    lastFocus = document.activeElement;
    var w = document.createElement('div');
    w.className = 'cs-pop'; w.id = 'csPop';
    w.innerHTML = '<div class="cs-pop-box' + (o.wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.title) + '"><div class="cs-pop-head"><h3>' + esc(o.title) + '</h3><button type="button" class="cs-pop-x" aria-label="Close">×</button></div>' +
      '<form class="cs-pop-form"><div class="cs-pop-body">' + o.html + '<p class="cs-pop-err" role="alert"></p></div><div class="cs-pop-foot"><button type="button" class="cs-pop-btn cs-pop-no">' + esc(o.cancel || 'Close') + '</button>' +
      (o.extra ? '<button type="button" class="cs-pop-btn cs-pop-extra">' + esc(o.extra) + '</button>' : '') + (o.ok ? '<button type="submit" class="cs-pop-btn main">' + esc(o.ok) + '</button>' : '') + '</div></form></div>';
    var shut = function () { closePop(); if (o.onClose) o.onClose(); };
    w.addEventListener('click', function (e) { if (e.target === w || e.target.closest('.cs-pop-x,.cs-pop-no')) shut(); });
    if (o.extra) w.querySelector('.cs-pop-extra').addEventListener('click', function () { o.onExtra(w); });
    w.querySelector('form').addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!o.onOk) return;
      var btn = w.querySelector('.main'), err = w.querySelector('.cs-pop-err');
      err.textContent = ''; busy(btn, true);
      try { if (await o.onOk(w, Object.fromEntries(new FormData(e.target))) !== false && $('csPop') === w) closePop(); } catch (x) { err.textContent = x.message; } finally { busy(btn, false); }
    });
    document.body.appendChild(w);
    var first = w.querySelector('input:not([type=hidden]),select,textarea,.main,.cs-pop-no');
    if (first) first.focus();
    return w;
  }
  function closePop() { var p = $('csPop'); if (p) { p.remove(); if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); } }
  B.pop = pop; B.closePop = closePop;
  B.field = function (label, name, o) {
    o = o || {};
    var a = ' name="' + name + '" id="pop_' + name + '"' + (o.required ? ' required' : '') + (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') + (o.disabled ? ' disabled' : '') + (o.auto ? ' autocomplete="' + o.auto + '"' : '');
    return '<div class="cs-field"><label for="pop_' + name + '">' + esc(label) + '</label>' + (o.type === 'textarea' ? '<textarea rows="4"' + a + '>' + esc(o.value || '') + '</textarea>'
      : o.options ? '<select' + a + '>' + o.options.map(function (x) { var v = [].concat(x); return '<option value="' + esc(v[0]) + '"' + (v[0] === o.value ? ' selected' : '') + '>' + esc(v[1] || v[0]) + '</option>'; }).join('') + '</select>'
      : '<input type="' + (o.type || 'text') + '" value="' + esc(o.value == null ? '' : o.value) + '"' + (o.min != null ? ' min="' + o.min + '"' : '') + a + '>') + (o.hint ? '<small>' + esc(o.hint) + '</small>' : '') + '</div>';
  };
  after('showToast', function () { var t = document.querySelector('.toast-notification'); if (t) t.setAttribute('role', 'status'); });
  document.addEventListener('DOMContentLoaded', function () { CS.toast = function () {}; }); // V6 showed every message twice
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closePop(); closeCartOverlay(); closeLightbox(); if (state.cartOpen) toggleCart(); all('#campaignDetailModal,#bundleDetailModal,#sol360DetailModal,#svcDetailModal,#cbEditModal,#previewModal,#inAccountModal').forEach(function (m) { m.remove(); }); }
    var t = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && t.hasAttribute && t.hasAttribute('data-reach')) { e.preventDefault(); t.click(); }
  });
  // V6 uses clickable boxes, so the keyboard can reach them too.
  function reach() {
    all('[onclick]:not(button):not(a):not(input):not(label):not([data-reach]),.industry-option:not([data-reach]),.filter-option:not([data-reach]),.sort-option:not([data-reach])').forEach(function (e) {
      e.setAttribute('data-reach', ''); e.tabIndex = 0;
      if (!e.querySelector('button,a,input')) e.setAttribute('role', 'button');
    });
  }
  var reachSoon;
  new MutationObserver(function () { clearTimeout(reachSoon); reachSoon = setTimeout(reach, 150); }).observe(document.body, { childList: true, subtree: true });

  // ---- variations and variables: one control used by all three builders ----
  var scopes = B.scopes = {};
  B.hasVars = function (id) { var d = Pricing.varsFor(cat, id); return d.modes.length + d.vars.length > 0; };
  B.varsHtml = function (id, picked, scope, key) {
    var d = Pricing.varsFor(cat, id), v = Pricing.fillVars(cat, id, picked);
    var plus = function (p) { return p ? '<span class="cs-var-price">' + (p > 0 ? '+' : '−') + money(Math.abs(p)) + '</span>' : ''; };
    var pick = function (label, name, list) {
      return '<div class="cb-subsection-label">' + esc(label) + (name === 'mode' ? '' : B.eye(id, 'var', name, label)) + '</div><div class="industry-grid" role="group" aria-label="' + esc(label) + '">' + list.map(Pricing.opt).map(function (o) {
        var on = v[name] === o.name;
        return '<div class="industry-option' + (on ? ' selected' : '') + '" aria-pressed="' + on + '" data-var="' + esc(name) + '" data-val="' + esc(o.name) + '">' + B.eye(id, name === 'mode' ? 'mode' : 'var-' + name, o.name) + '<div class="industry-name">' + esc(o.name) + plus(o.price) + '</div></div>';
      }).join('') + '</div>';
    };
    var parts = [];
    if (d.modes.length) parts.push(pick('Variation', 'mode', d.modes));
    d.vars.forEach(function (x) {
      if (x.type !== 'number') return parts.push(pick(x.label, x.id, x.options));
      parts.push('<div class="cb-subsection-label">' + esc(x.label) + B.eye(id, 'var', x.id, x.label) + '</div><div class="cs-num"><button type="button" data-step="-1" data-var="' + esc(x.id) + '" aria-label="Less: ' + esc(x.label) + '">−</button><input type="number" inputmode="numeric" data-var="' + esc(x.id) + '" min="' + x.min + '" max="' + x.max + '" value="' + v[x.id] + '" aria-label="' + esc(x.label) + '"><button type="button" data-step="1" data-var="' + esc(x.id) + '" aria-label="More: ' + esc(x.label) + '">+</button><span class="cs-num-range">' + x.min + ' to ' + x.max + '</span>' + (x.priceEach ? '<span class="cs-var-price">' + money(x.priceEach) + ' each</span>' : '') + '</div>');
    });
    return '<div class="cs-vars" data-id="' + esc(id) + '" data-scope="' + scope + '" data-key="' + esc(key == null ? id : key) + '">' + parts.join('<div class="cb-section-separator"></div>') + '</div>';
  };
  function setVar(el, val) {
    var box = el.closest('.cs-vars'), s = scopes[box.dataset.scope], id = box.dataset.id, name = el.dataset.var;
    var v = Pricing.fillVars(cat, id, s.get(box.dataset.key)); v[name] = val; v = Pricing.fillVars(cat, id, v);
    all('.industry-option', box).filter(function (o) { return o.dataset.var === name; }).forEach(function (o) { var on = o.dataset.val === String(v[name]); o.classList.toggle('selected', on); o.setAttribute('aria-pressed', on); });
    all('input', box).filter(function (i) { return i.dataset.var === name; }).forEach(function (i) { i.value = v[name]; });
    s.set(box.dataset.key, v, el);
  }
  document.addEventListener('click', function (e) {
    var o = e.target.closest && e.target.closest('.cs-vars [data-var]');
    if (!o || o.tagName === 'INPUT') return;
    if (!o.dataset.step) return setVar(o, o.dataset.val);
    var i = o.parentElement.querySelector('input'); setVar(i, Number(i.value) + Number(o.dataset.step));
  });
  document.addEventListener('change', function (e) { if (e.target.matches && e.target.matches('.cs-vars input')) setVar(e.target, Number(e.target.value)); });

  // ---- listing: one filter state for menus, tabs, sidebar, platforms and sorting ----
  var RULES = {
    automation: /automat|workflow/i, workflow: /automat|workflow/i, pos: /crm|e-?commerce|integration/i, scale: /scale|growth|funnel/i, dashboard: /dashboard|analytics|report/i, ai: /\bai\b|chatbot/i, 'ai-auto': /\bai\b|automat/i,
    app: /\bapps?\b|\bapi\b|saas/i, video: /video|content/i, data: /\bdata\b|analytics|tracking/i, analytics: /analytics|dashboard/i, portal: /crm|\bapi\b|dashboard|platform/i, saas: /saas/i, api: /\bapis?\b|integration/i, tech: /\bapis?\b|integration|\bai\b|crm/i,
    leads: /lead/i, funnel: /funnel|conver/i, b2b: /b2b|crm|linkedin/i, partner: /outreach|influencer|agenc/i, brand: /brand|logo/i, content: /content|copywriting|video/i, gtm: /outreach|sales|lead|launch/i, mkt: /\bads?\b|seo|social|email|funnel|campaign/i, marketing: /\bads?\b|seo|social|email|funnel|campaign/i
  };
  var F = { cat: 'all', only: null, min: 0, max: Infinity, sort: 'popular' };
  function inCategory(s, c) {
    if (c === 'all') return true;
    if (c === 'popular') return !!s.popular;
    if (c === 'new') return /new/i.test(s.badge || '');
    if (c === '360') return s.id === '360-campaigns' || /campaign/i.test(s.name);
    return s.id === c || s.category === c || (!!RULES[c] && RULES[c].test([s.name, s.subtitle, s.description].concat(s.features).join(' ')));
  }
  function refilter() {
    if (currentListingView !== 'solutions') keep.switchListingView('solutions');
    var times = all('.filter-option[data-time].active').map(function (o) { return o.dataset.time; });
    state.filteredServices = services.filter(function (s) {
      return inCategory(s, F.cat) && (!F.only || F.only.indexOf(s.id) > -1) && (!times.length || times.indexOf(s.timeline) > -1) && s.price >= F.min && s.price <= F.max &&
        (!$('feat-support').checked || s.hasSupport) && (!$('feat-arrange').checked || s.hasArrangement);
    });
    if (F.sort === 'price-low') state.filteredServices.sort(function (a, b) { return a.price - b.price; });
    if (F.sort === 'price-high') state.filteredServices.sort(function (a, b) { return b.price - a.price; });
    if (F.sort === 'top') state.filteredServices.sort(function (a, b) { return (b.popular ? 1 : 0) - (a.popular ? 1 : 0); });
    state.currentPage = 1;
    renderServices(); renderPagination();
  }
  function marks() {
    all('.filter-option[data-cat]').forEach(function (o) { var on = o.dataset.cat === F.cat; o.classList.toggle('active', on); o.querySelector('input').checked = on; });
    all('.cat-pill').forEach(function (p) { p.classList.toggle('active', p.dataset.cat === F.cat); });
    var one = F.only && F.only.length === 1 ? F.only[0] : F.cat === 'all' && !F.only ? 'all' : '';
    all('.page-filter-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.id === one); });
    all('.quick-link').forEach(function (b) { b.classList.toggle('active', b.dataset.filter === one); });
    if (!F.platform) all('.platform-item').forEach(function (p) { p.classList.remove('active'); });
  }
  function show(c, only, platform) { F.cat = c; F.only = only || null; F.platform = platform || ''; refilter(); marks(); }
  function toGrid() { var g = $('serviceGrid'); if (g.getBoundingClientRect().top < 0 || g.getBoundingClientRect().top > innerHeight) g.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  window.filterByCategory = function (c) { if (c === 'campaigns') return switchListingView('campaigns'); show(c); toGrid(); };
  window.filterByPageTab = window.quickFilter = function (id) { show('all', id === 'all' ? null : [id]); };
  window.navFilterClick = function (btn, type) {
    all('.nav-filter-icon').forEach(function (b) { b.classList.toggle('active', b === btn); });
    if (type === 'recommend') return showAiPopup();
    show({ auto: 'automation' }[type] || type);
  };
  window.applyFilters = refilter;
  window.sortServices = function (s) { F.sort = s === 'popular' ? 'top' : s; refilter(); };
  window.applyPriceFilter = function () {
    F.min = parseInt($('minPrice').value) || 0; F.max = parseInt($('maxPrice').value) || Infinity;
    if (F.min > F.max) { var t = F.min; F.min = F.max; F.max = t; $('minPrice').value = F.min; $('maxPrice').value = F.max; }
    refilter();
  };
  window.resetPriceFilter = function () { $('minPrice').value = $('maxPrice').value = ''; F.min = 0; F.max = Infinity; refilter(); };
  window.filterPlatform = function (p, el) {
    if (F.platform === p) { show('all'); return showToast('Showing all solutions'); }
    show('all', platformMap[p] || [], p);
    if (el) el.classList.add('active');
    toGrid(); showToast('Showing solutions for ' + (el ? el.querySelector('.platform-name').textContent : p));
  };
  B.clearFilters = function () { all('.filter-option[data-time]').forEach(function (o) { o.classList.remove('active'); o.querySelector('input').checked = false; }); $('feat-support').checked = $('feat-arrange').checked = false; resetPriceFilter(); show('all'); };
  after('renderServices', function () {
    if (!state.filteredServices.length) $('serviceGrid').innerHTML = '<div class="cs-empty"><h3>No solutions match these filters</h3><p>Change the price or timeline, or clear them all.</p><button class="nav-btn primary" onclick="Bridge.clearFilters()">Clear filters</button></div>';
    var n = $('resultsCount'); n.nextSibling.textContent = (state.filteredServices.length === 1 ? ' solution' : ' solutions') + ' available';
  });
  after('switchListingView', function (view) {
    if (view === 'campaigns') { $('pagination').innerHTML = ''; toGrid(); } else renderPagination();
    if ($('campaign360Page').classList.contains('active')) close360BuilderPage();
    if ($('builderView').classList.contains('active')) goToListing();
  });
  window.scrollToService = function (id) {
    if ($('builderView').classList.contains('active')) return startBuilder(id);
    show('all');
    var i = state.filteredServices.findIndex(function (s) { return s.id === id; });
    if (i < 0) return;
    if (i >= state.itemsPerPage) { state.currentPage = Math.floor(i / state.itemsPerPage) + 1; renderServices(); renderPagination(); }
    var c = document.querySelector('[data-service-id="' + id + '"]');
    c.scrollIntoView({ behavior: 'smooth', block: 'center' }); c.classList.add('highlight-pulse');
    setTimeout(function () { c.classList.remove('highlight-pulse'); }, 2000);
  };
  function counts() {
    all('.filter-option[data-cat]').forEach(function (o) { o.querySelector('.filter-count').textContent = services.filter(function (s) { return inCategory(s, o.dataset.cat); }).length; });
    text('solutionsCount', services.length); text('campaignsCount', B.allCampaigns().length);
  }
  B.savedCampaigns = function () { return Platform.read('savedCampaigns', []); };
  B.allCampaigns = function () { return presetCampaigns.concat(B.savedCampaigns()); };
  after('renderCampaignCards', function () {
    var list = B.allCampaigns();
    all('#serviceGrid .campaign-card').forEach(function (card, i) {
      var team = all('.meta-item', card)[2]; // V6 guessed a team size; the timeline is a real number
      if (team) team.innerHTML = '<span class="meta-icon">📋</span><span class="meta-label">Bundles</span><span class="meta-value">' + ((list[i].bundles || []).length || '—') + '</span>';
    });
    $('resultsCount').nextSibling.textContent = ' campaigns available';
  });
  window.addCampaignToCart = function (i) { var c = B.allCampaigns()[i]; if (c) B.add(B.campaignLines(c)); };
  // What a campaign card puts in the cart: a ready campaign, a saved build, or the solutions of a saved list.
  B.campaignLines = function (c) { return c.line ? [c.line] : c.bundles || !c.services || typeof c.services[0] === 'string' ? [{ kind: 'campaign', id: c.id }] : c.services.map(B.serviceLine); };
  B.serviceLine = function (s) { return s.line || { kind: 'solution', id: s.id }; };

  // ---- details window ----
  after('showServiceModal', function (id) {
    var s = svc(id); if (!s) return;
    var pics = s.slides && s.slides.length ? s.slides : [s.media].filter(Boolean);
    B.gallery = pics;
    $('modalGallery').innerHTML = pics.map(function (u, i) { return '<div class="gallery-item" data-lightbox="true" onclick="openLightbox(Bridge.gallery,' + i + ')"><img loading="lazy" src="' + esc(u) + '" alt="' + esc(s.name) + ' picture ' + (i + 1) + '"></div>'; }).join('') || '<p>No pictures yet.</p>';
    $('modalExamples').innerHTML = s.examples.map(function (x, i) { return '<div class="example-item" onclick="Bridge.example(\'' + s.id + '\',' + i + ')"><span class="icon">📄</span><span class="text">' + esc(x) + '</span><span class="arrow">→</span></div>'; }).join('');
    var d = Pricing.varsFor(cat, id);
    if (B.hasVars(id)) $('modalFeatures').insertAdjacentHTML('beforeend', '<li>You can customize: ' + esc((d.modes.length ? ['variation'] : []).concat(d.vars.map(function (v) { return v.label.toLowerCase(); })).join(', ')) + '</li>');
  });
  B.example = function (id, i) {
    var s = svc(id), d = Details.find(cat, id, 'example', s.examples[i]) || {};
    openEmbedViewer('<style>body{font:16px system-ui;background:#0a0a0e;color:#c8c8d0;padding:2rem;max-width:40rem;margin:auto}h1{color:#fff}h2{font-size:1rem;color:#ff0033}</style><h1>' + esc(s.name) + ' for ' + esc(s.examples[i]) + '</h1><p>' + esc(d.text || s.overview) + '</p><h2>What is included</h2><ul>' + (d.items || s.features).map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul><h2>What you receive</h2><ul>' + s.deliverables.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>');
    all('.embed-tab').forEach(function (t, n) { t.classList.toggle('active', /preview/i.test(t.textContent)); });
    $('embedCodePane').style.display = 'none'; $('embedPreviewPane').style.display = 'block';
  };
  window.showOptionPreview = function (name) {
    var s = state.currentService, has = function (l) { return l.some(function (x) { return x.name === name; }); };
    B.details(s.id, has(types(s)) ? 'types' : has(pagesOf(s)) ? 'pages' : 'features', name);
  };
  window.buyFromModal = function () { var s = state.lastModalService; if (s) { closeModal(); B.add([{ kind: 'solution', id: s.id }]); } };
  window.addToCartFromModal = function (id) { B.add([{ kind: 'solution', id: id }]); };
  window.addToCampaignFromModal = function (id) {
    id = id || (state.lastModalService || {}).id; if (!id) return;
    addToCampaignFromCard(id); closeModal(); closeAccount(); B.openFloat();
  };
  B.openFloat = function () { if (!$('campaignFloat').classList.contains('active')) toggleCampaignFloat(); };

  // ---- animations use the pictures of the listing ----
  window.triggerAvatarAnimation = function () {
    if (state.avatarAnimationTriggered) return;
    state.avatarAnimationTriggered = true;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var avatars = function (fn) { all('.card-avatar').forEach(fn); };
    var slide = function (n, on) { all('.service-card[data-id]').forEach(function (c) { var s = svc(c.dataset.id), e = $('slide' + n + '-' + c.dataset.id); if (!e || !s) return; var u = (s.slides || [])[n - 1] || (s.slides || [])[0] || s.media; if (on && u) e.innerHTML = '<img src="' + esc(u) + '" alt="">'; e.classList.toggle('active', on && !!u); }); };
    (async function () {
      await wait(4000); avatars(function (a) { a.classList.add('spinning'); });
      await wait(800); avatars(function (a) { a.classList.remove('spinning'); });
      await wait(2000); avatars(function (a) { a.classList.add('slide-out'); });
      await wait(500); slide(1, true);
      await wait(4000); slide(1, false); slide(2, true);
      await wait(4000); all('.bg-slide').forEach(function (s) { s.classList.remove('active'); });
      avatars(function (a) { a.classList.remove('slide-out'); a.classList.add('returned'); });
      all('.bg-gradient').forEach(function (b) { b.classList.add('full-bg'); });
    })();
  };
  var bannerTimer;
  window.triggerBannerAnimation = function (s) {
    var av = $('bannerAvatar'), one = $('bannerSlide1'), two = $('bannerSlide2'), pics = (s.slides && s.slides.length ? s.slides : [s.media]).filter(Boolean).map(function (u) { return u.replace(/w=400\b/, 'w=600'); }), n = 0;
    av.style.cssText = 'position:absolute;top:8px;left:10px;transform:scale(0.6)';
    clearInterval(bannerTimer);
    if (!pics.length) return;
    var img = function (u) { return '<img src="' + esc(u) + '" alt="">'; };
    one.innerHTML = img(pics[0]); one.classList.add('active');
    if (pics.length > 1) bannerTimer = setInterval(function () {
      if (!$('builderView').classList.contains('active')) return clearInterval(bannerTimer);
      n++; var show = n % 2 ? two : one, hide = n % 2 ? one : two;
      show.innerHTML = img(pics[n % pics.length]); hide.classList.remove('active'); show.classList.add('active');
    }, s.hasVideo ? 8000 : 4000);
  };

  // ---- solution builder ----
  var types = function (s) { return s.types || cat.types; }, pagesOf = function (s) { return s.pages || cat.pages; }, featuresOf = function (s) { return s.featureOptions || cat.features; };
  // The build as a price line. Nothing to buy until the two required steps are done.
  function buildLine() {
    var s = state.currentService, p = state.selections;
    return s && p.type && p.pages ? { kind: 'solution', id: s.id, type: p.type, pages: p.pages, features: p.features.slice(), industry: p.industry, vars: p.vars || null } : null;
  }
  B.buildLine = buildLine;
  function readyLine() { var l = buildLine(); if (!l) showToast('Choose a type and pages first'); return l; }
  patch('renderSteps', function (orig) {
    return function () {
      var s = state.currentService, t = defaultTypes, p = defaultPages, f = defaultFeatures;
      defaultTypes = types(s); defaultPages = pagesOf(s); defaultFeatures = featuresOf(s); // a listing can have its own choices
      try { orig(); } finally { defaultTypes = t; defaultPages = p; defaultFeatures = f; }
      if (B.hasVars(s.id)) $('stepsContainer').insertAdjacentHTML('beforeend', '<div class="step locked" id="step5"><div class="step-header" onclick="toggleStep(5)"><div class="step-title-area"><div class="step-num">5</div><span class="step-label">Customize Details</span></div><div class="step-info"><span class="step-selected" id="step5Info">Standard setup</span><span class="step-arrow">▼</span></div></div><div class="step-body"><div class="step-content">' + B.varsHtml(s.id, state.selections.vars, 'solution') + '</div></div></div>');
    };
  });
  scopes.solution = {
    get: function () { return state.selections.vars; },
    set: function (id, v, el) {
      state.selections.vars = v;
      text('step5Info', v.mode || 'Customized'); $('step5').classList.add('completed');
      if (!el.dataset.step && el.tagName !== 'INPUT') dropToCart(el);
      refreshBuild();
    }
  };
  function refreshBuild() { updateProgress(); updateTotal(); checkCompletion(); if (buildLine()) showCtaButtons(); else hideCtaButtons(); }
  function stepTo(n) { setTimeout(function () { all('#stepsContainer .step').forEach(function (s) { s.classList.remove('active'); }); var e = $('step' + n); if (e) e.classList.add('active'); }, 350); }
  function unlock() {
    var open = state.selections.type ? [2, 3] : [];
    if (state.selections.pages) open.push(4, 5);
    open.forEach(function (n) { var e = $('step' + n); if (e) e.classList.remove('locked'); });
  }
  function choose(step, el, sel) { all('#step' + step + ' ' + sel).forEach(function (o) { o.classList.toggle('selected', o === el); }); $('step' + step).classList.add('completed'); dropToCart(el); }
  window.toggleStep = function (n) {
    var s = $('step' + n); if (!s || s.classList.contains('locked')) return;
    var was = s.classList.contains('active');
    all('#stepsContainer .step').forEach(function (x) { x.classList.remove('active'); });
    if (!was) s.classList.add('active');
    if (n < 4) hideCtaButtons(); else if (buildLine()) setTimeout(showCtaButtons, 420);
  };
  patch('selectType', function (orig) { return function (el) { orig(el); unlock(); }; });
  window.selectIndustry = function (el) { choose(2, el, '.industry-option'); state.selections.industry = el.dataset.value; text('step2Info', el.dataset.value); stepTo(3); refreshBuild(); };
  window.selectPages = function (el) { choose(3, el, '.option'); state.selections.pages = el.dataset.value; state.prices.pages = Number(el.dataset.price); text('step3Info', el.dataset.name); unlock(); stepTo(4); refreshBuild(); };
  window.toggleFeature = function (el) {
    var list = state.selections.features, i = list.indexOf(el.dataset.value), on = i < 0;
    if (on) { list.push(el.dataset.value); dropToCart(el); } else list.splice(i, 1);
    state.prices.features += (on ? 1 : -1) * Number(el.dataset.price);
    el.classList.toggle('selected', on); $('step4').classList.toggle('completed', list.length > 0);
    text('step4Info', list.length + ' selected'); refreshBuild();
  };
  window.updateProgress = function () {
    var s = state.selections, done = [s.type, s.industry, s.pages, s.features.length].concat($('step5') ? [s.vars] : []), p = Math.round(done.filter(Boolean).length / done.length * 100);
    var fillEl = $('progressFill'), pct = $('progressPercent');
    fillEl.style.width = p + '%'; fillEl.classList.toggle('active', p > 0); pct.textContent = p + '%'; pct.classList.toggle('complete', p === 100);
  };
  window.updateTotal = function () { var s = state.selections, r = s.type && tryPrice({ kind: 'solution', id: state.currentService.id, type: s.type, pages: s.pages, features: s.features, vars: s.vars }); animateTotal(r ? r.price : 0); };
  var ticking;
  window.animateTotal = function (n) {
    clearInterval(ticking);
    var from = parseFloat($('totalDisplay').textContent.replace(/[^\d.-]/g, '')) || 0, i = 0;
    displayedTotal = n;
    ticking = setInterval(function () { i++; $('totalDisplay').textContent = money(i >= 20 ? n : Math.round(from + (n - from) * i / 20)); if (i >= 20) clearInterval(ticking); }, 20);
  };
  window.checkCompletion = function () {
    var line = buildLine(), s = state.currentService; if (!line) return;
    $('solutionModule').classList.add('active');
    text('solutionOverviewText', s.overview);
    $('solutionFeaturesList').innerHTML = s.features.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('');
    document.querySelector('#deliverablesPane .deliverables-grid').innerHTML = s.deliverables.map(function (d) { return '<div class="deliv-item"><span class="deliv-icon">📄</span><span>' + esc(d) + '</span></div>'; }).join('');
    B.gallery = (s.slides || []).concat(s.media && (s.slides || []).indexOf(s.media) < 0 ? [s.media] : []);
    $('solutionGallery').innerHTML = B.gallery.map(function (u, i) { return '<img src="' + esc(u) + '" alt="' + esc(s.name) + ' picture ' + (i + 1) + '" onclick="openLightbox(Bridge.gallery,' + i + ')">'; }).join('');
    var stats = all('#summaryPane .ss-item'), d = Pricing.varsFor(cat, s.id), v = Pricing.fillVars(cat, s.id, state.selections.vars);
    text('summaryTimeline', weeksText(s.timeline)); text('summaryTotal', money(price(line).price));
    [1, 2].forEach(function (i) { var x = d.vars[i - 1]; stats[i].style.display = x ? '' : 'none'; if (x) { stats[i].querySelector('.ss-label').textContent = x.label; stats[i].querySelector('.ss-value').textContent = v[x.id]; } });
  };
  // Opens the builder, optionally with earlier choices. `done` receives the new build instead of the campaign panel.
  patch('startBuilder', function (orig) {
    return function (id, sel, done) {
      if (!svc(id)) return showToast('This solution is no longer in the catalog');
      B.leave(); B.editing = done || null;
      orig(id);
      clearInterval(ticking); text('totalDisplay', '$0'); hideCtaButtons();
      if (sel) setTimeout(function () {
        sel = JSON.parse(JSON.stringify(sel));
        var mark = function (step, v) { var o = all('#step' + step + ' [data-value]').find(function (x) { return x.dataset.value === v; }); if (!o) return; o.classList.add('selected'); $('step' + step).classList.add('completed'); return o; };
        var t = mark(1, sel.type), p = t && mark(3, sel.pages), ind = mark(2, sel.industry);
        state.selections = { type: t ? sel.type : null, pages: p ? sel.pages : null, industry: ind ? sel.industry : null, features: (sel.features || []).filter(function (f) { return mark(4, f); }), vars: sel.vars || null };
        state.prices = { type: t ? Number(t.dataset.price) : 0, pages: p ? Number(p.dataset.price) : 0, features: all('#step4 .selected').reduce(function (a, x) { return a + Number(x.dataset.price); }, 0) };
        if (t) text('step1Info', t.dataset.name); if (ind) text('step2Info', sel.industry); if (p) text('step3Info', p.dataset.name);
        text('step4Info', state.selections.features.length + ' selected');
        if (sel.vars && $('step5')) { $('step5').querySelector('.step-content').innerHTML = B.varsHtml(id, sel.vars, 'solution'); text('step5Info', Pricing.fillVars(cat, id, sel.vars).mode); $('step5').classList.add('completed'); }
        unlock(); if (p) stepTo($('step5') ? 5 : 4); refreshBuild();
      }, 650);
    };
  });
  // Closes whatever is open on top of the page before another view starts.
  B.leave = function () {
    closePop(); closeModal(); closeAccount(); closeLogin(); closePullTab();
    if ($('campaign360Page').classList.contains('active')) close360BuilderPage();
    if ($('campaignBuilderView').classList.contains('active')) closeCampaignBuilder();
    if (state.cartOpen) toggleCart();
    ['checkoutView', 'projectDetailsView'].forEach(function (id) { $(id).classList.remove('active'); });
    $('floatingCart').style.display = 'flex';
  };
  patch('goBack', function (orig) {
    return function () {
      var line = buildLine(), go = function () { state.prices = { type: 0, pages: 0, features: 0 }; orig(); };
      if (!line || B.added === JSON.stringify(line)) return go();
      pop({ title: 'Keep this build?', html: '<p>' + esc(state.currentService.name) + ' at ' + money(price(line).price) + ' is not in your cart yet.</p>', cancel: 'Keep building', extra: 'Leave without adding', onExtra: function () { closePop(); go(); }, ok: 'Add to cart', onOk: function () { B.add([line]); go(); } });
    };
  });

  // ---- cart ----
  function lineItem(line, qty) {
    var r = price(line), s = line.kind === 'solution' && svc(line.id);
    return { id: Date.now() + Math.random(), name: r.name, desc: r.desc, price: r.price, qty: qty || 1, image: r.image || (s && s.media) || null, line: line };
  }
  B.item = lineItem;
  B.add = function (lines, qty, quiet) {
    try {
      lines.map(function (l) { return lineItem(l, qty); }).forEach(function (n) {
        var same = state.cart.find(function (i) { return JSON.stringify(i.line) === JSON.stringify(n.line); });
        if (same && !/^(data|os)$/.test(n.line.kind)) same.qty = Math.min(99, same.qty + n.qty); else state.cart.push(n);
      });
    } catch (e) { showToast(e.message); return false; }
    B.added = JSON.stringify(lines[0]);
    updateCartUI(); triggerConfetti();
    if (!quiet) { showToast('🛒 Added to cart'); if (!state.cartOpen) setTimeout(function () { if (!state.cartOpen) toggleCart(); }, 500); }
    return true;
  };
  after('updateCartUI', function () {
    Platform.cart.set(state.cart);
    text('fspCartBadge', state.cart.length); updateCartOverlayContent();
    if ($('checkoutView').classList.contains('active')) renderSidebarCart();
    if (window.CS) CS.sync();
  });
  // Data pulls set their own size, so they are always one per line.
  function qtyGuard(orig) { return function (i, d) { if (d > 0 && /^(data|os)$/.test(state.cart[i].line.kind)) return showToast('Change the amount on its own page instead'); if (state.cart[i].qty + d > 99) return; orig(i, d); }; }
  patch('changeCartQty', qtyGuard); patch('updateCartQty', qtyGuard);
  function reprice() {
    var gone = [];
    state.cart = state.cart.filter(function (i) {
      if (!i.line) return false;
      if (i.line.kind === 'quote') return true;
      var r = tryPrice(i.line); if (!r) { gone.push(i.name); return false; }
      i.price = r.price; i.name = r.name; i.desc = r.desc; return true;
    });
    if (gone.length) showToast('Removed from your cart, no longer available: ' + gone.join(', '));
    updateCartUI();
  }
  B.reprice = reprice;
  window.addToCart = function () { var l = readyLine(); if (l) { B.add([l]); syncBuilderBadges(); } };
  window.addToCartFromBanner = window.addToCart;
  window.toggleQtyPopup = window.addToCartWithQty = function () {
    var l = readyLine(); if (!l) return;
    pop({ title: 'How many?', html: B.field('Quantity', 'qty', { type: 'number', min: 1, value: state.qty, required: true }), ok: 'Add to cart', onOk: function (w, d) { state.qty = 1; B.add([l], Math.min(99, Math.max(1, Math.round(Number(d.qty)) || 1))); } });
  };
  window.changeQty = function (d) { state.qty = Math.max(1, state.qty + d); };
  window.confirmQty = window.addToCartWithQty;
  window.buyNow = function () { var l = readyLine(); if (l && B.add([l], 1, true)) goToCheckout(); };
  window.submitSolution = function () {
    var l = readyLine(); if (!l) return;
    var r = price(l);
    B.ask({ title: 'Send this build to our team', intro: r.name + ', ' + money(r.price) + '. We reply by email. Nothing is charged.', kind: 'proposal', ok: 'Send build', data: { subject: 'Build: ' + r.name, build: r.desc, total: money(r.price) } });
  };

  // ---- requests that go to the team ----
  B.ask = function (o) {
    var u = Platform.user;
    pop({
      title: o.title, ok: o.ok || 'Send', cancel: 'Cancel',
      html: '<p>' + esc(o.intro || '') + '</p>' + B.field('Your email', 'email', { type: 'email', required: true, value: u ? u.email : '', auto: 'email' }) + (o.fields || '') + B.field(o.noteLabel || 'Anything we should know? (optional)', 'note', { type: 'textarea' }),
      onOk: async function (w, d) {
        var email = d.email, extra = Object.assign({}, o.data, d); delete extra.email; if (!extra.note) delete extra.note;
        var r = await Platform.api('send', { kind: o.kind, email: email, data: extra });
        if (o.done) o.done(r);
        pop({ title: 'Sent to our team', html: '<p>' + (o.sent || 'We have your request and will reply to ') + '<strong>' + esc(email) + '</strong>.' + (r.mailed ? ' A copy is on its way to your inbox.' : '') + '</p>' });
        return false;
      }
    });
  };
  window.requestDeliverables = window.requestFullDeliverable = function () {
    var what = $('campaign360Page').classList.contains('active') ? ($('c360CampaignName').value || '360 campaign') : $('campaignBuilderView').classList.contains('active') ? $('cbBuilderTitle').textContent
      : $('modal').classList.contains('active') ? $('modalTitle').textContent : state.currentService ? state.currentService.name : (state.lastModalService || {}).name || 'your services';
    B.ask({ title: 'Request full deliverables', intro: 'We send you the full breakdown of deliverables, timeline and milestones for ' + what + '.', kind: 'deliverables', ok: 'Send request', data: { item: plain(what) } });
  };

  // ---- project details and checkout ----
  var returnTo = null;
  window.goToCheckout = function () {
    if (!state.cart.length) return showToast('Your cart is empty');
    returnTo = $('builderView').classList.contains('active') ? 'builderView' : null;
    B.leave(); showProjectDetails();
  };
  after('showProjectDetails', function () {
    $('checkoutView').classList.remove('active');
    $('pdOrder').innerHTML = '<span>' + state.cart.map(function (i) { return esc(i.name) + (i.qty > 1 ? ' ×' + i.qty : ''); }).join(', ') + '</span><strong>' + money(cartTotal()) + '</strong>';
    var p = Object.assign({}, B.profile ? B.profile() : {}, Platform.read('projectDetails', {}));
    [['pdCompany', p.company], ['pdWebsite', p.website], ['pdAudience', p.audience], ['pdNotes', p.notes]].forEach(function (x) { if (x[1] && !$(x[0]).value) $(x[0]).value = x[1]; });
    if (p.industry && !$('pdIndustry').value) $('pdIndustry').value = p.industry;
    var g = all('input[name="pdGoal"]').find(function (r) { return r.value === p.goal; }); if (g) g.checked = true;
  });
  window.closeProjectDetails = function () {
    $('projectDetailsView').classList.remove('active'); $('floatingCart').style.display = 'flex';
    if (returnTo) { $('builderView').classList.add('active'); $('bottomBanner').classList.add('active'); } else { $('gridView').style.display = 'block'; $('floatingActions').style.display = 'flex'; }
  };
  after('submitProjectDetails', function () { if (B.sync) B.sync(); });
  var files = [];
  function listFiles() { $('pdFilesList').innerHTML = files.map(function (f, i) { return '<div class="pd-file-item"><span>📎 ' + esc(f.name) + '</span><span>' + (f.size / 1048576).toFixed(2) + ' MB <button type="button" class="cs-link" onclick="Bridge.dropFile(' + i + ')">Remove</button></span></div>'; }).join(''); }
  B.dropFile = function (i) { files.splice(i, 1); listFiles(); };
  window.handlePdFiles = function (input) {
    var add = Array.from(input.files); input.value = '';
    if (!Platform.user) { showToast('Log in to attach files to your order'); return B.needLogin(function () { takeFiles(add); }); }
    takeFiles(add);
  };
  function takeFiles(add) {
    var big = add.filter(function (f) { return f.size > 10485760; });
    files = files.concat(add.filter(function (f) { return f.size <= 10485760; })).slice(0, 20); listFiles();
    if (big.length) showToast('Too large (10 MB limit): ' + big.map(function (f) { return f.name; }).join(', '));
  }
  var zone = $('pdUploadZone');
  zone.addEventListener('dragover', function (e) { e.preventDefault(); zone.classList.add('dragover'); });
  zone.addEventListener('dragleave', function () { zone.classList.remove('dragover'); });
  zone.addEventListener('drop', function (e) { e.preventDefault(); zone.classList.remove('dragover'); handlePdFiles({ files: e.dataTransfer.files }); });

  // One line at the top shows where people are: project, details and payment, done.
  var steps = function (n) { return '<ol class="cs-steps">' + ['Your project', 'Details and payment', 'Order placed'].map(function (t, i) { return '<li class="' + (i + 1 < n ? 'done' : i + 1 === n ? 'on' : '') + '"' + (i + 1 === n ? ' aria-current="step"' : '') + '><i>' + (i + 1 < n ? '✓' : i + 1) + '</i>' + t + '</li>'; }).join('') + '</ol>'; };
  document.querySelector('.pd-container').insertAdjacentHTML('afterbegin', steps(1));
  document.querySelector('.pd-form').insertAdjacentHTML('beforebegin', '<div class="cs-order-line" id="pdOrder"></div>');
  document.querySelector('.checkout-container').insertAdjacentHTML('afterbegin', '<div class="cs-checkout-top"><button type="button" class="pd-back" onclick="showProjectDetails()">← Project details</button>' + steps(2) + '</div>');
  document.querySelector('.checkout-header h1').textContent = 'Details and payment';
  document.querySelector('.checkout-header p').textContent = 'Check your contact details, choose how to pay and place the order.';
  document.querySelector('.payment-methods').insertAdjacentHTML('beforeend', '<div class="payment-method" data-method="invoice" onclick="selectPayment(\'invoice\')"><div class="icon">🧾</div><div class="name">Invoice</div></div>');
  document.querySelector('.payment-section').insertAdjacentHTML('afterend', '<div class="payment-section cs-next"><h3>What happens next</h3><ol><li><strong>You get an order number</strong><span>It is in your account right away.</span></li><li id="nextPay"></li><li><strong>We check your choices</strong><span>Our team contacts you before the work starts.</span></li><li><strong>You follow every step</strong><span>Approve each step or ask for a change in your account.</span></li></ol></div>');
  document.querySelector('.place-order-btn').insertAdjacentHTML('beforebegin', '<p class="cs-pop-err" id="orderError" role="alert"></p>');
  document.querySelector('.place-order-btn').insertAdjacentHTML('afterend', '<p class="cs-note" id="orderTerms"></p>');
  document.querySelector('.sidebar-cart-header h3').textContent = 'Order summary';
  var fee = all('.sidebar-cart-footer .cart-subtotal')[1]; if (fee) fee.remove(); // there is no fee, so there is no line for it
  var cartTotal = function () { return Pricing.cents(state.cart.reduce(function (a, i) { return a + i.price * i.qty; }, 0)); };
  var WAYS = { card: 'Card', paypal: 'PayPal', wave: 'Wave', bank: 'Bank transfer', invoice: 'Invoice' };
  var open = function () { var on = (Platform.settings || {}).pay || { invoice: true }; return Object.keys(WAYS).filter(function (k) { return on[k]; }); };
  // Each message sits under its field, and the first one gets the cursor.
  var CHECK = { checkFirstName: function (v) { return v ? '' : 'Enter your first name.'; }, checkEmail: function (v) { return /^\S+@\S+\.\S+$/.test(v) ? '' : 'Enter an email like name@example.com.'; }, checkPhone: function (v) { return !v || v.replace(/\D/g, '').length >= 7 ? '' : 'Enter the whole number, or leave it empty.'; } };
  function checkField(id) {
    var i = $(id), m = CHECK[id](i.value.trim()), e = $(id + 'Err');
    if (!e) { i.insertAdjacentHTML('afterend', '<small class="cs-field-err" id="' + id + 'Err"></small>'); e = $(id + 'Err'); i.setAttribute('aria-describedby', e.id); }
    e.textContent = m; i.setAttribute('aria-invalid', !!m); return !m;
  }
  Object.keys(CHECK).forEach(function (id) { $(id).addEventListener('change', function () { checkField(id); }); $(id).addEventListener('input', function () { if ($(id).getAttribute('aria-invalid') === 'true') checkField(id); }); });
  ['checkFirstName', 'checkEmail'].forEach(function (id) { $(id).required = true; $(id).closest('.form-group').querySelector('label').insertAdjacentHTML('beforeend', ' <span class="cs-must">required</span>'); });
  after('renderSidebarCart', function () {
    var n = state.cart.reduce(function (a, i) { return a + i.qty; }, 0), t = cartTotal(), b = document.querySelector('.place-order-btn');
    text('sidebarItemCount', n + (n === 1 ? ' item' : ' items')); text('sidebarSubtotal', money(t)); text('sidebarTotal', money(t));
    b.innerHTML = selectedPaymentMethod === 'card' && t ? 'Continue to card payment, ' + money(t) : 'Place order, ' + money(t); b.disabled = !state.cart.length;
    if (!state.cart.length) $('sidebarCartItems').innerHTML = '<p class="cs-note">Your cart is empty.</p><button type="button" class="cs-pop-btn" onclick="goToListing()">See solutions</button>';
    if (state.cart.length === 1) { var one = document.querySelector('.sidebar-cart-item'); if (one) one.classList.add('expanded'); }
  });
  after('proceedToCheckout', function () {
    var on = open(), le = ((Platform.settings || {}).legal || {}).terms;
    all('.payment-method').forEach(function (m) { m.style.display = on.indexOf(m.dataset.method) > -1 ? '' : 'none'; m.setAttribute('role', 'radio'); });
    if (on.indexOf(selectedPaymentMethod) < 0) selectedPaymentMethod = on[0];
    document.querySelector('.payment-icons').style.display = on.indexOf('card') > -1 ? '' : 'none';
    all('.payment-icon').forEach(function (i) { if (i.textContent.trim() === 'PP') i.style.display = on.indexOf('paypal') > -1 ? '' : 'none'; });
    $('orderTerms').innerHTML = /^https:/.test(le || '') ? 'By ordering you agree to our <a target="_blank" rel="noopener" href="' + esc(le) + '">terms</a>.' : ''; text('orderError', '');
    $('floatingCart').style.display = 'flex'; $('gridView').style.display = 'none';
    var u = Platform.user, n = u ? u.name.split(' ') : [], pd = Platform.read('projectDetails', {});
    [['checkFirstName', n[0]], ['checkLastName', n.slice(1).join(' ')], ['checkEmail', u && u.email], ['checkPhone', u && u.phone], ['checkCompany', $('pdCompany').value || pd.company]].forEach(function (x) { if (x[1] && !$(x[0]).value) $(x[0]).value = x[1]; });
    selectPayment(selectedPaymentMethod); reprice(); pushState('checkout');
  });
  // Card numbers are never typed on this site: Stripe shows its own page.
  $('cardFields').innerHTML = '<p class="cs-note" id="cardNote"></p>';
  $('waveFields').innerHTML = '<div class="wave-info"><div class="wave-logo">🌊 Wave Payments</div><p id="waveNote"></p></div>';
  $('waveFields').insertAdjacentHTML('afterend', '<p class="cs-note" id="paypalNote"></p>');
  after('selectPayment', function (m) {
    text('cardNote', 'You enter your card on Stripe’s secure page. We never see or store the number.');
    text('waveNote', 'You get a Wave link as soon as the order is placed.');
    text('paypalNote', m === 'paypal' ? 'You get a PayPal link as soon as the order is placed.' : 'We send you an invoice with the ways to pay. Nothing is charged now.');
    $('paypalNote').style.display = m === 'paypal' || m === 'invoice' ? 'block' : 'none';
    all('.payment-method').forEach(function (x) { x.setAttribute('aria-checked', x.dataset.method === m); });
    $('nextPay').innerHTML = { card: '<strong>You pay by card</strong><span>The secure card page opens right after this.</span>', bank: '<strong>You transfer the amount</strong><span>The bank details show on the next screen.</span>', invoice: '<strong>We send you an invoice</strong><span>It lists the ways to pay.</span>' }[m] || '<strong>You pay with ' + WAYS[m] + '</strong><span>The link shows on the next screen.</span>';
    if ($('checkoutView').classList.contains('active')) renderSidebarCart();
  });
  window.loadBankDetails = function () {
    ['bankName', 'bankAccName', 'bankAccNum', 'bankRouting', 'bankRef'].forEach(function (id) { text(id, 'Shown after you order'); });
  };
  window.placeOrder = async function () {
    var c = { firstName: $('checkFirstName').value.trim(), lastName: $('checkLastName').value.trim(), email: $('checkEmail').value.trim(), phone: $('checkPhone').value.trim(), company: $('checkCompany').value.trim() };
    text('orderError', '');
    if (!state.cart.length) return text('orderError', 'Your cart is empty.');
    var bad = Object.keys(CHECK).filter(function (id) { return !checkField(id); });
    if (bad.length) { $(bad[0]).focus(); return text('orderError', 'Check the fields marked in red.'); }
    if ($('paymentLoading')) return;
    var body = { lines: state.cart.map(function (i) { return Object.assign({}, i.line, { qty: i.qty }); }), customer: c, project: Platform.read('projectDetails', {}), method: selectedPaymentMethod, expect: cartTotal(), back: location.origin + location.pathname };
    // The same order sent again keeps its number, so a lost answer or a second click cannot order twice.
    var same = JSON.stringify(body), once = Platform.read('cs_once', null);
    if (!once || once.of !== same) { once = { of: same, id: Array.from(crypto.getRandomValues(new Uint8Array(18)), function (x) { return x.toString(16).padStart(2, '0'); }).join('') }; Platform.write('cs_once', once); }
    showPaymentLoading('Placing your order...');
    try {
      var r = await Platform.api('order', Object.assign({ once: once.id }, body));
      Platform.write('cs_orders', [{ ref: r.ref, token: r.token }].concat(Platform.read('cs_orders', [])).slice(0, 20));
      var failed = 0;
      if (files.length && Platform.user) for (var f of files) await Platform.upload(f, { folder: 'Order ' + r.ref, order: r.ref }).catch(function () { failed++; });
      files = []; listFiles();
      hidePaymentLoading();
      if (r.url) return location.assign(r.url); // the cart is emptied when Stripe sends the customer back as paid
      localStorage.removeItem('cs_once'); clearCartAndReturn(); triggerConfetti();
      showOrder(r, c.email, failed);
    } catch (e) {
      hidePaymentLoading();
      if (e.status === 409 && e.body.items) { e.body.items.forEach(function (n, i) { if (state.cart[i]) state.cart[i].price = n.price; }); updateCartUI(); }
      if (e.status === 401 && B.needLogin) { showToast(e.message); return B.needLogin(placeOrder); }
      text('orderError', e.message); $('orderError').scrollIntoView({ block: 'center' });
    }
  };
  function payHtml(r) {
    var b = r.bank, row = function (k, v) { return v ? '<div class="bank-detail"><span>' + k + '</span><strong>' + esc(v) + '</strong></div>' : ''; };
    return (r.link && /^https:/.test(r.link) ? '<p><a class="cs-pop-btn main" target="_blank" rel="noopener" href="' + esc(r.link) + '">Pay ' + money(r.total) + ' now</a></p>' : '') +
      (b ? '<div class="bank-info"><h4>Transfer ' + money(r.total) + ' to</h4>' + row('Bank', b.bankName) + row('Account name', b.accountName) + row('Account number', b.accountNumber) + row('Routing number', b.routingNumber) + row('Reference', r.ref) + '<p class="cs-note">Write the reference in your transfer, so we can match it.</p></div>' : '');
  }
  // An order that is still open can be paid later, also in another way than first chosen.
  B.pay = function (ref, token, first) {
    var on = open();
    pop({ title: 'Pay order ' + ref, html: B.field('Pay with', 'method', { options: on.map(function (k) { return [k, WAYS[k]]; }), value: on.indexOf(first) > -1 ? first : on[0] }), ok: 'Continue', onOk: async function (w, d) {
      var r = await Platform.api('orderPay', { ref: ref, token: token || '', method: d.method, back: location.origin + location.pathname });
      if (r.url) { location.assign(r.url); return false; }
      pop({ title: 'Pay order ' + ref, html: (r.notice ? '<p>' + esc(r.notice) + '</p>' : '') + payHtml(r) }); return false;
    } });
  };
  function showOrder(r, email, failed) {
    pop({
      title: 'Order received', cancel: 'Close', ok: 'View order', wide: true, onOk: function () { B.viewOrder(r.ref, r.token); return false; },
      html: steps(4) + '<p>Order <strong>' + esc(r.ref) + '</strong>, total <strong>' + money(r.total) + '</strong>.</p>' + (r.notice ? '<p>' + esc(r.notice) + '</p>' : '') +
        payHtml(r) +
        '<p>' + (r.mailed ? 'We sent a confirmation to ' + esc(email) + '.' : 'Keep your order number. We will write to ' + esc(email) + '.') + '</p>' + (failed ? '<p>' + failed + ' file(s) could not be uploaded. Add them in your account under Files.</p>' : '')
    });
  }
  var STATUS = B.STATUS = { pending_payment: 'Waiting for payment', paid: 'Paid', in_progress: 'In progress', delivered: 'Delivered', cancelled: 'Cancelled' };
  B.orderHtml = function (o, token) {
    return '<p><strong>' + esc(o.ref) + '</strong> • ' + STATUS[o.status] + ' • ' + money(o.total) + '</p>' + (o.status === 'pending_payment' && open().join() !== 'invoice' ? '<p><button type="button" class="cs-pop-btn main" onclick="Bridge.pay(\'' + esc(o.ref) + '\',\'' + esc(token || '') + '\',\'' + esc(o.method) + '\')">Pay ' + money(o.total) + '</button></p>' : '') + o.items.map(function (i) { return '<div class="bank-detail"><span>' + esc(i.name) + (i.qty > 1 ? ' ×' + i.qty : '') + '</span><strong>' + money(i.price * i.qty) + '</strong></div>'; }).join('') +
      (o.milestones && o.milestones.length ? '<h4>Steps</h4>' + o.milestones.map(function (m, i) { return '<div class="bank-detail"><span>' + esc(m.name) + '</span><strong>' + esc(m.status) + (m.status === 'in review' && Platform.user ? ' <button type="button" class="cs-link" onclick="Bridge.review(\'' + esc(o.ref) + '\',' + i + ')">Review</button>' : '') + '</strong></div>'; }).join('') : '') + (o.note ? '<p>' + esc(o.note) + '</p>' : '');
  };
  B.viewOrder = async function (ref, token) {
    try { var o = (await Platform.api('orderGet', { ref: ref, token: token || '' })).order; pop({ title: 'Your order', html: B.orderHtml(o, token), wide: true }); return o; } catch (e) { pop({ title: 'Your order', html: '<p>' + esc(e.message) + '</p>' }); }
  };
  after('clearCartAndReturn', function () { $('projectDetailsView').classList.remove('active'); window.scrollTo(0, 0); });

  // ---- browser back button ----
  var popping = false;
  patch('pushState', function (orig) { return function (page, data) { if (!popping && (history.state || {}).page !== page || (data || {}).id !== ((history.state || {}).data || {}).id) { if (!popping) orig(page, data); } }; });
  history.replaceState(history.state || { page: 'listing' }, '');
  window.addEventListener('popstate', function (e) {
    popping = true; setTimeout(function () { popping = false; }, 1200);
    var page = (e.state || {}).page;
    if (page === 'campaign') return openCampaignBuilder(e.state.data.i);
    if (page === '360') return open360BuilderPage();
    if (page !== 'builder') { B.leave(); if (!page) goHome(); }
  });
  after('goHome', function () { B.leave(); $('floatingActions').style.display = 'flex'; $('saveSolutionBtn').classList.remove('active'); });
  after('goToListing', function () { B.leave(); });

  // ---- start ----
  applyCatalog();
  B.ready = new Promise(function (r) { document.addEventListener('DOMContentLoaded', r); });
  // V6 opens its quiz 4.5 seconds after every load. It now waits for a first visit and never covers something you opened.
  B.ready.then(function () { setTimeout(function () {
    var used = Platform.read('cs_quiz', 0) || $('csPop') || (location.hash && location.hash !== '#listing') || all('.builder-view.active,.campaign-360-page.active,.campaign-builder-view.active,.login-view.active,.account-view.active,.modal.active,.checkout-view.active').length;
    if (used) $('aiPopup').classList.remove('active'); Platform.write('cs_quiz', 1);
  }, 4500); });
  // A picture that cannot load leaves the listing colors instead of a broken icon.
  document.addEventListener('error', function (e) { if (e.target.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true);
  B.ready.then(function () {
    state.cart = Platform.cart.get().filter(function (i) { return i && i.line; });
    updateCartUI(); counts(); all('.sort-option').forEach(function (o) { o.classList.toggle('active', o.dataset.sort === 'popular'); }); reach();
    return Platform.load();
  }).then(function () {
    applyCatalog(); reprice(); counts(); renderCategoryPills(); renderPageFilters();
    if (currentListingView === 'solutions') refilter(); else renderCampaignCards();
    marks(); if (B.onSettings) B.onSettings();
  }).catch(function (e) { console.warn('Showing the built-in catalog:', e.message); }).then(function () { if (B.onStart) B.onStart(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { state.cart = Platform.cart.get(); updateCartUI(); } });
})();
