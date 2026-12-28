// Bulk email: write, choose lists, send now or later, all at once or in groups.
'use strict';
window.MailPage = function ({ $, api, esc, money, dialog, say }) {
  if (MailPage.again) return MailPage.again(); // called again after a login: load, but listen only once
  const main = $('mail'), S = { d: null, tab: 'write', f: Object.assign({ via: '', lists: [], subject: '', body: '', fromName: '', reply: '', address: '', from: '', when: 'now', at: '', split: false, per: 100, gap: 60 }, Platform.read('cs_mail', {})) };
  const btn = (text, act, arg = '', cls = 'small') => `<button type="button" class="btn ${cls}" data-do="${act}" data-arg="${esc(arg)}">${text}</button>`;
  const num = n => Number(n).toLocaleString('en-US'), when = t => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  const STATE = { scheduled: 'Planned', sending: 'Sending', paused: 'Paused', done: 'Done', stopped: 'Stopped' }, ROW = { waiting: 'Waiting', sending: 'Sending', sent: 'Sent', failed: 'Not sent', skipped: 'Left out', bounced: 'Bounced', complained: 'Marked as spam', unsubscribed: 'Unsubscribed' };
  const GAPS = [[15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], [180, '3 hours'], [1440, '1 day'], [10080, '1 week']], span = m => (GAPS.find(g => g[0] === m) || [0, m + ' minutes'])[1];
  const safe = fn => async (...a) => { try { await fn(...a); } catch (e) { say(e.message); } };
  const keep = () => Platform.write('cs_mail', S.f);

  async function load() {
    const d = S.d = await api('mailLoad'), f = S.f;
    f.lists = f.lists.filter(n => d.lists.some(l => l.name === n)); if (!f.via || !d[f.via]) f.via = d.gmail ? 'gmail' : d.ses ? 'ses' : '';
    f.fromName ||= d.address.from_name || (Platform.user || {}).name || ''; f.address ||= d.address.address || ''; f.reply ||= d.address.reply || ''; draw();
  }
  function draw() {
    if (!S.d) { main.innerHTML = '<p class="muted" role="status">Loading</p>'; return; }
    main.innerHTML = `<div class="view" role="group" aria-label="Parts">${[['write', 'Write and send'], ['lists', 'Lists'], ['sends', 'Sent and planned']].map(([k, t]) => `<button type="button" data-do="tab" data-arg="${k}" aria-pressed="${S.tab === k}">${t}</button>`).join('')}</div>${{ write, lists, sends }[S.tab]()}`;
  }
  const input = (label, k, o = '') => `<label class="f"><span>${label}</span><input name="${k}" value="${esc(S.f[k])}" ${o}></label>`;
  function write() {
    const { d, f } = S, names = ['first name', 'name', 'email', ...d.fields.filter(x => !['name', 'first name', 'email'].includes(x)).slice(0, 12)];
    const way = (k, title, text) => `<label class="way"><input type="radio" name="via" value="${k}"${f.via === k ? ' checked' : ''}${d[k] ? '' : ' disabled'}><span><b>${title}</b><small>${text}</small></span></label>`;
    return `<form id="compose" class="mail-grid"><div class="stack">
      <section class="part"><h2>Send with</h2><div class="ways">${way('gmail', 'Your Gmail', d.gmail ? `${esc(d.gmail.email)}. ${num(d.gmail.left)} more today` : 'Not connected yet')}${way('ses', 'Amazon SES', d.ses ? `${esc(d.ses.from)}${d.ses.perCredit ? `. 1 credit sends ${d.ses.perCredit} emails, ${num(Math.floor(d.ses.left))} credits left` : `. About ${money(d.ses.price)} per 1,000 emails`}` : 'Not switched on yet')}</div>
        ${d.gmail ? '' : `<p class="muted">Gmail suits up to a few hundred emails a day. <a href="inbox.html">Connect it in your inbox</a></p>`}${!d.ses && (Platform.user || {}).role === 'admin' ? '<p class="muted"><a href="admin.html">Set up Amazon SES in the admin, under Accounts</a></p>' : ''}</section>
      <section class="part"><h2>Who gets it</h2>${d.lists.length ? `<div class="ways">${d.lists.map(l => `<label class="way"><input type="checkbox" name="lists" value="${esc(l.name)}"${f.lists.includes(l.name) ? ' checked' : ''}><span><b>${esc(l.name)}</b><small>${num(l.n)} ${l.n === 1 ? 'person' : 'people'}</small></span></label>`).join('')}</div><p class="muted">Someone on two lists gets it once. People who unsubscribed are left out.</p>` : `<p class="muted">You have no list yet.</p>${btn('Add people', 'tab', 'lists', 'main')}`}</section>
      <section class="part"><header><h2>The email</h2>${btn('Write it with AI', 'ai')}</header>${input('Subject', 'subject', 'maxlength="300"')}
        <label class="f"><span>Text</span><textarea name="body" rows="12" maxlength="50000">${esc(f.body)}</textarea></label>
        <div class="acts left" role="group" aria-label="Add a personal field">${names.map(n => btn(esc(n), 'put', n)).join('')}</div><p class="muted">A field is filled in for each person. {{first name|there}} writes "there" when the name is missing.</p></section>
    </div><div class="stack">
      <section class="part"><h2>Sender</h2>${input('Name people see', 'fromName', 'maxlength="80"')}${input('Replies go to', 'reply', 'type="email" placeholder="The sending address"')}${input('Your postal address', 'address', 'maxlength="300"')}<p class="muted">The law asks for a postal address in bulk email. It stands at the end, next to the unsubscribe link.</p></section>
      <section class="part"><h2>When</h2><div class="ways"><label class="way"><input type="radio" name="when" value="now"${f.when === 'now' ? ' checked' : ''}><span><b>Now</b></span></label><label class="way"><input type="radio" name="when" value="later"${f.when === 'later' ? ' checked' : ''}><span><b>Later</b></span></label></div>
        <div data-if="later"${f.when === 'later' ? '' : ' hidden'}>${input('Day and time', 'at', 'type="datetime-local"')}</div>
        <label class="f check"><input type="checkbox" name="split"${f.split ? ' checked' : ''}><span>Split into groups</span></label>
        <div class="two" data-if="split"${f.split ? '' : ' hidden'}>${input('People in a group', 'per', 'type="number" min="1" max="20000"')}<label class="f"><span>Time between groups</span><select name="gap">${GAPS.map(([v, t]) => `<option value="${v}"${Number(f.gap) === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div></section>
      <div class="actions">${btn('Send me a test', 'test')}<button class="btn main">Check and send</button></div></div></form>`;
  }
  function lists() {
    const d = S.d; return `<div class="stack"><section class="part"><header><h2>Lists</h2><div class="acts">${d.leads ? btn(`Copy ${num(d.leads)} leads from Business OS`, 'leads') : ''}${btn('Add people', 'people', '', 'main')}</div></header>${d.lists.map(l => `<div class="row"><span><b>${esc(l.name)}</b><small>${num(l.n)} ${l.n === 1 ? 'person' : 'people'}</small></span><span class="acts">${btn('Open', 'open', l.name)}${btn('Add', 'people', l.name)}${btn('Delete', 'drop', l.name)}</span></div>`).join('') || '<p class="muted">Add people by pasting addresses or choosing a CSV file. Only add people who agreed to hear from you.</p>'}</section>
      <section class="part"><header><h2>Never send to</h2>${btn('Add an address', 'block')}</header><p class="muted">${num(d.stops)} ${d.stops === 1 ? 'address' : 'addresses'} unsubscribed, bounced or were blocked by you. No send reaches them.</p></section></div>`;
  }
  function sends() {
    return `<section class="part"><h2>Sent and planned</h2>${S.d.runs.map(r => `<div class="row"><span><b>${esc(r.name)}</b><small>${STATE[r.state]}${r.state === 'scheduled' || (r.state === 'sending' && r.sent && Date.parse(r.next) > Date.now()) ? ', next ' + when(r.next) : ', made ' + when(r.created)}. ${r.via === 'ses' ? 'Amazon SES' : 'Gmail'}${r.per ? `, groups of ${num(r.per)}, ${span(r.gap)} apart` : ''}</small><small>${num(r.sent)} of ${num(r.people)} sent${[[r.failed, 'not sent'], [r.bounced, 'bounced'], [r.gone, 'unsubscribed'], [r.skipped, 'left out']].filter(x => x[0]).map(x => `, ${num(x[0])} ${x[1]}`).join('')}</small>${r.error ? `<small class="warn">${esc(r.error)}</small>` : ''}</span><span class="acts">${btn('Open', 'run', r.id)}${/scheduled|sending/.test(r.state) ? btn('Pause', 'pause', r.id) : ''}${r.state === 'paused' ? btn('Go on', 'go', r.id, 'small main') : ''}${/scheduled|sending|paused/.test(r.state) ? btn('Stop', 'stop', r.id) : ''}${btn('Use again', 'again', r.id)}</span></div>`).join('') || '<p class="muted">Nothing yet. What you send or plan shows up here.</p>'}</section>`;
  }

  // Reads a CSV or lines such as "Ann Lee <ann@x.com>". The first row of a CSV names its columns.
  function people(t) {
    t = t.replace(/^\uFEFF/, ''); const first = t.split(/\r?\n/, 1)[0], cut = [';', '\t', ','].find(c => first.split(c).length > 1) || ',', rows = [[]]; let cell = '', q = false;
    for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; } else if (c === '"' && !cell) q = true; else if (c === cut || c === '\n') { rows.at(-1).push(cell.trim()); cell = ''; if (c === '\n') rows.push([]); } else if (c !== '\r') cell += c; }
    rows.at(-1).push(cell.trim()); const head = rows[0].map(h => h.toLowerCase()), mail = head.findIndex(h => /^(e-?mail|e-?mail address|email_address)$/.test(h));
    if (mail < 0) return t.split(/[\n;,]+/).map(x => /^\s*"?([^"<]*?)"?\s*<([^<>]+)>\s*$/.exec(x) || [0, '', x.trim()]).filter(x => x[2]).map(x => ({ name: x[1], email: x[2] }));
    const name = head.findIndex(h => /^(name|full name|contact)$/.test(h)), a = head.findIndex(h => /^(first[ _]?name)$/.test(h)), b = head.findIndex(h => /^(last[ _]?name|surname)$/.test(h));
    return rows.slice(1).filter(r => r.some(Boolean)).map(r => ({ email: r[mail] || '', name: (name < 0 ? [r[a], r[b]].filter(Boolean).join(' ') : r[name]) || '', fields: Object.fromEntries(head.map((h, i) => [h, r[i]]).filter(([h, v], i) => h && v && ![mail, name, a, b].includes(i))) }));
  }
  MailPage.people = people;

  const body = () => { const { f } = S; return { via: f.via, lists: f.lists, subject: f.subject, body: f.body, fromName: f.fromName, reply: f.reply, address: f.address, at: f.when === 'later' && f.at ? new Date(f.at).toISOString() : '', per: f.split ? Number(f.per) : 0, gap: f.split ? Number(f.gap) : 0 }; };
  const act = {
    tab(k) { S.tab = k; draw(); if (k === 'sends') load().catch(() => {}); },
    put(n) { const t = main.querySelector('[name=body]'), v = `{{${n}${n === 'first name' ? '|there' : ''}}}`; t.setRangeText(v, t.selectionStart, t.selectionEnd, 'end'); t.focus(); S.f.body = t.value; keep(); },
    ai() { dialog(`<h2>Write it with AI</h2><label class="f"><span>What is the email about, and what should people do?</span><textarea name="about" required rows="5"></textarea></label>${S.f.body ? '<label class="f check"><input type="checkbox" name="use" checked><span>Change the text that is there</span></label>' : ''}<p class="muted">Read it before you send it. It uses a little of your AI credits.</p>`, 'Write', async x => { const r = await api('mailWrite', { about: x.about, fields: S.d.fields, body: x.use ? S.f.body : '' }); S.f.subject = r.subject; S.f.body = r.body; keep(); draw(); }); },
    async test() { const r = await api('mailTest1', { ...body() }); say('Test sent to ' + r.to); },
    leads() { dialog('<h2>Copy your leads</h2><p class="muted">Leads with an email go into this list.</p><label class="f"><span>List</span><input name="list" value="Leads" required></label>', 'Copy', async x => { const r = await api('mailLeads', x); await load(); say(num(r.added) + ' people added'); }); },
    people(list) {
      dialog(`<h2>Add people</h2><label class="f"><span>List</span><input name="list" value="${esc(list || '')}" required maxlength="80" placeholder="Newsletter"></label><label class="f"><span>CSV file</span><input type="file" name="file" accept=".csv,.txt,text/csv"><small>The first row names the columns. One must be called email. Every other column can be used in your text.</small></label><label class="f"><span>Or paste addresses</span><textarea name="text" rows="5" placeholder="Ann Lee &lt;ann@company.com&gt;"></textarea></label><label class="f check"><input type="checkbox" required><span>These people agreed to get email from me</span></label>`, 'Add', async x => {
        const l = people(x.file && x.file.size ? await x.file.text() : x.text); if (!l.length) throw new Error('No addresses were found.'); let added = 0, wrong = 0;
        for (let i = 0; i < l.length; i += 2000) { const r = await api('mailPeople', { list: x.list, rows: l.slice(i, i + 2000) }); added += r.added; wrong += r.wrong; }
        if (!S.f.lists.includes(x.list.trim())) S.f.lists.push(x.list.trim()); await load(); say(`${num(added)} added${wrong ? `, ${num(wrong)} without a valid address` : ''}`);
      });
    },
    async open(list) {
      const r = await api('mailList', { list }); dialog(`<h2>${esc(list)}</h2>${r.people.map(p => `<div class="row"><span><b>${esc(p.name || p.email)}</b><small>${esc(p.name ? p.email : '')}${p.stop ? ' ' + esc(ROW[p.stop] || 'Blocked') : ''}</small></span><button type="button" class="btn small" data-out="${p.id}">Remove</button></div>`).join('') || '<p class="muted">Nobody is on this list.</p>'}${r.people.length === 200 ? '<p class="muted">The first 200 are shown.</p>' : ''}`);
      document.querySelectorAll('[data-out]').forEach(b => { b.onclick = safe(async () => { await api('mailDrop', { person: b.dataset.out }); b.closest('.row').remove(); load(); }); });
    },
    drop(list) { dialog(`<h2>Delete ${esc(list)}?</h2><p class="muted">The people on it are removed for good. Emails already sent stay in your history.</p>`, 'Delete', async () => { await api('mailDrop', { list }); await load(); }); },
    block() { dialog('<h2>Never send to</h2><label class="f"><span>Email</span><input name="email" type="email" required></label>', 'Add', async x => { await api('mailBlock', x); await load(); }); },
    async run(id) { const { run: r, people: l } = await api('mailOpen', { id }); dialog(`<h2>${esc(r.subject)}</h2><p class="says" style="white-space:pre-wrap">${esc(r.body)}</p>${l.map(p => `<div class="kv"><span>${esc(p.email)}</span><strong>${ROW[p.state]}${p.at && p.state !== 'waiting' ? ', ' + when(p.at) : ''}${p.error ? `<br><small>${esc(p.error)}</small>` : ''}</strong></div>`).join('')}${l.length === 1000 ? '<p class="muted">The first 1,000 are shown.</p>' : ''}`); },
    async pause(id) { await api('mailSet', { id, to: 'pause' }); await load(); }, async go(id) { await api('mailSet', { id, to: 'go' }); await load(); say('It goes on within 5 minutes'); },
    stop(id) { dialog('<h2>Stop this send?</h2><p class="muted">Emails that are out stay out. Everyone else gets nothing, and you cannot start it again.</p>', 'Stop it', async () => { await api('mailSet', { id, to: 'stop' }); await load(); }); },
    async again(id) { const { run: r } = await api('mailOpen', { id }); Object.assign(S.f, { subject: r.subject, body: r.body, fromName: r.from_name, reply: r.reply, address: r.address, split: !!r.per, ...(r.per ? { per: r.per, gap: r.gap } : {}) }); keep(); S.tab = 'write'; draw(); scrollTo(0, 0); }
  };
  main.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; const done = act[b.dataset.do](b.dataset.arg); if (done && done.then) { b.disabled = true; done.catch(x => say(x.message)).finally(() => { b.disabled = false; }); } });
  main.addEventListener('input', e => {
    const n = e.target.name, f = S.f; if (!n) return; f[n] = n === 'lists' ? [...main.querySelectorAll('[name=lists]:checked')].map(x => x.value) : n === 'split' ? e.target.checked : e.target.value; keep();
    main.querySelector('[data-if=later]')?.toggleAttribute('hidden', f.when !== 'later'); main.querySelector('[data-if=split]')?.toggleAttribute('hidden', !f.split);
  });
  main.addEventListener('submit', safe(async e => {
    e.preventDefault(); const f = S.f; if (f.when === 'later' && !f.at) throw new Error('Choose the day and time.'); if (!f.via) throw new Error('Connect your Gmail first, or ask us to switch on Amazon SES.');
    const go = body(), { sum: s, sample } = await api('mailRun', { ...go, check: true }), cost = s.usd != null ? (s.usd ? (s.usd < 0.01 ? 'Less than $0.01' : 'About $' + s.usd.toFixed(2)) : 'Nothing extra') : s.credits ? num(s.credits) + (s.credits === 1 ? ' credit' : ' credits') : 'Nothing extra', kv = (k, v) => `<div class="kv"><span>${k}</span><strong>${v}</strong></div>`;
    dialog(`<h2>Send to ${num(s.people)} ${s.people === 1 ? 'person' : 'people'}?</h2>${kv('From', `${esc(f.fromName)}, ${esc(s.from)}`)}${s.skipped ? kv('Left out', num(s.skipped)) : ''}${kv('Starts', go.at ? when(go.at) : 'Now')}${go.per ? kv('Groups', `${s.groups}, ${span(go.gap)} apart`) : ''}${s.days > 1 ? kv('Takes', `About ${s.days} days, because Gmail has a daily limit`) : ''}${kv('Cost', cost)}<h3>As ${esc(sample.to)} sees it</h3><p><b>${esc(sample.subject)}</b></p><p class="says" style="white-space:pre-wrap">${esc(sample.body)}</p>`, go.at ? 'Plan it' : 'Send now', async () => { await api('mailRun', go); f.subject = f.body = ''; f.when = 'now'; f.at = ''; keep(); S.tab = 'sends'; await load(); });
  }));
  draw(); (MailPage.again = () => { if (Platform.user) load().catch(e => { main.innerHTML = `<p class="muted">${esc(e.message)}</p>`; }); })();
  setInterval(() => { if (S.tab === 'sends' && !document.hidden && S.d && S.d.runs.some(r => r.state === 'sending')) load().catch(() => {}); }, 10000);
};
