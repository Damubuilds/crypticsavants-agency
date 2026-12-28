// One set of price rules. The browser uses it for display, the server uses it to charge.
(function (g) {
  'use strict';
  const cents = n => Math.round((Number(n) || 0) * 100) / 100;
  const opt = o => (typeof o === 'string' ? { name: o, price: 0 } : o);
  const must = (found, what) => { if (!found) throw new Error(what + ' is no longer available.'); return found; };
  const byId = (list, id, what) => must((list || []).find(x => x.id === id), what);

  // ---- variables: mode + number/select fields per solution ----
  const varsFor = (cat, id) => (cat.variables && cat.variables[id]) || cat.defaultVariables || { modes: [], vars: [] };

  function fillVars(cat, id, picked) {
    const def = varsFor(cat, id), p = picked || {}, modes = def.modes.map(opt);
    const out = { mode: (modes.find(m => m.name === p.mode) || modes[0] || {}).name || '' };
    def.vars.forEach(v => {
      if (v.type === 'number') {
        const n = Math.round(Number(p[v.id]));
        out[v.id] = Number.isFinite(n) ? Math.min(v.max, Math.max(v.min, n)) : v.default;
      } else out[v.id] = (v.options.map(opt).find(o => o.name === p[v.id]) || { name: v.default }).name;
    });
    return out;
  }
  function varsPrice(cat, id, picked) {
    const def = varsFor(cat, id), v = fillVars(cat, id, picked);
    let sum = (def.modes.map(opt).find(m => m.name === v.mode) || {}).price || 0;
    def.vars.forEach(d => {
      if (d.type === 'number') sum += (v[d.id] - d.default) * (d.priceEach || 0);
      else sum += (d.options.map(opt).find(o => o.name === v[d.id]) || {}).price || 0;
    });
    return cents(sum);
  }
  function varsNote(cat, id, picked) {
    if (!picked) return '';
    const def = varsFor(cat, id), v = fillVars(cat, id, picked);
    return [v.mode].concat(def.vars.map(d => d.label + ': ' + v[d.id])).filter(Boolean).join(' • ');
  }

  // ---- timelines ----
  const weeks = t => { const n = String(t || '').match(/\d+/g); return n ? Math.max(...n.map(Number)) : 0; };
  const longest = list => list.reduce((a, b) => (weeks(b) > weeks(a) ? b : a), list[0] || '');

  const MONTHS = [1, 3, 12]; // how long an OS plan can be bought for

  // ---- one line ----
  function price(line, cat, o) {
    o = o || {};
    const custom = o.admin && line.custom && line.custom.price != null ? cents(Math.max(0, line.custom.price)) : null;
    const rename = (line.custom && String(line.custom.name || '').slice(0, 120)) || '';
    let r;

    if (line.kind === 'solution') {
      const s = byId(cat.services, line.id, 'This solution');
      const extra = varsPrice(cat, s.id, line.vars);
      if (line.type) {
        const type = must((s.types || cat.types).find(x => x.value === line.type), 'That type');
        const pages = line.pages ? must((s.pages || cat.pages).find(x => x.value === line.pages), 'That page count') : { price: 0, name: 'Standard' };
        const feats = [...new Set(line.features || [])].map(f => must((s.featureOptions || cat.features).find(x => x.value === f), 'That feature'));
        r = { name: s.name, price: type.price + pages.price + feats.reduce((a, f) => a + f.price, 0) + extra,
          desc: [type.name, pages.name, line.industry, feats.length + ' add-ons'].concat(feats.map(f => f.name)).filter(Boolean).join(' • ') };
      } else r = { name: s.name, price: s.price + extra, desc: s.subtitle || '' };
      const note = varsNote(cat, s.id, line.vars);
      if (note) r.desc += (r.desc ? ' | ' : '') + note;
      r.timeline = (line.custom && line.custom.timeline) || s.timeline;
      r.image = s.media || null;
      r.items = [{ name: s.name, deliverables: s.deliverables || [] }];

    } else if (line.kind === 'campaign') {
      const c = byId(cat.campaigns, line.id, 'This campaign');
      const picked = line.bundles && c.bundles ? [...new Set(line.bundles)].map(i => must(Number.isInteger(i) && c.bundles[i], 'That bundle')) : null;
      if (picked && !picked.length) throw new Error('Choose at least one bundle of ' + c.name + '.');
      let sum = picked ? picked.reduce((a, b) => a + b.price, 0) : c.total;
      let names = picked ? picked.map(b => b.name) : (c.bundles || []).map(b => b.name);
      if (line.services && !picked) {
        // An edited campaign keeps its bundle deal in proportion to the solutions that are left.
        const all = c.services.map(id => cat.services.find(s => s.id === id)).filter(Boolean);
        const kept = line.services.filter(x => all.some(s => s.id === x.id));
        const extraSvcs = line.services.filter(x => !all.some(s => s.id === x.id));
        const list = x => byId(cat.services, x.id, 'This solution').price;
        const full = all.reduce((a, s) => a + s.price, 0);
        const missing = all.length < c.services.length;
        const share = full ? kept.reduce((a, x) => a + list(x), 0) / full : 1;
        if (!line.services.length) throw new Error('Keep at least one solution in ' + c.name + '.');
        sum = (missing && kept.length === all.length ? c.total : c.total * share) + extraSvcs.reduce((a, x) => a + list(x), 0)
          + line.services.reduce((a, x) => a + varsPrice(cat, x.id, x.vars), 0);
        if (o.admin && line.services.some(x => x.custom && x.custom.price != null))
          sum = line.services.reduce((a, x) => a + (x.custom && x.custom.price != null ? Math.max(0, Number(x.custom.price) || 0) : list(x) + varsPrice(cat, x.id, x.vars)), 0);
        names = line.services.map(x => byId(cat.services, x.id, 'This solution').name);
      }
      // A campaign can have its own variables on top of the ones of its solutions.
      const own = cat.variables && cat.variables[c.id];
      if (own) { sum += varsPrice(cat, c.id, line.vars); const note = varsNote(cat, c.id, line.vars); if (note) names = names.concat(note); }
      r = { name: c.name + (picked && picked.length === 1 ? ': ' + picked[0].name : ''), price: Math.round(sum), desc: names.join(' • '), timeline: c.timeline,
        items: (picked || c.bundles || [{ name: c.name, deliverables: c.deliverables || [] }]).map(b => ({ name: b.name, deliverables: b.deliverables || [] })), milestones: c.milestones };

    } else if (line.kind === 'build') {
      const items = (line.items || []).slice(0, 40).map(l => {
        if (l.kind === 'build' || l.kind === 'quote') throw new Error('A build cannot contain another build.');
        if (l.kind === 'data') throw new Error('Order data pulls on their own, not inside a build.');
        if (l.kind === 'os') throw new Error('Order the OS on its own, not inside a build.');
        return { ...price(l, cat, o), qty: qty(l) };
      });
      if (!items.length) throw new Error('Add at least one solution first.');
      const subtotal = cents(items.reduce((a, i) => a + i.price * i.qty, 0));
      const discount = Math.round(subtotal * (cat.discount || 0) / 100);
      r = { name: String(line.name || 'Custom campaign').slice(0, 120), subtotal, discount, price: cents(subtotal - discount),
        desc: items.map(i => i.name + (i.qty > 1 ? ' ×' + i.qty : '')).join(' • '), timeline: longest(items.map(i => i.timeline)), items: items.flatMap(i => i.items || []), lines: items };

    } else if (line.kind === 'agents') {
      const a = cat.agents, team = (line.team || []).slice(0, 12);
      if (!team.length) throw new Error('Add at least one agent.');
      const pick = (list, names) => list.map(opt).filter(x => [].concat(names || []).includes(x.name)).reduce((s, x) => s + x.price, 0);
      const each = team.map(t => a.base + pick(a.skills, t.skills) + pick(a.knowledge, t.knowledge) + pick(a.channels, t.channels) + pick(a.cadence, t.cadence) + pick(a.autonomy, t.autonomy));
      r = { name: String(line.name || 'Agent team').slice(0, 120), price: cents(each.reduce((x, y) => x + y, 0)), each, desc: team.map(t => t.name).join(' • '), timeline: '',
        items: team.map(t => ({ name: t.name, deliverables: (t.tasks || []).map(k => k.label).filter(Boolean) })) };

    } else if (line.kind === 'data') {
      const p = byId((cat.data.products || []).filter(x => x.active), line.id, 'This data pull');
      const n = dataCount(p, line);
      if (p.pricePer == null) throw new Error(p.name + ' needs a quote first.');
      r = { name: p.name, price: cents(p.pricePer * n), desc: 'Up to ' + n + ' × ' + p.unit, count: n, timeline: '', items: [{ name: p.name, deliverables: ['CSV and JSON file'] }] };

    } else if (line.kind === 'os' && line.pack) {
      const p = byId((cat.os || {}).playbooks, line.pack, 'This pack'); if (!(p.price > 0)) throw new Error('This pack is free. Set it up in the OS.');
      r = { name: 'OS pack: ' + p.name, price: cents(p.price), desc: p.about || '', timeline: '', items: [{ name: 'OS pack: ' + p.name, deliverables: [...(p.agents || []).map(a => 'Agent: ' + a.name), ...(p.sops || []).map(x => 'SOP: ' + x.title), ...(p.routines || []).map(x => 'Routine: ' + x.name)] }] };
    } else if (line.kind === 'os' && line.godz) {
      const p = byId(godzPacks(cat), line.godz, 'This credit pack'), n = '$' + p.credit.toLocaleString('en-US') + ' of credit';
      r = { name: 'Automation Godz: ' + p.name, price: cents(p.price), credit: p.credit, desc: n + ' to spend on runs', timeline: '', items: [{ name: 'Automation Godz: ' + p.name, deliverables: [n] }] };
    } else if (line.kind === 'os' && line.credits) {
      const p = byId(packs(cat), line.credits, 'This credit pack'), n = p.credits.toLocaleString('en-US') + ' credits';
      r = { name: 'Lead credits: ' + p.name, price: cents(p.price), credits: p.credits, desc: n + ' for data pulls', timeline: '', items: [{ name: 'Lead credits: ' + p.name, deliverables: [n] }] };

    } else if (line.kind === 'os') {
      const p = byId((cat.os || {}).plans, line.id, 'This plan'), n = MONTHS.includes(line.months) ? line.months : 1;
      if (!p.price) throw new Error(p.name + ' is free. You already have it.');
      r = { name: 'Business OS: ' + p.name, price: cents(p.price * n), months: n, desc: n + (n > 1 ? ' months' : ' month') + ' • ' + p.calls.toLocaleString('en-US') + ' AI calls a month • no automatic renewal', timeline: '', items: [{ name: 'Business OS: ' + p.name, deliverables: p.items || [] }] };

    } else if (line.kind === 'quote') {
      const q = must((o.quotes || {})[line.token], 'This quote');
      r = { name: q.name, price: q.price, desc: q.desc, timeline: q.timeline, items: q.items };
    } else throw new Error('Unknown item.');

    if (rename) r.name = rename;
    if (custom != null) r.price = custom;
    r.price = cents(r.price);
    return r;
  }
  const PACKS = [{ id: 'starter', name: 'Starter', price: 10, credits: 1000 }, { id: 'growth', name: 'Growth', price: 45, credits: 5000 }, { id: 'pro', name: 'Pro', price: 80, credits: 10000 }];
  const GODZ = [{ id: 'start', name: 'Start', price: 25, credit: 25 }, { id: 'grow', name: 'Grow', price: 100, credit: 100 }, { id: 'scale', name: 'Scale', price: 250, credit: 250 }];
  const godzPacks = cat => ((cat && cat.data) || {}).godz || GODZ;
  const packs = cat => ((cat && cat.data) || {}).packs || PACKS;
  const qty = line => line.kind === 'data' || line.kind === 'os' ? 1 : Math.min(99, Math.max(1, Math.round(Number(line.qty)) || 1));

  function dataCount(p, line) {
    const entries = [].concat((line.input || {})[p.countKey] || []).filter(Boolean).length;
    if (!p.limitKey) return Math.min(p.max, Math.max(p.min, entries));
    return Math.min(p.max, Math.max(p.min, entries, Math.round(Number(line.limit)) || p.min));
  }

  function total(lines, cat, o) {
    const items = (lines || []).map(l => ({ ...price(l, cat, o), qty: qty(l) }));
    return { items, total: cents(items.reduce((a, i) => a + i.price * i.qty, 0)) };
  }

  // Resale: "markup" raises the client price; "commission" keeps it and shares it.
  function resale(cost, mode, pct) {
    if (mode === 'commission') { const p = Math.min(60, Math.max(0, Number(pct) || 0)); return { client: cents(cost), take: cents(cost * p / 100), pct: p }; }
    const p = Math.min(300, Math.max(0, Number(pct) || 0)), client = Math.round(cost * (1 + p / 100));
    return { client, take: cents(client - cost), pct: p };
  }

  const PHASES = ['Discovery & Strategy', 'Creative Development', 'Build & Implement', 'Launch & Optimize'];
  g.Pricing = { packs, godzPacks, price, total, qty, varsFor, fillVars, varsPrice, varsNote, weeks, longest, dataCount, resale, opt, cents, PHASES, MONTHS };
})(globalThis);
