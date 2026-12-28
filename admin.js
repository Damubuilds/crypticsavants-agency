// Admin: catalog, Airtable / Sheets sync, orders, inbox, people, links and settings.
(function () {
  'use strict';
  const $ = id => document.getElementById(id), { api, esc, money } = Platform, main = $('main'), box = $('box');
  const copy = v => JSON.parse(JSON.stringify(v)), slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const day = d => new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  // S.cat is the draft. Nothing reaches the site until Publish.
  const S = { cat: null, set: null, live: '', page: 'overview', at: null, show: ['card', 0], checks: {}, status: '', orders: [], runs: [], files: [], inbox: [], users: [], quotes: [], refs: [], filter: '' };
  const dirty = () => JSON.stringify(S.cat) !== S.live;

  let timer;
  function say(t, bad) { const inside = bad && box.open && box.querySelector('[role=alert]'); if (inside) { inside.textContent = t; return; } $('say').textContent = t; $('say').className = bad ? 'bad' : ''; clearTimeout(timer); timer = setTimeout(() => { $('say').textContent = ''; }, bad ? 9000 : 4000); }
  const run = fn => async (...a) => { try { return await fn(...a); } catch (e) { say(e.message, true); } };

  // ---- fields bound to a path such as cat.services.3.price ----
  const get = path => path.split('.').reduce((o, k) => (o == null ? o : o[k]), S);
  function put(path, v) { const k = path.split('.'), last = k.pop(); get(k.join('.'))[last] = v; }
  function field(label, path, type = 'text', o = {}) {
    const v = o.value !== undefined ? o.value : get(path), at = `data-path="${path}" data-type="${type}"${o.redraw ? ' data-redraw' : ''}${o.renames ? ` data-renames="${esc(o.renames)}"` : ''}`, hint = o.hint ? `<small class="hint">${esc(o.hint)}</small>` : '', name = label ? `<span>${esc(label)}</span>` : '', aria = label ? '' : ` aria-label="${esc(o.aria || '')}"`;
    if (type === 'check') return `<label class="f check"><input type="checkbox" ${at}${v ? ' checked' : ''}${aria}>${name}</label>`;
    const el = type === 'select' ? `<select ${at}${aria}>${o.options.map(x => [].concat(x)).map(([a, b = a]) => `<option value="${esc(a)}"${String(a) === String(v ?? '') ? ' selected' : ''}>${esc(b)}</option>`).join('')}${v && !o.options.some(x => String([].concat(x)[0]) === String(v)) ? `<option selected>${esc(v)}</option>` : ''}</select>`
      : type === 'lines' || type === 'long' ? `<textarea ${at}${aria}>${esc(type === 'lines' ? (v || []).join('\n') : v || '')}</textarea>`
        : `<input ${at}${aria} type="${type === 'num' || type === 'maybe' ? 'number' : 'text'}"${type === 'num' || type === 'maybe' ? ' step="any"' : ''} value="${esc(v ?? '')}"${o.off ? ' disabled' : ''} placeholder="${esc(o.placeholder || '')}">`;
    return `<label class="f${o.wide || type === 'lines' || type === 'long' ? ' wide' : ''}">${name}${el}${hint}</label>`;
  }
  const Icon = globalThis.Icon;
  const btn = (text, act, o = '') => `<button type="button" class="btn ${/main/.test(o) ? 'main' : 'small'}" data-do="${esc(act)}">${text}</button>`;
  // A table of rows: cols [[key, title, type, options]]
  function rows(path, cols, blank, add, d) {
    const l = get(path) || [];
    return `<div class="rows"><table><thead><tr>${cols.map(c => `<th>${c[1]}</th>`).join('')}<th></th></tr></thead><tbody>${l.map((r, i) => `<tr>${cols.map(c => `<td>${field('', `${path}.${i}.${c[0]}`, c[2], { aria: c[1] + ' ' + (i + 1), ...(c[3] || {}), renames: d && c[0] === 'name' ? d.join('|') : '' })}</td>`).join('')}<td class="tools">${d ? info(d[0], d[1], `${path}.${i}.name`) + ' ' : ''}${tools(path, i, l.length)}</td></tr>`).join('')}</tbody></table></div>${btn('+ ' + add, `add|${path}|${JSON.stringify(blank)}`)}`;
  }
  const tools = (path, i, n) => `<button type="button" class="btn small" aria-label="Move up" data-do="move|${path}|${i}|-1"${i ? '' : ' disabled'}>↑</button> <button type="button" class="btn small" aria-label="Move down" data-do="move|${path}|${i}|1"${i < n - 1 ? '' : ' disabled'}>↓</button> <button type="button" class="btn small" aria-label="Remove" data-do="drop|${path}|${i}">✕</button>`;
  // ---- the "view details" window behind every builder choice ----
  // Shared texts have no listing (at = ''). A listing can have its own text for the same choice.
  const nameAt = path => { const v = get(path); return v && typeof v === 'object' ? v.id || (v.id = freeId(path, v.label)) : v || ''; };
  // A new variable gets its id as soon as something points to it.
  function freeId(path, label) { const l = get(path.replace(/\.\d+$/, '')).map(v => v.id), base = slug(label || 'variable').replace(/-/g, '_') || 'variable'; let id = base, n = 2; while (l.includes(id) || id === 'mode') id = base + '_' + n++; return id; }
  const found = (at, group, name) => Details.find(S.cat, at, group, name);
  function info(at, group, path, label) {
    const v = get(path), name = v && typeof v === 'object' ? v.id : v, d = name && found(at, group, name);
    return `<button type="button" class="btn small info ${d ? '' : 'none'}" data-do="detail|${at}|${group}|${path}">${label ? esc(label) + ' ' : ''}<em>${!d ? 'Add details' : !at ? 'Details' : d.from === 'own' ? 'Own details' : 'Shared details'}</em></button>`;
  }
  const gaps = (at, group, l, unit = 'options') => { const n = l.filter(x => !found(at, group, typeof x === 'object' ? x.name : x)).length; return `${l.length} ${unit}${n ? `, ${n} without details` : ''}`; };
  // Plain names, such as industries, one row each.
  const names = (path, d, add) => `<div class="names">${(get(path) || []).map((x, i, l) => `<div>${field('', `${path}.${i}`, 'text', { aria: add + ' ' + (i + 1), renames: d.join('|') })}${info(d[0], d[1], `${path}.${i}`)}${tools(path, i, l.length)}</div>`).join('')}</div>${btn('+ ' + add, `add|${path}|""`)}`;
  // The shared choices of one listing, each with a button for its window.
  const chips = (at, group, path) => `<div class="chips">${get(path).map((x, i) => info(at, group, typeof x === 'object' ? `${path}.${i}.name` : `${path}.${i}`, typeof x === 'object' ? x.name : x)).join('')}</div>`;
  const OWN = { types: 'types', pages: 'pages', features: 'featureOptions' };
  // A renamed choice keeps its texts, also the ones listings made for it.
  function renamed(at, group, from, to) {
    const all = S.cat.details; if (!from || !to || from === to) return;
    const move = id => { const a = Details.key(id, group, from), d = all[a] || (id && all[Details.key('', group, from)]); if (d) { all[Details.key(id, group, to)] = copy(d); delete all[a]; } };
    if (!at) for (const x of [...S.cat.services, ...S.cat.campaigns]) if (all[Details.key(x.id, group, from)] && !(/^(mode|var)/.test(group) ? S.cat.variables[x.id] : x[OWN[group]])) move(x.id);
    move(at);
  }
  const open = new Set(['1']);
  let stepNo = 0;
  // show = [place, step] tells the live view what these fields change
  const step = (title, info, html, show) => { const n = String(++stepNo); return `<details class="step" data-step="${n}"${show ? ` data-show="${show.join('|')}"` : ''}${open.has(n) ? ' open' : ''}><summary><i>${n}</i>${title}<em>${esc(info)}</em></summary><div>${html}</div></details>`; };
  document.addEventListener('toggle', e => { const n = e.target.dataset && e.target.dataset.step; if (n) open[e.target.open ? 'add' : 'delete'](n); const w = e.target.open && e.target.dataset && e.target.dataset.show; if (w && drawing + 300 < Date.now()) { S.show = w.split('|'); live(true); } }, true);
  let drawing = 0;

  // ---- variations and variables of one listing ----
  const PRICED = [['name', 'Name'], ['price', 'Adds to price', 'num']];
  function objects(set) { set.modes = set.modes.map(Pricing.opt); set.vars.forEach(v => { if (v.options) v.options = v.options.map(Pricing.opt); }); return set; }
  function variables(path) {
    const set = objects(get(path)), at = path.startsWith('cat.variables.') ? path.slice(14) : '';
    return `<h2>Variations</h2><p class="note">The buyer picks one. The first one is chosen at the start.</p>${rows(path + '.modes', PRICED, { name: '', price: 0 }, 'Variation', [at, 'mode'])}
      <h2>Variables</h2><p class="note">Each one is a step the buyer can change in both builders and in the 360 builder.</p>${set.vars.map((v, i) => { const p = `${path}.vars.${i}`; return `<div class="sub"><div class="top"><b>${esc(v.label || 'New variable')}</b>${info(at, 'var', p)}${tools(path + '.vars', i, set.vars.length)}</div><div class="grid">${field('Label', p + '.label')}${field('Kind', p + '.type', 'select', { options: [['number', 'Number'], ['select', 'Choice']], redraw: 1 })}${v.type === 'number' ? field('Lowest', p + '.min', 'num') + field('Highest', p + '.max', 'num') + field('Included at the start', p + '.default', 'num') + field('Price for each one more', p + '.priceEach', 'num', { hint: 'Below the start number this is taken off the price.' }) : field('Chosen at the start', p + '.default', 'select', { options: (v.options || []).map(o => o.name) })}</div>${v.type === 'select' ? rows(p + '.options', PRICED.map(c => (c[0] === 'name' ? ['name', 'Choice', 'text', { redraw: 1 }] : c)), { name: '', price: 0 }, 'Choice', [at, 'var-' + (v.id || nameAt(p))]) : ''}</div>`; }).join('')}${btn('+ Variable', `addvar|${path}`)}`;
  }
  function ownVariables(x) {
    const has = Object.hasOwn(S.cat.variables, x.id);
    return has ? variables('cat.variables.' + x.id) + `<h2></h2>${btn('Remove these and use the shared set', 'varsoff|' + x.id)}`
      : `<p class="note">${x.services ? 'This campaign has no variables of its own. Buyers can still change the variables of each solution in it.' : 'This listing uses the shared set from Shared options. Open a choice to give it a window just for this listing.'}</p>${x.services ? '' : sharedVars(x.id)}${btn('Give this listing its own variations and variables', 'varson|' + x.id)}`;
  }
  const sharedVars = id => chips(id, 'mode', 'cat.defaultVariables.modes') + S.cat.defaultVariables.vars.map((v, i) => { const p = 'cat.defaultVariables.vars.' + i; return `<h2>${esc(v.label)}</h2>${info(id, 'var', p, v.label)}${v.options ? chips(id, 'var-' + v.id, p + '.options') : ''}`; }).join('') + '<br>';
  const varsInfo = id => { const v = Object.hasOwn(S.cat.variables, id) && S.cat.variables[id]; return v ? `${v.modes.length} variations, ${v.vars.length} variables` : 'Shared set'; };
  const OPTION = [['name', 'Name'], ['price', 'Price', 'num'], ['image', 'Picture address']];
  const optionRows = (path, d) => rows(path, OPTION, { value: '', name: '', price: 0, image: '' }, 'Option', d);

  // ---- pages ----
  const pages = {
    overview() {
      const o = S.overview; if (!o) return head('Overview') + '<p class="note">Loading...</p>';
      const n = o.n, tile = (v, t, page) => `<button type="button" data-do="go|${page}"><b>${v}</b>${t}</button>`, todo = [
        [S.secrets.gmail || S.secrets.resend, 'Connect Gmail or Resend, so orders and replies go out by email', 'accounts'], [S.secrets.stripe || S.set.paypalLink || S.set.bank.accountNumber, 'Connect Stripe or fill in another way to pay', 'accounts'], [S.secrets.claude, 'Connect Claude, so the Business OS can answer', 'accounts'],
        [S.set.legal.terms && S.set.legal.privacy, 'Add the links to your terms and privacy page', 'settings'], [!S.cat.services.some(x => missing(x).length), S.cat.services.filter(x => missing(x).length).length + ' solutions miss a text or a picture', 'solutions']].filter(t => !t[0]);
      const flow = [[n.messages, 'New messages', '', 'inbox'], [n.unpaid, 'Wait for payment', n.unpaid ? money(n.unpaid_sum) : '', 'orders'], [n.active, 'In work', '', 'orders'], [n.review, 'Wait for the client', '', 'orders'], [n.delivered, 'Delivered', 'in 30 days', 'orders']];
      return head('Overview', btn('+ Order', 'neworder', 'main') + btn('Book a call', 'newcall')) + `<div class="flow">${flow.map(([v, t, s, page]) => `<button type="button" data-do="go|${page}"${v ? ' class="on"' : ''}><b data-n="${v}">${v}</b><span>${t}<small>${s}</small></span></button>`).join('')}</div><div class="sales"><div class="tiles"><button type="button" data-do="go|reports"><b data-n="${n.month_sum}" data-m="1">${money(n.month_sum)}</b>sold in 30 days</button>${tile(n.people, 'new people in 30 days, ' + n.people_all + ' in all', 'people')}${n.failed ? tile(n.failed, 'data pulls failed', 'orders') : ''}</div>${Admin.spark(o.days)}</div>`
        + (todo.length ? `<h2>Finish the setup</h2><div class="list">${todo.map(t => `<div class="item"><div><b>${esc(t[1])}</b></div>${btn('Open', 'go|' + t[2])}</div>`).join('')}</div>` : '')
        + `<div class="two"><div><h2>Next calls</h2><div class="list">${o.calls.map(c => `<button class="item" data-do="mail|${c.id}"><div><b>${esc(c.data.firstName ? c.data.firstName + ' ' + (c.data.lastName || '') : c.data.name || c.email)}</b><small>${esc(c.data.topic || c.email)}</small></div><span class="state">${esc(c.slot)}</span></button>`).join('') || '<div class="item">No calls are booked.</div>'}</div></div><div><h2>Steps in work</h2><div class="list">${o.review.map(r => `<div class="item"><div><b>${esc(r.step)}</b><small>${esc(r.ref)}</small></div><span class="state ${r.status === 'in review' ? 'warn' : ''}">${esc(r.status === 'in review' ? 'waits for the client' : r.status)}</span></div>`).join('') || '<div class="item">No step is in work.</div>'}</div></div></div>`
        + `<h2>Newest orders</h2><div class="list">${o.orders.map(r => `<button class="item" data-do="openorder|${esc(r.ref)}"><div><b>${esc(r.items.map(x => x.name).join(', '))}</b><small>${esc(r.ref)} • ${esc(r.customer.firstName + ' ' + r.customer.lastName)} • ${day(r.created)}</small></div><span class="state ${r.status === 'pending_payment' ? 'warn' : 'ok'}">${STATUS[r.status]}</span><span class="sum">${money(r.total)}</span></button>`).join('') || '<div class="item">No orders yet.</div>'}</div>`;
    },
    site() {
      stepNo = 0; const w = S.cat.site, all = S.cat.services.map(x => [x.id, x.name]);
      return head('Marketplace page') + '<p class="note">Everything around the cards: the banner, the moving line, the side menu and the category menu.</p>'
        + step('Banner', w.slides.length + ' slides', rows('cat.site.slides', [['title', 'Title'], ['text', 'Text']], { title: '', text: '' }, 'Slide'))
        + step('Moving line', w.ticker.length + ' texts', rows('cat.site.ticker', [['icon', 'Icon'], ['text', 'Text'], ['kind', 'Look', 'select', { options: [['', 'Normal'], ['cta', 'Red'], ['slogan', 'Slogan']] }]], { icon: '⚡', text: '', kind: '' }, 'Text'))
        + step('Groups in the side menu', w.groups.map(g => g.name).join(', '), '<p class="note">Each solution belongs to one group. Choose it in the solution.</p>' + rows('cat.site.groups', [['name', 'Name'], ['about', 'Small text']], { id: '', name: '', about: '' }, 'Group'))
        + step('Category menu', w.menu.length + ' menus', w.menu.map((m, i) => `<div class="sub"><div class="top"><b>${esc(m.name || 'New menu')}</b>${tools('cat.site.menu', i, w.menu.length)}</div><div class="grid">${field('Name', `cat.site.menu.${i}.name`)}</div>${rows(`cat.site.menu.${i}.items`, [['icon', 'Icon'], ['name', 'Entry']], { id: '', icon: '•', name: '' }, 'Entry')}<p class="hint">${m.items.map(t => esc(t.name) + ': ' + (t.id ? S.cat.services.filter(x => Details.under(x, t.id)).length : 0) + ' solutions').join(' • ')}</p></div>`).join('') + btn('+ Menu', 'add|cat.site.menu|' + JSON.stringify({ name: '', items: [] })))
        + step('Words on the cards', Object.values(Details.words(S.cat).card).join(', '), '<p class="note">Empty shows the normal word.</p>' + wordFields('card'))
        + step('Quick tabs', S.cat.pageFilterTabs.length + ' tabs', rows('cat.pageFilterTabs', [['name', 'Name'], ['id', 'Shows', 'select', { options: [['all', 'Everything'], ...all] }]], { id: 'all', name: '' }, 'Tab'))
        + step('Landing page', w.landing.title, `<p class="note">The texts of the page new visitors see first. The live view shows the marketplace, so open the landing page after you publish.</p><div class="grid">${field('Headline', 'cat.site.landing.title', 'text', { wide: 1 })}${field('Text under it', 'cat.site.landing.lead', 'long')}${field('Headline at the end', 'cat.site.landing.lastTitle', 'text', { wide: 1 })}${field('Text at the end', 'cat.site.landing.lastText', 'long')}</div><p class="tools"><a class="btn" href="welcome.html" target="_blank" rel="noopener">Open the landing page</a></p>`)
        + step('Works with these tools', Object.keys(S.cat.platformMap).length + ' tools', '<p class="note">What people see when they click a tool in the side menu. One listing ID per line.</p><div class="grid">' + Object.keys(S.cat.platformMap).map(k => field(k[0].toUpperCase() + k.slice(1), 'cat.platformMap.' + k, 'lines')).join('') + '</div>');
    },
    brief() {
      stepNo = 0;
      return head('Project questions') + '<p class="note">The page buyers fill in before they pay. Their answers stand in the order. The parts Business, Goals, Brand files and Anything else are always there.</p>'
        + S.cat.brief.map((b, i) => { const p = 'cat.brief.' + i; return step(esc(b.title || 'New part'), b.fields.length + ' questions', `<div class="grid">${field('Title', p + '.title')}${field('Comes after', p + '.after', 'select', { options: Object.entries(Details.OWN) })}</div><h2>Questions</h2>${questions(p + '.fields')} ${tools('cat.brief', i, S.cat.brief.length)}`, ['project', 0]); }).join('') + btn('+ Part', 'add|cat.brief|' + JSON.stringify({ title: '', after: 'goals', fields: [] }));
    },
    solutions: () => listing('Solutions', 'services', x => [x.name, `${x.id} • ${varsInfo(x.id)}`, money(x.price)]),
    campaigns: () => listing('Campaigns', 'campaigns', x => [x.name, `${x.services.length} solutions • ${varsInfo(x.id)}`, money(x.total)]),
    shared() {
      stepNo = 0;
      return head('Shared options') + '<p class="note">Used by every listing that does not have its own. Details opens the text, picture and lists people see behind the 👁 button of a choice.</p>'
        + [['types', 'Types'], ['pages', 'Pages'], ['features', 'Features']].map(([k, t]) => step(t, gaps('', k, S.cat[k]), optionRows('cat.' + k, ['', k]))).join('')
        + step('Variations and variables', '', variables('cat.defaultVariables'))
        + step('Industries', gaps('', 'industries', S.cat.industries), names('cat.industries', ['', 'industries'], 'Industry'))
        + step('Campaign builder', 'Focus, timeline, budget', ['focus', 'timeline', 'budget'].map(k => `<h2>${k[0].toUpperCase() + k.slice(1)}</h2>` + rows('cat.cb.' + k, [['name', 'Name'], ['image', 'Picture address']], { value: '', name: '', price: 0, image: '' }, 'Option', ['', k])).join('') + '<h2>Departments</h2>' + names('cat.cb.departments', ['', 'departments'], 'Department') + '<h2>Sectors</h2>' + names('cat.cb.sectors', ['', 'sectors'], 'Sector'))
        + step('Sections in every marketplace window', (S.cat.sections || []).length + ' sections', '<p class="note">Shown below the listing’s own sections in the window of every solution and campaign.</p>' + sections('cat.sections'))
        + step('Demo galleries of the builders', Demo.BUILDERS.length + ' builders', Demo.BUILDERS.map(([id, name]) => `<h2>${name}</h2>` + demos(id)).join(''))
        + step('Names of the builder steps', 'Both builders', '<p class="note">Empty shows the normal name.</p><h2>Solution builder</h2>' + wordFields('solution') + '<h2>Campaign builder</h2>' + wordFields('campaign'))
        + step('Bundle discount', S.cat.discount + '%', `<div class="grid">${field('Percent off a 360 or campaign build', 'cat.discount', 'num')}</div>`);
    },
    agents() {
      stepNo = 0; const a = S.cat.agents, pickOf = k => a[k].map(x => x.name);
      return head('Agents') + '<p class="note">What people can choose on the agent builder page. Prices are added to the base price of each agent.</p>'
        + step('Base price', money(a.base), `<div class="grid">${field('Price of one agent', 'cat.agents.base', 'num')}</div>`)
        + [['skills', 'Skills'], ['knowledge', 'Knowledge'], ['channels', 'Channels'], ['cadence', 'When it works'], ['autonomy', 'What it may do alone']].map(([k, t]) => step(t, gaps('', k, a[k]), rows('cat.agents.' + k, [...PRICED, ...(k === 'autonomy' ? [['help', 'Explanation']] : [])], { name: '', price: 0 }, 'Option', ['', k]))).join('')
        + step('Tone', gaps('', 'tones', a.tones), names('cat.agents.tones', ['', 'tones'], 'Tone'))
        + step('Ready-made agents', a.roles.length + ' agents', a.roles.map((r, i) => { const p = 'cat.agents.roles.' + i; return `<div class="sub"><div class="top"><b>${esc(r.icon + ' ' + r.name)}</b>${info('', 'roles', p + '.name')}${tools('cat.agents.roles', i, a.roles.length)}</div><div class="grid">${field('Name', p + '.name', 'text', { renames: '|roles' })}${field('Icon', p + '.icon')}${field('Measured by', p + '.metric')}${field('When it works', p + '.cadence', 'select', { options: pickOf('cadence') })}${field('What it may do alone', p + '.autonomy', 'select', { options: pickOf('autonomy') })}${field('Purpose', p + '.purpose', 'long')}${field('Result', p + '.outcome', 'long')}${field('Skills, one per line', p + '.skills', 'lines')}${field('Knowledge, one per line', p + '.knowledge', 'lines')}${field('Channels, one per line', p + '.channels', 'lines')}</div><h2>Tasks</h2>${rows(p + '.tasks', [['label', 'Task'], ['input', 'Needs'], ['output', 'Gives']], { label: '', input: '', output: '' }, 'Task')}</div>`; }).join('') + btn('+ Agent', 'add|cat.agents.roles|' + JSON.stringify({ id: '', name: 'New agent', icon: '🤖', purpose: '', outcome: '', metric: '', skills: [], knowledge: [], channels: [], cadence: a.cadence[0].name, autonomy: a.autonomy[0].name, tasks: [] })))
        + step('Ready-made teams', a.teams.length + ' teams', a.teams.map((t, i) => `<div class="sub"><div class="top"><b>${esc(t.name)}</b>${tools('cat.agents.teams', i, a.teams.length)}</div><div class="grid">${field('Name', `cat.agents.teams.${i}.name`)}${field('About', `cat.agents.teams.${i}.about`)}${field('Agent IDs, one per line', `cat.agents.teams.${i}.roles`, 'lines', { hint: a.roles.map(r => r.id).join(', ') })}</div></div>`).join('') + btn('+ Team', 'add|cat.agents.teams|' + JSON.stringify({ name: 'New team', about: '', roles: [] })));
    },
    data() {
      if (S.at != null) return dataEditor(S.at);
      return head('Data pulls', btn('Find a data source', 'finddata', 'main')) + '<p class="note">A pull is for sale only when it is switched on and has a price. Without a price, buyers can ask for a quote.</p>'
        + `<div class="list">${S.cat.data.products.map((p, i) => `<button class="item" data-do="open|${i}"><span>${esc(p.icon)}</span><div><b>${esc(p.name)}</b><small>${esc(p.actor)}</small></div><span class="state">${p.active ? 'On' : 'Off'}</span><span class="sum">${p.pricePer == null ? 'Quote' : money(p.pricePer) + ' / ' + esc(p.unit)}</span></button>`).join('')}</div>`
        + step('Lead credit packs', S.cat.data.packs.length + ' packs', '<p class="note">Sold in the Lead Engine. What a pull costs in credits is set in the <a href="data-console" target="_top">data console</a>.</p>' + rows('cat.data.packs', [['id', 'ID'], ['name', 'Name'], ['price', 'Price', 'num'], ['credits', 'Credits', 'num']], { id: '', name: '', price: 0, credits: 0 }, 'Pack'))
        + step('Automation Godz packs', S.cat.data.godz.length + ' packs', rows('cat.data.godz', [['id', 'ID'], ['name', 'Name'], ['price', 'Price', 'num'], ['credit', 'Credit in dollars', 'num']], { id: '', name: '', price: 0, credit: 0 }, 'Pack'));
    },
    sync() {
      const y = S.set.sync, log = S.syncLog;
      return head('Airtable and Sheets') + `<p class="note">Keep the catalog in five tables: Solutions, Campaigns, Bundles, Variables and Options. You see every change before it goes live.</p>
        <div class="grid">${field('Read the catalog from', 'set.sync.source', 'select', { options: [['', 'This admin only'], ['airtable', 'Airtable'], ['sheets', 'Google Sheets']], redraw: 1 })}
        ${y.source === 'airtable' ? field('Airtable base ID or link', 'set.sync.airtableBase', 'text', { placeholder: 'app...' }) : ''}${y.source === 'sheets' ? field('Google Sheets link', 'set.sync.sheetUrl', 'text', { wide: 1, hint: 'Share the sheet so that anyone with the link can view it.' }) : ''}
        ${y.source ? field('Update the site by itself, about every 10 minutes', 'set.sync.auto', 'check') : ''}</div>
        ${y.source && y.auto ? '<p class="note"><br>While this is on, the tables win: changes you publish in this admin are replaced at the next update.</p>' : ''}
        <h2></h2><div class="head">${btn('Save', 'saveset', 'main')}${y.source ? btn('Check for changes', 'check') : ''}${y.source === 'airtable' ? btn('Send catalog to Airtable', 'push') : ''}</div>
        ${y.source === 'airtable' ? `<p class="note">${S.secrets.airtable ? 'Your Airtable token is saved.' : 'Connect Airtable under Accounts first.'}</p>` : ''}
        ${log ? `<p class="note">Last automatic update: ${day(log.at)}, ${esc(log.note)}</p>` : ''}
        <h2>Excel or Google Sheets file</h2><p class="note">Download the live catalog, edit it in Excel or upload it to Google Drive, then load it back here or link the sheet above.</p>
        <div class="head">${btn('Download catalog.xlsx', 'export')}<label class="f"><span>Load a file</span><input type="file" id="sheetFile" accept=".xlsx"></label></div>`;
    },
    orders() {
      const hit = o => (!S.status || o.status === S.status) && (o.ref + ' ' + o.customer.firstName + ' ' + o.customer.lastName + ' ' + o.customer.email + ' ' + o.customer.company + ' ' + o.items.map(x => x.name).join(' ')).toLowerCase().includes(S.filter.toLowerCase());
      return head('Orders', `<input id="find" type="search" style="width:200px" placeholder="Find" aria-label="Find an order" value="${esc(S.filter)}"><select id="orderState" style="width:auto" aria-label="Show"><option value="">Every status</option>${Object.entries(STATUS).map(([k, t]) => `<option value="${k}"${k === S.status ? ' selected' : ''}>${t}</option>`).join('')}</select>` + btn('Export CSV', 'ordercsv')) + `<div class="list">${S.orders.map((o, i) => !hit(o) ? '' : `<button class="item" data-do="order|${i}"><div><b>${esc(o.items.map(x => x.name).join(', '))}</b><small>${esc(o.ref)} • ${esc(o.customer.firstName + ' ' + o.customer.lastName)} • ${day(o.created)}</small></div><span class="state ${o.status === 'pending_payment' ? 'warn' : 'ok'}">${STATUS[o.status]}</span><span class="sum">${money(o.total)}</span></button>`).join('') || `<div class="item">${S.orders.length ? 'No order matches.' : 'No orders yet.'}</div>`}</div>
        <h2>Data pulls</h2><div class="list">${S.runs.map(r => `<div class="item"><div><b>${esc(r.name)}</b><small>${esc(r.order_ref || 'Team')} • up to ${r.count} • ${day(r.created)}${r.error ? ' • ' + esc(r.error) : ''}</small></div><span class="state ${r.status === 'failed' ? 'warn' : ''}">${esc(r.status)}</span>${r.status === 'done' ? btn('CSV', 'csv|' + r.id) : ''}${/failed|queued/.test(r.status) ? btn('Run again', 'retry|' + r.id) : ''}</div>`).join('') || '<div class="item">No data pulls yet.</div>'}</div>`;
    },
    os() {
      stepNo = 0; const l = S.cat.os.plans, packs = S.cat.os.playbooks, DEPARTMENTS = [['command', 'Command'], ['research', 'Research'], ['brand', 'Brand'], ['growth', 'Growth'], ['sales', 'Sales'], ['content', 'Content'], ['clients', 'Client care'], ['operations', 'Operations']];
      return head('Business OS') + '<p class="note">Every account has the workspace and starts on the first plan, which stays free. The other plans are bought for 1, 3 or 12 months and do not renew by themselves. An order keeps the plan as it was sold.</p>'
        + step('Plans', l.map(p => p.name).join(', '), l.map((p, i) => `<div class="sub"><div class="top"><b>${esc(p.name)}</b>${i ? tools('cat.os.plans', i, l.length) : ''}</div><div class="grid">${field('Name', `cat.os.plans.${i}.name`)}${field('Price a month', `cat.os.plans.${i}.price`, 'num', { off: !i })}${field('AI credits a month', `cat.os.plans.${i}.credits`, 'num', { hint: 'One credit is one cent of model cost for you.' })}${field('Clients', `cat.os.plans.${i}.clients`, 'num')}${field('Calls from outside AI apps', `cat.os.plans.${i}.calls`, 'num')}${field('Connectors', `cat.os.plans.${i}.apps`, 'num')}${field('Outside AI apps', `cat.os.plans.${i}.keys`, 'num')}${field('About', `cat.os.plans.${i}.about`, 'long')}${field('What is included, one per line', `cat.os.plans.${i}.items`, 'lines')}</div></div>`).join('') + btn('+ Plan', 'add|cat.os.plans|' + JSON.stringify({ id: '', name: 'New plan', price: 0, calls: 1000, keys: 1, credits: 0, clients: 0, apps: 0, about: '', items: [] })))
        + step('Packs in the marketplace', packs.map(b => b.name).join(', '), '<p class="note">A pack puts agents, SOPs, routines, tasks and notes into a workspace. With a price it is sold through the checkout, and visitors see only the titles of what is in it.</p>' + packs.map((b, i) => {
          const at = 'cat.os.playbooks.' + i, some = (k, one, blank, fields) => `<h2>${one}s</h2>${(b[k] || []).map((x, n, all) => `<div class="sub"><div class="top"><b>${esc(x.name || x.title || 'New ' + one)}</b>${tools(`${at}.${k}`, n, all.length)}</div><div class="grid">${fields(`${at}.${k}.${n}`)}</div></div>`).join('')}${btn('+ ' + one, `add|${at}.${k}|${JSON.stringify(blank)}`)}`;
          return `<details class="sub"><summary><b>${esc(b.name)}</b> <small>${b.price ? '$' + b.price : 'Free'}</small></summary><div class="top"><span></span>${tools('cat.os.playbooks', i, packs.length)}</div><div class="grid">${field('Name', at + '.name')}${field('Price, 0 = free', at + '.price', 'num')}${field('About', at + '.about', 'text', { wide: 1 })}${field('Department that starts', at + '.dept', 'select', { options: DEPARTMENTS })}${field('First message it suggests', at + '.start', 'long')}${field('Tasks, one per line', at + '.tasks', 'lines')}</div><h2>Works best with</h2><div class="chips">${S.cat.os.apps.filter(a => !a.hidden).map(a => `<button type="button" class="btn small${b.apps.includes(a.id) ? ' main' : ''}" aria-pressed="${b.apps.includes(a.id)}" data-do="packapp|${i}|${a.id}">${esc(a.name)}</button>`).join('')}</div>`
            + some('agents', 'Agent', { name: '', icon: '🤖', about: '', job: '', web: true }, q => field('Name', q + '.name') + field('Picture', q + '.icon') + field('What it is for', q + '.about', 'text', { wide: 1 }) + field('Instructions', q + '.job', 'long') + field('May search the web', q + '.web', 'check'))
            + some('sops', 'SOP', { title: '', body: '' }, q => field('Title', q + '.title', 'text', { wide: 1 }) + field('Steps', q + '.body', 'long'))
            + some('skills', 'Skill', { title: '', about: '', app: '', body: '' }, q => field('Title', q + '.title') + field('App or focus', q + '.app') + field('When to use it', q + '.about', 'text', { wide: 1 }) + field('How to do it', q + '.body', 'long'))
            + some('lessons', 'Lesson', { title: '', course: '', body: '', questions: [] }, q => field('Title', q + '.title') + field('Course', q + '.course') + field('Lesson', q + '.body', 'long') + field('Questions, one per line: question | right | wrong', q + '.questions', 'lines'))
            + some('routines', 'Routine', { name: '', department: 'command', every: 'week', hour: 8, day: 1, prompt: '' }, q => field('Name', q + '.name') + field('Who does it', q + '.department', 'select', { options: DEPARTMENTS }) + field('How often', q + '.every', 'select', { options: [['day', 'Every day'], ['weekday', 'Monday to Friday'], ['week', 'Every week'], ['month', 'Every month'], ['hook', 'When another tool calls it'], ['lead', 'When a page brings a new lead'], ['hand', 'When somebody starts it']] }) + field('Hour, 0 to 23', q + '.hour', 'num') + field('What to do', q + '.prompt', 'long'))
            + some('notes', 'Note', { title: '', body: '' }, q => field('Title', q + '.title', 'text', { wide: 1 }) + field('Text', q + '.body', 'long')) + '</details>';
        }).join('') + btn('+ Pack', 'add|cat.os.playbooks|' + JSON.stringify({ id: '', name: 'New pack', about: '', price: 0, dept: 'command', start: '', tasks: [], notes: [], routines: [], sops: [], skills: [], lessons: [], agents: [], apps: [] })))
        + step('Connector marketplace', S.cat.os.apps.filter(a => !a.hidden).length + ' apps', '<p class="note">The apps people can connect in the Business OS. An app must offer an MCP server that lets new sites log in, or take a key. n8n, webhooks and any other address are always offered.</p>' + rows('cat.os.apps', [['name', 'Name'], ['group', 'Group'], ['about', 'About'], ['url', 'MCP address'], ['color', 'Color'], ['key', 'Needs a key', 'check'], ['hidden', 'Hide', 'check']], { id: '', name: '', group: 'Other', color: '#3c3c48', url: 'https://', about: '' }, 'App'))
        + step('Client pages', S.osPages ? S.osPages.filter(p => p.live).length + ' online' : '', '<p class="note">Landing pages that accounts made and published. Take a page offline when it breaks your rules.</p>' + ((S.osPages || []).map(p => `<div class="item"><div><b>${esc(p.data.headline)}</b><small>${esc(p.email)} • ${p.views} visits • ${p.leads} leads</small></div><a class="btn" href="p.html?id=${esc(p.slug)}" target="_blank" rel="noopener">Open</a>${btn(p.blocked ? 'Allow again' : 'Take offline', 'pageblock|' + p.id + '|' + (p.blocked ? '' : '1'))}</div>`).join('') || '<p class="note">No page is online.</p>'));
    },
    inbox() {
      const kinds = ['', 'booking', 'message', 'proposal', 'live', 'deliverables', 'data', 'assessment'], l = S.inbox.filter(m => !S.filter || m.kind === S.filter);
      return head('Inbox', `<label class="f"><select id="kind" aria-label="Show">${kinds.map(k => `<option value="${k}"${k === S.filter ? ' selected' : ''}>${k || 'Everything'}</option>`).join('')}</select></label>`) + `<div class="list">${l.map(m => { const last = m.replies[m.replies.length - 1]; return `<button class="item" data-do="mail|${m.id}"><div><b>${esc(m.name || m.email)}</b><small>${esc(m.kind)} • ${esc(m.kind === 'booking' ? m.data.date + ' ' + m.data.time : (last ? last.text : m.data.text || m.data.subject || m.data.message || m.data.topic || '').slice(0, 90))}</small></div><span class="state ${m.status === 'new' ? 'warn' : ''}">${esc(m.status)}</span><span class="state">${day(m.updated)}</span></button>`; }).join('') || '<div class="item">Nothing here yet.</div>'}</div>`;
    },
    people() {
      return head('People', `<input id="find" type="search" style="width:200px" placeholder="Find" aria-label="Find a person" value="${esc(S.filter)}">`) + '<p class="note">Partners can make resale links. Admins can open this page.</p>' + `<div class="list">${S.users.filter(u => (u.name + ' ' + u.email).toLowerCase().includes(S.filter.toLowerCase())).map(u => `<div class="item"><div><b>${esc(u.name)}</b><small>${esc(u.email)}${u.phone ? ' • ' + esc(u.phone) : ''} • ${u.orders} orders${u.blocked ? ' • <b class="warn" style="display:inline">blocked</b>' : ''}${u.plan ? ' • ' + esc(u.plan) + ' plan' : ''}${u.credits ? ' • ' + Math.ceil(u.credits).toLocaleString() + ' AI credits this month' : ''}</small></div><select style="width:auto" aria-label="Role of ${esc(u.name)}" data-role="${u.id}"${u.id === Platform.user.id ? ' disabled' : ''}>${['client', 'partner', 'admin'].map(r => `<option${r === u.role ? ' selected' : ''}>${r}</option>`).join('')}</select>${btn('Open', 'person|' + u.id)}${btn('Give OS plan', 'osgive|' + u.id)}${btn('Password link', 'resetlink|' + u.id)}</div>`).join('')}</div>`;
    },
    links() {
      return head('Resale links') + '<p class="note">Made in the 360 builder with Resell.</p>' + `<div class="list">${S.quotes.map(q => `<div class="item"><div><b>${esc(q.data.name)}</b><small>${esc(q.data.by)} • ${esc(q.data.brand.name)} • costs ${money(q.data.cost)}, partner earns ${money(q.data.take)} • ${day(q.created)}</small></div><span class="state">${esc(q.status)}</span><span class="sum">${money(q.data.price)}</span><a class="btn small" target="_blank" rel="noopener" href="quote.html?t=${encodeURIComponent(q.token)}">Open</a>${q.status === 'open' ? btn('Close', 'closelink|' + q.token) : ''}</div>`).join('') || '<div class="item">No links yet.</div>'}</div>
      <h2>Listing links</h2><p class="note">Each person has one link per listing. They earn ${S.set.refPct}% on services sold through it, set under Settings, Email and partners. Data, credits and OS plans are left out. You pay partners yourself; this list shows what they earned on paid orders.</p><div class="list">${S.refs.map(r => `<div class="item"><div><b>${esc(r.uname)}: ${esc(r.name)}</b><small>${esc(r.email)} • ${r.visits} visits • ${r.orders} orders${r.waiting ? ' • ' + money(r.waiting) + ' waiting for payment' : ''}</small></div><span class="sum">${money(r.earned)}</span></div>`).join('') || '<div class="item">No listing links yet.</div>'}</div>`;
    },
    settings() {
      const s = 'set.', zones = Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : [S.set.timezone];
      stepNo = 0;
      return head('Settings', btn('Save settings', 'saveset', 'main'))
        + step('Who can see the site', S.set.wall === false ? 'Everyone' : 'Only people who log in', field('People must log in or create an account first', s + 'wall', 'check', { value: S.set.wall !== false }) + '<p class="note"><br>Proposals you or a partner send by link stay open to the person who gets them.</p>')
        + step('Pages in the menus', S.set.hidden.length ? S.set.hidden.length + ' hidden' : 'All shown', `<p class="note">Untick a page to take it out of every menu. Its address then opens only for your team. Clients who were invited to a workspace keep it. Save settings to put it live.</p><div class="grid">${PAGES.map(([g, l]) => `<fieldset class="sub"><legend>${g}</legend>${l.map(([k, n]) => `<label class="f check"><input type="checkbox" data-page="${k}"${S.set.hidden.includes(k) ? '' : ' checked'}><span>${n}</span></label>`).join('')}</fieldset>`).join('')}</div>`)
        + step('Contact', S.set.email, `<div class="grid">${field('Email for orders and messages', s + 'email')}${field('Admin emails, one per line', s + 'admins', 'lines', { hint: 'Gmail addresses. They become admin when they log in with Google, and get every order and message too. To take it away, remove the address here and change the role under People.' })}${field('Phone', s + 'phone')}${field('Site address', s + 'siteUrl')}${field('X link', s + 'social.x')}${field('LinkedIn link', s + 'social.linkedin')}${field('Instagram link', s + 'social.instagram')}${field('YouTube link', s + 'social.youtube')}${field('Privacy page link', s + 'legal.privacy')}${field('Terms page link', s + 'legal.terms')}${field('Cookies page link', s + 'legal.cookies')}</div>`)
        + step('Payments', S.secrets.stripe ? 'Cards on' : 'Cards off', `<p class="note">Buyers only see the ways you fill in here.</p><div class="grid">${field('PayPal link', s + 'paypalLink', 'text', { placeholder: 'https://paypal.me/...' })}${field('Wave link', s + 'waveLink')}${field('Bank name', s + 'bank.bankName')}${field('Account name', s + 'bank.accountName')}${field('Account number', s + 'bank.accountNumber')}${field('Routing number', s + 'bank.routingNumber')}</div>`)
        + step('Google login', S.set.googleClientId ? 'On' : 'Off', `<div class="grid">${field('Google client ID', s + 'googleClientId', 'text', { wide: true, placeholder: '...apps.googleusercontent.com', hint: 'Make a web client at console.cloud.google.com under Credentials. Add the address of this site as an authorized JavaScript origin.' })}</div>`)
        + step('Calls', S.set.slots.length + ' times a day', `<div class="grid">${field('Time zone', s + 'timezone', 'select', { options: zones })}${field('Open times, one per line', s + 'slots', 'lines', { hint: 'Written like 9:30 AM. Monday to Friday.' })}${field('Closed dates, one per line', s + 'closedDates', 'lines', { hint: 'Written like 2027-01-01.' })}${field('Video links come from', s + 'callsBy', 'select', { options: [['', 'The one that is connected'], ['zoom', 'Zoom'], ['meet', 'Google Meet']], hint: 'Connect them under Accounts.' })}</div>`)
        + step('Email and partners', S.secrets.resend || S.secrets.gmail || S.secrets.ses ? 'Email on' : 'Email off', `<div class="grid">${field('Send email from', s + 'mailFrom', 'text', { placeholder: 'CrypticSavants <hello@your-domain.com>', hint: 'Only for Resend. The domain must be verified there. Without it, emails go out from the connected Gmail.' })}${field('Order emails go out through', s + 'bulk.by', 'select', { options: [['', 'The first one that works'], ['gmail', 'Gmail'], ['resend', 'Resend'], ['ses', 'Amazon SES']], hint: 'If it fails, another connected one takes over.' })}${field('Highest partner markup, percent', s + 'partnerMax', 'num')}${field('Earned through a listing link, percent', s + 'refPct', 'num', { hint: 'On solutions, campaigns, 360 builds and agent teams. 0 switches it off, 60 is the most.' })}</div>`)
        + step('Amazon SES: sender and cost', S.secrets.ses ? 'Up to ' + money(S.set.bulk.budget) + ' a month' : 'Not connected', `<div class="grid">${field('Sender', s + 'bulk.from', 'text', { placeholder: 'Your Company <hello@your-domain.com>', hint: 'Amazon must have verified this address or its domain.' })}${field('Spend at most, dollars a month', s + 'bulk.budget', 'num', { hint: 'Sending pauses when this is reached.' })}${field('What Amazon charges for 1,000 emails, dollars', s + 'bulk.price', 'num', { hint: 'Look it up in your AWS bill. The costs shown here are worked out with it. Attachments and taxes are not in it.' })}${field('Emails a client can send for 1 credit', s + 'bulk.perCredit', 'num', { hint: '1 credit is 1 cent of cost in the plans.' })}${field('Clients may send through my Amazon account', s + 'bulk.members', 'check')}</div><p class="note">Bad lists of a client count against your Amazon account. Open it only for clients you trust. Everyone can always use their own Gmail.</p>`)
        + step('AI crew', S.secrets.claude ? 'On' : 'Off', `<div class="grid">${field('Credits for all free accounts together, a month', s + 'freeCredits', 'num', { hint: 'One credit is one cent of model cost. 5000 credits can cost you $50. Paid plans are not part of this.' })}</div><p class="note">The crew starts when you connect Claude under Accounts.</p>`);
    }
  };
  // ---- accounts the platform works with; each opens its own window ----
  // name: [title, what it does, color, letter, label of the key, where to get it, steps]
  const HOOK = new URL(window.CS_API, location.href).href + '/uno/f/payments-webhook';
  const PAGES = [['Agents', [['agents', 'Ready-made teams'], ['agent-builder', 'Build your own team'], ['team-studio', 'Executive teams']]], ['Prospect data', [['data-library', 'Mastermind data'], ['lead-engine', 'Lead Engine'], ['data', 'Order a list'], ['automation-godz', 'Automation Godz']]],
    ['Studio', [['studio', 'Studio start'], ['build-a-biz', 'Build a Biz'], ['campaign-builder', '360 Programs'], ['agency/brand', 'Brand'], ['client-portal', 'Client Portal'], ['meetings/overview', 'Meetings'], ['inbox', 'Inbox'], ['mail', 'Bulk email']]], ['Business OS', [['os', 'Business OS']]]];
  const ACCOUNTS = {
    gmail: ['Gmail', 'Sends order mails and replies from your own address', '#d93025', 'M'],
    stripe: ['Stripe', 'Takes card payments', '#635bff', 'S', 'Secret key', 'https://dashboard.stripe.com/apikeys', ['Open the page with your Stripe keys.', 'Copy the secret key. It starts with sk_live_, or sk_test_ to try things out without real money.', 'Paste it here.']],
    stripe_webhook: ['Stripe payment notices', 'Marks Studio orders as paid. Cards in the Studio stay off without it', '#635bff', 'S', 'Signing secret', 'https://dashboard.stripe.com/webhooks', ['Open the Stripe webhooks page and add an endpoint.', 'Use this address: ' + HOOK, 'Copy its signing secret. It starts with whsec_.']],
    claude: ['Claude', 'Answers and works in the Business OS', '#d97757', 'C', 'API key', 'https://platform.claude.com/settings/keys', ['Open the page with your Claude keys and create one.', 'Paste it here. You pay Claude for what is used, and each account can only use the credits of its plan.']],
    n8n: ['n8n', 'Starts your workflow on every new order, payment, booking and message', '#ea4b71', 'n', 'Production address of the Webhook step', 'https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/', ['Make a workflow in n8n that starts with a Webhook step and takes POST.', 'Switch the workflow on.', 'Copy the production address and paste it here. We send a test event right away.']],
    apify: ['Apify', 'Runs the data pulls', '#1c8a4f', 'A', 'API token', 'https://console.apify.com/settings/integrations', ['Open the integrations page of Apify.', 'Copy your personal API token and paste it here.']],
    godz: ['Automation Godz', 'Opens your data app inside the platform and gives buyers their own account', '#c00026', 'A'],
    airtable: ['Airtable', 'Keeps the catalog in a table', '#1283da', 'A', 'Personal access token', 'https://airtable.com/create/tokens', ['Create a token with data.records:read. To send the catalog, also data.records:write, schema.bases:read and schema.bases:write.', 'Add your base to it.', 'Paste the token here.']],
    zoom: ['Zoom', 'Makes a real Zoom meeting for every booked call, and brings its notes back', '#0b5cff', 'Z'],
    gcal: ['Google Meet', 'Puts booked calls in your Google Calendar with a Meet link', '#188038', 'G'],
    ses: ['Amazon SES', 'Sends bulk email, and order emails if you choose it', '#b45309', 'A'],
    resend: ['Resend', 'Sends emails from your own domain', '#3c3c48', 'R', 'API key', 'https://resend.com/api-keys', ['Verify your domain at Resend.', 'Create an API key and paste it here.', 'Fill in "Send email from" under Settings.']]
  };
  // What people notice while an account is missing.
  const GOOGLE = { gmail: ['gmail.send', 'should send your emails and allow sending. CrypticSavants cannot read your mail.', 'You allow sending'], gcal: ['calendar.events', 'holds your calendar and allow changes to it. Each booked call becomes an event with a Meet link.', 'You allow the calendar'] };
  const WITHOUT = { gmail: 'No order, call or reply email goes out.', claude: 'The Business OS cannot answer anyone.', stripe: 'Nobody can pay by card.' };
  pages.accounts = () => {
    const on = Object.keys(ACCOUNTS).filter(k => S.secrets[k]);
    const group = (title, keys) => `<h2>${title}</h2><div class="cards">${keys.map(card).join('')}</div>`, need = Object.keys(WITHOUT), left = need.filter(k => !S.secrets[k]);
    return head('Accounts', on.length ? btn('Check all now', 'recheck') : '') + `<p class="note">Your own accounts, connected to this platform. A key is tested with the provider before it is stored, and nobody can read it back.</p>`
      + (left.length ? `<div class="list">${left.map(k => `<div class="item"><div><b>${ACCOUNTS[k][0]} is not connected</b><small>${WITHOUT[k]}</small></div>${btn('Connect', 'connect|' + k, 'main')}</div>`).join('')}</div>` : '')
      + group('Needed to run', need) + group('Add when you want it', Object.keys(ACCOUNTS).filter(k => !WITHOUT[k])) + '<h2>Shown to visitors</h2>'
      + `<div class="cards"><section class="acc"><div class="mark" style="--c:#c00026">@</div><div><h3>Contact email</h3><p>Visitors see it, and orders arrive there</p></div><p class="who">${esc(S.set.email)}</p><div class="tools">${btn('Change', 'contact')}</div></section></div>${S.checkedAt ? `<p class="hint">Last checked ${day(S.checkedAt)}</p>` : ''}`;
    function card(k) {
        const [t, why, color, letter] = ACCOUNTS[k], c = S.checks[k], state = !S.secrets[k] ? ['', 'Not connected'] : !c ? ['', 'Connected'] : c.ok ? ['ok', 'Working'] : ['bad', 'Needs attention'];
        return `<section class="acc ${state[0]}"><div class="mark" style="--c:${color}">${letter}</div><div><h3>${t}</h3><p>${esc(why)}</p></div><span class="state ${state[0]}">${state[1]}</span>${S.secrets[k] ? `<p class="who">${esc(S.accounts[k] || 'Key saved')}${c && c.note ? `<small>${esc(c.note)}</small>` : ''}</p>` : ''}<div class="tools">${btn(S.secrets[k] ? 'Manage' : 'Connect', 'connect|' + k, S.secrets[k] ? '' : 'main').replace('<button', `<button aria-label="${S.secrets[k] ? 'Manage' : 'Connect'} ${t}"`)}${k === 'gmail' && S.secrets.gmail ? btn('Send a test', 'mailtest') : ''}${k === 'n8n' && S.secrets.n8n ? btn('Send a test', 'n8ntest') : ''}</div></section>`;
    }
  };
  // ---- Amazon SES: state, senders, use and cost ----
  const REGIONS = [['us-east-1', 'US East, N. Virginia'], ['us-east-2', 'US East, Ohio'], ['us-west-1', 'US West, N. California'], ['us-west-2', 'US West, Oregon'], ['ca-central-1', 'Canada, Central'], ['eu-west-1', 'Europe, Ireland'], ['eu-west-2', 'Europe, London'], ['eu-central-1', 'Europe, Frankfurt'], ['ap-south-1', 'Asia, Mumbai'], ['ap-southeast-1', 'Asia, Singapore'], ['ap-southeast-2', 'Asia, Sydney'], ['ap-northeast-1', 'Asia, Tokyo'], ['sa-east-1', 'South America, Sao Paulo']];
  const POLICY = JSON.stringify({ Version: '2012-10-17', Statement: [{ Effect: 'Allow', Action: ['ses:SendEmail', 'ses:GetAccount', 'ses:ListEmailIdentities', 'ses:GetEmailIdentity', 'ses:CreateEmailIdentity', 'ses:ListSuppressedDestinations'], Resource: '*' }] }, null, 1);
  function sesKey() {
    show(`<h1>Amazon SES</h1><p class="note">The key is tested with Amazon first and then stored on the server.</p><ol class="how"><li>In AWS, open IAM and make a user only for this platform. It needs no console login.</li><li>Give it a policy with the text below, so the key can send email and nothing else.</li><li>Create an access key for that user and paste both parts here.</li></ol><details class="sub"><summary>Policy text</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(POLICY)}</pre></details><p class="tools"><a class="btn small" href="https://console.aws.amazon.com/iam/home#/users" target="_blank" rel="noopener">Open AWS IAM</a></p><div class="grid"><label class="f"><span>Access key ID</span><input name="id" autocomplete="off" required></label><label class="f"><span>Secret access key</span><input name="key" type="password" autocomplete="off" required></label><label class="f"><span>Region</span>${pick('region', REGIONS, 'us-east-1', 'Region')}</label></div>${S.secrets.ses ? `<p class="tools">${btn('Disconnect', 'unlink|ses')}</p>` : ''}`,
      async d => { linked('ses', await api('setSecret', { name: 'ses', value: [d.id, d.key, d.region].map(x => x.trim()).join('|') })); setTimeout(run(amazon)); }, S.secrets.ses ? 'Replace' : 'Connect');
  }
  async function amazon() {
    if (!S.secrets.ses) return sesKey();
    show('<h1>Amazon SES</h1><p class="note" role="status">Asking Amazon</p>'); const r = await api('sesState'), a = r.account, n = v => Number(v).toLocaleString('en-US'), usd = v => '$' + v.toFixed(2), have = (r.senders || []).some(x => x.ok), from = S.set.bulk.from, may = a && a.on && have && from;
    const todo = a ? [!have && 'Add a sender and let Amazon verify it.', !from && 'Fill in the sender under Settings, Amazon SES.', !a.live && 'Amazon still keeps this account in test mode: 200 emails a day, and only to addresses you verified. Ask for production access in the AWS console. Amazon usually wants to know how you collect addresses.', !a.on && 'Amazon has switched sending off for this account.'].filter(Boolean) : [];
    show(`<h1>Amazon SES</h1>${r.problem ? `<p class="note"><b class="warn">${esc(r.problem)}</b></p>` : `<p class="note">${a.live && may ? 'Ready to send.' : 'Not finished yet.'}</p>${todo.length ? `<ul class="how">${todo.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}${kv({ Region: r.region, Mode: a.live ? 'Live' : 'Test mode', 'Sent in 24 hours': n(a.sent) + (a.day < 0 ? '' : ' of ' + n(a.day)), 'Emails a second': n(a.rate) })}<h2>Senders</h2>${r.senders.map(x => `<div class="item"><div><b>${esc(x.name)}</b><small>${x.domain ? 'Domain' : 'Address'}</small></div><span class="state ${x.ok ? 'ok' : ''}">${x.ok ? 'Verified' : 'Waiting for you'}</span></div>`).join('') || '<p class="note">None yet.</p>'}`}
      <p class="tools">${btn('Add a sender', 'sessender')}${btn('Settings and budget', 'tosettings')}${btn('Replace the key', 'seskey')}</p><h2>Use and cost</h2><p class="note">${usd(r.spent)} of ${usd(r.budget)} this month, worked out from the emails sent here. The real bill is in AWS.</p>${r.use.map(x => `<div class="item"><div><b>${esc(x.name)}</b><small>${esc(x.month)}, ${n(x.n)} emails</small></div><span class="sum">${x.usd < 0.01 ? 'under $0.01' : usd(x.usd)}</span></div>`).join('')}
      <p class="tools"><a class="btn small" href="https://console.aws.amazon.com/costmanagement/home" target="_blank" rel="noopener">Open AWS billing</a>${r.region ? `<a class="btn small" href="https://${esc(r.region)}.console.aws.amazon.com/ses/home?region=${esc(r.region)}#/account" target="_blank" rel="noopener">Open Amazon SES</a>` : ''}</p>`);
  }
  function sesSender() {
    show('<h1>Add a sender</h1><p class="note">A domain is best for bulk email. For a single address, Amazon sends it a link to click.</p><label class="f"><span>Domain or email address</span><input name="name" required placeholder="your-domain.com"></label>', async d => {
      const r = await api('sesSender', d); setTimeout(() => show(`<h1>${esc(r.name)}</h1>${r.ok ? '<p class="note">Amazon has verified it already.</p>' : r.records.length ? `<p class="note">Add these three CNAME records where you manage your domain. Amazon checks them by itself, which can take up to 72 hours.</p>${r.records.map(x => `<div class="sub"><b>Name</b><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(x.host)}</pre><b>Value</b><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(x.to)}</pre></div>`).join('')}` : '<p class="note">Amazon sent an email to this address. Open the link in it.</p>'}<p class="tools">${btn('Back to Amazon SES', 'ses')}</p>`));
    }, 'Add');
  }
  const STATUS = { pending_payment: 'Waiting for payment', paid: 'Paid', in_progress: 'In progress', delivered: 'Delivered', cancelled: 'Cancelled' }, STEPS = ['queued', 'in progress', 'in review', 'approved', 'delivered'];
  const head = (t, right = '') => `<div class="head"><h1>${esc(t)}</h1>${right}</div>`;

  function listing(title, key, view) {
    if (S.at != null) return editor(key, S.at);
    const q = S.filter.toLowerCase();
    return head(title, `<input id="find" type="search" style="width:200px" placeholder="Find" aria-label="Find a listing" value="${esc(S.filter)}">${btn('+ New', 'new|' + key, 'main')}${S.canUndo ? btn('Undo last publish', 'undo') : ''}`)
      + `<div class="list">${S.cat[key].map((x, i) => [x, i]).filter(([x]) => (x.name + ' ' + x.id).toLowerCase().includes(q)).map(([x, i]) => { const [a, b, c] = view(x); return `<button class="item" data-do="open|${i}"><div><b>${esc(a)}</b><small>${esc(b)}</small></div>${x.popular ? '<span class="state">Popular</span>' : ''}<span class="sum">${c}</span></button>`; }).join('') || '<div class="item">No listing matches.</div>'}</div>`;
  }
  const site = () => Details.site(S.cat);
  // What a listing still misses on the pages people see.
  function missing(x, camp) {
    return [!x.description && 'a description', !(camp ? x.total : x.price) && 'a price', !camp && !x.overview && 'the text of the details window', !camp && !x.features.length && 'features', !camp && !(x.slides || []).length && !x.media && 'a picture', !camp && !x.deliverables.length && 'what they get', camp && !x.services.length && 'solutions', camp && !(x.bundles || []).length && 'bundles'].filter(Boolean);
  }
  function editor(key, i) {
    const x = S.cat[key][i], p = `cat.${key}.${i}`, camp = key === 'campaigns', gone = missing(x, camp); stepNo = 0;
    let line; try { line = Pricing.price({ kind: camp ? 'campaign' : 'solution', id: x.id }, S.cat); } catch (e) { line = null; }
    const own = (k, shared, title, n) => step(`Builder ${n}: ${title}`, x[k] ? gaps(x.id, shared, x[k], 'own options') : S.cat[shared].length + ' shared options', x[k] ? optionRows(`${p}.${k}`, [x.id, shared]) + ` ${btn('Use the shared options', `ownoff|${p}|${k}`)}` : `<p class="note">These are the shared options that people see now. Open one to give it a window just for this listing.</p>${chips(x.id, shared, 'cat.' + shared)}${btn('Give this listing its own', `ownon|${p}|${k}|${shared}`)}`, ['builder', n]);
    const used = camp ? [] : S.cat.campaigns.filter(c => c.services.includes(x.id));
    const looks = field('Card colors', p + '.gradient', 'text', { wide: 1 }) + field('Floating picture address', p + '.art', 'text', { wide: 1, hint: 'A see-through PNG looks best. Empty uses a picture that fits the name.' }) + `<label class="f"><span>Upload a floating picture</span><input type="file" accept="image/png,image/webp" data-upload="${p}" data-art></label>`;
    return head(x.name, btn('← All', 'back') + btn('Duplicate', `copy|${key}|${i}`) + btn('Move up', `move|cat.${key}|${i}|-1`) + btn('Delete', `kill|${key}|${i}`))
      + `<p class="note">${line ? 'Buyers see it from ' + money(line.price) + '.' : ''} ${used.length ? 'Part of ' + used.map(c => esc(c.name)).join(', ') + '.' : ''}${gone.length ? ` <b class="warn">Still missing: ${gone.join(', ')}.</b>` : ''}</p>`
      + step('Card on the marketplace', money(camp ? x.total : x.price), `<div class="grid">${field('Name', p + '.name')}${camp ? field('Price', p + '.total', 'num') : field('Subtitle', p + '.subtitle') + field('Price', p + '.price', 'num')}${field('Weeks', p + '.timeline', 'text', { hint: 'Such as 3-4 or ongoing' })}${field('Growth type', p + '.growthType')}${camp ? '' : field('Badge', p + '.badge', 'text', { hint: 'New puts it under New in the menu.' })}${field('Popular', p + '.popular', 'check')}${camp ? field('Marked as new', p + '.new', 'check') : ''}${field('Description', p + '.description', 'long')}${looks}</div>`, ['card', 0])
      + (camp ? '' : step('Where people find it', (site().groups.find(g => g.id === x.category) || { name: '' }).name, `<div class="grid">${field('Group in the side menu', p + '.category', 'select', { options: site().groups.map(g => [g.id, g.name]) })}${field('Shows under Dedicated Support', p + '.hasSupport', 'check')}${field('Shows under Accepts Arrangements', p + '.hasArrangement', 'check')}</div><h2>Category menu</h2><p class="note">${x.menu ? 'You chose these entries.' : 'Chosen by the words of the listing. Tick or untick one to decide yourself.'}</p>${site().menu.map(m => `<div class="ticks"><b>${esc(m.name)}</b>${m.items.map(t => `<label class="f check"><input type="checkbox" data-inmenu="${p}" value="${esc(t.id)}"${Details.under(x, t.id) ? ' checked' : ''}${x.id === t.id || x.category === t.id ? ' disabled' : ''}><span>${esc(t.name)}</span></label>`).join('')}</div>`).join('')}${x.menu ? btn('Choose by words again', 'menuoff|' + p) : ''}`, ['card', 0]))
      + step('Details window', camp ? x.services.length + ' solutions' : `${x.features.length} features, ${(x.slides || []).length} picture${(x.slides || []).length === 1 ? '' : 's'}`, camp ? `<div class="grid">${field('Milestones', p + '.milestones', 'num')}${field('Team size', p + '.team', 'num')}</div><h2>Included solutions</h2><div class="grid">${S.cat.services.map(s => `<label class="f check"><input type="checkbox" data-member="${i}" value="${s.id}"${x.services.includes(s.id) ? ' checked' : ''}><span>${esc(s.name)} ${money(s.price)}</span></label>`).join('')}</div>`
        : `<h2>Overview tab</h2><div class="grid">${field('Text', p + '.overview', 'long')}</div><h2>Features tab</h2><div class="grid">${field('Features, one per line', p + '.features', 'lines')}${field('What they receive, one per line', p + '.deliverables', 'lines', { hint: 'Shown in each example.' })}</div><h2>Gallery tab</h2><div class="grid">${field('Picture addresses, one per line', p + '.slides', 'lines')}${field('Main picture address', p + '.media', 'text', { wide: 1, hint: 'Shown on the card and at the top of the builder.' })}<label class="f"><span>Upload a picture</span><input type="file" accept="image/*" data-upload="${p}"><small class="hint">Up to 10 MB. It is added to the gallery.</small></label></div><h2>Examples tab</h2>${names(p + '.examples', [x.id, 'example'], 'Example')}`, ['window', 0])
      + (camp ? step('Bundles', (x.bundles || []).length + ' bundles', `<p class="note">Buyers can take one bundle or all of them. The window and both campaign builders show them.</p>${(x.bundles || []).map((b, n) => `<div class="sub"><div class="top"><b>${esc(b.name)}</b>${info(x.id, 'bundle', `${p}.bundles.${n}.name`)}${tools(p + '.bundles', n, x.bundles.length)}</div><div class="grid">${field('Name', `${p}.bundles.${n}.name`, 'text', { renames: x.id + '|bundle' })}${field('Price', `${p}.bundles.${n}.price`, 'num')}${field('What they get, one per line', `${p}.bundles.${n}.deliverables`, 'lines')}</div></div>`).join('')}${btn('+ Bundle', `add|${p}.bundles|` + JSON.stringify({ name: 'New bundle', price: 0, deliverables: [] }))}`, ['window', 0]) : '')
      + step('Demo gallery', ((S.cat.demos[x.id] || []).length || 'No') + ' own demos', demos(x.id), ['window', 0])
      + step('More sections in the window', ((x.sections || []).length || 'No') + ' own sections', sections(p + '.sections') + '<br><br>' + field('Leave out the sections every window has', p + '.noShared', 'check'), ['window', 0])
      + (camp ? step('Builder: focus, sector, timeline and budget', 'Shared', `<p class="note">Every campaign uses the same choices here.</p>${btn('Open the shared choices', 'go|shared')}`, ['builder', 1])
        : own('types', 'types', 'Select type', 1) + step('Builder 2: Choose industry', S.cat.industries.length + ' shared', '<p class="note">Open one to give it a window just for this listing.</p>' + chips(x.id, 'industries', 'cat.industries'), ['builder', 2]) + own('pages', 'pages', 'Select pages', 3) + own('featureOptions', 'features', 'Add features', 4))
      + step(camp ? 'Builder 3.1: Customize' : 'Builder 5: Customize details', varsInfo(x.id), ownVariables(x), ['builder', camp ? 'Vars' : 5])
      + step('Project page: questions for the buyer', x.brief ? x.brief.length + ' own questions' : camp ? 'From its solutions' : Details.own(x).length + ' standard questions', ownQuestions(x, p, camp), ['project', 0]);
  }
  const KIND = [['text', 'Short text'], ['long', 'Long text'], ['choice', 'One answer'], ['many', 'Several answers'], ['date', 'Date'], ['link', 'Link']];
  const questions = path => get(path).map((q, n, l) => { const f = `${path}.${n}`; return `<div class="sub"><div class="top"><b>${esc(q.label || 'New question')}</b>${tools(path, n, l.length)}</div><div class="grid">${field('Question', f + '.label', 'text', { wide: 1 })}${field('Kind', f + '.type', 'select', { options: KIND, redraw: 1 })}${field('Help under it', f + '.help')}${/choice|many/.test(q.type) ? field('Answers, one per line', f + '.options', 'lines') : ''}</div></div>`; }).join('') + btn('+ Question', `add|${path}|` + JSON.stringify({ key: '', label: '', type: 'text', help: '', options: [] }));
  // What buyers of this listing are asked on the project page, on top of the questions everyone gets.
  function ownQuestions(x, p, camp) {
    if (x.brief) return questions(p + '.brief') + ` ${btn(camp ? 'Ask the questions of each solution instead' : 'Use the standard questions', 'askoff|' + p)}`;
    if (camp) return `<p class="note">Buyers are asked the questions of each solution in this campaign: ${x.services.map(i => (S.cat.services.find(s => s.id === i) || {}).name).filter(Boolean).map(esc).join(', ')}.</p>${btn('Write one set for this campaign', 'askon|' + p)}`;
    return `<p class="note">These standard questions fit the name of the listing. Change them to write your own.</p><ul class="how">${Details.own(x).map(q => `<li>${esc(q.label)}</li>`).join('')}</ul>${btn('Change them', 'askon|' + p)}`;
  }
  // The words of the cards and the names of the builder steps. An empty field shows the normal word.
  const wordFields = kind => `<div class="grid">${Object.entries(Details.WORDS[kind]).map(([id, t]) => field(t, `cat.words.${kind}.${id}`, 'text', { placeholder: t })).join('')}</div>`;
  // Extra blocks at the end of a marketplace window.
  // The demo gallery of one listing or builder.
const demos = id => { const path = 'cat.demos.' + id; return '<p class="note">Shown in the window and above the first step of the builder. Empty shows the pictures of the listing and a live page of the platform.</p>' + (get(path) || []).map((d, n, l) => `<div class="sub"><div class="top"><b>${esc(d.title || 'New demo')}</b>${tools(path, n, l.length)}</div><div class="grid">${field('What it is', `${path}.${n}.type`, 'select', { options: Demo.TYPES })}${field('Title', `${path}.${n}.title`)}${d.type === 'html' ? field('HTML code', `${path}.${n}.code`, 'long', { hint: 'Runs in a closed frame. It cannot read the visitor’s account.' }) : field('Address', `${path}.${n}.url`, 'text', { wide: 1, hint: d.type === 'site' ? 'Some websites do not allow to be shown inside another page. Check it in the live view.' : d.type === 'video' ? 'YouTube, Vimeo or a video file' : '' })}${field('Text beside it', `${path}.${n}.text`, 'long')}${/^(image|scroll|video)$/.test(d.type) ? `<label class="f"><span>Upload a file</span><input type="file" accept="${d.type === 'video' ? 'video/mp4,video/webm' : 'image/*'}" data-upload="${path}.${n}" data-demo></label>` : ''}</div></div>`).join('') + btn('+ Demo', `add|${path}|` + JSON.stringify({ type: 'image', title: '', url: '', code: '', text: '' })); };
const sections = path => (get(path) || []).map((s, n, l) => `<div class="sub"><div class="top"><b>${esc(s.title || 'New section')}</b>${tools(path, n, l.length)}</div><div class="grid">${field('Title', `${path}.${n}.title`)}${field('Text', `${path}.${n}.text`, 'long')}${field('List, one per line', `${path}.${n}.items`, 'lines')}</div></div>`).join('') + btn('+ Section', `add|${path}|` + JSON.stringify({ title: '', text: '', items: [] }));
  function dataEditor(i) {
    const x = S.cat.data.products[i], p = 'cat.data.products.' + i, keys = [['', 'None'], ...x.fields.map(f => [f.key, f.label])]; stepNo = 0;
    return head(x.name, btn('← All', 'back') + btn('Test it', 'testdata|' + i) + btn('Delete', `drop|cat.data.products|${i}|back`))
      + step('Basics', x.id || 'New', `<div class="grid">${field('Name buyers see', p + '.name')}${field('Icon', p + '.icon')}${field('Group', p + '.group')}${field('One result is called', p + '.unit')}${field('For sale', p + '.active', 'check')}${field('About', p + '.about', 'long')}</div>`)
      + step('Price and size', x.pricePer == null ? 'Quote' : money(x.pricePer), `<div class="grid">${field('Price per result', p + '.pricePer', 'maybe', { hint: 'Leave empty to ask for a quote.' })}${field('Your cost per result', p + '.cost', 'num', { hint: 'Only you see this.' })}${field('Fewest', p + '.min', 'num')}${field('Most', p + '.max', 'num')}${field('Field that limits the results', p + '.limitKey', 'select', { options: keys })}${field('Field that counts the searches', p + '.countKey', 'select', { options: keys })}</div>`)
      + step('Questions for the buyer', x.fields.length + ' fields', `<p class="note">Shown fields are always asked. The others sit under More options.</p>` + rows(p + '.fields', [['label', 'Question'], ['help', 'Help'], ['type', 'Kind', 'select', { options: ['text', 'number', 'select', 'toggle', 'list', 'urls', 'lines'] }], ['required', 'Required', 'check'], ['visible', 'Shown', 'check']], { key: '', label: '', help: '', type: 'text' }, 'Field'))
      + step('Source', x.actor, `<div class="grid">${field('Apify actor', p + '.actor')}</div>`);
  }

  // ---- the real site next to the fields; it follows the draft while you type ----
  const PLACES = { card: 'Card', window: 'Details window', builder: 'Builder', project: 'Project page' };
  let ready = false;
  window.CSPreview = () => { ready = true; live(true); };
  function live(fresh) {
    const listed = S.at != null && /^(solutions|campaigns)$/.test(S.page), on = listed || S.page === 'site' || S.page === 'brief', key = S.page === 'campaigns' ? 'campaigns' : 'services';
    document.body.classList.toggle('live', on); if (!on) { document.body.classList.remove('peek'); return; }
    if (!$('liveFrame')) $('live').innerHTML = '<div class="places" id="places"></div><iframe id="liveFrame" src="./?preview" title="Live view of the site"></iframe>';
    $('places').innerHTML = (listed ? Object.entries(PLACES).map(([k, t]) => `<button type="button" data-do="show|${k}"${S.show[0] === k ? ' aria-current="true"' : ''}>${t}</button>`).join('') : '<b>Live view</b>') + '<button type="button" class="shut" data-do="peek" aria-label="Close the live view">' + Icon('close') + '</button>';
    clearTimeout(live.t); live.t = setTimeout(() => { const f = $('liveFrame'); if (f && ready) f.contentWindow.postMessage({ preview: key === 'services' ? 'service' : 'campaign', id: listed ? S.cat[key][S.at].id : '', show: listed ? S.show[0] : S.page === 'site' ? 'page' : 'project', step: S.show[1] === '0' ? 0 : S.show[1], fresh: !!fresh, catalog: copy(S.cat) }, location.origin); }, 250);
  }

  // ---- drawing ----
  const MENU = [[0, 'overview', 'home', 'Overview'], ['Catalog', 'solutions', 'box', 'Solutions'], [0, 'campaigns', 'target', 'Campaigns'], [0, 'shared', 'list', 'Shared options'], [0, 'site', 'palette', 'Marketplace page'], [0, 'brief', 'edit', 'Project questions'], [0, 'agents', 'bot', 'Agents'], [0, 'data', 'chart', 'Data pulls'], [0, 'os', 'spark', 'Business OS'], [0, 'sync', 'table', 'Airtable, Sheets'],
    ['Work', 'orders', 'bag', 'Orders'], [0, 'calendar', 'clock', 'Calendar'], [0, 'inbox', 'chat', 'Inbox'], [0, 'people', 'users', 'People'], [0, 'files', 'folder', 'Files'], [0, 'links', 'link', 'Resale links'], ['Numbers', 'reports', 'chart', 'Reports'], [0, 'crew', 'flow', 'OS customers'], [0, 'activity', 'eye', 'Activity'], ['Setup', 'accounts', 'plug', 'Accounts'], [0, 'settings', 'settings', 'Settings']];
  // What a page asks the server for when it opens.
  const LOAD = { overview: async () => Object.assign(S, await api('adminOverview')), accounts: async () => { const r = await api('accountChecks'); Object.assign(S, { checks: r.checks, accounts: r.accounts, checkedAt: r.at }); }, orders: async () => Object.assign(S, await api('adminOrders')), inbox: async () => Object.assign(S, await api('adminInbox')), people: async () => Object.assign(S, await api('adminUsers')), os: async () => { S.osPages = (await api('osPages')).pages; }, links: async () => Object.assign(S, await api('adminQuotes')) };
  // Changes of the page glide, unless the person asked their computer for less motion.
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  async function smooth(fn) { if (still.matches || document.hidden || !document.startViewTransition) return fn(); const t = document.startViewTransition(fn); t.finished.catch(() => {}); t.ready.catch(() => {}); await t.updateCallbackDone; }
  function count() { if (still.matches || document.hidden) return; const l = [...main.querySelectorAll('[data-n]')].map(e => [e, e.textContent, Number(e.dataset.n), e.dataset.m]), t0 = performance.now(); (function tick(t) { const k = Math.min(1, Math.max(0, (t - t0) / 700)), e = 1 - (1 - k) ** 3; l.forEach(([el, end, n, m]) => { el.textContent = k === 1 ? end : m ? money(Math.round(n * e)) : Math.round(n * e).toLocaleString('en-US'); }); if (k < 1) requestAnimationFrame(tick); })(t0); }
  function draw() {
    const waiting = S.inbox.filter(m => m.status === 'new').length, broken = Object.values(S.checks).filter(c => !c.ok).length; drawing = Date.now();
    $('nav').innerHTML = '<strong>CRYPTICSAVANTS<small>Admin</small></strong><button type="button" class="seek" data-do="seek">' + Icon('search') + 'Search<kbd>Ctrl K</kbd></button>' + MENU.map(([group, page, icon, name]) => (group ? `<h6>${group}</h6>` : '') + `<button data-do="go|${page}"${page === S.page ? ' aria-current="page"' : ''}>${page === S.page ? '<i class="pill"></i>' : ''}${Icon(icon)}${name}${page === 'inbox' && waiting ? `<span>${waiting}</span>` : page === 'accounts' && broken ? `<span>${broken}</span>` : ''}</button>`).join('') + '<h6>Site</h6><a href="./">' + Icon('globe') + 'Open the site</a><button data-do="logout">' + Icon('back') + 'Log out</button>' + Theme.button(); Theme.paint();
    main.innerHTML = pages[S.page](); bar(); live();
  }
  const bar = () => { $('bar').hidden = !dirty(); };
  function took(r) { S.cat = copy(r.catalog); S.cat.details = S.cat.details || {}; S.cat.sections = S.cat.sections || []; S.cat.demos = S.cat.demos || {}; S.cat.data.packs = S.cat.data.packs || copy(Pricing.packs(S.cat)); S.cat.data.godz = S.cat.data.godz || copy(Pricing.godzPacks(S.cat)); S.cat.os.playbooks = (S.cat.os.playbooks || []).map(b => ({ price: 0, tasks: [], notes: [], routines: [], sops: [], agents: [], apps: [], ...b })); S.cat.site = S.cat.site || copy(Details.site({})); S.cat.site.landing = S.cat.site.landing || copy(Details.site({}).landing); S.cat.brief = S.cat.brief || copy(Details.brief({})); S.cat.words = { card: {}, solution: {}, campaign: {}, ...S.cat.words }; [S.cat.defaultVariables, ...Object.values(S.cat.variables)].forEach(objects); S.live = JSON.stringify(S.cat); S.version = r.version; S.canUndo = r.canUndo; S.set = r.settings; S.secrets = r.secrets; S.accounts = r.accounts; S.syncLog = r.syncLog; }
  async function go(page) {
    S.page = page; S.at = null; S.filter = S.status = ''; S.show = ['card', 0]; open.clear(); open.add('1'); if (location.hash.slice(1) !== page) history[location.hash ? 'pushState' : 'replaceState'](null, '', '#' + page); await smooth(() => { draw(); scrollTo(0, 0); document.querySelector('nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
    if (LOAD[page]) { await LOAD[page](); if (S.page === page) { draw(); count(); } }
  }
  // New entries get their ids and keys here, so nobody has to think about them.
  function tidy() {
    const c = S.cat;
    const used = new Set(c.site.menu.flatMap(m => m.items.map(i => i.id)).filter(Boolean)), fresh = (from, seen) => { const b = slug(from) || 'x'; let id = b, n = 2; while (seen.has(id)) id = b + '-' + n++; seen.add(id); return id; };
    c.site.menu.forEach(m => m.items.forEach(i => { i.id = i.id || fresh(i.name, used); })); const groups = new Set(c.site.groups.map(g => g.id)); c.site.groups.forEach(g => { g.id = g.id || fresh(g.name, groups); });
    const asked = new Set(c.brief.flatMap(s => s.fields.map(f => f.key)).filter(Boolean)); const keyed = (l, seen) => l.forEach(f => { f.key = f.key || 'q' + fresh(f.label, seen).replace(/-/g, '_').slice(0, 34); }); c.brief.forEach(s => keyed(s.fields, asked));
    [...c.services, ...c.campaigns].forEach(x => { if (x.brief) keyed(x.brief, new Set(x.brief.map(f => f.key).filter(Boolean))); });
    c.industries = c.industries.filter(Boolean); c.cb.departments = c.cb.departments.filter(Boolean); c.cb.sectors = c.cb.sectors.filter(Boolean); c.agents.tones = c.agents.tones.filter(Boolean); c.services.forEach(s => { s.examples = s.examples.filter(Boolean); });
    for (const k in c.details) if (!Details.filled(c.details[k])) delete c.details[k];
    const name = (list, key, from, sep = '-') => { const seen = {}; list.forEach(x => { let id = x[key] || slug(x[from]).replace(/-/g, sep) || 'x', n = 2; const base = id; while (seen[id]) id = base + sep + n++; seen[id] = 1; x[key] = id; }); };
    [c.types, c.pages, c.features, c.cb.focus, c.cb.timeline, c.cb.budget, ...c.services.flatMap(s => [s.types, s.pages, s.featureOptions].filter(Boolean))].forEach(l => name(l, 'value', 'name'));
    name(c.agents.roles, 'id', 'name'); name(c.data.products, 'id', 'name'); name(c.os.plans, 'id', 'name'); name(c.os.playbooks, 'id', 'name'); name(c.os.apps, 'id', 'name'); c.data.products.forEach(p => name(p.fields, 'key', 'label', '_'));
    for (const [id, set] of [['*', c.defaultVariables], ...Object.entries(c.variables)]) {
      const at = id === '*' ? 'the shared set' : ([...c.services, ...c.campaigns].find(x => x.id === id) || { name: id }).name, bad = t => { throw new Error(`Variables of ${at}: ${t}`); };
      name(set.vars, 'id', 'label', '_');
      set.modes.forEach(m => { if (!Pricing.opt(m).name) bad('a variation has no name.'); });
      set.vars.forEach(v => {
        if (!v.label) bad('a variable has no label.'); if (v.id === 'mode') v.id = 'mode_2';
        if (v.type === 'number') { delete v.options; if (!(v.min <= v.default && v.default <= v.max)) bad(`"${v.label}" must start between its lowest and highest number.`); }
        else { const names = (v.options || []).map(o => Pricing.opt(o).name); if (!names.length || names.some(n => !n)) bad(`"${v.label}" needs a name for every choice.`); if (!names.includes(v.default)) v.default = names[0]; ['min', 'max', 'priceEach'].forEach(k => delete v[k]); }
      });
    }
  }

  // ---- small windows ----
  function show(html, onOk, ok = 'Save', cls = '') {
    box.className = cls;
    box.innerHTML = `<form method="dialog">${html}<p class="hint" role="alert"></p><div class="foot"><button type="button" class="btn" data-close>Close</button>${onOk ? `<button class="btn main">${ok}</button>` : ''}</div></form>`;
    box.querySelector('[data-close]').onclick = () => box.close();
    box.querySelector('form').onsubmit = async e => { e.preventDefault(); if (!onOk) return; const b = e.submitter; if (b) b.disabled = true; try { if (await onOk(Object.fromEntries(new FormData(e.target)), e.target) !== false) box.close(); } catch (x) { box.querySelector('[role=alert]').textContent = x.message; } finally { if (b) b.disabled = false; } };
    if (!box.open) box.showModal(); box.scrollTop = 0;
  }
  const kv = o => `<dl class="kv">${Object.entries(o).filter(([, v]) => v !== '' && v != null && !(Array.isArray(v) && !v.length)).map(([k, v]) => `<dt>${esc(k.replace(/([A-Z])/g, ' $1').toLowerCase())}</dt><dd>${typeof v === 'object' ? (Array.isArray(v) && v.every(x => typeof x !== 'object') ? esc(v.join(', ')) : (Array.isArray(v) ? v : [v]).map(kv).join('')) : esc(v)}</dd>`).join('')}</dl>`;
  const pick = (name, list, v, label) => `<select name="${name}" aria-label="${esc(label)}">${list.map(x => [].concat(x)).map(([a, b = a]) => `<option value="${esc(a)}"${a === v ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
  function save(name, body, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }

  function linked(k, r) { S.secrets[k] = r.set; S.accounts[k] = r.label; if (r.set) S.checks[k] = { ok: true, note: '' }; else delete S.checks[k]; draw(); say(ACCOUNTS[k][0] + (r.set ? ' is connected' : ' is disconnected')); }
  let gsi; const googleReady = () => gsi = gsi || new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok; s.onerror = () => { gsi = null; no(new Error('Google did not load. Check your internet or ad blocker.')); }; document.head.append(s); });
  const words = t => t.split('\n').map(x => x.trim()).filter(Boolean);
  const acts = {
    detail(at, group, path) {
      const row = get(/\.name$/.test(path) ? path.replace(/\.name$/, '') : path) || {}, name = nameAt(path), title = row.label || name;
      if (!name) return say('Give it a name first.', true);
      const key = Details.key(at, group, name), d = found(at, group, name) || {}, own = at && d.from === 'own', shared = at && Details.filled(S.cat.details[Details.key('', group, name)]), x = at && [...S.cat.services, ...S.cat.campaigns].find(s => s.id === at);
      const isPrice = typeof row.price === 'number';
      show(`<h1>${esc(title)}</h1><p class="note">${x ? `Only in ${esc(x.name)}. ${own ? 'It has its own text.' : shared ? 'It shows the shared text now. When you save, this listing gets its own.' : ''}` : 'Shared: every listing without its own text shows this.'}</p>
        <div class="split"><div class="stack"><label class="f"><span>Text</span><textarea name="text" rows="5">${esc(d.text || '')}</textarea></label><label class="f"><span>What is included, one per line</span><textarea name="items">${esc((d.items || []).join('\n'))}</textarea></label><label class="f"><span>Good for, one per line</span><textarea name="best">${esc((d.best || []).join('\n'))}</textarea></label><label class="f"><span>Picture address</span><input name="image" value="${esc(d.image || '')}" placeholder="${row.image ? 'Empty uses the picture of the choice' : 'https://...'}"></label><label class="f"><span>Or upload a picture, up to 10 MB</span><input type="file" accept="image/*" id="detailFile"></label>${own && shared ? '<button type="button" class="btn small" id="toShared">Use the shared text again</button>' : ''}</div>
        <div><span class="hint">What people see</span><div class="preview"><h3>${esc(title)}</h3><div id="detailShow"></div></div></div></div>`,
      f => { const n = { text: f.text.trim(), items: words(f.items), best: words(f.best), image: f.image.trim() }; if (n.image && !/^https?:\/\//.test(n.image)) throw new Error('The picture address must start with https://'); if (Details.filled(n)) S.cat.details[key] = n; else delete S.cat.details[key]; draw(); say('Saved in your draft. Publish to put it on the site.'); }, 'Save', 'wide');
      const form = box.querySelector('form'), paint = () => { $('detailShow').innerHTML = Details.html({ text: form.text.value, items: words(form.items.value), best: words(form.best.value), image: form.image.value.trim() }, { image: row.image, price: isPrice ? (row.price ? (row.price > 0 ? '+' : '') + money(row.price) : 'Included') : '' }) || ''; };
      form.addEventListener('input', paint); paint();
      $('detailFile').onchange = run(async e => { if (!e.target.files[0]) return; form.image.value = (await Platform.upload(e.target.files[0], { public: 1 })).url; paint(); });
      if ($('toShared')) $('toShared').onclick = () => { delete S.cat.details[key]; box.close(); draw(); };
    },
    show(place) { S.show = [place, 0]; live(true); },
    peek() { document.body.classList.toggle('peek'); },
    askon(p) { const x = get(p); x.brief = copy(x.services ? [] : Details.own(x)); draw(); }, askoff(p) { delete get(p).brief; draw(); },
    menuoff(p) { delete get(p).menu; draw(); },
        go, back() { S.at = null; draw(); }, open(i) { S.at = +i; open.clear(); open.add('1'); draw(); scrollTo(0, 0); },
    add(path, ...json) { if (!get(path)) put(path, []); get(path).push(JSON.parse(json.join('|'))); draw(); },
    addvar(path) { get(path + '.vars').push({ id: '', label: '', type: 'number', min: 1, max: 10, default: 1 }); draw(); },
    drop(path, i, back) { get(path).splice(+i, 1); if (back) S.at = null; draw(); },
    move(path, i, by) { const l = get(path), a = +i, b = a + +by; if (!l[b]) return; [l[a], l[b]] = [l[b], l[a]]; if (S.at === a && /^cat\.(services|campaigns)$/.test(path)) S.at = b; draw(); },
    varson(id) { S.cat.variables[id] = S.cat.campaigns.some(c => c.id === id) ? { modes: [], vars: [] } : copy(S.cat.defaultVariables); draw(); },
    varsoff(id) { delete S.cat.variables[id]; draw(); },
    ownon(p, k, shared) { get(p)[k] = copy(S.cat[shared]); draw(); }, ownoff(p, k) { delete get(p)[k]; draw(); },
    new(key) {
      show(`<h1>New ${key === 'services' ? 'solution' : 'campaign'}</h1><br><label class="f"><span>Name</span><input name="name" required></label>`, d => {
        const id = slug(d.name); if (!id) throw new Error('Use letters or numbers in the name.'); if ([...S.cat.services, ...S.cat.campaigns].some(x => x.id === id)) throw new Error('A listing with this name exists.');
        const gradient = 'linear-gradient(135deg,#ff0033,#990033)';
        S.cat[key].push(key === 'services' ? { id, name: d.name, subtitle: '', category: 'web', price: 0, badge: '', popular: false, gradient, description: '', growthType: '', timeline: '2-4', hasSupport: true, hasArrangement: true, mediaType: 'image', overview: '', features: [], examples: [], deliverables: [], media: '', slides: [] } : { id, name: d.name, description: '', services: [], total: 0, timeline: '4-6', growthType: '', team: 1, milestones: 3, popular: false, gradient, bundles: [] });
        acts.open(S.cat[key].length - 1);
      }, 'Create');
    },
    copy(key, i) { const x = copy(S.cat[key][i]), old = x.id; let n = 2; while ([...S.cat.services, ...S.cat.campaigns].some(y => y.id === old + '-' + n)) n++; x.id = old + '-' + n; x.name += ' ' + n; if (S.cat.variables[old]) S.cat.variables[x.id] = copy(S.cat.variables[old]); for (const k of Object.keys(S.cat.details)) if (k.startsWith(old + '__')) S.cat.details[x.id + k.slice(old.length)] = copy(S.cat.details[k]); S.cat[key].push(x); acts.open(S.cat[key].length - 1); },
    kill(key, i) {
      const x = S.cat[key][i], used = key === 'services' ? S.cat.campaigns.filter(c => c.services.includes(x.id)) : [];
      if (used.length) return say(`Take it out of ${used.map(c => c.name).join(', ')} first.`, true);
      show(`<h1>Delete ${esc(x.name)}?</h1><p class="note">It leaves the site when you publish. Orders that contain it stay.</p>`, () => { S.cat[key].splice(+i, 1); delete S.cat.variables[x.id]; for (const k of Object.keys(S.cat.details)) if (k.startsWith(x.id + '__')) delete S.cat.details[k]; S.at = null; draw(); }, 'Delete');
    },
    discard() { S.cat = JSON.parse(S.live); S.at = null; draw(); },
    async publish() { tidy(); const at = S.at; took(await api('saveCatalog', { catalog: S.cat, version: S.version })); S.at = at; draw(); say('Published. The site shows it now.'); },
    undo() { if (dirty()) return say('Publish or discard your changes first.', true); show('<h1>Go back to the version before your last publish?</h1><p class="note">You can switch forward again the same way.</p>', async () => { took(await api('undoCatalog')); draw(); }, 'Go back'); },
    async saveset() { S.set = (await api('saveSettings', { settings: S.set })).settings; draw(); say('Saved'); },
    async check(file) {
      if (dirty()) return say('Publish or discard your changes first.', true); if (!file) await acts.saveset();
      const r = await api('syncCheck', { file });
      if (!r.changes.length) return say('No differences. The site already matches.');
      show(`<h1>${r.changes.length} changes</h1><ul style="margin:12px 0 0 18px">${r.changes.map(c => `<li>${esc(c)}</li>`).join('')}</ul>`, async () => { took(await api('syncApply', { file })); draw(); say('The site now matches your table.'); }, 'Put on the site');
    },
    push() { if (dirty()) return say('Publish or discard your changes first.', true); show('<h1>Send the live catalog to Airtable?</h1><p class="note">This replaces the rows in the five catalog tables of that base. Other tables are not touched.</p>', async () => { await acts.saveset(); const r = await api('airtablePush'); say(r.rows + ' rows sent to Airtable.'); }, 'Send'); },
    async export() { const r = await api('sheetExport'); save('catalog.xlsx', Uint8Array.from(atob(r.file), c => c.charCodeAt(0)), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); },
    packapp(i, id) { const l = S.cat.os.playbooks[i].apps, n = l.indexOf(id); if (n < 0) l.push(id); else l.splice(n, 1); draw(); },
    async pageblock(id, on) { S.osPages = (await api('osPageBlock', { id, blocked: !!on })).pages; draw(); say(on ? 'The page is offline' : 'The owner can publish it again'); },
    osgive(id) { const u = S.users.find(x => x.id === id), l = S.cat.os.plans.filter(p => p.price > 0); show(`<h1>Give ${esc(u.name)} a plan</h1><br><div class="grid"><label class="f"><span>Plan</span>${pick('plan', l.map(p => [p.id, p.name]), '', 'Plan')}</label><label class="f"><span>Months</span><input name="months" type="number" min="1" max="24" value="1" required></label></div><p class="hint">Free of charge. If they already have an equal or larger plan, this starts when that one ends.</p>`, async d => { S.users = (await api('osGive', { id, ...d })).users; draw(); say('Plan given'); }, 'Give plan'); },
    contact() { show(`<h1>Contact email</h1><p class="note">Visitors see this address. Orders and messages go there too.</p><label class="f"><span>Email</span><input name="email" type="email" required value="${esc(S.set.email)}"></label>`, async d => { S.set = (await api('saveSettings', { settings: { ...S.set, email: d.email.trim() } })).settings; draw(); say('The site uses ' + S.set.email + ' now'); }); },
    connect(k) {
    if (k === 'godz' && !S.secrets.godz) return show('<h1>Automation Godz</h1><p class="note">Use the owner login you made at automationgodz.crypticsavants.workers.dev. It is tested first and then stored on the server. People who buy credit get their own account there by themselves.</p><div class="grid"><label class="f"><span>Email</span><input name="email" type="email" autocomplete="off" required></label><label class="f"><span>Password</span><input name="password" type="password" autocomplete="new-password" required></label></div>', async d => { linked('godz', await api('setSecret', { name: 'godz', value: d.email.trim() + '|' + d.password })); }, 'Connect');
      const [title, , , , label, url, steps] = ACCOUNTS[k], on = S.secrets[k], off = on ? btn('Disconnect', 'unlink|' + k) : '';
      if (k === 'ses') return amazon();
      if (k === 'zoom') return show(`<h1>Zoom</h1><p class="note">${on ? 'Connected' + (S.accounts.zoom ? ': ' + esc(S.accounts.zoom) : '') + '. Fill in all fields to replace it.' : 'Zoom asks for a small app of your own. You make it once, in about five minutes. The keys are tested with Zoom first and then stored on the server.'}</p>
        <ol class="how"><li>Open Zoom, choose Develop, Build App, then Server-to-Server OAuth App, and give it a name.</li><li>Under Scopes, add: meeting:write:meeting:admin, meeting:update:meeting:admin, meeting:delete:meeting:admin, user:read:user:admin. For notes and recordings also meeting:read:summary:admin and cloud_recording:read:list_recording_files:admin.</li><li>Under Activation, activate the app.</li><li>Copy the three values from App Credentials and paste them here.</li></ol><p class="tools"><a class="btn small" href="https://marketplace.zoom.us/develop/create" target="_blank" rel="noopener">Open Zoom</a></p>
        <div class="grid"><label class="f"><span>Account ID</span><input name="account" autocomplete="off" required></label><label class="f"><span>Client ID</span><input name="id" autocomplete="off" required></label><label class="f"><span>Client secret</span><input name="secret" type="password" autocomplete="off" required></label><label class="f"><span>Secret token (optional)</span><input name="hook" type="password" autocomplete="off"><small class="hint">Only for live attendance in the Meetings pages. In your Zoom app, open Feature, add an event subscription with this address: ${esc(HOOK.replace(/[\w-]+$/, 'zoom-webhook'))}</small></label></div>${off ? `<p class="tools">${off}</p>` : ''}`,
        async d => { linked('zoom', await api('setSecret', { name: 'zoom', value: [d.account, d.id, d.secret, d.hook].map(x => x.trim()).join('|') })); }, on ? 'Replace' : 'Connect');
      if (!GOOGLE[k]) return show(`<h1>${title}</h1><p class="note">${on ? 'Connected' + (S.accounts[k] ? ': ' + esc(S.accounts[k]) : '') + '. Paste a new one to replace it.' : 'The key is tested first and then stored on the server.'}</p><ol class="how">${steps.map(t => `<li>${esc(t)}</li>`).join('')}</ol><p class="tools"><a class="btn small" href="${url}" target="_blank" rel="noopener">Open ${k === 'n8n' ? 'the n8n guide' : title}</a></p><label class="f"><span>${label}</span><input name="value" type="password" autocomplete="off" required></label>${off ? `<p class="tools">${off}</p>` : ''}`, async d => { linked(k, await api('setSecret', { name: k, value: d.value })); }, on ? 'Replace' : 'Connect');
      if (on) return show(`<h1>${title}</h1><p class="note">${k === 'gmail' ? 'Emails go out from' : 'Booked calls go into the calendar of'} ${esc(S.accounts[k])}.</p><p class="tools">${k === 'gmail' ? btn('Send a test to ' + esc(S.set.email), 'mailtest') : ''} ${btn('Use another account', 'google|' + k)} ${off}</p>`);
      const at = !S.set.googleClientId ? 0 : !S.secrets.google ? 1 : 2, path = `<h1>${title}</h1><ol class="path">${['Google login is set up', 'Client secret is saved', GOOGLE[k][2]].map((t, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"${i === at ? ' aria-current="step"' : ''}>${i < at ? Icon('check') : `<i>${i + 1}</i>`}${t}</li>`).join('')}</ol>`;
      if (!at) return show(path + `<p class="note">Fill in the Google client ID under Settings, Google login. Then come back here.</p><p class="tools">${btn('Open Settings', 'tosettings', 'main')}</p>`);
      if (at === 1) return show(path + `<p class="note">Open your web client at Google, choose Add secret, copy it and paste it here. You do this once.</p><label class="f"><span>Client secret</span><input name="value" type="password" autocomplete="off" required></label><p class="tools"><a class="btn small" href="https://console.cloud.google.com/auth/clients/${esc(S.set.googleClientId)}" target="_blank" rel="noopener">Open Google to copy it</a></p>`, async d => { S.secrets.google = (await api('setSecret', { name: 'google', value: d.value })).set; setTimeout(() => acts.connect(k)); }, 'Next');
      show(path + `<p class="note">Log in with the Google account that ${GOOGLE[k][1]}${k === 'gcal' ? ' Switch on the Google Calendar API in your Google project first, or Google refuses.' : ''}</p><ol class="how"><li>Choose your account.</li><li>Google shows a red warning that it has not verified this app. That is your own app. Choose Advanced if you see it, then "Go to ${esc(location.hostname.split('.').slice(-3).join('.'))}".</li><li>Tick every box and choose Continue.</li></ol><p class="tools">${btn('Continue with Google', 'google|' + k, 'main')} ${k === 'gcal' ? '<a class="btn small" href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com" target="_blank" rel="noopener">Open the Calendar API</a>' : ''} ${btn('Change client secret', 'newsecret|' + k)}</p>`);
      googleReady().catch(e => say(e.message, true)); // loaded early, so the click can open the window
    },
    ses() { amazon(); }, seskey() { sesKey(); }, sessender() { sesSender(); },
    tosettings() { box.close(); go('settings'); },
    newsecret(k) { S.secrets.google = false; acts.connect(k || 'gmail'); },
    async google(k = 'gmail') {
      await googleReady();
      window.google.accounts.oauth2.initCodeClient({ client_id: S.set.googleClientId, scope: 'openid email https://www.googleapis.com/auth/' + GOOGLE[k][0], ux_mode: 'popup', select_account: true,
        callback: run(async r => { if (r.error) return say('Google login was cancelled.', true); linked(k, await api(k + 'Connect', { code: r.code })); box.close(); }), error_callback: e => say(e.type === 'popup_failed_to_open' ? 'Your browser blocked the Google window. Allow pop-ups for this site.' : 'The Google window closed before the last step. Nothing was connected. Follow the three steps and try again.', true) }).requestCode();
    },
    async unlink(k) { linked(k, GOOGLE[k] ? await api(k + 'Drop') : await api('setSecret', { name: k, value: '' })); box.close(); },
    async mailtest() { const r = await api('mailTest'); box.close(); say('Test email sent to ' + r.to); },
    async logout() { await Platform.signOut(); location.reload(); },

    order(i) {
      const o = S.orders[i], files = S.files.filter(f => f.order_ref === o.ref), runs = S.runs.filter(r => r.order_ref === o.ref);
      show(`<h1>${esc(o.ref)}</h1><p class="note">${money(o.total)} • ${esc(o.method)} • ${day(o.created)}</p>${kv(o.customer)}${Object.keys(o.project).length ? `<h2>Their project</h2><div class="cs-details">${Details.answersHtml(S.cat, o.project)}</div>` : '<p class="note">They skipped the project questions.</p>'}
        ${(o.share || []).map(s => `<p class="note">Partner ${esc(s.partner)} earns ${money(s.take)}.</p>`).join('')}<h2>What they ordered</h2>${o.items.map((x, n) => `<details class="sub"><summary>${esc(x.name)} ${x.qty > 1 ? '×' + x.qty : ''} ${money(x.price)}</summary><p class="hint">${esc(x.desc)}</p>${kv(o.lines[n] || {})}</details>`).join('')}
        <h2>Status</h2>${pick('status', Object.entries(STATUS), o.status, 'Order status')}<p class="hint">Set Paid, In progress or Delivered only after the money arrived. Each one starts its data pulls.</p>
        <div class="grid"><label class="f"><span>Who looks after it</span>${pick('owner', [['', 'Nobody yet'], ...S.team.map(t => [t.id, t.name])], o.owner || '', 'Who looks after it')}</label><label class="f"><span>Finish until</span><input type="date" name="due" value="${esc(o.due || '')}"></label></div><p class="tools">${btn('Copy the link for the client', 'copy|' + S.set.siteUrl + '?order=' + o.ref + '&t=' + o.token)}</p>
        <h2>Steps the client sees</h2><div id="steps">${o.milestones.map(stepRow).join('')}</div><button type="button" class="btn small" id="moreSteps">+ Step</button><p class="hint">In review asks the client to approve.</p>
        <h2>Note for the client</h2><textarea name="note" aria-label="Note for the client">${esc(o.note)}</textarea>
        <h2>Files</h2>${files.map(f => `<div class="item"><div><b>${esc(f.name)}</b><small>${f.from_team ? 'From us' : 'From the client'}</small></div><button type="button" class="btn small" data-file="${f.id}">Open</button></div>`).join('')}<label class="f"><span>Deliver files${o.user_id ? '' : ' (this buyer has no account, so send them by email instead)'}</span><input type="file" multiple id="deliver"${o.user_id ? '' : ' disabled'}></label>${runs.length ? `<p class="hint">${runs.length} data pull(s): ${runs.map(r => esc(r.status)).join(', ')}</p>` : ''}`,
      async (d, form) => {
        const milestones = [...form.querySelectorAll('.stepRow')].map(r => ({ name: r.children[0].value, status: r.children[1].value, note: r.children[2].value })).filter(m => m.name.trim());
        for (const f of $('deliver').files) await Platform.upload(f, { order: o.ref, folder: 'Order ' + o.ref });
        Object.assign(S, await api('orderUpdate', { ref: o.ref, status: d.status, note: d.note, owner: d.owner, due: d.due, milestones, seen: o.updated })); draw(); say('Order updated');
      });
      $('moreSteps').onclick = () => $('steps').insertAdjacentHTML('beforeend', stepRow({ name: '', status: 'queued', note: '' }));
      box.querySelectorAll('[data-file]').forEach(b => { b.onclick = run(async () => window.open((await api('fileUrl', { id: b.dataset.file })).url, '_blank', 'noopener')); });
    },
    mail(id) {
      const m = S.inbox.find(x => x.id === id), { teamNotes, link, recording, meeting, ...d } = m.data, call = m.kind === 'booking';
      show(`<h1>${esc(m.name || m.email)}</h1><p class="note">${esc(m.kind)} • ${esc(m.email)} • ${day(m.created)}</p>${kv(d)}${m.replies.map(r => `<div class="talk ${r.from}"><small class="hint">${r.from === 'team' ? 'Us' : 'Client'}, ${day(r.at)}</small>\n${esc(r.text)}</div>`).join('')}
        <h2>Reply</h2><textarea name="text" aria-label="Reply"></textarea><p class="hint">${m.user_id ? 'Shows in their account' : 'This person has no account'}${S.secrets.resend || S.secrets.gmail ? ' and goes out by email.' : m.user_id ? '. Email is off.' : ' and email is off, so write to them yourself.'}</p>
        <h2>Status</h2>${pick('status', (call ? ['confirmed', 'done', 'cancelled'] : ['new', 'answered', 'closed']).map(x => [x]), m.status, 'Status')}
        ${call ? `<h2>Call</h2><div class="grid"><label class="f"><span>Meeting link</span><input name="link" type="url" value="${esc(link || '')}"></label><div class="wide"><p class="tools">${link ? `<a class="btn small" href="${esc(link)}" target="_blank" rel="noopener">Open the call</a>` : ''}${btn(link ? 'Make a new link' : 'Make the link', 'calllink|' + id)}${/^zoom:/.test(meeting || '') ? btn('Get notes from Zoom', 'callnotes|' + id) : ''}</p></div><label class="f"><span>Recording link</span><input name="recording" type="url" value="${esc(recording || '')}"></label><label class="f wide"><span>Notes the client can read</span><textarea name="notes">${esc(teamNotes || '')}</textarea></label></div>` : ''}`,
      async f => { const r = await api('inboxUpdate', { id, ...f, status: !call && f.text && f.status === m.status ? '' : f.status }); S.inbox = r.inbox; draw(); say(f.text ? (r.mailed ? 'Reply sent by email' : 'Reply saved') : 'Saved'); });
    },
    async calllink(id) { const r = await api('callLink', { id }); S.inbox = r.inbox; draw(); const f = box.querySelector('[name=link]'); if (f) f.value = r.link; say('The link is ready. The client sees it in their account.'); },
    async callnotes(id) { const r = await api('callNotes', { id }), f = n => box.querySelector(`[name=${n}]`); f('notes').value = r.notes; if (r.recording) f('recording').value = r.recording; say('Read the notes, then save. The client can read them after that.'); },
    async resetlink(id) { const r = await api('userReset', { id }), url = new URL('./#reset=' + r.token, location.href).href; show(`<h1>Password link</h1><p class="note">Works once, for 24 hours. Anyone with it can enter this account, so send it only to that person.</p><input readonly value="${esc(url)}" aria-label="Password link" onfocus="this.select()">`); },
    async closelink(token) { await api('closeQuote', { token }); Object.assign(S, await api('adminQuotes')); draw(); },
    ordercsv() { save('orders.csv', '\ufeff' + [['Order', 'Date', 'Status', 'Name', 'Email', 'Company', 'Items', 'Total', 'Paid with'], ...S.orders.map(o => [o.ref, o.created, STATUS[o.status], o.customer.firstName + ' ' + o.customer.lastName, o.customer.email, o.customer.company, o.items.map(x => x.name).join('; '), o.total, o.method])].map(l => l.map(cell).join(',')).join('\r\n'), 'text/csv'); },
    async person(id) {
      const p = (await api('adminPerson', { id })).person, sum = p.orders.filter(o => /paid|progress|delivered/.test(o.status) && o.status !== 'pending_payment').reduce((a, o) => a + o.total, 0);
      show(`<h1>${esc(p.name)}</h1><p class="note">${esc(p.email)}${p.phone ? ' • ' + esc(p.phone) : ''} • ${esc(p.role)} • joined ${day(p.created)}</p><div class="tiles"><div><b>${money(sum)}</b>paid</div><div><b>${p.orders.length}</b>orders</div><div><b>${p.inbox.length}</b>messages</div><div><b>${p.files.n}</b>files</div></div>${kv(p.profile)}
        ${p.spaces.length ? `<h2>Clients in their OS</h2><p class="note">${p.spaces.map(esc).join(', ')}</p>` : ''}<h2>Orders</h2>${p.orders.map(o => `<div class="item"><div><b>${esc(o.items.map(x => x.name).join(', '))}</b><small>${esc(o.ref)} • ${STATUS[o.status]} • ${day(o.created)}</small></div><span class="sum">${money(o.total)}</span></div>`).join('') || '<p class="note">None.</p>'}
        <h2>Messages</h2>${p.inbox.map(m => `<div class="item"><div><b>${esc(m.kind)}</b><small>${esc(String(m.data.text || m.data.subject || m.data.message || m.data.date || '').slice(0, 120))}</small></div><span class="state">${esc(m.status)}</span></div>`).join('') || '<p class="note">None.</p>'}<h2>Notes only your team sees</h2><textarea name="note" aria-label="Notes">${esc(p.note)}</textarea>`,
      async d => { await api('personNote', { id, note: d.note }); say('Notes saved'); }, 'Save notes');
    },
    async recheck() { say('Asking every provider...'); const r = await api('accountChecks'); Object.assign(S, { checks: r.checks, accounts: r.accounts, checkedAt: r.at }); draw(); say('Checked'); },
    async n8ntest() { const r = await api('n8nTest'); box.close(); say('n8n at ' + r.host + ' got a test event'); },
    async retry(id) { Object.assign(S, await api('retryRun', { id })); draw(); },
    async csv(id) { const r = await api('runItems', { id }), keys = [...new Set(r.items.flatMap(Object.keys))]; save(r.name + '.csv', '\ufeff' + [keys, ...r.items.map(x => keys.map(k => x[k]))].map(l => l.map(cell).join(',')).join('\r\n'), 'text/csv'); },
    finddata() {
      show('<h1>Find a data source</h1><p class="note">Searches the Apify store.</p><label class="f"><span>What data do you need?</span><input name="q" required placeholder="google maps, instagram, jobs"></label><div id="found"></div>', async d => {
        const r = await api('findData', { search: d.q });
        $('found').innerHTML = '<br><div class="list">' + (r.found.map(a => `<div class="item"><div><b>${esc(a.title)}</b><small>${esc(a.actor)} • ${a.users.toLocaleString()} users • ${esc(a.pricing.toLowerCase().replace(/_/g, ' ') || 'price unknown')}<br>${esc(a.about)}</small></div><button type="button" class="btn small" data-actor="${esc(a.actor)}">Add</button></div>`).join('') || '<div class="item">Nothing found.</div>') + '</div>';
        $('found').querySelectorAll('[data-actor]').forEach(b => { b.onclick = run(async () => { b.disabled = true; const p = (await api('importData', { actor: b.dataset.actor })).product; S.cat.data.products.push(p); tidy(); box.close(); acts.open(S.cat.data.products.length - 1); say('Added as a draft. Set a name, a price and switch it on.'); }); });
        return false;
      }, 'Search');
    },
    testdata(i) {
      const p = S.cat.data.products[i]; if (dirty()) return say('Publish your changes first.', true); if (!S.secrets.apify) return say('Connect Apify under Accounts first.', true);
      show(`<h1>Test ${esc(p.name)}</h1><p class="note">Runs on your Apify account and uses your credit. It asks for the fewest results (${p.min}).</p>${p.fields.filter(f => f.required || f.visible).map(f => `<label class="f"><span>${esc(f.label)}</span>${/list|urls|lines/.test(f.type) ? `<textarea name="${esc(f.key)}"></textarea>` : `<input name="${esc(f.key)}" value="${esc(f.default ?? '')}">`}<small class="hint">${esc(f.help)}</small></label><br>`).join('')}`,
        async d => { const input = {}; p.fields.forEach(f => { if (d[f.key]) input[f.key] = /list|urls|lines/.test(f.type) ? d[f.key].split('\n').map(x => x.trim()).filter(Boolean) : d[f.key]; }); const r = await api('teamRun', { id: p.id, input, limit: p.min }); await go('orders'); Object.assign(S, r); draw(); say('Started. It shows under Data pulls.'); }, 'Run');
    }
  };
  // admin-work.js adds the pages for running the agency.
  window.Admin = { S, pages, acts, LOAD, MENU, STATUS, draw, go, show, head, btn, step, steps: () => { stepNo = 0; }, pick, save, cell: v => cell(v), say, run, day, smooth };
  const stepRow = m => `<div class="stepRow sub" style="display:grid;gap:6px"><input value="${esc(m.name)}" aria-label="Step name" placeholder="Step">${pick('', STEPS, m.status, 'Step status')}<input value="${esc(m.note)}" aria-label="Step note" placeholder="Note"></div>`;
  // A cell that starts like a formula is quoted, so a spreadsheet does not run it.
  const cell = v => { v = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); if (/^[=+\-@\t]/.test(v) && isNaN(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };

  // ---- one listener for every button and field ----
  document.addEventListener('click', run(async e => {
    const b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
    const [act, ...a] = b.dataset.do.split('|'); b.disabled = true;
    try { await acts[act](...a); } finally { b.disabled = false; }
  }));
  function change(e) {
    const t = e.target, p = t.dataset.path; if (!p) return;
    const k = t.dataset.type, v = k === 'check' ? t.checked : k === 'num' ? Number(t.value) || 0 : k === 'maybe' ? (t.value === '' ? null : Math.max(0, Number(t.value) || 0)) : k === 'lines' ? t.value.split('\n').map(x => x.trim()).filter(Boolean) : t.value;
    put(p, v);
    if (/\.vars\.\d+\.type$/.test(p)) { const x = get(p.replace(/\.type$/, '')); if (v === 'number') Object.assign(x, { min: 1, max: 10, default: 1 }); else Object.assign(x, { options: [{ name: 'Standard', price: 0 }], default: 'Standard' }); }
    bar(); live();
  }
  for (const el of [main, box]) el.addEventListener('input', change);
  for (const el of [main, box]) el.addEventListener('change', run(async e => {
    const t = e.target; change(e);
    if (t.dataset.renames) { renamed(...t.dataset.renames.split('|'), t.defaultValue, t.value); t.defaultValue = t.value; }
    if (t.dataset.redraw !== undefined) draw();
    if (t.dataset.member) { const c = S.cat.campaigns[t.dataset.member]; c.services = t.checked ? [...c.services, t.value] : c.services.filter(x => x !== t.value); bar(); }
    if (t.dataset.inmenu) { const x = get(t.dataset.inmenu), all = site().menu.flatMap(m => m.items.map(i => i.id)); x.menu = all.filter(k => (k === t.value ? t.checked : Details.under(x, k))); draw(); }
    if (t.dataset.page) { S.set.hidden = S.set.hidden.filter(k => k !== t.dataset.page).concat(t.checked ? [] : t.dataset.page); }
    if (t.id === 'orderState') { S.status = t.value; draw(); }
    if (t.id === 'kind') { S.filter = t.value; draw(); }
    if (t.dataset.role) { S.users = (await api('userRole', { id: t.dataset.role, role: t.value }).catch(x => { draw(); throw x; })).users; draw(); say('Role changed'); }
    if (t.dataset.upload && t.files[0]) { const { url } = await Platform.upload(t.files[0], { public: 1 }), x = get(t.dataset.upload); if (t.dataset.demo !== undefined) { x.url = url; draw(); return say('File added'); } if (t.dataset.art !== undefined) { x.art = url; draw(); return say('Picture added'); } x.slides = [url, ...(x.slides || [])]; if (!x.media) { x.media = url; x.mediaType = 'image'; } draw(); say('Picture added'); }
    if (t.id === 'sheetFile' && t.files[0]) { const u = new Uint8Array(await t.files[0].arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); t.value = ''; await acts.check(btoa(s)); }
  }));
  main.addEventListener('input', e => { if (e.target.id === 'find') { const at = e.target.selectionStart; S.filter = e.target.value; draw(); $('find').focus(); $('find').setSelectionRange(at, at); } });
  addEventListener('beforeunload', e => { if (S.cat && dirty()) e.preventDefault(); });

  // The team logs in with Google here too, when Google login is on.
  async function gateGoogle() {
    const id = (await api('catalog')).settings.googleClientId; if (!id || $('gateGoogle')) return; await googleReady();
    $('gate').insertAdjacentHTML('beforeend', '<div id="gateGoogle" style="display:grid;justify-content:center;margin-top:16px"></div>');
    window.google.accounts.id.initialize({ client_id: id, callback: run(async r => { try { Platform.signedIn(await api('google', { credential: r.credential })); $('gateSay').textContent = ''; await start(); } catch (x) { $('gateSay').textContent = x.message; } }) });
    window.google.accounts.id.renderButton($('gateGoogle'), { theme: 'outline', size: 'large', width: 280, text: 'continue_with' });
  }
  async function start() {
    const u = await Platform.me();
    if (!u || u.role !== 'admin') { $('gate').hidden = false; if (u) $('gateSay').textContent = 'You are logged in as ' + u.email + '. This page is for the team.'; gateGoogle().catch(() => {}); return; }
    took(await api('adminLoad')); $('gate').hidden = true; $('app').hidden = false;
    api('adminInbox').then(r => { S.inbox = r.inbox; if (!main.contains(document.activeElement)) draw(); }).catch(() => {});
    onhashchange = () => { const v = location.hash.slice(1); if (pages[v] && v !== S.page) go(v); };
    await go(pages[location.hash.slice(1)] ? location.hash.slice(1) : 'overview');
  }
  $('gate').onsubmit = async e => { e.preventDefault(); const b = e.submitter; b.disabled = true; try { Platform.signedIn(await api('login', Object.fromEntries(new FormData(e.target)))); e.target.reset(); $('gateSay').textContent = ''; await start(); } catch (x) { $('gateSay').textContent = x.message; } finally { b.disabled = false; } };
  document.addEventListener('DOMContentLoaded', run(start));
})();
