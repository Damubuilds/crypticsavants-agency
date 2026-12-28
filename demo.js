// The demo gallery: pictures, videos, scrolling pictures, live websites and HTML in one place.
// Shown in the marketplace windows and above the first step of every builder. The admin edits it.
// catalog.demos = { [listing id or builder id]: [{ type: image|video|scroll|site|html, url, code, title, text }] }
(function (g) {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const TYPES = [['image', 'Picture'], ['video', 'Video'], ['scroll', 'Scrolling picture of a page'], ['site', 'Live website or app'], ['html', 'HTML code']];
  const BUILDERS = [['builder-campaign', 'Campaign builder'], ['builder-360', '360 campaign builder'], ['builder-agents', 'Agent team builder'], ['builder-business', 'Build a Biz'], ['builder-programs', '360 Programs'], ['builder-brand', 'Brand builder']];
  // Until the admin adds demos, a gallery shows the listing's own pictures and working pages of this platform.
  const live = (url, title, text) => ({ type: 'site', url, title, text });
  const LANDING = live('welcome.html', 'Live website', 'A working landing page with motion. Click and scroll in it like a visitor.');
  const AGENTS = live('agents.html', 'Live agent teams', 'The ready-made agent teams you can order and change.');
  const LEADS = live('studio.html?p=/lead-engine', 'Live lead tool', 'The Lead Engine: find leads, keep them in lists and send them on.');
  const LIBRARY = live('studio.html?p=/data-library', 'Live data library', 'Your leads in one table with research columns.');
  const START = { 'builder-campaign': [LANDING, LEADS], 'builder-360': [LANDING, AGENTS, LEADS], 'builder-agents': [AGENTS, LANDING], 'builder-business': [LANDING, AGENTS, LEADS], 'builder-programs': [LANDING, LEADS], 'builder-brand': [LANDING] };
  const pics = s => [...new Set([].concat(s.slides && s.slides.length ? s.slides : s.media || []))];

  function of(cat, id) {
    const own = (cat.demos || {})[id]; if (own && own.length) return own;
    if (START[id]) return START[id];
    const s = cat.services.find(x => x.id === id), c = !s && cat.campaigns.find(x => x.id === id);
    if (c) return c.services.map(m => cat.services.find(x => x.id === m)).filter(x => x && pics(x)[0]).slice(0, 4).map(x => ({ type: 'image', url: pics(x)[0], title: x.name, text: x.description })).concat(LANDING);
    if (!s) return [];
    return pics(s).slice(0, 3).map((url, i) => ({ type: 'image', url, title: 'Picture ' + (i + 1), text: s.description })).concat(/agent|chat|automation/i.test(s.name) ? AGENTS : /data|lead|linkedin|email|crm|analytics/i.test(s.name) ? LEADS : LANDING);
  }

  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const large = u => u.replace(/w=\d+&h=\d+/, 'w=1000&h=560').replace(/([?&])w=\d+$/, '$1w=1000');
  function view(x) {
    const name = esc(x.title || 'Demo'), url = esc(x.url || '');
    if (x.type === 'image') return `<img src="${esc(large(x.url || ''))}" alt="${name}">`;
    if (x.type === 'scroll') return `<div class="demo-scroll"><img src="${url}" alt="${name}"></div><button type="button" class="demo-pause" data-demo-pause aria-pressed="${calm()}">Pause</button>`;
    if (x.type === 'video') {
      const y = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,20})/.exec(x.url), v = /vimeo\.com\/(?:video\/)?(\d+)/.exec(x.url), on = calm() ? 0 : 1;
      if (y || v) return `<iframe src="${y ? `https://www.youtube-nocookie.com/embed/${y[1]}?autoplay=${on}&mute=1&loop=1&playlist=${y[1]}` : `https://player.vimeo.com/video/${v[1]}?autoplay=${on}&muted=1&loop=1`}" title="${name}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
      return `<video src="${url}" controls muted loop playsinline${on ? ' autoplay' : ''} aria-label="${name}"></video>`;
    }
    // Other people's pages get their own origin; pasted code gets none, so it cannot reach the visitor's login.
    const own = !/^https?:/.test(x.url || ''), w = innerWidth < 700 ? 390 : 1280;
    return `<div class="demo-bar"><span>${x.type === 'html' ? 'Live preview' : own ? esc(location.host) + '/' + url : url}</span>${[[1280, 'Desktop'], [820, 'Tablet'], [390, 'Phone']].map(([n, t]) => `<button type="button" data-demo-w="${n}" aria-pressed="${n === w}">${t}</button>`).join('')}</div><div class="demo-port" data-w="${w}"><iframe title="${name}" ${x.type === 'html' ? `sandbox="allow-scripts allow-forms allow-popups" srcdoc="${esc(x.code)}"` : `src="${url}"${own ? '' : ' sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerpolicy="no-referrer"'}`}></iframe></div>`;
  }
  const side = x => `<h4>${esc(x.title || 'Demo')}</h4>${x.text ? `<p>${esc(x.text)}</p>` : ''}${x.type === 'site' ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">Open in a new tab</a>` : ''}`;

  // fold: above a builder the visitor can close the gallery, and it stays closed.
  function html(items, fold) {
    if (!items.length) return '';
    let shut = false; try { shut = fold && localStorage.getItem('cs_demo') === '0'; } catch (e) { /* storage is blocked */ }
    const body = `<div class="demo-tabs">${items.map((x, i) => `<button type="button" data-demo-at="${i}" aria-pressed="${!i}">${esc(x.title || TYPES.find(t => t[0] === x.type)[1])}</button>`).join('')}</div><div class="demo-body"><div class="demo-view">${shut ? '' : view(items[0])}</div><div class="demo-side" aria-live="polite">${side(items[0])}</div></div>`;
    return `<section class="demo" data-items="${esc(JSON.stringify(items))}">${fold ? `<details${shut ? '' : ' open'}><summary>See it before you build</summary>${body}</details>` : '<h4 class="demo-head">See it live</h4>' + body}</section>`;
  }
  const at = (box, i) => { const x = JSON.parse(box.dataset.items)[i]; box.querySelector('.demo-view').innerHTML = view(x); box.querySelector('.demo-side').innerHTML = side(x); box.querySelectorAll('[data-demo-at]').forEach((b, n) => b.setAttribute('aria-pressed', n === i)); fit(); };
  // A page keeps the width of the chosen device and is made smaller to fit.
  function fit() {
    document.querySelectorAll('.demo-port').forEach(p => {
      const f = p.firstChild, w = +p.dataset.w, k = Math.min(1, p.clientWidth / w); if (!p.clientWidth) return;
      Object.assign(f.style, { width: w + 'px', height: p.clientHeight / k + 'px', transform: `scale(${k})`, left: (p.clientWidth - w * k) / 2 + 'px' });
    });
  }
  // Puts a gallery behind an element once, and changes it only when its content changes.
  function after(el, id, cat) {
    if (!el) return; const h = html(of(cat, id), true), old = el.nextElementSibling && el.nextElementSibling.matches('.demo') ? el.nextElementSibling : null;
    if (old && old.dataset.key === h) return; if (old) old.remove(); if (!h) return;
    el.insertAdjacentHTML('afterend', h); el.nextElementSibling.dataset.key = h; fit();
  }
  if (g.document) {
    document.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-demo-at],[data-demo-w],[data-demo-pause]'), box = b && b.closest('.demo'); if (!box) return;
      e.preventDefault(); e.stopPropagation();
      if (b.dataset.demoAt) at(box, +b.dataset.demoAt);
      else if (b.dataset.demoW) { box.querySelector('.demo-port').dataset.w = b.dataset.demoW; b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); fit(); }
      else b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
    }, true);
    document.addEventListener('toggle', e => {
      const d = e.target, box = d.parentNode; if (!box || !box.matches || !box.matches('.demo')) return;
      try { localStorage.setItem('cs_demo', d.open ? '1' : '0'); } catch (x) { /* storage is blocked */ }
      if (d.open && !box.querySelector('.demo-view').firstChild) at(box, 0); else fit();
    }, true);
    addEventListener('resize', fit);
    new MutationObserver(fit).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class', 'open'] });
  }
  g.Demo = { TYPES, BUILDERS, of, html, after, fit };
})(globalThis);
