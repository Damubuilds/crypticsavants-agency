// The five copied Mastermind pages run in a frame (uno/index.html). This keeps the address, the title and the tabs in step.
(function () {
  'use strict';
  const TOOLS = [['/build-a-biz', 'Build a Biz'], ['/campaign-builder', '360 Programs'], ['/agency/brand', 'Brand'], ['/client-portal', 'Client Portal'], ['/meetings/overview', 'Meetings']];
  const at = () => { const p = new URLSearchParams(location.search).get('p') || ''; return /^\/(?!\/)/.test(p) ? p : TOOLS[0][0]; };
  const url = p => 'studio.html?p=' + encodeURIComponent(p), tabs = document.getElementById('tools'), frame = document.getElementById('uno');
  const mark = p => { const top = '/' + p.split(/[/?#]/)[1]; tabs.innerHTML = TOOLS.map(([to, name]) => { const on = '/' + to.split('/')[1] === top; return '<a href="' + url(to) + '"' + (on ? ' class="on" aria-current="page"' : '') + '>' + name + '</a>'; }).join(''); };
  mark(at()); frame.src = 'uno/index.html?p=' + encodeURIComponent(at());
  addEventListener('message', e => {
    if (e.origin !== location.origin || e.source !== frame.contentWindow || typeof e.data?.uno !== 'string') return;
    history.replaceState(null, '', url(e.data.uno)); mark(e.data.uno); if (e.data.title) document.title = e.data.title;
  });
})();
