// Admin, the running of the agency: search, reports, order board, calendar, people, files, the OS of all customers and the log.
// Adds its pages to the ones in admin.js.
(function () {
  'use strict';
  const { S, pages, acts, LOAD, MENU, STATUS, draw, go, show, head, btn, step, steps, pick, save, cell, say, run, day, smooth } = Admin, { api, esc, money } = Platform, $ = id => document.getElementById(id), Icon = globalThis.Icon;
  const num = n => Number(n || 0).toLocaleString('en-US'), size = b => (b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB'), iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const nice = (d, o) => new Date(d + 'T12:00:00').toLocaleDateString([], o || { day: 'numeric', month: 'short' }), who = o => (o.customer.firstName + ' ' + o.customer.lastName).trim(), late = o => o.due && o.due < iso(new Date()) && !/delivered|cancelled/.test(o.status);
  const item = (title, small, right = '') => `<div class="item"><div><b>${esc(title)}</b><small>${small}</small></div>${right}</div>`, none = t => `<div class="item">${t}</div>`, mail = () => S.secrets.gmail || S.secrets.resend;
  const tell = t => `<label class="f check"><input type="checkbox" name="mail" value="1"${mail() ? '' : ' disabled'}><span>${t}${mail() ? '' : ' (connect Gmail under Accounts first)'}</span></label>`;
  const people = () => `<datalist id="known">${S.users.map(u => `<option value="${esc(u.email)}">${esc(u.name)}</option>`).join('')}</datalist>`, input = (label, name, o = '') => `<label class="f"><span>${label}</span><input name="${name}" ${o}></label>`;
  const linkBox = (title, note, url) => show(`<h1>${title}</h1><p class="note">${note}</p><input readonly value="${esc(url)}" aria-label="Link" onfocus="this.select()"><p class="tools">${btn('Copy', 'copy|' + url)}</p>`);

  // ---- charts: one series, one color, exact numbers on hover and in the table ----
  function chart(rows, value, words, unit) {
    const top = Math.max(...rows.map(value), 0), p = 10 ** Math.floor(Math.log10(top || 1)), max = top ? [2, 4, 6, 10].map(x => x * p).find(x => x >= top) : 2, label = d => (S.report && rows === S.report.days && S.report.step === 'month' ? nice(d.day, { month: 'short', year: '2-digit' }) : nice(d.day)), mid = rows[Math.floor((rows.length - 1) / 2)];
    return `<div class="plot"><div class="axis"><span>${unit(max)}</span><span>${unit(max / 2)}</span><span>${unit(0)}</span></div><div class="cols" role="img" aria-label="${esc(words)}">${rows.map((d, i) => `<span data-tip="${esc(label(d) + ': ' + unit(value(d)) + (d.sum !== undefined ? ', ' + d.n + (d.n === 1 ? ' order' : ' orders') : ''))}"><i style="height:${(value(d) / max) * 100}%;--i:${i}"></i></span>`).join('')}</div><div class="days"><span>${esc(label(rows[0]))}</span><span>${esc(label(mid))}</span><span>${esc(label(rows[rows.length - 1]))}</span></div></div>`;
  }
  const bars = (rows, name, value, text) => { const max = Math.max(...rows.map(value), 1); return rows.length ? `<div class="bars">${rows.map(r => `<div><span>${esc(name(r))}</span><b>${text(r)}</b><i style="--w:${(value(r) / max) * 100}%"></i></div>`).join('')}</div>` : '<p class="note">Nothing in this time.</p>'; };
  const total = r => r.days.reduce((a, d) => a + d.sum, 0);
  function change(now, before) { if (!before) return now ? 'nothing in the time before' : 'nothing yet'; const p = Math.round((now / before - 1) * 100); return (p > 0 ? '+' : p < 0 ? '−' : '') + Math.abs(p) + '% against the time before'; }
  const RANGE = [[7, '7 days'], [30, '30 days'], [90, '90 days'], [365, '12 months']], WAY = { card: 'Card', paypal: 'PayPal', wave: 'Wave', bank: 'Bank transfer', invoice: 'Invoice' };
  S.days = 30; S.month = iso(new Date()).slice(0, 7); S.view = Platform.read('cs_admin_orders', 'list');

  pages.reports = () => {
    const r = S.report, right = `<div class="tabs" role="group" aria-label="Time">${RANGE.map(([n, t]) => `<button type="button" data-do="range|${n}" aria-pressed="${n === S.days}">${t}</button>`).join('')}</div>${btn('Export CSV', 'reportcsv')}`; if (!r) return head('Reports', right) + '<p class="note">Loading...</p>';
    const sum = total(r), n = r.funnel.paid;
    return head('Reports', right) + `<div class="tiles"><div><b data-n="${sum}" data-m="1">${money(sum)}</b>sold<small>${change(sum, r.before.sum)}</small></div><div><b data-n="${n}">${num(n)}</b>paid orders<small>${change(n, r.before.n)}</small></div><div><b>${money(n ? sum / n : 0)}</b>average order</div><div><b data-n="${r.funnel.people}">${num(r.funnel.people)}</b>new people</div><div><b data-n="${r.funnel.messages}">${num(r.funnel.messages)}</b>messages and requests<small>${num(r.funnel.calls)} booked calls</small></div></div>
      <h2>Sales by ${r.step}</h2>${chart(r.days, d => d.sum, `Sales by ${r.step}, ${money(sum)} in all. The table below has every number.`, money)}
      <details class="nums"><summary>Show the numbers</summary><div class="rows"><table><thead><tr><th>${r.step === 'month' ? 'Month' : 'Day'}</th><th>Sold</th><th>Orders</th></tr></thead><tbody>${r.days.map(d => `<tr><td>${d.day}</td><td>${money(d.sum)}</td><td>${d.n}</td></tr>`).join('')}</tbody></table></div></details>
      <div class="two"><div><h2>What sells</h2>${bars(r.items, x => x.name, x => x.sum, x => `${money(x.sum)} <small>×${num(x.n)}</small>`)}</div><div><h2>Best clients</h2>${bars(r.clients, x => x.name || x.email, x => x.sum, x => `${money(x.sum)} <small>${x.n} ${x.n === 1 ? 'order' : 'orders'}</small>`)}</div>
      <div><h2>From order to money</h2>${bars([['Orders placed', r.funnel.orders], ['Paid', n]], x => x[0], x => x[1], x => num(x[1]))}<h2>Where the orders stand</h2>${bars(Object.keys(STATUS).map(k => r.states.find(x => x.name === k)).filter(Boolean), x => STATUS[x.name], x => x.n, x => `${x.n} <small>${money(x.sum)}</small>`)}</div><div><h2>How people pay</h2>${bars(r.ways, x => WAY[x.name] || x.name, x => x.sum, x => money(x.sum))}<h2>Business OS this month</h2><p class="note">${num(r.crew.people)} accounts used it. The AI work cost you about ${money(r.crew.credits / 100)}, and outside AI apps made ${num(r.crew.calls)} calls.</p></div></div>
      <p class="hint">An order counts on the day it was placed, once it is paid. Resale and partner shares are not taken off. Days follow ${esc(S.set.timezone)}.</p>`;
  };
  acts.range = async n => { S.days = Number(n); draw(); await LOAD.reports(); draw(); };
  acts.reportcsv = () => { const r = S.report; save(`sales-${r.range}-days.csv`, '\ufeff' + [[r.step === 'month' ? 'Month' : 'Day', 'Sold', 'Orders'], ...r.days.map(d => [d.day, d.sum, d.n])].map(l => l.map(cell).join(',')).join('\r\n'), 'text/csv'); };
  Admin.spark = rows => chart(rows, d => d.sum, `Sales by day, ${money(rows.reduce((a, d) => a + d.sum, 0))} in all`, money);

  // ---- orders as a board ----
  const list = pages.orders;
  pages.orders = () => {
    const html = list().replace('<div class="head">', `<div class="head">`), tabs = `<div class="tabs" role="group" aria-label="View">${[['list', 'List'], ['board', 'Board']].map(([k, t]) => `<button type="button" data-do="orderview|${k}" aria-pressed="${k === S.view}">${t}</button>`).join('')}</div>${btn('+ Order', 'neworder', 'main')}`;
    const at = html.indexOf('</h1>') + 5, end = html.indexOf('<div class="list">'), cut = html.indexOf('<h2>Data pulls</h2>'); if (S.view !== 'board') return html.slice(0, at) + tabs + html.slice(at);
    const words = S.filter.toLowerCase(), fit = o => (o.ref + who(o) + o.customer.email + o.customer.company + o.items.map(x => x.name).join(' ')).toLowerCase().includes(words);
    return html.slice(0, at) + tabs + html.slice(at, end) + `<div class="board">${Object.entries(STATUS).filter(([k]) => !S.status || S.status === k).map(([k, t]) => { const l = S.orders.filter(o => o.status === k && fit(o)); return `<section data-drop="${k}" aria-label="${t}"><h3>${t}<span>${l.length}</span><em>${money(l.reduce((a, o) => a + o.total, 0))}</em></h3>${l.slice(0, 60).map(card).join('') || '<p class="hint">Nothing here.</p>'}${l.length > 60 ? `<p class="hint">${l.length - 60} more are in the list.</p>` : ''}</section>`; }).join('')}</div>` + html.slice(cut);
  };
  const card = o => { const own = (S.team || []).find(t => t.id === o.owner), done = o.milestones.filter(m => /approved|delivered/.test(m.status)).length; return `<article draggable="true" data-ref="${esc(o.ref)}" style="view-transition-name:o-${esc(o.ref)}"><button type="button" data-do="openorder|${esc(o.ref)}"><b>${esc(o.items.map(x => x.name).join(', '))}</b><small>${esc(who(o))}</small></button><div class="meta"><strong>${money(o.total)}</strong>${o.milestones.length ? `<span>${done} of ${o.milestones.length} steps</span>` : ''}${o.due ? `<span class="${late(o) ? 'warn' : ''}">${late(o) ? 'late, ' : 'due '}${nice(o.due)}</span>` : ''}${own ? `<span>${esc(own.name)}</span>` : ''}</div><select data-move="${esc(o.ref)}" aria-label="Move ${esc(o.ref)}">${Object.entries(STATUS).map(([k, t]) => `<option value="${k}"${k === o.status ? ' selected' : ''}>${t}</option>`).join('')}</select></article>`; };
  acts.orderview = v => { S.view = v; Platform.write('cs_admin_orders', v); smooth(draw); };
  acts.openorder = async ref => { if (!S.orders.some(o => o.ref === ref)) Object.assign(S, await api('adminOrders')); acts.order(S.orders.findIndex(o => o.ref === ref)); };
  acts.moveorder = async (ref, status) => {
    const o = S.orders.find(x => x.ref === ref); if (!o || o.status === status) return;
    const send = async () => { Object.assign(S, await api('orderUpdate', { ref, status, seen: o.updated })); smooth(draw); say(ref + ': ' + STATUS[status]); };
    const pay = /paid|in_progress|delivered/.test(status) && status !== 'pending_payment' && /pending_payment|cancelled/.test(o.status);
    if (!pay && status !== 'cancelled') return send();
    draw(); show(`<h1>${pay ? 'Did the money arrive?' : 'Cancel this order?'}</h1><p class="note">${esc(ref)}, ${esc(who(o))}, ${money(o.total)}</p><p>${pay ? 'This marks the order as paid. Its data pulls start and its Business OS plan begins.' : 'A Business OS plan from this order ends now. Nothing is paid back by itself.'}</p>`, send, pay ? 'Yes, it is paid' : 'Cancel the order');
  };
  let held = '';
  document.addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('[data-ref]'); if (c) { held = c.dataset.ref; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', held); c.classList.add('held'); } });
  document.addEventListener('dragend', () => { held = ''; document.querySelectorAll('.held,.over').forEach(x => x.classList.remove('held', 'over')); });
  document.addEventListener('dragover', e => { const c = held && e.target.closest('[data-drop]'); document.querySelectorAll('.over').forEach(x => x !== c && x.classList.remove('over')); if (c) { e.preventDefault(); c.classList.add('over'); } });
  document.addEventListener('drop', run(async e => { const c = held && e.target.closest('[data-drop]'); if (c) { e.preventDefault(); await acts.moveorder(held, c.dataset.drop); } }));
  document.addEventListener('change', run(async e => { if (e.target.dataset.move) await acts.moveorder(e.target.dataset.move, e.target.value); }));

  acts.neworder = async (email = '', name = '') => {
    if (!S.users.length) Object.assign(S, await api('adminUsers'));
    const known = [...S.cat.services.map(x => [x.name, x.price]), ...S.cat.campaigns.map(x => [x.name, x.total])], row = '<div class="line"><input name="item" list="listings" placeholder="What" aria-label="What"><input name="price" type="number" min="0" step="0.01" placeholder="Price" aria-label="Price"><input name="qty" type="number" min="1" step="1" value="1" aria-label="Pieces"></div>';
    show(`<h1>New order</h1><p class="note">For work you agreed on yourself. The client sees it in their account and chooses how to pay.</p><div class="grid">${input('Email of the client', 'email', `type="email" required list="known" value="${esc(email)}"`)}${input('Name', 'name', `value="${esc(name)}"`)}${input('Company', 'company')}${input('Finish until', 'due', 'type="date"')}</div>${people()}<datalist id="listings">${known.map(([n, p]) => `<option value="${esc(n)}">${money(p)}</option>`).join('')}</datalist><h2>Lines</h2><div id="lines">${row}</div><button type="button" class="btn small" id="moreLines">+ Line</button> <b id="sum"></b><h2>Note for the client</h2><textarea name="note" aria-label="Note for the client"></textarea><br><br>${tell('Email the client a link to the order')}`, async (d, f) => {
      const items = [...f.querySelectorAll('.line')].map(l => ({ name: l.children[0].value, price: l.children[1].value === '' ? NaN : Number(l.children[1].value), qty: Number(l.children[2].value) })).filter(i => i.name.trim()); if (items.some(i => isNaN(i.price))) throw new Error('Every line needs a price.');
      const r = await api('orderMake', { ...d, mail: d.mail === '1', items }); await go('orders'); linkBox('Order ' + esc(r.ref), r.mailed ? 'The client got an email with this link.' : 'Send this link to the client. It opens the order and the ways to pay.', r.link); return false;
    }, 'Make the order');
    $('moreLines').onclick = () => $('lines').insertAdjacentHTML('beforeend', row);
    $('box').querySelector('form').oninput = e => { const l = e.target.closest('.line'); if (l && e.target.name === 'item') { const k = known.find(x => x[0] === e.target.value); if (k) l.children[1].value = k[1]; } $('sum').textContent = money([...document.querySelectorAll('.line')].reduce((a, x) => a + x.children[1].value * x.children[2].value, 0)); };
  };
  acts.copy = async (...t) => { await navigator.clipboard.writeText(t.join('|')); say('Copied'); };

  // ---- calendar ----
  const minutes = t => { const [, h, m, p] = /^(\d+):(\d+) (AM|PM)$/.exec(t) || []; return h ? (h % 12 + (p === 'PM' ? 12 : 0)) * 60 + +m : 0; };
  pages.calendar = () => {
    const [y, m] = S.month.split('-').map(Number), first = new Date(y, m - 1, 1), start = new Date(y, m - 1, 1 - ((first.getDay() + 6) % 7)), now = iso(new Date()), at = {}, put = (d, e) => (at[d] = at[d] || []).push(e);
    S.inbox.filter(x => x.kind === 'booking' && x.slot).forEach(x => put(x.slot.slice(0, 10), { t: minutes(x.slot.slice(11)), html: `<button type="button" class="call" data-do="mail|${x.id}"><b>${esc(x.slot.slice(11))}</b> ${esc(x.data.name || x.name || [x.data.firstName, x.data.lastName].filter(Boolean).join(' ') || x.email)}</button>` }));
    S.orders.filter(o => o.due && o.status !== 'cancelled').forEach(o => put(o.due, { t: -1, html: `<button type="button" class="due${late(o) ? ' late' : ''}" data-do="openorder|${esc(o.ref)}"><b>${o.status === 'delivered' ? 'Done' : late(o) ? 'Late' : 'Due'}</b> ${esc(o.items[0]?.name || o.ref)}</button>` }));
    const cells = Array.from({ length: Math.ceil((new Date(y, m, 0).getDate() + ((first.getDay() + 6) % 7)) / 7) * 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    return head('Calendar', `<div class="tabs"><button type="button" data-do="month|-1" aria-label="Earlier month">${Icon('back')}</button><button type="button" data-do="month|0">Today</button><button type="button" data-do="month|1" aria-label="Later month">${Icon('next')}</button></div>${btn('+ Call', 'newcall', 'main')}`)
      + `<h2 class="monthName">${first.toLocaleDateString([], { month: 'long', year: 'numeric' })}</h2><div class="cal"><div class="week" aria-hidden="true">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span>${d}</span>`).join('')}</div>${cells.map(d => { const k = iso(d), e = (at[k] || []).sort((a, b) => a.t - b.t), shut = (S.set.closedDates || []).includes(k); return `<div class="day${d.getMonth() !== m - 1 ? ' out' : ''}${k === now ? ' now' : ''}${e.length ? '' : ' none'}"><button type="button" class="n" data-do="newcall|||${k}" aria-label="Book a call on ${nice(k, { weekday: 'long', day: 'numeric', month: 'long' })}"><span>${d.getDate()}</span><small>${nice(k, { weekday: 'long' })}</small></button>${shut ? '<small class="hint">Closed</small>' : ''}${e.map(x => x.html).join('')}</div>`; }).join('')}</div><p class="hint">Calls and the dates orders are due. Times are in ${esc(S.set.timezone)}. The open times visitors can book are under Settings.</p>`;
  };
  acts.month = n => { const [y, m] = S.month.split('-').map(Number); S.month = n === '0' ? iso(new Date()).slice(0, 7) : iso(new Date(y, m - 1 + Number(n), 1)).slice(0, 7); smooth(draw); };
  acts.newcall = async (email = '', name = '', date = '') => {
    if (!S.users.length) Object.assign(S, await api('adminUsers'));
    show(`<h1>Book a call</h1><p class="note">You can book any time, also outside the open times. ${S.secrets.zoom || S.secrets.gcal ? 'Leave the meeting link empty and a video call gets its own.' : 'Connect Zoom or Google Meet under Accounts, and each call gets its own link.'}</p><div class="grid">${input('Email of the client', 'email', `type="email" required list="known" value="${esc(email)}"`)}${input('Name', 'name', `value="${esc(name)}"`)}${input('Date', 'date', `type="date" required value="${esc(date)}"`)}${input('Time', 'time', 'required list="times" placeholder="9:30 AM"')}${input('What it is about', 'topic')}<label class="f"><span>How</span>${pick('format', [['video', 'Video call'], ['phone', 'Phone call']], 'video', 'How')}</label>${input('Meeting link', 'link', 'type="url" placeholder="https://"')}</div>${people()}${times()}<br>${tell('Email the client the time')}`, async d => { const r = await api('callMake', { ...d, mail: d.mail === '1' }); S.month = d.date.slice(0, 7); await go('calendar'); say(r.mailed ? 'Booked, and the client got an email' : 'Booked'); }, 'Book');
  };
  const times = () => `<datalist id="times">${(S.set.slots || []).map(t => `<option value="${esc(t)}">`).join('')}</datalist>`;
  const letter = acts.mail;
  acts.mail = async id => {
    if (!S.inbox.some(x => x.id === id)) S.inbox = (await api('adminInbox')).inbox;
    letter(id); const m = S.inbox.find(x => x.id === id); if (m.kind !== 'booking' || m.status === 'cancelled') return;
    $('box').querySelector('.foot').insertAdjacentHTML('afterbegin', btn('Move this call', 'movecall|' + id));
  };
  acts.movecall = id => { const m = S.inbox.find(x => x.id === id); show(`<h1>Move this call</h1><p class="note">Now ${esc(m.data.date)} at ${esc(m.data.time)}</p><div class="grid">${input('Date', 'date', `type="date" required value="${esc(m.data.date)}"`)}${input('Time', 'time', `required list="times" value="${esc(m.data.time)}"`)}</div>${times()}<br>${tell('Email the client the new time')}`, async d => { const r = await api('callMove', { id, ...d, mail: d.mail === '1' }); S.inbox = (await api('adminInbox')).inbox; draw(); say(r.mailed ? 'Moved, and the client got an email' : 'Moved'); }, 'Move'); };

  // ---- people ----
  const folk = pages.people;
  pages.people = () => folk().replace('</h1>', `</h1>${btn('+ Person', 'newperson', 'main')}`);
  acts.newperson = () => show(`<h1>New person</h1><p class="note">They choose their own password with a link you send them.</p><div class="grid">${input('Name', 'name', 'required')}${input('Email', 'email', 'type="email" required')}${input('Phone', 'phone')}<label class="f"><span>Role</span>${pick('role', [['client', 'Client'], ['partner', 'Partner, can resell'], ['admin', 'Admin, can do everything here']], 'client', 'Role')}</label></div>`, async d => { const r = await api('personMake', d); await go('people'); linkBox(esc(d.name) + ' is added', 'Send this link to them. It works once, for 7 days, and lets them choose a password.', new URL('./#reset=' + r.token, location.href).href); return false; }, 'Add');
  const file = acts.person;
  acts.person = async id => {
    await file(id); const u = S.users.find(x => x.id === id) || (Object.assign(S, await api('adminUsers')), S.users.find(x => x.id === id)), self = id === Platform.user.id;
    $('box').querySelector('.tiles').insertAdjacentHTML('beforebegin', `${u.blocked ? '<p class="warn">Blocked. This person cannot log in.</p>' : ''}<p class="tools">${btn('New order', `neworder|${u.email}|${u.name.replace(/\|/g, ' ')}`)}${btn('Book a call', `newcall|${u.email}|${u.name.replace(/\|/g, ' ')}`)}${btn('Send a file', 'sendfile|' + id)}${btn('Edit', 'editperson|' + id)}${self ? '' : btn('Log out everywhere', 'logoutperson|' + id) + btn(u.blocked ? 'Unblock' : 'Block', `block|${id}|${u.blocked ? '' : 1}`) + btn('Delete', 'dropperson|' + id)}</p>`);
  };
  const user = id => S.users.find(u => u.id === id);
  acts.editperson = id => { const u = user(id); show(`<h1>Edit ${esc(u.name)}</h1><div class="grid">${input('Name', 'name', `required value="${esc(u.name)}"`)}${input('Email', 'email', `type="email" required value="${esc(u.email)}"`)}${input('Phone', 'phone', `value="${esc(u.phone)}"`)}</div><p class="hint">They log in with this email. If you change it, they connect Google again.</p>`, async d => { await api('personSave', { id, ...d }); await go('people'); say('Saved'); }); };
  acts.logoutperson = async id => { await api('personOut', { id }); say(user(id).name + ' is logged out everywhere'); };
  acts.block = (id, on) => { const u = user(id), send = async () => { await api('personBlock', { id, on: !!on }); $('box').close(); Object.assign(S, await api('adminUsers')); draw(); say(u.name + (on ? ' is blocked' : ' can log in again')); }; if (!on) return send(); show(`<h1>Block ${esc(u.name)}?</h1><p>They are logged out and cannot log in. Their routines, AI apps and client workspaces stop. Orders and files stay, and you can unblock them any time.</p>`, send, 'Block'); };
  acts.dropperson = id => { const u = user(id); show(`<h1>Delete ${esc(u.name)} for good?</h1><p>This removes the account, files, Business OS, client workspaces and Studio work. It cannot be undone. Orders and messages stay for your books, without the account.</p><p class="note"><br>To stop someone for a while, use Block.</p>${input('Type ' + esc(u.email) + ' to confirm', 'email', 'required autocomplete="off"')}`, async d => { await api('personDrop', { id, email: d.email }); await go('people'); say('Deleted'); }, 'Delete for good'); };

  // ---- files ----
  pages.files = () => {
    const f = S.store; if (!f) return head('Files') + '<p class="note">Loading...</p>'; const w = S.filter.toLowerCase(), l = f.files.filter(x => [x.name, x.owner, x.email, x.order_ref, x.folder].join(' ').toLowerCase().includes(w));
    return head('Files', `<input id="find" type="search" style="width:200px" placeholder="Find" aria-label="Find a file" value="${esc(S.filter)}">${btn('Send a file', 'sendfile', 'main')}`) + `<p class="note">${num(f.n)} files, ${size(f.size)}. Each client has 200 MB.${f.n > f.files.length ? ` The newest ${num(f.files.length)} are listed.` : ''}</p><div class="list">${l.map(x => item(x.name, `${esc(x.owner || 'No account')}${x.order_ref ? ' • ' + esc(x.order_ref) : ''}${x.folder ? ' • ' + esc(x.folder) : ''} • ${size(x.size)} • ${day(x.created)}`, `<span class="state">${x.from_team ? 'From us' : 'From the client'}</span>${btn('Open', 'openfile|' + x.id)}${btn('Delete', 'dropfile|' + x.id)}`)).join('') || none(f.files.length ? 'No file matches.' : 'No files yet.')}</div>`;
  };
  acts.openfile = async id => { window.open((await api('fileUrl', { id })).url, '_blank', 'noopener'); };
  acts.dropfile = id => { const f = S.store.files.find(x => x.id === id); show(`<h1>Delete this file?</h1><p class="note">${esc(f.name)}, ${esc(f.owner || 'no account')}</p><p>It is gone for the client too. This cannot be undone.</p>`, async () => { await api('fileDrop', { id }); await LOAD.files(); draw(); say('Deleted'); }, 'Delete'); };
  acts.sendfile = async (id = '') => { if (!S.users.length) Object.assign(S, await api('adminUsers')); const u = id && user(id); show(`<h1>Send a file</h1><p class="note">It shows in the files of their account.</p><div class="grid">${input('Email of the person', 'email', `type="email" required list="known" value="${esc(u ? u.email : '')}"`)}${input('Folder', 'folder', 'placeholder="From CrypticSavants"')}</div>${people()}<br><input type="file" multiple required id="sendFiles" aria-label="Files">`, async d => { const to = S.users.find(x => x.email === d.email.trim().toLowerCase()); if (!to) throw new Error('Nobody has an account with this email.'); for (const f of $('sendFiles').files) await Platform.upload(f, { for: to.id, folder: d.folder || 'From CrypticSavants' }); if (S.page === 'files') { await LOAD.files(); draw(); } say('Sent to ' + to.name); }, 'Send'); };

  // ---- the Business OS of all customers ----
  pages.crew = () => {
    const c = S.crew; if (!c) return head('OS customers') + '<p class="note">Loading...</p>'; steps();
    const own = x => `${esc(x.owner)}${x.client ? ' for ' + esc(x.client) : ''}`, soon = d => (d ? day(d) : 'never'), box = (title, info, l, empty) => step(title, info, l.length ? `<div class="list">${l.join('')}</div>` : `<p class="note">${empty}</p>`);
    return head('OS customers') + `<p class="note">Who uses the Business OS and what runs there. What people write with their agents stays private.</p><div class="tiles"><div><b data-n="${c.n.people}">${num(c.n.people)}</b>active accounts in 30 days</div><div><b data-n="${c.n.talks}">${num(c.n.talks)}</b>conversations</div><div><b>${num(c.n.waiting)}</b>steps wait for a yes</div><div><b>${money(c.n.credits / 100)}</b>AI cost this month</div><div><b>${num(c.n.docs)}</b>files and SOPs<small>${num(c.n.agents)} own agents</small></div></div><h2>Actions of agents and AI apps by day</h2>${chart(c.days, d => d.n, 'Actions by day in the last 30 days', num)}<br>`
      + box('Paid and given plans', c.plans.length + ' active', c.plans.map(p => item(p.name, `${esc(p.owner)} • ${esc(p.email)} • until ${day(p.ends)}${p.order_ref ? ' • ' + esc(p.order_ref) : ' • given'}`, btn('End now', `crewstop|plan|${p.id}`))), 'Nobody has a plan yet. Everyone else uses the free one.')
      + box('Client workspaces', c.spaces.length + ' workspaces', c.spaces.map(x => item(x.name, `run by ${esc(x.owner)} • ${x.members} ${x.members === 1 ? 'login' : 'logins'} • ${num(Math.ceil(x.credits))} credits this month${x.cap ? ' of ' + num(x.cap) : ''}`)), 'No agency has made a client workspace yet.')
      + box('Routines', c.routines.filter(r => r.live).length + ' running', c.routines.map(r => item(r.name, `${own(r)} • ${esc(r.dept)} • last ${soon(r.last)}${r.live && r.next ? ' • next ' + day(r.next) : ''}`, r.live ? btn('Stop', `crewstop|routine|${r.id}`) : '<span class="state">Off</span>')), 'No routines yet.')
      + box('Connected apps', c.connectors.length + ' apps', c.connectors.map(x => item(x.name, `${own(x)} • ${x.tools} tools${x.error ? ' • ' + esc(x.error) : ''}`, `<span class="state ${x.error ? 'warn' : ''}">${x.error ? 'Needs attention' : x.state === 'login' ? 'Waits for the login' : 'Connected'}</span>${btn('Disconnect', `crewstop|connector|${x.id}`)}`)), 'Nobody has connected an app yet.')
      + box('Keys for outside AI apps', c.keys.length + ' keys', c.keys.map(x => item(x.name, `${own(x)} • ${x.write ? 'can change things' : 'reads only'} • last used ${soon(x.last_used)}`, btn('Remove', `crewstop|key|${x.id}`))), 'No keys yet.');
  };
  const STOP = { plan: ['End this plan now?', 'The account goes back to the free plan. Nothing is paid back by itself.', 'End the plan'], routine: ['Stop this routine?', 'It stays in their workspace, switched off. They can start it again.', 'Stop it'], connector: ['Disconnect this app?', 'Their agents cannot use it until they connect it again.', 'Disconnect'], key: ['Remove this key?', 'The outside AI app loses access at once.', 'Remove'] };
  acts.crewstop = (what, id) => { const [t, p, ok] = STOP[what]; show(`<h1>${t}</h1><p>${p}</p>`, async () => { S.crew = (await api('crewStop', { what, id })).crew; draw(); say('Done'); }, ok); };

  // ---- the log ----
  pages.activity = () => head('Activity') + '<p class="note">What the team changed here, newest first. Keys and passwords are never written down.</p>' + `<div class="list">${(S.log || []).map(l => item(`${l.what}${l.about ? ' ' + l.about : ''}`, `${esc(l.who)} • ${day(l.at)}`)).join('') || none('Nothing yet.')}</div>${S.log && S.log.length && S.log.length % 100 === 0 ? '<p class="tools">' + btn('Show older', 'older') + '</p>' : ''}`;
  acts.older = async () => { const r = await api('adminLog', { before: S.log[S.log.length - 1].id }); S.log = [...S.log, ...r.log]; draw(); if (!r.log.length) say('That was everything.'); };

  Object.assign(LOAD, {
    reports: async () => { S.report = (await api('adminReport', { days: S.days })).report; }, files: async () => { S.store = (await api('adminFiles')).store; }, crew: async () => { S.crew = (await api('adminCrew')).crew; }, activity: async () => { S.log = (await api('adminLog')).log; },
    calendar: async () => { const [a, b] = await Promise.all([api('adminOrders'), api('adminInbox')]); Object.assign(S, a, b); }
  });

  // ---- search over everything, Ctrl K ----
  const box = document.createElement('dialog'); box.id = 'seek'; box.setAttribute('aria-label', 'Search'); document.body.append(box);
  let hits = [], on = 0, turn = 0, wait;
  const DO = [['New order', 'neworder', 'bag'], ['Book a call', 'newcall', 'clock'], ['Add a person', 'newperson', 'user'], ['Send a file', 'sendfile', 'folder']];
  function local(t) {
    const w = t.toLowerCase(), fits = (...x) => x.join(' ').toLowerCase().includes(w), l = [];
    DO.forEach(([n, a, i]) => fits(n) && l.push([i, n, 'Do', () => acts[a]()])); MENU.forEach(([, p, i, n]) => fits(n) && l.push([i, n, 'Page', () => go(p)]));
    if (t) for (const [k, p, i] of [['services', 'solutions', 'box'], ['campaigns', 'campaigns', 'target']]) S.cat[k].forEach((x, n) => fits(x.name, x.id) && l.push([i, x.name, k === 'services' ? 'Solution' : 'Campaign', async () => { await go(p); acts.open(n); }]));
    return l.slice(0, 12);
  }
  function paint() { $('seekList').innerHTML = hits.map(([i, n, t], k) => `<button type="button" role="option" id="hit${k}" aria-selected="${k === on}" data-hit="${k}">${Icon(i)}<b>${esc(n)}</b><small>${esc(t)}</small></button>`).join('') || '<p class="hint">Nothing found.</p>'; $('seekIn').setAttribute('aria-activedescendant', hits.length ? 'hit' + on : ''); const el = $('hit' + on); if (el) el.scrollIntoView({ block: 'nearest' }); }
  async function look() {
    const t = $('seekIn').value.trim(), mine = ++turn; hits = local(t); on = 0; paint(); if (t.length < 2) return;
    clearTimeout(wait); wait = setTimeout(async () => { try { const f = (await api('adminFind', { q: t })).found; if (mine !== turn) return; hits = [...local(t), ...f.orders.map(o => ['bag', `${o.ref}, ${[o.first, o.last].filter(Boolean).join(' ')}`, `Order, ${money(o.total)}, ${STATUS[o.status]}`, () => acts.openorder(o.ref)]), ...f.people.map(p => ['user', p.name, p.email, () => acts.person(p.id)]), ...f.inbox.map(m => ['chat', m.email, `${m.kind}, ${m.status}`, () => acts.mail(m.id)])]; paint(); } catch (e) { say(e.message, true); } }, 220);
  }
  acts.seek = () => { box.innerHTML = `<input id="seekIn" type="search" role="combobox" aria-expanded="true" aria-controls="seekList" aria-label="Search" placeholder="Search orders, people, solutions and pages" autocomplete="off"><div id="seekList" role="listbox" aria-label="Results"></div>`; $('seekIn').oninput = look; box.showModal(); look(); };
  const take = run(async k => { const h = hits[k]; if (!h) return; box.close(); await h[3](); });
  box.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); on = (on + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % (hits.length || 1); paint(); } else if (e.key === 'Enter') { e.preventDefault(); take(on); } });
  box.addEventListener('click', e => { if (e.target === box) return box.close(); const b = e.target.closest('[data-hit]'); if (b) take(Number(b.dataset.hit)); });
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && S.cat && !$('app').hidden) { e.preventDefault(); if (box.open) box.close(); else if (!$('box').open) acts.seek(); } });

  // ---- the small label over a chart ----
  const tip = document.createElement('div'); tip.id = 'tip'; tip.hidden = true; document.body.append(tip);
  document.addEventListener('pointermove', e => { const t = e.target.closest && e.target.closest('[data-tip]'); tip.hidden = !t; if (!t) return; tip.textContent = t.dataset.tip; const r = t.getBoundingClientRect(), w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; tip.style.top = r.top - 34 + 'px'; });
})();
