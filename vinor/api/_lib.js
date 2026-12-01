// Спільна серверна логіка VINOR (Vercel Functions). Секрети — лише зі змінних середовища.
import crypto from 'node:crypto';
import { variantIndex, isPurchasable } from '../src/catalog.mjs';

export const env = process.env;
export const INDEX = variantIndex();

export function send(res, status, body, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(body));
}

export async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return parseBody(req.body, req.headers['content-type']);
  const chunks = [];
  let size = 0;
  for await (const c of req) { size += c.length; if (size > 64 * 1024) throw new Error('too large'); chunks.push(c); }
  return parseBody(Buffer.concat(chunks).toString('utf8'), req.headers['content-type']);
}
function parseBody(raw, type = '') {
  if (!raw) return {};
  if (type.includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(raw));
  try { return JSON.parse(raw); } catch { return Object.fromEntries(new URLSearchParams(raw)); }
}

export const clean = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
export const origin = (req) => `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
export const ipHash = (req) => crypto.createHash('sha256').update(String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() + (env.VINOR_DB_SECRET || '')).digest('hex').slice(0, 32);

/* ── Сховище: Supabase RPC. Доступ лише через функції з перевіркою серверного секрету. ── */
export const storageReady = () => !!(env.SUPABASE_URL && env.SUPABASE_KEY && env.VINOR_DB_SECRET);
export async function rpc(fn, args) {
  if (!storageReady()) { const e = new Error('storage not configured'); e.code = 'storage'; throw e; }
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: env.SUPABASE_KEY, Authorization: `Bearer ${env.SUPABASE_KEY}` },
    body: JSON.stringify({ p_secret: env.VINOR_DB_SECRET, ...args }),
  });
  const text = await r.text();
  if (!r.ok) { const e = new Error(`rpc ${fn} ${r.status}: ${text.slice(0, 300)}`); e.code = 'storage'; throw e; }
  return text ? JSON.parse(text) : null;
}

/* ── Серверна перевірка кошика: ціни та наявність беруться ЛИШЕ з каталогу на сервері ── */
export function priceItems(items, lang) {
  if (!Array.isArray(items) || !items.length || items.length > 60) return { error: 'empty' };
  const out = [];
  let total = 0;
  const seen = new Set();
  for (const it of items) {
    const v = INDEX[String(it?.id)];
    const qty = Number(it?.qty);
    if (!v || !Number.isInteger(qty) || qty < 1 || qty > 999 || seen.has(v.id)) return { error: 'invalid' };
    if (!isPurchasable(v)) return { error: 'changed' };
    seen.add(v.id);
    const sum = Math.round(v.price * qty * 100) / 100;
    total += sum;
    out.push({ id: v.id, sku: v.sku, name: `${v.productName[lang]}, ${v.label[lang]}`, price: v.price, qty, sum });
  }
  return { items: out, total: Math.round(total * 100) / 100 };
}

/* ── Portmone ── */
export const portmoneReady = () => !!(env.PORTMONE_PAYEE_ID && env.PORTMONE_LOGIN && env.PORTMONE_PASSWORD && env.PORTMONE_KEY);
const GATEWAY = 'https://www.portmone.com.ua/gateway/';
const amount = (n) => Number(n).toFixed(2);

// Підпис запиту — за документацією Portmone (розділ 3.5):
// HMAC-SHA256( UPPER(payeeId + dt + hex(shopOrderNumber) + billAmount) + UPPER(hex(login)), key ) → UPPER
export function portmoneSignature(shopOrderNumber, billAmount, dt) {
  const hex = (s) => Buffer.from(String(s), 'utf8').toString('hex');
  const str = (env.PORTMONE_PAYEE_ID + dt + hex(shopOrderNumber) + billAmount).toUpperCase() + hex(env.PORTMONE_LOGIN).toUpperCase();
  return crypto.createHmac('sha256', env.PORTMONE_KEY).update(str).digest('hex').toUpperCase();
}
export function portmoneForm(order, lang, base) {
  const shopOrderNumber = `${order.number}-${order.payment_attempt}`;
  const bill = amount(order.total);
  const now = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const kyiv = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Kyiv' }));
  const dt = `${kyiv.getFullYear()}${p(kyiv.getMonth() + 1)}${p(kyiv.getDate())}${p(kyiv.getHours())}${p(kyiv.getMinutes())}${p(kyiv.getSeconds())}`;
  const back = (r) => `${base}/api/pay-return?n=${encodeURIComponent(order.number)}&k=${encodeURIComponent(order.token)}&l=${lang}&r=${r}`;
  return {
    action: GATEWAY,
    fields: {
      payee_id: env.PORTMONE_PAYEE_ID, shop_order_number: shopOrderNumber, bill_amount: bill, bill_currency: 'UAH',
      description: (lang === 'uk' ? 'Оплата замовлення ' : 'Payment for order ') + order.number,
      success_url: back('s'), failure_url: back('f'), lang, encoding: 'UTF-8', exp_time: '1800',
      dt, signature: portmoneSignature(shopOrderNumber, bill, dt),
    },
  };
}
// Серверна перевірка результату (метод result). Статус визначається лише відповіддю Portmone.
export async function portmoneStatus(order) {
  const shopOrderNumber = `${order.number}-${order.payment_attempt}`;
  const r = await fetch(GATEWAY, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ method: 'result', params: { data: { login: env.PORTMONE_LOGIN, password: env.PORTMONE_PASSWORD, payeeId: env.PORTMONE_PAYEE_ID, shopOrderNumber } }, id: '1' }),
  });
  const j = await r.json().catch(() => null);
  const list = Array.isArray(j) ? j : Array.isArray(j?.result) ? j.result : [];
  const mine = list.filter((x) => String(x.shopOrderNumber) === shopOrderNumber);
  const paid = mine.find((x) => x.status === 'PAYED' && Math.abs(Number(x.billAmount) - Number(order.total)) < 0.005);
  if (paid) return { status: 'paid', data: { shopBillId: paid.shopBillId, authCode: paid.authCode, cardMask: paid.cardMask, payDate: paid.pay_date } };
  if (mine.some((x) => x.status === 'PAYED')) return { status: 'failed', data: { reason: 'amount mismatch' } };
  if (mine.some((x) => x.status === 'REJECTED')) return { status: 'failed', data: {} };
  return { status: 'pending', data: {} };
}

/* ── Сповіщення менеджеру (Telegram) та лист покупцеві (Resend) — якщо налаштовано ── */
export async function notifyManager(text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return false;
  try {
    await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }) });
    return true;
  } catch { return false; }
}
export async function mailCustomer(to, subject, text) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return false;
  try {
    await fetch('https://api.resend.com/emails', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.RESEND_API_KEY}` }, body: JSON.stringify({ from: env.MAIL_FROM, to, subject, text }) });
    return true;
  } catch { return false; }
}
export const token = () => crypto.randomBytes(18).toString('hex');
export function publicOrder(o) {
  return { number: o.number, items: o.items.map((i) => ({ name: i.name, qty: i.qty, sum: Number(i.sum) })), total: Number(o.total), payment: o.payment_method, paymentStatus: o.payment_status, canPay: o.payment_method === 'card' && o.payment_status !== 'paid' && portmoneReady() };
}
