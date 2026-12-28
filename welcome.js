// The public landing page: a workflow you can run, a scroll scene, a team picker, an hours calculator and the solutions.
(function () {
  'use strict';
  const { esc, money } = Platform, $ = id => document.getElementById(id), all = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion:reduce)'), wait = ms => new Promise(r => setTimeout(r, ms));
  const clamp = v => Math.min(1, Math.max(0, v)), ease = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
  const roles = () => CS_CATALOG.agents.roles, role = id => roles().find(r => r.id === id);
  // Drawn on a 24 by 24 grid.
  const ICON = {
    'deal-scout': 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 21 21', 'follow-up-closer': 'M3 11 21 3l-6 18-4-7zM11 14l10-11', 'growth-coach': 'M3 20h18M5 16l5-6 4 3 6-8M15 5h5v5',
    support: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5', content: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', scheduler: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M9 15l2 2 4-4',
    in: 'M3 13h5l2 3h4l2-3h5M3 13l3-8h12l3 8v6H3z', you: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.500-6 8-6s8 2 8 6', out: 'M4 12l6 6L20 6',
    mail: 'M3 6h18v12H3zM3 7l9 7 9-7', crm: 'M12 9c4 0 7-1 7-3s-3-3-7-3-7 1-7 3 3 3 7 3zM5 6v12c0 2 3 3 7 3s7-1 7-3V6M5 12c0 2 3 3 7 3s7-1 7-3', docs: 'M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h7', sheet: 'M4 4h16v16H4zM4 9h16M4 14h16M10 4v16'
  };
  const glyph = r => (ICON[r.id] ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[r.id]}"/></svg>` : `<i aria-hidden="true">${esc(r.icon)}</i>`);

  if (Platform.read('cryptic_token', '')) { all('[data-login]').forEach(a => { a.textContent = 'Open the app'; }); all('[data-signup]').forEach(a => { a.textContent = 'Open the app'; a.href = './'; }); }

  // ---- the run ----
  const RUNS = [
    { tab: 'A new lead', from: 'Website form', agents: ['deal-scout', 'follow-up-closer'], out: 'Sent and saved', say: ['A company asks for prices through your website.', 'checks the company against your ideal customer.', 'drafts a reply with two open times.'], done: 'The email is out and the lead is in your CRM.',
      drafts: ['Hi Dana, thanks for writing. Would Tuesday at 10:00 or Wednesday at 2:00 suit you for a short call?', 'Hi Dana, thanks for writing. Prices start at $1,500. Would Tuesday at 10:00 suit you to go through it?'] },
    { tab: 'A customer question', from: 'Website chat', agents: ['support', 'scheduler'], out: 'Answered', say: ['A customer asks how to change a delivery address.', 'finds the answer in your help documents.', 'keeps a call time ready in case a person is needed.'], done: 'The customer has an answer and the question is logged.',
      drafts: ['Yes, you can change it until the parcel ships. Send us the new address here.', 'Yes, until the parcel ships. Send the new address here, or pick a time and we will call you.'] },
    { tab: 'The weekly report', from: 'Your numbers', agents: ['growth-coach', 'content'], out: 'Shared', say: ['Sales and marketing numbers arrive on Friday.', 'compares them with last week.', 'drafts the posts the plan needs.'], done: 'The plan is with your team and the drafts are on the calendar.',
      drafts: ['More replies, fewer new leads. Plan: spend two hours less on posts and two more on outreach.', 'More replies, fewer new leads. Plan: keep the posts and test one new outreach message.'] }
  ];
  const board = $('board'), narrow = matchMedia('(max-width:700px)');
  let turn = 0, picked = 0, at = 0, lengths, answer;
  $('tabs').innerHTML = RUNS.map((r, i) => `<button type="button" data-run="${i}">${r.tab}</button>`).join('');

  function drawBoard() {
    const small = narrow.matches, r = RUNS[picked], name = id => (role(id) || { name: 'Agent' }).name;
    const pts = small ? [[60, 46], [300, 136], [60, 226], [300, 316], [60, 406]] : [[90, 220], [345, 110], [600, 220], [855, 110], [1110, 220]];
    const labels = [[r.from, 'Request'], [name(r.agents[0]), 'Agent'], [name(r.agents[1]), 'Agent'], ['You', 'Approval'], [r.out, 'Result']], icons = ['in', ...r.agents, 'you', 'out'];
    const bend = (a, b) => (small ? `C${a[0]} ${(a[1] + b[1]) / 2} ${b[0]} ${(a[1] + b[1]) / 2} ${b[0]} ${b[1]}` : `C${(a[0] + b[0]) / 2} ${a[1]} ${(a[0] + b[0]) / 2} ${b[1]} ${b[0]} ${b[1]}`);
    const path = n => `M${pts[0]}` + pts.slice(1, n + 1).map((p, i) => bend(pts[i], p)).join('');
    board.setAttribute('viewBox', small ? '0 0 360 456' : '0 0 1200 330');
    board.innerHTML = `<path class="track" d="${path(4)}"/><path class="lit" d="${path(4)}"/>` + pts.map(([x, y], i) => {
      const t = small ? (x < 180 ? [x + 50, 'start'] : [x - 50, 'end']) : [x, 'middle'], ty = small ? y - 2 : y + 70;
      return `<g class="stop"><circle class="disc" cx="${x}" cy="${y}" r="36"/><circle class="arc" cx="${x}" cy="${y}" r="44" pathLength="100" stroke-dasharray="18 7 30 45"/><path class="glyph" transform="translate(${x - 15} ${y - 15}) scale(1.25)" d="${ICON[icons[i]] || ICON.docs}"/><text x="${t[0]}" y="${ty}" text-anchor="${t[1]}">${esc(labels[i][0])}</text><text class="sub" x="${t[0]}" y="${ty + 20}" text-anchor="${t[1]}">${labels[i][1]}</text></g>`;
    }).join('') + (() => { // the gate stands just after "You"
      const [a, b] = [pts[3], pts[4]], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
      return `<g class="doors" transform="translate(${x} ${y}) rotate(${small ? 65 : 0})"><rect x="-5" y="-34" width="10" height="33" rx="3"/><rect x="-5" y="1" width="10" height="33" rx="3"/></g>`;
    })() + '<g class="doc"><rect x="-17" y="-22" width="34" height="44" rx="5"/><path d="M-9-10H9M-9-1H9M-9 8H3"/></g>';
    const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    lengths = pts.map((p, i) => { if (!i) return 0; probe.setAttribute('d', path(i)); return probe.getTotalLength(); });
    place(at);
  }
  // at is a place on the line in stops: 0 is the source, 3 is the person, 4 is the result.
  function place(v) {
    at = v; const i = Math.min(3, Math.floor(v)), len = mix(lengths[i], lengths[i + 1], v - i), line = board.querySelector('.lit'), p = line.getPointAtLength(len);
    line.setAttribute('stroke-dasharray', len + ' 9999');
    board.querySelector('.doc').setAttribute('transform', `translate(${p.x} ${p.y})`);
    board.querySelector('.doors').classList.toggle('open', v > 3.02);
    all('.stop', board).forEach((g, n) => { g.classList.toggle('done', n < v - 0.05); g.classList.toggle('on', Math.abs(n - v) < 0.05); });
  }
  function move(to, my) {
    const from = at, ms = still.matches ? 0 : 1100 * Math.max(0.6, Math.abs(to - from)), t0 = performance.now();
    return new Promise(done => { (function step(now) { if (my !== turn) return; const t = ms ? clamp((now - t0) / ms) : 1; place(mix(from, to, ease(t))); if (t < 1) requestAnimationFrame(step); else done(); })(t0); });
  }
  async function run(i = picked) {
    const my = ++turn, r = RUNS[picked = i], live = () => my === turn, tell = t => { $('now').textContent = t; }, rest = ms => wait(still.matches ? 300 : ms);
    all('[data-run]').forEach((b, n) => b.setAttribute('aria-pressed', n === i));
    $('draft').hidden = $('again').hidden = true; at = 0; drawBoard(); tell(r.say[0]); await rest(1500);
    for (const n of [1, 2]) { if (!live()) return; await move(n, my); if (!live()) return; tell(`${(role(r.agents[n - 1]) || { name: 'The agent' }).name} ${r.say[n]}`); await rest(1900); }
    for (let v = 0; ; v++) {
      if (!live()) return; await move(3, my); if (!live()) return;
      tell(v ? 'Here is the new version. Send it?' : 'The work stops here. Send it?');
      $('draftText').textContent = r.drafts[v % 2]; $('draft').hidden = false;
      const ok = await new Promise(done => { answer = done; }); if (!live()) return;
      $('draft').hidden = true; if (ok) break;
      tell('Your note goes back to the agent.'); await move(2, my); await rest(1100);
    }
    tell('Approved.'); await move(4, my); if (!live()) return;
    tell(r.done); $('again').hidden = false;
    if (document.activeElement === document.body) $('again').focus({ preventScroll: true }); // the button they pressed is gone
  }
  $('tabs').onclick = e => { const b = e.target.closest('[data-run]'); if (b) run(+b.dataset.run); };
  $('yes').onclick = () => answer(true); $('no').onclick = () => answer(false); $('again').onclick = () => run();
  narrow.addEventListener('change', drawBoard);
  if (!still.matches) board.addEventListener('pointermove', e => { if (at === 3) return; const b = board.getBoundingClientRect(); board.style.transform = `perspective(1400px) rotateY(${((e.clientX - b.left) / b.width - 0.5) * 5}deg)`; });
  board.addEventListener('pointerleave', () => { board.style.transform = ''; });

  // ---- scroll scene ----
  const TOOLS = [['Inbox', 'mail', 0.2, 0.2, -16], ['CRM', 'crm', 0.8, 0.16, 12], ['Calendar', 'scheduler', 0.58, 0.42, 21], ['Spreadsheets', 'sheet', 0.16, 0.62, 9], ['Documents', 'docs', 0.84, 0.66, -13], ['Website chat', 'support', 0.44, 0.86, -7]];
  const ABOUT = ['We go through how the work runs today and pick the tasks worth handing over.', 'We design each agent: its job, its sources, its limits and who approves.', 'We connect your tools. You see every task run before it counts.', 'The agents go live. You approve, correct and see what changed.'];
  $('phases').innerHTML = Pricing.PHASES.map((p, i) => `<li><b>${esc(p)}</b>${ABOUT[i] || ''}</li>`).join('');
  $('core').insertAdjacentHTML('beforebegin', TOOLS.map(t => `<div class="tile"><svg viewBox="0 0 24 24"><path d="${ICON[t[1]]}"/></svg>${t[0]}</div>`).join(''));
  $('wires').innerHTML = TOOLS.map(() => '<line/>').join('') + TOOLS.map(() => '<circle r="5"/>').join('');
  const tiles = all('.tile'), lines = all('line', $('wires')), dots = all('circle', $('wires')), steps = all('#phases li');
  function scene(now) {
    const box = $('scene'), w = box.clientWidth, h = box.clientHeight, sec = $('how').getBoundingClientRect(), high = box.parentNode.offsetHeight, p = still.matches ? 1 : clamp((innerHeight - high - sec.top) / (sec.height - high));
    const tw = tiles[0].offsetWidth, th = tiles[0].offsetHeight, cx = w / 2, cy = h / 2, rx = Math.min(w / 2 - tw / 2 - 12, h * 0.5), ry = Math.min(h / 2 - th / 2 - 16, w * 0.46);
    const tidy = ease(clamp((p - 0.08) / 0.2)), ring = ease(clamp((p - 0.28) / 0.24)), wire = ease(clamp((p - 0.54) / 0.18)), live = clamp((p - 0.74) / 0.06);
    TOOLS.forEach((t, i) => {
      const a = -Math.PI / 2 + i * Math.PI / 3, drift = still.matches ? 0 : (1 - tidy) * Math.sin(now / 900 + i * 2) * 9;
      const x = mix(mix(tw / 2, w - tw / 2, t[2]), cx + Math.cos(a) * rx, ring), y = mix(mix(th / 2, h - th / 2, t[3]) + drift, cy + Math.sin(a) * ry, ring);
      tiles[i].style.transform = `translate(${x - tw / 2}px,${y - th / 2}px) rotate(${t[4] * (1 - tidy)}deg)`;
      const l = lines[i]; l.setAttribute('x1', x); l.setAttribute('y1', y); l.setAttribute('x2', mix(x, cx, wire)); l.setAttribute('y2', mix(y, cy, wire)); l.style.opacity = wire ? 1 : 0;
      const run = (now / 1500 + i / 6) % 1, go = i % 2 ? run : 1 - run; dots[i].setAttribute('cx', mix(x, cx, go)); dots[i].setAttribute('cy', mix(y, cy, go)); dots[i].style.opacity = live;
    });
    const c = $('core'), s = 0.2 + 0.8 * ease(clamp((p - 0.48) / 0.16)); c.style.opacity = clamp((p - 0.46) / 0.06); c.style.transform = `translate(${cx - c.offsetWidth / 2}px,${cy - c.offsetHeight / 2}px) scale(${s + (live && !still.matches ? Math.sin(now / 420) * 0.02 : 0)})`;
    const sc = clamp(p / 0.24); $('scan').style.transform = `translateX(${mix(-140, w, sc)}px)`; $('scan').style.opacity = sc > 0 && sc < 1 ? 1 : 0;
    steps.forEach((li, i) => li.classList.toggle('on', still.matches || i === Math.min(3, Math.floor(p * 4))));
  }

  // One loop for everything that moves, only while it is on screen.
  const seen = new Set(), arcs = () => all('.arc', board);
  const watch = new IntersectionObserver(es => { for (const e of es) seen[e.isIntersecting ? 'add' : 'delete'](e.target.id); if (seen.has('run') && !run.begun) { run.begun = true; run(); } }, { threshold: 0 });
  watch.observe($('run')); watch.observe($('how')); drawBoard(); $('now').textContent = RUNS[0].say[0]; scene(0);
  if (still.matches) addEventListener('resize', () => scene(0));
  else (function loop(now) { if (seen.has('how')) scene(now); if (seen.has('run')) arcs().forEach((a, i) => { a.style.transform = `rotate(${now / 40 * (i % 2 ? -1 : 1)}deg)`; }); requestAnimationFrame(loop); })(0);

  // ---- team ----
  let team = null;
  function drawTeam() {
    const { teams } = CS_CATALOG.agents; team = (team || teams[0]?.roles || []).filter(role);
    const same = t => t.roles.length === team.length && t.roles.every(id => team.includes(id));
    $('presets').innerHTML = teams.map((t, i) => `<button type="button" data-team="${i}" aria-pressed="${same(t)}">${esc(t.name)}</button>`).join('');
    $('pick').innerHTML = roles().map(r => `<button type="button" data-role="${esc(r.id)}" aria-pressed="${team.includes(r.id)}">${glyph(r)}<span><b>${esc(r.name)}</b><span>${esc(r.purpose)}</span></span></button>`).join('');
    // Agents that stay keep their place, so only new ones drop in.
    const tree = $('tree'), had = new Map(all('li[data-id]', tree).map(li => [li.dataset.id, li])); tree.innerHTML = '';
    for (const id of team) { const r = role(id), li = had.get(id) || Object.assign(document.createElement('li'), { innerHTML: `<div>${esc(r.name)}<small>${esc(r.outcome)}</small></div>` }); if (had.has(id)) li.style.animation = 'none'; li.dataset.id = id; tree.append(li); }
    if (!team.length) tree.innerHTML = '<li class="none">Your team is empty. Tap an agent to add it.</li>';
    $('price').textContent = team.length ? money(Pricing.price({ kind: 'agents', team: team.map(role) }, CS_CATALOG).price) : '$0';
    $('priceNote').textContent = team.length === 1 ? 'for 1 agent, as listed' : `for ${team.length} agents, as listed`;
    $('build').href = 'agent-builder.html' + (team.length ? '?roles=' + team.map(encodeURIComponent).join('.') : '');
  }
  $('team').onclick = e => {
    const p = e.target.closest('[data-role]'), t = e.target.closest('[data-team]'); if (!p && !t) return;
    if (p) team = team.includes(p.dataset.role) ? team.filter(x => x !== p.dataset.role) : [...team, p.dataset.role]; else team = [...CS_CATALOG.agents.teams[t.dataset.team].roles];
    drawTeam(); $(p ? 'pick' : 'presets').querySelector(p ? `[data-role="${CSS.escape(p.dataset.role)}"]` : `[data-team="${t.dataset.team}"]`).focus({ preventScroll: true });
  };

  // ---- hours ----
  function drawHours() {
    const [people, times, minutes] = ['people', 'times', 'minutes'].map(id => { const v = +$(id).value; document.querySelector(`output[for=${id}]`).textContent = v; return v; });
    const hours = people * times * minutes / 60 * 52 / 12, days = hours / 8, rows = Math.min(5, Math.max(1, Math.ceil(days / 20)));
    $('hoursOut').textContent = Math.round(hours).toLocaleString('en-US');
    $('days').innerHTML = Array.from({ length: rows * 20 }, (_, i) => `<i style="--f:${clamp(days - i) * 100}%"></i>`).join('');
    const d = Math.round(days * 10) / 10; $('daysNote').textContent = `That is ${d.toLocaleString('en-US')} working ${d === 1 ? 'day' : 'days'} of 8 hours. ${days > 100 ? 'More than fits here: each row is one person for a month.' : 'Each row is one person for a month.'}`;
  }
  $('dials').oninput = drawHours; drawHours();

  // ---- solutions ----
  let shown = 0;
  function drawSolutions() {
    const list = CS_CATALOG.services, s = list[shown = Math.min(shown, list.length - 1)];
    $('names').innerHTML = list.map((x, i) => `<button type="button" data-n="${i}" aria-pressed="${i === shown}">${esc(x.name)}</button>`).join(''); show(s);
  }
  function show(s) { $('show').innerHTML = `<strong>${esc(s.name)}</strong><p>${esc(s.description)}</p><p>From ${money(s.price)}, ${esc(s.timeline)}${/\d$/.test(s.timeline) ? ' weeks' : ''}</p><a class="btn" href="./">See it in the marketplace</a>`; }
  function choose(e) { const b = e.target.closest('[data-n]'); if (!b || +b.dataset.n === shown) return; shown = +b.dataset.n; all('[data-n]').forEach((x, i) => x.setAttribute('aria-pressed', i === shown)); show(CS_CATALOG.services[shown]); }
  $('names').onclick = choose; $('names').onpointerover = e => { if (e.pointerType === 'mouse') choose(e); };

  const draw = () => { drawTeam(); drawSolutions(); }; draw(); Theme.paint();
  // The built-in catalog is on screen already; the live one replaces it when it arrives.
  Platform.load().then(s => { draw(); const w = (CS_CATALOG.site || {}).landing || {}; for (const [k, at] of [['title', '.intro h1'], ['lead', '.intro .lead'], ['lastTitle', '.last h2'], ['lastText', '.last p']]) if (w[k]) document.querySelector(at).textContent = w[k]; if (/^[^\s@]+@[^\s@]+$/.test(s.email || '')) $('mail').href = 'mailto:' + s.email; }).catch(() => {});
})();

// The Business OS: one example for each department. They show how it works and are marked as examples.
(function () {
  'use strict';
  const D = [['Command', 'Plan my next 30 days', ['Reads your goal, tasks and leads', 'Splits the plan into tasks with dates', 'Hands the landing page to Growth'], 'Add 9 tasks to your list'],
    ['Research', 'Who are my closest competitors?', ['Searches the web', 'Compares offers and public prices', 'Lists the source of every fact'], 'Save the comparison as a note'],
    ['Brand', 'Sharpen my offer', ['Reads who you sell to', 'Writes three versions of the promise'], 'Change the offer in your profile'],
    ['Growth', 'Build a landing page for my offer', ['Reads your offer', 'Writes the page and its form', 'Shows you the draft'], 'Publish the landing page'],
    ['Sales', 'Who should I follow up with?', ['Reads your pipeline and notes', 'Writes a message for each person'], 'Move two leads to Contacted'],
    ['Content', 'Plan a week of posts', ['Reads how you sound', 'Writes five posts in full'], 'Save the posts as a note'],
    ['Client care', 'Is any order waiting for me?', ['Looks at your open orders', 'Finds a step that is ready'], 'Approve the logo step'],
    ['Operations', 'Turn my weekly work into routines', ['Reads your repeated tasks', 'Writes a routine for Monday at 8'], 'Add the Monday routine']];
  const names = document.getElementById('depts'), demo = document.getElementById('demo');
  names.innerHTML = D.map((d, i) => `<button type="button" aria-pressed="false" data-dept="${i}">${d[0]}</button>`).join('');
  function show(i, answer) {
    const [name, ask, did, wait] = D[i];
    names.querySelectorAll('button').forEach((b, n) => b.setAttribute('aria-pressed', n === i));
    demo.innerHTML = `<p class="muted">Example, ${name}</p><p class="you-say">${ask}</p><ul>${did.map(x => `<li>✓ ${x}</li>`).join('')}</ul><div class="wait"><strong>${wait}</strong>${answer ? `<p>${answer === 'yes' ? 'Done. You said yes, so it happened.' : 'Nothing was changed. You said no.'}</p><div class="actions"><button type="button" class="btn small" data-again>Show it again</button></div>` : '<div class="actions"><button type="button" class="btn small" data-answer="no">No</button><button type="button" class="btn small main" data-answer="yes">Approve</button></div>'}</div>`;
  }
  let now = 3; show(now);
  names.addEventListener('click', e => { const b = e.target.closest('[data-dept]'); if (b) show(now = +b.dataset.dept); });
  demo.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; show(now, b.dataset.answer); demo.querySelector('button').focus(); });
})();
