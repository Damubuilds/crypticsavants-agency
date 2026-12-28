// The five copied Mastermind pages run in a frame (uno/index.html). This keeps the address, the title and the tabs in step.
(function () {
  'use strict';
  const TOOLS = [['/build-a-biz', 'Build a Biz'], ['/campaign-builder', '360 Programs'], ['/agency/brand', 'Brand'], ['/client-portal', 'Client Portal'], ['/inbox', 'Inbox'], ['/meetings/overview', 'Meetings'], ['/mail.html', 'Bulk email']];
  const at = () => { const p = new URLSearchParams(location.search).get('p') || ''; return /^\/(?!\/)/.test(p) ? p : TOOLS[0][0]; };
  // Each tool has its own address, like /meetings/overview. Links on this page still start at the root.
  const home = location.pathname.replace(/[^/]*$/, ''), base = document.createElement('base'); base.href = home; document.head.prepend(base);
  const url = p => home + p.replace(/^\//, ''), tabs = document.getElementById('tools'), frame = document.getElementById('uno');
  const mark = p => { const top = '/' + p.split(/[/?#]/)[1]; tabs.innerHTML = TOOLS.map(([to, name]) => { const on = '/' + to.split('/')[1] === top; return '<a href="' + url(to) + '"' + (on ? ' class="on" aria-current="page"' : '') + '>' + name + '</a>'; }).join(''); };
  const first = at(); mark(first); frame.src = 'uno/index.html?p=' + encodeURIComponent(first); history.replaceState(null, '', url(first));
  addEventListener('message', e => {
    if (e.origin !== location.origin || e.source !== frame.contentWindow || typeof e.data?.uno !== 'string') return;
    history.replaceState(null, '', url(e.data.uno)); mark(e.data.uno); if (e.data.title) document.title = e.data.title;
  });
})();
