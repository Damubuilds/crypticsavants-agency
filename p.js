// Shows a landing page that somebody made in the OS. Its texts come from accounts, so all of them are escaped.
(async function () {
  'use strict';
  const { api, esc } = Platform, id = new URLSearchParams(location.search).get('id') || '', $ = x => document.getElementById(x);
  let r; try { r = await api('page', { id }); } catch (e) { $('page').innerHTML = `<div class="gone"><h1>${e.status === 404 ? 'This page is not online' : 'This page could not be loaded'}</h1><p>${esc(e.status === 404 ? 'Ask the person who sent you the link.' : e.message)}</p></div>`; return; }
  const p = r.page, a = /^#[0-9a-f]{6}$/i.test(p.accent) ? p.accent : '#ff0033', part = i => { const v = parseInt(a.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lum = 0.2126 * part(1) + 0.7152 * part(3) + 0.0722 * part(5); // white or black text, whichever reads better on the colour
  document.documentElement.style.setProperty('--a', a); document.documentElement.style.setProperty('--on', 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.05 || 1.05 / (lum + 0.05) >= 3.8 ? '#fff' : '#000');
  document.title = p.headline; $('draft').hidden = r.live;
  $('page').innerHTML = `<div class="in name">${esc(p.brand)}</div><section class="first"><div class="in"><div><h1>${esc(p.headline)}</h1>${p.sub ? `<p>${esc(p.sub)}</p>` : ''}</div>
    <form id="form"><h2>${esc(p.form)}</h2><label>Name<input name="name" required maxlength="120" autocomplete="name"></label><label>Email<input name="email" type="email" required maxlength="200" autocomplete="email"></label><label>Phone (optional)<input name="phone" type="tel" maxlength="40" autocomplete="tel"></label>${(p.questions || []).map(x => { const must = /\*\s*$/.test(x); return `<label>${esc(x.replace(/\s*\*\s*$/, ''))}${must ? '' : ' (optional)'}<textarea name="answer" maxlength="1000"${must ? ' required' : ''}></textarea></label>`; }).join('')}<label>Message (optional)<textarea name="message" maxlength="2000"></textarea></label><div class="trap" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"></div><p class="err" role="alert"></p><button>${esc(p.button)}</button><small>${esc(p.brand)} gets your details to answer you.</small></form></div></section>
    ${p.points.length ? `<ul class="why in">${p.points.map(x => { const i = x.indexOf(':'); return i > 0 && i < 70 ? `<li><strong>${esc(x.slice(0, i))}</strong><span>${esc(x.slice(i + 1).trim())}</span></li>` : `<li><strong>${esc(x)}</strong></li>`; }).join('')}</ul>` : ''}${p.about ? `<div class="more in">${esc(p.about)}</div>` : ''}
    <footer><div class="in"><span>${esc(p.brand)}</span><a href="welcome.html">Made with CrypticSavants</a></div></footer>`;
  $('form').onsubmit = async e => {
    e.preventDefault(); const b = e.submitter || e.target.querySelector('button'), err = e.target.querySelector('.err'); err.textContent = ''; b.disabled = true;
    if (!r.live) { err.textContent = 'This is a draft. The form works after you publish the page.'; b.disabled = false; return; }
    try { const f = new FormData(e.target); await api('pageLead', { ...Object.fromEntries(f), answers: f.getAll('answer'), id }); const d = document.createElement('div'); d.className = 'done'; d.setAttribute('role', 'status'); d.tabIndex = -1; d.textContent = p.thanks; e.target.replaceWith(d); d.focus(); } catch (x) { err.textContent = x.message; b.disabled = false; }
  };
})();
