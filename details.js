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
  // Questions about one listing. The admin can write them per listing (listing.brief); until then these fit the words of its name.
  const long = (key, label, help) => f(key, label, 'long', { help: help || '' }), many = (key, label, ...options) => f(key, label, 'many', { options }), one = (key, label, ...options) => f(key, label, 'choice', { options });
  const KITS = [
    [/linkedin/i, [f('profile', 'Link to the LinkedIn profile or company page', 'link'), long('who', 'Who do you want to reach there?', 'Job titles, industries, countries'), long('say', 'What should the first message offer?'), one('voice', 'Who writes as the sender?', 'The founder', 'The sales team', 'The company page')]],
    [/chat ?bot/i, [many('where', 'Where should it answer?', 'Website', 'WhatsApp', 'Instagram', 'Facebook Messenger', 'Slack'), long('asked', 'Which questions do customers ask most?', 'One per line'), long('know', 'Where are the right answers today?', 'Links to help pages, price lists or documents'), long('human', 'When must a person take over?')]],
    [/agents?\b/i, [long('task', 'Which task should the agent take over first?', 'Describe it the way you would explain it to a new colleague'), f('time', 'How often does this task come up?', 'text', { help: 'Such as 30 times a day' }), long('tools', 'Which tools does it need to work in?'), long('limits', 'What may it never do without asking you?')]],
    [/\bapi\b|integrat/i, [long('systems', 'Which systems should talk to each other?'), long('data', 'What data moves, and in which direction?'), one('speed', 'How fresh must the data be?', 'At once', 'Every hour', 'Once a day'), f('docs', 'Link to the documentation, if there is any', 'link'), one('tech', 'Who looks after these systems?', 'Our own developers', 'An outside company', 'Nobody yet')]],
    [/automation|workflow/i, [long('steps', 'Which process should run by itself? List its steps today.'), f('starts', 'What starts it?', 'text', { help: 'Such as a new form, an email or a date' }), long('tools', 'Which tools are part of it?'), f('volume', 'How often does it run?')]],
    [/crm|customer control/i, [f('crm', 'Which CRM do you use or want?'), f('size', 'How many contacts do you have?'), long('stages', 'What are the steps from first contact to sale?', 'One per line'), many('from', 'Where do your contacts sit today?', 'Another CRM', 'Spreadsheets', 'Email inbox', 'Paper', 'Nowhere yet'), f('team', 'How many people will use it?')]],
    [/analytics|data driven/i, [long('decide', 'Which decisions should the numbers help you make?'), many('sources', 'Where do the numbers come from?', 'Website', 'Online shop', 'Ads', 'CRM', 'Email tool', 'Spreadsheets'), f('gone', 'Is anything measured already? What?'), one('often', 'How often do you want a report?', 'Every week', 'Every month', 'A live dashboard is enough')]],
    [/\bseo\b|rank/i, [long('words', 'What would your customers type into Google to find you?', 'One search per line'), long('places', 'Which cities or countries matter?'), f('cms', 'Which system runs your website?', 'text', { help: 'Such as Shopify, WordPress or Webflow' }), one('writer', 'Who writes the articles?', 'You write them', 'We send you drafts', 'We do it together')]],
    [/\bads?\b|paid/i, [f('spend', 'Budget for the ads themselves per month', 'text', { help: 'This is paid to the ad network, not to us' }), many('nets', 'Where should the ads run?', 'Google', 'Meta', 'TikTok', 'LinkedIn', 'YouTube', 'You decide'), long('offer', 'What do the ads offer, and where do they lead?'), f('worth', 'What is a new customer worth to you?'), long('ran', 'Which ads have you run before, and how did they do?')]],
    [/email|subscriber/i, [f('tool', 'Which email tool do you use?'), f('list', 'How many subscribers do you have, and did they agree to emails?'), many('mails', 'Which emails do you want?', 'Welcome series', 'Left something in the cart', 'After a purchase', 'Newsletter', 'Win back old customers'), long('offer', 'Is there an offer or gift for people who sign up?')]],
    [/social|viral/i, [long('links', 'Links to your accounts', 'One per line'), many('nets', 'Which networks matter most?', 'Instagram', 'TikTok', 'YouTube', 'Facebook', 'LinkedIn', 'X', 'Pinterest'), f('often', 'How often do you want to post?'), one('face', 'Will someone appear on camera?', 'Yes', 'Only sometimes', 'No')]],
    [/funnel|conver/i, [f('page', 'Link to the page or funnel you have now', 'link'), long('offer', 'What do people buy or sign up for at the end?'), f('visits', 'How many visitors come each month, and from where?'), f('rate', 'How many of them buy or sign up today?'), long('stop', 'Where do people give up, as far as you know?')]],
    [/brand|logo|identity/i, [long('story', 'What should people feel when they see your brand?'), long('like', 'Three brands you like, and why'), f('keep', 'Is there anything we must keep?', 'text', { help: 'Such as a color, a symbol or the name' }), many('uses', 'Where will it be used?', 'Website', 'Social media', 'Packaging', 'Print', 'Signs', 'Clothing', 'Presentations')]],
    [/content/i, [many('kinds', 'What do you need?', 'Articles', 'Short videos', 'Long videos', 'Graphics', 'Photos', 'Website texts'), f('amount', 'How many pieces a month?'), long('topics', 'Which topics should come up, and which never?'), long('proof', 'Which facts, results or customer stories may we use?')]],
    [/campaign|one stop/i, [long('offer', 'What is the campaign about?', 'The product, offer or event'), many('nets', 'Where should people see it?', 'Search', 'Social media', 'Email', 'Outdoor or print', 'Partners', 'You decide'), f('budget', 'Budget for advertising, if there is any', 'text', { help: 'Not our fee' }), long('before', 'What did you try before, and what came out of it?')]],
    [/web|site|landing|app|single/i, [long('pages', 'Which pages or parts do you need?', 'One per line'), f('domain', 'Which address will it use?', 'text', { help: 'Such as yourname.com, also if you still have to buy it' }), one('texts', 'Who brings the texts and pictures?', 'We have them', 'You create them', 'A bit of both'), long('like', 'Websites or apps you like, and why', 'One link per line')]]
  ];
  const ANY = [long('want', 'What should be different when this is done?'), long('have', 'What do you already have that we can use?')];
  const own = x => x.brief || (KITS.find(k => k[0].test(x.name)) || KITS.find(k => k[0].test(x.name + ' ' + x.subtitle + ' ' + (x.features || []).join(' '))) || [0, ANY])[1];
  // The listings inside the lines of a bag: a campaign brings its solutions, a build brings its items.
  function bought(cat, lines) {
    const ids = [], look = l => { if (!l) return; if (l.kind === 'campaign') { const c = cat.campaigns.find(x => x.id === l.id); if (c) (c.brief ? [c.id] : c.services).forEach(i => ids.push(i)); } else if (l.kind === 'solution') ids.push(l.id); (l.items || []).forEach(look); };
    (lines || []).forEach(look);
    return [...new Set(ids)].map(i => [...cat.services, ...cat.campaigns].find(x => x.id === i)).filter(Boolean);
  }
  const perListing = x => ({ title: x.name, after: 'business', about: x.id, fields: own(x).map(q => ({ ...q, key: 'x_' + x.id.replace(/\W/g, '_') + '__' + q.key })) });
  const briefFor = (cat, lines) => bought(cat, lines).slice(0, 8).map(perListing).concat(brief(cat)); // shortcut: 8 listings, so a very large bag does not become a wall of questions
  const said = v => [].concat(v ?? '').filter(Boolean).join(', ');
  // The answers of one order under the questions that were asked: [[section, [[question, answer]]]].
  function answers(cat, project) {
    const p = project || {}, seen = { ...FIXED }, out = [['Business and goals', Object.keys(FIXED).filter(k => said(p[k])).map(k => [FIXED[k], k === 'goal' ? GOALS[p[k]] || p[k] : said(p[k])])]];
    for (const s of [...cat.services, ...cat.campaigns].filter(x => Object.keys(p).some(k => k.startsWith('x_' + x.id.replace(/\W/g, '_') + '__'))).map(perListing).concat(brief(cat))) { s.fields.forEach(q => { seen[q.key] = 1; }); out.push([s.title, s.fields.filter(q => said(p[q.key])).map(q => [q.label, said(p[q.key])])]); }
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
  // The names of the builder steps and of the parts of a card. The admin can change each one.
  const WORDS = {
    card: { price: 'Starting', time: 'Timeline', growth: 'Growth', details: 'View Details', build: 'Build Now' },
    solution: { step1: 'Select Type', step2: 'Choose Industry', step3: 'Select Pages', step4: 'Add Features', step5: 'Customize Details' },
    campaign: { cbStep1: 'Select a Focus', cbStep2: 'Department / Sector', cbStep3: 'Add Solutions', cbStepVars: 'Customize Solutions', cbStep4: 'Timeline & Budget', cbStep5: 'Documents & SOPs', cbStep6: 'Custom Goal Assessment' }
  };
  const words = cat => Object.fromEntries(Object.entries(WORDS).map(([k, w]) => [k, Object.fromEntries(Object.entries(w).map(([id, t]) => [id, cat.words?.[k]?.[id] || t]))]));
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
  g.Details = { own, briefFor, words, WORDS, key, find, html, slug, filled, brief, answers, answersHtml, site, under, OWN };
})(globalThis);
