// The OS page: the AI crew (server/team.js) and the workspace it shares with the person and their own AI apps (server/mcp.js).
// modules.js calls it twice: before and after the live prices and the login are known.
'use strict';
window.OSPage = function ({ $, api: call, esc, money, dialog, toBag, say }) {
  const MENU = [['crew', '🧠', 'Crew', 'Ask your AI departments', 1], ['today', '📍', 'Today', 'What waits for you', 1], ['leads', '🤝', 'Leads', 'From first contact to won', 1], ['tasks', '✅', 'Tasks', 'What has to be done', 1], ['pages', '🚀', 'Pages', 'Landing pages that bring in leads'], ['routines', '⏰', 'Routines', 'Work that repeats on its own'], ['playbooks', '📘', 'Playbooks', 'Ready-made set-ups'], ['notes', '🗒️', 'Notes', 'What the crew should know'], ['business', '🏢', 'Business', 'Who you are and how the crew works'], ['activity', '📜', 'Activity', 'Everything the crew and your apps did'], ['apps', '🔌', 'AI apps', 'Use the workspace from Claude, Cursor and others'], ['plan', '💳', 'Plan', 'Credits, clients and price']];
  const S = OSPage.state = OSPage.state || { view: MENU.some(m => m[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'crew', find: '', data: null, acc: null, dept: 'command', draft: '', talk: null, space: Platform.read('cs_space', null), busy: new Set(), more: false };
  const api = (action, b) => call(action, { ...b, space: S.space });
  const ICON = { command: '🧭', research: '🔎', brand: '💎', growth: '📈', sales: '🤝', content: '✍️', clients: '💬', operations: '⚙️' }, STAGE = { new: 'New', contacted: 'Contacted', replied: 'Replied', booked: 'Booked', won: 'Won', lost: 'Lost' };
  const DID = { get_workspace: 'Looked at the workspace', list_solutions: 'Looked at the solutions', price_build: 'Worked out a price', list_orders: 'Read the orders', get_order: 'Read an order', list_tasks: 'Read the tasks', search_notes: 'Read the notes', list_messages: 'Read the messages', add_task: 'Added a task', update_task: 'Changed a task', add_note: 'Saved a note', get_business: 'Read the business profile', save_business: 'Changed the business profile', list_leads: 'Read the leads', save_lead: 'Saved a lead', list_pages: 'Looked at the pages', save_page: 'Wrote a landing page', publish_page: 'Changed what is public', list_routines: 'Read the routines', save_routine: 'Wrote a routine', review_step: 'Answered an order step', send_message: 'Wrote to the CrypticSavants team', web_search: 'Searched the web', hand_over: 'Handed work to' };
  const WANTS = { add_task: 'Add a task', update_task: 'Change a task', add_note: 'Save a note', save_business: 'Change the business profile', save_lead: 'Save a lead', save_page: 'Write a landing page', publish_page: 'Publish a landing page', save_routine: 'Write a routine', review_step: 'Answer an order step', send_message: 'Write to the CrypticSavants team' };
  const dept = id => S.data.depts.find(d => d.id === id) || S.data.depts[0], ico = id => `<span class="ico" aria-hidden="true">${ICON[id] || '🧭'}</span>`, waiting = () => S.data.asks.filter(a => a.status === 'waiting');
  const steps = () => (S.space ? [] : S.acc.orders.flatMap(o => (o.status === 'cancelled' ? [] : o.milestones.map((m, i) => ({ ...m, i, ref: o.ref })).filter(m => m.status === 'in review')))), left = () => Math.max(0, Math.floor(S.data.plan.credits - S.data.credits));
  const day = d => new Date(d).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }), at = d => new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const url = new URL(window.CS_API + '/mcp', location.href).href, head = 'Authorization: Bearer ';
  const kind = k => S.data.items.filter(i => i.kind === k), h2 = t => `<h2 style="margin:0">${t}</h2>`, STATUS = { open: 'Open', doing: 'In progress', done: 'Done' };
  const btn = (text, act, i, cls = '') => `<button type="button" class="btn small ${cls}" data-do="${act}"${i === undefined ? '' : ` data-i="${esc(i)}"`}>${text}</button>`;
  const row = (title, small, right = '') => `<div class="row"><span><b>${esc(title)}</b><small>${esc(small)}</small></span><span class="acts">${right}</span></div>`;
  const part = (title, right, html) => `<div class="part"><header><h2>${title}</h2>${right}</header>${html}</div>`, none = t => `<p class="muted">${t}</p>`;
  const due = t => (t.due ? (t.status !== 'done' && t.due < today ? 'Late, was due ' : 'Due ') + day(t.due + 'T12:00') : ''), who = t => [due(t), t.by && 'by ' + t.by].filter(Boolean).join(' • ');

  const task = t => `<div class="row"><label class="tick"><input type="checkbox" data-tick="${t.id}"${t.status === 'done' ? ' checked' : ''} aria-label="Done: ${esc(t.title)}"></label><span><b>${esc(t.title)}</b><small>${esc([t.status === 'doing' ? STATUS.doing : '', who(t)].filter(Boolean).join(' • '))}</small></span><span class="acts">${btn('Open', 'edit', t.id)}</span></div>`;
  // Shows everything a yes would do, so nobody approves something they have not read.
  const ask = a => {
    const pg = a.tool === 'publish_page' && S.data.pages.find(p => p.id === a.args.id), title = pg ? (a.args.live ? 'Publish a landing page' : 'Take a landing page offline') : a.tool === 'review_step' ? (a.args.approve ? 'Approve an order step' : 'Send an order step back') : WANTS[a.tool] || a.tool;
    const l = pg ? [['Page', pg.data.headline]] : Object.entries(a.args).filter(([k]) => k !== 'approve').map(([k, v]) => [k === 'id' ? 'Entry' : k[0].toUpperCase() + k.slice(1), k === 'id' ? ([...S.data.items, ...S.data.leads, ...S.data.pages, ...S.data.routines].map(x => [x.id, x.title || x.name || x.data?.headline]).find(x => x[0] === v) || [0, v])[1] : [].concat(v).join('\n')]);
    return `<article class="ask" data-state="${a.status}"><header>${ico(a.dept)}<span><b>${esc(title)}</b><small>${esc(dept(a.dept).name)} • ${at(a.created)}</small></span></header>${l.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('')}<div class="acts">${a.status === 'waiting' ? (pg ? `<a class="btn small" href="p.html?id=${esc(pg.slug)}" target="_blank" rel="noopener">Look at it</a>` : '') + btn('No', 'no', a.id) + btn('Approve', 'yes', a.id, 'main') : `<small>${{ done: 'Approved', declined: 'You said no', failed: 'Did not work: ' + esc(a.result) }[a.status]}</small>`}</div></article>`;
  };
  const chat = t => `<button type="button" class="row chat" data-do="open" data-i="${t.id}">${ico(t.dept)}<span><b>${esc(t.title)}</b><small>${esc(dept(t.dept).name)}${t.auto ? ' • routine' : ''} • ${t.state === 'idle' ? at(t.updated) : 'working now'}</small></span>${t.state === 'idle' ? '' : '<i class="pulse" aria-hidden="true"></i>'}</button>`;
  const composer = d => `<form class="say" id="ask"><textarea id="draft" rows="2" maxlength="6000" aria-label="Message to ${esc(d.name)}" placeholder="Tell ${esc(d.name)} what you need">${esc(S.draft)}</textarea><button class="btn main" aria-label="Send">Send</button></form>`;
  const off = () => (S.data.crewOn ? '' : `<p class="notice">The AI crew is not switched on yet. ${Platform.user.role === 'admin' ? 'Add a Claude API key under <a href="admin.html#settings">Admin, Settings</a> to start it.' : 'You can already use everything else here.'}</p>`);
  const line = (m, t) => {
    if (m.you) return `<div class="me-says">${esc(m.you)}</div>`;
    if (m.say) return `<div class="says">${OSPage.rich(m.say)}${m.from ? `<details class="from"><summary>${m.from.length} source${m.from.length > 1 ? 's' : ''}</summary>${m.from.map(([u, n]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(n)}</a>`).join('')}</details>` : ''}<div class="acts">${btn('Copy', 'copy', m.say)}${btn('Save as note', 'keep', m.say)}</div></div>`;
    if (m.ask) { const a = S.data.asks.find(x => x.id === m.ask); return a ? ask(a) : ''; }
    if (m.note) return `<p class="notice">${esc(m.note)}</p>`;
    return `<p class="did${m.failed ? ' bad' : ''}"><i aria-hidden="true">${m.failed ? '!' : '✓'}</i><span>${esc((DID[m.did] || m.did) + (m.failed ? ', which did not work' : ''))}${m.what ? ` <b>${esc(m.what)}</b>` : ''}</span></p>`;
  };
  const watch = () => `<aside class="watch" aria-label="Crew status"><section><h2 class="kick">Needs your yes</h2>${waiting().slice(0, 4).map(ask).join('') || none('Nothing waits for you.')}</section><section><h2 class="kick">Last done</h2>${S.data.calls.filter(c => c.ok).slice(0, 6).map(c => `<p class="did"><i aria-hidden="true">✓</i><span>${esc(DID[c.tool] || c.tool)}${c.what ? ` <b>${esc(c.what)}</b>` : ''}<small>${esc(c.app)}, ${at(c.at)}</small></span></p>`).join('') || none('What the crew does shows up here.')}</section></aside>`;
  const page = p => `<article class="box"><div class="shot" style="--a:${esc(p.data.accent)}"><b>${esc(p.data.headline)}</b><i></i><i></i></div><p class="muted">${p.blocked ? 'Taken offline by our team' : p.live ? 'Online' : 'Draft'} • ${p.views} visit${p.views === 1 ? '' : 's'} • ${p.leads} lead${p.leads === 1 ? '' : 's'}</p><div class="foot">${btn('Edit', 'page', p.id)}<a class="btn small" href="p.html?id=${esc(p.slug)}" target="_blank" rel="noopener">Open</a>${p.blocked ? '' : btn(p.live ? 'Take offline' : 'Publish', 'live', p.id, p.live ? '' : 'main')}${p.live ? btn('Copy link', 'copy', new URL('p.html?id=' + p.slug, location.href).href) : ''}</div></article>`;
  const often = r => ({ day: 'Every day', weekday: 'Monday to Friday', week: 'Every ' + ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][r.day], month: 'On the 1st of the month' }[r.every] + ' at ' + r.hour + ':00');
  const views = {
    crew() {
      const d = S.data, t = S.talk;
      if (t) return `<div class="deck"><div class="talk"><header>${ico(t.dept)}<span><b>${esc(dept(t.dept).name)}</b><small>${esc(t.title)}</small></span><span class="acts">${btn('Delete', 'dropTalk', t.id)}${btn('New chat', 'home')}</span></header><div class="log" role="log" aria-label="Conversation">${t.view.map(m => line(m, t)).join('')}${t.state === 'idle' ? '' : `<p class="did now"><i class="pulse" aria-hidden="true"></i>${esc(dept(t.dept).name)} is working ${btn('Stop', 'stop', t.id)}</p>`}</div>${t.state === 'idle' ? composer(dept(t.dept)) : ''}</div>${watch()}</div>`;
      const now = dept(S.dept);
      return `<div class="deck"><div class="talk">${off()}<h2 class="big">What should the crew do${d.profile.name ? ' for ' + esc(d.profile.name) : ''}?</h2>
        <div class="rack" role="group" aria-label="Departments">${d.depts.map(x => { const n = d.threads.filter(y => y.dept === x.id && y.state !== 'idle').length; return `<button type="button" class="unit" data-do="dept" data-i="${x.id}" aria-pressed="${x.id === now.id}">${ico(x.id)}<b>${esc(x.name)}</b><small>${n ? 'Working now' : esc(x.about)}</small>${n ? '<i class="pulse" aria-hidden="true"></i>' : ''}</button>`; }).join('')}</div>
        ${composer(now)}<div class="starters">${now.starters.map(s => btn(esc(s), 'fill', s)).join('')}</div>
        ${d.profile.what ? '' : `<div class="row notice"><span><b>Tell the crew about your business</b><small>What you do, for whom and what you offer. Every department reads it first.</small></span><span class="acts">${btn('Fill it in', 'goto', 'business', 'main')}</span></div>`}
        ${d.threads.length ? '<h2 class="kick">Conversations</h2>' + d.threads.slice(0, S.all ? 100 : 6).map(chat).join('') + (d.threads.length > 6 && !S.all ? btn('Show all', 'all') : '') : ''}</div>${watch()}</div>`;
    },
    leads() {
      const l = S.data.leads, open = l.filter(x => !['won', 'lost'].includes(x.stage)), sum = a => a.reduce((n, x) => n + x.value, 0);
      return `<div class="part"><header><div class="stats"><div><span>Open</span><b>${open.length}</b></div><div><span>Open value</span><b>${money(sum(open))}</b></div><div class="hot"><span>Won</span><b>${money(sum(l.filter(x => x.stage === 'won')))}</b></div></div>${btn('+ Add lead', 'lead', undefined, 'main')}</header>${l.length ? '' : none('No leads yet. Add someone you want to sell to, or publish a page with a form.')}</div>
        <div class="board">${Object.entries(STAGE).map(([k, t]) => { const c = l.filter(x => x.stage === k); return `<section data-stage="${k}" aria-label="${t}"><h2 class="kick">${t}<span>${c.length}</span></h2>${c.map(x => `<button type="button" class="card" draggable="true" data-do="lead" data-i="${x.id}"><b>${esc(x.name)}</b>${x.company ? `<small>${esc(x.company)}</small>` : ''}<small>${[x.value ? money(x.value) : '', new Date(x.updated).toLocaleDateString([], { day: 'numeric', month: 'short' })].filter(Boolean).join(' • ')}</small></button>`).join('')}</section>`; }).join('')}</div>`;
    },
    pages: () => part('Landing pages', btn('Let Growth write one', 'to', 'growth|Build a landing page for my main offer.') + btn('+ New page', 'page', undefined, 'main'), `<p class="muted">Each page has a form. Who fills it in becomes a lead here, and you get an email when email is switched on.</p>${S.data.pages.length ? `<div class="cards">${S.data.pages.map(page).join('')}</div>` : none('No pages yet.')}`),
    routines: () => part('Routines', btn('+ New routine', 'routine', undefined, 'main'), `<p class="muted">A routine runs on its own, also when this page is closed. It uses AI credits each time. What it wants to publish or send still waits for your yes.</p>${S.data.routines.map(r => `<div class="row">${ico(r.dept)}<span class="grow"><b>${esc(r.name)}</b><small>${esc(dept(r.dept).name)} • ${often(r)}${r.live && r.next ? ' • next ' + at(r.next) : ' • off'}</small></span><span class="acts">${btn('Test now', 'test', r.id)}${btn('Edit', 'routine', r.id)}${btn(r.live ? 'Switch off' : 'Switch on', 'power', r.id, r.live ? '' : 'main')}</span></div>`).join('') || none('No routines yet. Start with the morning brief under Playbooks.')}`),
    playbooks: () => part('Playbooks', '', `<p class="muted">Each one adds tasks, notes and routines to this workspace, and starts a department on the first step.</p><div class="cards">${(CS_CATALOG.os.playbooks || []).map(p => `<article class="box book">${ico(p.dept)}<h3>${esc(p.name)}</h3><p class="muted">${esc(p.about)}</p><ul class="plain">${[...p.tasks.map(t => 'Task: ' + t), ...p.notes.map(n => 'Note: ' + n.title), ...p.routines.map(r => 'Routine: ' + r.name)].map(x => `<li>${esc(x)}</li>`).join('')}</ul><div class="foot">${btn('Set up', 'install', p.id, 'main')}</div></article>`).join('')}</div>`),
    business() {
      const p = S.data.profile, f = (k, t, hint, one) => `<label class="f">${t}${one ? `<input name="${k}" maxlength="120" value="${esc(p[k])}">` : `<textarea name="${k}" maxlength="1000" placeholder="${hint}">${esc(p[k])}</textarea>`}</label>`;
      return `<form class="part" id="biz"><p class="muted">Every department reads this before it works. New conversations use what you save here.</p><div class="two">${f('name', 'Name', '', 1)}${f('site', 'Website', '', 1)}</div>${f('what', 'What do you do?', 'We fit kitchens in old houses')}${f('who', 'Who is it for?', 'Home owners who renovate')}${f('offer', 'Main offer and price', 'Full kitchen from $12,000, planned in one visit')}${f('voice', 'How do you sound?', 'Calm, plain, no exclamation marks')}${f('goal', 'What do you want to reach next?', 'Ten new kitchens before summer')}<label class="f check"><input type="checkbox" name="careful"${p.careful ? ' checked' : ''}>Ask me before every change, also for tasks, notes and leads</label><p class="muted">Publishing pages, messages to our team and answers to order steps always ask you first.</p><div class="actions"><button class="btn main">Save</button></div></form>${S.space ? part('Remove this client', btn('Remove', 'dropSpace'), none('Deletes its leads, pages, tasks, notes, routines and conversations.')) : ''}`;
    },
    activity: () => part('Activity', '', S.data.calls.map(c => row((DID[c.tool] || c.tool) + (c.what ? ': ' + c.what : ''), c.app + ' • ' + at(c.at), c.ok ? '' : 'Did not work')).join('') || none('Everything the crew and your AI apps do shows up here for 30 days.')),
    today() {
      const wait = steps(), open = S.space ? [] : S.acc.orders.filter(o => !['delivered', 'cancelled'].includes(o.status));
      const calls = (S.space ? [] : S.acc.inbox).filter(m => m.kind === 'booking' && m.status === 'confirmed' && m.data.date >= today), tasks = kind('task').filter(t => t.status !== 'done').sort((a, b) => (a.due || '9').localeCompare(b.due || '9')).slice(0, 8);
      return part('Waiting for you', '', waiting().map(ask).join('') + wait.map(m => row(m.name, m.ref + (m.note ? ' • ' + m.note : ''), btn('Ask for a change', 'back', m.ref + '|' + m.i) + btn('Approve', 'approve', m.ref + '|' + m.i, 'main'))).join('') || (waiting().length ? '' : none('Nothing needs your approval.')))
        + part('Next tasks', btn('+ Add task', 'task'), tasks.map(task).join('') || none('No open tasks. Add one, or let an AI app add them.'))
        + (S.space ? '' : part('Open orders', '<a class="btn small" href="./#account">Account</a>', open.map(o => row(o.items.map(i => i.name).join(', '), o.ref + ' • ' + ({ pending_payment: 'Waiting for payment', paid: 'Paid', in_progress: 'In progress' }[o.status] || o.status), money(o.total))).join('') || none('No open orders. <a href="./">See the solutions</a>')))
        + (calls.length ? part('Booked calls', '', calls.map(c => row(c.data.date + ', ' + c.data.time, c.data.timezone || '', '')).join('')) : '');
    },
    tasks() {
      const l = kind('task').sort((a, b) => (a.due || '9').localeCompare(b.due || '9')), of = s => l.filter(t => t.status === s);
      return part('Tasks', btn('+ Add task', 'task', undefined, 'main'), Object.keys(STATUS).map(s => (of(s).length ? `<h3 class="kick">${STATUS[s]} (${of(s).length})</h3>${of(s).slice(0, s === 'done' ? 20 : 999).map(task).join('')}` : '')).join('') || none('No tasks yet. What has to be done first?'));
    },
    notes() {
      const w = S.find.toLowerCase().split(/\s+/).filter(Boolean), l = kind('note').filter(n => w.every(x => (n.title + ' ' + n.body).toLowerCase().includes(x)));
      return part('Notes', btn('+ Add note', 'note', undefined, 'main'), `<p class="muted">Write down how your business works: prices, tone, rules, decisions. Your AI apps read this before they act.</p><label class="f">Search<input id="find" type="search" value="${esc(S.find)}"></label>${l.map(n => row(n.title, n.body.slice(0, 160), btn('Open', 'edit', n.id))).join('') || none(S.find ? 'No note has those words.' : 'No notes yet.')}`);
    },
    apps() {
      const d = S.data;
      return part('Server address', btn('Copy', 'copy', url), `<code>${esc(url)}</code><p class="muted">This is your own MCP server. A key opens ${S.space ? 'only this client' : 'your own business, not your clients'}. Any AI app that can add an MCP server with a key can use it, such as Claude, Claude Code, Cursor and VS Code. ChatGPT asks for another kind of login and cannot connect yet.</p>`)
        + part(`Connected apps (${d.keyCount} of ${d.plan.keys} used)`, btn('+ Connect an app', 'connect', undefined, 'main'), d.keys.map(k => row(k.name, (k.write ? 'Reads and writes' : 'Only reads') + ' • ' + (k.last_used ? 'last used ' + at(k.last_used) : 'not used yet'), btn('Remove', 'unkey', k.id))).join('') || none('No app is connected yet.'));
    },
    plan() {
      const p = S.data.plan;
      return part('Your plan', '', row(p.name, p.ends ? 'Paid until ' + day(p.ends) : 'Free, no end date', `${Math.ceil(S.data.credits).toLocaleString()} of ${p.credits.toLocaleString()} credits this month`) + row('Clients', '', `${S.data.spaces.length} of ${p.clients}`) + row('Calls from your own AI apps', '', `${S.data.used.toLocaleString()} of ${p.calls.toLocaleString()} this month`) + none('Credits pay for the thinking of the crew. Short answers use a few, long research uses more.'))
        + `<div class="cards plans">${CS_CATALOG.os.plans.map(x => `<article class="box"><h3>${esc(x.name)}</h3><p class="muted">${esc(x.about)}</p><p><span class="price big">${x.price ? money(x.price) : 'Free'}</span>${x.price ? ' a month' : ''}</p><ul class="plain"><li>${(x.credits || 0).toLocaleString()} AI credits a month</li><li>${x.clients || 0} client workspace${x.clients === 1 ? '' : 's'}</li><li>${x.calls.toLocaleString()} calls from your own AI apps</li><li>${x.keys} connected AI app${x.keys > 1 ? 's' : ''}</li>${(x.items || []).map(i => `<li>${esc(i)}</li>`).join('')}</ul><div class="foot">${x.price ? `<label class="f">How long<select data-months="${esc(x.id)}">${Pricing.MONTHS.map(m => `<option value="${m}">${m} month${m > 1 ? 's' : ''}, ${money(Pricing.price({ kind: 'os', id: x.id, months: m }, CS_CATALOG).price)}</option>`).join('')}</select></label>${btn(p.id === x.id ? 'Add more time' : 'Choose ' + esc(x.name), 'buy', x.id, 'main')}` : none(p.id === x.id ? 'This is your plan.' : 'Included for every account.')}</div></article>`).join('')}</div><p class="muted">You pay once for the time you choose. Nothing renews by itself, and your workspace stays when a plan ends.</p>`;
    }
  };
  function draw() {
    // Work goes on while somebody types, so the field in use keeps its text, place and focus.
    const f = document.activeElement, keep = f && f.id && $('os').contains(f) && f.id !== 'os' ? [f.id, f.selectionStart, f.selectionEnd] : null, biz = S.view === 'business' && $('biz') && keepForm($('biz')), log = document.querySelector('.log'), low = !log || log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    const d = S.data, wait = d ? waiting().length + steps().length : 0, m = MENU.find(x => x[0] === S.view), late = d ? kind('task').filter(t => t.status !== 'done').length : 0, info = { crew: d && d.threads.filter(t => t.state !== 'idle').length, today: wait, leads: d && d.leads.filter(l => l.stage === 'new').length, tasks: late };
    $('team').innerHTML = (d ? `<label class="f who"><span>Workspace</span><select id="space"><option value="">My business</option>${d.spaces.map(s => `<option value="${s.id}"${s.id === S.space ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}<option value="+">+ Add a client</option></select></label>` : '')
      + MENU.map(([k, i, t, , first]) => `<button type="button" class="member${first ? ' first' : ''}" data-view="${k}" aria-pressed="${k === S.view}"><span aria-hidden="true">${i}</span><span>${t}</span>${info[k] ? `<em>${info[k]}</em>` : ''}</button>`).join('') + `<button type="button" class="member more" data-more aria-expanded="${S.more}"><span aria-hidden="true">${S.more ? '✕' : '☰'}</span><span>${S.more ? 'Close' : 'More'}</span></button>`;
    $('team').classList.toggle('open', S.more); $('title').textContent = m[2]; $('sub').textContent = m[3];
    $('pill').innerHTML = d ? `<span>Needs your yes<b>${wait}</b></span><span>Credits left<b>${left().toLocaleString()}</b></span>` : '';
    $('os').innerHTML = d ? views[S.view]() : S.error ? part('Your workspace could not be loaded', btn('Try again', 'again'), none(esc(S.error))) : none('Loading your workspace');
    if (biz && $('biz')) for (const [k, v] of Object.entries(biz)) { const x = $('biz').elements[k]; if (x.type === 'checkbox') x.checked = v; else x.value = v; }
    if (keep && $(keep[0])) { $(keep[0]).focus(); try { $(keep[0]).setSelectionRange(keep[1], keep[2]); } catch { /* not a text field */ } }
    const now = document.querySelector('.log'); if (now) now.scrollTop = low ? now.scrollHeight : log.scrollTop;
  }
  const keepForm = f => Object.fromEntries([...f.elements].filter(x => x.name).map(x => [x.name, x.type === 'checkbox' ? x.checked : x.value]));
  async function load() {
    const space = S.space;
    try { const got = await Promise.all([api('osLoad'), call('account')]); if (space !== S.space) return; [S.data, S.acc] = got; S.error = ''; }
    catch (e) { if (e.status === 404 && S.space) { S.space = null; Platform.write('cs_space', null); return load(); } if (S.data) say(e.message); else S.error = e.message; }
    draw(); pump();
  }
  // Runs open conversations step by step while the page is open. The clock of the server finishes them when it is not.
  function pump() {
    if (S.data) for (const t of S.data.threads) if (t.state !== 'idle' && S.busy.size < 3 && !S.busy.has(t.id)) work(t.id, S.space);
  }
  async function work(id, space) {
    S.busy.add(id); let bad = 0;
    for (;;) {
      let t;
      try { t = (await call('osTurn', { id, space })).thread; bad = 0; } catch (e) { if (e.status === 404 || ++bad > 8) { if (bad > 8) say(e.message); break; } }
      if (t && S.talk && S.talk.id === id) { S.talk = t; }
      if (t && S.space === space) { const x = S.data && S.data.threads.find(y => y.id === id); if (x) x.state = t.state; if (t.state !== 'idle') await refresh(space); }
      if (t && t.state === 'idle') break;
      if (!t || t.state === 'working') await new Promise(f => setTimeout(f, 3000)); // another window has it, or the line dropped
    }
    S.busy.delete(id); if (S.space === space) load();
  }
  async function refresh(space) { try { const d = await call('osLoad', { space }); if (S.space === space) { S.data = d; draw(); pump(); } } catch { /* the next step tries again */ } }
  async function send(text, d, id) {
    const r = await api('osChat', { id, dept: d, text }); S.draft = ''; S.view = 'crew'; history.replaceState(null, '', '#crew');
    S.talk = (await api('osThread', { id: r.id })).thread; await load();
  }
  const run = async (fn, done) => { try { await fn(); await load(); if (done) say(done); } catch (e) { say(e.message); draw(); } };
  const later = fn => setTimeout(fn); // the open window closes first
  const fill = (d, text) => { S.view = 'crew'; S.more = false; history.replaceState(null, '', '#crew'); S.talk = null; S.dept = d; S.draft = text; draw(); $('draft').focus(); };
  async function copy(t) { try { await navigator.clipboard.writeText(t); say('Copied'); } catch { say('Copy did not work. Select the text and copy it yourself.'); } }

  function entry(k, x = {}) {
    dialog(`${h2(x.id ? (k === 'task' ? 'Task' : 'Note') : k === 'task' ? 'New task' : 'New note')}<label class="f">Title<input name="title" required maxlength="200" value="${esc(x.title)}"></label><label class="f">${k === 'task' ? 'Details' : 'Note'}<textarea name="body"${k === 'task' ? '' : ' style="min-height:200px"'}>${esc(x.body)}</textarea></label>${k === 'task' ? `<div class="two"><label class="f">Due<input name="due" type="date" value="${esc(x.due)}"></label><label class="f">Status<select name="status">${Object.entries(STATUS).map(([v, t]) => `<option value="${v}"${v === x.status ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>` : ''}${x.id ? `<p class="muted">Changed ${at(x.updated)}${x.by ? ' by ' + esc(x.by) : ''}</p>${btn('Delete', 'drop', x.id)}` : ''}`,
      'Save', async d => { await api('osSave', { ...d, kind: k, id: x.id }); await load(); });
  }
  function lead(x) {
    const f = (k, t, type = 'text', more = '') => `<label class="f">${t}<input name="${k}" type="${type}" value="${esc(x ? x[k] : '')}" ${more}></label>`;
    dialog(`${h2(x ? 'Lead' : 'New lead')}${f('name', 'Name', 'text', 'required maxlength="120"')}<div class="two">${f('email', 'Email', 'email')}${f('phone', 'Phone', 'tel')}</div><div class="two">${f('company', 'Company')}${f('value', 'Value in $', 'number', 'min="0" step="any"')}</div><label class="f">Stage<select name="stage">${Object.entries(STAGE).map(([v, t]) => `<option value="${v}"${x && x.stage === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label><label class="f">Notes<textarea name="note">${esc(x ? x.note : '')}</textarea></label>${x ? `<p class="muted">${esc(x.source ? 'From ' + x.source + ' • ' : '')}added ${day(x.created)}</p><div class="acts left">${btn('Let Sales write to them', 'write', x.id)}${x.email ? `<a class="btn small" href="mailto:${encodeURIComponent(x.email)}">Open email</a>` : ''}${btn('Delete', 'drop', x.id + '|lead')}</div>` : ''}`,
      'Save', async d => { await api('osLead', { ...d, id: x && x.id }); await load(); });
  }
  function pageForm(p) {
    const d = p ? p.data : { headline: '', points: [], form: 'Talk to us', button: 'Get in touch', thanks: 'Thank you. We will get back to you soon.', accent: '#ff0033' }, f = (k, t, max, big) => `<label class="f">${t}${big ? `<textarea name="${k}" maxlength="${max}">${esc(d[k])}</textarea>` : `<input name="${k}" maxlength="${max}" value="${esc(d[k])}"${k === 'headline' ? ' required' : ''}>`}</label>`;
    dialog(`${h2(p ? 'Edit page' : 'New page')}${f('headline', 'Headline', 140)}${f('sub', 'Below the headline', 400, 1)}<label class="f">Reasons, one per line<textarea name="points" placeholder="Short title: one sentence">${esc(d.points.join('\n'))}</textarea></label>${f('about', 'More about the offer', 4000, 1)}<div class="two">${f('form', 'Title of the form', 120)}${f('button', 'Button', 40)}</div>${f('thanks', 'After they sent it', 300)}<div class="two">${f('brand', 'Name on the page', 80)}<label class="f">Colour<input name="accent" type="color" value="${esc(d.accent)}"></label></div>${p ? `<p class="muted">${p.live ? 'This page is online. Changes show right away.' : 'This page is a draft.'}</p>${btn('Delete', 'drop', p.id + '|page')}` : ''}`,
      'Save', async v => { await api('osPage', { ...v, brand: v.brand || undefined, points: v.points.split('\n'), id: p && p.id }); await load(); });
  }
  function routine(r) {
    const o = (l, now) => l.map(([v, t]) => `<option value="${v}"${String(v) === String(now) ? ' selected' : ''}>${t}</option>`).join(''), x = r || { dept: 'command', every: 'weekday', hour: 8, day: 1 };
    dialog(`${h2(r ? 'Routine' : 'New routine')}<label class="f">Name<input name="name" required maxlength="120" value="${esc(x.name)}"></label><label class="f">What should happen each time?<textarea name="prompt" required maxlength="6000" placeholder="Look at my leads and write a follow-up for everyone I have not heard from in a week.">${esc(x.prompt)}</textarea></label><div class="two"><label class="f">Department<select name="department">${o(S.data.depts.map(d => [d.id, esc(d.name)]), x.dept)}</select></label><label class="f">How often<select name="every">${o([['day', 'Every day'], ['weekday', 'Monday to Friday'], ['week', 'Once a week'], ['month', 'On the 1st of the month']], x.every)}</select></label></div><div class="two"><label class="f">Day, for once a week<select name="day">${o(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((t, i) => [i, t]), x.day)}</select></label><label class="f">Time<select name="hour">${o([...Array(24)].map((_, i) => [i, i + ':00']), x.hour)}</select></label></div><p class="muted">Time zone: ${esc(r ? r.zone : Intl.DateTimeFormat().resolvedOptions().timeZone)}</p>${r ? btn('Delete', 'drop', r.id + '|routine') : ''}`,
      'Save', async d => { await api('osRoutine', { ...d, id: r && r.id, ...(r ? {} : { zone: Intl.DateTimeFormat().resolvedOptions().timeZone }) }); await load(); });
  }
  async function install(p) {
    for (const t of p.tasks) await api('osSave', { kind: 'task', title: t });
    for (const n of p.notes) await api('osSave', { kind: 'note', ...n });
    for (const r of p.routines) await api('osRoutine', { ...r, zone: Intl.DateTimeFormat().resolvedOptions().timeZone });
    await load(); fill(p.dept, p.start); say(p.name + ' is set up' + (p.routines.length ? '. Switch its routine on when you are ready.' : '.'));
  }
  const client = () => dialog(`${h2('Add a client')}<label class="f">Name of the client<input name="name" required maxlength="120"></label><p class="muted">A client has its own leads, pages, tasks, notes, routines and conversations. Nothing mixes with your own business.</p>`, 'Add', async d => { const s = await call('osClient', d); S.data.spaces.push(s); move(s.id); });
  function move(id) { S.space = id || null; Platform.write('cs_space', S.space); S.talk = null; S.draft = ''; S.data = null; draw(); load(); }
  const decide = (id, yes) => run(async () => { await call('osAsk', { id, yes }); }, yes ? 'Approved' : 'Nothing was changed');
  function connect() {
    dialog(`${h2('Connect an AI app')}<label class="f">Which app?<input name="name" required maxlength="60" placeholder="Claude"></label><label class="f check"><input type="checkbox" name="write">It may also write</label><p class="muted">Writing means changing leads, pages, routines, tasks and notes. ${S.space ? '' : 'It can also approve order steps and send us messages. '}These apps do not ask you here first, so set limits in the app. Without it the app only reads. No app can order or pay.</p>`,
      'Make a key', async d => { const { key } = await api('keyMake', { name: d.name, write: !!d.write }); await load(); later(() => shown(d.name, key)); });
  }
  function shown(name, key) {
    const code = `claude mcp add --transport http crypticsavants ${url} --header "${head}${key}"`, json = JSON.stringify({ mcpServers: { crypticsavants: { url, headers: { Authorization: 'Bearer ' + key } } } }, null, 2);
    const how = (t, text, c) => `<details class="step"><summary>${t}</summary><div><p class="muted">${text}</p><pre>${esc(c)}</pre>${btn('Copy', 'copy', c)}</div></details>`;
    dialog(`${h2('Key for ' + esc(name))}<p class="muted">Copy it now. We only keep a fingerprint, so it cannot be shown again. Whoever has it can open your workspace.</p><pre>${esc(key)}</pre>${btn('Copy key', 'copy', key)}`
      + how('Claude on the web or desktop', 'Add a custom connector, paste the server address ' + esc(url) + ' and add this request header:', head + key) + how('Claude Code', 'Run this in a terminal:', code) + how('Cursor and other apps', 'Add this to the MCP settings file of the app:', json));
  }
  const act = {
    again: load, task: () => entry('task'), note: () => entry('note'), edit: i => { const x = S.data.items.find(t => t.id === i); entry(x.kind, x); }, connect, copy,
    drop: i => { const [id, kind] = i.split('|'); later(() => dialog(`${h2('Delete this ' + (kind || 'entry') + '?')}<p class="muted">This cannot be undone.</p>`, 'Delete', async () => { await api('osDrop', { id, kind }); await load(); })); },
    dropTalk: i => dialog(`${h2('Delete this conversation?')}<p class="muted">What the department made stays. The conversation cannot come back.</p>`, 'Delete', async () => { await api('osDrop', { id: i, kind: 'thread' }); S.talk = null; await load(); }),
    dropSpace: () => dialog(`${h2('Remove ' + esc(S.data.profile.name) + '?')}<p class="muted">All its leads, pages, tasks, notes, routines and conversations are deleted. Its pages go offline. This cannot be undone.</p>`, 'Remove', async () => { await api('osClientDrop'); later(() => move(null)); }),
    dept: i => { S.dept = i; draw(); document.querySelector(`.unit[data-i="${i}"]`).focus(); }, fill: t => fill(S.dept, t), to: i => { const [d, t] = i.split('|'); fill(d, t); }, home: () => { S.talk = null; draw(); $('draft').focus(); }, all: () => { S.all = true; draw(); }, goto: v => go(v),
    open: i => run(async () => { S.talk = (await api('osThread', { id: i })).thread; }), stop: i => run(async () => { await api('osStop', { id: i }); if (S.talk) S.talk.state = 'idle'; }, 'Stopped'),
    yes: i => decide(i, true), no: i => decide(i, false), keep: t => run(() => api('osSave', { kind: 'note', title: t.replace(/[#*]/g, '').trim().split('\n')[0].slice(0, 80), body: t }), 'Saved under Notes'),
    lead: i => lead(S.data.leads.find(x => x.id === i)), page: i => pageForm(S.data.pages.find(x => x.id === i)), routine: i => routine(S.data.routines.find(x => x.id === i)), install: i => run(() => install(CS_CATALOG.os.playbooks.find(p => p.id === i))),
    write: i => { const x = S.data.leads.find(l => l.id === i); $('box').close(); fill('sales', `Write a follow-up to ${x.name}${x.company ? ' from ' + x.company : ''}. Read the notes on this lead first.`); },
    live(i) { const p = S.data.pages.find(x => x.id === i); dialog(`${h2(p.live ? 'Take this page offline?' : 'Publish this page?')}<p class="muted">${p.live ? 'Visitors will read that it is not online.' : 'Anyone with the link can open it and send you their details.'}</p>`, p.live ? 'Take offline' : 'Publish', async () => { await api('osPage', { id: i, live: !p.live }); await load(); }); },
    power(i) { const r = S.data.routines.find(x => x.id === i); run(() => api('osRoutine', { id: i, live: !r.live }), r.live ? 'Switched off' : 'Switched on'); },
    test: i => run(async () => { const { id } = await api('osRun', { id: i }); S.talk = (await api('osThread', { id })).thread; S.view = 'crew'; }),
    unkey: i => dialog(`${h2('Remove ' + esc(S.data.keys.find(k => k.id === i).name) + '?')}<p class="muted">The app loses access right away.</p>`, 'Remove', async () => { await api('keyDrop', { id: i }); await load(); }),
    approve(i) { const [ref, n] = i.split('|'), m = S.acc.orders.find(o => o.ref === ref).milestones[n]; dialog(`${h2('Approve ' + esc(m.name) + '?')}<p class="muted">Our team goes on with the next step of ${esc(ref)}.</p>`, 'Approve', async () => { await api('review', { ref, index: +n, approve: true }); await load(); }); },
    back(i) { const [ref, n] = i.split('|'); dialog(`${h2('What should change?')}<label class="f">Your note<textarea name="note" required></textarea></label>`, 'Send back', async d => { await api('review', { ref, index: +n, approve: false, note: d.note }); await load(); }); },
    buy: i => toBag({ kind: 'os', id: i, months: +document.querySelector(`[data-months="${i}"]`).value })
  };
  function go(v) { S.view = v; S.more = false; if (v === 'crew') S.talk = null; history.replaceState(null, '', '#' + v); draw(); scrollTo(0, 0); }
  document.onclick = e => {
    const b = e.target.closest('button'); if (!b) { if (S.more && !e.target.closest('#team')) { S.more = false; draw(); } return; }
    if (b.dataset.view) { go(b.dataset.view); document.querySelector(`[data-view="${S.view}"]`).focus({ preventScroll: true }); }
    else if ('more' in b.dataset) { S.more = !S.more; draw(); document.querySelector('[data-more]').focus({ preventScroll: true }); }
    else if (b.dataset.do && (S.data || b.dataset.do === 'again')) act[b.dataset.do](b.dataset.i);
  };
  document.onsubmit = e => {
    if (e.target.id === 'ask') { e.preventDefault(); const t = S.draft.trim(), b = e.submitter || e.target.querySelector('button'); if (!t || b.disabled) return; b.disabled = true; send(t, S.dept, S.talk && S.talk.id).catch(x => { say(x.message); b.disabled = false; }); }
    if (e.target.id === 'biz') { e.preventDefault(); run(() => api('osProfile', keepForm(e.target)), 'Saved'); }
  };
  document.onkeydown = e => { if (e.target.id === 'draft' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); } if (e.key === 'Escape' && S.more) { S.more = false; draw(); } };
  // Cards can be dragged; the stage in the lead window does the same without a mouse.
  document.ondragstart = e => { const c = e.target.closest && e.target.closest('.card'); if (c) { S.drag = c.dataset.i; e.dataTransfer.effectAllowed = 'move'; } };
  document.ondragover = e => { const c = S.drag && e.target.closest('[data-stage]'); document.querySelectorAll('.over').forEach(x => x !== c && x.classList.remove('over')); if (c) { e.preventDefault(); c.classList.add('over'); } };
  document.ondragend = () => { S.drag = null; document.querySelectorAll('.over').forEach(x => x.classList.remove('over')); };
  document.ondrop = e => { const c = S.drag && e.target.closest('[data-stage]'); if (!c) return; e.preventDefault(); const x = S.data.leads.find(l => l.id === S.drag); S.drag = null; if (x.stage === c.dataset.stage) return draw(); x.stage = c.dataset.stage; draw(); run(() => api('osLead', { id: x.id, stage: x.stage })); };
  document.onchange = e => { if (e.target.id === 'space') { if (e.target.value === '+') { e.target.value = S.space || ''; client(); } else move(e.target.value); } const id = e.target.dataset.tick; if (id) run(() => api('osSave', { id, status: e.target.checked ? 'done' : 'open' })); };
  document.oninput = e => { if (e.target.id === 'draft') S.draft = e.target.value; if (e.target.id !== 'find') return; S.find = e.target.value; const at = e.target.selectionStart; draw(); $('find').focus(); $('find').setSelectionRange(at, at); };
  draw();
  if (Platform.user) load(); else if (OSPage.again) { S.error = 'Log in to open your workspace.'; draw(); }
  OSPage.again = true;
};

// The crew writes plain text with a little markdown. Everything is made safe first, then a few marks become tags.
window.OSPage.rich = text => {
  const safe = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const inline = s => safe(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])\*([^\s*][^*]*)\*(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>').replace(/`([^`]+)`/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https?:[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  let out = '', list = '';
  const close = () => { if (list) out += '</' + list + '>'; list = ''; };
  for (const l of String(text).split('\n')) {
    const li = l.match(/^\s*(?:[-*•]|(\d+)[.)])\s+(.*)/), h = l.match(/^#{1,6}\s+(.*)/), kind = li ? (li[1] ? 'ol' : 'ul') : '';
    if (kind !== list) close();
    if (li) { if (!list) out += '<' + (list = kind) + (li[1] > 1 ? ' start="' + Number(li[1]) + '"' : '') + '>'; out += '<li>' + inline(li[2]) + '</li>'; } else if (h) out += '<h3>' + inline(h[1]) + '</h3>'; else if (/^\s*-{3,}\s*$/.test(l)) out += '<hr>'; else if (l.trim()) out += '<p>' + inline(l) + '</p>';
  }
  close(); return out;
};
