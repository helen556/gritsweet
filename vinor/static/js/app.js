/* VINOR — клієнтська логіка: кошик, валюта, каталог, оформлення, анімації. Дані — window.VN (js/catalog.<lang>.js). */
(function () {
  'use strict';
  var VN = window.VN, T = VN.t, uk = VN.lang === 'uk';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var page = document.body.dataset.page;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarse = window.matchMedia('(pointer: coarse)').matches;
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var api = function (p, opt) { return fetch('/api/' + p, opt).then(function (r) { return r.json().catch(function () { return { ok: false, code: 'server' }; }).then(function (j) { j.status = r.status; return j; }); }); };
  var post = function (p, body) { return api(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); };

  /* ── Аналітика: події складаються в dataLayer; скрипти вантажаться лише за наявності ID та згоди ── */
  window.dataLayer = window.dataLayer || [];
  function track(name, params) {
    var p = params || {};
    window.dataLayer.push(Object.assign({ event: name }, p));
    if (window.gtag) window.gtag('event', name, p);
    var fb = { view_item: 'ViewContent', add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', purchase: 'Purchase', generate_lead: 'Lead' }[name];
    if (fb && window.fbq) window.fbq('track', fb, p.value ? { value: p.value, currency: 'UAH' } : {});
    var tt = { view_item: 'ViewContent', add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', purchase: 'CompletePayment', generate_lead: 'SubmitForm' }[name];
    if (tt && window.ttq) window.ttq.track(tt, p.value ? { value: p.value, currency: 'UAH' } : {});
  }
  (function analytics() {
    var a = VN.analytics || {};
    if (!a.ga4 && !a.metaPixel && !a.tiktokPixel) return;
    function load() {
      if (a.ga4) { var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + a.ga4; document.head.appendChild(s); window.gtag = function () { window.dataLayer.push(arguments); }; window.gtag('js', new Date()); window.gtag('config', a.ga4); }
      if (a.metaPixel) { (function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; n.push = n; n.loaded = true; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = true; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js'); window.fbq('init', a.metaPixel); window.fbq('track', 'PageView'); }
      if (a.tiktokPixel) { (function (w, d, t) { w.TiktokAnalyticsObject = t; var q = w[t] = w[t] || []; q.methods = ['page', 'track', 'identify']; q.setAndDefer = function (o, m) { o[m] = function () { o.push([m].concat([].slice.call(arguments, 0))); }; }; q.methods.forEach(function (m) { q.setAndDefer(q, m); }); var s = d.createElement('script'); s.async = true; s.src = 'https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=' + a.tiktokPixel + '&lib=' + t; d.head.appendChild(s); q.page(); })(window, document, 'ttq'); }
    }
    var c = store.get('vinor-consent', null);
    if (c === 'yes') return load();
    if (c === 'no') return;
    var bar = document.createElement('div');
    bar.className = 'toast show'; bar.style.pointerEvents = 'auto'; bar.setAttribute('role', 'dialog');
    bar.innerHTML = '<span>' + (uk ? 'Дозволити аналітичні та рекламні cookies?' : 'Allow analytics and advertising cookies?') + '</span><button class="btn btn--gold btn--sm" data-y>' + (uk ? 'Так' : 'Yes') + '</button><button class="btn btn--ghost btn--sm" data-n>' + (uk ? 'Ні' : 'No') + '</button>';
    document.body.appendChild(bar);
    bar.addEventListener('click', function (e) { if (e.target.dataset.y != null) { store.set('vinor-consent', 'yes'); load(); bar.remove(); } else if (e.target.dataset.n != null) { store.set('vinor-consent', 'no'); bar.remove(); } });
  })();

  /* ── Валюта: базова — гривня; USD/EUR — орієнтовно за курсом НБУ ── */
  var cur = store.get('vinor-cur', 'UAH'), rates = null;
  function num(n, d) { return n.toLocaleString(uk ? 'uk-UA' : 'en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function uah(n) { var d = Math.round(n) === n ? 0 : 2; return uk ? num(n, d) + ' грн' : 'UAH ' + num(n, d); }
  function conv(n) { if (cur === 'UAH' || !rates || !rates[cur]) return null; return '≈ ' + (cur === 'USD' ? '$' : '€') + num(n / rates[cur], 2); }
  function money(n) { return conv(n) || uah(n); }
  function paintPrices(root) {
    $$('[data-uah]', root).forEach(function (el) {
      var n = parseFloat(el.dataset.uah), c = conv(n);
      if (el.hasAttribute('data-plain')) { el.textContent = c || uah(n); return; }
      el.innerHTML = c ? esc(c) + '<small>' + esc(uah(n)) + '</small>' : esc(uah(n));
    });
    $$('[data-sum-cur]', root).forEach(function (el) { el.textContent = cur !== 'UAH' && rates && rates[cur] ? T.cur.note.replace('{d}', rates.date) : ''; });
  }
  function setCur(c) {
    cur = c; store.set('vinor-cur', c);
    $$('[data-cur]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.cur === c)); });
    if (c === 'UAH') { paintPrices(); refreshViews(); return; }
    loadRates().then(function () { paintPrices(); refreshViews(); if (!rates) toast(T.cur.fail); });
  }
  function loadRates() {
    if (rates) return Promise.resolve(rates);
    var today = new Date().toISOString().slice(0, 10), cached = store.get('vinor-rates', null);
    if (cached && cached.day === today) { rates = cached; return Promise.resolve(rates); }
    return api('config?x=rates').then(function (j) { if (j.ok && j.USD && j.EUR) { rates = { USD: j.USD, EUR: j.EUR, date: j.date, day: today }; store.set('vinor-rates', rates); } else if (cached) rates = cached; return rates; }).catch(function () { if (cached) rates = cached; return rates; });
  }
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-cur]'); if (b) setCur(b.dataset.cur); });

  /* ── Кошик ── */
  var cart = store.get('vinor-cart', {});
  Object.keys(cart).forEach(function (id) { if (!VN.variants[id] || !(cart[id] > 0)) delete cart[id]; });
  function saveCart() { store.set('vinor-cart', cart); paintCount(); refreshViews(); }
  function count() { return Object.keys(cart).reduce(function (a, k) { return a + cart[k]; }, 0); }
  // Оптові ціни: від VN.wsMl (20 л) сумарно — та сама формула, що й на сервері (src/catalog.mjs → priceCart).
  function r2(n) { return Math.round(n * 100) / 100; }
  function cartMl() { return Object.keys(cart).reduce(function (a, id) { var v = VN.variants[id]; return a + (v.ok ? v.vol * cart[id] : 0); }, 0); }
  function isWs() { return cartMl() >= VN.wsMl; }
  function lines() {
    var ws = isWs();
    return Object.keys(cart).map(function (id) {
      var v = VN.variants[id], q = cart[id], unit = ws && typeof v.w === 'number' ? v.w : v.p;
      return { id: id, v: v, qty: q, ok: v.ok, unit: unit, wsOn: v.ok && unit !== v.p, sum: v.ok ? r2(unit * q) : 0, retail: v.ok ? r2(v.p * q) : 0 };
    });
  }
  function total() { return r2(lines().reduce(function (a, l) { return a + l.sum; }, 0)); }
  function retailTotal() { return r2(lines().reduce(function (a, l) { return a + l.retail; }, 0)); }
  function litres(ml) { return num(Math.round(ml / 10) / 100, ml % 1000 === 0 ? 0 : ml % 100 === 0 ? 1 : 2); }
  function wsMarkup() {
    var ml = cartMl(); if (!ml) return '';
    var on = ml >= VN.wsMl, pct = Math.min(100, Math.round(ml / VN.wsMl * 100)), save = r2(retailTotal() - total());
    return '<div class="wsbar' + (on ? ' is-on' : '') + '"><p>' + esc(on ? T.ws.on : T.ws.more.replace('{n}', litres(VN.wsMl - ml))) + '</p>' +
      '<div class="wsbar__track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div>' +
      '<small>' + esc(T.ws.vol.replace('{n}', litres(ml))) + (on && save > 0 ? ' · ' + esc(T.ws.save) + ' <b data-uah="' + save + '" data-plain></b>' : '') + '</small></div>';
  }
  function paintCount() {
    var n = count();
    $$('[data-cart-count]').forEach(function (el) { el.textContent = n; el.hidden = !n; el.classList.remove('bump'); void el.offsetWidth; if (n) el.classList.add('bump'); });
  }
  function toast(msg, link) {
    var t = $('#toast'); t.innerHTML = '<span>' + esc(msg) + '</span>' + (link ? '<a href="' + VN.base + '/cart/">' + esc(T.toCart) + '</a>' : '');
    t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('show'); }, 3600);
  }
  function fly(from) {
    if (reduce) return;
    var a = from.getBoundingClientRect(), b = $('#cart-link').getBoundingClientRect(), d = document.createElement('i');
    d.className = 'fly'; d.style.left = a.left + a.width / 2 + 'px'; d.style.top = a.top + 'px'; document.body.appendChild(d);
    requestAnimationFrame(function () { d.style.left = b.left + b.width / 2 + 'px'; d.style.top = b.top + b.height / 2 + 'px'; d.style.opacity = '.2'; });
    setTimeout(function () { d.remove(); }, 750);
  }
  function add(id, qty, btn) {
    var v = VN.variants[id]; if (!v || !v.ok) return;
    cart[id] = Math.min(999, (cart[id] || 0) + (qty || 1)); if (btn) fly(btn);
    var was = isWs() && Object.keys(cart).length > 0 && cartMl() - v.vol * (qty || 1) >= VN.wsMl;
    saveCart(); toast(!was && isWs() ? T.ws.on : T.added + ': ' + v.n + ', ' + v.l, true);
    track('add_to_cart', { item_id: v.sku, item_name: v.n, item_variant: v.l, quantity: qty || 1, value: v.p * (qty || 1), currency: 'UAH' });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-add]');
    if (b && !b.disabled) { var q = b.hasAttribute('data-with-qty') ? Math.max(1, parseInt(($('[data-qty]') || {}).value, 10) || 1) : 1; add(b.dataset.add, q, b); return; }
    var qb = e.target.closest('[data-q]');
    if (qb) { var inp = $('[data-qty]', qb.parentNode); inp.value = Math.max(1, Math.min(999, (parseInt(inp.value, 10) || 1) + parseInt(qb.dataset.q, 10))); }
  });

  /* ── Вибір об'єму в картках і на товарній сторінці ── */
  function priceMarkup(v) { return typeof v.p === 'number' ? '<span class="price" data-uah="' + v.p + '"></span>' + (typeof v.w === 'number' ? '<small class="wsnote">' + esc(T.ws.from) + ' <b data-uah="' + v.w + '" data-plain></b></small>' : '') : '<a class="price price--ask" href="' + VN.base + '/wholesale/?item=' + encodeURIComponent(v.n + ', ' + v.l) + '#request">' + esc(T.askBtn) + '</a>'; }
  function stockMarkup(v) { return typeof v.p !== 'number' ? '' : v.av ? '<span class="stock">' + esc(T.inStock) + '</span>' : '<span class="stock stock--no">' + esc(T.outStock) + '</span>'; }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.vol[data-v]'); if (!b) return;
    var box = b.closest('[data-card], [data-product]'), v = VN.variants[b.dataset.v]; if (!box || !v) return;
    $$('.vol', box).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    $('[data-price-slot]', box).innerHTML = priceMarkup(v); $('[data-stock-slot]', box).innerHTML = stockMarkup(v);
    var ab = $('[data-add]', box); ab.dataset.add = b.dataset.v; ab.disabled = !v.ok;
    var sku = $('[data-sku-slot]', box); if (sku) sku.textContent = v.sku;
    var ask = $('[data-ask-slot]', box); if (ask) ask.hidden = v.ok;
    if (v.big) {
      var th = $('[data-thumb="' + v.big + '"]', box);
      if (th) th.click();
      else { var ci = $('.card__img img', box); if (ci) { ci.removeAttribute('srcset'); ci.src = '/img/' + v.big + '-sm.webp'; ci.className = v.fit; ci.parentNode.style.background = v.bg; } }
    }
    paintPrices(box);
    track('select_item', { item_id: v.sku, item_name: v.n, item_variant: v.l });
  });
  $$('[data-thumb]').forEach(function (b) {
    b.addEventListener('click', function () {
      var main = $('.gal__main img'); main.classList.add('swap');
      setTimeout(function () { main.removeAttribute('srcset'); main.src = '/img/' + b.dataset.thumb + '.webp'; main.className = 'swap ' + (b.dataset.fit || ''); main.parentNode.style.background = b.dataset.bg || ''; main.onload = function () { main.classList.remove('swap'); }; }, 220);
      $$('[data-thumb]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    });
  });
  // Посилання з фіда Google ведуть на конкретний варіант: /catalog/<товар>/?v=<id>
  if (page === 'product') { var want = new URLSearchParams(location.search).get('v'); var wb = want && $('.vol[data-v="' + want.replace(/[^a-z0-9-]/gi, '') + '"]'); if (wb && wb.getAttribute('aria-pressed') !== 'true') wb.click(); }
  if (page === 'product') { var pv = VN.variants[($('[data-add]') || {}).dataset.add]; if (pv) track('view_item', { item_id: pv.sku, item_name: pv.n, value: pv.p || 0, currency: 'UAH' }); }

  /* ── Фільтри каталогу ── */
  if (page === 'catalog') (function () {
    var grid = $('#cards'), cards = $$('[data-card]', grid), st = { cat: 'all', oil: '', vol: '', sort: '', stock: false };
    var h = location.hash.replace('#', ''); if (h && $('[data-cat="' + h + '"]')) st.cat = h;
    function volOk(c) { if (!st.vol) return true; return c.dataset.vols.split(' ').some(function (x) { x = +x; return st.vol === 'stick' ? x <= 40 : st.vol === 'small' ? x > 40 && x <= 500 : st.vol === 'mid' ? x === 1000 : x >= 5000; }); }
    function apply() {
      var shown = 0;
      cards.forEach(function (c) { var ok = c.dataset.cats.split(' ').indexOf(st.cat) > -1 && (!st.oil || c.dataset.oil === st.oil) && volOk(c) && (!st.stock || c.dataset.buyable === 'true'); c.hidden = !ok; if (ok) { shown++; c.classList.add('in'); } });
      if (st.sort) cards.slice().sort(function (a, b) { var x = parseFloat(a.dataset.min) || Infinity, y = parseFloat(b.dataset.min) || Infinity; return st.sort === 'asc' ? x - y : (y === Infinity ? -1 : y) - (x === Infinity ? -1 : x); }).forEach(function (c) { grid.appendChild(c); });
      else cards.forEach(function (c) { grid.appendChild(c); });
      $('#cards-empty').hidden = shown > 0;
      $$('[data-cat]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.cat === st.cat)); });
    }
    $$('[data-cat]').forEach(function (b) { b.addEventListener('click', function () { st.cat = b.dataset.cat; history.replaceState(null, '', st.cat === 'all' ? location.pathname : '#' + st.cat); apply(); }); });
    $('[data-f-oil]').addEventListener('change', function (e) { st.oil = e.target.value; apply(); });
    $('[data-f-vol]').addEventListener('change', function (e) { st.vol = e.target.value; apply(); });
    $('[data-f-sort]').addEventListener('change', function (e) { st.sort = e.target.value; apply(); });
    $('[data-f-stock]').addEventListener('change', function (e) { st.stock = e.target.checked; apply(); });
    apply();
  })();

  /* ── Кошик: сторінка ── */
  function renderCart() {
    var box = $('#cart-lines'); if (!box) return;
    var ls = lines(), sum = $('#cart-sum');
    if (!ls.length) { box.innerHTML = '<p class="lead">' + esc(T.empty) + '</p><p style="margin-top:24px"><a class="btn" href="' + VN.base + '/catalog/">' + esc(T.emptyCta) + '</a></p>'; sum.hidden = true; return; }
    box.innerHTML = ls.map(function (l) {
      var v = l.v;
      return '<div class="line"><a class="line__img" href="' + v.url + '"><img src="' + v.img + '" alt="" loading="lazy"></a><div><h3><a href="' + v.url + '">' + esc(v.n) + '</a></h3><p class="meta">' + esc(v.l) + ' · ' + (v.ok ? (l.wsOn ? '<s data-uah="' + v.p + '" data-plain></s> ' : '') + '<span data-uah="' + l.unit + '" data-plain></span> ' + esc(T.each) + (l.wsOn ? ' · <b class="wstag">' + esc(T.ws.tag) + '</b>' : '') : esc(T.askPrice)) + '</p>' +
        (v.ok ? '' : '<p class="meta" style="color:var(--err)">' + esc(T.unavailable) + '</p>') +
        '<div class="line__ctl"><div class="qty"><button type="button" data-dec="' + l.id + '" aria-label="' + esc(T.less) + '">−</button><input type="number" min="1" max="999" value="' + l.qty + '" data-set="' + l.id + '" aria-label="' + esc(v.n) + '"><button type="button" data-inc="' + l.id + '" aria-label="' + esc(T.more) + '">+</button></div><button type="button" class="rm" data-del="' + l.id + '">' + esc(T.remove) + '</button></div></div>' +
        '<div class="line__sum">' + (v.ok ? '<span data-uah="' + l.sum + '"></span>' : '—') + '</div></div>';
    }).join('');
    sum.hidden = false;
    $('[data-sum-items]', sum).innerHTML = '<span data-uah="' + retailTotal() + '"></span>';
    var sv = r2(retailTotal() - total()), dr = $('[data-sum-save-row]', sum); dr.hidden = !(sv > 0); $('[data-sum-save]', sum).innerHTML = '−<span data-uah="' + sv + '" data-plain></span>';
    $('[data-ws]', sum).innerHTML = wsMarkup();
    $('[data-sum-total]', sum).innerHTML = '<span data-uah="' + total() + '"></span>';
    var go = $('[data-to-checkout]', sum); go.setAttribute('aria-disabled', String(total() <= 0));
    paintPrices(document);
  }
  if (page === 'cart') {
    document.addEventListener('click', function (e) {
      var d = e.target.dataset; if (!d) return;
      if (d.inc) { cart[d.inc] = Math.min(999, cart[d.inc] + 1); saveCart(); }
      else if (d.dec) { cart[d.dec] = cart[d.dec] - 1; if (cart[d.dec] < 1) delete cart[d.dec]; saveCart(); }
      else if (d.del) { delete cart[d.del]; saveCart(); }
    });
    document.addEventListener('change', function (e) { var id = e.target.dataset && e.target.dataset.set; if (!id) return; var q = Math.max(0, Math.min(999, parseInt(e.target.value, 10) || 0)); if (q) cart[id] = q; else delete cart[id]; saveCart(); });
  }

  /* ── Оформлення замовлення ── */
  var cfg = { card: false, np: false, providers: [] }, PROV = { novapay: 'NovaPay', upc: 'OTP Bank', portmone: 'Portmone' };
  function isCard(m) { return String(m).indexOf('card') === 0; }
  function methodName(m) { return isCard(m) ? T.st.card + (PROV[String(m).slice(5)] && cfg.providers.length > 1 ? ' — ' + PROV[String(m).slice(5)] : '') : T.st.invoice; }
  function renderCheckout() {
    var box = $('#co-items'); if (!box) return;
    var ls = lines().filter(function (l) { return l.ok; });
    box.innerHTML = ls.length ? ls.map(function (l) { return '<li><span>' + esc(l.v.n) + ', ' + esc(l.v.l) + ' × ' + l.qty + '</span><span data-uah="' + l.sum + '"></span></li>'; }).join('') : '<li><span>' + esc(T.empty) + '</span></li>';
    var s = $('#co-sum');
    $('[data-sum-items]', s).innerHTML = '<span data-uah="' + retailTotal() + '"></span>';
    var sv = r2(retailTotal() - total()), dr = $('[data-sum-save-row]', s); dr.hidden = !(sv > 0); $('[data-sum-save]', s).innerHTML = '−<span data-uah="' + sv + '" data-plain></span>';
    $('[data-ws]', s).innerHTML = wsMarkup();
    $('[data-sum-total-uah]', s).textContent = uah(total());
    var pm = ($('input[name="payment"]:checked') || {}).value || 'invoice';
    $('[data-sum-method]', s).textContent = methodName(pm);
    $('#co-submit').textContent = isCard(pm) ? T.pay : T.submit;
    $('#co-submit').disabled = !ls.length;
    paintPrices(s);
  }
  if (page === 'checkout') (function () {
    var form = $('#co-form'), err = $('#co-err'), draft = {};
    try { draft = JSON.parse(sessionStorage.getItem('vinor-co') || '{}'); } catch (e) {}
    Object.keys(draft).forEach(function (k) { var el = form.elements[k]; if (!el) return; if (el.length && el[0] && el[0].type === 'radio') { $$('input[name="' + k + '"]', form).forEach(function (r) { if (r.value === draft[k] && !r.disabled) r.checked = true; }); } else if (el.type !== 'checkbox') el.value = draft[k]; });
    function saveDraft() { var d = {}; ['firstName', 'lastName', 'phone', 'email', 'company', 'companyCode', 'city', 'point', 'comment', 'ctype', 'delivery', 'payment'].forEach(function (k) { var el = form.elements[k]; if (el) d[k] = el.value; }); try { sessionStorage.setItem('vinor-co', JSON.stringify(d)); } catch (e) {} }
    function sync() {
      var company = form.elements.ctype.value === 'company';
      $$('[data-company]', form).forEach(function (f) { f.hidden = !company; $('input', f).required = company; });
      $$('[data-prov]', form).forEach(function (l, i) {
        var on = cfg.card && cfg.providers.indexOf(l.dataset.prov) > -1, r = $('input', l);
        l.hidden = cfg.providers.length ? !on : i > 0;
        r.disabled = !on || company;
        if (r.disabled && r.checked) $('input[name="payment"][value="invoice"]', form).checked = true;
      });
      var dm = form.elements.delivery.value, lab = $('[data-point-label]', form);
      lab.textContent = (dm === 'np_branch' ? (uk ? 'Відділення «Нової пошти»' : 'Nova Poshta branch') : dm === 'np_locker' ? (uk ? 'Поштомат «Нової пошти»' : 'Nova Poshta parcel locker') : dm === 'np_courier' ? (uk ? 'Адреса доставки (вулиця, будинок, квартира)' : 'Delivery address (street, building, flat)') : (uk ? 'Бажаний спосіб і адреса доставки' : 'Preferred method and delivery address')) + ' *';
      renderCheckout();
    }
    form.addEventListener('change', function () { sync(); saveDraft(); });
    form.addEventListener('input', function (e) { saveDraft(); if (e.target.getAttribute('aria-invalid')) clearErr(e.target); });
    api('config').then(function (j) { cfg.card = !!j.card; cfg.np = !!j.np; cfg.providers = cfg.card ? (j.providers || []) : []; if (cfg.card) { $$('[data-prov]', form).forEach(function (l) { var sec = PROV[l.dataset.prov]; if (cfg.providers.length > 1) $('[data-card-title]', l).textContent = T.st.card + ' — ' + sec; var ways = 'Visa, Mastercard' + (l.dataset.prov !== 'portmone' && j.wallets ? ', Apple Pay, Google Pay' : ''); $('[data-card-hint]', l).textContent = uk ? ways + ' — на захищеній сторінці ' + sec : ways + ' — on the secure ' + sec + ' page'; }); if (form.elements.ctype.value !== 'company' && (!draft.payment || isCard(draft.payment))) { var want = $('input[name="payment"][value="' + (cfg.providers.indexOf(String(draft.payment).slice(5)) > -1 ? draft.payment : 'card-' + cfg.providers[0]) + '"]', form); if (want) { want.disabled = false; want.checked = true; } } } sync(); }).catch(sync);
    sync();
    if (lines().length) track('begin_checkout', { value: total(), currency: 'UAH' });

    function setErr(el, msg) { el.setAttribute('aria-invalid', 'true'); var f = el.closest('.field') || el.closest('label'); if (f && !$('.err', f)) { var p = document.createElement('p'); p.className = 'err'; p.textContent = msg; f.appendChild(p); } }
    function clearErr(el) { el.removeAttribute('aria-invalid'); var f = el.closest('.field') || el.closest('label'); var p = f && $('.err', f); if (p) p.remove(); }
    function validate() {
      var first = null;
      $$('input, textarea', form).forEach(clearErr);
      $$('input[required], textarea[required]', form).forEach(function (el) {
        if (el.closest('[hidden]')) return;
        var bad = el.type === 'checkbox' ? !el.checked : !el.value.trim(), msg = el.type === 'checkbox' ? T.err.agree : T.err.required;
        if (!bad && el.type === 'tel' && el.value.replace(/\D/g, '').length < 10) { bad = true; msg = T.err.phone; }
        if (!bad && el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value.trim())) { bad = true; msg = T.err.email; }
        if (bad) { setErr(el, msg); first = first || el; }
      });
      if (first) first.focus();
      return !first;
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault(); err.hidden = true;
      var items = lines().filter(function (l) { return l.ok; }).map(function (l) { return { id: l.id, qty: l.qty }; });
      if (!items.length) { err.textContent = T.err.empty; err.hidden = false; return; }
      if (!validate()) return;
      var f = form.elements, btn = $('#co-submit'), label = btn.textContent;
      btn.disabled = true; btn.textContent = T.sending;
      post('order', {
        lang: VN.lang, items: items, clientTotal: total(), website: f.website.value, agree: f.agree.checked,
        customer: { type: f.ctype.value, firstName: f.firstName.value, lastName: f.lastName.value, phone: f.phone.value, email: f.email.value, company: f.company.value, companyCode: f.companyCode.value },
        delivery: { method: f.delivery.value, city: f.city.value, point: f.point.value },
        payment: isCard(f.payment.value) ? 'card' : 'invoice', provider: String(f.payment.value).slice(5), comment: f.comment.value
      }).then(function (j) {
        if (j.ok) {
          track('order_placed', { transaction_id: j.number, value: j.total, currency: 'UAH' });
          cart = {}; store.set('vinor-cart', cart); try { sessionStorage.removeItem('vinor-co'); } catch (e2) {}
          if (j.pay) return submitPay(j.pay);
          if (j.payLater) { location.href = VN.base + '/payment/result/?n=' + encodeURIComponent(j.number) + '&k=' + encodeURIComponent(j.token); return; }
          location.href = VN.base + '/order/?n=' + encodeURIComponent(j.number) + '&k=' + encodeURIComponent(j.token);
          return;
        }
        btn.disabled = false; btn.textContent = label;
        err.textContent = j.code === 'changed' ? T.err.changed : j.code === 'storage' ? T.err.storage + ' ' + VN.phone + ' · ' + VN.email : j.code === 'validation' ? (j.message || T.err.required) : T.err.server;
        err.hidden = false; err.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
      }).catch(function () { btn.disabled = false; btn.textContent = label; err.textContent = T.err.net; err.hidden = false; });
    });

    /* Нова пошта: підказки населених пунктів і відділень (якщо на сервері налаштовано ключ API) */
    var cityRef = '';
    function suggest(input, boxEl, loader, pick) {
      var timer;
      input.addEventListener('input', function () {
        clearTimeout(timer); var q = input.value.trim();
        if (!cfg.np || q.length < 2) { boxEl.hidden = true; return; }
        timer = setTimeout(function () { loader(q).then(function (list) { if (!list || !list.length) { boxEl.hidden = true; return; } boxEl.innerHTML = list.map(function (x, i) { return '<button type="button" data-i="' + i + '">' + esc(x.name) + '</button>'; }).join(''); boxEl.hidden = false; boxEl.onclick = function (ev) { var b = ev.target.closest('button'); if (!b) return; var x = list[+b.dataset.i]; input.value = x.name; boxEl.hidden = true; pick(x); saveDraft(); }; }); }, 280);
      });
      input.addEventListener('blur', function () { setTimeout(function () { boxEl.hidden = true; }, 200); });
    }
    suggest(form.elements.city, $('#city-sug'), function (q) { return api('np?type=city&q=' + encodeURIComponent(q)).then(function (j) { return j.items; }); }, function (x) { cityRef = x.ref; form.elements.point.value = ''; });
    suggest(form.elements.point, $('#point-sug'), function (q) { var dm = form.elements.delivery.value; if (!cityRef || (dm !== 'np_branch' && dm !== 'np_locker')) return Promise.resolve([]); return api('np?type=' + (dm === 'np_locker' ? 'locker' : 'branch') + '&city=' + encodeURIComponent(cityRef) + '&q=' + encodeURIComponent(q)).then(function (j) { return j.items; }); }, function () {});
  })();

  function submitPay(pay) {
    if (pay.url) { location.href = pay.url; return; }
    var f = document.createElement('form'); f.method = 'POST'; f.action = pay.action; f.style.display = 'none';
    Object.keys(pay.fields).forEach(function (k) { var i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = pay.fields[k]; f.appendChild(i); });
    document.body.appendChild(f); f.submit();
  }

  /* ── Сторінки результату замовлення та оплати (статус — лише із сервера) ── */
  if (page === 'order' || page === 'payres') (function () {
    var q = new URLSearchParams(location.search), n = q.get('n'), k = q.get('k'), box = $('#status'), tries = 0;
    function show(ico, title, text) { $('[data-st-ico]', box).textContent = ico; $('[data-st-title]', box).textContent = title; $('[data-st-text]', box).textContent = text; }
    function actions(html) { $('[data-st-actions]', box).innerHTML = html + '<a class="btn btn--ghost" href="' + VN.base + '/">' + esc(T.st.home) + '</a>'; }
    function paint(o) {
      var b = $('[data-st-box]', box); b.hidden = false;
      $('[data-st-num]', b).textContent = T.st.order + ' ' + o.number;
      $('[data-st-items]', b).innerHTML = o.items.map(function (i) { return '<li><span>' + esc(i.name) + ' × ' + i.qty + '</span><span>' + esc(uah(i.sum)) + '</span></li>'; }).join('');
      $('[data-st-method]', b).textContent = methodName(o.payment);
      $('[data-st-total]', b).textContent = uah(o.total);
      $('[data-st-note]', b).textContent = o.payment === 'invoice' ? T.st.invoiceNote : '';
      var retry = '<button class="btn btn--gold" type="button" data-retry style="margin-right:10px">' + esc(T.st.retry) + '</button>';
      if (o.payment === 'invoice') { show('✓', T.st.placedT, T.st.placedP); actions(''); return; }
      var s = o.paymentStatus;
      if (s === 'paid') { show('✓', T.st.paidT, T.st.paidP); actions(''); if (!store.get('vinor-purchased-' + o.number, false)) { store.set('vinor-purchased-' + o.number, true); track('purchase', { transaction_id: o.number, value: o.total, currency: 'UAH' }); } }
      else if (s === 'failed') { show('×', T.st.failedT, T.st.failedP); actions(o.canPay ? retry : ''); }
      else if (s === 'cancelled') { show('–', T.st.cancelT, T.st.cancelP); actions(o.canPay ? retry : ''); }
      else { show('…', T.st.pendingT, T.st.pendingP); actions(o.canPay && tries > 3 ? retry : ''); if (tries++ < 20) setTimeout(load, 6000); }
    }
    function load() { api('order-status?n=' + encodeURIComponent(n) + '&k=' + encodeURIComponent(k)).then(function (j) { if (j.ok) paint(j.order); else show('?', T.st.notfound, ''); }).catch(function () { show('?', T.err.net, ''); }); }
    box.addEventListener('click', function (e) { var b = e.target.closest('[data-retry]'); if (!b) return; b.disabled = true; post('pay-retry', { n: n, k: k, lang: VN.lang }).then(function (j) { if (j.ok && j.pay) submitPay(j.pay); else { b.disabled = false; toast(T.err.server); } }); });
    if (!n || !k) show('?', T.st.notfound, ''); else load();
  })();

  /* ── Заявки корпоративних і міжнародних клієнтів (опт, партнерство, Private Label, експорт) ── */
  $$('form[data-b2b]').forEach(function (form) {
    var err = $('[data-b2b-err]', form), ok = $('[data-b2b-ok]', form), opened = Date.now(), f = form.elements;
    // «Уточнити ціну» з картки товару: /wholesale/?item=<товар>#request підставляє позицію в побажання.
    var item = new URLSearchParams(location.search).get('item');
    if (item && !f.comment.value) { f.comment.value = (uk ? 'Прошу повідомити ціну: ' : 'Please quote: ') + item.slice(0, 160); f.kind.value = 'offer'; }
    form.addEventListener('submit', function (e) {
      e.preventDefault(); err.hidden = true; ok.hidden = true;
      var bad = null;
      ['company', 'country', 'name', 'phone', 'email'].forEach(function (k) { var el = f[k]; el.removeAttribute('aria-invalid'); if (!el.value.trim()) { el.setAttribute('aria-invalid', 'true'); bad = bad || [el, T.err.required]; } });
      if (!bad && f.phone.value.replace(/\D/g, '').length < 9) { f.phone.setAttribute('aria-invalid', 'true'); bad = [f.phone, T.err.phone]; }
      if (!bad && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.value.trim())) { f.email.setAttribute('aria-invalid', 'true'); bad = [f.email, T.err.email]; }
      if (!bad && !f.agree.checked) bad = [f.agree, T.err.agreeB2b];
      if (bad) { err.textContent = bad[1]; err.hidden = false; bad[0].focus(); return; }
      var btn = $('button[type="submit"]', form), label = btn.textContent; btn.disabled = true; btn.textContent = T.sending;
      var body = { lang: VN.lang, website: f.website.value, elapsed: Math.round((Date.now() - opened) / 1000) };
      ['kind', 'company', 'country', 'name', 'phone', 'email', 'product', 'quantity', 'unit', 'packaging', 'destination', 'comment'].forEach(function (k) { body[k] = f[k].value; });
      post('wholesale', body).then(function (j) {
        btn.disabled = false; btn.textContent = label;
        if (j.ok) { form.reset(); opened = Date.now(); ok.textContent = T.sent; ok.hidden = false; ok.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); track('generate_lead', { form: body.kind }); }
        else {
          if (j.code === 'validation' && j.field && f[j.field]) { f[j.field].setAttribute('aria-invalid', 'true'); f[j.field].focus(); }
          err.textContent = j.code === 'validation' ? (j.field === 'phone' ? T.err.phone : j.field === 'email' ? T.err.email : T.err.required) : j.code === 'rate' ? T.err.rate : j.code === 'storage' ? T.err.storage + ' ' + VN.phone + ' · ' + VN.email : T.err.b2b + ' ' + VN.phone + ' · ' + VN.email;
          err.hidden = false;
        }
      }).catch(function () { btn.disabled = false; btn.textContent = label; err.textContent = T.err.net; err.hidden = false; });
    });
  });
  // Кнопки «Стати партнером», «Замовити під власним брендом» тощо підставляють тип запиту у форму.
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-kind]'); if (!a) return;
    var sel = $('form[data-b2b] [name="kind"]'); if (sel) sel.value = a.dataset.kind;
    track('select_content', { content_type: 'b2b_request', item_id: a.dataset.kind });
  });
  document.addEventListener('click', function (e) { var a = e.target.closest('a[data-doc]'); if (a) track('file_download', { file_name: a.getAttribute('href'), doc: a.dataset.doc }); });

  function refreshViews() { renderCart(); renderCheckout(); }

  /* ── Меню, пошук, шапка ── */
  var drawer = $('#drawer'), search = $('#search');
  function menu(open) { drawer.classList.toggle('open', open); drawer.setAttribute('aria-hidden', String(!open)); $('[data-menu-open]').setAttribute('aria-expanded', String(open)); document.documentElement.style.overflow = open ? 'hidden' : ''; if (open) $('[data-menu-close]').focus(); }
  function openSearch(open) { search.classList.toggle('open', open); if (open) { $('#search-q').value = ''; $('#search-res').innerHTML = ''; $('#search-q').focus(); } }
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-menu-open]')) menu(true);
    else if (e.target.closest('[data-menu-close]') || e.target.closest('#drawer a')) menu(false);
    else if (e.target.closest('[data-search-open]')) openSearch(true);
    else if (e.target === search) openSearch(false);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { menu(false); openSearch(false); } });
  $('#search-q').addEventListener('input', function (e) {
    var q = e.target.value.trim().toLowerCase(), res = $('#search-res');
    if (!q) { res.innerHTML = ''; return; }
    var hits = VN.search.filter(function (p) { return (p.n + ' ' + p.s).toLowerCase().indexOf(q) > -1; });
    res.innerHTML = hits.length ? hits.map(function (p) { return '<a href="' + p.url + '"><span>' + esc(p.n) + '</span><span>' + (p.from ? esc(T.from + ' ' + money(p.from)) : esc(T.askPrice)) + '</span></a>'; }).join('') : '<p style="padding:12px 0">' + esc(T.notFound) + '</p>';
  });
  var hdr = $('#hdr');
  if (hdr.classList.contains('hdr--over')) { var onS = function () { hdr.classList.toggle('is-stuck', window.scrollY > 40); }; window.addEventListener('scroll', onS, { passive: true }); onS(); }
  // Мова: зберігаємо кошик (спільний localStorage) і чернетку форми (sessionStorage) — перемикання нічого не скидає.

  /* ── Головна заставка ──
     Відео замовника відтворюється повністю, без обрізання й зациклення. Якщо браузер блокує автозапуск
     (на iPhone — режим енергозбереження, «Економія даних»), показуємо фінальний кадр із текстом і кнопку
     запуску: відео стартує з першого дотику. */
  (function () {
    var hero = $('#hero'); if (!hero) return;
    var v = $('.hero__d', hero), stage = v.parentNode;
    var finalAt = parseFloat(hero.dataset.finalAt) || 9, done = false, started = false, replaced = false;
    function finish() { if (done) return; done = true; hero.classList.add('is-final'); }
    function still() { if (replaced) return; replaced = true; var im = new Image(); im.alt = ''; im.src = v.dataset.final; im.className = v.className; v.replaceWith(im); unblock(); finish(); }
    var playBtn = null;
    var cover = null;
    function unblock() { if (cover) { cover.remove(); cover = null; } if (playBtn) { playBtn.remove(); playBtn = null; } document.removeEventListener('touchstart', kick, true); document.removeEventListener('click', kick, true); }
    function kick() { if (started || replaced) return; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    function blocked() {
      // Автозапуск заборонено: резервне статичне зображення (фінальний кадр) + запуск за дотиком.
      if (started || replaced || playBtn) return;
      v.poster = v.dataset.final; finish();
      cover = new Image(); cover.alt = ''; cover.src = v.dataset.final; cover.className = 'hero__cover'; stage.insertBefore(cover, v.nextSibling);
      playBtn = document.createElement('button'); playBtn.type = 'button'; playBtn.className = 'hero__play'; playBtn.setAttribute('aria-label', T.playVideo);
      playBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
      playBtn.addEventListener('click', function (e) { e.stopPropagation(); kick(); });
      stage.appendChild(playBtn);
      document.addEventListener('touchstart', kick, true); document.addEventListener('click', kick, true);
    }
    if (reduce) return still();
    v.addEventListener('playing', function () { if (v.paused) return; started = true; unblock(); });
    v.addEventListener('timeupdate', function () { if (v.currentTime >= finalAt) finish(); });
    v.addEventListener('ended', finish);
    // Помилка окремого <source> (напр. браузер не знає WebM) — не привід прибирати відео: браузер перейде до наступного джерела.
    v.addEventListener('error', function () { if (v.error) still(); });
    var srcs = $$('source', v); if (srcs.length) srcs[srcs.length - 1].addEventListener('error', function () { if (!started) still(); });
    function tryPlay() { var p = v.play(); if (p && p.catch) p.catch(function (e) { if (e && e.name === 'NotAllowedError') blocked(); }); }
    if (v.paused) tryPlay();
    setTimeout(function () { if (!started && !replaced && v.paused) blocked(); }, 2500);
    setTimeout(finish, 12000); // кнопки з'являться навіть за повільного інтернету
  })();

  /* ── Енциклопедія насіння ── */
  (function () {
    var wrap = $('#seedx'); if (!wrap) return;
    var tabs = $$('.seedtab', wrap);
    function pick(id, focus) {
      tabs.forEach(function (t) { var on = t.getAttribute('aria-controls') === id; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; if (on) { wrap.style.setProperty('--acc', t.dataset.accent); if (focus) t.focus(); } });
      $$('.seedpanel', wrap).forEach(function (p) { var on = p.id === id; p.hidden = !on; p.classList.remove('in'); if (on) { void p.offsetWidth; p.classList.add('in'); } });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { pick(t.getAttribute('aria-controls')); history.replaceState(null, '', '#' + t.getAttribute('aria-controls')); });
      t.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; pick(n.getAttribute('aria-controls'), true); } });
    });
    var h = location.hash.replace('#', ''); if (h && document.getElementById(h) && document.getElementById(h).classList.contains('seedpanel')) pick(h);
  })();

  /* ── Галерея ── */
  var lb = $('#lightbox');
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-zoom]');
    if (b && lb.showModal) { $('img', lb).src = b.dataset.zoom; $('img', lb).alt = b.dataset.cap || ''; $('p', lb).textContent = b.dataset.cap || ''; lb.showModal(); }
    else if (e.target === lb) lb.close();
  });

  /* ── Поява при прокручуванні та делікатний паралакс ── */
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }); }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    $$('.rv').forEach(function (el) { io.observe(el); });
    var par = $$('[data-parallax]');
    if (par.length && !coarse) { var tick = false; window.addEventListener('scroll', function () { if (tick) return; tick = true; requestAnimationFrame(function () { par.forEach(function (el) { var r = el.getBoundingClientRect(); el.style.transform = 'translateY(' + ((r.top + r.height / 2 - innerHeight / 2) * -parseFloat(el.dataset.parallax)).toFixed(1) + 'px)'; }); tick = false; }); }, { passive: true }); }
  } else $$('.rv').forEach(function (el) { el.classList.add('in'); });

  /* ── Фірмовий ефект краплі: концентричні хвилі від точки натискання ── */
  if (!reduce) {
    var layer = $('#ripples');
    document.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      var dark = e.target.closest && e.target.closest('.dark, .olive, .hero, .banner, .ftr, .drawer, .hdr--over, .btn:not(.btn--ghost):not(.btn--gold)');
      var n = coarse ? 2 : 3;
      for (var i = 0; i < n; i++) {
        var r = document.createElement('i');
        r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
        r.style.setProperty('--rc', dark ? 'rgba(199,157,69,' + (0.75 - i * 0.2) + ')' : 'rgba(46,52,37,' + (0.5 - i * 0.13) + ')');
        r.style.setProperty('--rs', (coarse ? 8 : 12) + i * (coarse ? 3 : 5));
        r.style.setProperty('--rd', 0.8 + i * 0.18 + 's');
        r.style.animationDelay = i * 0.11 + 's';
        layer.appendChild(r);
        r.addEventListener('animationend', function () { this.remove(); });
      }
    }, { passive: true });
  }

  /* ── Старт ── */
  $$('[data-cur]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.cur === cur)); });
  paintCount();
  if (cur !== 'UAH') loadRates().then(function () { paintPrices(); refreshViews(); }); else paintPrices();
  refreshViews();
  if (page === 'payment') api('config').then(function (j) { if (j.card) $$('[data-card-note]').forEach(function (el) { el.hidden = true; }); }).catch(function () {});
})();
