// The page a partner sends to a client. It shows the partner's brand and never the cost behind the price.
(async function () {
  'use strict';
  const { api, esc, money } = Platform, main = document.getElementById('main'), q = new URLSearchParams(location.search);
  const STATUS = { pending_payment: 'Waiting for payment', paid: 'Paid', in_progress: 'In progress', delivered: 'Delivered', cancelled: 'Cancelled' };
  const note = (title, body) => { main.innerHTML = `<h1>${esc(title)}</h1><div class="lead">${body}</div>`; };
  async function order(ref, token) {
    const { order: o } = await api('orderGet', { ref, token });
    note(o.status === 'pending_payment' ? 'Your order is waiting for payment' : 'Thank you, your order is in', `<div class="kv"><span>Order</span><strong>${esc(o.ref)}</strong></div><div class="kv"><span>Status</span><strong>${STATUS[o.status]}</strong></div><div class="kv"><span>Total</span><strong>${money(o.total)}</strong></div>${o.milestones.map(m => `<div class="kv"><span>${esc(m.name)}</span><strong>${esc(m.status)}</strong></div>`).join('')}<p><br>Keep this page. It always shows where your order is.</p>`);
  }
  try {
    if (q.get('order')) return await order(q.get('order'), q.get('t'));
    const token = q.get('t'), [{ quote: d, status }, shop] = await Promise.all([api('quoteGet', { token }), api('catalog')]), pay = shop.settings.pay;
    document.title = d.name; document.documentElement.style.setProperty('--red', d.brand.accent);
    const ways = [['card', 'Card'], ['paypal', 'PayPal'], ['wave', 'Wave'], ['bank', 'Bank transfer']].filter(w => pay[w[0]]);
    main.innerHTML = `${d.brand.logo ? `<img src="${esc(d.brand.logo)}" alt="${esc(d.brand.name)}" style="max-height:56px;max-width:220px">` : `<p class="price">${esc(d.brand.name)}</p>`}<br>
      <h1>${esc(d.name)}</h1>${d.note ? `<p class="lead" style="white-space:pre-wrap">${esc(d.note)}</p>` : ''}
      <h2>What you get</h2><div class="cards">${d.items.map(i => `<article class="box"><h3>${esc(i.name)}</h3><ul class="plain">${i.deliverables.map(x => `<li>${esc(x)}</li>`).join('')}</ul></article>`).join('')}</div>
      <br><div class="box">${d.timeline ? `<div class="sum"><span>Timeline</span><span>${esc(d.timeline)}${/\d/.test(d.timeline) ? ' weeks' : ''}</span></div>` : ''}<div class="sum total"><span>Total</span><span>${money(d.price)}</span></div></div>
      ${status === 'open' ? `<h2>Accept this proposal</h2><form class="stack"><div class="two"><label class="f">First name<input name="firstName" autocomplete="given-name" required></label><label class="f">Last name<input name="lastName" autocomplete="family-name"></label></div><div class="two"><label class="f">Email<input name="email" type="email" autocomplete="email" required></label><label class="f">Phone<input name="phone" type="tel" autocomplete="tel"></label></div>
      ${ways.length ? `<label class="f">Pay with<select name="method">${ways.map(w => `<option value="${w[0]}">${w[1]}</option>`).join('')}</select></label>` : '<p class="muted">You get the payment details after you accept.</p>'}<p class="err" role="alert"></p><button class="btn main">Accept for ${money(d.price)}</button></form>` : `<p class="lead">${status === 'paid' ? 'This proposal is already paid.' : 'This proposal is closed. Ask your contact for a new one.'}</p>`}
      ${d.brand.powered ? '<p class="muted"><br>Delivered with CrypticSavants</p>' : ''}`;
    const form = main.querySelector('form'); if (!form) return;
    form.onsubmit = async e => {
      e.preventDefault(); const c = Object.fromEntries(new FormData(form)), b = form.querySelector('button'); b.disabled = true; form.querySelector('.err').textContent = '';
      try {
        const r = await api('order', { lines: [{ kind: 'quote', token }], customer: c, method: c.method || 'invoice', expect: d.price, back: location.href });
        if (r.url) return location.assign(r.url);
        history.replaceState(null, '', '?order=' + encodeURIComponent(r.ref) + '&t=' + encodeURIComponent(r.token)); await order(r.ref, r.token);
        if (r.link) main.insertAdjacentHTML('beforeend', `<p><a class="btn main" target="_blank" rel="noopener" href="${esc(r.link)}">Pay ${money(r.total)}</a></p>`);
        if (r.bank) main.insertAdjacentHTML('beforeend', '<h2>Bank details</h2>' + Object.entries({ Bank: r.bank.bankName, Name: r.bank.accountName, Account: r.bank.accountNumber, Routing: r.bank.routingNumber, Reference: r.ref }).filter(x => x[1]).map(x => `<div class="kv"><span>${x[0]}</span><strong>${esc(x[1])}</strong></div>`).join(''));
        if (!r.link && !r.bank) main.insertAdjacentHTML('beforeend', '<p class="lead">We will write to you with a way to pay.</p>');
      } catch (x) { form.querySelector('.err').textContent = x.message; b.disabled = false; }
    };
  } catch (e) { note('This proposal could not be opened', esc(e.message)); }
})();
