// Lets the agents of your Business OS work on this computer or server. Needs Node.js 18 or newer and nothing else.
//
//   node os-runner.mjs <address> <key> install   the first time; the Connectors page shows the whole line
//   node os-runner.mjs                           start in this window
//   node os-runner.mjs install                   start now and with every login (Windows) or with the server (Linux), without a window
//   node os-runner.mjs remove                    stop, and do not start by itself any more
//
// Agents can only start the commands in os-runner.json, next to this file. Nothing from outside can add one.
//   "run" as a text goes through the shell, and the task arrives as standard input.
//   "run" as a list starts one program, and {input} is replaced by the task.
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer, connect } from 'node:net';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const me = fileURLToPath(import.meta.url), here = dirname(me), file = join(here, 'os-runner.json'), logs = join(here, 'os-runner.log'), win = process.platform === 'win32', TASK = 'Business OS runner';
const [a, b, c] = process.argv.slice(2), first = /^https?:/.test(a || ''), act = first ? c : a;
const log = t => { const l = new Date().toISOString() + ' ' + t; console.log(l); try { if (existsSync(logs) && statSync(logs).size > 5e6) renameSync(logs, logs + '.old'); appendFileSync(logs, l + '\n'); } catch { /* a full disk must not stop the work */ } };
const end = (t, code = 0) => { (code ? console.error : console.log)(t); process.exit(code); };
const has = x => spawnSync(win ? 'where' : 'which', [x], { stdio: 'ignore' }).status === 0;

if (first) {
  if (!/^cs_dev_/.test(b || '')) end('The key is missing. Copy the whole line from the Connectors page.', 1);
  const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { atOnce: 3, minutes: 30, folder: 'work', commands: {
    check: { about: 'Tells whether this computer answers', run: 'node -p "require(\'os\').hostname() + \' works, \' + process.platform + \', Node \' + process.version"' },
    ...(has('claude') && { claude_code: { about: 'Claude Code works in the folder of the runner. It may read files, not change them, until you add permissions to this line', run: 'claude -p' } }),
    ...(has('codex') && { codex: { about: 'Codex works in the folder of the runner. It may read files, not change them, until you add permissions to this line', run: 'codex exec -' } }),
    ...(has(win ? 'grok.exe' : 'grok') && { grok: { about: 'Grok works in the folder of the runner', run: ['grok', '-p', '{input}'] } }) } };
  writeFileSync(file, JSON.stringify({ ...old, address: a, key: b }, null, 2)); if (!win) chmodSync(file, 0o600);
}
if (!existsSync(file)) end('Start it once with the address and the key from the Connectors page.', 1);
const conf = JSON.parse(readFileSync(file, 'utf8')), work = resolve(here, conf.folder || 'work'); mkdirSync(work, { recursive: true });
const port = 20000 + parseInt(createHash('sha256').update(conf.key).digest('hex').slice(0, 6), 16) % 40000; // one runner per key: the second finds this door taken

if (act === 'install' || act === 'remove') {
  if (process.platform === 'linux') {
    const root = process.getuid() === 0, dir = root ? '/etc/systemd/system' : join(os.homedir(), '.config/systemd/user'), unit = 'business-os-runner.service', ctl = (...x) => spawnSync('systemctl', [...(root ? [] : ['--user']), ...x], { stdio: 'inherit' }).status === 0;
    if (act === 'remove') { ctl('disable', '--now', unit); rmSync(join(dir, unit), { force: true }); ctl('daemon-reload'); } else {
      mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, unit), `[Unit]\nDescription=Business OS runner\nAfter=network-online.target\nWants=network-online.target\n\n[Service]\nExecStart="${process.execPath}" "${me}"\nWorkingDirectory=${here}\nEnvironment="PATH=${process.env.PATH}"\nRestart=always\nRestartSec=5\n\n[Install]\nWantedBy=${root ? 'multi-user' : 'default'}.target\n`);
      if (!root) spawnSync('loginctl', ['enable-linger'], { stdio: 'inherit' }); if (!ctl('daemon-reload') || !ctl('enable', '--now', unit)) end('systemd did not accept the service.', 1);
    }
  } else if (!win) { if (act === 'install') end('On a Mac it does not start by itself yet. Start it with: node os-runner.mjs', 1); } else {
    const q = s => "'" + s.replace(/'/g, "''") + "'";
    const ps = act === 'remove' ? `Unregister-ScheduledTask -TaskName ${q(TASK)} -Confirm:$false -ErrorAction SilentlyContinue`
      : `$t=New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME; $r=New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 5); $x=New-ScheduledTaskAction -Execute conhost.exe -Argument ${q(`--headless "${process.execPath}" "${me}"`)} -WorkingDirectory ${q(here)}; $s=New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit 0 -MultipleInstances IgnoreNew -StartWhenAvailable; Register-ScheduledTask -TaskName ${q(TASK)} -Trigger $t,$r -Action $x -Settings $s -Force | Out-Null; Start-ScheduledTask -TaskName ${q(TASK)}`;
    if (spawnSync('powershell', ['-NoProfile', '-Command', ps], { stdio: 'inherit' }).status && act === 'install') end('Windows did not accept the task.', 1);
  }
  if (act === 'install') end('It runs now and starts by itself from now on. What it does is in os-runner.log. To stop it: node os-runner.mjs remove');
  await new Promise(f => { const c = connect(port, '127.0.0.1', () => c.end('stop ' + conf.key)); c.on('close', f); c.on('error', f); }); end('Stopped and removed.');
}

const running = new Set(), stopAll = () => { for (const c of running) kill(c); log('stopped'); process.exit(0); };
await new Promise(f => createServer(c => { c.on('error', () => {}); c.on('data', d => { if (String(d) === 'stop ' + conf.key) stopAll(); }); }).once('error', () => end('It already runs on this computer.')).listen(port, '127.0.0.1', f));
process.on('SIGTERM', stopAll); process.on('SIGINT', stopAll);

const clean = n => String(n).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30);
// Read each time, so a new command works without a restart.
const commands = () => { try { conf.commands = JSON.parse(readFileSync(file, 'utf8')).commands || {}; } catch (e) { log('os-runner.json cannot be read: ' + e.message); } return conf.commands; };
function kill(c) { if (win) spawnSync('taskkill', ['/pid', String(c.pid), '/t', '/f'], { stdio: 'ignore' }); else try { process.kill(-c.pid, 'SIGKILL'); } catch { /* it is gone already */ } }
function run(job) {
  return new Promise(done => {
    const c = Object.entries(commands()).find(([n]) => clean(n) === job.tool)?.[1], start = Date.now(); if (!c?.run) return done({ id: job.id, ok: false, text: 'This command is not in os-runner.json any more.' });
    const list = Array.isArray(c.run), [cmd, args] = list ? [c.run[0], c.run.slice(1).map(x => x.split('{input}').join(job.input))] : [c.run, []], minutes = Math.min(300, Number(c.minutes || conf.minutes) || 30); let out = '', err = '', late = false;
    const p = spawn(cmd, args, { cwd: c.folder ? resolve(here, c.folder) : work, shell: !list, windowsHide: true, detached: !win }), keep = (s, d) => (s + d).slice(-200000); running.add(p); log(`${job.tool} ${job.id} started`);
    const t = setTimeout(() => { late = true; kill(p); }, minutes * 6e4), close = (code, e) => { if (!running.delete(p)) return; clearTimeout(t); log(`${job.tool} ${job.id} ended, exit ${code}, ${Math.round((Date.now() - start) / 1000)} s`); const ok = code === 0 && !late; done({ id: job.id, ok, text: late ? `Stopped after ${minutes} minutes.\n${out.slice(-3000)}` : ok ? out.trim() || 'Done.' : (e || err.trim().slice(-3000) || out.trim().slice(-3000) || 'Exit code ' + code) }); };
    p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8'); p.stdout.on('data', d => { out = keep(out, d); }); p.stderr.on('data', d => { err = keep(err, d); }); p.stdin.on('error', () => {}); p.on('error', e => close(-1, e.message)); p.on('close', code => close(code)); p.stdin.end(list ? '' : job.input);
  });
}
async function ask(body) {
  const r = await fetch(conf.address, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + conf.key }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) }), x = await r.json().catch(() => ({}));
  if (r.status === 401) { log('The key is not valid any more. Set this computer up again under Connectors.'); process.exit(1); } if (!r.ok) throw new Error(x.error || 'answer ' + r.status); return x;
}
// A result is sent until it arrives.
async function report(d) { for (let n = 1; ; n++) try { return await ask({ done: [d], room: 0 }); } catch (e) { log('result not sent: ' + e.message); await new Promise(f => setTimeout(f, Math.min(60, n * 5) * 1000)); } }

log(`started on ${os.hostname()}, commands: ${Object.keys(commands()).join(', ') || 'none'}`);
for (let bad = 0, busy = new Set(), most = Math.max(1, Math.min(20, Number(conf.atOnce) || 3)); ;) {
  try {
    const room = most - running.size, { job } = await ask({ commands: Object.entries(commands()).map(([name, c]) => ({ name, title: c.title || name, about: c.about || '', input: c.input || '' })), room, wait: room ? 25 : 0 });
    if (bad) log('connected again'); bad = 0; if (job) { const p = run(job).finally(() => busy.delete(p)); busy.add(p); p.then(report); } else if (!room) await Promise.race([...busy, new Promise(f => setTimeout(f, 10000))]); // goes on as soon as one is done
  } catch (e) { if (!bad++) log('no connection: ' + e.message); await new Promise(f => setTimeout(f, Math.min(60, bad * 5) * 1000)); }
}
