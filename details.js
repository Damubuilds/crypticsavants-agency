// "View details" of every builder element: one place to find it and one way to draw it, for the builders and the admin.
// catalog.details = { [key]: { text, items: [], best: [], image } }. A listing's own entry wins over the shared one.
// Groups: types pages features industries focus departments sectors timeline budget mode var var-<id> bundle example skills knowledge channels cadence autonomy
(function (g) {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  // Quotes and brackets are left out because the server stores them in another form. Other signs get a code, so "$5K" and "5K" stay apart.
  const slug = s => String(s ?? '').toLowerCase().replace(/['"`’”‹›<>\\]/g, '').trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, c => 'x' + c.codePointAt(0).toString(16));
  const key = (at, group, name) => [at || '_', group, slug(name)].join('__');
  const filled = d => !!d && !!(d.text || d.image || (d.items || []).length || (d.best || []).length);
  function find(cat, at, group, name) {
    const all = cat.details || {}, own = at && all[key(at, group, name)], shared = all[key('', group, name)];
    return filled(own) ? { ...own, from: 'own' } : filled(shared) ? { ...shared, from: 'shared' } : null;
  }
  const list = (title, l) => ((l || []).length ? `<h4>${title}</h4><ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
  // o: { image, price, facts: [[name, value]] }
  function html(d, o) {
    d = d || {}; o = o || {};
    // The cards use small pictures; the window asks the same host for a large one.
    const pic = (d.image || o.image || '').replace(/w=\d+&h=\d+/, 'w=900&h=450').replace(/\/80\?/, '/600/300?'), facts = (o.price ? [['Price', o.price]] : []).concat(o.facts || []);
    return `<div class="cs-details">${/^https?:\/\//.test(pic || '') ? `<img src="${esc(pic)}" alt="">` : ''}${facts.length ? `<dl>${facts.map(f => `<div><dt>${esc(f[0])}</dt><dd>${esc(f[1])}</dd></div>`).join('')}</dl>` : ''}${d.text ? `<p>${esc(d.text)}</p>` : ''}${list('What is included', d.items)}${list('Good for', d.best)}</div>`;
  }
  g.Details = { key, find, html, slug, filled };
})(globalThis);
