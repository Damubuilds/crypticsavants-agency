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

  // ---- the questions of the project page ----
  // The first four sections are part of the page itself; "after" says behind which of them a section comes.
  const OWN = { business: 'Business', goals: 'Goals', assets: 'Brand files', notes: 'Notes' };
  const FIXED = { company: 'Company name', industry: 'Industry', website: 'Website', goal: 'Primary goal', audience: 'Target audience', notes: 'Notes' };
  const GOALS = { brand: 'Build brand awareness', leads: 'Generate leads', sales: 'Increase sales', launch: 'Launch a new product or service' };
  const f = (key, label, type, o) => ({ key, label, type: type || 'text', help: '', options: [], ...o });
  const BRIEF = [
    { title: 'People', after: 'business', fields: [f('decider', 'Who approves the work?', 'text', { help: 'Name and role' }), f('reach', 'Best way to reach you', 'choice', { options: ['Email', 'Phone', 'WhatsApp', 'Video call'] }), f('people', 'Who else should get updates?', 'text', { help: 'Names and emails' })] },
    { title: 'Where you are now', after: 'business', fields: [f('offer', 'What do you sell, and at what price?', 'long'), f('works', 'What works today, and what does not?', 'long'), f('tools', 'What do you already use?', 'many', { options: ['Website', 'CRM', 'Email tool', 'Online ads', 'Booking tool', 'Online shop', 'Social accounts', 'Analytics'] }), f('rivals', 'Competitors or examples you like', 'long', { help: 'One link per line, with what you like about it' })] },
    { title: 'What success looks like', after: 'goals', fields: [f('success', 'How will you know it worked?', 'long', { help: 'Such as 20 booked calls a month' }), f('today', 'Where does that number stand today?')] },
    { title: 'Scope', after: 'goals', fields: [f('must', 'What must be included?', 'long'), f('nice', 'What would be nice to have?', 'long'), f('never', 'What should we leave out or avoid?', 'long')] },
    { title: 'Timing', after: 'goals', fields: [f('start', 'When do you want to start?', 'choice', { options: ['Right away', 'Within 2 weeks', 'Next month', 'Later'] }), f('deadline', 'Is there a fixed date?', 'date'), f('event', 'What happens on that date?', 'text', { help: 'Such as a launch, a fair or a season' })] },
    { title: 'Brand and voice', after: 'assets', fields: [f('brandState', 'What do you have?', 'choice', { options: ['Complete brand guide', 'Logo only', 'It needs a refresh', 'Nothing yet'] }), f('tone', 'How should it sound?', 'many', { options: ['Friendly', 'Professional', 'Bold', 'Luxury', 'Playful', 'Technical'] }), f('languages', 'Languages'), f('files', 'Link to your files', 'link', { help: 'A Google Drive or Dropbox folder' })] },
    { title: 'Access we will need', after: 'assets', fields: [f('access', 'What can you give us access to?', 'many', { options: ['Domain', 'Website hosting', 'Ad accounts', 'Social accounts', 'Analytics', 'CRM', 'Email account'], help: 'Do not write passwords here. We ask you to invite us instead.' })] }
  ];
  const brief = cat => cat.brief || BRIEF;
  const said = v => [].concat(v ?? '').filter(Boolean).join(', ');
  // The answers of one order under the questions that were asked: [[section, [[question, answer]]]].
  function answers(cat, project) {
    const p = project || {}, seen = { ...FIXED }, out = [['Business and goals', Object.keys(FIXED).filter(k => said(p[k])).map(k => [FIXED[k], k === 'goal' ? GOALS[p[k]] || p[k] : said(p[k])])]];
    for (const s of brief(cat)) { s.fields.forEach(q => { seen[q.key] = 1; }); out.push([s.title, s.fields.filter(q => said(p[q.key])).map(q => [q.label, said(p[q.key])])]); }
    out.push(['Earlier questions', Object.keys(p).filter(k => !seen[k] && said(p[k])).map(k => [k, said(p[k])])]);
    return out.filter(s => s[1].length);
  }
  const answersHtml = (cat, project) => answers(cat, project).map(([t, l]) => `<h4>${esc(t)}</h4><dl class="cs-answers">${l.map(([q, a]) => `<div><dt>${esc(q)}</dt><dd>${esc(a)}</dd></div>`).join('')}</dl>`).join('');

  // ---- banner, moving line, side menu groups and category menu of the marketplace ----
  const m = (name, ...items) => ({ name, items: items.map(([id, icon, t]) => ({ id, icon, name: t })) });
  const SITE = {
    landing: { title: 'Hand the busywork to AI agents. Keep the decisions.', lead: 'We build agents that find leads, answer customers and prepare your reports inside the tools you already use. Nothing goes out until a person says yes.', lastTitle: 'Bring one task you are tired of doing.', lastText: 'Create a free account, set up your agents and see the full price before you order.' },
    slides: [{ title: 'Build Your Brand Empire', text: 'Complete agency solutions from concept to conversion' }, { title: '360° Campaign Builder', text: 'Multi-solution packages for maximum impact' }, { title: 'AI-Powered Solutions', text: 'Automate, scale, and dominate your market' }],
    ticker: [['🚀', 'Build your empire', 'cta'], ['✨', 'Launching Clients to Venus & Back', 'slogan'], ['⚙️', 'Automation Godz', ''], ['📞', 'Book a strategy call', 'cta'], ['🤖', 'Supreme AI', ''], ['💎', 'Six Sigma Agency', 'slogan'], ['🌐', 'Web & Digital', ''], ['🎯', 'Try 360 Builder', 'cta'], ['📊', 'Data in motion', ''], ['⚡', 'Scale Faster Than Ever', 'slogan'], ['📢', 'Marketing Machines', ''], ['✨', 'Get AI consult', 'cta'], ['🚀', 'Growth Engines', ''], ['🔥', 'Dominate Your Market', 'slogan'], ['💥', 'Bigger Brandz', '']].map(([icon, text, kind]) => ({ icon, text, kind })),
    groups: [{ id: 'web', name: 'Web/App Design', about: 'Digital Presence' }, { id: 'lead', name: 'Lead to Send', about: 'Acquisition' }, { id: 'linkedin', name: 'LinkedIn Optimized', about: 'B2B Growth' }],
    menu: [
      m('Automation', ['automation', '⚡', 'Workflow Infrastructure'], ['pos', '🔄', 'POS → CRM'], ['scale', '📈', 'Scale System'], ['dashboard', '📊', 'Dashboards']), m('Supreme AI', ['ai', '🎯', 'AI Strategy'], ['ai-agents', '🤖', 'AI Agents'], ['ai-auto', '⚡', 'AI Automation']),
      m('Web & digital', ['web', '🌐', 'Website'], ['app', '📱', 'App Dev'], ['video', '🎬', 'Video']), m('Data', ['data', '🔗', 'Data Align'], ['analytics', '📈', 'Analytics']), m('Tech', ['portal', '🚪', 'Portals'], ['saas', '☁️', 'SaaS'], ['api', '🔌', 'API']),
      m('Marketing', ['leads', '🎯', 'Lead Gen'], ['funnel', '🔻', 'Funnels']), m('Growth', ['b2b', '🏢', 'B2B Growth'], ['partner', '🤝', 'Partners']), m('Brandz', ['brand', '💎', 'Brand Strategy'], ['360', '🎯', '360 Campaigns'])]
  };
  const site = cat => cat.site || SITE;
  // Which listings a menu entry shows: the ones chosen in the admin, or else the ones whose words fit.
  const RULES = {
    automation: /automat|workflow/i, workflow: /automat|workflow/i, pos: /crm|e-?commerce|integration/i, scale: /scale|growth|funnel/i, dashboard: /dashboard|analytics|report/i, ai: /\bai\b|chatbot/i, 'ai-auto': /\bai\b|automat/i,
    app: /\bapps?\b|\bapi\b|saas/i, video: /video|content/i, data: /\bdata\b|analytics|tracking/i, analytics: /analytics|dashboard/i, portal: /crm|\bapi\b|dashboard|platform/i, saas: /saas/i, api: /\bapis?\b|integration/i, tech: /\bapis?\b|integration|\bai\b|crm/i,
    leads: /lead/i, funnel: /funnel|conver/i, b2b: /b2b|crm|linkedin/i, partner: /outreach|influencer|agenc/i, brand: /brand|logo/i, content: /content|copywriting|video/i, gtm: /outreach|sales|lead|launch/i, mkt: /\bads?\b|seo|social|email|funnel|campaign/i, marketing: /\bads?\b|seo|social|email|funnel|campaign/i
  };
  function under(s, c) {
    if (c === 'all') return true;
    if (c === 'popular') return !!s.popular;
    if (c === 'new') return /new/i.test(s.badge || '');
    if (s.id === c || s.category === c) return true;
    if (s.menu) return s.menu.includes(c);
    if (c === '360') return s.id === '360-campaigns' || /campaign/i.test(s.name);
    return !!RULES[c] && RULES[c].test([s.name, s.subtitle, s.description].concat(s.features).join(' '));
  }
  g.Details = { key, find, html, slug, filled, brief, answers, answersHtml, site, under, OWN };
})(globalThis);
