// Part 3: login, account, messages, files, bookings, meetings, proposals, assessment and contact links.
(function () {
  'use strict';
  var B = Bridge, $ = B.$, all = B.all, text = B.text, patch = B.patch, after = B.after, svc = B.svc, esc = Platform.esc, money = Platform.money, read = Platform.read, write = Platform.write;
  var acc = { orders: [], inbox: [], files: [], runs: [], quotes: [] };
  var day = function (d) { return new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }); };
  var clock = function (d) { return new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };
  var empty = function (t) { return '<p class="empty-state">' + esc(t) + '</p>'; };
  var one = function (sel) { return document.querySelector(sel); };
  var kind = function (k) { return acc.inbox.filter(function (m) { return m.kind === k; }); };
  var fail = function (e) { showToast(e.message); };

  // ---- what follows the person to their account ----
  var KEEP = ['savedCampaigns', 'savedSolutions', 'activeCampaign', 'cs_360', 'projectDetails', 'cs_profile', 'cs_assess', 'cs_activity', 'cryptic_folders', 'cryptic_saved_folders', 'cs_brand', 'cs_teams'];
  var local = function () { return Object.fromEntries(KEEP.map(function (k) { return [k, read(k, null)]; }).filter(function (x) { return x[1] != null; })); };
  var soon, last = '';
  B.sync = function () { if (Platform.user) { clearTimeout(soon); soon = setTimeout(push, 1200); } };
  async function push() {
    clearTimeout(soon); if (!Platform.user) return;
    var d = local(), s = JSON.stringify(d); if (s === last) return;
    try { await Platform.api('saveData', { data: d }); last = s; } catch (e) { fail(e); }
  }
  setInterval(function () { if (!document.hidden) push(); }, 20000);
  addEventListener('visibilitychange', function () { if (document.hidden) push(); });
  // Lists from this device and from the account are joined; for single things the account wins.
  function join(data) {
    Object.keys(data || {}).filter(function (k) { return KEEP.indexOf(k) > -1; }).forEach(function (k) {
      var here = read(k, null), there = data[k];
      if (Array.isArray(there) && Array.isArray(here) && k !== 'activeCampaign') {
        var key = function (x) { return String(x.uid || x.id || x.at || x.name); }, seen = there.map(key);
        there = there.concat(here.filter(function (x) { return seen.indexOf(key(x)) < 0; }));
      } else if (Array.isArray(there) && !there.length && here) there = here;
      write(k, there);
    });
    show();
  }
  function show() {
    state.savedSolutions = read('savedSolutions', []); campaignServices = read('activeCampaign', []);
    campaign360Services = []; campaign360BundleGroups.length = 0;
    var d = read('cs_360', null); if (d && d.services) { campaign360Services = d.services; Array.prototype.push.apply(campaign360BundleGroups, d.groups || []); $('c360CampaignName').value = d.name || ''; }
    if (B.on360) B.on360(); renderSavedSolutions(); renderCampaignManager(); drawActivity();
  }

  // The first drawing uses the built-in catalog, which does not know listings made in the admin.
  // What it leaves out is put back once the live catalog is here, unless the person changed it meanwhile.
  var LISTS = ['savedSolutions', 'savedCampaigns', 'activeCampaign', 'cs_360'], stored = LISTS.map(function (k) { return localStorage.getItem(k); }), early = stored;
  B.ready.then(function () { setTimeout(function () { early = LISTS.map(function (k) { return localStorage.getItem(k); }); }); });
  function putBack() { LISTS.forEach(function (k, i) { if (stored[i] !== null && localStorage.getItem(k) === early[i]) localStorage.setItem(k, stored[i]); }); if (Platform.settings) show(); }

  // ---- login ----
  var waiting = null;
  B.needLogin = function (then) { if (Platform.user) return then(); waiting = then; showLogin(); };
  window.requireAuth = function (cb) { B.needLogin(cb); return !!Platform.user; };
  after('showLogin', function () { setTimeout(function () { $(one('#signupForm.active') ? 'signupName' : 'loginEmail').focus(); }, 50); });
  patch('closeLogin', function (orig) { return function (done) { orig(); if (done !== true) waiting = null; }; });
  window.switchLoginTab = function (tab) {
    all('.login-tab').forEach(function (t, i) { t.classList.toggle('active', (i === 0) === (tab === 'login')); });
    $('loginForm').classList.toggle('active', tab === 'login'); $('signupForm').classList.toggle('active', tab === 'signup');
    one('.login-header h2').textContent = tab === 'signup' ? 'Create Your Account' : B.walled ? 'Log in to CrypticSavants' : 'Welcome Back'; loginError('');
  };
  one('.login-body').insertAdjacentHTML('beforeend', '<p class="cs-pop-err" id="loginError" role="alert"></p><button type="button" class="cs-link" onclick="Bridge.forgot()">Forgot your password?</button> <a class="cs-link" href="welcome.html">See what we do</a>');
  function loginError(t) { text('loginError', t); }
  [['loginEmail', 'email'], ['loginPassword', 'current-password'], ['signupName', 'name'], ['signupEmail', 'email'], ['signupPhone', 'tel'], ['signupPassword', 'new-password'], ['checkFirstName', 'given-name'], ['checkLastName', 'family-name'], ['checkEmail', 'email'], ['checkPhone', 'tel'], ['checkCompany', 'organization']].forEach(function (x) { $(x[0]).autocomplete = x[1]; });
  all('.form-group,.form-group-premium').forEach(function (g) { var l = g.querySelector('label'), i = g.querySelector('input[id],select[id],textarea[id]'); if (l && i && !l.htmlFor) l.htmlFor = i.id; });
  one('label[for=signupPhone]').textContent = 'Phone (optional)'; $('signupPassword').placeholder = 'At least 8 characters';
  ['loginPassword', 'signupPassword'].forEach(function (id) {
    $(id).insertAdjacentHTML('afterend', '<button type="button" class="cs-link" aria-pressed="false">Show password</button>');
    $(id).nextElementSibling.onclick = function () { var on = $(id).type === 'password'; $(id).type = on ? 'text' : 'password'; this.textContent = on ? 'Hide password' : 'Show password'; this.setAttribute('aria-pressed', on); };
  });
  $('loginView').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') $('signupForm').classList.contains('active') ? doSignup() : doLogin(); });
  var pendingGoogle = null; // a Google login that waits for the password of the same account
  async function enter(action, body, btn) {
    loginError(''); B.busy(btn, true);
    try {
      var r = await Platform.api(action, body); Platform.signedIn(r);
      if (action === 'login' && pendingGoogle) { await Platform.api('googleLink', { credential: pendingGoogle }).then(function () { showToast('Google is connected. Next time one click is enough.'); }, function () { /* the password login still counts */ }); }
      if (r.joined) showToast('Google now opens this account. Your old password no longer works. You can set a new one in your account.');
      pendingGoogle = null; $('loginPassword').value = $('signupPassword').value = ''; signed(); }
    catch (e) { loginError(e.message); if (e.status === 409) { if (action === 'google') pendingGoogle = body.credential; $('loginEmail').value = body.email || (e.body && e.body.email) || ''; switchLoginTab('login'); loginError(e.message); } }
    finally { B.busy(btn, false); }
  }
  window.doLogin = window.handleLogin = function (e) {
    if (e && e.preventDefault) e.preventDefault();
    var m = $('loginEmail').value.trim(), p = $('loginPassword').value;
    if (!m || !p) return loginError('Enter your email and password.');
    enter('login', { email: m, password: p }, one('#loginForm .login-submit'));
  };
  window.doSignup = function () {
    var b = { name: $('signupName').value.trim(), email: $('signupEmail').value.trim(), phone: $('signupPhone').value.trim(), password: $('signupPassword').value, data: local() };
    if (!b.name || !b.email || !b.password) return loginError('Enter your name, email and a password.');
    if (b.password.length < 8) return loginError('Use a password with at least 8 characters.');
    enter('signup', b, one('#signupForm .login-submit'));
  };
  function signed(quiet) {
    var u = Platform.user, walled = B.walled; state.isLoggedIn = true; state.user = { name: u.name, email: u.email, phone: u.phone };
    join(u.data); updateAccountUI(); updateAuthUI(); staff(); B.reprice();
    var next = waiting; waiting = null;
    if (!quiet) { closeLogin(true); push(); if (next) next(); else if (walled) enterApp(); else showAccount(); }
    return refresh();
  }
  // Someone who asked for another page of the site goes there after the login.
  function enterApp() { var to = sessionStorage.getItem('cs_next') || ''; sessionStorage.removeItem('cs_next'); if (/^[\w-]+\.html(\?[\w=&%.-]*)?$/.test(to)) location.assign(to); else showToast('Welcome, ' + Platform.user.name.split(' ')[0]); }
  window.signInWithGoogle = function () { loginError('Google sign-in is not set up yet. Use your email and a password.'); };
  // With a Google client ID in the settings, Google's own button takes the place of V6's.
  function googleLogin() {
    var id = Platform.settings && Platform.settings.googleClientId; if (!id || $('csGoogle')) return;
    var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = function () {
      var old = one('.google-signin-btn'); old.insertAdjacentHTML('afterend', '<div id="csGoogle" style="display:grid;justify-content:center;margin-bottom:1rem"></div>'); old.hidden = true; old.style.display = 'none';
      google.accounts.id.initialize({ client_id: id, callback: function (r) { enter('google', { credential: r.credential, data: local() }); } });
      google.accounts.id.renderButton($('csGoogle'), { theme: Theme.now() === 'light' ? 'outline' : 'filled_black', size: 'large', width: 300, text: 'continue_with' });
    };
    document.head.appendChild(s);
  }
  
  B.forgot = async function () {
    var m = $('loginEmail').value.trim(); if (!m) { $('loginEmail').focus(); return loginError('Enter your email above first.'); }
    try { if ((await Platform.api('forgot', { email: m })).sent) return loginError('If ' + m + ' has an account, a link for a new password is on its way. Look in your spam folder too.'); } catch (e) { return loginError(e.message); }
    if ($('csGoogle') && /@(gmail|googlemail)\.com$/i.test(m)) return loginError('Use the Google button above. It opens your account without a password.');
    closeLogin(); B.ask({ title: 'Reset your password', intro: 'Our team checks your request and sends you a link to set a new password.', kind: 'live', ok: 'Ask for a link', data: { topic: 'Password reset' } }); $('pop_email').value = m; };
  B.logout = async function () {
    await push(); await Platform.signOut(); clearInterval(poll);
    KEEP.forEach(function (k) { localStorage.removeItem(k); }); // the next person on this device starts clean
    state.isLoggedIn = false; state.user = null; acc = { orders: [], inbox: [], files: [], runs: [], quotes: [] }; last = '';
    show(); closeAccount(); updateAuthUI(); staff(); B.reprice(); showToast('You are logged out');
  };
  ['cryptic_users', 'cryptic_user'].forEach(function (k) { localStorage.removeItem(k); }); // V6 kept passwords here in plain text
  mockAccounts = {};
  one('.account-user').insertAdjacentHTML('afterend', '<div class="cs-account-links"><a class="cs-link" id="csAdminLink" href="admin.html" hidden>Admin</a><button type="button" class="cs-link" onclick="Bridge.logout()">Log out</button></div>');
  function staff() { $('csAdminLink').hidden = !B.isAdmin(); }

  // ---- account shell ----
  var poll;
  async function refresh() { if (!Platform.user) return; try { acc = Object.assign(acc, await Platform.api('account')); draw(); } catch (e) { if (e.status === 401) { await Platform.signOut(); state.isLoggedIn = false; closeAccount(); updateAuthUI(); } fail(e); } }
  B.refresh = refresh;
  function draw() { updateDashboardCounts(); drawGrowth(); drawHistory(); drawNotices(); renderCampaignManager(); renderSavedFolders(); drawThread(); renderFilesGrid(); drawBookings(); drawMeetings(); loadPastProposals(); renderRecommendations(); }
  window.showAccount = function () {
    if (!Platform.user) return B.needLogin(showAccount);
    $('accountView').classList.add('active'); updateAccountUI(); refresh();
    clearInterval(poll); poll = setInterval(function () { if (!document.hidden && $('accountView').classList.contains('active')) refresh(); }, 30000);
  };
  after('closeAccount', function () { clearInterval(poll); });
  after('updateAccountUI', function () { fillSettings(); });
  function mark(sel, name) { all(sel).forEach(function (t) { t.classList.toggle('active', (t.getAttribute('onclick') || '').indexOf("'" + name + "'") > -1); }); }
  window.switchAccountTab = function (tab) {
    mark('.account-tab', tab); all('.account-pane').forEach(function (p) { p.classList.toggle('active', p.id === tab + 'Pane'); });
    var t = one('.account-tab.active'); if (t) t.scrollIntoView({ block: 'nearest', inline: 'center' });
    if (tab === 'booking') prefillBooking(); if (tab === 'messages') drawThread();
  };
  B.goTab = function (tab) { B.needLogin(function () { showAccount(); switchAccountTab(tab); }); };
  window.showMessages = function () { B.goTab('messages'); }; window.showBooking = function () { B.goTab('booking'); }; window.showProposal = function () { B.goTab('proposals'); };
  window.switchDashTab = function (tab) { mark('.dat-tab', tab); all('.dat-pane').forEach(function (p) { p.classList.toggle('active', p.id === tab + 'Tab'); }); };
  window.switchMeetingsTab = function (tab) { mark('.meetings-tab', tab); all('.meetings-view').forEach(function (v) { v.classList.toggle('active', v.id === 'meetings' + tab[0].toUpperCase() + tab.slice(1)); }); };

  // ---- dashboard ----
  window.addActivity = function (icon, t) { write('cs_activity', [{ icon: icon, text: String(t), at: Date.now() }].concat(read('cs_activity', [])).slice(0, 40)); drawActivity(); B.sync(); };
  var act = function (icon, t, when) { return '<div class="activity-item"><span class="activity-icon">' + icon + '</span><div class="activity-content"><span class="activity-text">' + esc(t) + '</span><span class="activity-time">' + esc(when) + '</span></div></div>'; };
  function drawActivity() { var l = read('cs_activity', []); $('activityList').innerHTML = l.map(function (a) { return act(esc(a.icon), a.text, day(a.at) + ', ' + clock(a.at)); }).join('') || act('👋', 'Welcome to CrypticSavants! Start by exploring our solutions.', ''); }
  after('updateDashboardCounts', function () { text('dashMessageCount', kind('message').length + kind('live').length); text('dashBookingCount', upcoming().length); });
  function drawGrowth() {
    var p = read('cs_profile', {}), done = [true, !!(p.business && p.website), !!Object.keys(read('cs_assess', {})).length, !!(acc.orders.length || B.savedCampaigns().length), kind('booking').length > 0], pct = done.filter(Boolean).length * 20, next = done.indexOf(false);
    $('growthProgress').style.width = pct + '%'; one('.gpb-percent').textContent = pct + '%'; one('.gpb-label').textContent = 'of your first steps done';
    all('.growth-milestones .gm-item').forEach(function (e, i) { e.className = 'gm-item' + (done[i] ? ' done' : i === next ? ' active' : ''); e.firstElementChild.textContent = done[i] ? '✓' : '◯'; });
  }
  var row = function (title, sub, act, buttons) { return '<div class="cs-row"><div><strong>' + esc(title) + '</strong><small>' + esc(sub) + '</small></div>' + (act ? '<button type="button" class="cs-pop-btn" onclick="' + act + '">Open</button>' : '') + (buttons || '') + '</div>'; };
  function drawHistory() { $('historyTab').innerHTML = acc.orders.map(function (o) { return row(o.items.map(function (i) { return i.name; }).join(', '), o.ref + ' • ' + money(o.total) + ' • ' + B.STATUS[o.status], "Bridge.viewOrder('" + o.ref + "')"); }).join('') || empty('No project history yet. Start building!'); }
  function drawNotices() {
    var l = [];
    acc.orders.forEach(function (o) { o.milestones.forEach(function (m, i) { if (m.status === 'in review') l.push(['👀', m.name + ' is ready for your review (' + o.ref + ')', o.updated, "Bridge.review('" + o.ref + "'," + i + ')']); }); if (o.status === 'pending_payment') l.push(['💳', 'Order ' + o.ref + ' is waiting for payment', o.created, "Bridge.viewOrder('" + o.ref + "')"]); });
    acc.inbox.forEach(function (m) { var r = m.replies[m.replies.length - 1]; if (r && r.from === 'team') l.push(['💬', 'Our team replied: ' + r.text.slice(0, 80), r.at, 'Bridge.thread(\'' + m.id + '\')']); });
    acc.runs.forEach(function (r) { if (r.status === 'done') l.push(['📊', r.name + ' is ready to download', r.created, "Bridge.pull('" + r.id + "')"]); });
    l.sort(function (a, b) { return new Date(b[2]) - new Date(a[2]); });
    $('notificationsTab').innerHTML = l.slice(0, 20).map(function (n) { return '<div class="notification-item" onclick="' + n[3] + '"><span class="notif-icon">' + n[0] + '</span><div class="notif-content"><span>' + esc(n[1]) + '</span><span class="notif-time">' + day(n[2]) + '</span></div></div>'; }).join('') || empty('Nothing new. Updates on your orders and messages show here.');
  }
  B.review = function (ref, i) {
    var o = acc.orders.find(function (x) { return x.ref === ref; }); if (!o) return;
    var send = async function (ok, note) { await Platform.api('review', { ref: ref, index: i, approve: ok, note: note }); showToast(ok ? 'Approved' : 'We will make the change'); refresh(); };
    B.pop({ title: 'Review: ' + o.milestones[i].name, html: (o.milestones[i].note ? '<p>' + esc(o.milestones[i].note) + '</p>' : '') + '<p>Files for this step are in your account under Files.</p>' + B.field('What should change? (only if you ask for a change)', 'note', { type: 'textarea' }), ok: 'Approve', onOk: function (w, d) { return send(true, d.note); },
      extra: 'Ask for a change', onExtra: async function (w) { var n = w.querySelector('textarea').value.trim(); if (!n) return (w.querySelector('.cs-pop-err').textContent = 'Tell us what to change.'); try { await send(false, n); B.closePop(); } catch (e) { w.querySelector('.cs-pop-err').textContent = e.message; } } });
  };

  // ---- one way to match what people say to the catalog ----
  var WORDS = { revenue: ['campaign', 'ads', 'email', 'funnel', 'sales'], growth: ['campaign', 'ads', 'email', 'funnel', 'sales'], brand: ['brand', 'content', 'social', 'logo'], leads: ['lead', 'seo', 'ads', 'linkedin', 'funnel'], automate: ['automat', 'agent', 'api', 'workflow'], automation: ['automat', 'agent', 'api', 'workflow'], web: ['web', 'website', 'brand'], marketing: ['ads', 'social', 'seo', 'email'], '360': ['campaign', 'funnel', 'brand'], tech: ['api', 'app', 'integration', 'automat'], efficiency: ['automat', 'workflow', 'agent'], market: ['ads', 'seo', 'outreach', 'campaign'], hubspot: ['crm', 'integration'], salesforce: ['crm', 'integration'], custom: ['api', 'app'], none: ['crm', 'lead'], portals: ['app', 'web'], client: ['app', 'web'], pos: ['e-commerce', 'integration'], analytics: ['analytics', 'dashboard'], dashboards: ['dashboard', 'analytics'], app: ['app', 'saas'], streaming: ['app', 'video'], social: ['social', 'app'], membership: ['app', 'web'], interface: ['app', 'api'], cms: ['web', 'crm'] };
  var SKIP = /^(the|and|for|with|our|you|your|need|want|have|that|this|help|more|from|are|get|how|can|what|about|some|please|would|like|business|company|make|service|services|solution|solutions)$/;
  B.match = function (words, o) {
    o = o || {}; words = words.map(function (w) { return w.toLowerCase(); }).filter(function (w) { return w.length > 1; });
    return services.map(function (s) {
      var name = (s.id + ' ' + s.name + ' ' + s.subtitle).toLowerCase(), body = [s.description, s.overview].concat(s.features).join(' ').toLowerCase(), hit = [], n = 0;
      words.forEach(function (w) { var a = name.indexOf(w) > -1, b = body.indexOf(w) > -1; if (a || b) { hit.push(w); n += a ? 3 : 1; } });
      if (n && o.max && s.price > o.max) n -= 2; if (n && o.weeks && Pricing.weeks(s.timeline) > o.weeks) n -= 1;
      return { s: s, n: n, hit: hit };
    }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n; }).slice(0, o.count || 3);
  };
  var wordsOf = function (values) { return Array.from(new Set(values.flatMap(function (v) { return WORDS[v] || []; }))); };
  window.generateRecommendations = function () {
    var val = function (n) { var e = one('input[name="' + n + '"]:checked'); return e && e.value; }, goal = val('goal');
    if (!goal) { prevAiStep(1); return showToast('Choose a goal first'); }
    var r = B.match(wordsOf([goal]), { max: { starter: 1500, growth: 3000, scale: 5000 }[val('budget')], weeks: { urgent: 2, soon: 2, normal: 4 }[val('timeline')] });
    $('aiRecommendCards').innerHTML = r.map(function (x) { return '<div class="air-card" onclick="selectRecommendation(\'' + x.s.id + '\')"><div class="air-card-icon">🎯</div><div class="air-card-info"><div class="air-card-name">' + esc(x.s.name) + '</div><div class="air-card-desc">' + esc(x.s.subtitle) + ' • ' + money(x.s.price) + ' • ' + B.weeksText(x.s.timeline) + '</div></div><span class="air-card-match">View</span></div>'; }).join('') || empty('No match yet. Browse all solutions or message us.');
    $('aiAssessment').style.display = 'none'; $('aiResults').style.display = 'block';
  };
  window.selectRecommendation = function (id) { closeAiPopup(); B.leave(); goToListing(); scrollToService(id); showServiceModal(id); };
  window.showAiRecommend360 = function () { showAiPopup(); };
  var SKELETON = $('recommendCards').firstElementChild.cloneNode(true);
  window.renderRecommendations = function () {
    var a = Object.values(read('cs_assess', {})).flatMap(function (x) { return Object.values(x); }).flat(), r = a.length ? B.match(wordsOf(a), { count: 4 }).map(function (x) { return x.s; }) : [];
    if (r.length < 4) r = r.concat(services.filter(function (s) { return s.popular; }), services).filter(function (s, i, l) { return l.indexOf(s) === i; }).slice(0, 4);
    $('recommendCards').replaceChildren.apply($('recommendCards'), r.map(function (s) {
      var c = SKELETON.cloneNode(true); c.setAttribute('onclick', "viewRecommendation('" + s.id + "')"); c.querySelector('.rec-badge').textContent = s.badge || money(s.price);
      c.querySelector('h5').textContent = s.name; c.querySelector('p').textContent = s.subtitle; c.querySelector('button').setAttribute('onclick', "event.stopPropagation();showServiceModal('" + s.id + "')"); return c;
    }));
  };

  // ---- saved work ----
  var pick = false, order = 'date', inFolder = '';
  window.saveSolution = window.saveThis = function () {
    if (one('.campaign-builder-view.active')) return saveCampaignBuild();
    if ($('campaign360Page').classList.contains('active')) return save360Campaign();
    var l = B.buildLine(); if (!l) return showToast('Choose a type and pages first');
    keepOne(l);
  };
  window.saveFromModal = function () { var s = state.lastModalService; if (s) keepOne({ kind: 'solution', id: s.id }); };
  function keepOne(l) {
    var r = B.price(l); state.savedSolutions.push({ id: Date.now(), serviceId: l.id, service: r.name, line: l, total: r.price, date: new Date().toLocaleDateString() });
    write('savedSolutions', state.savedSolutions); addActivity('💾', 'Saved "' + r.name + '"'); renderSavedSolutions(); updateDashboardCounts(); B.sync();
    showToast('💾 Saved: ' + r.name + (Platform.user ? '' : ' (on this device. Log in to keep it in your account)'));
  }
  window.deleteSavedService = function (i) { var s = state.savedSolutions.splice(i, 1)[0]; write('savedSolutions', state.savedSolutions); renderSavedSolutions(); updateDashboardCounts(); B.sync(); showToast(s.service + ' removed'); };
  B.openSaved = function (i) { var s = state.savedSolutions[i], l = s.line || Object.assign({ kind: 'solution', id: s.serviceId }, s.selections); closeAccount(); startBuilder(l.id, l); };
  B.cartSaved = function (i) { var s = state.savedSolutions[i]; if (B.add([s.line || { kind: 'solution', id: s.serviceId }])) closeAccount(); };
  patch('renderSavedSolutions', function (orig) {
    return function () {
      state.savedSolutions = state.savedSolutions.filter(function (s) { return s && svc(s.serviceId || (s.line || {}).id); });
      state.savedSolutions.forEach(function (s) { var r = B.tryPrice(s.line || { kind: 'solution', id: s.serviceId }); s.serviceId = s.serviceId || s.line.id; if (r) { s.total = r.price; s.service = B.plain(r.name); } });
      orig();
      var dress = function (box, list, name) {
        var rows = all('.saved-item', box); if (!rows.length) return;
        rows.forEach(function (e, i) {
          var x = list[i]; e.hidden = !!inFolder && x.folder !== inFolder; e.dataset.i = i;
          if (name === 's') e.querySelector('.saved-action-btn').insertAdjacentHTML('beforebegin', '<button class="saved-action-btn edit" onclick="Bridge.openSaved(' + i + ')" title="Edit" aria-label="Edit">✏️</button><button class="saved-action-btn" onclick="Bridge.cartSaved(' + i + ')" title="Add to cart" aria-label="Add to cart">🛒</button>');
          if (pick) e.insertAdjacentHTML('afterbegin', '<input type="checkbox" class="cs-pick" value="' + name + i + '" aria-label="Select">');
        });
        rows.sort(function (a, b) { var x = list[a.dataset.i], y = list[b.dataset.i]; return order === 'price' ? y.total - x.total : order === 'name' ? String(x.name || x.service).localeCompare(y.name || y.service) : (y.uid || y.id) - (x.uid || x.id); }).forEach(function (e) { box.appendChild(e); });
      };
      dress($('savedCampaignsList'), B.savedCampaigns(), 'c'); dress($('savedSolutionsList'), state.savedSolutions, 's');
    };
  });
  window.toggleSelectMode = function () {
    pick = !pick; all('#savedPane .draggable-list').forEach(function (l) { l.classList.toggle('select-mode', pick); });
    var b = $('csPickBar'); if (b) b.remove();
    if (pick) one('.saved-actions-bar').insertAdjacentHTML('beforeend', '<span id="csPickBar"><button class="sab-action" onclick="Bridge.movePicked()">📁 Move</button> <button class="sab-action" onclick="Bridge.dropPicked()">🗑️ Delete</button></span>');
    renderSavedSolutions();
  };
  var picked = function () { var v = all('.cs-pick:checked').map(function (c) { return c.value; }); if (!v.length) showToast('Select something first'); return v; };
  function each(v, fn) { var c = B.savedCampaigns(); fn(v.filter(function (x) { return x[0] === 'c'; }).map(function (x) { return +x.slice(1); }), c, v.filter(function (x) { return x[0] === 's'; }).map(function (x) { return +x.slice(1); }), state.savedSolutions); write('savedCampaigns', c); write('savedSolutions', state.savedSolutions); pick = true; toggleSelectMode(); renderCampaignManager(); renderSavedFolders(); updateDashboardCounts(); B.sync(); }
  B.dropPicked = function () { var v = picked(); if (v.length) B.pop({ title: 'Delete ' + v.length + ' saved item(s)?', html: '<p>Orders you already placed stay.</p>', cancel: 'Keep them', ok: 'Delete', onOk: function () { each(v, function (ci, c, si) { ci.sort(function (a, b) { return b - a; }).forEach(function (i) { c.splice(i, 1); }); state.savedSolutions = state.savedSolutions.filter(function (x, i) { return si.indexOf(i) < 0; }); }); } }); };
  B.movePicked = function () { var v = picked(), f = read('cryptic_saved_folders', []); if (!v.length) return; if (!f.length) return showToast('Create a folder first'); B.pop({ title: 'Move to folder', html: B.field('Folder', 'to', { options: [['', 'No folder']].concat(f.map(function (x) { return x.name; })) }), ok: 'Move', onOk: function (w, d) { each(v, function (ci, c, si, s) { ci.forEach(function (i) { c[i].folder = d.to; }); si.forEach(function (i) { s[i].folder = d.to; }); }); } }); };
  window.sortSaved = function () { order = { date: 'price', price: 'name', name: 'date' }[order]; renderSavedSolutions(); showToast({ date: 'Newest first', price: 'Highest price first', name: 'A to Z' }[order]); };
  function newFolder(key, done) { B.pop({ title: 'New folder', html: B.field('Folder name', 'name', { required: true }), ok: 'Create', onOk: function (w, d) { var n = B.plain(d.name).slice(0, 80), l = read(key, []); if (!n) throw new Error('Use letters or numbers in the name.'); if (l.some(function (f) { return f.name === n; })) throw new Error('You already have a folder with this name.'); l.push({ name: n }); write(key, l); B.sync(); done(); } }); }
  window.createSavedFolder = function () { newFolder('cryptic_saved_folders', renderSavedFolders); };
  after('renderSavedFolders', function () {
    text('folderProposalCount', kind('proposal').length); all('.cs-folder').forEach(function (e) { e.remove(); });
    var items = B.savedCampaigns().concat(state.savedSolutions);
    $('savedFolders').insertAdjacentHTML('beforeend', read('cryptic_saved_folders', []).map(function (f, i) { return '<div class="folder-card cs-folder' + (inFolder === f.name ? ' active' : '') + '" onclick="openFolder(' + i + ')"><span class="folder-icon">📁</span><span class="folder-name">' + esc(f.name) + '</span><span class="folder-count">' + items.filter(function (x) { return x.folder === f.name; }).length + '</span></div>'; }).join(''));
  });
  window.openFolder = function (w) {
    if (w === 'proposals') return switchAccountTab('proposals');
    var f = read('cryptic_saved_folders', [])[w]; inFolder = f && inFolder !== f.name ? f.name : ''; renderSavedFolders(); renderSavedSolutions(); showToast(inFolder ? 'Folder: ' + inFolder : 'Showing everything saved');
  };
  // Orders sit next to saved campaigns in the campaign manager.
  var cmFilter = 'all', DONE = { active: ['pending_payment', 'paid', 'in_progress'], completed: ['delivered'], archived: ['cancelled'], paid: ['paid', 'in_progress', 'delivered'], pending: ['pending_payment'] };
  after('renderCampaignManager', function () {
    all('.cm-folder-count').forEach(function (e, i) { var k = ['active', 'completed', 'archived'][i]; e.textContent = acc.orders.filter(function (o) { return DONE[k].indexOf(o.status) > -1; }).length; });
    var html = acc.orders.filter(function (o) { return cmFilter === 'all' || DONE[cmFilter].indexOf(o.status) > -1; }).map(function (o) { return '<div class="cm-campaign-item" onclick="Bridge.viewOrder(\'' + o.ref + '\')"><div class="cm-campaign-icon">🚀</div><div class="cm-campaign-info"><div class="cm-campaign-name">' + esc(o.items.map(function (i) { return i.name; }).join(', ')) + '</div><div class="cm-campaign-meta">' + o.ref + ' • ' + B.STATUS[o.status] + ' • ' + day(o.created) + '</div></div><div class="cm-campaign-total">' + money(o.total) + '</div></div>'; }).join('');
    if (cmFilter !== 'all') $('cmCampaignList').innerHTML = html || empty('Nothing here yet.'); else if (html) $('cmCampaignList').insertAdjacentHTML('afterbegin', html);
  });
  window.filterCampaigns = window.openCampaignFolder = function (s) { cmFilter = s; mark('.cm-filter-btn', s); mark('.cm-folder-item', s); renderCampaignManager(); };

  // ---- messages ----
  var cat = 'ai', consult = [], TITLES = { ai: 'Cryptic Consult', care: 'Care Savante', sales: 'Sales', projects: 'Projects & Campaigns' };
  one('.mhp-status').innerHTML = '<span class="status-dot online"></span>Our team replies here';
  function rich(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/__(.+?)__/g, '<u>$1</u>').replace(/~~(.+?)~~/g, '<s>$1</s>').replace(/(^|\s)_(.+?)_(?=\s|$)/g, '$1<i>$2</i>').replace(/`(.+?)`/g, '<code>$1</code>').replace(/\[([^\]]+)\]\((https?:&#47;&#47;|https?:\/\/)([^)\s]+)\)/g, '<a href="$2$3" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>'); }
  function bubble(from, body, at, name) {
    return from === 'client' ? '<div class="message sent"><div class="message-bubble">' + body + '<div class="message-time">' + clock(at) + '</div></div></div>'
      : '<div class="message received"><div class="msg-avatar-wrap"><span class="msg-avatar">' + (name === TITLES.ai ? '🤖' : '👤') + '</span></div><div class="message-content"><div class="msg-header"><span class="msg-sender">' + esc(name) + '</span><span class="msg-time">' + clock(at) + '</span></div><div class="message-bubble">' + body + '</div></div></div>';
  }
  var talks = function (c) { return acc.inbox.filter(function (m) { return m.kind === 'live' ? c === 'care' : m.kind === 'message' && (c === 'all' ? true : (m.data.category || 'care') === c); }); };
  var drawn = '';
  function drawThread() {
    var l = cat === 'ai' ? consult : talks(cat).flatMap(function (m) { return [{ from: 'client', text: m.data.text || m.data.note || m.data.topic || 'Call request', at: m.created }].concat(m.replies); }).sort(function (a, b) { return new Date(a.at) - new Date(b.at); });
    var key = cat + JSON.stringify(l); if (key === drawn) return; drawn = key;
    var date = '', html = bubble('team', cat === 'ai' ? '👋 Tell me what you want to grow or fix, and I will match it to our solutions. To reach a person, choose Care, Sales or Projects above.' : 'Write to our team here. Replies show in this conversation.', Date.now(), TITLES[cat] || 'CrypticSavants');
    $('messageThread').innerHTML = html + l.map(function (m) { var d = day(m.at), head = d !== date ? '<div class="msg-date-divider"><span>' + (d === day(Date.now()) ? 'Today' : d) + '</span></div>' : ''; date = d; return head + bubble(m.from, m.html || rich(m.text), m.at, cat === 'ai' ? TITLES.ai : 'CrypticSavants team'); }).join('');
    $('messageThread').scrollTop = 1e6;
  }
  window.switchMsgCategory = function (c) { cat = c; all('.msg-cat-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.cat === c); }); drawThread(); $('messageInput').focus({ preventScroll: true }); };
  all('.tfs-member').forEach(function (m, i) { m.removeAttribute('onclick'); m.dataset.reach = ''; m.tabIndex = 0; m.setAttribute('role', 'button'); m.addEventListener('click', function () { all('.tfs-member').forEach(function (x) { x.classList.toggle('active', x === m); }); switchMsgCategory(['all', 'ai', 'sales', 'projects', 'care'][i]); }); });
  window.filterByTeamMember = window.selectTeamMember = function (who) { switchMsgCategory({ sales: 'sales', creative: 'projects', support: 'care' }[who] || 'all'); };
  var clip = [];
  window.handleAttachment = function (input) { clip = clip.concat(Array.from(input.files)).slice(0, 5); input.value = ''; drawClip(); };
  function drawClip() { var p = $('attachmentPreview'); p.style.display = clip.length ? 'block' : 'none'; p.innerHTML = clip.map(function (f, i) { return '📎 ' + esc(f.name) + ' <button type="button" class="cs-link" onclick="removeAttachment(' + i + ')">Remove</button>'; }).join('<br>'); }
  window.removeAttachment = function (i) { clip.splice(i || 0, 1); drawClip(); };
  async function toTeam(c, t) {
    if (c === 'all') c = 'care';
    var open = kind('message').find(function (m) { return (m.data.category || 'care') === c; });
    if (open) await Platform.api('reply', { id: open.id, text: t }); else await Platform.api('send', { kind: 'message', data: { category: c, text: t } });
    await refresh();
  }
  window.sendMessage = async function () {
    var input = $('messageInput'), t = input.value.trim(), btn = one('.mcp-send'); if ((!t && !clip.length) || btn.disabled) return;
    if (cat === 'ai' && !clip.length) { input.value = ''; return answer(t); }
    B.busy(btn, true);
    try {
      while (clip.length) { await Platform.upload(clip[0], { folder: 'Messages' }); t += (t ? '\n' : '') + '📎 ' + clip.shift().name; drawClip(); }
      var to = cat === 'ai' ? 'care' : cat; await toTeam(to, t); input.value = ''; if (to !== cat) switchMsgCategory(to);
    } catch (e) { fail(e); } finally { B.busy(btn, false); }
  };
  $('messageInput').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendMessage(); } });
  $('messageInput').setAttribute('aria-label', 'Message');
  function answer(t) {
    consult.push({ from: 'client', text: t, at: Date.now() });
    var r = B.match(t.toLowerCase().split(/[^a-z0-9-]+/).filter(function (w) { return w && !SKIP.test(w); }).flatMap(function (w) { return [w].concat(WORDS[w] || []); }));
    consult.push({ from: 'team', at: Date.now(), html: r.length ? 'These match what you wrote:' + r.map(function (x) { return '<br><button type="button" class="cs-link" onclick="viewRecommendation(\'' + x.s.id + '\')">' + esc(x.s.name) + '</button> ' + money(x.s.price); }).join('') : 'I did not find a match in our catalog. A person can help you from here.' });
    drawThread(); if (!r.length) { $('agentSelector').classList.add('active'); text('agentTimer', ''); }
  }
  after('selectAgent', function (type) { if (type === 'live') { $('liveAgentName').value = Platform.user.name; $('liveAgentEmail').value = Platform.user.email; $('liveAgentPhone').value = Platform.user.phone || ''; $('liveAgentName').focus(); } });
  window.submitLiveAgentRequest = async function () {
    var d = { name: $('liveAgentName').value.trim(), phone: $('liveAgentPhone').value.trim(), topic: 'Please contact me' }, m = $('liveAgentEmail').value.trim(); if (!d.name || !m) return showToast('Enter your name and email');
    try { await Platform.api('send', { kind: 'live', email: m, data: d }); $('liveAgentForm').style.display = 'none'; showToast('Request sent. Our team will contact you.'); await refresh(); switchMsgCategory('care'); } catch (e) { fail(e); }
  };
  window.insertGif = function () { var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/gif'; i.onchange = function () { handleAttachment(i); }; i.click(); };
  B.thread = function (id) {
    var m = acc.inbox.find(function (x) { return x.id === id; }); if (!m) return;
    var skip = ['category', 'teamNotes', 'recording', 'link'];
    B.pop({ title: m.data.subject || { booking: 'Your call', live: 'Contact request', deliverables: 'Deliverables request', data: 'Data request', assessment: 'Your assessment' }[m.kind] || 'Conversation', wide: true, ok: 'Send reply', html: Object.entries(m.data).filter(function (x) { return x[1] && skip.indexOf(x[0]) < 0; }).map(function (x) { return '<div class="bank-detail"><span>' + esc(x[0].replace(/([A-Z])/g, ' $1').toLowerCase()) + '</span><strong>' + esc(typeof x[1] === 'object' ? JSON.stringify(x[1]) : x[1]) + '</strong></div>'; }).join('') + m.replies.map(function (r) { return '<p><strong>' + (r.from === 'team' ? 'CrypticSavants' : 'You') + '</strong> <small>' + day(r.at) + '</small><br>' + rich(r.text) + '</p>'; }).join('') + B.field('Reply', 'text', { type: 'textarea', required: true }),
      onOk: async function (w, d) { await Platform.api('reply', { id: id, text: d.text }); await refresh(); B.thread(id); return false; } });
  };

  // ---- files ----
  var tab = 'all', FOLDER = { proposals: /proposal/i, campaigns: /campaign|^order /i, assessments: /assess/i };
  var size = function (n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB'; };
  var folders = function () { return Array.from(new Set(read('cryptic_folders', []).map(function (f) { return f.name; }).concat(acc.files.map(function (f) { return f.folder; })).filter(Boolean))); };
  function fileItem(f) { var icon = /^image/.test(f.type) ? '🖼️' : /pdf/.test(f.type) ? '📄' : /^video/.test(f.type) ? '🎬' : '📎'; return '<div class="file-item" draggable="true" data-file="' + f.id + '" onclick="Bridge.file(\'' + f.id + '\')"><span class="file-icon">' + icon + '</span><span class="file-name">' + esc(f.name) + '</span><span class="file-size">' + size(f.size) + (f.from_team ? ' • from our team' : '') + '</span></div>'; }
  window.renderFilesGrid = function () {
    var want = function (n) { return tab === 'all' || FOLDER[tab].test(n); }, html = folders().filter(want).map(function (n) { return '<div class="folder-item" data-folder="' + esc(n) + '" onclick="openFileFolder(this.dataset.folder)"><span class="folder-icon">📁</span><span class="folder-name">' + esc(n) + '</span><span class="folder-count">' + acc.files.filter(function (f) { return f.folder === n; }).length + ' files</span></div>'; }).join('');
    if (tab === 'all') html += acc.runs.map(function (r) { return '<div class="file-item" onclick="Bridge.pull(\'' + r.id + '\')"><span class="file-icon">📊</span><span class="file-name">' + esc(r.name) + '</span><span class="file-size">' + ({ done: 'Ready', failed: 'We are checking it', queued: 'Queued' }[r.status] || 'Running') + '</span></div>'; }).join('') + acc.files.filter(function (f) { return !f.folder; }).map(fileItem).join('');
    $('filesGrid').innerHTML = html || empty('No files yet. Upload some!');
  };
  window.switchFilesTab = function (t) { tab = t; mark('.files-tab', t); renderFilesGrid(); };
  window.createFolder = function () { newFolder('cryptic_folders', renderFilesGrid); };
  async function send(list, folder) {
    list = Array.from(list); if (!list.length) return; var bad = [];
    showToast('Uploading ' + list.length + ' file(s)...');
    for (var f of list) try { if (f.size > 10485760) throw new Error('over 10 MB'); await Platform.upload(f, { folder: folder || '' }); } catch (e) { bad.push(f.name + ': ' + e.message); }
    await refresh(); if (bad.length) B.pop({ title: 'Some files were not uploaded', html: '<p>' + bad.map(esc).join('<br>') + '</p>' }); else showToast('Uploaded');
  }
  window.uploadFiles = function (i) { var l = Array.from(i.files); i.value = ''; send(l); };
  window.handleFileDrop = function (e) { e.preventDefault(); e.currentTarget.classList.remove('active'); send(e.dataTransfer.files); };
  var grid = $('filesGrid');
  grid.addEventListener('dragstart', function (e) { var f = e.target.closest('[data-file]'); if (f) e.dataTransfer.setData('text/plain', f.dataset.file); });
  grid.addEventListener('dragover', function (e) { if (e.target.closest('[data-folder]')) e.preventDefault(); });
  grid.addEventListener('drop', function (e) { var d = e.target.closest('[data-folder]'); if (!d) return; e.preventDefault(); if (e.dataTransfer.files.length) return send(e.dataTransfer.files, d.dataset.folder); var id = e.dataTransfer.getData('text/plain'); if (id) Platform.api('fileMove', { id: id, folder: d.dataset.folder }).then(refresh).then(function () { showToast('Moved to ' + d.dataset.folder); }).catch(fail); });
  window.openFileFolder = function (n) {
    var l = acc.files.filter(function (f) { return f.folder === n; }), mine = read('cryptic_folders', []).some(function (f) { return f.name === n; });
    var w = B.pop({ title: '📁 ' + n, wide: true, html: '<div class="files-grid">' + (l.map(fileItem).join('') || empty('Empty folder')) + '</div>' + B.field('Add files', 'up', { type: 'file' }), extra: mine && !l.length ? 'Delete folder' : '', onExtra: function () { write('cryptic_folders', read('cryptic_folders', []).filter(function (f) { return f.name !== n; })); B.sync(); B.closePop(); renderFilesGrid(); } });
    var up = w.querySelector('[type=file]'); up.multiple = true; up.onchange = function () { var x = Array.from(up.files); B.closePop(); send(x, n).then(function () { if (!$('csPop')) openFileFolder(n); }); };
  };
  B.file = function (id) {
    var f = acc.files.find(function (x) { return x.id === id; }); if (!f) return;
    B.pop({ title: f.name, html: '<p>' + size(f.size) + ' • ' + day(f.created) + (f.order_ref ? ' • ' + esc(f.order_ref) : '') + '</p>' + B.field('Folder', 'folder', { options: [['', 'No folder']].concat(folders()), value: f.folder }) + '<button type="button" class="cs-link" onclick="Bridge.dropDoc(\'' + id + '\')">Delete this file</button>',
      extra: 'Download', onExtra: function () { downloadFile(id); }, ok: 'Save', onOk: async function (w, d) { if (d.folder !== f.folder) { await Platform.api('fileMove', { id: id, folder: d.folder }); await refresh(); } } });
  };
  window.downloadFile = function (id) { Platform.api('fileUrl', { id: id }).then(function (r) { var a = document.createElement('a'); a.href = r.url; a.rel = 'noopener'; a.target = '_blank'; a.click(); }).catch(fail); };
  B.dropDoc = window.deleteFile = function (id) { var f = acc.files.find(function (x) { return x.id === id; }); B.pop({ title: 'Delete "' + f.name + '"?', html: '<p>This cannot be undone.</p>', cancel: 'Keep it', ok: 'Delete', onOk: async function () { await Platform.api('fileDelete', { id: id }); await refresh(); } }); };
  B.pull = async function (id) {
    var r = acc.runs.find(function (x) { return x.id === id; }); if (r.status !== 'done') return showToast(r.status === 'failed' ? 'We are checking this pull. You do not need to do anything.' : 'Still running. It shows here when it is ready.');
    try { var x = await Platform.api('runItems', { id: id }), keys = Array.from(new Set(x.items.flatMap(Object.keys))); B.download(x.name + '.csv', B.csv([keys].concat(x.items.map(function (i) { return keys.map(function (k) { return i[k]; }); }))), 'text/csv'); } catch (e) { fail(e); }
  };

  // ---- booking: times are the agency's, shown in the visitor's time zone ----
  var zone = function () { return (Platform.settings || {}).timezone || 'America/New_York'; }, here = Intl.DateTimeFormat().resolvedOptions().timeZone, MIN = { discovery: 30, demo: 45, partnership: 60, support: 20 }, moving = null, booked = null;
  function offset(t, tz) { var p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(t).map(function (x) { return [x.type, +x.value]; })); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(t / 6e4) * 6e4; }
  B.instant = function (date, time, tz) { var d = date.split('-').map(Number), m = time.match(/(\d+):(\d+) (AM|PM)/), h = m[1] % 12 + (m[3] === 'PM' ? 12 : 0), g = Date.UTC(d[0], d[1] - 1, d[2], h, +m[2]); return new Date(g - offset(g - offset(g, tz), tz)); };
  var when = function (m) { return B.instant(m.data.date, m.data.time, m.data.timezone || zone()); };
  var upcoming = function () { return kind('booking').filter(function (m) { return m.status === 'confirmed' && when(m) > Date.now() - 36e5; }).sort(function (a, b) { return when(a) - when(b); }); };
  var past = function () { var u = upcoming(); return kind('booking').filter(function (m) { return u.indexOf(m) < 0; }); };
  var typeName = function (t) { return { discovery: 'Discovery Call', demo: 'Product Demo', partnership: 'Partnership', support: 'Support' }[t] || 'Call'; };
  var nice = function (d, tz) { return d.toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: tz || here, timeZoneName: 'short' }); };
  var ymd = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function prefillBooking() { var u = Platform.user; if (!u) return; var n = u.name.split(' '), p = read('cs_profile', {}); [['bookFirstName', n[0]], ['bookLastName', n.slice(1).join(' ')], ['bookEmail', u.email], ['bookPhone', u.phone], ['bookCompany', p.business], ['bookWebsite', p.website]].forEach(function (x) { if (x[1] && !$(x[0]).value) $(x[0]).value = x[1]; }); }
  // V6 asks the meeting format twice; the second screen has every choice, so the flow starts there.
  patch('updateBookingProgressDots', function (orig) { return function (s) { orig(Math.max(1, s - 1)); }; });
  patch('nextBookingStep', function (orig) { return function (s) {
    if (s === 3 && (!$('bookFirstName').value.trim() || !/^\S+@\S+\.\S+$/.test($('bookEmail').value.trim()))) return showToast('Enter your first name and a valid email');
    orig(s); if (s === 5) { fillZones(); renderCalendar(); if (!selectedDate) $('timeslotsGrid').innerHTML = '<p class="cs-note">Pick a day to see open times.</p>'; }
  }; });
  patch('prevBookingStep', function (orig) { return function (s) { orig($('bookingStep5').classList.contains('active') ? 4 : s); }; });
  after('closeBooking', function () { $('bookingStep0').classList.remove('active'); $('bookingStep1').classList.add('active'); moving = null; });
  function fillZones() { var z = $('timezone'), tz = Array.from(new Set([here, zone(), 'America/New_York', 'America/Los_Angeles', 'Europe/London'])); if (z.options.length === tz.length && z.options[0].value === here) return; z.innerHTML = tz.map(function (t) { return '<option value="' + t + '">' + t.replace(/_/g, ' ') + '</option>'; }).join(''); z.setAttribute('aria-label', 'Time zone'); }
  $('timezone').addEventListener('change', drawSlots);
  var slots = null;
  function drawSlots() {
    if (!slots) return; var d = ymd(selectedDate), keepSlot = (one('.timeslot-btn.selected') || { dataset: {} }).dataset.slot, tz = $('timezone').value;
    $('timeslotsGrid').innerHTML = slots.slots.map(function (s) { var t = B.instant(d, s, slots.timezone), off = slots.taken.indexOf(s) > -1 || t < Date.now(); return '<button class="timeslot-btn' + (s === keepSlot && !off ? ' selected' : '') + '" data-slot="' + s + '"' + (off ? ' disabled' : '') + ' onclick="selectTimeslot(this)">' + t.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: tz }) + '</button>'; }).join('') || '<p class="cs-note">No open times on this day.</p>';
  }
  after('selectCalDate', async function () { if (!selectedDate) return; var d = ymd(selectedDate); $('timeslotsGrid').innerHTML = '<p class="cs-note">Loading times...</p>'; slots = null; try { var r = await Platform.api('slots', { date: d }); if (ymd(selectedDate) !== d) return; slots = r; drawSlots(); } catch (e) { $('timeslotsGrid').innerHTML = '<p class="cs-note">' + esc(e.message) + '</p>'; } });
  window.confirmBooking = window.submitBooking = async function () {
    var s = one('.timeslot-btn.selected'), btn = one('.bstep-confirm'); if (!selectedDate || !s) return showToast('Choose a day and a time');
    var v = function (id) { return $(id).value.trim(); }, r = function (n) { var e = one('input[name="' + n + '"]:checked'); return e ? e.value : ''; };
    var d = { date: ymd(selectedDate), time: s.dataset.slot, type: r('meetingType'), format: r('bookingFormat'), name: v('bookFirstName') + ' ' + v('bookLastName'), phone: v('bookPhone'), company: v('bookCompany'), website: v('bookWebsite'), industry: /^Select/.test(v('bookIndustry')) ? '' : v('bookIndustry'), size: r('compSize') };
    if (d.format === 'phone' && !d.phone) { prevBookingStep(2); $('bookingStep4').classList.remove('active'); $('bookingStep2').classList.add('active'); $('bookPhone').focus(); return showToast('Add a phone number for a phone call'); }
    B.busy(btn, true);
    try {
      var res = await Platform.api('send', { kind: 'booking', email: v('bookEmail'), data: d }); if (moving) await Platform.api('cancelBooking', { id: moving }).catch(fail);
      moving = null; booked = { data: Object.assign({ timezone: slots.timezone }, d) }; var t = when(booked);
      text('confirmDate', t.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })); text('confirmTime', t.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })); text('confirmType', typeName(d.type) + ' (' + d.format + ')');
      one('#bookingSuccess p').textContent = res.mailed ? "We've sent a confirmation to your email" : 'You can see and change it below and under Meetings.';
      all('.booking-step').forEach(function (x) { x.classList.remove('active'); }); $('bookingSuccess').style.display = ''; $('bookingSuccess').classList.add('active');
      addActivity('📅', 'Booked a ' + typeName(d.type) + ' for ' + nice(t)); triggerConfetti(); selectedDate = null; slots = null; refresh();
    } catch (e) { fail(e); if (e.status === 409) selectCalDate(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate()); } finally { B.busy(btn, false); }
  };
  function calItem(m) { var t = when(m), end = new Date(+t + (MIN[m.data.type] || 30) * 6e4), f = function (d) { return d.toISOString().replace(/[-:]|\.\d{3}/g, ''); }; return { a: f(t), b: f(end), title: typeName(m.data.type) + ' with CrypticSavants', where: m.data.link || (m.data.format === 'phone' ? 'Phone call' : 'Link in your CrypticSavants account, under Meetings') }; }
  window.addToCalendar = function () { var m = booked || upcoming()[0]; if (!m) return showToast('Book a call first'); var c = calItem(m); window.open('https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(c.title) + '&dates=' + c.a + '/' + c.b + '&location=' + encodeURIComponent(c.where), '_blank', 'noopener'); };
  window.syncCalendarToGoogle = function () { var m = booked || upcoming()[0]; if (!m) return showToast('Book a call first'); var c = calItem(m); B.download('crypticsavants-call.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CrypticSavants//EN', 'BEGIN:VEVENT', 'UID:' + c.a + '@crypticsavants', 'DTSTAMP:' + c.a, 'DTSTART:' + c.a, 'DTEND:' + c.b, 'SUMMARY:' + c.title, 'LOCATION:' + c.where, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'), 'text/calendar'); };
  all('.bsp-btn')[1].textContent = '📥 Calendar file';
  function drawBookings() {
    var item = function (m, old) { var t = when(m), b = function (fn, icon, name) { return '<button onclick="' + fn + "('" + m.id + "')\" title=\"" + name + '" aria-label="' + name + '">' + icon + '</button>'; }; return '<div class="blog-item ' + (old ? 'past' : 'upcoming') + '"><div class="blog-date"><span class="blog-day">' + t.getDate() + '</span><span class="blog-month">' + t.toLocaleString([], { month: 'short' }) + '</span></div><div class="blog-info"><span class="blog-title">' + typeName(m.data.type) + (m.status === 'cancelled' ? ' (cancelled)' : '') + '</span><span class="blog-time">' + nice(t) + '</span></div><div class="blog-actions">' + (old ? b('viewBookingNotes', '📝', 'Notes') + b('rebookMeeting', '🔄', 'Book again') : b('rescheduleBooking', '✏️', 'Reschedule') + b('cancelBooking', '❌', 'Cancel')) + '</div></div>'; };
    $('upcomingBookings').innerHTML = upcoming().map(function (m) { return item(m); }).join('') || empty('No calls booked yet.'); $('pastBookings').innerHTML = past().map(function (m) { return item(m, true); }).join('') || empty('Past calls show here.');
  }
  var find = function (id) { return acc.inbox.find(function (m) { return m.id === id; }); };
  function again(m) { [['bookPhone', m.data.phone], ['bookCompany', m.data.company], ['bookWebsite', m.data.website]].forEach(function (x) { if (x[1]) $(x[0]).value = x[1]; }); [['meetingType', m.data.type], ['bookingFormat', m.data.format]].forEach(function (x) { var e = all('input[name="' + x[0] + '"]').filter(function (i) { return i.value === x[1]; }).pop(); if (e) e.checked = true; }); prefillBooking(); selectedDate = null; $('bookingSuccess').classList.remove('active'); nextBookingStep(5); $('bookingForm').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  window.rescheduleBooking = function (id) { moving = id; again(find(id)); showToast('Pick a new time. The old one is released when you confirm.'); };
  window.rebookMeeting = function (id) { moving = null; again(find(id)); };
  window.cancelBooking = function (id) { B.pop({ title: 'Cancel this call?', html: '<p>' + nice(when(find(id))) + '</p>', cancel: 'Keep it', ok: 'Cancel call', onOk: async function () { await Platform.api('cancelBooking', { id: id }); await refresh(); } }); };
  window.viewBookingNotes = window.viewTranscript = function (id) { var m = find(id); B.pop({ title: typeName(m.data.type), html: '<p>' + nice(when(m)) + '</p><p>' + (m.data.teamNotes ? rich(m.data.teamNotes) : 'Our team has not added notes for this call.') + '</p>', extra: m.data.recording ? 'Open recording' : '', onExtra: function () { playRecording(id); } }); };
  window.playRecording = window.viewRecording = function (id) { var m = find(id); if (/^https:/.test(m.data.recording || '')) window.open(m.data.recording, '_blank', 'noopener'); else showToast('There is no recording for this call'); };
  var bf = 'all'; window.filterBookings = function () { bf = { all: 'upcoming', upcoming: 'past', past: 'all' }[bf]; one('.blog-filter').textContent = { all: 'All', upcoming: 'Upcoming', past: 'Past' }[bf]; all('.blog-category').forEach(function (c, i) { c.style.display = bf === 'all' || (bf === 'past') === (i === 1) ? '' : 'none'; }); };

  // ---- meetings ----
  var lib = '';
  function drawMeetings() {
    var l = all('#meetingsHome .meeting-list'), it = function (m, b) { return '<div class="meeting-item"><div class="mi-time">' + nice(when(m)) + '</div><div class="mi-info"><span class="mi-title">' + typeName(m.data.type) + '</span><span class="mi-person">' + (m.data.format === 'phone' ? 'Phone call' : 'Video call') + '</span></div>' + b + '</div>'; };
    l[0].innerHTML = upcoming().map(function (m) { return it(m, m.data.format === 'phone' ? '' : '<button class="mi-join" onclick="joinMeeting(\'' + m.id + '\')">Join</button>'); }).join('') || empty('No meetings booked yet.');
    l[1].innerHTML = past().filter(function (m) { return m.status !== 'cancelled'; }).map(function (m) { return it(m, '<button class="mi-view" onclick="viewBookingNotes(\'' + m.id + '\')">Notes</button>'); }).join('') || empty('Past meetings show here.');
    var kept = past().filter(function (m) { return m.data.recording || m.data.teamNotes; }), types = Array.from(new Set(kept.map(function (m) { return m.data.type; }))), q = $('librarySearch').value.toLowerCase();
    one('.library-folders').innerHTML = types.map(function (t) { return '<div class="lib-folder' + (lib === t ? ' active' : '') + '" onclick="Bridge.lib(\'' + esc(t) + '\')"><span>📁</span><span>' + typeName(t) + '</span><span class="lib-count">' + kept.filter(function (m) { return m.data.type === t; }).length + '</span></div>'; }).join('');
    one('.library-items').innerHTML = kept.filter(function (m) { return (!lib || m.data.type === lib) && (typeName(m.data.type) + ' ' + nice(when(m)) + ' ' + (m.data.teamNotes || '')).toLowerCase().indexOf(q) > -1; }).map(function (m) { return '<div class="lib-item"><span class="lib-thumb">📹</span><div class="lib-info"><span class="lib-title">' + typeName(m.data.type) + '</span><span class="lib-meta">' + nice(when(m)) + '</span></div><div class="lib-actions"><button aria-label="Notes" onclick="viewTranscript(\'' + m.id + '\')">📝</button>' + (m.data.recording ? '<button aria-label="Play recording" onclick="playRecording(\'' + m.id + '\')">▶️</button>' : '') + '</div></div>'; }).join('') || empty('Recordings and notes from your calls show here.');
  }
  B.lib = function (t) { lib = lib === t ? '' : t; drawMeetings(); };
  $('librarySearch').addEventListener('input', drawMeetings);
  // Zoom and Meet do not run inside other sites, so the call opens in its own tab.
  function openCall(v) {
    v = String(v || '').trim(); var id = v.replace(/[\s-]/g, ''), url = /^https:\/\//i.test(v) ? v : /^\d{9,11}$/.test(id) ? 'https://zoom.us/j/' + id : /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/i.test(v) ? 'https://meet.google.com/' + v : '';
    if (!url) return showToast('Enter a meeting link that starts with https:// or a Zoom ID');
    switchMeetingsTab('live'); window.open(url, '_blank', 'noopener'); one('#zoomPlaceholder p').textContent = 'Your call opened in a new tab.' + ($('zoomPasscode').value ? ' Passcode: ' + $('zoomPasscode').value : '');
  }
  window.joinZoomMeeting = function () { openCall($('zoomMeetingId').value); }; window.quickJoin = function () { openCall($('meetingUrl').value); };
  window.joinMeeting = function (id) { var m = find(id); if (m.data.link) openCall(m.data.link); else B.pop({ title: typeName(m.data.type), html: '<p>' + nice(when(m)) + '</p><p>Our team adds the link before the call. It shows here.</p>' }); };
  window.joinBookedMeeting = function () { var m = upcoming()[0]; if (m) joinMeeting(m.id); else showToast('No upcoming meetings. Book a call first.'); };
  window.startNewMeeting = function () { switchAccountTab('booking'); };
  window.endMeeting = function () { one('#zoomPlaceholder p').textContent = 'Enter a meeting ID or click Join to connect'; $('zoomMeetingId').value = $('zoomPasscode').value = ''; switchMeetingsTab('home'); };
  window.sendLiveChat = async function () { var i = $('liveChatInput'), t = i.value.trim(); if (!t) return; i.value = ''; try { await toTeam('projects', t); $('liveChatMessages').insertAdjacentHTML('beforeend', '<div class="lcm-item"><span>You</span> <span>' + clock(Date.now()) + '</span><br>' + esc(t) + '</div>'); $('liveChatMessages').scrollTop = 1e6; } catch (e) { i.value = t; fail(e); } };
  one('#liveChatMessages span').textContent = 'Messages here go to our team. You also find them under Messages.';

  // ---- proposals ----
  patch('selectProposalIntent', function (orig) { return function (v) { orig(v); var u = Platform.user || {}, p = read('cs_profile', {}); $('proposalPhone').value = u.phone || ''; $('proposalBusiness').value = p.business || ''; $('proposalWebsite').value = p.website || ''; $('proposalMessage').focus(); }; });
  window.submitProposal = async function () {
    var v = function (id) { return $(id).value.trim(); }, btn = one('#proposalForm .login-submit'); if (!v('proposalMessage')) { $('proposalMessage').focus(); return showToast('Tell us about your proposal'); }
    B.busy(btn, true);
    try { await Platform.api('send', { kind: 'proposal', data: { subject: v('proposalSubject'), intent: proposalIntent, message: v('proposalMessage'), phone: v('proposalPhone'), business: v('proposalBusiness'), website: v('proposalWebsite'), times: v('proposalTimes'), budget: v('proposalBudget') } }); resetProposalFlow(); addActivity('📨', 'Sent a proposal'); triggerConfetti(); showToast('Proposal sent. We reply here and by email.'); await refresh(); } catch (e) { fail(e); } finally { B.busy(btn, false); }
  };
  window.loadPastProposals = function () {
    var p = kind('proposal'); $('pastProposals').style.display = 'block';
    $('proposalsList').innerHTML = p.map(function (m) { return row(m.data.subject || 'Proposal', day(m.created) + ' • ' + m.status, "Bridge.thread('" + m.id + "')"); }).join('') + (acc.quotes.length ? '<h4>Your client links</h4>' + acc.quotes.map(function (q) { return row(q.data.name, 'Client pays ' + money(q.data.price) + ' • you earn ' + money(q.data.take) + ' • ' + q.status, "window.open('quote.html?t=" + q.token + "','_blank','noopener')", q.status === 'open' ? '<button type="button" class="cs-pop-btn" onclick="Bridge.closeLink(\'' + q.token + '\')">Close link</button>' : ''); }).join('') : '') + shares();
  };
  // ---- a lasting link per listing ----
  var goUrl = function (code) { return new URL('go.html?r=' + code, location.href).href; };
  function shares() {
    var all = CS_CATALOG.services.map(function (s) { return ['solution-' + s.id, s.name]; }).concat(CS_CATALOG.campaigns.map(function (c) { return ['campaign-' + c.id, c.name]; }), [['agents', 'Agent teams']]), pct = (Platform.settings || {}).refPct;
    return '<h4>My listing links</h4><p class="cs-note">Each listing has a link that is only yours. ' + (pct ? 'You earn ' + pct + '% on services people order within 30 days of opening it. We pay you after they pay.' : 'It counts visits and orders.') + '</p><div class="cs-two">' + B.field('Listing', 'shareItem', { options: all }) + '<div class="cs-field"><button type="button" class="cs-pop-btn main" onclick="Bridge.share(this.closest(\'.cs-two\').querySelector(\'select\').value)">Get my link</button></div></div>' +
      (acc.refs || []).map(function (r) { return row(r.name, r.visits + (r.visits === 1 ? ' visit • ' : ' visits • ') + r.orders + (r.orders === 1 ? ' order' : ' orders') + ' • earned ' + money(r.earned) + (r.waiting ? ' • ' + money(r.waiting) + ' waiting for payment' : ''), "Bridge.share('" + r.item + "')"); }).join('');
  }
  B.share = async function (item) {
    if (!Platform.user) { showToast('Log in to get your link'); return B.needLogin(function () { B.share(item); }); }
    try {
      var r = await Platform.api('refLink', { item: item }), url = goUrl(r.code);
      B.pop({ title: 'Your link', html: '<p>' + (r.pct ? 'You earn <strong>' + r.pct + '%</strong> on services people order within 30 days of opening it.' : 'It counts visits and orders.') + ' You see the numbers in your account under Proposals.</p>' + B.field('Link', 'link', { value: url }), ok: 'Copy link', onOk: async function (w) { var i = w.querySelector('input'); i.select(); await navigator.clipboard.writeText(url).catch(function () { document.execCommand('copy'); }); showToast('Link copied'); return false; } });
      refresh();
    } catch (e) { fail(e); }
  };
  B.closeLink = function (t) { B.pop({ title: 'Close this client link?', html: '<p>Your client can no longer order with it.</p>', cancel: 'Keep it open', ok: 'Close link', onOk: async function () { await Platform.api('closeQuote', { token: t }); await refresh(); } }); };

  // ---- assessment: three question sets with one set of buttons ----
  var set = 'business', at = 0, got = {}, box = function () { return $('assess' + set[0].toUpperCase() + set.slice(1)); }, qs = function () { return all('.assess-question', box()); };
  function drawAssess() { var q = qs(); q.forEach(function (e, i) { e.classList.toggle('active', i === at); }); $('assessProgressFill').style.width = at / q.length * 100 + '%'; text('assessProgressText', (at + 1) + '/' + q.length); one('.assess-btn.prev').disabled = !at; one('.assess-btn.next').textContent = at === q.length - 1 ? 'Get Results' : 'Next →'; }
  window.switchAssessType = function (t) { set = t; at = 0; got = {}; mark('.assess-type', t); all('.assess-section').forEach(function (s) { s.classList.toggle('active', s === box()); }); restartAssessment(); };
  window.restartAssessment = function () { at = 0; got = {}; $('assessQuestions').style.display = 'block'; box().style.display = ''; one('.assess-nav').style.display = 'flex'; one('.assess-progress').style.display = 'flex'; $('assessResults').style.display = 'none'; all('input', box()).forEach(function (i) { i.checked = false; }); all('textarea', box()).forEach(function (i) { i.value = ''; }); drawAssess(); };
  window.nextAssessQuestion = function () {
    var q = qs()[at], t = q.querySelector('textarea'), v = t ? t.value.trim() : all('input:checked', q).map(function (i) { return i.value; });
    if (!v.length) return showToast(t ? 'Write a short answer' : 'Please select an option');
    got[q.dataset.q] = v; if (at < qs().length - 1) { at++; return drawAssess(); }
    var a = read('cs_assess', {}); a[set] = got; write('cs_assess', a); B.sync(); showAssessResults(); addActivity('📋', 'Completed the ' + set + ' assessment'); drawGrowth(); renderRecommendations();
  };
  window.prevAssessQuestion = function () { if (at) { at--; drawAssess(); } };
  var fits = [], said = function () { return qs().map(function (q) { var v = got[q.dataset.q]; return [q.querySelector('h5').textContent, Array.isArray(v) ? v.map(function (x) { return all('input', q).find(function (i) { return i.value === x; }).parentElement.textContent.trim(); }).join(', ') : v]; }); };
  window.showAssessResults = function () {
    box().style.display = 'none'; one('.assess-nav').style.display = 'none'; one('.assess-progress').style.display = 'none'; $('assessResults').style.display = 'block';
    var v = Object.values(got), typed = v.filter(function (x) { return typeof x === 'string'; }).join(' ').toLowerCase().split(/[^a-z0-9-]+/).filter(function (w) { return w.length > 3 && !SKIP.test(w); });
    fits = B.match(wordsOf(v.flat()).concat(typed), { count: 4 });
    $('assessResultsList').innerHTML = fits.map(function (x) { return '<div class="assess-result-item" onclick="viewRecommendation(\'' + x.s.id + '\')"><span class="assess-result-icon">🎯</span><span class="assess-result-text">' + esc(x.s.name + ' - ' + x.s.subtitle) + '</span><span class="assess-result-score">' + money(x.s.price) + '</span></div>'; }).join('') || empty('Send us your answers and we will suggest a plan.');
  };
  window.exportAssessmentPDF = function () { B.printDoc('Your assessment', said().map(function (x) { return '<h2>' + esc(x[0]) + '</h2><p>' + esc(x[1]) + '</p>'; }).join('') + '<h2>Solutions that fit</h2><ul>' + fits.map(function (x) { return '<li>' + esc(x.s.name) + ', ' + money(x.s.price) + '</li>'; }).join('') + '</ul>'); };
  one('.assess-results-actions').insertAdjacentHTML('beforeend', '<button class="assess-export" onclick="Bridge.sendAssess()">📨 Send to our team</button>');
  B.sendAssess = async function () { try { await Platform.api('send', { kind: 'assessment', data: Object.fromEntries([['subject', set + ' assessment']].concat(said())) }); showToast('Sent. We reply under Messages and by email.'); refresh(); } catch (e) { fail(e); } };

  // ---- settings ----
  var PRO = { business: 'settingsBusiness', industry: 'settingsIndustry', website: 'settingsWebsite', linkedin: 'settingsLinkedin', instagram: 'settingsInstagram', tiktok: 'settingsTiktok' };
  function fillSettings() { var u = Platform.user, p = read('cs_profile', {}); if (!u || $('settingsPane').contains(document.activeElement)) return; $('settingsName').value = u.name; $('settingsEmail').value = u.email; $('settingsPhone').value = u.phone || ''; Object.keys(PRO).forEach(function (k) { if (p[k]) $(PRO[k]).value = p[k]; }); all('input[name="growthFocus"]').forEach(function (c) { c.checked = (p.focus || []).indexOf(c.value) > -1; }); }
  B.profile = function () { var p = read('cs_profile', {}), o = Array.from($('pdIndustry').options).find(function (x) { return p.industry && x.value && x.textContent.slice(0, 4) === p.industry.slice(0, 4); }); return { company: p.business, website: p.website, industry: o && o.value }; };
  window.saveSettings = async function () {
    var u = Platform.user, b = { name: $('settingsName').value.trim(), email: $('settingsEmail').value.trim(), phone: $('settingsPhone').value.trim() }, p = { focus: all('input[name="growthFocus"]:checked').map(function (c) { return c.value; }) };
    Object.keys(PRO).forEach(function (k) { p[k] = $(PRO[k]).value.trim(); }); if (/^Select/.test(p.industry)) p.industry = '';
    var go = async function (pw) { var r = await Platform.api('profile', Object.assign({ password: pw }, b)); Platform.user = Object.assign(u, r.user); state.user = { name: u.name, email: u.email, phone: u.phone }; write('cs_profile', p); await push(); text('accountName', u.name); text('accountEmail', u.email); drawGrowth(); showToast('Settings saved'); };
    if (b.email.toLowerCase() !== u.email) return B.pop({ title: 'Confirm your new email', html: '<p>You will log in with ' + esc(b.email) + '.</p>' + B.field('Your password', 'pw', { type: 'password', required: true, auto: 'current-password' }), ok: 'Change email', onOk: function (w, d) { return go(d.pw); } });
    try { await go(''); } catch (e) { fail(e); }
  };
  one('#settingsPane .login-submit').insertAdjacentHTML('afterend', '<button type="button" class="cs-link" onclick="Bridge.password()">Change password</button>');
  B.password = function () { B.pop({ title: 'Change password', html: B.field('Current password', 'old', { type: 'password', required: true, auto: 'current-password' }) + B.field('New password', 'password', { type: 'password', required: true, auto: 'new-password', hint: 'At least 8 characters' }), ok: 'Change password', onOk: async function (w, d) { await Platform.api('password', d); showToast('Password changed. Other devices are logged out.'); } }); };
  $('paymentCards').innerHTML = '<p class="section-desc">We do not store cards. You enter your card on the secure payment page when you order.</p>'; one('.add-card-btn').textContent = 'How can I pay?';
  window.addPaymentCard = function () { var p = (Platform.settings || {}).pay || {}, on = [['card', 'Card'], ['paypal', 'PayPal'], ['wave', 'Wave'], ['bank', 'Bank transfer']].filter(function (x) { return p[x[0]]; }).map(function (x) { return x[1]; }); B.pop({ title: 'Ways to pay', html: '<p>' + (on.length ? 'You can pay with ' + on.join(', ') + ' at checkout.' : 'Place your order and we send you a way to pay.') + '</p>' }); };
  all('.int-status').forEach(function (e) { e.className = 'int-status'; e.textContent = 'Request'; });
  window.connectIntegration = function (n) { if (n === 'calendar') return syncCalendarToGoogle(); var name = n[0].toUpperCase() + n.slice(1); B.ask({ title: 'Connect ' + name, intro: 'Our team connects ' + name + ' to your project with you. Tell us what it should do.', kind: 'message', ok: 'Ask for it', data: { category: 'projects', text: 'Please connect ' + name + ' to my project.' }, done: refresh }); };

  // ---- links to the two new modules, inside the menus V6 already has ----
  one('.sidebar-360-wrap').insertAdjacentHTML('beforeend', CSNav('', null, ['home', 'campaigns']));
  CSSide($('sidebar'), 'Filters');
  // Each group of filters opens and closes. The first is open, and a group with a choice in it is marked.
  all('.sidebar .filter-section').forEach(function (s, i) {
    var h = s.querySelector('h3'), b = document.createElement('button'), shut = (Platform.read('cs_filters', {}) || {})[i]; if (!h) return;
    b.type = 'button'; b.innerHTML = '<span></span>' + Icon('down'); b.firstChild.textContent = h.textContent; h.replaceChildren(b);
    var set = function (on) { s.classList.toggle('shut', !on); b.setAttribute('aria-expanded', on); }; set(shut === undefined ? i === 0 : !shut);
    b.onclick = function () { var on = s.classList.contains('shut'), all = Platform.read('cs_filters', {}) || {}; set(on); all[i] = !on; Platform.write('cs_filters', all); };
  });
  all('.cfn-dropdown').forEach(function (d) { var t = d.querySelector('.cfn-btn').textContent, l = /SUPREME AI/.test(t) ? ['agents.html', '🤖', 'Build an agent team'] : /AUTOMATION/.test(t) ? ['os.html', '🧠', 'Open your Business OS'] : /DATA/.test(t) ? ['data.html', '📊', 'Order prospect data'] : null; if (l) d.querySelector('.cfn-menu').insertAdjacentHTML('afterbegin', '<a class="cfn-menu-item" href="' + l[0] + '"><span class="mi">' + l[1] + '</span>' + l[2] + '</a>'); });

  // ---- contact links from the admin settings ----
  var acts = all('#floatingActions .floating-action'); acts[0].setAttribute('onclick', 'showAccount()'); acts[1].setAttribute('onclick', 'showMessages()'); acts[2].setAttribute('onclick', 'Bridge.call()');
  B.call = function () { var p = (Platform.settings || {}).phone; if (p) location.href = 'tel:' + p.replace(/[^\d+]/g, ''); else showBooking(); };
  B.onSettings = function () {
    googleLogin();
    var s = Platform.settings, so = s.social || {}, le = s.legal || {}, ok = function (u) { return /^https:\/\//.test(u || ''); };
    all('a[href*="/cdn-cgi/l/email-protection"]').forEach(function (a) { a.href = 'mailto:' + s.email; if (a.classList.contains('__cf_email__')) a.textContent = s.email; });
    all('a.banner-icon[href*="linkedin.com"]').forEach(function (a) { if (ok(so.linkedin)) a.href = so.linkedin; else a.style.display = 'none'; });
    all('.footer-social-btn').forEach(function (b, i) { var n = ['x', 'linkedin', 'instagram', 'youtube'][i]; b.setAttribute('aria-label', n); b.style.display = ok(so[n]) ? '' : 'none'; b.onclick = function () { window.open(so[n], '_blank', 'noopener'); }; });
    all('.footer-legal a').forEach(function (a, i) { var u = le[['privacy', 'terms', 'cookies'][i]]; if (ok(u)) { a.href = u; a.target = '_blank'; a.rel = 'noopener'; } else a.onclick = function (e) { e.preventDefault(); B.pop({ title: a.textContent, html: '<p>This page is not published yet. Ask us at <a href="mailto:' + esc(s.email) + '">' + esc(s.email) + '</a>.</p>' }); }; });
  };
  // Promises nobody can keep are worded as what we do.
  all('.builder-slide').forEach(function (s) { if (/Guaranteed/.test(s.textContent)) { s.querySelector('.builder-slide-title').textContent = 'Results You Can Measure'; s.querySelector('.builder-slide-text').textContent = 'You see the numbers behind every solution'; } });
  var copy = one('.footer-copy'); copy.textContent = copy.textContent.replace(/20\d\d/, new Date().getFullYear());

  function toSignup() { if (Platform.user) return; if (!B.walled) showLogin(); switchLoginTab('signup'); $('signupName').focus(); }
  window.addEventListener('hashchange', function () { if (location.hash === '#signup') { history.replaceState(history.state, '', location.pathname); toSignup(); } });

  // ---- start: login, reset links and people coming back from the payment page ----
  B.onStart = async function () {
    putBack(); drawActivity(); drawAssess(); $('bookingStep0').classList.remove('active'); $('bookingStep1').classList.add('active');
    if (await Platform.me()) signed(true); updateAuthUI();
    var reset = location.hash.match(/^#reset=([\w-]+)$/), q = new URLSearchParams(location.search), ref = q.get('order'), want = location.hash.match(/^#(account|messages|booking|proposals|files|360|campaigns?|checkout)$/), join = location.hash === '#signup';
    if (reset || ref || want || join) history.replaceState(history.state, '', location.pathname);
    if (reset) B.pop({ title: 'Set a new password', html: B.field('New password', 'password', { type: 'password', required: true, auto: 'new-password', hint: 'At least 10 characters' }), ok: 'Save password', onOk: async function (w, d) { Platform.signedIn(await Platform.api('reset', { token: reset[1], password: d.password })); await signed(true); if (B.isAdmin()) location.assign('admin.html'); else showAccount(); } });
    else if (ref) { var o = await B.viewOrder(ref, q.get('t')); if (o && o.status !== 'pending_payment') { state.cart = []; updateCartUI(); triggerConfetti(); } else if (o) $('csPop').querySelector('.cs-pop-body').insertAdjacentHTML('afterbegin', '<p>This order is not paid yet. Your cart is still here.</p>'); }
    else if (join) toSignup();
    else if (want) ({ checkout: function () { if (state.cart.length) goToCheckout(); else toggleCart(); }, 360: open360BuilderPage, campaign: function () { openCampaignBuilder(); }, campaigns: function () { switchListingView('campaigns'); }, account: function () { showAccount(); } }[want[1]] || function () { B.goTab(want[1]); })();
  };
})();
