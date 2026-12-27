// The OS page: the client's side of the workspace that their AI apps use through server/mcp.js.
// modules.js calls it twice: before and after the live prices and the login are known.
'use strict';
window.OSPage = function ({ $, api, esc, money, dialog, toBag, say }) {
  const S = OSPage.state = OSPage.state || { view: (location.hash.slice(1).match(/^(tasks|notes|apps|plan)$/) || ['today'])[0], find: '', data: null, acc: null };
  const day = d => new Date(d).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }), at = d => new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const url = new URL(window.CS_API + '/mcp', location.href).href, head = 'Authorization: Bearer ';
  const kind = k => S.data.items.filter(i => i.kind === k), h2 = t => `<h2 style="margin:0">${t}</h2>`, STATUS = { open: 'Open', doing: 'In progress', done: 'Done' };
  const btn = (text, act, i, cls = '') => `<button type="button" class="btn small ${cls}" data-do="${act}"${i === undefined ? '' : ` data-i="${esc(i)}"`}>${text}</button>`;
  const row = (title, small, right = '') => `<div class="row"><span><b>${esc(title)}</b><small>${esc(small)}</small></span><span class="acts">${right}</span></div>`;
  const part = (title, right, html) => `<div class="part"><header><h2>${title}</h2>${right}</header>${html}</div>`, none = t => `<p class="muted">${t}</p>`;
  const due = t => (t.due ? (t.status !== 'done' && t.due < today ? 'Late, was due ' : 'Due ') + day(t.due + 'T12:00') : ''), who = t => [due(t), t.by && 'by ' + t.by].filter(Boolean).join(' • ');

  const task = t => `<div class="row"><label class="tick"><input type="checkbox" data-tick="${t.id}"${t.status === 'done' ? ' checked' : ''} aria-label="Done: ${esc(t.title)}"></label><span><b>${esc(t.title)}</b><small>${esc([t.status === 'doing' ? STATUS.doing : '', who(t)].filter(Boolean).join(' • '))}</small></span><span class="acts">${btn('Open', 'edit', t.id)}</span></div>`;
  const views = {
    today() {
      const steps = S.acc.orders.flatMap(o => (o.status === 'cancelled' ? [] : o.milestones.map((m, i) => ({ ...m, i, ref: o.ref })).filter(m => m.status === 'in review'))), open = S.acc.orders.filter(o => !['delivered', 'cancelled'].includes(o.status));
      const calls = S.acc.inbox.filter(m => m.kind === 'booking' && m.status === 'confirmed' && m.data.date >= today), tasks = kind('task').filter(t => t.status !== 'done').sort((a, b) => (a.due || '9').localeCompare(b.due || '9')).slice(0, 8);
      return part('Waiting for you', '', steps.map(m => row(m.name, m.ref + (m.note ? ' • ' + m.note : ''), btn('Ask for a change', 'back', m.ref + '|' + m.i) + btn('Approve', 'approve', m.ref + '|' + m.i, 'main'))).join('') || none('Nothing needs your approval.'))
        + part('Next tasks', btn('+ Add task', 'task'), tasks.map(task).join('') || none('No open tasks. Add one, or let an AI app add them.'))
        + part('Open orders', '<a class="btn small" href="./#account">Account</a>', open.map(o => row(o.items.map(i => i.name).join(', '), o.ref + ' • ' + ({ pending_payment: 'Waiting for payment', paid: 'Paid', in_progress: 'In progress' }[o.status] || o.status), money(o.total))).join('') || none('No open orders. <a href="./">See the solutions</a>'))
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
      return part('Server address', btn('Copy', 'copy', url), `<code>${esc(url)}</code><p class="muted">This is your own MCP server. Any AI app that can add an MCP server with a key can use it, such as Claude, Claude Code, Cursor and VS Code. ChatGPT asks for another kind of login and cannot connect yet.</p>`)
        + part(`Connected apps (${d.keys.length} of ${d.plan.keys})`, btn('+ Connect an app', 'connect', undefined, 'main'), d.keys.map(k => row(k.name, (k.write ? 'Reads and writes' : 'Only reads') + ' • ' + (k.last_used ? 'last used ' + at(k.last_used) : 'not used yet'), btn('Remove', 'unkey', k.id))).join('') || none('No app is connected yet.'))
        + part('Last calls', '', d.calls.map(c => row(c.tool.replace(/_/g, ' '), c.app + ' • ' + at(c.at), c.ok ? '' : 'Refused')).join('') || none('Every call of an AI app shows up here.'));
    },
    plan() {
      const p = S.data.plan;
      return part('Your plan', '', row(p.name, p.ends ? 'Paid until ' + day(p.ends) : 'Free, no end date', `${S.data.used.toLocaleString()} of ${p.calls.toLocaleString()} AI calls this month`))
        + `<div class="cards plans">${CS_CATALOG.os.plans.map(x => `<article class="box"><h3>${esc(x.name)}</h3><p class="muted">${esc(x.about)}</p><p><span class="price big">${x.price ? money(x.price) : 'Free'}</span>${x.price ? ' a month' : ''}</p><ul class="plain"><li>${x.calls.toLocaleString()} AI calls a month</li><li>${x.keys} connected AI app${x.keys > 1 ? 's' : ''}</li>${(x.items || []).map(i => `<li>${esc(i)}</li>`).join('')}</ul><div class="foot">${x.price ? `<label class="f">How long<select data-months="${esc(x.id)}">${Pricing.MONTHS.map(m => `<option value="${m}">${m} month${m > 1 ? 's' : ''}, ${money(Pricing.price({ kind: 'os', id: x.id, months: m }, CS_CATALOG).price)}</option>`).join('')}</select></label>${btn(p.id === x.id ? 'Add more time' : 'Choose ' + esc(x.name), 'buy', x.id, 'main')}` : none(p.id === x.id ? 'This is your plan.' : 'Included for every account.')}</div></article>`).join('')}</div><p class="muted">You pay once for the time you choose. Nothing renews by itself, and your workspace stays when a plan ends.</p>`;
    }
  };
  const MENU = [['today', '📍', 'Today'], ['tasks', '✅', 'Tasks'], ['notes', '🗒️', 'Notes'], ['apps', '🔌', 'AI apps'], ['plan', '💳', 'Plan']];
  function draw() {
    const d = S.data, info = d && { today: day(Date.now()), tasks: kind('task').filter(t => t.status !== 'done').length + ' open', notes: kind('note').length + ' saved', apps: d.keys.length + ' connected', plan: d.plan.name };
    $('team').innerHTML = '<h2>Workspace</h2>' + MENU.map(([k, i, t]) => `<button type="button" class="member" data-view="${k}" aria-pressed="${k === S.view}"><span aria-hidden="true">${i}</span><span>${t}<small>${info ? esc(info[k]) : '&nbsp;'}</small></span></button>`).join('');
    $('pill').innerHTML = d ? `<span>Plan<b>${esc(d.plan.name)}</b></span><span>AI calls left<b>${Math.max(0, d.plan.calls - d.used).toLocaleString()}</b></span>` : '';
    $('os').innerHTML = d ? views[S.view]() : S.error ? part('Your workspace could not be loaded', btn('Try again', 'again'), none(esc(S.error))) : none('Loading your workspace');
  }
  async function load() {
    try { [S.data, S.acc] = await Promise.all([api('osLoad'), api('account')]); S.error = ''; } catch (e) { if (S.data) say(e.message); else S.error = e.message; }
    draw();
  }
  const run = async (fn, done) => { try { await fn(); await load(); if (done) say(done); } catch (e) { say(e.message); draw(); } };
  const later = fn => setTimeout(fn); // the open window closes first
  async function copy(t) { try { await navigator.clipboard.writeText(t); say('Copied'); } catch { say('Copy did not work. Select the text and copy it yourself.'); } }

  function entry(k, x = {}) {
    dialog(`${h2(x.id ? (k === 'task' ? 'Task' : 'Note') : k === 'task' ? 'New task' : 'New note')}<label class="f">Title<input name="title" required maxlength="200" value="${esc(x.title)}"></label><label class="f">${k === 'task' ? 'Details' : 'Note'}<textarea name="body"${k === 'task' ? '' : ' style="min-height:200px"'}>${esc(x.body)}</textarea></label>${k === 'task' ? `<div class="two"><label class="f">Due<input name="due" type="date" value="${esc(x.due)}"></label><label class="f">Status<select name="status">${Object.entries(STATUS).map(([v, t]) => `<option value="${v}"${v === x.status ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>` : ''}${x.id ? `<p class="muted">Changed ${at(x.updated)}${x.by ? ' by ' + esc(x.by) : ''}</p>${btn('Delete', 'drop', x.id)}` : ''}`,
      'Save', async d => { await api('osSave', { ...d, kind: k, id: x.id }); await load(); });
  }
  function connect() {
    dialog(`${h2('Connect an AI app')}<label class="f">Which app?<input name="name" required maxlength="60" placeholder="Claude"></label><label class="f check"><input type="checkbox" name="write">It may also write</label><p class="muted">Writing means adding and changing tasks and notes, approving order steps and sending us messages. Without it the app only reads. No app can order or pay.</p>`,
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
    drop: i => later(() => dialog(`${h2('Delete this entry?')}<p class="muted">This cannot be undone.</p>`, 'Delete', async () => { await api('osDrop', { id: i }); await load(); })),
    unkey: i => dialog(`${h2('Remove ' + esc(S.data.keys.find(k => k.id === i).name) + '?')}<p class="muted">The app loses access right away.</p>`, 'Remove', async () => { await api('keyDrop', { id: i }); await load(); }),
    approve(i) { const [ref, n] = i.split('|'), m = S.acc.orders.find(o => o.ref === ref).milestones[n]; dialog(`${h2('Approve ' + esc(m.name) + '?')}<p class="muted">Our team goes on with the next step of ${esc(ref)}.</p>`, 'Approve', async () => { await api('review', { ref, index: +n, approve: true }); await load(); }); },
    back(i) { const [ref, n] = i.split('|'); dialog(`${h2('What should change?')}<label class="f">Your note<textarea name="note" required></textarea></label>`, 'Send back', async d => { await api('review', { ref, index: +n, approve: false, note: d.note }); await load(); }); },
    buy: i => toBag({ kind: 'os', id: i, months: +document.querySelector(`[data-months="${i}"]`).value })
  };
  document.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.view) { S.view = b.dataset.view; history.replaceState(null, '', '#' + S.view); draw(); document.querySelector(`[data-view="${S.view}"]`).focus(); }
    else if (b.dataset.do && (S.data || b.dataset.do === 'again')) act[b.dataset.do](b.dataset.i);
  };
  document.onchange = e => { const id = e.target.dataset.tick; if (id) run(() => api('osSave', { id, status: e.target.checked ? 'done' : 'open' })); };
  document.oninput = e => { if (e.target.id !== 'find') return; S.find = e.target.value; const at = e.target.selectionStart; draw(); $('find').focus(); $('find').setSelectionRange(at, at); };
  draw();
  if (Platform.user) load(); else if (OSPage.again) { S.error = 'Log in to open your workspace.'; draw(); }
  OSPage.again = true;
};
