/* Адмінка VINOR (/admin/). Працює з api/admin.js. Усі тексти з бази вставляються лише через esc(). */
(function () {
  'use strict';
  var app = document.getElementById('app');
  var S = { email: '', tab: 'home', settings: null, saved: '', meta: {}, stats: {}, siteV: null, msg: null, publishing: false, orders: { rows: [], total: 0, status: '', pay: '', q: '' }, requests: { rows: [], total: 0, status: '' }, admins: [] };

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var money = function (n) { n = Number(n); return n.toLocaleString('uk-UA', { minimumFractionDigits: Math.round(n) === n ? 0 : 2, maximumFractionDigits: 2 }) + ' грн'; };
  var date = function (s) { return s ? new Date(s).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''; };

  function api(action, body, query) {
    var opt = body ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-VN-Admin': '1' }, body: JSON.stringify(body) } : {};
    opt.credentials = 'same-origin';
    return fetch('/api/admin?a=' + action + (query || ''), opt).then(function (r) {
      return r.json().catch(function () { return { ok: false, message: 'Помилка сервера.' }; }).then(function (j) {
        if (r.status === 401) { S.email = ''; render(); }
        return j;
      });
    }).catch(function () { return { ok: false, message: 'Немає зв’язку із сервером. Перевірте інтернет.' }; });
  }

  var ORDER_ST = { 'new': ['Нове', 'warn'], paid: ['Оплачено', 'ok'], processing: ['В роботі', 'warn'], shipped: ['Відправлено', 'ok'], done: ['Виконано', 'mute'], cancelled: ['Скасовано', 'bad'] };
  var PAY_ST = { none: ['Очікує оплати', 'warn'], pending: ['Очікує оплати карткою', 'warn'], paid: ['Оплачено', 'ok'], failed: ['Оплата не пройшла', 'bad'], cancelled: ['Оплату скасовано', 'bad'] };
  var REQ_ST = { 'new': ['Нова', 'warn'], processing: ['В роботі', 'warn'], done: ['Опрацьована', 'ok'], rejected: ['Відхилена', 'mute'] };
  var DELIVERY = { np_branch: 'Нова пошта — відділення', np_locker: 'Нова пошта — поштомат', np_courier: 'Нова пошта — кур’єр', other: 'Інший спосіб (погодити)' };
  var tag = function (map, k) { var x = map[k] || [k, 'mute']; return '<span class="tag tag--' + x[1] + '">' + esc(x[0]) + '</span>'; };
  var options = function (map, cur, first) { return (first ? '<option value="">' + esc(first) + '</option>' : '') + Object.keys(map).map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc(map[k][0]) + '</option>'; }).join(''); };
  var flash = function (text, kind) { S.msg = { text: text, kind: kind || 'ok' }; var m = $('#msg'); if (m) { m.className = 'msg msg--' + S.msg.kind; m.textContent = text; m.hidden = false; m.scrollIntoView({ block: 'nearest' }); } };

  /* ── Вхід ── */
  function renderLogin(step, email, error) {
    app.innerHTML = '<div class="login"><div class="card"><h1>VINOR</h1><p class="sub">Адмінка сайту</p>' +
      (step === 'code'
        ? '<form id="f-code"><p style="margin:0">Ми надіслали код на <b>' + esc(email) + '</b>. Він дійсний 10 хвилин.</p><label class="field"><span>Код із листа</span><input class="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="9" required autofocus></label>' + (error ? '<p class="msg msg--bad" style="margin:0">' + esc(error) + '</p>' : '') + '<button class="btn btn--gold">Увійти</button><button class="btn btn--ghost" type="button" id="back">Інша адреса</button></form>'
        : '<form id="f-mail"><label class="field"><span>E-mail адміністратора</span><input type="email" name="email" autocomplete="email" required autofocus value="' + esc(email || '') + '"></label>' + (error ? '<p class="msg msg--bad" style="margin:0">' + esc(error) + '</p>' : '') + '<button class="btn btn--gold">Отримати код</button><p class="hint">Код для входу прийде листом. Паролів немає.</p></form>') +
      '</div></div>';
    var fm = $('#f-mail'), fc = $('#f-code');
    if (fm) fm.addEventListener('submit', function (e) {
      e.preventDefault(); var em = fm.email.value.trim().toLowerCase(), b = $('button', fm); b.disabled = true; b.textContent = 'Надсилаємо…';
      api('login', { email: em }).then(function (j) { if (j.ok) renderLogin('code', em); else renderLogin('mail', em, j.message || 'Не вдалося надіслати код.'); });
    });
    if (fc) {
      fc.addEventListener('submit', function (e) {
        e.preventDefault(); var b = $('button', fc); b.disabled = true;
        api('verify', { email: email, code: fc.code.value }).then(function (j) { if (j.ok) { S.email = j.email; load(); } else renderLogin('code', email, j.message || 'Невірний код.'); });
      });
      $('#back').addEventListener('click', function () { renderLogin('mail', email); });
    }
  }

  /* ── Завантаження стану ── */
  function load() {
    return api('state').then(function (j) {
      if (!j.ok) { if (!S.email) renderLogin('mail'); else { app.innerHTML = '<p class="boot">' + esc(j.message || 'Помилка завантаження.') + '</p>'; } return; }
      S.email = j.email; S.settings = j.settings; S.saved = JSON.stringify(collect(j.settings)); S.meta = j.meta; S.stats = j.stats || {};
      render(); checkSite();
    });
  }
  // Яку версію налаштувань уже зібрано на сайті.
  function checkSite() {
    return fetch('/version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { S.siteV = Number(j.v) || 0; paintPublish(); }).catch(function () { S.siteV = null; paintPublish(); });
  }
  function waitSite(tries) {
    S.publishing = true; paintPublish();
    var left = tries || 40;
    (function tick() {
      checkSite().then(function () {
        if (S.siteV === S.meta.v) { S.publishing = false; paintPublish(); flash('Зміни опубліковано на сайті.'); return; }
        if (--left <= 0) { S.publishing = false; paintPublish(); return; }
        setTimeout(tick, 6000);
      });
    })();
  }
  function paintPublish() {
    var el = $('#pub'); if (!el) return;
    var same = S.siteV !== null && S.siteV === S.meta.v, html;
    if (S.publishing) html = '<div class="msg msg--warn">Сайт оновлюється — зазвичай це займає до хвилини. Сторінку можна не закривати.</div>';
    else if (same || S.siteV === null) html = '';
    else if (S.meta.env !== 'production') html = '<div class="msg msg--warn">Це тестова версія сайту: зміни збережено в базі, але сторінки тут не перезбираються автоматично.</div>';
    else html = '<div class="msg msg--warn"><div class="row"><span style="flex:1 1 260px">Збережені зміни ще не на сторінках сайту.' + (S.meta.autoPublish ? '' : ' Автоматичну публікацію не налаштовано: зробіть Redeploy у Vercel.') + '</span>' + (S.meta.autoPublish ? '<button class="btn btn--sm" id="pub-now">Опублікувати зараз</button>' : '') + '</div></div>';
    el.innerHTML = html;
    var b = $('#pub-now'); if (b) b.addEventListener('click', function () { b.disabled = true; api('publish', {}).then(function (j) { if (j.publish === 'started') waitSite(); else flash('Не вдалося запустити оновлення сайту. Спробуйте ще раз або зробіть Redeploy у Vercel.', 'bad'); }); });
  }

  /* ── Дані форми налаштувань ── */
  function collect(st) {
    var v = {}; st.products.forEach(function (p) { p.variants.forEach(function (x) { v[x.id] = { price: x.price, wholesale: x.wholesale, available: x.available, published: x.published }; }); });
    var e = {}; st.exportOffers.forEach(function (o) { o.destinations.forEach(function (d) { e[d.key] = d.price; }); });
    return { variants: v, contacts: st.contacts, analytics: st.analytics, exportPrices: e, payments: st.payments };
  }
  var dirty = function () { return S.settings && JSON.stringify(collect(S.settings)) !== S.saved; };
  var toNum = function (s) { s = String(s).trim().replace(/\s/g, '').replace(',', '.'); if (s === '') return null; var n = Number(s); return isFinite(n) ? Math.round(n * 100) / 100 : s; };
  function paintSave() { var bar = $('#savebar'); if (bar) bar.hidden = !dirty(); }

  /* ── Каркас ── */
  function render() {
    if (!S.email) return renderLogin('mail');
    var st = S.stats || {};
    var tabs = [['home', 'Огляд'], ['orders', 'Замовлення', st.ordersNew], ['products', 'Товари й ціни'], ['requests', 'Заявки', st.requestsNew], ['settings', 'Налаштування']];
    app.innerHTML = '<header class="top"><div class="wrap"><span class="brand">VINOR<small>Адмінка</small></span><span class="who">' + esc(S.email) + '</span><a class="btn btn--sm btn--ghost" style="color:#f7f4ed;border-color:#555" href="/" target="_blank" rel="noopener">Сайт</a><button class="btn btn--sm btn--ghost" style="color:#f7f4ed;border-color:#555" id="logout">Вийти</button></div></header>' +
      '<nav class="tabs"><div class="wrap" role="tablist">' + tabs.map(function (t) { return '<button role="tab" data-tab="' + t[0] + '" aria-selected="' + (S.tab === t[0]) + '">' + t[1] + (t[2] ? '<span class="n">' + t[2] + '</span>' : '') + '</button>'; }).join('') + '</div></nav>' +
      '<main><div class="wrap"><div id="pub"></div><div id="msg" class="msg" hidden></div><div id="view"></div></div></main>' +
      '<div class="savebar" id="savebar" hidden><div class="wrap"><p>Є незбережені зміни. Після збереження сайт оновиться приблизно за хвилину.</p><button class="btn btn--ghost" style="color:#f7f4ed;border-color:#777" id="discard">Скасувати</button><button class="btn btn--gold" id="save">Зберегти й опублікувати</button></div></div>';
    $('#logout').addEventListener('click', function () { api('logout', {}).then(function () { S.email = ''; render(); }); });
    $$('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { S.tab = b.dataset.tab; render(); }); });
    $('#save').addEventListener('click', save);
    $('#discard').addEventListener('click', function () { load(); });
    if (S.msg) { var m = $('#msg'); m.className = 'msg msg--' + S.msg.kind; m.textContent = S.msg.text; m.hidden = false; S.msg = null; }
    ({ home: viewHome, orders: viewOrders, products: viewProducts, requests: viewRequests, settings: viewSettings })[S.tab]($('#view'));
    paintPublish(); paintSave();
  }
  function save() {
    var b = $('#save'); b.disabled = true; b.textContent = 'Зберігаємо…';
    api('save', { settings: collect(S.settings), v: S.meta.v }).then(function (j) {
      b.disabled = false; b.textContent = 'Зберегти й опублікувати';
      if (!j.ok) return flash(j.message || 'Не вдалося зберегти.', 'bad');
      var how = j.publish;
      load().then(function () {
        if (how === 'started') { flash('Збережено. Сайт оновлюється…'); waitSite(); }
        else if (how === 'preview') flash('Збережено. Це тестова версія сайту — на основному сайті сторінки оновлюються автоматично.');
        else if (how === 'manual') flash('Збережено. Щоб зміни з’явилися на сторінках сайту, зробіть Redeploy у Vercel (автоматичну публікацію ще не налаштовано).', 'warn');
        else flash('Збережено, але оновлення сайту не запустилося. Натисніть «Опублікувати зараз» або зробіть Redeploy у Vercel.', 'bad');
      });
    });
  }
  window.addEventListener('beforeunload', function (e) { if (dirty()) { e.preventDefault(); e.returnValue = ''; } });

  /* ── Огляд ── */
  function viewHome(el) {
    var st = S.stats || {}, m = S.meta;
    var yes = function (ok, a, b) { return '<span class="tag tag--' + (ok ? 'ok' : 'warn') + '">' + esc(ok ? a : b) + '</span>'; };
    var LOG = { login: 'вхід в адмінку', settings: 'зміна налаштувань', order: 'зміна замовлення', request: 'зміна заявки', 'admin-add': 'додано адміністратора', 'admin-remove': 'видалено адміністратора' };
    el.innerHTML = '<div class="grid" style="margin-bottom:16px">' +
      [[st.ordersNew, 'замовлень чекають обробки'], [st.ordersToday, 'замовлень сьогодні'], [st.orders7, 'замовлень за 7 днів'], [money(st.paid30 || 0), 'оплачено за 30 днів (' + (st.paidCount30 || 0) + ')'], [st.requestsNew, 'нових оптових заявок']].map(function (x) { return '<div class="stat"><b>' + esc(x[0] == null ? 0 : x[0]) + '</b><span>' + esc(x[1]) + '</span></div>'; }).join('') + '</div>' +
      '<div class="card"><h2>Стан сайту</h2><dl class="kv">' +
      '<dt>Оплата карткою</dt><dd>' + (m.novapay ? yes(S.settings.payments.card, 'NovaPay — увімкнено' + (m.novapay === 'test' ? ' (тест)' : ''), 'вимкнено в налаштуваннях') : m.upc ? yes(S.settings.payments.card, 'OTP Bank — увімкнено' + (m.upc === 'test' ? ' (тест)' : ''), 'вимкнено в налаштуваннях') : yes(false, '', 'не підключено')) + (m.portmone ? ' ' + yes(true, 'Portmone') : '') + '</dd>' +
      '<dt>Листи покупцям</dt><dd>' + yes(m.mail, 'працюють', 'пошту не налаштовано') + '</dd>' +
      '<dt>Сповіщення в Telegram</dt><dd>' + yes(m.telegram, 'працюють', 'не налаштовано') + '</dd>' +
      '<dt>Підказки Нової пошти</dt><dd>' + yes(m.np, 'працюють', 'не налаштовано (покупець вводить вручну)') + '</dd>' +
      '<dt>Публікація змін</dt><dd>' + yes(m.autoPublish, 'автоматична', m.env === 'production' ? 'вручну через Redeploy у Vercel' : 'тестова версія') + '</dd>' +
      '<dt>Налаштування</dt><dd>версія ' + esc(m.v) + (m.updatedAt ? ' · ' + esc(date(m.updatedAt)) + ' · ' + esc(m.updatedBy || '') : ' · значення за замовчуванням') + '</dd></dl></div>' +
      '<div class="card"><h2>Останні дії</h2><ul class="log">' + ((st.log || []).map(function (l) { var d = l.details || {}; return '<li><span class="muted">' + esc(date(l.at)) + '</span> · ' + esc(l.email || '') + ' — ' + esc(LOG[l.action] || l.action) + (d.number ? ' ' + esc(d.number) : '') + (d.email ? ' ' + esc(d.email) : '') + '</li>'; }).join('') || '<li class="muted">Поки нічого.</li>') + '</ul></div>';
  }

  /* ── Товари й ціни ── */
  function viewProducts(el) {
    el.innerHTML = '<div class="card"><h2>Товари й ціни</h2><p class="hint" style="margin:0 0 14px">Ціни — у гривнях за одиницю тари, з ПДВ. Оптова ціна діє, коли в кошику сумарно від 20 л. Порожня роздрібна ціна — на сайті буде «Уточнити ціну», купити не можна. Порожня оптова — для цього об’єму опту немає.</p>' +
      S.settings.products.map(function (p) {
        return '<h3 style="margin:18px 0 6px">' + esc(p.name) + '</h3><div class="scroll"><table class="tbl"><thead><tr><th>Об’єм</th><th class="hide-m">Артикул</th><th>Роздріб, грн</th><th>Опт, грн</th><th>В наявності</th><th>Показувати</th></tr></thead><tbody>' +
          p.variants.map(function (v) {
            var b = v.base, ch = function (k) { return v[k] !== b[k] ? ' title="У коді сайту: ' + esc(b[k] == null ? '—' : b[k]) + '"' : ''; };
            return '<tr data-v="' + esc(v.id) + '"><td><b>' + esc(v.label) + '</b></td><td class="hide-m muted mono">' + esc(v.sku) + '</td>' +
              '<td><input class="price" inputmode="decimal" data-k="price" aria-label="Роздрібна ціна, ' + esc(p.name + ', ' + v.label) + '" value="' + esc(v.price == null ? '' : String(v.price).replace('.', ',')) + '"' + ch('price') + '></td>' +
              '<td><input class="price" inputmode="decimal" data-k="wholesale" aria-label="Оптова ціна, ' + esc(p.name + ', ' + v.label) + '" value="' + esc(v.wholesale == null ? '' : String(v.wholesale).replace('.', ',')) + '"' + ch('wholesale') + '></td>' +
              '<td><label class="check"><input type="checkbox" data-k="available"' + (v.available ? ' checked' : '') + '><span class="sr">так</span></label></td>' +
              '<td><label class="check"><input type="checkbox" data-k="published"' + (v.published ? ' checked' : '') + '><span class="sr">так</span></label></td></tr>';
          }).join('') + '</tbody></table></div>';
      }).join('') + '</div>';
    var byId = {}; S.settings.products.forEach(function (p) { p.variants.forEach(function (v) { byId[v.id] = v; }); });
    el.addEventListener('input', function (e) {
      var t = e.target, tr = t.closest('tr[data-v]'); if (!tr || !t.dataset.k) return;
      var v = byId[tr.dataset.v];
      v[t.dataset.k] = t.type === 'checkbox' ? t.checked : toNum(t.value);
      if (t.type !== 'checkbox') t.classList.toggle('changed', true);
      paintSave();
    });
  }

  /* ── Налаштування ── */
  function viewSettings(el) {
    var s = S.settings, c = s.contacts, a = s.analytics, p = s.payments, m = S.meta;
    var inp = function (grp, k, label, val, attrs) { return '<label class="field"><span>' + esc(label) + '</span><input type="text" data-g="' + grp + '" data-k="' + k + '" value="' + esc(val == null ? '' : val) + '"' + (attrs || '') + '></label>'; };
    el.innerHTML =
      '<div class="card"><h2>Контакти на сайті</h2><div class="fields">' + inp('contacts', 'phone', 'Телефон (основний)', c.phone, ' inputmode="tel"') + inp('contacts', 'phone2', 'Телефон (другий)', c.phone2, ' inputmode="tel"') + inp('contacts', 'email', 'E-mail', c.email, ' inputmode="email"') + inp('contacts', 'hoursUk', 'Графік роботи (українською)', c.hoursUk, ' placeholder="Наприклад: Пн–Пт 9:00–18:00"') + inp('contacts', 'hoursEn', 'Графік роботи (англійською)', c.hoursEn, ' placeholder="Mon–Fri 9:00–18:00"') + inp('contacts', 'instagram', 'Instagram (посилання)', c.instagram, ' inputmode="url"') + '</div>' +
      '<p style="margin:14px 0 0"><label class="check"><input type="checkbox" data-g="contacts" data-k="showInstagram"' + (c.showInstagram ? ' checked' : '') + '> Показувати Instagram на сайті</label></p><p class="hint">Контакти змінюються в шапці, підвалі, на сторінці «Контакти», у юридичних текстах і в листах покупцям. Графік роботи показується на сторінці «Контакти», якщо заповнений.</p></div>' +
      '<div class="card"><h2>Оплата</h2><p style="margin:0 0 10px"><label class="check"><input type="checkbox" data-g="payments" data-k="card"' + (p.card ? ' checked' : '') + '> Приймати оплату карткою онлайн' + (m.novapay ? ' (NovaPay)' : m.upc ? ' (OTP Bank)' : '') + '</label></p><p class="hint" style="margin:0 0 14px">Якщо вимкнути, на сайті лишиться тільки оплата за рахунком. Діє одразу, без оновлення сайту. Платежі, які покупці вже почали, банк однаково підтвердить.</p>' +
      '<p style="margin:0"><label class="check"><input type="checkbox" data-g="payments" data-k="wallets"' + (p.wallets || m.walletsEnv ? ' checked' : '') + (m.walletsEnv ? ' disabled' : '') + '> Показувати Apple Pay та Google Pay у способах оплати</label></p><p class="hint">Вмикайте лише після того, як банк підтвердить підтримку Apple Pay і Google Pay для вашого термінала.</p></div>' +
      '<div class="card"><h2>Експортні ціни</h2>' + s.exportOffers.map(function (o) { return '<h3 style="margin:0 0 10px">' + esc(o.name) + '</h3><div class="fields">' + o.destinations.map(function (d) { return '<label class="field"><span>' + esc(d.country) + ', ' + esc(o.unit) + '</span><input type="text" inputmode="decimal" data-exp="' + esc(d.key) + '" value="' + esc(String(d.price).replace('.', ',')) + '"></label>'; }).join('') + '</div>'; }).join('') + '<p class="hint">Показуються на сторінках «Експорт» і «Комерційні пропозиції». PDF-файли комерційних пропозицій від цього не змінюються.</p></div>' +
      '<div class="card"><h2>Аналітика та реклама</h2><div class="fields">' + inp('analytics', 'ga4', 'Google Analytics 4 (G-XXXXXXXXXX)', a.ga4) + inp('analytics', 'metaPixel', 'Meta Pixel (номер)', a.metaPixel, ' inputmode="numeric"') + inp('analytics', 'tiktokPixel', 'TikTok Pixel (код)', a.tiktokPixel) + inp('analytics', 'gsc', 'Google Search Console (код підтвердження)', a.gsc) + '</div><p class="hint">Порожнє поле — лічильник не підключається. Лічильники вмикаються у відвідувача лише після його згоди на cookies.</p></div>' +
      '<div class="card"><h2>Адміністратори</h2><p class="hint" style="margin:0 0 12px">Усі адміністратори мають однакові права. Зміни тут діють одразу.</p><div id="admins"><p class="muted">Завантаження…</p></div><form class="row" id="f-admin" style="margin-top:14px"><input type="email" name="email" placeholder="e-mail нового адміністратора" required style="flex:1 1 240px;width:auto"><button class="btn">Додати</button></form></div>';
    el.addEventListener('input', function (e) {
      var t = e.target;
      if (t.dataset.exp) { s.exportOffers.forEach(function (o) { o.destinations.forEach(function (d) { if (d.key === t.dataset.exp) d.price = toNum(t.value); }); }); t.classList.add('changed'); }
      else if (t.dataset.g) { s[t.dataset.g][t.dataset.k] = t.type === 'checkbox' ? t.checked : t.value.trim(); if (t.type !== 'checkbox') t.classList.add('changed'); }
      else return;
      paintSave();
    });
    var paintAdmins = function () {
      $('#admins').innerHTML = '<div class="scroll"><table class="tbl"><thead><tr><th>E-mail</th><th class="hide-m">Останній вхід</th><th></th></tr></thead><tbody>' + S.admins.map(function (x) { return '<tr><td>' + esc(x.email) + (x.email === S.email ? ' <span class="muted">(ви)</span>' : '') + '</td><td class="hide-m muted">' + esc(x.last_login ? date(x.last_login) : 'ще не входив') + '</td><td style="text-align:right">' + (x.email === S.email ? '' : '<button class="btn btn--sm btn--bad" data-rm="' + esc(x.email) + '">Видалити</button>') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    };
    api('admins').then(function (j) { if (j.ok) { S.admins = j.admins; paintAdmins(); } });
    $('#f-admin').addEventListener('submit', function (e) { e.preventDefault(); var f = e.target; api('admin-add', { email: f.email.value.trim() }).then(function (j) { if (j.ok) { S.admins = j.admins; paintAdmins(); f.reset(); flash('Адміністратора додано.'); } else flash(j.message || 'Не вдалося додати.', 'bad'); }); });
    $('#admins').addEventListener('click', function (e) { var b = e.target.closest('[data-rm]'); if (!b) return; if (!confirm('Видалити адміністратора ' + b.dataset.rm + '? Він одразу втратить доступ.')) return; api('admin-remove', { email: b.dataset.rm }).then(function (j) { if (j.ok) { S.admins = j.admins; paintAdmins(); flash('Адміністратора видалено.'); } else flash(j.message || 'Не вдалося видалити.', 'bad'); }); });
  }

  /* ── Замовлення ── */
  function viewOrders(el) {
    var o = S.orders;
    el.innerHTML = '<div class="card"><div class="row" style="margin-bottom:14px"><h2 style="flex:1 1 160px">Замовлення</h2><a class="btn btn--sm btn--ghost" id="csv" href="#">Завантажити в Excel (CSV)</a></div>' +
      '<form class="row" id="f-ord" style="margin-bottom:14px"><select name="status" style="flex:1 1 150px;width:auto" aria-label="Статус">' + options(ORDER_ST, o.status, 'Усі статуси') + '</select><select name="pay" style="flex:1 1 150px;width:auto" aria-label="Оплата">' + options(PAY_ST, o.pay, 'Будь-яка оплата') + '</select><input type="search" name="q" placeholder="Номер, прізвище, телефон, ТТН" value="' + esc(o.q) + '" style="flex:2 1 220px;width:auto"><button class="btn">Знайти</button></form><div id="ord-list"><p class="muted">Завантаження…</p></div></div><dialog id="dlg"></dialog>';
    var qs = function () { return '&status=' + encodeURIComponent(o.status) + '&pay=' + encodeURIComponent(o.pay) + '&q=' + encodeURIComponent(o.q); };
    var paint = function () {
      $('#csv').href = '/api/admin?a=orders-csv' + qs();
      $('#ord-list').innerHTML = !o.rows.length ? '<p class="muted">Замовлень немає.</p>' : '<div class="scroll"><table class="tbl"><thead><tr><th>Номер</th><th class="hide-m">Дата</th><th>Покупець</th><th style="text-align:right">Сума</th><th>Оплата</th><th>Статус</th></tr></thead><tbody>' + o.rows.map(function (r, i) { var c = r.customer || {}; return '<tr class="click" data-i="' + i + '" tabindex="0"><td class="mono"><b>' + esc(r.number) + '</b></td><td class="hide-m muted mono">' + esc(date(r.created_at)) + '</td><td>' + esc(((c.firstName || '') + ' ' + (c.lastName || '')).trim()) + (c.company ? '<br><span class="muted">' + esc(c.company) + '</span>' : '') + '</td><td class="mono" style="text-align:right">' + esc(money(r.total)) + '</td><td>' + tag(PAY_ST, r.payment_status) + '</td><td>' + tag(ORDER_ST, r.status) + (r.tracking ? '<br><span class="muted mono">' + esc(r.tracking) + '</span>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div><p class="hint">Показано ' + o.rows.length + ' із ' + o.total + '.</p>' + (o.rows.length < o.total ? '<p><button class="btn btn--ghost" id="more">Показати ще</button></p>' : '');
      var more = $('#more'); if (more) more.addEventListener('click', function () { fetchList(o.rows.length); });
    };
    var fetchList = function (offset) { api('orders', null, qs() + '&offset=' + (offset || 0)).then(function (j) { if (!j.ok) { $('#ord-list').innerHTML = '<p class="msg msg--bad">' + esc(j.message || 'Помилка.') + '</p>'; return; } o.rows = offset ? o.rows.concat(j.rows) : j.rows; o.total = j.total; paint(); }); };
    $('#f-ord').addEventListener('submit', function (e) { e.preventDefault(); var f = e.target; o.status = f.status.value; o.pay = f.pay.value; o.q = f.q.value.trim(); fetchList(0); });
    $('#f-ord').addEventListener('change', function (e) { if (e.target.tagName === 'SELECT') $('#f-ord').requestSubmit(); });
    var open = function (i) { orderDialog(o.rows[i], function (upd) { o.rows[i] = upd; paint(); }); };
    $('#ord-list').addEventListener('click', function (e) { var tr = e.target.closest('tr[data-i]'); if (tr) open(+tr.dataset.i); });
    $('#ord-list').addEventListener('keydown', function (e) { var tr = e.target.closest('tr[data-i]'); if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(+tr.dataset.i); } });
    fetchList(0);
  }
  function orderDialog(r, onChange) {
    var d = $('#dlg'), c = r.customer || {}, dl = r.delivery || {}, invoice = r.payment_method === 'invoice', paid = r.payment_status === 'paid', pd = r.payment_data || {};
    var payInfo = invoice ? 'за рахунком' + (paid && pd.manual ? ' · позначив оплаченим ' + (pd.by || '') : '') : 'карткою онлайн' + (r.payment_provider === 'novapay' ? ' (NovaPay)' : r.payment_provider === 'upc' ? ' (OTP Bank)' : r.payment_provider === 'portmone' ? ' (Portmone)' : '') + (pd.approvalCode ? ' · код ' + pd.approvalCode : '') + (pd.card ? ' · картка ' + pd.card : '');
    d.innerHTML = '<div class="dlg__h"><h2>Замовлення ' + esc(r.number) + '</h2>' + tag(PAY_ST, r.payment_status) + '<button class="btn btn--sm btn--ghost" data-close aria-label="Закрити">✕</button></div><div class="dlg__b">' +
      '<div id="dmsg" class="msg" hidden></div>' +
      '<dl class="kv"><dt>Створено</dt><dd>' + esc(date(r.created_at)) + (r.paid_at ? ' · оплачено ' + esc(date(r.paid_at)) : '') + '</dd><dt>Покупець</dt><dd>' + esc(((c.firstName || '') + ' ' + (c.lastName || '')).trim()) + (c.company ? ' · ' + esc(c.company) + (c.companyCode ? ', ' + esc(c.companyCode) : '') : '') + '</dd><dt>Телефон</dt><dd><a href="tel:' + esc(String(c.phone || '').replace(/[^+\d]/g, '')) + '">' + esc(c.phone) + '</a></dd><dt>E-mail</dt><dd><a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a></dd><dt>Доставка</dt><dd>' + esc(DELIVERY[dl.method] || '') + '<br>' + esc(dl.city) + ', ' + esc(dl.point) + '</dd><dt>Оплата</dt><dd>' + esc(payInfo) + '</dd>' + (r.comment ? '<dt>Коментар покупця</dt><dd>' + esc(r.comment) + '</dd>' : '') + '</dl>' +
      '<div class="scroll"><table class="tbl"><thead><tr><th>Товар</th><th>К-сть</th><th style="text-align:right">Ціна</th><th style="text-align:right">Сума</th></tr></thead><tbody>' + (r.items || []).map(function (i) { return '<tr><td>' + esc(i.name) + (i.wholesale ? ' <span class="tag tag--mute">опт</span>' : '') + '</td><td class="mono">' + esc(i.qty) + '</td><td class="mono" style="text-align:right">' + esc(money(i.price)) + '</td><td class="mono" style="text-align:right">' + esc(money(i.sum)) + '</td></tr>'; }).join('') + (Number(r.discount) > 0 ? '<tr><td colspan="3" style="text-align:right">Знижка (оптові ціни)</td><td class="mono" style="text-align:right">−' + esc(money(r.discount)) + '</td></tr>' : '') + '<tr><td colspan="3" style="text-align:right"><b>Разом</b></td><td class="mono" style="text-align:right"><b>' + esc(money(r.total)) + '</b></td></tr></tbody></table></div>' +
      '<form id="f-o" class="fields"><label class="field"><span>Статус замовлення</span><select name="status">' + options(ORDER_ST, r.status) + '</select></label><label class="field"><span>Номер накладної (ТТН)</span><input type="text" name="tracking" inputmode="numeric" value="' + esc(r.tracking || '') + '"></label><label class="field"><span>Вартість доставки, грн (для себе)</span><input type="text" name="delivery_cost" inputmode="decimal" value="' + esc(r.delivery_cost == null ? '' : String(r.delivery_cost).replace('.', ',')) + '"></label><label class="field" style="grid-column:1/-1"><span>Нотатка менеджера (покупець не бачить)</span><textarea name="note">' + esc(r.manager_note || '') + '</textarea></label><div class="row" style="grid-column:1/-1"><button class="btn btn--gold">Зберегти</button>' +
      (invoice ? '<button class="btn btn--ghost" type="button" data-act="paid">' + (paid ? 'Зняти позначку «оплачено»' : 'Позначити оплаченим') + '</button>' : '') +
      '<button class="btn btn--ghost" type="button" data-act="order-mail">Надіслати ' + (paid ? 'чек' : 'підтвердження') + ' ще раз</button><button class="btn btn--ghost" type="button" data-act="ship-mail">Надіслати покупцеві ТТН</button><a class="btn btn--ghost" target="_blank" rel="noopener" href="/order/?n=' + encodeURIComponent(r.number) + '&k=' + encodeURIComponent(r.token || '') + '">Сторінка замовлення</a></div></form></div>';
    var note = function (t, kind) { var m = $('#dmsg', d); m.className = 'msg msg--' + (kind || 'ok'); m.textContent = t; m.hidden = false; };
    var done = function (j, okText) { if (!j.ok) return note(j.message || 'Помилка.', 'bad'); if (j.order) { onChange(j.order); orderDialog(j.order, onChange); } $('#dmsg', d).hidden = false; note(okText); };
    $('#f-o', d).addEventListener('submit', function (e) { e.preventDefault(); var f = e.target; api('order-update', { number: r.number, status: f.status.value, tracking: f.tracking.value.trim(), delivery_cost: f.delivery_cost.value.trim(), note: f.note.value }).then(function (j) { done(j, 'Збережено.'); }); });
    d.onclick = function (e) {
      if (e.target.closest('[data-close]') || e.target === d) return d.close();
      var b = e.target.closest('[data-act]'); if (!b) return;
      var act = b.dataset.act;
      if (act === 'paid') { if (!confirm(paid ? 'Зняти позначку «оплачено» із замовлення ' + r.number + '?' : 'Позначити замовлення ' + r.number + ' оплаченим за рахунком?')) return; b.disabled = true; return api('order-update', { number: r.number, paid: !paid }).then(function (j) { done(j, 'Збережено.'); }); }
      if (act === 'ship-mail' && !r.tracking) return note('Спершу впишіть номер накладної та натисніть «Зберегти».', 'bad');
      if (!confirm((act === 'ship-mail' ? 'Надіслати номер накладної ' + r.tracking : 'Надіслати лист із ' + (paid ? 'товарним чеком' : 'підтвердженням замовлення')) + ' на ' + c.email + '?')) return;
      b.disabled = true; api(act, { number: r.number }).then(function (j) { b.disabled = false; if (j.ok) note('Лист надіслано на ' + c.email + '.'); else note(j.message || 'Лист не надіслано.', 'bad'); });
    };
    if (!d.open) d.showModal();
  }

  /* ── Оптові та експортні заявки ── */
  function viewRequests(el) {
    var q = S.requests;
    el.innerHTML = '<div class="card"><div class="row" style="margin-bottom:14px"><h2 style="flex:1 1 160px">Оптові та експортні заявки</h2><select id="rq-st" style="width:auto" aria-label="Статус">' + options(REQ_ST, q.status, 'Усі статуси') + '</select></div><div id="rq-list"><p class="muted">Завантаження…</p></div></div>';
    var paint = function () {
      $('#rq-list').innerHTML = !q.rows.length ? '<p class="muted">Заявок немає.</p>' : q.rows.map(function (r, i) {
        return '<div class="req" data-i="' + i + '"><div class="row"><b style="flex:1 1 200px">' + esc(r.company) + '</b>' + tag(REQ_ST, r.status) + '<span class="muted mono">' + esc(date(r.created_at)) + '</span></div>' +
          '<dl class="kv"><dt>Контактна особа</dt><dd>' + esc(r.name) + '</dd><dt>Телефон</dt><dd><a href="tel:' + esc(String(r.phone || '').replace(/[^+\d]/g, '')) + '">' + esc(r.phone) + '</a></dd><dt>E-mail</dt><dd><a href="mailto:' + esc(r.email) + '">' + esc(r.email) + '</a></dd>' + (r.country ? '<dt>Країна</dt><dd>' + esc(r.country) + '</dd>' : '') + (r.product ? '<dt>Продукція</dt><dd>' + esc(r.product) + '</dd>' : '') + (r.quantity ? '<dt>Обсяг</dt><dd>' + esc(r.quantity) + '</dd>' : '') + (r.volume ? '<dt>Фасування</dt><dd>' + esc(r.volume) + '</dd>' : '') + '</dl>' + (r.comment ? '<pre>' + esc(r.comment) + '</pre>' : '') +
          '<div class="row"><select data-f="status" style="flex:0 1 170px;width:auto" aria-label="Статус заявки">' + options(REQ_ST, r.status) + '</select><input type="text" data-f="note" placeholder="Нотатка менеджера" value="' + esc(r.note || '') + '" style="flex:1 1 220px;width:auto"><button class="btn btn--sm" data-save>Зберегти</button></div></div>';
      }).join('') + '<p class="hint">Показано ' + q.rows.length + ' із ' + q.total + '.</p>' + (q.rows.length < q.total ? '<p><button class="btn btn--ghost" id="rq-more">Показати ще</button></p>' : '');
      var more = $('#rq-more'); if (more) more.addEventListener('click', function () { fetchList(q.rows.length); });
    };
    var fetchList = function (offset) { api('requests', null, '&status=' + encodeURIComponent(q.status) + '&offset=' + (offset || 0)).then(function (j) { if (!j.ok) { $('#rq-list').innerHTML = '<p class="msg msg--bad">' + esc(j.message || 'Помилка.') + '</p>'; return; } q.rows = offset ? q.rows.concat(j.rows) : j.rows; q.total = j.total; paint(); }); };
    $('#rq-st').addEventListener('change', function (e) { q.status = e.target.value; fetchList(0); });
    $('#rq-list').addEventListener('click', function (e) {
      var b = e.target.closest('[data-save]'); if (!b) return;
      var box = b.closest('.req'), i = +box.dataset.i; b.disabled = true;
      api('request-update', { id: q.rows[i].id, status: $('[data-f="status"]', box).value, note: $('[data-f="note"]', box).value }).then(function (j) { b.disabled = false; if (j.ok) { q.rows[i] = j.request; paint(); flash('Заявку збережено.'); } else flash(j.message || 'Не вдалося зберегти.', 'bad'); });
    });
    fetchList(0);
  }

  load();
})();
