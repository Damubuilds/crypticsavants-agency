// Part 2: campaign panel, campaign builder, 360 builder and resale.
(function () {
  'use strict';
  var B = Bridge, $ = B.$, all = B.all, text = B.text, patch = B.patch, after = B.after, svc = B.svc, tryPrice = B.tryPrice, weeksText = B.weeksText;
  var cat = window.CS_CATALOG, esc = Platform.esc, money = Platform.money;
  var clone = function (x) { return JSON.parse(JSON.stringify(x)); };
  var open360 = function () { return $('campaign360Page').classList.contains('active'); };
  var openCB = function () { return $('campaignBuilderView').classList.contains('active'); };
  var uniq = function (l) { return Array.from(new Set(l)); };

  // ---- saved builds: one list for the panel, the campaign builder and the 360 builder ----
  function buildOf(entry) { return entry.line ? tryPrice(entry.line) : tryPrice({ kind: 'build', name: entry.name, items: entry.services.filter(function (s) { return s && s.id; }).map(B.serviceLine) }); }
  function saveBuild(entry, at) {
    var list = B.savedCampaigns(), i = at ? list.findIndex(function (x) { return x.uid === at; }) : -1;
    entry.uid = i > -1 ? at : Date.now(); entry.date = new Date().toLocaleDateString();
    if (i > -1) list[i] = Object.assign({ fav: list[i].fav }, entry); else list.push(entry);
    Platform.write('savedCampaigns', list);
    addActivity('💾', 'Saved "' + entry.name + '"'); refreshLists(); if (B.sync) B.sync();
    showToast('💾 Saved: ' + entry.name + (Platform.user ? '' : ' (on this device. Log in to keep it in your account)'));
    return entry.uid;
  }
  function refreshLists() { renderSavedSolutions(); renderCampaignManager(); updateDashboardCounts(); text('campaignsCount', B.allCampaigns().length); }
  // Saved totals follow the live prices.
  B.refreshSaved = function () {
    var list = B.savedCampaigns().filter(function (c) { return c && Array.isArray(c.services); });
    list.forEach(function (c) {
      c.uid = c.uid || Date.now() + Math.random(); c.name = B.plain(c.name) || 'Campaign';
      var lines = tryLines(c); if (lines) c.total = lines;
    });
    Platform.write('savedCampaigns', list);
  };
  function tryLines(c) {
    if (c.line) { var r = tryPrice(c.line); return r && r.price; }
    var p = c.services.map(function (s) { return s && s.id ? tryPrice(B.serviceLine(s)) : null; });
    return p.every(Boolean) ? p.reduce(function (a, x) { return a + x.price; }, 0) : 0;
  }
  // Opens a saved build in the builder it came from.
  window.loadCampaign = window.viewCampaignDetails = function (i) {
    var c = B.savedCampaigns()[i]; if (!c) return;
    closeAccount();
    if (c.c360) return open360With(c);
    if (c.cb) return openCampaignBuilder(clone(c));
    campaignServices = clone(c.services); $('campaignName').value = c.name; renderCampaignServices(); B.openFloat(); showToast('Campaign loaded');
  };
  window.editSavedCampaign = window.loadCampaign;
  window.deleteSavedCampaign = function (i) {
    var c = B.savedCampaigns()[i]; if (!c) return;
    B.pop({ title: 'Delete "' + c.name + '"?', html: '<p>This removes the saved campaign. Orders you already placed stay.</p>', cancel: 'Keep it', ok: 'Delete', onOk: function () {
      var l = B.savedCampaigns(); l.splice(i, 1); Platform.write('savedCampaigns', l); refreshLists(); if (B.sync) B.sync();
      if (currentListingView === 'campaigns') renderCampaignCards(); showToast('Campaign deleted');
    } });
  };

  // ---- campaign panel ----
  function panelItem(line) { var s = svc(line.id), r = B.price(line); return { id: s.id, name: s.name, category: s.category, subtitle: s.subtitle, price: s.price, customTotal: r.price, timeline: r.timeline, line: line }; }
  function addToPanel(line) {
    if (campaignServices.some(function (s) { return s.id === line.id; })) { showToast('Already in campaign'); return false; }
    campaignServices.push(panelItem(line)); renderCampaignServices(); showToast('Added to campaign'); return true;
  }
  window.addToCampaignFixed = window.addToCampaignFromCard = function (id) { if (svc(id)) addToPanel({ kind: 'solution', id: id }); };
  window.addToCampaignFromBuilder = function () {
    var l = B.buildLine(); if (!l) return showToast('Choose a type and pages first');
    if (B.editing) { var done = B.editing; B.editing = null; B.added = JSON.stringify(l); return done(l); }
    B.added = JSON.stringify(l);
    var i = campaignServices.findIndex(function (s) { return s.id === l.id; });
    if (i > -1) { campaignServices[i] = panelItem(l); renderCampaignServices(); showToast('Campaign updated with this build'); } else addToPanel(l);
    B.openFloat();
  };
  window.editCampaignService = function (i) {
    var s = campaignServices[i]; if (!s) return;
    if ($('campaignFloat').classList.contains('active')) toggleCampaignFloat();
    startBuilder(s.id, s.line, function (l) { campaignServices[i] = panelItem(l); renderCampaignServices(); showToast('Campaign updated'); B.openFloat(); });
  };
  window.updateCampaignBadge = function () { if (window.CS) CS.sync(); };
  window.estimateCampaignTimeline = function () { return campaignServices.length ? weeksText(Pricing.longest(campaignServices.map(function (s) { return s.timeline || (svc(s.id) || {}).timeline || ''; }))) : '—'; };
  after('renderCampaignServices', function () { Platform.write('activeCampaign', campaignServices); renderCampaignManager(); });
  function refreshPanel() {
    campaignServices = campaignServices.filter(function (s) { return s && svc(s.id); }).map(function (s) { var l = B.serviceLine(s); return tryPrice(l) ? panelItem(l) : panelItem({ kind: 'solution', id: s.id }); });
    renderCampaignServices();
  }
  window.saveCampaign = function () {
    if (!campaignServices.length) return showToast('Add services first');
    var name = B.plain($('campaignName').value) || 'Campaign #' + (B.savedCampaigns().length + 1), same = B.savedCampaigns().find(function (c) { return c.name === name && !c.cb && !c.c360; });
    saveBuild({ name: name, services: clone(campaignServices), total: campaignServices.reduce(function (a, s) { return a + (s.customTotal || s.price); }, 0), timeline: Pricing.longest(campaignServices.map(function (s) { return s.timeline || ''; })) }, same && same.uid);
  };
  window.clearActiveCampaign = function () { campaignServices = []; $('campaignName').value = ''; renderCampaignServices(); showToast('Campaign cleared'); };

  // What "launch", "preview" and "add" act on: the builder that is open, or the panel.
  function current() {
    if (open360()) { var l = line360(); return l && { name: l.name, lines: [l] }; }
    if (openCB()) { var c = cbLine(); return c && { name: c.name, lines: [c] }; }
    return campaignServices.length ? { name: B.plain($('campaignName').value) || 'Your campaign', lines: campaignServices.map(B.serviceLine) } : null;
  }
  var nothing = function () { showToast('Add at least one solution first'); };
  window.previewCampaign = function () {
    var c = current(); if (!c) return nothing();
    var t = Pricing.total(c.lines, cat, { admin: B.isAdmin() }), one = t.items.length === 1 && t.items[0].lines, rows = one || t.items;
    B.pop({
      title: c.name, wide: true, cancel: 'Close', ok: 'Launch campaign', onOk: function () { B.closePop(); launchCampaign(); return false; },
      html: rows.map(function (i) { return '<div class="bank-detail"><span>' + esc(i.name) + (i.desc ? '<br><small>' + esc(i.desc) + '</small>' : '') + '</span><strong>' + money(i.price * i.qty) + '</strong></div>'; }).join('') +
        (one && t.items[0].discount ? '<div class="bank-detail"><span>Bundle discount (' + cat.discount + '%)</span><strong>−' + money(t.items[0].discount) + '</strong></div>' : '') +
        '<div class="bank-detail"><span>Timeline</span><strong>' + weeksText(Pricing.longest(rows.map(function (i) { return i.timeline || ''; }))) + '</strong></div><div class="bank-detail"><span>Total</span><strong>' + money(t.total) + '</strong></div>'
    });
  };
  window.launchCampaign = function () { var c = current(); if (!c) return nothing(); if (B.add(c.lines, 1, true)) { if ($('campaignFloat').classList.contains('active')) toggleCampaignFloat(); goToCheckout(); } };

  // ---- campaign cards ----
  window.addCampaignTo360 = function (i) {
    if (i == null) {
      var l = cbLine(); if (!l) return nothing();
      if (B.cbDone) { var done = B.cbDone; B.cbDone = null; return done(clone(l)); }
      var at = clone(l.items); closeCampaignBuilder(); at.forEach(function (x) {
        if (x.kind !== 'campaign') return push360(x);
        var i = campaign360BundleGroups.findIndex(function (g) { return g.whole && g.line.id === x.id; }); pushGroup(x);
        if (i > -1) campaign360BundleGroups[i] = campaign360BundleGroups.pop(); // the same campaign again is an update
      });
      return show360();
    }
    var c = B.allCampaigns()[i]; if (!c) return;
    if (i < presetCampaigns.length) return addFullCampaignTo360(i);
    if (c.c360) return open360With(c);
    (c.line ? c.line.items : c.services.map(B.serviceLine)).forEach(function (x) { if (x.kind === 'campaign') pushGroup(x); else push360(x); });
    show360();
  };
  window.addFullCampaignTo360 = function (i) {
    var c = presetCampaigns[i]; if (!c) return;
    if (campaign360BundleGroups.some(function (g) { return g.name === c.name; })) return showToast('Campaign already added');
    pushGroup({ kind: 'campaign', id: c.id }); show360(); showToast('✅ ' + c.name + ' added'); triggerConfetti();
  };
  window.addBundleToBuilder = function (ci, bi) {
    var c = presetCampaigns[ci]; if (!c || bi == null) return addCampaignTo360(ci);
    if (campaign360BundleGroups.some(function (g) { return g.name === c.bundles[bi].name; })) return showToast('Bundle already added');
    pushGroup({ kind: 'campaign', id: c.id, bundles: [bi] }); show360(); showToast('✅ Bundle added'); triggerConfetti();
  };
  window.add360Campaign = window.addFullCampaignTo360;
  // A campaign can name solutions that are not sold on their own; V6 showed those as an id at $0.
  after('viewPresetCampaign', function (i) {
    var c = presetCampaigns[i], m = $('campaignDetailModal'); if (!m) return;
    c.services.filter(function (id) { return !svc(id); }).forEach(function (id) { all('span', m).forEach(function (s) { if (s.textContent.trim() === '📦 ' + id) { s.textContent = '📦 ' + B.title(id); if (s.nextElementSibling) s.nextElementSibling.textContent = 'Included'; } }); });
  });

  // ---- campaign builder ----
  var pending = null, VARS = 'Vars';
  // Everything in the campaign that has its own variations and variables.
  function cbParts() {
    var out = [];
    cbState.selectedBundles.forEach(function (i) {
      var c = presetCampaigns[i];
      if (cat.variables[c.id]) out.push({ key: 'c:' + c.id, id: c.id, name: c.name, of: 'Campaign' });
      c.services.filter(svc).forEach(function (id) { out.push({ key: 'c:' + c.id + ':' + id, id: id, name: B.title(id), of: c.name }); });
    });
    cbState.selectedSingles.forEach(function (id) { out.push({ key: 's:' + id, id: id, name: B.title(id), of: 'Single solution' }); });
    return out.filter(function (p) { return B.hasVars(p.id); });
  }
  function cbLine() {
    var v = cbState.vars || {}, items = cbState.selectedBundles.map(function (i) {
      var c = presetCampaigns[i], ids = c.services.filter(svc), l = { kind: 'campaign', id: c.id };
      if (ids.some(function (id) { return v['c:' + c.id + ':' + id]; })) l.services = ids.map(function (id) { return { id: id, vars: v['c:' + c.id + ':' + id] || null }; });
      if (v['c:' + c.id]) l.vars = v['c:' + c.id];
      return l;
    }).concat(cbState.selectedSingles.map(function (id) { return { kind: 'solution', id: id, vars: v['s:' + id] || null }; }));
    return items.length ? { kind: 'build', name: cbState.name || $('cbBuilderTitle').textContent, items: items } : null;
  }
  function cbVarsBody() {
    var list = cbParts();
    if (!list.length) return '<p class="cs-note">Add a bundle or solution in step 3 to customize it here.</p>';
    return '<div class="cb-accordion-steps">' + list.map(function (p, n) {
      var v = cbState.vars[p.key], x = Pricing.varsPrice(cat, p.id, v);
      return '<div class="cb-accordion' + (v ? ' completed' : '') + (cbState.openVars === p.key ? ' open' : '') + '" data-key="' + esc(p.key) + '"><div class="cb-acc-header" onclick="Bridge.cbAcc(this)"><div class="cb-acc-num">' + (n + 1) + '</div><div class="cb-acc-info"><h4>' + esc(p.name) + '</h4><span class="cb-acc-hint">' + esc(v ? Pricing.varsNote(cat, p.id, v) : p.of + ' • Standard setup') + '</span></div>' + (x ? '<span class="cs-var-price">' + (x > 0 ? '+' : '−') + money(Math.abs(x)) + '</span>' : '') + '<span class="cb-acc-arrow">▼</span></div><div class="cb-acc-content">' + B.varsHtml(p.id, v, 'cb', p.key) + '</div></div>';
    }).join('') + '</div>';
  }
  B.cbAcc = function (h) {
    var a = h.parentElement, on = !a.classList.contains('open');
    all('#cbStepVars .cb-accordion').forEach(function (x) { x.classList.remove('open'); });
    a.classList.toggle('open', on); cbState.openVars = on ? a.dataset.key : null;
  };
  B.scopes.cb = {
    get: function (k) { return cbState.vars[k]; },
    set: function (k, v) {
      cbState.vars[k] = v; completeCBStep(VARS);
      var a = all('#cbStepVars .cb-accordion').find(function (x) { return x.dataset.key === k; }), p = cbParts().find(function (x) { return x.key === k; });
      a.classList.add('completed'); a.querySelector('.cb-acc-hint').textContent = Pricing.varsNote(cat, p.id, v);
      text('cbStepVarsInfo', Object.keys(cbState.vars).length + ' customized'); updateCBTotal();
    }
  };
  patch('renderCBSteps', function (orig) {
    return function () {
      var p = pending || {}; pending = null;
      Object.assign(cbState, { selectedBundles: [], selectedSingles: [], vars: {}, firstSelection: true }, p);
      cbState.selectedBundles = cbState.selectedBundles.filter(function (i) { return presetCampaigns[i]; });
      cbState.selectedSingles = cbState.selectedSingles.filter(svc);
      cbState.bundles = cbState.selectedBundles.map(function (i) { return presetCampaigns[i]; });
      cbState.solutions = cbState.selectedSingles.map(svc);
      orig();
      $('cbStep3').insertAdjacentHTML('afterend', '<div class="step locked cb-optional-step" id="cbStepVars"><div class="step-header" onclick="toggleCBStep(\'Vars\')"><div class="step-title-area"><div class="step-num">3.1</div><span class="step-label">Customize Solutions</span><span class="optional-tag">OPTIONAL</span></div><div class="step-info"><span class="step-selected" id="cbStepVarsInfo">Standard setup</span><span class="step-arrow">▼</span></div></div><div class="step-body"><div class="step-content" id="cbVarsBody"></div></div></div>');
      all('#cbStep5 .cb-doc-type').forEach(function (t) { if (t.textContent === 'XLSX') t.textContent = 'CSV'; });
      if (cbState.focus) { var f = all('#cbStep1 .option').find(function (o) { return o.dataset.value === cbState.focus; }); if (f) { f.classList.add('selected'); text('cbStep1Info', cbState.focusName); text('cbSumFocus', cbState.focusName); completeCBStep(1); unlockCBStep(2); unlockCBStep(3); } } else { text('cbSumFocus', '—'); text('cbSumTimeline', '—'); }
      if (cbState.departments.length) { all('#cbStep2 .industry-option').forEach(function (o) { o.classList.toggle('selected', cbState.departments.indexOf(o.dataset.value) > -1); }); text('cbStep2Info', cbState.departments.length + ' selected'); completeCBStep(2); }
      if (cbState.timeline) { var t = all('#cbStep4 .cb-timeline-opt').find(function (o) { return o.dataset.value === cbState.timeline; }); if (t) { t.classList.add('selected'); text('cbSumTimeline', cbState.timelineName); } }
      if (cbState.budget) all('#cbStep4 .cb-budget-point').forEach(function (o, i) { if (o.dataset.value === cbState.budget) { o.classList.add('selected'); $('cbBudgetFill').style.width = (i + 1) / cbBudgetOpts.length * 100 + '%'; } });
      if (cbState.timeline && cbState.budget) { text('cbStep4Info', cbState.timelineName); }
      updateCBStep3Count(); if (cbState.timeline && cbState.budget) checkCBStep4Complete();
      updateCBTotal(); updateCBProgress();
    };
  });
  // Opens blank, with a ready campaign (its number), or with a saved build.
  patch('openCampaignBuilder', function (orig) {
    return function (what, done) {
      B.leave(); B.cbDone = done || null; cbSaved = null;
      if (typeof what === 'object' && what) { pending = clone(what.cb); pending.name = what.name; cbSaved = what.uid; } else if (presetCampaigns[what]) pending = { selectedBundles: [what], name: presetCampaigns[what].name };
      var kept = pending && pending.name;
      orig(typeof what === 'number' ? what : undefined);
      if (kept) { text('cbBuilderTitle', kept); text('cbSummaryBadge', kept); }
      B.cbNote();
    };
  });
  var cbSaved = null;
  // A saved build remembers its campaigns by id, because their order can change.
  function cbKeep() { var c = clone(cbState); ['bundles', 'solutions', 'sliderInterval', 'openVars'].forEach(function (k) { delete c[k]; }); return c; }
  window.updateCBStep3Count = function () {
    var n = cbState.selectedBundles.length + cbState.selectedSingles.length;
    text('cbStep3Info', n ? n + ' selected' : 'Not selected');
    $('cbStep3').classList.toggle('completed', n > 0);
    if (n) { unlockCBStep(VARS); unlockCBStep(4); }
    var keys = cbParts().map(function (p) { return p.key; });
    Object.keys(cbState.vars).forEach(function (k) { if (keys.indexOf(k) < 0) delete cbState.vars[k]; });
    $('cbVarsBody').innerHTML = cbVarsBody();
  };
  function cbButtons() { all('#cbStep3 .cb-ext-card').forEach(function (c) { var on = c.classList.contains('selected'); c.querySelector('.cb-ext-action.add').textContent = on ? '✓ Added' : '📦 Add'; }); if (cbLine() && cbState.focus) showCBCtaButtons(); else if (!cbLine()) hideCBCtaButtons(); }
  after('toggleCBBundle', cbButtons); after('toggleCBSingleSolution', cbButtons);
  after('selectCBFocus', function () { unlockCBStep(3); cbButtons(); });
  after('toggleCBStep', function () { if (!cbLine()) hideCBCtaButtons(); });
  window.updateCBTotal = function () {
    var l = cbLine(), r = l && tryPrice(l), n = cbState.selectedBundles.length + cbState.selectedSingles.length;
    cbState.total = r ? r.price : 0;
    text('cbTotalDisplay', money(cbState.total)); text('cbSumTotal', money(cbState.total)); text('cbSolutionCount', n); text('cbSumSolutions', n);
    updateCBBottomBanner(); cbSummary(r);
  };
  function cbSummary(r) {
    var names = r ? r.lines.map(function (i) { return i.name; }) : [], gives = r ? uniq(r.items.flatMap(function (i) { return i.deliverables; })) : [];
    document.querySelector('#cbSolutionOverview .solution-desc').textContent = r ? 'Your campaign brings together ' + names.join(', ') + '.' : 'Add bundles and solutions to see your campaign here.';
    document.querySelector('#cbSolutionOverview .solution-includes').textContent = r ? 'Subtotal ' + money(r.subtotal) + ', bundle discount ' + cat.discount + '% (−' + money(r.discount) + ').' : '';
    $('cbFeaturesList').innerHTML = r ? r.lines.map(function (i) { return '<li><strong>' + esc(i.name) + '</strong> — ' + esc(i.desc) + '</li>'; }).join('') : '<li>No solutions added yet</li>';
    document.querySelector('#cbDeliverablesPane .deliverables-grid').innerHTML = gives.map(function (d) { return '<div class="deliv-item"><span class="deliv-icon">📄</span><span>' + esc(d) + '</span></div>'; }).join('') || '<p class="cs-note">Deliverables show here once you add a solution.</p>';
    var icons = ['📅', '🎨', '⚙️', '🚀'], w = B.phases(r ? r.timeline : '');
    $('cbTimelineGallery').innerHTML = Pricing.PHASES.map(function (p, i) { return '<div class="gallery-item"><div class="gallery-placeholder">' + icons[i] + '</div><span>' + (w[i] ? w[i] + ': ' : '') + esc(p) + '</span></div>'; }).join('');
  }
  // Splits the longest timeline over the four phases.
  B.phases = function (timeline) {
    var t = Pricing.weeks(timeline); if (!t) return ['', '', '', ''];
    return [0, 1, 2, 3].map(function (i) { var a = Math.floor(i * t / 4) + 1, b = Math.max(a, Math.floor((i + 1) * t / 4)); return a === b ? 'Week ' + a : 'Week ' + a + '-' + b; });
  };
  window.updateCBSolutionCount = function () { text('cbSumSolutions', cbState.selectedBundles.length + cbState.selectedSingles.length); };
  window.saveCampaignBuild = function () {
    var l = cbLine(); if (!l) return nothing();
    B.pop({ title: 'Save this campaign', html: B.field('Name', 'name', { required: true, value: l.name }), cancel: 'Cancel', ok: 'Save', onOk: function (w, d) {
      var name = B.plain(d.name) || l.name; l.name = cbState.name = name; text('cbBuilderTitle', name); text('cbSummaryBadge', name);
      var r = B.price(l); cbSaved = saveBuild({ name: name, services: r.lines.map(function (i) { return i.name; }), total: r.price, timeline: r.timeline, line: l, cb: cbKeep() }, cbSaved);
    } });
  };
  window.addCampaignFromBanner = function () { var l = cbLine(); if (l) B.add([l]); else nothing(); };
  window.saveCampaignFromBanner = window.saveCampaignBuild;
  window.launchCampaignFromBanner = window.launchCampaign;
  window.showCBPreview = function (name) {
    B.details('', 'focus', name);
  };
  // Details window of a card: "Edit" opens its variables, "Add" adds it.
  function cbAdd(item) { if (item.type === 'bundle' ? cbState.selectedBundles.indexOf(item.index) < 0 : cbState.selectedSingles.indexOf(item.id) < 0) { if (item.type === 'bundle') toggleCBBundle(item.index); else toggleCBSingleSolution(item.id); } }
  function cbCustomize(item) {
    cbAdd(item);
    var c = item.type === 'bundle' && presetCampaigns[item.index], p = cbParts().find(function (x) { return c ? x.key.indexOf('c:' + c.id) === 0 : x.key === 's:' + item.id; });
    cbState.openVars = p ? p.key : null; $('cbVarsBody').innerHTML = cbVarsBody();
    if (!$('cbStepVars').classList.contains('active')) toggleCBStep(VARS);
  }
  window.editFromModal = function () { var i = currentModalItem; if (!i) return; closeCBDetailModal(); document.body.style.overflow = 'hidden'; cbCustomize(i); };
  window.addFromModal = function () { var i = currentModalItem; if (!i) return; closeCBDetailModal(); document.body.style.overflow = 'hidden'; cbAdd(i); };
  window.editCBBundle = function (i) { cbCustomize({ type: 'bundle', index: i }); };
  window.editCBSingle = window.editCBSolution = function (id) { cbCustomize({ type: 'single', id: id }); };
  patch('viewCBBundleDetails', function (orig) { return function (i) {
    var c = presetCampaigns[i]; c.price = c.total; orig(i); // V6 reads a price field campaigns do not have
  }; });

  // Goal questions: fixed questions, and a summary made only of the customer's own answers.
  patch('sendCBAiMessage', function (orig) { return function () { var i = $('cbAiInput'); i.value = esc(i.value); orig(); }; });
  var plainText = function (h) { var d = new DOMParser().parseFromString(h, 'text/html'); return d.body.textContent; };
  var answers = function () { return cbState.goalMessages.filter(function (m) { return m.role === 'user'; }).map(function (m) { return plainText(m.content); }); };
  window.getCBAiResponse = function () {
    var n = Math.floor(cbState.goalMessages.length / 2);
    return ['Thanks. Which numbers matter most to you: leads, sales, repeat customers, or something else?', 'Got it. Do you want quick wins first, or steady long-term growth?', 'Your answers are in the summary below. Our team reads them with your order.'][Math.min(n, 2)];
  };
  window.generateCBGoalAssessment = function () {
    var a = answers(), row = function (k, v) { return v ? '<div class="cb-ga-row"><strong>' + k + ':</strong> ' + esc(v) + '</div>' : ''; };
    $('cbGoalContent').innerHTML = row('Campaign focus', cbState.focusName) + row('Departments', cbState.departments.join(', ')) + row('Your goal', a[0]) + row('Numbers that matter', a[1]) + row('Pace', a.slice(2).join(' ')) + row('Timeline', cbState.timelineName);
    $('cbGoalBox').style.display = 'block'; text('cbStep6Info', 'Assessment ready');
    cbState.goalAssessment = a.join('\n'); completeCBStep(6); updateCBProgress();
  };
  // The chosen focus, budget and goals travel with the order.
  B.cbNote = function () {
    if (!cbState.focus) return;
    var n = ['Focus: ' + cbState.focusName, cbState.departments.length && 'Departments: ' + cbState.departments.join(', '), cbState.timelineName && 'Timeline: ' + cbState.timelineName, cbState.budgetName && 'Budget: ' + cbState.budgetName, answers().length && 'Goals: ' + answers().join(' / ')].filter(Boolean).join('\n');
    var p = Platform.read('projectDetails', {}), own = String(p.notes || '').split('\n--- Campaign ---\n')[0];
    p.notes = own + '\n--- Campaign ---\n' + n; Platform.write('projectDetails', p); if ($('pdNotes').value.indexOf('--- Campaign ---') > -1) $('pdNotes').value = '';
  };
  patch('showProjectDetails', function (orig) { return function () { B.cbNote(); return orig.apply(this, arguments); }; });

  // Documents made from the current choices.
  function cbDoc(type) {
    var l = cbLine(), r = l && tryPrice(l), li = function (a) { return '<ul>' + a.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; };
    if (!r) return null;
    var w = B.phases(r.timeline), phases = Pricing.PHASES.map(function (p, i) { return (w[i] ? w[i] + ': ' : '') + p; });
    if (type === 'budget') return { title: 'Budget and timeline', rows: [['Item', 'Details', 'Price']].concat(r.lines.map(function (i) { return [i.name, i.desc, i.price]; }), [['Subtotal', '', r.subtotal], ['Bundle discount ' + cat.discount + '%', '', -r.discount], ['Total', '', r.price]], phases.map(function (p) { return ['Phase', p, '']; })) };
    if (type === 'strategy') return { title: 'Campaign strategy', html: '<h2>Focus</h2><p>' + esc(cbState.focusName || 'Not chosen yet') + '</p>' + (cbState.departments.length ? '<h2>Departments</h2>' + li(cbState.departments) : '') + (answers().length ? '<h2>Your goals, in your words</h2>' + li(answers()) : '') + '<h2>Solutions</h2>' + r.lines.map(function (i) { return '<h3>' + esc(i.name) + '</h3><p>' + esc(i.desc) + '</p>'; }).join('') + '<h2>Phases</h2>' + li(phases) };
    if (type === 'sop') return { title: 'Process and checkpoints', html: phases.map(function (p, i) { return '<h2>' + esc(p) + '</h2>' + li([['Kick-off call and access to your accounts', 'Goals, audience and brand material confirmed', 'You approve the plan'], ['First drafts of the creative work', 'One round of combined feedback', 'You approve the direction'], ['Everything is built and connected', 'Our team tests each part', 'You review in your account'], ['Launch on the agreed date', 'Hand-over of files and logins', 'You approve the delivery']][i]); }).join('') };
    return { title: 'Deliverables and media list', html: r.items.map(function (i) { return '<h2>' + esc(i.name) + '</h2>' + li(i.deliverables); }).join('') + '<h2>Please send us</h2>' + li(['Logo files and brand colors', 'Photos and videos you own', 'Logins or access for the tools we connect']) };
  }
  window.previewCBDoc = function (type) {
    var d = cbDoc(type); if (!d) return nothing();
    B.pop({ title: d.title, wide: true, ok: 'Download', onOk: function () { downloadCBDoc(type); }, html: d.html || '<div class="cs-table"><table>' + d.rows.map(function (r, i) { return '<tr>' + r.map(function (c) { return (i ? '<td>' : '<th>') + esc(typeof c === 'number' ? money(c) : c) + (i ? '</td>' : '</th>'); }).join('') + '</tr>'; }).join('') + '</table></div>' });
  };
  window.downloadCBDoc = function (type) {
    var d = cbDoc(type); if (!d) return nothing();
    if (d.rows) return B.download(d.title + '.csv', B.csv(d.rows), 'text/csv');
    B.printDoc(d.title, d.html);
  };
  B.csv = function (rows) { return '\ufeff' + rows.map(function (r) { return r.map(function (c) { c = c == null ? '' : typeof c === 'object' ? JSON.stringify(c) : String(c); if (/^[=+@\t\r]|^-(?!\d)/.test(c)) c = "'" + c; return '"' + c.replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n'); };
  B.download = function (name, body, type) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); };
  // PDF comes from the browser's own "Save as PDF".
  B.printDoc = function (title, html) {
    var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; document.body.appendChild(f);
    f.contentDocument.write('<title>' + esc(title) + '</title><style>body{font:15px/1.5 system-ui;color:#111;padding:1rem}h1{border-bottom:3px solid #ff0033;padding-bottom:.4rem}h2{font-size:1.1rem;margin-top:1.4rem}td,th{text-align:left;padding:.3rem .8rem .3rem 0;border-bottom:1px solid #ccc}</style><h1>' + esc(title) + '</h1>' + html + '<p>CrypticSavants • ' + new Date().toLocaleDateString() + '</p>');
    f.contentDocument.close(); showToast('Choose "Save as PDF" in the print window');
    setTimeout(function () { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(function () { f.remove(); }, 60000); }, 300);
  };

  // ---- 360 builder ----
  function item360(line) {
    if (line.kind === 'agents') { // made on the agent builder page
      var p = B.price(line), of = function (f) { return uniq(line.team.flatMap(f)); };
      return { id: 'agents-' + line.uid, name: p.name, price: p.price, category: 'Agent teams', timeline: p.timeline, features: of(function (t) { return t.skills; }), deliverables: of(function (t) { return t.tasks.map(function (k) { return k.output || k.label; }).filter(Boolean); }), description: p.desc, line: line, full: true };
    }
    var s = svc(line.id), r = B.price(line), full = line.custom && line.custom.price != null || line.type;
    return { id: s.id, name: r.name, price: r.price, category: line.category || s.category, timeline: r.timeline, features: s.features, deliverables: s.deliverables, description: s.description, line: line, full: !!full };
  }
  function push360(line) { var n = item360(line); if (campaign360Services.some(function (s) { return s.id === n.id; })) return false; campaign360Services.push(n); return true; }
  var isTeam = function (id) { return /^agents-/.test(id); }, openTeam = function (id) { location.href = 'agent-builder.html?c360=' + encodeURIComponent(id); };
  function pushGroup(line) {
    var c = B.camp(line.id), r = tryPrice(line); if (!c || !r) return;
    var own = line.services || (line.bundles ? [] : c.services.filter(svc).map(function (id) { return { id: id }; }));
    campaign360BundleGroups.push({ name: line.bundles && !(line.custom && line.custom.name) ? c.bundles[line.bundles[0]].name : r.name, price: r.price, timeline: c.timeline, line: line, whole: !line.bundles,
      deliverables: line.bundles ? c.bundles[line.bundles[0]].deliverables : c.deliverables || [], servicesList: own.map(function (x) { return item360({ kind: 'solution', id: x.id, vars: x.vars || null, custom: x.custom }); }) });
  }
  // A whole campaign carries its edited solutions; a single bundle has added solutions next to it.
  function groupLines(g) {
    var c = B.camp(g.line.id); if (!c) return [];
    var l = { kind: 'campaign', id: g.line.id }, first = g.line.bundles && c.bundles[g.line.bundles[0]];
    if (g.line.vars) l.vars = g.line.vars;
    if (g.name !== (first ? first.name : c.name)) l.custom = { name: g.name };
    if (g.line.bundles) { l.bundles = g.line.bundles; return [l].concat(g.servicesList.map(function (s) { return s.line; })); }
    var ids = c.services.filter(svc);
    if (g.servicesList.length !== ids.length || g.servicesList.some(function (s) { return ids.indexOf(s.id) < 0 || s.line.vars || s.line.custom; })) l.services = g.servicesList.map(function (s) { return { id: s.id, vars: s.line.vars || null, custom: s.line.custom }; });
    return [l];
  }
  function line360() {
    var items = campaign360BundleGroups.flatMap(groupLines).concat(campaign360Services.map(function (s) { return s.line; }));
    return items.length ? { kind: 'build', name: B.plain($('c360CampaignName').value) || 'My 360 Campaign', items: items } : null;
  }
  function reprice360() {
    campaign360Services = campaign360Services.filter(function (s) { return s.line && tryPrice(s.line); }).map(function (s) { return item360(s.line); });
    var keep = campaign360BundleGroups.filter(function (g) { return g.line && B.camp(g.line.id); });
    campaign360BundleGroups.length = 0; Array.prototype.push.apply(campaign360BundleGroups, keep);
    campaign360BundleGroups.forEach(function (g) {
      g.servicesList = g.servicesList.filter(function (s) { return s.line && tryPrice(s.line); }).map(function (s) { return item360(s.line); });
      g.price = groupLines(g).reduce(function (a, l) { var r = tryPrice(l); return a + (r ? r.price : 0); }, 0);
    });
  }
  function show360() { if (!open360()) open360BuilderPage(); changed360(); }
  function changed360() { reprice360(); render360Canvas(); update360Summary(); catalog360(); }
  function catalog360() { var q = $('c360SearchInput').value; if (current360CatalogMode === 'campaigns') { render360CampaignsCatalog(); search360(q); } else render360Catalog(q); }
  function search360(q) { all('.c360-camp-catalog-item').forEach(function (e) { e.style.display = e.textContent.toLowerCase().indexOf(String(q || '').toLowerCase()) > -1 ? '' : 'none'; }); }
  window.filter360Catalog = function (v) { if ($('c360SearchInput').value !== v) $('c360SearchInput').value = v; catalog360(); };
  after('open360BuilderPage', function () { if ($('campaignBuilderView').classList.contains('active')) { $('campaignBuilderView').classList.remove('active'); hideCBBB(); } closeAccount(); catalog360(); show360BB(); document.body.style.overflow = 'hidden'; });
  after('set360Mode', function () {});
  var target = null, just = null;
  window.add360Service = window.add360ServiceFixed = function (id) {
    if (!svc(id)) return;
    just = id; setTimeout(function () { just = null; }, 0);
    if (target != null && campaign360BundleGroups[target]) {
      var g = campaign360BundleGroups[target]; target = null; $('c360SearchInput').placeholder = '🔍 Search...';
      if (g.servicesList.some(function (s) { return s.id === id; })) return showToast('Already in ' + g.name);
      g.servicesList.push(item360({ kind: 'solution', id: id })); changed360(); return showToast('✓ Added to ' + g.name);
    }
    if (!push360({ kind: 'solution', id: id })) return showToast('Already added to campaign');
    changed360(); showToast('✓ Added: ' + svc(id).name);
  };
  window.addSingleTo360 = function (id) { if (just !== id) add360Service(id); }; // V6 calls both on one click
  window.remove360Service = function (id) { campaign360Services = campaign360Services.filter(function (s) { return s.id !== id; }); changed360(); };
  after('removeBundleGroup', changed360);
  window.openAddSvcToBundle = function (i) {
    target = i; switch360Catalog('singles', $('c360SwitchSingles'));
    $('c360SearchInput').placeholder = '🔍 Pick a solution for ' + campaign360BundleGroups[i].name; $('c360SearchInput').focus();
    $('c360CatalogList').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); showToast('Pick a solution to add to ' + campaign360BundleGroups[i].name);
  };
  window.removeSvcFromBundle = function (b, i) {
    var g = campaign360BundleGroups[b]; if (!g) return;
    if (g.whole && g.servicesList.length === 1) return showToast('Keep at least one solution, or remove the campaign');
    g.servicesList.splice(i, 1); changed360();
  };
  window.duplicateBundleGroup = function (i) { var g = clone(campaign360BundleGroups[i]); g.name += ' (Copy)'; campaign360BundleGroups.push(g); changed360(); };
  // Edit a whole campaign in the campaign builder and bring it back.
  window.editBundle = function (i) {
    var g = campaign360BundleGroups[i], n = presetCampaigns.findIndex(function (c) { return c.id === g.line.id; }); if (n < 0) return;
    openCampaignBuilder(n, function (l) {
      var c = l.items.find(function (x) { return x.kind === 'campaign' && x.id === g.line.id; }), rest = l.items.filter(function (x) { return x !== c; });
      if (c) { pushGroup(c); campaign360BundleGroups[i] = campaign360BundleGroups.pop(); } else campaign360BundleGroups.splice(i, 1);
      closeCampaignBuilder(); rest.forEach(function (x) { if (x.kind === 'campaign') pushGroup(x); else push360(x); });
      show360(); showToast('✅ Campaign updated');
    });
    showToast('Change it, then choose "Add to 360" to bring it back');
  };
  // Full build of one solution: type, pages, features, industry, variables.
  window.edit360Service = function (id) {
    if (isTeam(id)) return openTeam(id);
    var s = campaign360Services.find(function (x) { return x.id === id; });
    startBuilder(id, s && s.line, function (l) { var i = campaign360Services.findIndex(function (x) { return x.id === id; }); if (i > -1) campaign360Services[i] = item360(l); else push360(l); show360(); showToast('✅ Solution updated'); });
    showToast('Choose your options, then "Add to Campaign" to bring it back');
  };

  // Edit windows: same fields as V6 plus the variations and variables of that solution.
  var editVars = null;
  B.scopes.edit = { get: function () { return editVars; }, set: function (k, v, el) {
    editVars = v; var s = editing(), p = $(s.price); if (!B.isAdmin()) p.value = B.price(Object.assign({}, s.item.line, { vars: v })).price;
  } };
  var editing = function () { return null; };
  function dressEdit(modal, pre, item) {
    editVars = item.line.vars || null;
    editing = function () { return { price: pre + 'Price', item: item }; };
    var price = $(pre + 'Price'), sel = $(pre + 'Timeline');
    $(pre + 'Name').value = item.name;
    if (!B.isAdmin()) { price.readOnly = true; price.previousElementSibling.textContent = 'Price ($), set by your options'; }
    if (!Array.from(sel.options).some(function (o) { return o.value === item.timeline; })) sel.insertAdjacentHTML('afterbegin', '<option value="' + esc(item.timeline) + '">' + weeksText(item.timeline) + '</option>');
    sel.value = item.timeline;
    var body = sel.parentElement.parentElement;
    if (B.hasVars(item.id)) body.insertAdjacentHTML('beforeend', '<div class="cb-section-title"><span>🎛️</span> Customize Details</div>' + B.varsHtml(item.id, editVars, 'edit'));
    modal.classList.add('cs-edit');
  }
  function readEdit(pre, item) {
    var name = B.plain($(pre + 'Name').value) || item.name, s = svc(item.id), l = clone(item.line), c = {};
    if (editVars) l.vars = editVars;
    if (name !== s.name) c.name = name;
    if ($(pre + 'Timeline').value !== s.timeline) c.timeline = $(pre + 'Timeline').value;
    if (B.isAdmin()) { var p = Math.max(0, Number($(pre + 'Price').value) || 0); delete l.custom; if (p !== B.price(l).price) c.price = p; }
    if (Object.keys(c).length) l.custom = c; else delete l.custom;
    return l;
  }
  after('editBundleSvc', function (b, i) { if ($('svcEditModal')) dressEdit($('svcEditModal'), 'editSvc', campaign360BundleGroups[b].servicesList[i]); });
  window.saveBundleSvcEdit = function (b, i) { var g = campaign360BundleGroups[b]; g.servicesList[i] = item360(readEdit('editSvc', g.servicesList[i])); $('svcEditModal').remove(); changed360(); showToast('✅ Solution updated'); };
  patch('edit360SingleService', function (orig) { return function (id) { return isTeam(id) ? openTeam(id) : orig.apply(this, arguments); }; });
  // V6 writes "2-4 wks" and one fixed sentence here for everything.
  after('view360ServiceDetails', function (id) {
    var m = $('sol360DetailModal'), s = campaign360Services.find(function (x) { return x.id === id; }); if (!m || !s) return;
    all('#sol360DetailModal span').forEach(function (x) { if (x.textContent === '2-4 wks') x.textContent = s.timeline || 'Set with you'; });
    all('#sol360DetailModal p').forEach(function (p) { if (/^A premium solution/.test(p.textContent)) p.textContent = s.description || ''; });
  });
  after('edit360SingleService', function (id) {
    var s = campaign360Services.find(function (x) { return x.id === id; }), m = $('singleEditModal'); if (!m) return;
    dressEdit(m, 'editSingle', s);
    $('editSingleCategory').parentElement.insertAdjacentHTML('afterend', '<button type="button" class="cs-pop-btn cs-wide" onclick="document.getElementById(\'singleEditModal\').remove();edit360Service(\'' + id + '\')">Change type, pages and features</button>');
  });
  window.saveSingleServiceEdit = function (id) {
    var i = campaign360Services.findIndex(function (x) { return x.id === id; }), l = readEdit('editSingle', campaign360Services[i]); l.category = B.plain($('editSingleCategory').value);
    campaign360Services[i] = item360(l); $('singleEditModal').remove(); changed360(); showToast('✅ Solution updated');
  };

  var perk = $('c360FeaturesList').firstElementChild.cloneNode(true);
  after('update360Summary', function () {
    var l = line360(), r = l && tryPrice(l), n = campaign360Services.length + campaign360BundleGroups.length;
    var v = r || { subtotal: 0, discount: 0, price: 0, timeline: '', items: [] };
    text('c360Subtotal', money(v.subtotal)); text('c360StatBudget', money(v.subtotal)); text('c360Discount', '−' + money(v.discount)); text('c360Total', money(v.price)); text('c360StatTotal', money(v.price)); text('c360StatTimeline', weeksText(v.timeline));
    $('c360Discount').previousElementSibling.textContent = 'Bundle Discount (' + cat.discount + '%)';
    var gives = n ? uniq(campaign360BundleGroups.flatMap(function (g) { return g.servicesList; }).concat(campaign360Services).flatMap(function (s) { return s.features; })) : [];
    $('c360FeaturesList').replaceChildren.apply($('c360FeaturesList'), (gives.length ? gives : ['Add solutions to see what is included']).map(function (g) { var e = perk.cloneNode(true); e.firstElementChild.textContent = '✓'; e.lastChild.textContent = g; return e; }));
    var w = B.phases(v.timeline); // V6 rows: dot, then phase / name / weeks
    all('#c360TimelineList > div').filter(function (d) { return d.children.length === 2; }).forEach(function (d, i) { var k = d.lastElementChild.children; k[1].textContent = Pricing.PHASES[i]; k[2].textContent = w[i] || 'Set by your solutions'; });
    Platform.write('cs_360', { name: $('c360CampaignName').value, services: campaign360Services, groups: campaign360BundleGroups, uid: saved360 });
    if (window.CS) CS.sync();
  });
  $('c360CampaignName').addEventListener('change', function () { update360Summary(); });

  // ---- saving, browsing and selling 360 campaigns ----
  var saved360 = null;
  var list360 = function () { return B.savedCampaigns().filter(function (c) { return c.c360; }); };
  function open360With(c) {
    campaign360Services = clone(c.c360.services); campaign360BundleGroups.length = 0; Array.prototype.push.apply(campaign360BundleGroups, clone(c.c360.groups));
    saved360 = c.uid; $('c360CampaignName').value = c.name; show360(); heart();
  }
  function heart() { var b = all('.c360-core-btn')[1], c = list360().find(function (x) { return x.uid === saved360; }), on = !!(c && c.fav); b.textContent = on ? '❤️ Favorited' : '🤍 Favorite'; b.setAttribute('aria-pressed', on); }
  window.save360Campaign = function () {
    var l = line360(); if (!l) return nothing();
    var r = B.price(l); saved360 = saveBuild({ name: l.name, services: r.lines.map(function (i) { return i.name; }), total: r.price, timeline: r.timeline, line: l, c360: { services: clone(campaign360Services), groups: clone(campaign360BundleGroups) } }, saved360);
    $('c360CampaignName').value = l.name; update360Summary(); heart(); triggerConfetti();
  };
  window.saveTo360Account = window.save360FromBanner = window.save360Campaign;
  window.toggle360Favorite = function () { if (!saved360) { save360Campaign(); if (!saved360) return; } var l = B.savedCampaigns(), c = l.find(function (x) { return x.uid === saved360; }); if (!c) return; c.fav = !c.fav; Platform.write('savedCampaigns', l); if (B.sync) B.sync(); heart(); };
  function step360(d) { var l = list360(); if (!l.length) return showToast('Save a campaign to browse here'); var i = l.findIndex(function (c) { return c.uid === saved360; }); open360With(l[i < 0 ? 0 : (i + d + l.length) % l.length]); showToast(l[i < 0 ? 0 : (i + d + l.length) % l.length].name); }
  window.prev360Campaign = function () { step360(-1); }; window.next360Campaign = function () { step360(1); };
  window.load360CampaignByIdx = function (i) { var c = list360()[i]; if (c) open360With(c); };
  window.loadSavedBuilds = function () {
    var l = list360().sort(function (a, b) { return (b.fav ? 1 : 0) - (a.fav ? 1 : 0); });
    B.pop({ title: 'My builds', wide: true, html: l.map(function (c) { return '<div class="cs-row"><div><strong>' + (c.fav ? '❤️ ' : '') + esc(c.name) + '</strong><small>' + money(c.total) + ' • saved ' + esc(c.date) + '</small></div><button type="button" class="cs-pop-btn" onclick="Bridge.open360(' + c.uid + ')">Open</button></div>'; }).join('') || '<p>No saved 360 campaigns yet. Build one and choose Save.</p>' });
  };
  B.open360 = function (uid) { var c = list360().find(function (x) { return x.uid === uid; }); B.closePop(); if (c) open360With(c); };
  window.clearCampaignCanvas = function () {
    if (!line360()) return;
    B.pop({ title: 'Clear this campaign?', html: '<p>Everything on the canvas is removed. Saved builds stay.</p>', cancel: 'Keep it', ok: 'Clear', onOk: function () { campaign360Services = []; campaign360BundleGroups.length = 0; saved360 = null; $('c360CampaignName').value = ''; changed360(); heart(); showToast('Campaign cleared'); } });
  };
  window.add360CampaignToCart = window.add360FromBanner = function () { var l = line360(); if (l) B.add([l]); else nothing(); };
  window.launch360Campaign = window.launch360FromBanner = function () { var l = line360(); if (!l) return nothing(); if (B.add([l], 1, true)) goToCheckout(); };
  document.querySelector('.c360-summary-actions').insertAdjacentHTML('beforeend', '<button class="c360-cta secondary" onclick="Bridge.resell360()">🔁 Resell This</button>');
  B.resell360 = function () { var l = line360(); if (l) B.resell([l], l.name); else nothing(); };
  // A price link in the seller's own brand. The client never sees the cost.
  B.resell = function (lines, name) {
    if (!Platform.user) { showToast('Log in to resell'); return B.needLogin(function () { B.resell(lines, name); }); }
    if (['admin', 'partner'].indexOf(Platform.user.role) < 0) return B.ask({ title: 'Become a reseller', intro: 'Reselling with your own price and brand is for partner accounts. Tell us about your business and we will review it.', kind: 'proposal', ok: 'Ask for access', data: { subject: 'Partner account', campaign: name } });
    var cost = Pricing.total(lines, cat, { admin: B.isAdmin() }).total, b = Platform.read('cs_brand', {});
    var w = B.pop({
      title: 'Resell "' + name + '"', wide: true, cancel: 'Cancel', ok: 'Create client link',
      html: '<div class="cs-two">' + B.field('Name your client sees', 'name', { value: name, required: true }) + B.field('How you earn', 'mode', { options: [['markup', 'Markup: I set a higher price'], ['commission', 'Commission: a share of our price']], value: 'markup' }) + B.field('Percent', 'pct', { type: 'number', min: 0, value: 30, required: true }) +
        B.field('Your brand name', 'brand', { value: b.name }) + B.field('Logo link (https)', 'logo', { value: b.logo, type: 'url' }) + B.field('Accent color', 'accent', { type: 'color', value: b.accent || '#ff0033' }) + B.field('CrypticSavants credit', 'powered', { options: [['yes', 'Show "Powered by CrypticSavants"'], ['no', 'Hide it']], value: b.powered === false ? 'no' : 'yes' }) + '</div>' +
        B.field('Note to your client (optional)', 'note', { type: 'textarea' }) + '<p class="cs-note" id="resaleMath" aria-live="polite"></p>',
      onOk: async function (w2, d) {
        var brand = { name: d.brand, logo: d.logo, accent: d.accent, powered: d.powered === 'yes' }; Platform.write('cs_brand', brand);
        var r = await Platform.api('makeQuote', { lines: lines, mode: d.mode, pct: d.pct, name: d.name, note: d.note, brand: brand }), url = new URL('quote.html?t=' + r.token, location.href).href;
        B.pop({ title: 'Client link ready', html: '<p>Your client pays <strong>' + money(r.client) + '</strong>. You earn <strong>' + money(r.take) + '</strong>, paid out by our team after the client pays.</p>' + B.field('Link', 'link', { value: url }), ok: 'Copy link', onOk: async function (w3) { var i = w3.querySelector('input'); i.select(); await navigator.clipboard.writeText(url).catch(function () { document.execCommand('copy'); }); showToast('Link copied'); return false; }, extra: 'Open it', onExtra: function () { window.open(url, '_blank', 'noopener'); } });
        return false;
      }
    });
    var math = function () { var r = Pricing.resale(cost, w.querySelector('[name=mode]').value, w.querySelector('[name=pct]').value); w.querySelector('#resaleMath').textContent = 'Our price ' + money(cost) + ' → client pays ' + money(r.client) + ', you earn ' + money(r.take) + '.'; };
    w.addEventListener('input', math); math();
  };

  // ---- start ----
  B.ready.then(function () {
    B.refreshSaved(); refreshPanel();
    var d = Platform.read('cs_360', null);
    if (d && d.services) { campaign360Services = d.services; Array.prototype.push.apply(campaign360BundleGroups, d.groups || []); $('c360CampaignName').value = d.name || ''; saved360 = d.uid || null; }
    B.on360 = function () { reprice360(); render360Canvas(); update360Summary(); heart(); B.refreshSaved(); refreshPanel(); };
    B.on360();
  });
})();
