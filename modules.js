// Agents, team builder and data pages. Which part runs depends on <body data-page>.
(async function () {
  'use strict';
  const { api, esc, money, read, write, cart } = Platform, $ = id => document.getElementById(id), copy = v => JSON.parse(JSON.stringify(v)), page = document.body.dataset.page;
  const details = (group, name) => `<button type="button" class="eye" data-eye="${esc(group)}" data-name="${esc(name)}" title="View details" aria-label="Details: ${esc(name)}">👁</button>`;
  const nav = [['./', 'Solutions'], ['agents.html', 'Agents', 'agents'], ['data.html', 'Data', 'data'], ['studio.html', 'Studio', 'studio'], ['os.html', 'OS', 'os'], ['./#account', 'Account'], ['./#checkout', 'Bag']];
  if (document.body.classList.contains('shell')) shell();
  else $('top').innerHTML = '<a class="brand" href="./">CRYPTICSAVANTS</a>' + nav.map(n => `<a href="${n[0]}"${page.startsWith(n[2] || '-') ? ' class="on" aria-current="page"' : ''}>${n[1]}${n[1] === 'Bag' ? ' <span id="bag"></span>' : ''}</a>`).join('') + Theme.button('btn small'); Theme.paint();
  // The frame of the V6 builders: sidebar on the left, bar on top.
  function shell() {
    const building = page === 'agents-build';
    $('side').innerHTML = `<a class="logo" href="./"><b>CRYPTICSAVANTS</b><small>Six Sigma Agency</small></a>${Theme.button('theme')}<div class="links"><a class="big" href="./#360"><span aria-hidden="true">🎯</span> 360° Campaign Builder <i class="n360"></i></a><a href="agents.html">🤖 Agent teams</a><a href="data.html">📊 Prospect data</a><a href="studio.html">🧰 Studio</a><a href="os.html"${page === 'os' ? ' aria-current="page"' : ''}>🧠 Business OS</a></div>`;
    $('top').innerHTML = `<a class="back" href="${building ? 'agents.html' : './'}">← Back</a><a class="brand" href="./">CRYPTICSAVANTS</a><div class="tabs"><a href="./">Solutions</a><a href="agents.html">Agents</a>${building ? '<a href="agent-builder.html" class="on" aria-current="page">Builder</a>' : ''}<a href="os.html"${page === 'os' ? ' class="on" aria-current="page"' : ''}>OS</a></div><div class="tools">${building ? '<button type="button" data-act="save"><span aria-hidden="true">💾</span> Save</button>' : ''}<a href="./#360"><span aria-hidden="true">🎯</span> 360 Builder <i class="n360"></i></a><a href="./#checkout" aria-label="Bag"><span aria-hidden="true">👜</span> <i id="bag"></i></a></div>${Theme.button('theme')}<a class="me" href="./#account" aria-label="Account"><span aria-hidden="true">👤</span></a>`;
  }
  const bag = () => {
    const n = cart.get().reduce((a, i) => a + (i.qty || 1), 0), c = read('cs_360', null) || {}, m = (c.services || []).length + (c.groups || []).length; $('bag').textContent = !n ? '' : $('side') ? n : `(${n})`;
    document.querySelectorAll('.n360').forEach(x => { x.textContent = m || ''; });
  };
  let timer; const say = t => { $('say').textContent = t; clearTimeout(timer); timer = setTimeout(() => { $('say').textContent = ''; }, 5000); };
  document.body.insertAdjacentHTML('beforeend', '<div id="say" role="status"></div><dialog id="box"></dialog>');
  function dialog(html, ok, onOk) {
    const b = $('box');
    b.innerHTML = `<form>${html}<p class="err" role="alert"></p><div class="actions"><button type="button" class="btn">Close</button>${ok ? `<button class="btn main">${ok}</button>` : ''}</div></form>`;
    b.querySelector('.actions .btn').onclick = () => b.close();
    b.querySelector('form').onsubmit = async e => { e.preventDefault(); const s = e.submitter; s.disabled = true; try { if (await onOk(Object.fromEntries(new FormData(e.target))) !== false) b.close(); } catch (x) { b.querySelector('.err').textContent = x.message; } finally { s.disabled = false; } };
    if (!b.open) b.showModal();
  }
  function toBag(line) {
    const r = Pricing.price(line, CS_CATALOG);
    cart.add({ id: line.kind + '-' + Date.now(), name: r.name, desc: r.desc, price: r.price, qty: 1, image: null, line }); bag();
    dialog(`<h2 style="margin:0">Added to your bag</h2><div class="kv"><span>${esc(r.name)}</span><strong>${money(r.price)}</strong></div>`, 'Go to checkout', () => { location.href = './#checkout'; });
  }
  bag();
  const draw = { agents, 'agents-build': builder, data, studio: () => {}, os: () => OSPage({ $, api, esc, money, dialog, toBag, say }) }[page];
  draw(); // built-in catalog first, live prices as soon as they arrive
  await Promise.all([Platform.load().then(() => 1).catch(() => say('Live prices could not be loaded. You can keep building.')), Platform.me()]);
  if (Platform.settings && Platform.settings.wall !== false && !read('cryptic_token', '')) return location.replace('./');
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-eye]'); if (!b) return; e.stopImmediatePropagation();
    const { eye, name } = b.dataset, o = (CS_CATALOG.agents[eye] || []).map(Pricing.opt).find(x => x.name === name) || {}, pick = b.previousElementSibling, on = pick.getAttribute('aria-pressed') === 'true';
    dialog(`<h2 style="margin:0">${esc(name)}</h2>${Details.html(Details.find(CS_CATALOG, '', eye, name) || (o.purpose && { text: o.purpose, items: [o.outcome, ...o.tasks.map(t => t.label)].filter(Boolean) }) || { text: o.help || 'Ask our team what this includes for your project.' }, eye === 'roles' ? {} : { price: o.price ? '+' + money(o.price) : 'Included' })}`, on ? '' : 'Choose this', () => { pick.click(); });
  }, true);
  if (page !== 'agents-build' || !document.activeElement || document.activeElement === document.body) draw();

  // ---- agents page ----
  function agents() {
    const a = CS_CATALOG.agents, one = r => Pricing.price({ kind: 'agents', team: [r] }, CS_CATALOG).price;
    $('teams').innerHTML = a.teams.map((t, i) => { const roles = t.roles.map(id => a.roles.find(r => r.id === id)).filter(Boolean); return roles.length ? `<article class="box"><h3>${esc(t.name)}</h3><p class="muted">${esc(t.about)}</p><ul class="plain">${roles.map(r => `<li>${esc(r.name)}: ${esc(r.outcome)}</li>`).join('')}</ul><div class="foot"><span class="price">${money(roles.reduce((s, r) => s + one(r), 0))}</span><a class="btn main small" href="agent-builder.html?team=${i}">Customize this team</a></div></article>` : ''; }).join('');
    $('roles').innerHTML = a.roles.map(r => `<article class="box"><span class="icon" aria-hidden="true">${esc(r.icon)}</span><h3>${esc(r.name)}</h3><p class="muted">${esc(r.purpose)}</p><p class="muted">Starts with: ${r.skills.map(esc).join(', ')}</p><div class="foot"><span class="price">${money(one(r))}</span><a class="btn small" href="agent-builder.html?role=${encodeURIComponent(r.id)}">Customize</a></div></article>`).join('');
  }

  // ---- team builder ----
  function builder() {
    const a = CS_CATALOG.agents, q = new URLSearchParams(location.search), KEY = 'cs_team_draft';
    const from = r => ({ name: r.name, icon: r.icon, role: r.id, tone: a.tones[0], purpose: r.purpose, outcome: r.outcome, metric: r.metric, skills: [...r.skills], knowledge: [...r.knowledge], links: '', channels: [...r.channels], cadence: r.cadence, autonomy: r.autonomy, never: '', handoff: '', tasks: copy(r.tasks) });
    const blank = () => ({ name: 'New agent', icon: '🤖', role: '', tone: a.tones[0], purpose: '', outcome: '', metric: '', skills: [], knowledge: [], links: '', channels: [], cadence: Pricing.opt(a.cadence[0]).name, autonomy: Pricing.opt(a.autonomy[0]).name, never: '', handoff: '', tasks: [] });
    let T = builder.state || read(KEY, null);
    if (!builder.state) {
      const team = a.teams[q.get('team')], role = a.roles.find(r => r.id === q.get('role')), picked = (q.get('roles') || '').split('.').map(id => a.roles.find(r => r.id === id)).filter(Boolean);
      const in360 = q.get('c360') && ((read('cs_360', null) || {}).services || []).find(s => s.id === q.get('c360'));
      if (in360) T = { name: in360.line.name, uid: in360.line.uid, team: copy(in360.line.team) };
      else if (team) T = { name: team.name, team: team.roles.map(id => a.roles.find(r => r.id === id)).filter(Boolean).map(from) };
      else if (picked.length) T = { name: 'My agent team', team: picked.map(from) };
      else if (role) T = T && T.team.length && q.has('add') ? { ...T, team: [...T.team, from(role)] } : { name: role.name, team: [from(role)] };
      if (location.search) history.replaceState(null, '', location.pathname);
      if (!T || !T.team) T = { name: 'My agent team', team: [] };
    }
    builder.state = T;
    let at = Math.min(builder.at || 0, Math.max(0, T.team.length - 1));
    const open = builder.open = builder.open || new Set([1]);
    const line = () => ({ kind: 'agents', name: T.name, team: T.team });
    const need = t => [['A name', t.name.trim()], ['An outcome', t.outcome.trim()], ['At least one skill', t.skills.length], ['At least one task', t.tasks.some(k => k.label.trim())], ['At least one source of knowledge', t.knowledge.length || t.links.trim()]];
    const opts = (key, list, many) => `<div class="opts">${list.map(Pricing.opt).map(o => `<div class="optwrap"><button type="button" class="opt" data-opt="${key}" data-many="${many ? 1 : ''}" data-v="${esc(o.name)}" aria-pressed="${[].concat(T.team[at][key]).includes(o.name)}">${esc(o.name)}${o.price ? `<small>+${money(o.price)}</small>` : ''}${o.help ? `<small>${esc(o.help)}</small>` : ''}</button>${details(key === 'tone' ? 'tones' : key, o.name)}</div>`).join('')}</div>`;
    const f = (label, key, o = {}) => `<label class="f">${label}${o.long ? `<textarea data-k="${key}" placeholder="${esc(o.ph || '')}">${esc(T.team[at][key])}</textarea>` : `<input data-k="${key}" value="${esc(T.team[at][key])}" placeholder="${esc(o.ph || '')}"${o.max ? ` maxlength="${o.max}"` : ''}>`}${o.hint ? `<small>${esc(o.hint)}</small>` : ''}</label>`;
    const MUST = ['Name and voice', 'Outcome', 'Skills', 'Tasks', 'Knowledge'];
    let n; const step = (title, info, html, done) => `<details class="step${done ? ' done' : ''}" name="step" data-n="${++n}"${open.has(n) ? ' open' : ''}><summary><i>${n}</i>${title}${MUST.includes(title) ? ' <b class="tag">Required</b>' : ''}<em>${esc(info || 'Not set')}</em></summary><div>${html}</div></details>`;

    function side() {
      write(KEY, T);
      const t = T.team[at]; let r = null; try { r = Pricing.price(line(), CS_CATALOG); } catch (e) { /* an empty team has no price */ }
      $('team').innerHTML = `<h2>Your team</h2><label class="f">Team name<input id="teamName" value="${esc(T.name)}" maxlength="80"></label>${T.team.map((x, i) => `<button type="button" class="member" data-at="${i}" aria-pressed="${i === at}"><span aria-hidden="true">${esc(x.icon)}</span><span>${esc(x.name || 'No name')}<small>${need(x).every(y => y[1]) ? 'Ready' : 'Needs details'}</small></span></button>`).join('')}<button type="button" class="btn small" data-act="add"${T.team.length > 11 ? ' disabled' : ''}>+ Add agent</button><button type="button" class="btn small" data-act="mine">My teams (${read('cs_teams', []).length})</button>`;
      const points = T.team.flatMap(need), ready = points.filter(y => y[1]).length, pct = points.length ? Math.round(ready / points.length * 100) : 0, none = T.team.length ? '' : ' disabled', tab = builder.tab || 'Summary', total = r ? money(r.price) : '$0';
      $('go').innerHTML = `<b>🚀 Let’s go to the moon!</b><div role="progressbar" aria-label="Team details filled in" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div><span>${pct}%</span>`;
      $('pill').innerHTML = `<span>Agents<b>${T.team.length}</b></span><span>Team total<b>${total}</b></span>`;
      $('cta').innerHTML = `<button type="button" class="btn" data-act="save"${none}>💾 Save Now</button><button type="button" class="btn" data-act="to360"${none}>🎯 Add to Campaign</button><button type="button" class="btn main" data-act="bag"${none}>🚀 Buy Now</button>`;
      const row = (a, b, c) => `<div class="row"><span><b>${esc(a)}</b><small>${esc(b)}</small></span><span>${esc(c || '')}</span></div>`;
      const show = {
        Summary: () => `<div class="stats"><div><span>Agents</span><b>${T.team.length}</b></div><div><span>Skills</span><b>${new Set(T.team.flatMap(x => x.skills)).size}</b></div><div><span>Tasks</span><b>${T.team.reduce((s, x) => s + x.tasks.filter(k => k.label.trim()).length, 0)}</b></div><div class="hot"><span>Investment</span><b>${total}</b></div></div>` + T.team.map((x, i) => { const m = need(x).filter(y => !y[1]).map(y => y[0].toLowerCase()); return row(x.icon + ' ' + (x.name || 'No name'), m.length ? 'Still needs ' + m.join(', ') : 'Ready', r ? money(r.each[i]) : ''); }).join(''),
        Skills: () => T.team.map(x => row(x.icon + ' ' + x.name, x.skills.join(', ') || 'No skills yet')).join(''),
        Deliverables: () => T.team.flatMap(x => x.tasks.filter(k => k.label.trim()).map(k => row(k.output || k.label, k.output ? k.label : '', x.name))).join('') || '<p class="muted">Add tasks to see what you get.</p>'
      };
      $('summary').innerHTML = `<header><b>📋 Agent Team Summary</b><span>${T.team.length === 1 ? '1 agent' : T.team.length + ' agents'}</span></header><div class="about"><strong>${esc(T.name || 'My agent team')}</strong>${t ? `<p>${esc(t.name)}: ${esc(t.purpose || 'No purpose yet.')}</p><p>${esc([t.cadence, t.autonomy].filter(Boolean).join(' • '))}</p>` : '<p>Add an agent to start.</p>'}</div><div class="view">${Object.entries({ Summary: '📋', Skills: '⭐', Deliverables: '📦' }).map(([k, i]) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}"><span aria-hidden="true">${i}</span> ${k}</button>`).join('')}</div><div class="pane">${show[tab]()}</div>`;
    }
    function form() {
      const t = T.team[at]; n = 0;
      if (!t) { $('form').innerHTML = `<div class="box"><h3>Add your first agent</h3><p class="muted">Start from a ready-made role or from nothing.</p>${start()}</div>`; return; }
      $('form').innerHTML = step('Starting point', (a.roles.find(r => r.id === t.role) || { name: 'Built from nothing' }).name, start(true), true)
        + step('Name and voice', t.name, `<div class="two">${f('Name', 'name', { max: 60 })}${f('Icon', 'icon', { max: 4, hint: 'One emoji' })}</div>${f('What is this agent for?', 'purpose', { long: 1 })}<div>${'<p class="f">Tone</p>'}${opts('tone', a.tones)}</div>`, t.name && t.purpose)
        + step('Outcome', t.outcome, f('What should it get done?', 'outcome', { ph: 'Every open lead gets a reply' }) + f('How will you measure it?', 'metric', { ph: 'Open leads with a next step' }), t.outcome)
        + step('Skills', t.skills.join(', '), opts('skills', a.skills, 1), t.skills.length)
        + step('Tasks', t.tasks.map(k => k.label).filter(Boolean).join(', '), t.tasks.map((k, i) => `<div class="task"><label class="f">Task ${i + 1}<input data-task="${i}" data-tk="label" value="${esc(k.label)}"></label><div class="two"><label class="f">What it needs<input data-task="${i}" data-tk="input" value="${esc(k.input)}"></label><label class="f">What it gives back<input data-task="${i}" data-tk="output" value="${esc(k.output)}"></label></div><button type="button" class="btn small" data-act="untask" data-i="${i}">Remove task</button></div>`).join('') + `<button type="button" class="btn small" data-act="task"${t.tasks.length > 9 ? ' disabled' : ''}>+ Add task</button>`, t.tasks.some(k => k.label))
        + step('Knowledge', t.knowledge.join(', '), opts('knowledge', a.knowledge, 1) + f('Links or notes it should know', 'links', { long: 1, hint: 'Do not put passwords or keys here. We ask for access in a safe way later.' }), t.knowledge.length || t.links)
        + step('Channels and schedule', [t.channels.join(', '), t.cadence].filter(Boolean).join(' • '), `<p class="f">Where it works</p>${opts('channels', a.channels, 1)}<p class="f">When it works</p>${opts('cadence', a.cadence)}`, t.channels.length)
        + step('Limits', t.autonomy, `<p class="f">What it may do alone</p>${opts('autonomy', a.autonomy)}${f('What must it never do?', 'never', { long: 1, ph: 'Never promise a discount' })}${f('Who takes over when it is unsure?', 'handoff', { ph: 'Name or email' })}`, t.autonomy)
        + `<div class="actions"><button type="button" class="btn small" data-act="copy"${T.team.length > 11 ? ' disabled' : ''}>Duplicate agent</button><button type="button" class="btn small" data-act="remove">Remove agent</button></div>`;
    }
    const start = replace => `<div class="opts">${a.roles.map(r => `<div class="optwrap"><button type="button" class="opt" data-start="${r.id}" data-replace="${replace ? 1 : ''}" aria-pressed="${!!replace && T.team[at].role === r.id}"><span class="ico" aria-hidden="true">${esc(r.icon)}</span>${esc(r.name)}<small class="cost">${money(Pricing.price({ kind: 'agents', team: [r] }, CS_CATALOG).price)}</small></button>${details('roles', r.name)}</div>`).join('')}<button type="button" class="opt" data-start="" data-replace="${replace ? 1 : ''}" aria-pressed="${!!replace && !T.team[at].role}"><span class="ico" aria-hidden="true">➕</span>From nothing<small class="cost">${money(a.base)}</small></button></div>`;
    const all = () => { builder.at = at; form(); side(); };
    const keep = () => { const l = read('cs_teams', []); T.uid = T.uid || Date.now(); const i = l.findIndex(x => x.uid === T.uid), x = { ...copy(T), date: new Date().toLocaleDateString() }; if (i > -1) l[i] = x; else l.push(x); store(l); };
    const store = l => { const p = account('cs_teams', l); side(); return p; };
    async function account(k, v) { write(k, v); const u = Platform.user; if (u) { u.data = { ...u.data, [k]: v }; await api('saveData', { data: u.data }).catch(e => say(e.message)); } }
    // Everything the team needs, or the first open point.
    function complete() {
      const bad = T.team.findIndex(x => need(x).some(y => !y[1])); if (bad < 0) return true;
      at = bad; const m = need(T.team[bad]).find(y => !y[1])[0], s = { 'A name': 2, 'An outcome': 3, 'At least one skill': 4, 'At least one task': 5 }[m] || 6; open.clear(); open.add(s); all(); say(`${T.team[bad].name}: ${m.toLowerCase()} is missing`); document.querySelector(`[data-n="${s}"] summary`).focus();
    }
    const act = {
      add() { dialog(`<h2 style="margin:0">Add an agent</h2>${start()}`); }, copy() { T.team.splice(at + 1, 0, { ...copy(T.team[at]), name: T.team[at].name + ' 2' }); at++; all(); },
      remove() { const x = T.team[at]; dialog(`<h2 style="margin:0">Remove ${esc(x.name)}?</h2>`, 'Remove', () => { T.team.splice(at, 1); at = Math.max(0, at - 1); all(); }); },
      task() { T.team[at].tasks.push({ label: '', input: '', output: '' }); all(); }, untask(b) { T.team[at].tasks.splice(+b.dataset.i, 1); all(); },
      save() { keep(); say(Platform.user ? 'Team saved to your account' : 'Team saved on this device. Log in to keep it in your account.'); },
      bag() { if (complete()) toBag(copy(line())); },
      // The same list the 360 builder keeps; it works out names and prices again when it opens.
      to360() {
        if (!complete()) return; T.uid = T.uid || Date.now(); write(KEY, T);
        const c = read('cs_360', null) || { name: '', services: [], groups: [], uid: null }, id = 'agents-' + T.uid, l = { ...copy(line()), uid: T.uid }, x = { id, name: T.name, price: Pricing.price(l, CS_CATALOG).price, line: l }, i = c.services.findIndex(s => s.id === id);
        if (i > -1) c.services[i] = x; else c.services.push(x); account('cs_360', c); bag();
        dialog(`<h2 style="margin:0">${i > -1 ? 'Updated in' : 'Added to'} your 360 campaign</h2><div class="kv"><span>${esc(x.name)}</span><strong>${money(x.price)}</strong></div>`, 'Open the 360 builder', () => { location.href = './#360'; });
      },
      mine() { const l = read('cs_teams', []); dialog(`<h2 style="margin:0">My teams</h2>${l.map((x, i) => `<div class="kv"><span>${esc(x.name)}<br>${x.team.length} agents • ${esc(x.date || '')}</span><span><button type="button" class="btn small" data-act="load" data-i="${i}">Open</button> <button type="button" class="btn small" data-act="forget" data-i="${i}">Delete</button></span></div>`).join('') || '<p class="muted">No saved teams yet.</p>'}<button type="button" class="btn small" data-act="fresh">Start a new team</button>`); },
      load(b) { T = builder.state = copy(read('cs_teams', [])[b.dataset.i]); at = 0; $('box').close(); all(); }, forget(b) { const l = read('cs_teams', []); l.splice(+b.dataset.i, 1); store(l); act.mine(); },
      fresh() { T = builder.state = { name: 'My agent team', team: [] }; at = 0; $('box').close(); all(); }
    };
    document.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset, t = T.team[at];
      if (d.act) return act[d.act](b);
      if (d.tab) { builder.tab = d.tab; side(); document.querySelector(`[data-tab="${d.tab}"]`).focus(); return; }
      if (d.at) { at = +d.at; return all(); }
      if (d.opt) { const y = scrollY; if (d.many) t[d.opt] = t[d.opt].includes(d.v) ? t[d.opt].filter(x => x !== d.v) : [...t[d.opt], d.v]; else t[d.opt] = d.v; all(); scrollTo(0, y); const again = [...document.querySelectorAll(`[data-opt="${d.opt}"]`)].find(x => x.dataset.v === d.v); if (again) again.focus({ preventScroll: true }); return; }
      if (d.start !== undefined) {
        const role = a.roles.find(r => r.id === d.start), fresh = role ? from(role) : blank();
        if (d.replace) { if (t.role === d.start) return; return dialog('<h2 style="margin:0">Start this agent over?</h2><p class="muted">Its current answers are replaced.</p>', 'Start over', () => { T.team[at] = fresh; all(); }); }
        T.team.push(fresh); at = T.team.length - 1; open.clear(); open.add(2); if ($('box').open) $('box').close(); all();
      }
    };
    document.oninput = e => { const i = e.target, d = i.dataset, t = T.team[at]; if (i.id === 'teamName') { T.name = i.value; write(KEY, T); return; } if (d.k) t[d.k] = i.value; else if (d.tk) t.tasks[d.task][d.tk] = i.value; else return; side(); };
    document.onchange = e => { if (e.target.id === 'teamName') side(); };
    document.addEventListener('toggle', e => { const k = +(e.target.dataset || {}).n; if (k) open[e.target.open ? 'add' : 'delete'](k); }, true);
    // the picture of the AI Agents solution shows another company's logo
    const slides = ((CS_CATALOG.services.find(s => s.id === 'api-godz') || {}).slides || []).filter(u => /^https:/.test(u));
    $('banner').innerHTML = slides.length ? `<img src="${esc(slides[0].replace('w=400', 'w=1200'))}" alt="">` : '';
    all();
  }

  // ---- data page ----
  function data() {
    const list = CS_CATALOG.data.products.filter(p => p.active), groups = ['All', ...new Set(list.map(p => p.group))];
    let g = data.group || 'All';
    const show = () => {
      $('groups').innerHTML = groups.map(x => `<button type="button" class="btn small" data-g="${esc(x)}" aria-pressed="${x === g}"${x === g ? ' style="border-color:var(--red)"' : ''}>${esc(x)}</button>`).join('');
      $('products').innerHTML = list.filter(p => g === 'All' || p.group === g).map(p => `<article class="box"><span class="icon" aria-hidden="true">${esc(p.icon)}</span><h3>${esc(p.name)}</h3><p class="muted">${esc(p.about)}</p><p class="muted">${p.min} to ${p.max.toLocaleString()} per order, as CSV</p><div class="foot"><span class="price">${p.pricePer == null ? 'Price on request' : money(p.pricePer) + ' per ' + esc(p.unit)}</span><button type="button" class="btn main small" data-p="${p.id}">${p.pricePer == null ? 'Ask for a quote' : 'Set up'}</button></div></article>`).join('') || '<p class="muted">No data pulls are open right now.</p>';
    };
    show();
    document.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.g) { data.group = g = b.dataset.g; show(); } if (b.dataset.p) setup(list.find(p => p.id === b.dataset.p)); };
    function setup(p) {
      const quote = p.pricePer == null, many = x => /list|urls|lines/.test(x.type);
      const input = x => { const at = `name="${esc(x.key)}"${x.required ? ' required' : ''}`, v = esc(x.default ?? ''); return x.type === 'toggle' ? `<label class="f check"><input type="checkbox" ${at.replace(' required', '')}${x.default ? ' checked' : ''}>${esc(x.label)}</label>` : `<label class="f">${esc(x.label)}${many(x) ? `<textarea ${at}></textarea>` : x.type === 'select' ? `<select ${at}>${x.options.map(o => `<option${o === x.default ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>` : `<input ${at} type="${x.type === 'number' ? 'number' : 'text'}" value="${v}">`}${x.help ? `<small>${esc(x.help)}</small>` : ''}</label>`; };
      const main = p.fields.filter(x => x.required || x.visible), more = p.fields.filter(x => !main.includes(x));
      const gather = d => { const input = {}; p.fields.forEach(x => { input[x.key] = many(x) ? String(d[x.key] || '').split('\n').map(y => y.trim()).filter(Boolean) : x.type === 'toggle' ? !!d[x.key] : x.type === 'number' ? (d[x.key] === '' ? undefined : Number(d[x.key])) : d[x.key]; }); return { kind: 'data', id: p.id, input, limit: Number(d.limit__) || p.min }; };
      dialog(`<h2 style="margin:0">${esc(p.name)}</h2>${main.map(input).join('')}${p.limitKey ? `<label class="f">How many, at most<input name="limit__" type="number" min="${p.min}" max="${p.max}" value="${Math.min(p.max, Math.max(p.min, 100))}" required><small>${p.min} to ${p.max}. You may get fewer when fewer exist.</small></label>` : ''}${more.length ? `<details class="step"><summary>More options</summary><div>${more.map(input).join('')}</div></details>` : ''}${quote ? `<label class="f">Your email<input name="email__" type="email" autocomplete="email" required value="${esc(Platform.user ? Platform.user.email : '')}"></label>` : `<div class="sum total"><span>Total</span><span id="dataTotal"></span></div>`}`,
        quote ? 'Ask for a quote' : 'Add to bag', async d => {
          const l = gather(d); for (const x of p.fields) if (x.type === 'urls' && l.input[x.key].some(u => !/^https?:\/\/\S+$/i.test(u))) throw new Error('Each website must start with http:// or https://.');
          if (!quote) { setTimeout(() => toBag(l)); return; }
          await api('send', { kind: 'data', email: d.email__, data: { product: p.name, size: Pricing.dataCount(p, l), details: l.input } });
          setTimeout(() => dialog(`<h2 style="margin:0">Request sent</h2><p class="muted">We reply to ${esc(d.email__)} with a price.${Platform.user ? ' It also shows in your account.' : ''}</p>`));
        });
      if (!quote) { const form = $('box').querySelector('form'), up = () => { $('dataTotal').textContent = money(Pricing.price(gather(Object.fromEntries(new FormData(form))), CS_CATALOG).price); }; form.oninput = up; up(); }
    }
  }
})();
