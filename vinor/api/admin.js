// АДМІНКА САЙТУ (/admin/). Одна функція, дія задається параметром ?a=…
// Вхід — одноразовий код на e-mail зі списку адміністраторів (паролів немає). Сесія — підписана cookie (HttpOnly, Secure, SameSite=Strict).
// Кожен запит наново перевіряє, що e-mail досі є в списку адміністраторів, тож видалений адміністратор втрачає доступ одразу.
import crypto from 'node:crypto';
import { send, readBody, clean, rpc, env, storageReady, ensureSettings, ipHash, sendOrderMail, mailReady, upcReady, upcMode, portmoneReady, novapayReady, novapayMode } from './_lib.js';
import { sendMail } from './_mail.js';
import { site } from '../src/site.mjs';
import { sanitizeSettings, effectiveSettings } from '../src/settings.mjs';

const COOKIE = 'vn_adm';
const TTL = 7 * 24 * 3600;
const TEAM = env.VERCEL_TEAM_ID || 'team_rUY1TSaoSCLhhhjSd3gWwhQf';
const PROJECT = 'vinor';

const key = () => crypto.createHmac('sha256', env.VINOR_DB_SECRET).update('vinor-admin-session-v1').digest();
const mac = (p) => crypto.createHmac('sha256', key()).update(p).digest('base64url');
const session = (email) => { const p = Buffer.from(JSON.stringify({ e: email, x: Math.floor(Date.now() / 1000) + TTL })).toString('base64url'); return `${p}.${mac(p)}`; };
const cookie = (value, age) => `${COOKIE}=${value}; Path=/api/admin; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
function sessionEmail(req) {
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(req.headers.cookie || '');
  if (!m) return '';
  const [p, sig] = m[1].split('.');
  if (!p || !sig) return '';
  const a = Buffer.from(sig), b = Buffer.from(mac(p));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return '';
  try { const d = JSON.parse(Buffer.from(p, 'base64url').toString('utf8')); return d.x > Date.now() / 1000 && typeof d.e === 'string' ? d.e : ''; } catch { return ''; }
}
const codeHash = (email, code) => crypto.createHash('sha256').update(`${email}|${code}|${env.VINOR_DB_SECRET}`).digest('hex');
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 160;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Зміни з адмінки потрапляють на сторінки сайту після перезбирання. Його запускає сама адмінка, якщо в Vercel задано VERCEL_TOKEN;
// перезбирається той самий код, що вже опублікований, — лише з новими налаштуваннями з бази.
async function publish() {
  if (env.VERCEL_ENV !== 'production') return 'preview';
  if (!env.VERCEL_TOKEN || !env.VERCEL_DEPLOYMENT_ID) return 'manual';
  try {
    const r = await fetch(`https://api.vercel.com/v13/deployments?teamId=${encodeURIComponent(TEAM)}&forceNew=1`, {
      method: 'POST', headers: { Authorization: `Bearer ${env.VERCEL_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: PROJECT, project: PROJECT, target: 'production', deploymentId: env.VERCEL_DEPLOYMENT_ID }),
      signal: AbortSignal.timeout(15000),
    });
    if (r.ok) return 'started';
    console.error('admin publish', r.status, (await r.text()).slice(0, 200));
    return 'error';
  } catch (e) { console.error('admin publish', e.message); return 'error'; }
}

const DELIVERY = { np_branch: 'Нова пошта — відділення', np_locker: 'Нова пошта — поштомат', np_courier: 'Нова пошта — кур’єр', other: 'Інший спосіб' };
// Клітинка CSV для Excel. Довгі номери (телефон, ТТН, код ЄДРПОУ) подаються як текст, щоб Excel не перетворив їх на число;
// значення, що починаються з = + - @, знешкоджуються апострофом (захист від формул у даних, які ввів покупець).
const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^\+?\d{8,}$/.test(s)) return `"=""${s}"""`;
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};
const ORDER_ST = { new: 'Нове', paid: 'Оплачено', processing: 'В роботі', shipped: 'Відправлено', done: 'Виконано', cancelled: 'Скасовано' };
const PAY_ST = { none: 'Очікує оплати', pending: 'Очікує оплати карткою', paid: 'Оплачено', failed: 'Оплата не пройшла', cancelled: 'Оплату скасовано' };

// Лист покупцеві про відправлення з номером накладної. Надсилається лише коли адміністратор натиснув кнопку.
function shipMail(o) {
  const uk = o.lang !== 'en', T = (a, b) => (uk ? a : b), name = o.customer?.firstName || '';
  const hello = name ? T(`Вітаємо, ${name}!`, `Hello ${name},`) : T('Вітаємо!', 'Hello,');
  const body = T(`Ваше замовлення № ${o.number} відправлено.`, `Your order No. ${o.number} has been dispatched.`);
  const ttn = T(`Номер накладної (ТТН): ${o.tracking}`, `Tracking number: ${o.tracking}`);
  const where = `${DELIVERY[o.delivery?.method] ? T(DELIVERY[o.delivery.method], 'Nova Poshta') : ''}: ${o.delivery?.city || ''}, ${o.delivery?.point || ''}`;
  const bye = T('З найкращими побажаннями,\nкомпанія VINOR', 'With best wishes,\nthe VINOR team');
  const contacts = `${site.phone} · ${site.phone2} · ${site.email}`;
  const html = `<!doctype html><html lang="${uk ? 'uk' : 'en'}"><body style="margin:0;background:#f7f4ed;color:#10110f;font:15px/1.6 Arial,Helvetica,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:#fff;border:1px solid #e1d6c0"><tr><td style="background:#10110f;padding:26px 32px;text-align:center"><div style="font:500 26px/1 Georgia,serif;letter-spacing:.34em;color:#f7f4ed">VINOR</div></td></tr><tr><td style="padding:30px 32px"><p style="margin:0 0 14px;font:500 22px/1.3 Georgia,serif">${esc(hello)}</p><p style="margin:0 0 14px">${esc(body)}</p><p style="margin:0 0 14px;font-size:18px"><b>${esc(ttn)}</b></p><p style="margin:0 0 18px;color:#6b6a63">${esc(where)}</p><p style="margin:0">${esc(bye).replace('\n', '<br>')}</p></td></tr><tr><td style="background:#f7f4ed;padding:18px 32px;font-size:12px;color:#6b6a63;border-top:1px solid #e1d6c0">${esc(contacts)} · vinortrade.com</td></tr></table></td></tr></table></body></html>`;
  return { subject: T(`Замовлення № ${o.number} відправлено — VINOR`, `Order No. ${o.number} dispatched — VINOR`), text: [hello, '', body, ttn, where, '', bye, contacts].join('\n'), html };
}

export default async function handler(req, res) {
  const u = new URL(req.url, 'http://x');
  const a = u.searchParams.get('a') || '';
  const post = req.method === 'POST';
  const fail = (status, code, message) => send(res, status, { ok: false, code, message });
  if (!storageReady()) return fail(503, 'storage', 'Базу даних не налаштовано.');
  if (req.method !== 'GET' && !post) return fail(405, 'method');
  // Захист від підроблених запитів з інших сайтів: зміни приймаються лише з власної сторінки адмінки.
  if (post) {
    const o = req.headers.origin, host = req.headers['x-forwarded-host'] || req.headers.host;
    if (req.headers['x-vn-admin'] !== '1' || (o && new URL(o).host !== host)) return fail(403, 'forbidden');
  }
  let b = {};
  if (post) { try { b = await readBody(req); } catch { return fail(413, 'validation'); } }

  try {
    /* ── Вхід ── */
    if (a === 'login' && post) {
      const email = clean(b.email, 160).toLowerCase();
      if (!isEmail(email)) return fail(400, 'validation', 'Вкажіть e-mail.');
      if (!mailReady()) return fail(503, 'mail', 'Пошту для надсилання кодів не налаштовано.');
      const code = String(crypto.randomInt(0, 100000000)).padStart(8, '0');
      const st = await rpc('vinor_admin_code_new', { p_email: email, p_hash: codeHash(email, code), p_ip: ipHash(req) });
      if (st === 'rate') return fail(429, 'rate', 'Забагато спроб. Спробуйте за годину.');
      if (st === 'ok') {
        const shown = `${code.slice(0, 4)} ${code.slice(4)}`;
        const sent = await sendMail({ to: email, subject: `Код для входу в адмінку VINOR: ${shown}`, text: `Код для входу в адмінку сайту vinortrade.com: ${shown}\n\nКод дійсний 10 хвилин. Якщо ви не входили в адмінку — просто не зважайте на цей лист і нікому не повідомляйте код.` });
        if (!sent) return fail(502, 'mail', 'Не вдалося надіслати лист із кодом. Спробуйте ще раз.');
      }
      // Для невідомої адреси відповідь така сама — щоб не можна було перевірити, хто є адміністратором.
      return send(res, 200, { ok: true });
    }
    if (a === 'verify' && post) {
      const email = clean(b.email, 160).toLowerCase(), code = String(b.code || '').replace(/\D/g, '');
      if (!isEmail(email) || code.length !== 8) return fail(400, 'code', 'Невірний код.');
      const ok = await rpc('vinor_admin_code_check', { p_email: email, p_hash: codeHash(email, code) });
      if (!ok) return fail(400, 'code', 'Невірний або прострочений код.');
      return send(res, 200, { ok: true, email }, { 'Set-Cookie': cookie(session(email), TTL) });
    }
    if (a === 'logout' && post) return send(res, 200, { ok: true }, { 'Set-Cookie': cookie('', 0) });

    /* ── Далі — лише для адміністраторів ── */
    const me = sessionEmail(req);
    if (!me || !(await rpc('vinor_admin_is', { p_email: me }))) return send(res, 401, { ok: false, code: 'auth' }, me ? { 'Set-Cookie': cookie('', 0) } : {});
    const A = { p_email: me };

    if (a === 'state') {
      const s = (await ensureSettings(true)) || {};
      return send(res, 200, {
        ok: true, email: me, settings: effectiveSettings(),
        meta: { v: s.v || 0, updatedAt: s.updatedAt || null, updatedBy: s.updatedBy || null, env: env.VERCEL_ENV || 'local', autoPublish: env.VERCEL_ENV === 'production' && !!env.VERCEL_TOKEN, mail: mailReady(), novapay: novapayReady() ? novapayMode() : '', upc: upcReady() ? upcMode() : '', portmone: portmoneReady(), telegram: !!(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID), np: !!env.NP_API_KEY, walletsEnv: env.UPC_WALLETS === '1' },
        stats: await rpc('vinor_admin_stats', A),
      });
    }
    if (a === 'save' && post) {
      const r = sanitizeSettings(b.settings);
      if (r.error) return fail(400, 'validation', r.error);
      // Захист від перезапису чужих змін: зберігаємо лише якщо форма була відкрита з актуальної версії.
      const cur = (await rpc('vinor_settings_get', {})) || {};
      if (Number(b.v) !== Number(cur.v || 0)) return fail(409, 'stale', 'Налаштування вже змінив інший адміністратор. Оновіть сторінку й повторіть зміни.');
      const saved = await rpc('vinor_settings_set', { ...A, p_settings: r.settings });
      await ensureSettings(true);
      return send(res, 200, { ok: true, v: saved.v, publish: await publish() });
    }
    if (a === 'publish' && post) return send(res, 200, { ok: true, publish: await publish() });

    if (a === 'orders' || a === 'orders-csv') {
      const csv = a === 'orders-csv';
      const list = await rpc('vinor_admin_orders', { ...A, p_status: clean(u.searchParams.get('status'), 20), p_pay: clean(u.searchParams.get('pay'), 20), p_q: clean(u.searchParams.get('q'), 80), p_limit: csv ? 2000 : 50, p_offset: csv ? 0 : Math.max(0, Number(u.searchParams.get('offset')) || 0) });
      if (!csv) return send(res, 200, { ok: true, ...list });
      const head = ['Номер', 'Дата', 'Статус', 'Оплата', 'Спосіб оплати', 'Сума, грн', 'Покупець', 'Телефон', 'E-mail', 'Компанія', 'Код ЄДРПОУ', 'Доставка', 'Місто', 'Відділення / адреса', 'ТТН', 'Товари', 'Коментар покупця', 'Нотатка менеджера'];
      const rows = list.rows.map((o) => [o.number, new Date(o.created_at).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv' }), ORDER_ST[o.status] || o.status, PAY_ST[o.payment_status] || o.payment_status, o.payment_method === 'card' ? `картка (${o.payment_provider || ''})` : 'рахунок', String(o.total).replace('.', ','), `${o.customer?.firstName || ''} ${o.customer?.lastName || ''}`.trim(), String(o.customer?.phone || '').replace(/[^+\d]/g, ''), o.customer?.email, o.customer?.company, o.customer?.companyCode, DELIVERY[o.delivery?.method] || '', o.delivery?.city, o.delivery?.point, o.tracking, (o.items || []).map((i) => `${i.name} × ${i.qty}`).join('; '), o.comment, o.manager_note]);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="vinor-orders-${new Date().toISOString().slice(0, 10)}.csv"`);
      res.setHeader('Cache-Control', 'no-store');
      return res.end('\ufeff' + [head, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n'));
    }
    if (a === 'order-update' && post) {
      const patch = {};
      if ('status' in b) patch.status = clean(b.status, 20);
      if ('tracking' in b) patch.tracking = clean(b.tracking, 60);
      if ('note' in b) patch.note = String(b.note ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, 2000);
      if ('delivery_cost' in b) { const n = String(b.delivery_cost ?? '').replace(',', '.').trim(); if (n && !(Number(n) >= 0 && Number(n) < 1000000)) return fail(400, 'validation', 'Некоректна вартість доставки.'); patch.delivery_cost = n; }
      if ('paid' in b) patch.paid = b.paid === true;
      const o = await rpc('vinor_admin_order_update', { ...A, p_number: clean(b.number, 40), p_patch: patch });
      if (!o) return fail(404, 'notfound', 'Замовлення не знайдено.');
      if (o.error === 'card') return fail(400, 'card', 'Оплату карткою підтверджує лише банк — вручну її змінити не можна.');
      if (o.error) return fail(400, 'validation', 'Некоректний статус.');
      return send(res, 200, { ok: true, order: o });
    }
    if ((a === 'order-mail' || a === 'ship-mail') && post) {
      const o = await rpc('vinor_get_order_admin', { p_number: clean(b.number, 40) });
      if (!o) return fail(404, 'notfound', 'Замовлення не знайдено.');
      if (!mailReady()) return fail(503, 'mail', 'Пошту не налаштовано.');
      await ensureSettings();
      let sent;
      if (a === 'order-mail') sent = await sendOrderMail(o);
      else {
        if (!o.tracking) return fail(400, 'validation', 'Спершу збережіть номер накладної (ТТН).');
        sent = await sendMail({ to: o.customer?.email, ...shipMail(o), replyTo: site.email });
      }
      if (!sent) return fail(502, 'mail', 'Лист не надіслано. Спробуйте ще раз.');
      return send(res, 200, { ok: true });
    }

    if (a === 'requests') return send(res, 200, { ok: true, ...(await rpc('vinor_admin_requests', { ...A, p_status: clean(u.searchParams.get('status'), 20), p_limit: 50, p_offset: Math.max(0, Number(u.searchParams.get('offset')) || 0) })) });
    if (a === 'request-update' && post) {
      const patch = {};
      if ('status' in b) patch.status = clean(b.status, 20);
      if ('note' in b) patch.note = String(b.note ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, 2000);
      if (!/^[0-9a-f-]{36}$/i.test(String(b.id))) return fail(400, 'validation');
      const r = await rpc('vinor_admin_request_update', { ...A, p_id: b.id, p_patch: patch });
      if (!r) return fail(404, 'notfound', 'Заявку не знайдено.');
      if (r.error) return fail(400, 'validation', 'Некоректний статус.');
      return send(res, 200, { ok: true, request: r });
    }

    if (a === 'admins') return send(res, 200, { ok: true, admins: await rpc('vinor_admin_list', A) });
    if (a === 'admin-add' && post) {
      const r = await rpc('vinor_admin_add', { ...A, p_new: clean(b.email, 160).toLowerCase() });
      if (r.error) return fail(400, 'validation', r.error === 'limit' ? 'Забагато адміністраторів.' : 'Некоректний e-mail.');
      return send(res, 200, { ok: true, admins: await rpc('vinor_admin_list', A) });
    }
    if (a === 'admin-remove' && post) {
      const r = await rpc('vinor_admin_remove', { ...A, p_target: clean(b.email, 160).toLowerCase() });
      if (r.error) return fail(400, 'validation', 'Себе видалити не можна — попросіть іншого адміністратора.');
      return send(res, 200, { ok: true, admins: await rpc('vinor_admin_list', A) });
    }
    return fail(404, 'notfound');
  } catch (e) {
    console.error('admin', a, e.message);
    return fail(e.code === 'storage' ? 503 : 500, 'server', 'Помилка сервера. Спробуйте ще раз.');
  }
}
