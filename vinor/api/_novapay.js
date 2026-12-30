// NovaPay — інтернет-еквайринг. Документація: https://novapay.readme.io/reference (звірено з офіційним SDK NovaPay/novapay-php 3.0.1).
// Увімкнено лише коли задано NOVAPAY_MODE (test | live), NOVAPAY_MERCHANT_ID і NOVAPAY_PRIVATE_KEY (приватний ключ мерчанта — лише у Vercel).
// Запити підписуються RSA-SHA256 по тілу (заголовок x-sign). Оплаченим замовлення стає ТІЛЬКИ за відповіддю get-status від NovaPay:
// постбек і повернення покупця — лише сигнал перевірити статус, тож підроблене сповіщення нічого не змінить.
import crypto from 'node:crypto';
import { rpc, clean, notifyManager, sendOrderMail } from './_lib.js';

const env = process.env;

const HOST = { test: 'https://api-qecom.novapay.ua', live: 'https://api-ecom.novapay.ua' };
// Публічні ключі NovaPay для перевірки постбеків (сторінка «Автентифікація» документації). Можна замінити змінною NOVAPAY_PUBLIC_KEY.
const NP_PUB = {
  test: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAw1FeLVQlCYMnxVMPwhHAAYik6KGfYz0GJW0SP4dBs6XQ2Ap2kP0X3K5WtJNnPehiWf7jJz9XH2Xh/17t37kZKXGEdWYtPUAWQItLGSIwmPMau+YBFFvLD8OReFhFXc6sjReSPJSFV8KDtOP7By9u+KxYqZTVqPxCeYXHOzT7vtDJBJDLbe0pJ3B3wRihMEuHP54X4zqEAi/vbqArhHDDO07FZpQ3PA/Fkgj8jMTUxU3LxmIIkNIuLz+Ze/PxL88qvRkRoHd73agYSs5bVdCgurGUs2hGFQap4KiyR0TRtaJujM715y1gjVFN7Khkkol/dJaHRqxUaZv3dlL+RMXG/wIDAQAB',
  live: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAtJjoMALd2ywDYK0BCUVS8hTgkSS6InosHMLe9SC6DLV20ouJggZvBt42X0VlqqN+PvE9xEMnIUW6FDC06D+8CkfZuYBkt7mFDykeZXhhfWEj94LaoWCc1EvotgZ2y9KxjCNsefRTloctNB5F63dxTLReatz/dhuSxxPIuuZQYdLBXbfUkxSE4XKb5rREiqBdCpfj1mZ3AliYy9GsmA11u+n8x2ocCBed6P4WdBnpRuctRU6ed1s7IZu6e1slIlNeyAb7XCEanfK3PisTZcvvXvN6stL3XuICuOpfVAtyGzzIq2J1h2Ha2ydJY2l1MmmvzyNu/PPZF5WzQ0k08PJUrwIDAQAB',
};

export const novapayMode = () => (HOST[env.NOVAPAY_MODE] ? env.NOVAPAY_MODE : '');

// Приватний ключ мерчанта: PEM (також якщо переноси рядків зникли під час вставлення), PEM у base64 або «голий» base64 (DER).
// Якщо ключ не читається — NovaPay вимикається, у лог іде лише опис формату, не сам ключ.
let keyCache;
function privateKey() {
  if (keyCache !== undefined) return keyCache;
  const raw = String(env.NOVAPAY_PRIVATE_KEY || '').trim().replace(/\\n/g, '\n').replace(/^["']|["']$/g, '');
  const re = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/;
  const wrap = (lbl, b64) => `-----BEGIN ${lbl}-----\n${b64.replace(/[^A-Za-z0-9+/=]/g, '').match(/.{1,64}/g)?.join('\n') || ''}\n-----END ${lbl}-----\n`;
  const tries = [];
  const m = re.exec(raw);
  if (m) tries.push({ key: wrap(m[1], m[2]), format: 'pem' }, { key: raw, format: 'pem' });
  else if (raw) {
    const dec = Buffer.from(raw.replace(/\s/g, ''), 'base64');
    const inner = re.exec(dec.toString('latin1'));
    if (inner) tries.push({ key: wrap(inner[1], inner[2]), format: 'pem' });
    tries.push({ key: dec, format: 'der', type: 'pkcs8' }, { key: dec, format: 'der', type: 'pkcs1' });
  }
  for (const t of tries) { try { const k = crypto.createPrivateKey(t); if (k.asymmetricKeyType === 'rsa') return (keyCache = k); } catch { /* наступний варіант */ } }
  if (raw) console.error(`novapay key unreadable: label=${m ? m[1] : 'none'} length=${raw.length} lines=${raw.split('\n').length}`);
  return (keyCache = null);
}
export const novapayReady = () => !!(novapayMode() && env.NOVAPAY_MERCHANT_ID && privateKey());

const algo = () => (['sha1', 'sha256'].includes(env.NOVAPAY_SIGN_ALGO) ? env.NOVAPAY_SIGN_ALGO : 'sha256');
async function call(path, body) {
  const json = JSON.stringify({ merchant_id: env.NOVAPAY_MERCHANT_ID, ...body });
  // Підписується й надсилається той самий рядок байт у байт.
  const r = await fetch(HOST[novapayMode()] + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-sign': crypto.sign(algo(), Buffer.from(json, 'utf8'), privateKey()).toString('base64') },
    body: json, signal: AbortSignal.timeout(20000),
  });
  const text = await r.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch { /* не JSON */ }
  if (!r.ok) { const e = new Error(`novapay ${path} ${r.status}: ${text.slice(0, 300)}`); e.code = 'novapay'; e.status = r.status; throw e; }
  return data;
}

// Телефон покупця у форматі, якого вимагає NovaPay: + і код країни.
const phone = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 10 && d[0] === '0') d = '38' + d; return '+' + d; };

// Нова платіжна сесія для поточної спроби оплати. Повертає адресу платіжної сторінки NovaPay.
export async function novapayPay(order, lang, base) {
  const c = order.customer || {};
  const back = (r) => `${base}/api/pay-return?n=${encodeURIComponent(order.number)}&k=${encodeURIComponent(order.token)}&l=${lang}&r=${r}`;
  const session = await call('/v1/session', {
    client_first_name: clean(c.firstName, 60) || undefined, client_last_name: clean(c.lastName, 60) || undefined,
    client_phone: phone(c.phone), client_email: c.email || undefined,
    metadata: { order: order.number, attempt: order.payment_attempt },
    callback_url: `${base}/api/pay-notify?p=np`, success_url: back('s'), fail_url: back('f'),
  });
  if (!session?.id) throw Object.assign(new Error('novapay: no session id'), { code: 'novapay' });
  const total = Number(order.total);
  const pay = await call('/v1/payment', {
    session_id: session.id, amount: total, external_id: `${order.number}-${order.payment_attempt}`,
    products: [{ description: (lang === 'en' ? 'Order ' : 'Замовлення ') + order.number, count: 1, price: total }],
  });
  if (!pay?.url) throw Object.assign(new Error('novapay: no payment url'), { code: 'novapay' });
  // Запамʼятовуємо сесію поточної спроби (замовлення лишається «очікує оплати»).
  await rpc('vinor_set_payment', { p_number: order.number, p_status: 'pending', p_data: { provider: 'novapay', mode: novapayMode(), sessionId: session.id, attempt: order.payment_attempt } });
  return { url: pay.url };
}

// Перевірка підпису постбека (заголовок x-sign-v2, RSA-SHA256 по сирому тілу). Додатковий захист: рішення однаково ухвалюється за get-status.
export function novapayVerify(raw, sign) {
  try {
    const pem = env.NOVAPAY_PUBLIC_KEY ? String(env.NOVAPAY_PUBLIC_KEY).replace(/\\n/g, '\n') : `-----BEGIN PUBLIC KEY-----\n${NP_PUB[novapayMode()].match(/.{1,64}/g).join('\n')}\n-----END PUBLIC KEY-----\n`;
    return crypto.verify('sha256', raw, crypto.createPublicKey(pem), Buffer.from(String(sign || ''), 'base64'));
  } catch { return false; }
}

// Звірка сесії з NovaPay і застосування результату до замовлення. Єдине місце, де замовлення стає оплаченим через NovaPay.
// sessionId може прийти з постбека (ненадійне джерело) — тому належність сесії замовленню і суму підтверджує сама відповідь NovaPay.
export async function novapayApply(order, sessionId, hint) {
  if (!novapayReady() || !order || order.payment_method !== 'card' || order.payment_provider !== 'novapay') return order;
  const current = order.payment_data?.sessionId;
  const sid = clean(sessionId || current, 60);
  if (!/^[0-9a-f-]{20,60}$/i.test(sid)) return order;
  const st = await call('/v1/get-status', { session_id: sid });
  const ops = Array.isArray(st?.operations) ? st.operations : [];
  const mine = st?.metadata?.order === order.number || ops.some((o) => String(o.external_id || '').replace(/-\d+$/, '') === order.number);
  if (!st || st.id !== sid || !mine) { console.log('novapay: session does not belong to order', order.number); return order; }
  const status = String(st.status || '');
  if (status === 'paid' || status === 'hold_confirmed') {
    if (Math.abs(Number(st.amount) - Number(order.total)) > 0.005) {
      await notifyManager(`⚠️ NovaPay: сума платежу ${st.amount} грн не збігається із замовленням ${order.number} (${order.total} грн). Замовлення НЕ позначено оплаченим — перевірте в кабінеті NovaPay.`);
      return order;
    }
    const data = { provider: 'novapay', mode: novapayMode(), sessionId: sid, approvalCode: clean(st.approval_code, 24), card: clean(st.pan, 24), cardType: clean(st.card_type, 16), paytype: clean(st.paytype, 16), rrn: clean(st.rrn, 24), amount: clean(st.amount, 14) };
    // Атомарно в базі: оплаченим замовлення стає рівно один раз.
    const upd = await rpc('vinor_set_payment', { p_number: order.number, p_status: 'paid', p_data: data });
    const now = upd?.order || order;
    if (upd?.became_paid) {
      const mailed = await sendOrderMail(now);
      await notifyManager(`✅ Оплачено замовлення ${order.number}: ${order.total} грн (NovaPay${novapayMode() === 'test' ? ', ТЕСТ' : ''})\nСесія ${sid}${data.approvalCode ? ` · код ${data.approvalCode}` : ''}${mailed ? '\nЧек надіслано покупцеві на e-mail' : ''}`);
    } else if (now.payment_status === 'paid' && now.payment_data?.sessionId && now.payment_data.sessionId !== sid) {
      // Замовлення вже оплачене іншою сесією: другий платіж повертаємо покупцеві, щоб не списати двічі.
      let voided = false; try { await call('/v1/void', { session_id: sid }); voided = true; } catch (e) { console.error('novapay void', e.message); }
      await notifyManager(`⚠️ NovaPay: повторна оплата замовлення ${order.number} (сесія ${sid}). ${voided ? 'Другий платіж автоматично повернуто покупцеві.' : 'Автоматичне повернення НЕ вдалося — поверніть другий платіж у кабінеті NovaPay.'}`);
    }
    return now;
  }
  // Відмова чи завершення без оплати — лише для сесії поточної спроби й лише якщо замовлення ще не оплачене.
  if (sid !== current || order.payment_status === 'paid') return order;
  let next = status === 'failed' ? 'failed' : status === 'expired' || status === 'voided' ? 'cancelled' : 'pending';
  if (next === 'pending' && (hint === 'f' || order.payment_status === 'cancelled')) next = 'cancelled';
  if (next === order.payment_status) return order;
  const upd = await rpc('vinor_set_payment', { p_number: order.number, p_status: next, p_data: { ...order.payment_data, lastStatus: status } });
  return upd?.order || order;
}
