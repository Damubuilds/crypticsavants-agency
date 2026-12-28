// Tables, the task board and the chats of the OS page. os.js hands over its helpers and mixes the result into its views and actions.
'use strict';
window.OSTables = function ({ S, $, api, esc, part, row, btn, dialog, h2, none, say, draw, load, run, run2, later, me, kind, crew, due, startTalk, money }) {
  const TYPES = { text: 'Text', long: 'Long text', number: 'Number', money: 'Money in $', select: 'One choice', tags: 'Tags', date: 'Date', check: 'Checkbox', email: 'Email', phone: 'Phone', link: 'Link' };
  const opts = (l, now) => l.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(now ?? '') ? ' selected' : ''}>${esc(t)}</option>`).join(''), tabs = (l, now, act) => `<div class="seg" role="group">${l.map(([k, t, i]) => `<button type="button" data-do="${act}" data-i="${k}" aria-pressed="${k === now}">${Icon(i)}${t}</button>`).join('')}</div>`;
  const at = d => new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }), search = (label) => `<input id="find" type="search" placeholder="${label}" aria-label="${label}" value="${esc(S.find)}">`;
  const show = v => (Array.isArray(v) ? v.join(', ') : v === true ? 'Yes' : v === false || v == null ? '' : String(v));

  // ---- tables ----
  const T = () => S.tab, choices = () => T().table.cols.filter(c => c.type === 'select'), cell = (r, c) => r.data[c.id], fixed = () => !!T().table.source;
  function rows() {
    const t = T(), w = S.find.toLowerCase().split(/\s+/).filter(Boolean), l = t.rows.filter(r => w.every(x => Object.values(r.data).map(show).join(' ').toLowerCase().includes(x)) && (!t.only || cell(r, { id: t.only[0] }) === t.only[1]));
    if (!t.sort) return l; const c = t.table.cols.find(x => x.id === t.sort[0]); if (!c) return l; const n = /number|money/.test(c.type);
    // Empty cells stay at the end in both directions.
    return [...l].sort((a, b) => { const x = cell(a, c), y = cell(b, c), e = v => v == null || v === '' || v === false; if (e(x) || e(y)) return e(x) - e(y); return (n ? x - y : show(x).localeCompare(show(y), undefined, { numeric: true, sensitivity: 'base' })) * t.sort[1]; });
  }
  const field = (r, c, id, big) => {
    const v = r ? cell(r, c) : '', a = `${id ? `id="${id}" ` : ''}${big ? `name="${c.id}"` : `data-cell="${r.id}|${c.id}" aria-label="${esc(c.name)}"`}${fixed() ? ' disabled' : ''}`;
    if (c.type === 'check') return `<input type="checkbox" ${a}${v ? ' checked' : ''}>`; if (c.type === 'select') return `<select ${a}><option value=""></option>${opts(c.options.map(o => [o, o]), v)}</select>`;
    if (c.type === 'long') return big ? `<textarea ${a} style="min-height:140px">${esc(show(v))}</textarea>` : `<button type="button" class="cell" data-do="rowOpen" data-i="${r.id}">${esc(show(v).slice(0, 80)) || '&nbsp;'}</button>`;
    return `<input ${a} type="${{ date: 'date', number: 'number', money: 'number', email: 'email', phone: 'tel' }[c.type] || 'text'}"${/number|money/.test(c.type) ? ' step="any"' : ''} value="${esc(show(v))}"${c.type === 'tags' && big ? ' placeholder="One, two"' : ''}>`;
  };
  function grid(l) {
    const t = T(), cols = t.table.cols, part1 = l.slice(0, t.most);
    return `<div class="grid" tabindex="0" role="region" aria-label="${esc(t.table.name)}"><table><thead><tr><th aria-label="Open"></th>${cols.map(c => `<th aria-sort="${t.sort && t.sort[0] === c.id ? (t.sort[1] > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" data-do="tabSort" data-i="${c.id}">${esc(c.name)}<small>${TYPES[c.type]}</small></button></th>`).join('')}</tr></thead>
      <tbody>${part1.map((r, i) => `<tr><td><button type="button" class="quiet" data-do="rowOpen" data-i="${r.id}" aria-label="Open row ${i + 1}">${Icon('edit')}</button></td>${cols.map(c => `<td class="${c.type}">${field(r, c, 'c-' + r.id + '-' + c.id)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      ${l.length > t.most ? btn(`Show more (${(l.length - t.most).toLocaleString()} left)`, 'tabMore') : ''}${l.length ? '' : none(S.find || t.only ? 'No row fits.' : 'No rows yet.')}`;
  }
  function board(l) {
    const t = T(), c = choices().find(x => x.id === t.by) || choices()[0], first = t.table.cols[0], rest = t.table.cols.filter(x => x !== c && x !== first && x.type !== 'long').slice(0, 3);
    return `<div class="board free">${[...c.options, ''].map(o => { const in_ = l.filter(r => (cell(r, c) || '') === o); return !o && !in_.length ? '' : `<section data-stage="${esc(o)}" aria-label="${esc(o || 'Empty')}"><h3 class="kick">${esc(o || 'Empty')}<span>${in_.length}</span></h3>${in_.slice(0, 100).map(r => `<button type="button" class="card" draggable="${!fixed()}" data-do="rowOpen" data-i="${r.id}"><b>${esc(show(cell(r, first))) || 'No name'}</b>${rest.map(x => (show(cell(r, x)) ? `<small>${esc(x.name)}: ${esc(x.type === 'money' ? money(cell(r, x)) : show(cell(r, x)).slice(0, 60))}</small>` : '')).join('')}</button>`).join('')}</section>`; }).join('')}</div>`;
  }
  const linkText = l => (!l ? '' : (l.sheet ? 'Google Sheet' : 'Airtable') + (l.error ? ': ' + l.error : l.at ? (l.way === 'push' ? ', sent ' : ', read ') + at(l.at) : ''));
  const views = {
    tables() {
      const t = T(), l = S.data.tables;
      if (!t) return part('Tables', btn('Import', 'tabImport') + btn('+ New table', 'tabNew', undefined, 'main'), `<p class="muted">Your own database. Agents, workflows and your AI apps read and write here too, and a table can stay in step with Airtable or a Google Sheet.</p>${l.length ? `<div class="cards">${l.map(x => `<button type="button" class="box pick" data-do="tabOpen" data-i="${x.id}">${Icon('table')}<b>${esc(x.name)}</b><small>${x.rows.toLocaleString()} row${x.rows === 1 ? '' : 's'}, ${x.cols.length} column${x.cols.length === 1 ? '' : 's'}</small>${x.link ? `<small${x.link.error ? ' class="bad"' : ''}>${esc(linkText(x.link))}</small>` : ''}</button>`).join('')}</div>` : none('No tables yet. Make one, or import a CSV, an Excel file or a Google Sheet.')}`)
        + (l.some(x => x.source) ? '' : part('SOPs and files as a table', btn('Make it', 'tabDocs'), '<p class="muted">Lists everything under Files and SOPs, so you can also keep it in Airtable.</p>'));
      const c = choices(), all = rows(), b = t.mode === 'board' && c.length;
      return `<div class="part tabhead"><header><button type="button" class="quiet" data-do="tabClose" aria-label="All tables">${Icon('back')}</button><h2>${esc(t.table.name)}</h2><div class="acts">${fixed() ? btn('Read again', 'tabDocs') : btn('Columns', 'tabCols')}${btn('Connect', 'tabLink')}${btn('Export', 'tabCsv')}${btn('Delete', 'drop', t.table.id + '|table')}${fixed() ? '' : btn('+ Add row', 'rowNew', undefined, 'main')}</div></header>
        <div class="tabbar">${search('Search')}${c.length ? tabs([['grid', 'Grid', 'table'], ['board', 'Board', 'flow']], b ? 'board' : 'grid', 'tabMode') : ''}${c.length ? `<select id="tabOnly" aria-label="Show"><option value="">All rows</option>${c.map(x => `<optgroup label="${esc(x.name)}">${x.options.map(o => `<option value="${esc(x.id + '|' + o)}"${t.only && t.only[0] === x.id && t.only[1] === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</optgroup>`).join('')}</select>` : ''}${b && c.length > 1 ? `<select id="tabBy" aria-label="Columns of the board">${opts(c.map(x => [x.id, 'By ' + x.name]), t.by)}</select>` : ''}<small class="muted">${all.length.toLocaleString()} row${all.length === 1 ? '' : 's'}</small></div>
        ${t.table.link ? `<p class="muted${t.table.link.error ? ' bad' : ''}">${esc(linkText(t.table.link))}</p>` : ''}</div>${b ? board(all) : `<div class="part flat">${grid(all)}</div>`}`;
    },
    // ---- tasks ----
    tasks() {
      const all = kind('task'), lists = [...new Set(all.map(t => t.more.list).filter(Boolean))].sort(), w = S.find.toLowerCase().split(/\s+/).filter(Boolean), RANK = { urgent: 0, high: 1, normal: 2, '': 3, low: 4 };
      if (S.list && !lists.includes(S.list)) S.list = '';
      const l = all.filter(t => (!S.list || t.more.list === S.list) && w.every(x => [t.title, t.body, t.more.who, t.more.list].join(' ').toLowerCase().includes(x))).sort((a, b) => RANK[a.more.priority || ''] - RANK[b.more.priority || ''] || (a.due || '9').localeCompare(b.due || '9'));
      const STATUS = { open: 'Open', doing: 'In progress', done: 'Done' }, of = s => l.filter(t => t.status === s), mode = S.taskMode || 'board';
      const head = `<div class="part tabhead"><header><h2>Tasks</h2><div class="acts">${btn('Let Operations plan', 'to', 'operations|Plan this for me as tasks with a list, a priority, a date and steps: ')}${btn('+ Add task', 'task', undefined, 'main')}</div></header><div class="tabbar">${search('Search tasks')}${tabs([['board', 'Board', 'flow'], ['list', 'List', 'list']], mode, 'taskMode')}</div>${lists.length ? `<div class="chips">${['', ...lists].map(x => `<button type="button" data-do="taskList" data-i="${esc(x)}" aria-pressed="${S.list === x || (!S.list && !x)}">${esc(x || 'All lists')}</button>`).join('')}</div>` : ''}</div>`;
      if (!all.length) return head + `<div class="part flat">${none('No tasks yet. What has to be done first?')}</div>`;
      if (mode === 'list') return head + `<div class="part flat">${Object.keys(STATUS).map(s => (of(s).length ? `<h3 class="kick">${STATUS[s]} (${of(s).length})</h3>${of(s).slice(0, s === 'done' ? 30 : 999).map(line).join('')}` : '')).join('') || none('No task fits.')}</div>`;
      return head + `<div class="board three">${Object.keys(STATUS).map(s => `<section data-stage="${s}" aria-label="${STATUS[s]}"><h3 class="kick">${STATUS[s]}<span>${of(s).length}</span></h3>${of(s).slice(0, s === 'done' ? 30 : 300).map(t => `<button type="button" class="card" draggable="true" data-do="edit" data-i="${t.id}">${flag(t)}<b>${esc(t.title)}</b>${small(t)}</button>`).join('')}</section>`).join('')}</div>`;
    }
  };
  const LEVEL = { urgent: 'Urgent', high: 'High', normal: 'Normal', low: 'Low' }, flag = t => (LEVEL[t.more.priority] ? `<span class="flag ${t.more.priority}">${LEVEL[t.more.priority]}</span>` : ''), done = t => (t.more.steps || []).filter(s => s.done).length;
  const small = t => { const l = [due(t), t.more.who, t.more.list, (t.more.steps || []).length ? done(t) + ' of ' + t.more.steps.length + ' steps' : ''].filter(Boolean); return l.length ? `<small>${esc(l.join(' • '))}</small>` : ''; };
  const line = t => `<div class="row"><label class="tick"><input type="checkbox" data-tick="${t.id}"${t.status === 'done' ? ' checked' : ''} aria-label="Done: ${esc(t.title)}"></label><span class="grow"><b>${esc(t.title)}</b>${small(t)}</span>${flag(t)}<span class="acts">${btn('Open', 'edit', t.id)}</span></div>`;
  function task(x) {
    const m = (x && x.more) || {}, steps = m.steps || [], lists = [...new Set(kind('task').map(t => t.more.list).filter(Boolean))];
    dialog(`${h2(x ? 'Task' : 'New task')}<label class="f">Title<input name="title" required maxlength="200" value="${esc(x && x.title)}"></label><label class="f">Details<textarea name="body">${esc(x && x.body)}</textarea></label>
      <div class="two"><label class="f">Status<select name="status">${opts([['open', 'Open'], ['doing', 'In progress'], ['done', 'Done']], x ? x.status : 'open')}</select></label><label class="f">Priority<select name="priority">${opts([['', 'None'], ...Object.entries(LEVEL)], m.priority)}</select></label></div>
      <div class="two"><label class="f">Due<input name="due" type="date" value="${esc(x && x.due)}"></label><label class="f">Who<input name="who" maxlength="80" list="crewList" value="${esc(m.who)}"></label></div><datalist id="crewList">${crew().map(d => `<option value="${esc(d.name)}">`).join('')}</datalist>
      <label class="f">List<input name="list" maxlength="60" list="taskLists" value="${esc(x ? m.list : S.list)}" placeholder="Website launch"></label><datalist id="taskLists">${lists.map(l => `<option value="${esc(l)}">`).join('')}</datalist>
      <fieldset class="f steps1"><legend>Steps</legend>${steps.map((s, i) => `<span><input type="checkbox" name="d${i}"${s.done ? ' checked' : ''} aria-label="Done: ${esc(s.t)}"><input name="s${i}" maxlength="200" value="${esc(s.t)}" aria-label="Step ${i + 1}"></span>`).join('')}<textarea name="more" aria-label="New steps, one per line" placeholder="New steps, one per line"></textarea></fieldset>
      ${x ? `<div class="acts left">${btn('Give it to an agent', 'giveTask', x.id)}${btn('Delete', 'drop', x.id)}</div>` : ''}`, 'Save', async d => {
      await api('osSave', { id: x && x.id, kind: 'task', title: d.title, body: d.body, status: d.status, due: d.due, priority: d.priority, who: d.who, list: d.list, steps: [...steps.map((_, i) => ({ t: d['s' + i], done: !!d['d' + i] })), ...d.more.split('\n').map(t => ({ t, done: false }))] }); await load();
    });
  }

  // ---- the windows of a table ----
  async function open(id) { const g = await api('osTable', { id }); S.tab = { ...g, most: 100, mode: 'grid' }; S.find = ''; draw(); scrollTo(0, 0); }
  async function again() { const t = T(), g = await api('osTable', { id: t.table.id }); if (T() === t) Object.assign(t, g); await load(); }
  function rowForm(r) {
    const t = T(), cols = t.table.cols;
    dialog(`${h2(r ? esc(show(cell(r, cols[0]))) || 'Row' : 'New row')}${cols.map(c => (c.type === 'check' ? `<label class="f check">${field(r, c, '', true)}<span>${esc(c.name)}</span></label>` : `<label class="f">${esc(c.name)}${field(r, c, '', true)}</label>`)).join('')}${r ? `<p class="muted">Changed ${at(r.updated)}${r.by ? ' by ' + esc(r.by) : ''}</p>${fixed() ? '' : btn('Delete', 'rowOut', r.id)}` : ''}`, fixed() ? '' : 'Save', async d => {
      // A long text is cut in tables that come from files, so those are never saved from here.
      await api('osRow', { table: t.table.id, id: r && r.id, data: Object.fromEntries(cols.map(c => [c.id, c.type === 'check' ? !!d[c.id] : d[c.id]])) }); await again();
    });
  }
  function colsForm(name, cols) {
    const t = T(), take = () => { const f = $('box').querySelector('form').elements; return [f.name.value, cols.map((c, i) => ({ id: c.id, name: f['n' + i].value, type: i ? f['t' + i].value : 'text', options: f['o' + i] ? f['o' + i].value.split(',').map(o => o.trim()).filter(Boolean) : c.options }))]; };
    dialog(`${h2(t ? 'Columns' : 'New table')}<label class="f">Name of the table<input name="name" required maxlength="120" value="${esc(name)}"></label><fieldset class="f cols1"><legend>Columns</legend>${cols.map((c, i) => `<div><input name="n${i}" required maxlength="80" value="${esc(c.name)}" aria-label="Name of column ${i + 1}">${i ? `<select name="t${i}" data-coltype aria-label="Type of ${esc(c.name)}">${opts(Object.entries(TYPES), c.type)}</select><button type="button" class="quiet" data-do="colOut" data-i="${i}" aria-label="Remove ${esc(c.name || 'column')}">${Icon('close')}</button>` : '<small class="muted">Names the row</small>'}${c.type === 'select' ? `<input name="o${i}" required value="${esc((c.options || []).join(', '))}" placeholder="Choices: New, In progress, Done" aria-label="Choices of ${esc(c.name)}">` : ''}</div>`).join('')}</fieldset>${btn('+ Add a column', 'colAdd')}${t ? '<p class="muted">Values that do not fit a new type are emptied. A removed column loses its values.</p>' : ''}`, 'Save', async () => {
      const [n, l] = take(), r = await api('osTableSave', { id: t && t.table.id, name: n, cols: l }); if (t) return again(); await load(); later(() => run2(() => open(r.table.id)));
    });
    S.cols = f => { const [n, l] = take(); colsForm(n, f ? f(l) : l); };
  }
  const bytes = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(f); });
  function bring() {
    const t = T(); dialog(`${h2(t ? 'Import rows' : 'Import a table')}${t ? '' : '<label class="f">Name<input name="name" maxlength="120" placeholder="Clients"></label>'}<label class="f">File, CSV or Excel<input name="file" type="file" accept=".csv,.tsv,.txt,.xlsx"></label><label class="f">or the link of a Google Sheet<input name="sheet" type="url" placeholder="https://docs.google.com/spreadsheets/d/..."></label><p class="muted">The first line has to hold the column names. A Google Sheet has to be open to everyone with the link.</p>`, 'Import', async d => {
      const f = d.file && d.file.size ? d.file : null; if (!f && !d.sheet) throw new Error('Choose a file or paste a link.'); if (f && f.size > 2e6) throw new Error('A file can have up to 2 MB.');
      const r = await api('osImport', { table: t && t.table.id, name: d.name || (f && f.name.replace(/\.\w+$/, '')), ...(f ? (/\.xlsx$/i.test(f.name) ? { xlsx: await bytes(f) } : { csv: await f.text() }) : { sheet: d.sheet }) }); await load(); say(r.table.added.toLocaleString() + ' rows added'); later(() => run2(() => open(r.table.id)));
    });
  }
  function linkForm() {
    const t = T().table, l = t.link, hook = new URL(window.CS_API + '/hook/' + t.hook, location.href).href;
    dialog(`${h2('Connect ' + esc(t.name))}${l ? `<p class="muted${l.error ? ' bad' : ''}">${esc(linkText(l))}</p><div class="acts left">${btn('Sync now', 'tabSync', undefined, 'main')}${btn('Disconnect', 'tabUnlink')}</div>` : me() ? '' : `<label class="f">With<select name="with" data-with>${opts([['air', 'Airtable'], ...(fixed() ? [] : [['sheet', 'Google Sheet']])], 'air')}</select></label>
      <div data-on="air" class="stack"><label class="f">Link of the base<input name="base" placeholder="https://airtable.com/app..."></label><label class="f">Table in Airtable<input name="table" maxlength="120" value="${esc(t.name)}"></label><label class="f">Airtable token<input name="key" type="password" autocomplete="off"></label><p class="muted">Make a token at airtable.com/create/tokens for this base only, with data.records:read, data.records:write, schema.bases:read and schema.bases:write.</p>${fixed() ? '' : `<label class="f">Which side leads?<select name="way">${opts([['pull', 'Airtable: its rows come here'], ['push', 'This table: its rows go to Airtable']], 'pull')}</select></label>`}</div>
      <div data-on="sheet" class="stack" hidden><label class="f">Link of the Google Sheet<input name="sheet" placeholder="https://docs.google.com/spreadsheets/d/..."></label><p class="muted">The sheet leads: its rows come here. It has to be open to everyone with the link.</p></div><label class="f check"><input type="checkbox" name="auto" checked><span>Repeat this every hour</span></label>`}
      ${fixed() ? '' : `<h3 class="kick">Send rows from anywhere</h3><p class="muted">Post JSON with your column names to this address, from a form, a script, n8n, Make, Zapier or Pabbly. Whoever has it can add rows.</p><pre>${esc(hook)}</pre><div class="acts left">${btn('Copy address', 'copy', hook)}${btn('Copy an example', 'copy', `curl -X POST "${hook}" -H "content-type: application/json" -d '${JSON.stringify({ [t.cols[0].name]: 'Ann' })}'`)}${btn('Import rows', 'tabImportHere')}</div>`}`,
    l || me() ? '' : 'Connect', async d => { await api('osTableLink', { id: t.id, auto: !!d.auto, ...(d.with === 'sheet' ? { sheet: d.sheet } : { base: d.base, table: d.table, key: d.key, way: d.way }) }); await again(); say('Connected'); });
  }
  function csv() {
    const { table: t } = T(), safe = (v, c) => { let s = show(v); if (/^[=+\-@\t]/.test(s) && !/number|money|phone/.test(c.type)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }; // a cell that starts like a formula would run in Excel
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob(['\uFEFF' + [t.cols.map(c => safe(c.name, c)).join(','), ...rows().map(r => t.cols.map(c => safe(cell(r, c), c)).join(','))].join('\n')], { type: 'text/csv' })), download: t.name.replace(/[^\w -]+/g, '') + '.csv' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function setCell(r, id, value) {
    const old = r.data[id]; r.data[id] = value; try { Object.assign(r, (await api('osRow', { table: T().table.id, id: r.id, data: { [id]: value } })).row); return true; } catch (e) { r.data[id] = old; say(e.message); draw(); return false; }
  }

  // ---- Slack, Discord and WhatsApp ----
  const chats = () => part('Run it from chat', '', `<p class="muted">Write /os in Slack or Discord, or a message in WhatsApp, and an agent answers there. Actions that need your yes still wait here.</p><div class="cards apps">${[['slack', 'Slack', '#611f69'], ['discord', 'Discord', '#5865f2'], ['whatsapp', 'WhatsApp', '#128c4a']].map(([k, n, c]) => { const x = S.data.chats.find(y => y.kind === k); return `<button type="button" class="box app" data-do="chat" data-i="${k}"><span class="mark big" style="--c:${c}" aria-hidden="true">${n[0]}</span><span><b>${n}</b><small>${x ? (x.ready ? (x.used ? 'In use' : 'Ready, waits for the first message') : 'Waits for the signing secret') : k === 'whatsapp' ? 'Give work with a message' : 'Give work with /os'}</small></span></button>`; }).join('')}</div>`);
  function whatsapp() {
    const x = S.data.chats.find(y => y.kind === 'whatsapp'), who = `<label class="f">Who answers?<select name="dept">${opts(crew().map(d => [d.id, d.name]), x ? x.dept : 'command')}</select></label><label class="f">Phone numbers that may use it, one per line<textarea name="people" required placeholder="+1 555 010 2030">${esc(x ? x.people.map(n => '+' + n).join('\n') : '')}</textarea></label><p class="muted">Write each number with its country code. Everybody else gets no answer.</p>`;
    dialog(`${h2('WhatsApp')}${x ? `<ol class="muted"><li>In your Meta app, open WhatsApp, Configuration.</li><li>Paste this address as callback URL and this word as verify token.</li><li>Subscribe to the field "messages".</li></ol><pre class="line">${esc(x.hook)}</pre><pre class="line">${esc(x.word)}</pre><div class="acts left">${btn('Copy address', 'copy', x.hook)}${btn('Copy word', 'copy', x.word)}</div><p class="muted">Then write to ${esc(x.name)} in WhatsApp.</p>`
      : '<ol class="muted"><li>Make a business app with WhatsApp at <a href="https://developers.facebook.com/apps" target="_blank" rel="noopener">developers.facebook.com</a>.</li><li>Copy the phone number ID under WhatsApp, API Setup.</li><li>Make a lasting access token with a system user in your Meta business settings. The one Meta shows first ends after a day.</li><li>Copy the app secret under App settings, Basic.</li></ol><label class="f">Phone number ID<input name="phone" required inputmode="numeric"></label>'}
      <label class="f">Access token<input name="token" type="password" autocomplete="off"${x ? ' placeholder="Saved"' : ' required'}></label>${x ? '' : '<label class="f">App secret<input name="secret" type="password" autocomplete="off" required></label>'}${who}${x ? btn('Remove', 'chatOut', x.id) : ''}`, x ? 'Save' : 'Set it up', async d => { await api('osChatSave', { ...d, kind: 'whatsapp', id: x && x.id }); await load(); if (x) say('Saved'); else later(whatsapp); });
  }
  function chat(k) {
    if (k === 'whatsapp') return whatsapp();
    const x = S.data.chats.find(y => y.kind === k), slack = k === 'slack', who = `<label class="f">Who answers?<select name="dept">${opts(crew().map(d => [d.id, d.name]), x ? x.dept : 'command')}</select></label><label class="f check"><input type="checkbox" name="open"${x && x.open ? ' checked' : ''}><span>Everyone in the channel sees the answers. Otherwise only the person who asked does.</span></label>`;
    const people = `<p class="muted">${slack ? 'Everyone in your Slack workspace can use the command and read what your agents know.' : 'At first only admins of the server can use the command. Allow others in Discord under Server Settings, Integrations.'}</p>`, back = new URL('connected.html', location.href).href, save = d => api('osChatSave', { ...d, open: !!d.open, kind: k, id: x && x.id, back });
    if (!x && slack) return dialog(`${h2('Slack')}<p class="muted">We prepare a Slack app for you with everything filled in. You make it in your own Slack, so nobody else is in between.</p>${who}${people}`, 'Next', async d => { await save(d); await load(); later(() => chat(k)); });
    if (!x) return dialog(`${h2('Discord')}<ol class="muted"><li>Make an app at <a href="https://discord.com/developers/applications" target="_blank" rel="noopener">discord.com/developers</a>.</li><li>Open Bot, choose Reset Token and copy it.</li><li>Paste it here. We use it once to set up the command and do not keep it.</li></ol><label class="f">Bot token<input name="token" type="password" autocomplete="off" required></label>${who}${people}`, 'Set it up', async d => { await save(d); await load(); later(() => chat(k)); });
    dialog(`${h2(slack ? 'Slack' : 'Discord')}${slack ? `<ol class="muted"><li><a href="${esc(x.setup)}" target="_blank" rel="noopener">Make the Slack app</a>. Everything is filled in: choose your workspace and confirm.</li><li>Install it to your workspace.</li><li>Copy the signing secret under Basic Information.</li></ol><label class="f">Signing secret<input name="secret" type="password" autocomplete="off"${x.ready ? ' placeholder="Saved"' : ' required'}></label>` : `<p><a class="btn main" href="${esc(x.install)}" target="_blank" rel="noopener">Add ${esc(x.name)} to your server</a></p><p class="muted">Use the command in your own server first. It then works in that server only.</p>`}${who}${people}${btn('Remove', 'chatOut', x.id)}`, 'Save', async d => { await save(d); await load(); say('Saved'); });
  }
  // An app that only lets in apps registered with it.
  const ownApp = (a, plug) => { const back = new URL('connected.html', location.href).href; dialog(`${h2('Connect ' + esc(a.name))}<p class="muted">${esc(a.login.help)}</p><a class="btn small" href="${esc(a.login.at)}" target="_blank" rel="noopener">Open ${esc(new URL(a.login.at).host)}</a><label class="f">Redirect address<span class="copyline"><code>${esc(back)}</code>${btn('Copy', 'copy', back)}</span></label><label class="f">Client ID<input name="client" autocomplete="off" required></label><label class="f">Client secret<input name="secret" type="password" autocomplete="off" required></label>`, 'Connect', d => plug({ app: a.id, client: d.client, secret: d.secret })); };

  const act = {
    tabOpen: i => run2(() => open(i)), tabClose: () => { S.tab = null; S.find = ''; draw(); }, tabNew: () => colsForm('', [{ name: 'Name', type: 'text' }, { name: 'Status', type: 'select', options: ['New', 'In progress', 'Done'] }]), tabCols: () => colsForm(T().table.name, T().table.cols),
    colAdd: () => S.cols(l => [...l, { name: '', type: 'text' }]), colOut: i => S.cols(l => l.filter((_, k) => k !== +i)), tabMode: k => { T().mode = k; draw(); }, tabMore: () => { T().most += 200; draw(); },
    tabSort: i => { const s = T().sort; T().sort = !s || s[0] !== i ? [i, 1] : s[1] > 0 ? [i, -1] : null; draw(); }, tabImport: bring, tabImportHere: () => { $('box').close(); later(bring); }, tabCsv: csv, tabLink: linkForm,
    tabDocs: () => run2(async () => { const { table: t } = await api('osTableDocs'); await load(); await open(t.id); }), tabSync: () => { $('box').close(); run2(async () => { try { await api('osTableSync', { id: T().table.id }); say('In step'); } finally { await again(); } }); }, tabUnlink: () => { $('box').close(); run2(async () => { await api('osTableLink', { id: T().table.id, off: true }); await again(); say('Disconnected. The rows stay.'); }); },
    rowNew: () => rowForm(null), rowOpen: i => rowForm(T().rows.find(r => r.id === i)), rowOut: i => { $('box').close(); later(() => dialog(`${h2('Delete this row?')}<p class="muted">This cannot be undone.</p>`, 'Delete', async () => { await api('osRowDrop', { table: T().table.id, ids: [i] }); await again(); })); },
    taskMode: k => { S.taskMode = k; draw(); }, taskList: l => { S.list = l; draw(); }, chat, chatOut: i => { $('box').close(); run(() => api('osChatDrop', { id: i }), 'Removed'); },
    giveTask: i => { const t = S.data.items.find(x => x.id === i), d = crew().find(c => c.name.toLowerCase() === (t.more.who || '').toLowerCase()); $('box').close(); run2(() => startTalk(d ? d.id : 'command', `Work on the task "${t.title}" (ID ${t.id}). Read it with list_tasks and set it to doing with update_task. Mark its steps as done while you go. Set it to done only when everything is finished, and tell me what you did.`)); }
  };
  // Returns true when the change belongs to this file.
  function change(e) {
    const x = e.target, d = x.dataset;
    if (d.cell) { const [r, c] = d.cell.split('|'), o = T().rows.find(y => y.id === r); setCell(o, c, x.type === 'checkbox' ? x.checked : x.value).then(ok => { if (ok && x.isConnected && x.type !== 'checkbox') x.value = show(o.data[c]); }); return true; }
    if ('coltype' in d) { S.cols(); return true; } if ('with' in d) { $('box').querySelectorAll('[data-on]').forEach(y => { y.hidden = y.dataset.on !== x.value; }); return true; }
    if (x.id === 'tabOnly') { const i = x.value.indexOf('|'); T().only = i > 0 ? [x.value.slice(0, i), x.value.slice(i + 1)] : null; draw(); return true; } if (x.id === 'tabBy') { T().by = x.value; draw(); return true; } return false;
  }
  function dropped(id, stage) {
    if (S.view === 'tasks') { const t = S.data.items.find(x => x.id === id); if (t.status !== stage) { t.status = stage; draw(); run(() => api('osSave', { id, status: stage })); } return true; }
    if (S.view === 'tables') { const r = T().rows.find(x => x.id === id), c = choices().find(x => x.id === T().by) || choices()[0]; if ((r.data[c.id] || '') !== stage) { setCell(r, c.id, stage); draw(); } return true; } return false;
  }
  return { views, act, task, chats, ownApp, change, dropped };
};
