// Part 4: "view details" on every builder choice, extra sections in the marketplace windows, light and dark, the login wall, and the admin preview.
(function () {
  'use strict';
  var B = Bridge, $ = B.$, all = B.all, after = B.after, patch = B.patch, svc = B.svc, cat = window.CS_CATALOG, esc = Platform.esc, money = Platform.money, root = document.documentElement;

  // ---- details of one builder choice ----
  // What the price rules know about a choice: { title, image, facts, about }
  function known(at, group, name) {
    var s = svc(at), r = { title: name, image: '', facts: [], about: '' }, find = function (l) { return (l || []).map(Pricing.opt).find(function (o) { return o.name === name; }); }, o, v;
    var adds = function (p) { r.facts.push(['Price', !p ? 'Included' : (p > 0 ? '+' : '−') + money(Math.abs(p))]); };
    if (/^(types|pages|features)$/.test(group)) { o = find((s && s[group === 'features' ? 'featureOptions' : group]) || cat[group]); if (o) { adds(o.price); r.image = o.image; } }
    else if (cat.cb[group]) { o = find(cat.cb[group].filter(function (x) { return typeof x === 'object'; })); if (o) r.image = o.image; if (group === 'focus') r.about = 'Does not change the price'; }
    else if (group === 'mode') { o = find(Pricing.varsFor(cat, at).modes); if (o) adds(o.price); }
    else if (group === 'var' || /^var-/.test(group)) {
      v = Pricing.varsFor(cat, at).vars.find(function (x) { return x.id === (group === 'var' ? name : group.slice(4)); });
      if (v && group === 'var') { r.title = v.label; if (v.type === 'number') { r.facts.push(['You can choose', v.min + ' to ' + v.max], ['Included at the start', String(v.default)]); if (v.priceEach) r.facts.push(['Each one more', money(v.priceEach)]); } else r.facts.push(['Choices', v.options.map(function (x) { return Pricing.opt(x).name; }).join(', ')]); }
      else if (v) { r.title = v.label + ': ' + name; o = find(v.options); if (o) adds(o.price); }
    }
    if (r.about) r.facts.push(['Price', r.about]);
    return r;
  }
  B.details = function (at, group, name, choose) {
    var k = known(at, group, name), d = Details.find(cat, at, group, name), s = svc(at) || B.camp(at);
    if (s) k.facts.unshift(['Part of', s.name]);
    if (!d) d = { text: 'Ask our team what this includes for your project. We answer by email.' };
    B.pop({ title: k.title, html: Details.html(d, k), ok: choose && 'Choose this', onOk: choose });
  };
  B.eye = function (at, group, name, label) { return '<button type="button" class="eye-btn cs-eye" data-eye data-at="' + esc(at) + '" data-group="' + esc(group) + '" data-name="' + esc(name) + '" title="View details" aria-label="Details: ' + esc(label || name) + '">👁</button>'; };
  // Runs before the click handlers of the card the button sits on.
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-eye]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var d = b.dataset, card = b.closest('.option,.feature,.industry-option,.cb-budget-point');
    B.details(d.at, d.group, d.name, card && !card.classList.contains('selected') ? function () { card.click(); } : null);
  }, true);
  function eyes(sel, at, group) { all(sel).forEach(function (o) { var old = o.querySelector('.eye-btn'); if (old) old.remove(); o.insertAdjacentHTML('afterbegin', B.eye(at, group, o.dataset.name || o.dataset.value)); }); }
  after('renderSteps', function () {
    var id = state.currentService.id;
    eyes('#step1 .option', id, 'types'); eyes('#step2 .industry-option', id, 'industries'); eyes('#step3 .option', id, 'pages'); eyes('#step4 .feature', id, 'features');
  });
  after('renderCBSteps', function () {
    eyes('#cbStep1 .option', '', 'focus'); eyes('#cbStep2 .industry-option:not(.special-sector)', '', 'departments'); eyes('#cbStep2 .special-sector', '', 'sectors');
    eyes('#cbStep4 .cb-timeline-opt', '', 'timeline'); eyes('#cbStep4 .cb-budget-point', '', 'budget');
  });

  // ---- demo gallery between the title and the first step ----
  after('renderSteps', function () { Demo.after(document.querySelector('#builderView .builder-header'), state.currentService.id, cat); });
  after('renderCBSteps', function () { Demo.after(document.querySelector('#campaignBuilderView .builder-header'), 'builder-campaign', cat); });
  after('open360BuilderPage', function () { Demo.after($('c360Ticker'), 'builder-360', cat); });

  // ---- marketplace windows: extra sections and bundles ----
  B.sections = function (x) {
    return ((x && x.sections) || []).concat(x && x.noShared ? [] : cat.sections || []).map(function (s) {
      return '<section>' + (s.title ? '<h4>' + esc(s.title) + '</h4>' : '') + (s.text ? '<p>' + esc(s.text) + '</p>' : '') + ((s.items || []).length ? '<ul>' + s.items.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>' : '') + '</section>';
    }).join('');
  };
  function bundles(c) {
    return !(c.bundles || []).length ? '' : '<section><h4>Bundles</h4>' + c.bundles.map(function (b) { var d = Details.find(cat, c.id, 'bundle', b.name); return '<details class="cs-bundle"><summary><span>' + esc(b.name) + '</span><strong>' + money(b.price) + '</strong></summary>' + Details.html(Object.assign({ items: b.deliverables }, d, d && d.items ? {} : { items: b.deliverables })) + '</details>'; }).join('') + '</section>';
  }
  function tail(box, x, more) { if (!box || !x) return; var h = Demo.html(Demo.of(cat, x.id)) + (more || '') + B.sections(x) + '<section class="cs-share"><button type="button" class="cs-pop-btn" onclick="Bridge.share(\'' + (x.services ? 'campaign-' : 'solution-') + x.id + '\')">' + Icon('link') + ' Get my link for this</button><small>Share it and earn on what it sells.</small></section>'; if (h) { box.insertAdjacentHTML('beforeend', '<div class="cs-sections">' + h + '</div>'); Demo.fit(); } }
  var scroller = function (id) { var m = $(id); return m && m.querySelector('[style*="overflow-y:auto"]'); };
  after('showServiceModal', function (id) { var t = $('tabOverview'), old = t.querySelector('.cs-sections'); if (old) old.remove(); tail(t, svc(id)); });
  after('viewPresetCampaign', function (i) { var c = presetCampaigns[i]; if (c) tail(scroller('campaignDetailModal'), c, bundles(c)); });
  after('view360ServiceDetails', function (id) { tail(scroller('sol360DetailModal'), svc(id)); });
  after('viewBundleSvcDetails', function (b, i) { var g = campaign360BundleGroups[b], s = g && g.servicesList && g.servicesList[i]; if (s) tail(scroller('svcDetailModal'), svc(s.id)); });
  after('viewCBSingleDetails', function (id) { tail($('cbDetailBody'), svc(id)); });
  after('viewCBBundleDetails', function (i) { var c = presetCampaigns[i]; if (c) tail($('cbDetailBody'), c, bundles(c)); });

  // ---- light and dark ----
  all('.nav-right').forEach(function (n) { n.insertAdjacentHTML('beforeend', Theme.button('cs-theme cs-nav-theme')); });
  document.querySelector('.cs-account-links').insertAdjacentHTML('afterbegin', Theme.button('cs-theme'));
  document.querySelector('.login-header').insertAdjacentHTML('afterbegin', Theme.button('login-close cs-theme'));
  var side = document.querySelector('.sidebar-logo'); if (side) side.insertAdjacentHTML('afterend', '<div class="cs-side-theme">' + Theme.button('cs-theme') + '</div>');
  Theme.paint();

  // ---- login wall ----
  B.walled = root.classList.contains('cs-wall');
  B.wall = function () {
    if (Platform.settings) B.walled = Platform.settings.wall !== false && !Platform.read('cryptic_token', '');
    root.classList.toggle('cs-wall', B.walled);
    if (B.walled) { text($('signupForm').classList.contains('active') ? 'Create Your Account' : 'Log in to CrypticSavants', 'Log in or create a free account to see solutions, campaigns and builders'); if (!$('csPop') && !$('loginView').contains(document.activeElement)) $($('signupForm').classList.contains('active') ? 'signupName' : 'loginEmail').focus(); }
  };
  function text(h, p) { document.querySelector('.login-header h2').textContent = h; document.querySelector('.login-header p').textContent = p; }
  after('updateAuthUI', B.wall);
  if (B.walled) B.wall();

  // ---- live preview inside the admin page ----
  // The admin shows this page in a frame and hands over the draft, so the preview is the real window.
  var framed = false; try { framed = /[?&]preview\b/.test(location.search) && window.parent !== window && !!window.parent.CSPreview; } catch (e) { /* another site is framing this page */ }
  if (!framed) return;
  root.classList.add('cs-preview');
  document.addEventListener('click', function (e) { if (!e.target.closest('.modal-tab,.cs-bundle summary,.builder-view .step,.campaign-builder-view .step,.cs-pop')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  window.addEventListener('message', function (e) {
    if (e.source !== window.parent || e.origin !== location.origin || !e.data || !e.data.preview) return;
    var w = e.data, tab = all('.modal-tab').findIndex(function (t) { return t.classList.contains('active'); });
    Object.assign(cat, w.catalog); B.applyCatalog(); B.closePop(); closeModal(); if ($('campaignDetailModal')) $('campaignDetailModal').remove();
    var at = presetCampaigns.findIndex(function (c) { return c.id === w.id; }); root.dataset.show = w.show;
    if (w.show === 'page') { if (!$('gridView').offsetParent || w.fresh) { B.leave(); goHome(); window.scrollTo(0, 0); } return; }
    if (w.show === 'project') { B.showing = w.id ? [{ kind: w.preview === 'service' ? 'solution' : 'campaign', id: w.id }] : []; var y = window.scrollY; showProjectDetails(); window.scrollTo(0, y); return; }
    if (w.show === 'card') {
      B.leave(); goHome(); if (w.preview === 'service') { switchListingView('solutions'); filterByPageTab(w.id); } else switchListingView('campaigns');
      return all('#serviceGrid .service-card').forEach(function (c) { c.hidden = w.preview !== 'service' && c.dataset.campaignId !== String(at); });
    }
    if (w.show === 'builder') {
      if (w.preview === 'service') { if (!$('builderView').classList.contains('active') || (state.currentService || {}).id !== w.id || w.fresh) startBuilder(w.id); } else openCampaignBuilder(at);
      return setTimeout(function () {
        var n = w.step || (w.preview === 'service' ? 1 : 3), box = $((w.preview === 'service' ? 'step' : 'cbStep') + n); if (!box) return;
        all('.builder-view .step,.campaign-builder-view .step').forEach(function (s) { s.classList.remove('locked', 'active'); }); box.classList.add('active'); box.scrollIntoView({ block: 'start' }); window.scrollBy(0, -80);
      }, 700);
    }
    if ($('builderView').classList.contains('active') || $('campaignBuilderView').classList.contains('active')) { B.leave(); goHome(); }
    if (w.preview === 'service') { showServiceModal(w.id); if (tab > 0) all('.modal-tab')[tab].dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    else viewPresetCampaign(at);
  });
  patch('showAiPopup', function () { return function () {}; });
  var start = B.onStart; B.onStart = async function () { await start(); window.parent.CSPreview(); };
})();
