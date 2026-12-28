// Part 6: the project page. Every question the team needs, saved while people type.
(function () {
  'use strict';
  var B = Bridge, $ = B.$, esc = Platform.esc, cat = CS_CATALOG, doc = document, view = $('projectDetailsView'), form = view.querySelector('.pd-form');
  var ownSections = Array.from(form.querySelectorAll('.pd-section')), IDS = ['business', 'goals', 'assets', 'notes'];
  ownSections.forEach(function (s, i) { s.id = 'pd-' + IDS[i]; s.querySelector('h4').textContent = ['Business', 'Goals', 'Brand files', 'Anything else'][i]; });
  view.querySelector('.pd-header h2').textContent = 'Tell us about your project';
  view.querySelector('.pd-header p').textContent = 'Answer what you know. Everything is saved while you type.';
  form.insertAdjacentHTML('beforebegin', '<nav class="pd-nav" id="pdNav" aria-label="Sections of this page"></nav>');
  view.querySelector('.pd-btn.continue').textContent = 'Continue to details and payment';

  function input(q) {
    var id = 'pdx_' + q.key, help = q.help ? '<small>' + esc(q.help) + '</small>' : '';
    if (q.type === 'choice' || q.type === 'many') return '<fieldset class="pd-pick" data-q="' + esc(q.key) + '"><legend>' + esc(q.label) + '</legend>' + help + '<div>' + (q.options || []).map(function (o) { return '<label><input type="' + (q.type === 'many' ? 'checkbox' : 'radio') + '" name="' + esc(id) + '" value="' + esc(o) + '"><span>' + esc(o) + '</span></label>'; }).join('') + '</div></fieldset>';
    return '<div class="form-group"><label for="' + esc(id) + '">' + esc(q.label) + '</label>' + (q.type === 'long' ? '<textarea' : '<input type="' + ({ date: 'date', link: 'url' }[q.type] || 'text') + '"') + ' id="' + esc(id) + '" data-q="' + esc(q.key) + '">' + (q.type === 'long' ? '</textarea>' : '') + help + '</div>';
  }
  function draw() {
    form.querySelectorAll('.pd-x').forEach(function (e) { e.remove(); });
    var last = {};
    Details.briefFor(cat, state.cart.map(function (i) { return i.line; }).concat(B.showing || [])).forEach(function (s, i) {
      var at = Details.OWN[s.after] ? s.after : 'goals', e = doc.createElement('div');
      e.className = 'pd-section pd-x'; e.id = 'pdx-' + i; e.innerHTML = '<h4>' + esc(s.title) + '</h4>' + (s.about ? '<p class="pd-about">Only for this part of your order</p>' : '') + '<div class="pd-fields">' + s.fields.map(input).join('') + '</div>';
      (last[at] || $('pd-' + at)).after(e); last[at] = e;
    });
    fill(); count();
  }
  function fill() {
    var p = Platform.read('projectDetails', {});
    form.querySelectorAll('[data-q]').forEach(function (e) {
      var v = p[e.dataset.q]; if (v == null) return;
      if (e.tagName === 'FIELDSET') e.querySelectorAll('input').forEach(function (i) { i.checked = [].concat(v).indexOf(i.value) > -1; }); else e.value = v;
    });
  }
  function read() {
    var goal = form.querySelector('input[name="pdGoal"]:checked');
    var p = { company: $('pdCompany').value.trim(), industry: $('pdIndustry').value, website: $('pdWebsite').value.trim(), goal: goal ? goal.value : '', audience: $('pdAudience').value.trim(), notes: $('pdNotes').value.trim() };
    form.querySelectorAll('[data-q]').forEach(function (e) {
      if (e.tagName !== 'FIELDSET') { if (e.value.trim()) p[e.dataset.q] = e.value.trim(); return; }
      var l = Array.from(e.querySelectorAll('input:checked')).map(function (i) { return i.value; });
      if (l.length) p[e.dataset.q] = e.querySelector('[type=checkbox]') ? l : l[0];
    });
    return p;
  }
  // The list at the side shows which parts have answers and how far people are.
  function count() {
    var all = Array.from(form.querySelectorAll('.pd-section')), done = 0, html = all.map(function (s) {
      var has = Array.from(s.querySelectorAll('input:not([type=file]),select,textarea')).some(function (i) { return /radio|checkbox/.test(i.type) ? i.checked : i.value.trim(); }) || !!s.querySelector('.pd-file-item'); if (has) done++;
      return '<li' + (has ? ' class="done"' : '') + '><button type="button" data-go="' + s.id + '">' + (has ? Icon('check') : '<i></i>') + esc(s.querySelector('h4').textContent) + '</button></li>';
    }).join('');
    $('pdNav').innerHTML = '<p>' + done + ' of ' + all.length + ' parts have answers</p><progress max="' + all.length + '" value="' + done + '" aria-label="Parts with answers"></progress><ul>' + html + '</ul>';
  }
  function save() { Platform.write('projectDetails', read()); count(); }
  form.addEventListener('input', save); form.addEventListener('change', save);
  new MutationObserver(count).observe($('pdFilesList'), { childList: true });
  $('pdNav').addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (!b) return; var s = $(b.dataset.go), f = s.querySelector('input:not([type=file]),select,textarea'); s.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); if (f) f.focus({ preventScroll: true }); });
  B.after('showProjectDetails', function () { draw(); if (state.cartOpen) toggleCart(); });
  window.submitProjectDetails = function () { save(); if (B.sync) B.sync(); proceedToCheckout(); };
  var next = B.onCatalog; B.onCatalog = function () { if (next) next(); draw(); };
  draw();
})();
