// Спільна серверна логіка VINOR (Vercel Functions). Секрети — лише зі змінних середовища.
import crypto from 'node:crypto';
import { variantIndex, isPurchasable, priceCart } from '../src/catalog.mjs';
import { sendMail } from './_mail.js';
import { sendOrderMail } from './_receipt.js';
import { applySettings, paymentFlags } from '../src/settings.mjs';
import { site } from '../src/site.mjs';
import { novapayReady, novapayPay } from './_novapay.js';
export { novapayReady, novapayMode, novapayApply, novapayVerify } from './_novapay.js';
export { sendOrderMail };

export const env = process.env;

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

/* ── Налаштування з адмінки (ціни, наявність, контакти, вимикач оплати карткою).
   Читаються з бази й накладаються на каталог; кеш у пам’яті функції — 15 секунд.
   Якщо база тимчасово недоступна, лишаються останні застосовані значення. ── */
let settingsCache = { at: 0, value: null };
export async function ensureSettings(force = false) {
  if (!storageReady()) return null;
  if (!force && Date.now() - settingsCache.at < 15000) return settingsCache.value;
  try {
    const s = (await rpc('vinor_settings_get', {})) || {};
    applySettings(s);
    settingsCache = { at: Date.now(), value: s };
  } catch (e) {
    console.error('settings', e.message);
    settingsCache = { at: Date.now() - 10000, value: settingsCache.value };
  }
  return settingsCache.value;
}

/* ── Серверна перевірка кошика: ціни та наявність беруться ЛИШЕ з каталогу на сервері ── */
export function priceItems(items, lang) {
  if (!Array.isArray(items) || !items.length || items.length > 60) return { error: 'empty' };
  const picked = [];
  const seen = new Set();
  const INDEX = variantIndex();
  for (const it of items) {
    const v = INDEX[String(it?.id)];
    const qty = Number(it?.qty);
    if (!v || !Number.isInteger(qty) || qty < 1 || qty > 999 || seen.has(v.id)) return { error: 'invalid' };
    if (!isPurchasable(v)) return { error: 'changed' };
    seen.add(v.id);
    picked.push({ v, qty });
  }
  // Оптові ціни вмикаються автоматично від 20 л сумарно — рахує сервер, клієнтським цінам не довіряємо.
  const c = priceCart(picked);
  const out = c.items.map((i) => ({ id: i.v.id, sku: i.v.sku, name: `${i.v.productName[lang]}, ${i.v.label[lang]}`, price: i.unit, retail_price: i.retailUnit, wholesale: i.isWholesale, qty: i.qty, sum: i.sum }));
  return { items: out, total: c.total, retailTotal: c.retailTotal, saving: c.saving, liters: c.ml / 1000, wholesale: c.wholesale };
}

/* ── Portmone ── */
export const portmoneReady = () => !!(site.showPortmone && env.PORTMONE_PAYEE_ID && env.PORTMONE_LOGIN && env.PORTMONE_PASSWORD && env.PORTMONE_KEY);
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

/* ── OTP Bank / UPC eCommerce Connect ──
   Документація: https://docsecom.atlassian.net/wiki/spaces/DOCUK/pages/49644046
   Увімкнено лише коли задано ВСІ змінні середовища. UPC_MODE: test → ecg.test.upc.ua, live → secure.upc.ua. */
const pem = (v) => { let s = String(v || '').trim(); if (s && !s.includes('-----BEGIN')) { try { s = Buffer.from(s, 'base64').toString('utf8').trim(); } catch { s = ''; } } return s.replace(/\\n/g, '\n'); };
const UPC_HOST = { test: 'https://ecg.test.upc.ua', live: 'https://secure.upc.ua' };
export const upcMode = () => (UPC_HOST[env.UPC_MODE] ? env.UPC_MODE : '');
// Приватний ключ мерчанта з UPC_PRIVATE_KEY. Приймає PEM (також якщо переноси рядків зникли під час вставлення),
// PEM у base64 та «голий» base64 (DER). Якщо ключ не читається — оплата карткою вимикається, а в лог іде лише опис формату (не сам ключ).
let upcKeyCache;
export function upcKey() {
  if (upcKeyCache !== undefined) return upcKeyCache;
  const raw = String(env.UPC_PRIVATE_KEY || '').trim().replace(/\\n/g, '\n').replace(/^["']|["']$/g, '');
  const tries = [];
  const m = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/.exec(raw);
  const label = m ? m[1] : '';
  const wrap = (lbl, b64) => `-----BEGIN ${lbl}-----\n${b64.replace(/[^A-Za-z0-9+/=]/g, '').match(/.{1,64}/g)?.join('\n') || ''}\n-----END ${lbl}-----\n`;
  if (m && !/Proc-Type|DEK-Info/.test(m[2])) tries.push({ key: wrap(label, m[2]), format: 'pem' });
  if (m) tries.push({ key: raw, format: 'pem' });
  if (!m && raw) {
    const dec = Buffer.from(raw.replace(/\s/g, ''), 'base64');
    const inner = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/.exec(dec.toString('latin1'));
    if (inner) tries.push({ key: wrap(inner[1], inner[2]), format: 'pem' });
    tries.push({ key: dec, format: 'der', type: 'pkcs8' }, { key: dec, format: 'der', type: 'pkcs1' });
    if (/^[0-9a-fA-F\s]+$/.test(raw)) { const hx = Buffer.from(raw.replace(/\s/g, ''), 'hex'); tries.push({ key: hx, format: 'der', type: 'pkcs8' }, { key: hx, format: 'der', type: 'pkcs1' }); }
  }
  const pass = env.UPC_PRIVATE_KEY_PASS || undefined;
  for (const t of tries) { try { const k = crypto.createPrivateKey(pass ? { ...t, passphrase: pass } : t); if (k.asymmetricKeyType === 'rsa') return (upcKeyCache = k); } catch { /* наступний варіант */ } }
  if (raw) {
    // Діагностика формату без розкриття вмісту: лише тип структури.
    let kind = 'unknown';
    try {
      const body = (m ? m[2] : raw).replace(/\s/g, '');
      const hex = /^[0-9a-fA-F]+$/.test(body), b64 = /^[A-Za-z0-9+/]+=*$/.test(body);
      const der = hex ? Buffer.from(body, 'hex') : Buffer.from(body, 'base64');
      const has = (oidHex) => der.includes(Buffer.from(oidHex, 'hex'));
      let cert = false; try { new crypto.X509Certificate(der); cert = true; } catch { /* не сертифікат */ }
      kind = cert ? 'x509-certificate' : has('2a864886f70d01050d') || has('2a864886f70d01050c') || has('2a864886f70d010c01') ? (has('2a864886f70d010701') ? 'pkcs12-container' : 'encrypted-private-key') : has('2a864886f70d010701') ? 'pkcs12-container' : has('2a864886f70d010101') ? 'rsa-key-structure' : der[0] === 0x30 ? 'asn1-other' : 'not-asn1';
      kind += ` enc=${hex ? 'hex' : b64 ? 'base64' : 'mixed'} bytes=${der.length} pass=${pass ? 'set' : 'none'}`;
    } catch { /* лишаємо unknown */ }
    console.error(`upc key unreadable: label=${label || 'none'} length=${raw.length} lines=${raw.split('\n').length} kind=${kind}`);
  }
  return (upcKeyCache = null);
}
export const upcReady = () => !!(upcMode() && env.UPC_MERCHANT_ID && env.UPC_TERMINAL_ID && env.UPC_GATEWAY_CERT && upcKey());
export const UPC_CURRENCY = '980';
export const kopecks = (n) => String(Math.round(Number(n) * 100));
const upcAlgo = () => (['sha1', 'sha256', 'sha512'].includes(env.UPC_SIGN_ALGO) ? env.UPC_SIGN_ALGO : 'sha1');

// Підпис запиту: MerchantID;TerminalID;PurchaseTime;OrderID;Currency;TotalAmount;SD; → RSA → base64
export function upcSign(f) {
  const data = `${f.MerchantID};${f.TerminalID};${f.PurchaseTime};${f.OrderID};${f.Currency};${f.TotalAmount};${f.SD};`;
  return crypto.sign(upcAlgo(), Buffer.from(data, 'utf8'), upcKey()).toString('base64');
}
export function upcForm(order, lang) {
  const k = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Kyiv' }));
  const p = (n) => String(n).padStart(2, '0');
  const f = {
    Version: '1', MerchantID: env.UPC_MERCHANT_ID, TerminalID: env.UPC_TERMINAL_ID,
    TotalAmount: kopecks(order.total), Currency: UPC_CURRENCY, locale: lang === 'en' ? 'en' : 'uk',
    PurchaseTime: `${p(k.getFullYear() % 100)}${p(k.getMonth() + 1)}${p(k.getDate())}${p(k.getHours())}${p(k.getMinutes())}${p(k.getSeconds())}`,
    OrderID: `${order.number}-${order.payment_attempt}`, SD: order.token,
    PurchaseDesc: (lang === 'en' ? 'Payment for order ' : 'Оплата замовлення ') + order.number,
  };
  f.Signature = upcSign(f);
  return { action: `${UPC_HOST[upcMode()]}/go/pay`, fields: f };
}
// Перевірка підпису відповіді шлюзу сертифікатом UPC:
// MerchantID;TerminalID;PurchaseTime;OrderID[,Delay];XID;Currency[,AltCurrency];TotalAmount[,AltTotalAmount];SD;TranCode;ApprovalCode;
export function upcVerify(b) {
  const sig = String(b.Signature || '').replace(/ /g, '+');
  if (!sig) return false;
  let key, raw;
  try { key = crypto.createPublicKey(pem(env.UPC_GATEWAY_CERT)); raw = Buffer.from(sig, 'base64'); } catch { return false; }
  const g = (k) => String(b[k] ?? '');
  const opt = (base, extra) => (extra ? [base, `${base},${extra}`] : [base]);
  for (const o of opt(g('OrderID'), g('Delay'))) for (const c of opt(g('Currency'), g('AltCurrency'))) for (const a of opt(g('TotalAmount'), g('AltTotalAmount'))) {
    const data = Buffer.from(`${g('MerchantID')};${g('TerminalID')};${g('PurchaseTime')};${o};${g('XID')};${c};${a};${g('SD')};${g('TranCode')};${g('ApprovalCode')};`, 'utf8');
    for (const alg of ['sha1', 'sha256', 'sha512']) { try { if (crypto.verify(alg, data, key, raw)) return true; } catch { /* next */ } }
  }
  return false;
}
// Застосування підписаного результату транзакції до замовлення. Єдине місце, де замовлення стає оплаченим через UPC.
// Повертає { action: 'approve' | 'reverse', reason, order }.
export async function upcApply(b) {
  await ensureSettings();
  if (!upcReady()) return { action: 'reverse', reason: 'not configured' };
  if (!upcVerify(b)) return { action: 'reverse', reason: 'bad signature' };
  if (String(b.MerchantID) !== env.UPC_MERCHANT_ID || String(b.TerminalID) !== env.UPC_TERMINAL_ID) return { action: 'reverse', reason: 'merchant mismatch' };
  const m = /^(VN-\d{6}-\d{4})-(\d{1,3})$/.exec(String(b.OrderID || ''));
  if (!m) return { action: 'reverse', reason: 'unknown order' };
  const attempt = Number(m[2]);
  const order = await rpc('vinor_get_order_admin', { p_number: m[1] });
  if (!order || order.payment_method !== 'card' || providerOf(order) !== 'upc' || String(b.SD || '') !== order.token || attempt < 1 || attempt > order.payment_attempt) return { action: 'reverse', reason: 'unknown order' };
  const ok = String(b.TranCode) === '000';
  const xid = clean(b.XID, 80);
  if (!ok) {
    // Відмова: статус змінюємо лише для поточної спроби й лише якщо замовлення ще не оплачене.
    if (order.payment_status !== 'paid' && attempt === order.payment_attempt) {
      const st = String(b.TranCode) === '601' ? 'cancelled' : 'failed';
      const upd = await rpc('vinor_set_payment', { p_number: order.number, p_status: st, p_data: { provider: 'upc', tranCode: clean(b.TranCode, 8), xid, orderId: clean(b.OrderID, 24) } });
      return { action: 'approve', reason: 'declined', order: upd?.order || order };
    }
    return { action: 'approve', reason: 'declined', order };
  }
  if (String(b.Currency) !== UPC_CURRENCY) return { action: 'reverse', reason: 'currency mismatch', order };
  if (String(b.TotalAmount) !== kopecks(order.total)) return { action: 'reverse', reason: 'amount mismatch', order };
  if (b.AltTotalAmount || b.AltCurrency || (b.Delay && String(b.Delay) !== '0')) return { action: 'reverse', reason: 'unexpected parameters', order };
  if (!xid) return { action: 'reverse', reason: 'no xid', order };
  const data = { provider: 'upc', mode: upcMode(), xid, orderId: clean(b.OrderID, 24), approvalCode: clean(b.ApprovalCode, 12), rrn: clean(b.Rrn, 24), card: clean(b.ProxyPan, 24), purchaseTime: clean(b.PurchaseTime, 20), amount: clean(b.TotalAmount, 14) };
  // Атомарно в базі (рядок блокується): оплаченим замовлення стає рівно один раз.
  const upd = await rpc('vinor_set_payment', { p_number: order.number, p_status: 'paid', p_data: data });
  const now = upd?.order || order;
  if (upd?.became_paid) {
    // Сповіщення менеджеру та лист покупцеві з товарним чеком — рівно один раз, у момент, коли замовлення стало оплаченим.
    const mailed = await Promise.all([Promise.resolve(), sendOrderMail(now)]).then((r) => r[1]);
    await notifyManager(`✅ Оплачено замовлення ${order.number}: ${order.total} грн (OTP Bank / UPC${upcMode() === 'test' ? ', ТЕСТ' : ''})\nXID ${xid} · код ${data.approvalCode}${mailed ? '\nЧек надіслано покупцеві на e-mail' : ''}`);
    return { action: 'approve', reason: 'ok', order: now };
  }
  // Замовлення вже оплачене: те саме сповіщення повторно — підтверджуємо; інша транзакція — скасовуємо, щоб не списати двічі.
  if (now.payment_status === 'paid' && now.payment_data?.xid === xid) return { action: 'approve', reason: 'ok', order: now };
  return { action: 'reverse', reason: 'already paid', order: now };
}

/* ── Оплата карткою: провайдер. UPC має пріоритет, Portmone — якщо налаштовано лише його. ── */
/* ── Оплата карткою: два провайдери поруч. Покупець обирає під час оформлення; вибір зберігається в замовленні. ── */
// Оплату карткою можна тимчасово вимкнути в адмінці; платежі, що вже в дорозі, шлюз однаково підтвердить.
// NovaPay замінює OTP Bank / Portmone: щойно NovaPay налаштовано, нові оплати йдуть лише через нього.
// Платежі OTP, які покупці вже почали, шлюз однаково підтвердить (upcApply від цього списку не залежить).
export const cardProviders = () => (!paymentFlags().card ? [] : novapayReady() ? ['novapay'] : [upcReady() && 'upc', portmoneReady() && 'portmone'].filter(Boolean));
export const cardReady = () => cardProviders().length > 0;
export const PROVIDER_NAME = { novapay: 'NovaPay', upc: 'OTP Bank', portmone: 'Portmone' };
export const providerOf = (order) => order.payment_provider || (order.payment_method === 'card' ? 'portmone' : '');
// Дані для переходу на платіжну сторінку: NovaPay — готове посилання (url), OTP / Portmone — форма (action + fields).
export const payForm = async (order, lang, base) => (providerOf(order) === 'novapay' ? novapayPay(order, lang, base) : providerOf(order) === 'upc' ? upcForm(order, lang) : portmoneForm(order, lang, base));

/* ── Сповіщення менеджеру (Telegram) та лист покупцеві (Resend) — якщо налаштовано ── */
export async function notifyManager(text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return false;
  try {
    await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }) });
    return true;
  } catch { return false; }
}
// Листи: менеджеру — заявки з форм; покупцеві — підтвердження з товарним чеком (api/_receipt.js). Транспорт — api/_mail.js.
export { mailReady } from './_mail.js';
export const mailManager = (subject, text, replyTo) => sendMail({ to: env.MAIL_TO || env.SMTP_USER || 'vinor.trade@gmail.com', subject, text, replyTo });
export const token = () => crypto.randomBytes(18).toString('hex');
export function publicOrder(o) {
  return { number: o.number, items: o.items.map((i) => ({ name: i.name, qty: i.qty, sum: Number(i.sum) })), total: Number(o.total), payment: o.payment_method, paymentStatus: o.payment_status, canPay: o.payment_method === 'card' && o.payment_status !== 'paid' && cardProviders().includes(providerOf(o)) };
}
