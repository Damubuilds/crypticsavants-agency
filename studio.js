// The five copied Mastermind pages run in a frame (uno/index.html). This keeps the address, the title and the tabs in step.
(function () {
  'use strict';
  const TOOLS = [['/build-a-biz', 'Build a Biz'], ['/campaign-builder', '360 Programs'], ['/agency/brand', 'Brand'], ['/data-library', 'Mastermind data'], ['/lead-engine', 'Lead Engine'], ['/client-portal', 'Client Portal'], ['/inbox', 'Inbox'], ['/meetings/overview', 'Meetings'], ['/mail.html', 'Bulk email']];
  const at = () => { const p = new URLSearchParams(location.search).get('p') || ''; return /^\/(?!\/)/.test(p) ? p : TOOLS[0][0]; };
  // Each tool has its own address, like /meetings/overview. Links on this page still start at the root.
  const home = location.pathname.replace(/[^/]*$/, ''), base = document.createElement('base'); base.href = home; document.head.prepend(base);
  const url = p => home + p.replace(/^\//, ''), tabs = document.getElementById('tools'), frame = document.getElementById('uno');
  const mark = p => { const top = '/' + p.split(/[/?#]/)[1]; tabs.innerHTML = TOOLS.map(([to, name]) => { const on = '/' + to.split('/')[1] === top; return '<a href="' + url(to) + '"' + (on ? ' class="on" aria-current="page"' : '') + '>' + name + '</a>'; }).join(''); };
  const GALLERY = { '/build-a-biz': 'builder-business', '/campaign-builder': 'builder-programs', '/agency/brand': 'builder-brand' };
  const gallery = p => { const old = document.querySelector('.demo'), id = GALLERY[p.split(/[?#]/)[0]]; if (id) Demo.after(tabs, id, CS_CATALOG); else if (old) old.remove(); };
  const first = at(); mark(first); gallery(first); frame.src = 'uno/index.html?p=' + encodeURIComponent(first); history.replaceState(null, '', url(first));
  addEventListener('message', e => {
    if (e.origin !== location.origin || e.source !== frame.contentWindow) return;
    const line = e.data?.unoCart; if (line) { // credits bought inside the page go into the cart of the platform
      const p = Pricing.price(line, CS_CATALOG); Platform.cart.add({ id: line.kind + '-' + line.credits, name: p.name, desc: p.desc, price: p.price, qty: 1, image: null, line }); location.href = home + './#checkout'; return;
    }
    if (typeof e.data?.uno !== 'string') return;
    history.replaceState(null, '', url(e.data.uno)); mark(e.data.uno); CSNavMark(); gallery(e.data.uno); if (e.data.title) document.title = e.data.title;
  });
})();
