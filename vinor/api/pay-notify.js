// Серверні сповіщення платіжних сервісів.
//   /api/pay-notify?p=np — постбек NovaPay (заголовок x-sign-v2). Тіло — лише сигнал: статус і сума звіряються запитом get-status.
//   /api/pay-notify      — сповіщення Portmone (розділ 8.5 документації); статус звіряється запитом result.
import crypto from 'node:crypto';
import { send, readBody, rpc, clean, ensureSettings, novapayReady, novapayApply, novapayVerify } from './_lib.js';
import { refreshPayment } from './order-status.js';

async function novapay(req, res) {
  // Сире тіло потрібне для перевірки підпису, тому читаємо потік самі.
  let raw = Buffer.alloc(0);
  try { const chunks = []; let size = 0; for await (const c of req) { size += c.length; if (size > 256 * 1024) throw new Error('too large'); chunks.push(c); } raw = Buffer.concat(chunks); } catch { /* тіло вже розібране платформою */ }
  let b = null;
  try { b = raw.length ? JSON.parse(raw.toString('utf8')) : req.body && typeof req.body === 'object' ? req.body : JSON.parse(String(req.body || '{}')); } catch { b = null; }
  res.setHeader('Cache-Control', 'no-store');
  if (!b || !novapayReady()) { res.statusCode = 200; return res.end('ok'); }
  try {
    await ensureSettings();
    if (raw.length && !novapayVerify(raw, req.headers['x-sign-v2'])) console.log('novapay postback: signature not verified, status will be checked with NovaPay directly');
    const ext = b.metadata?.order || b.external_id || b.payments?.[0]?.external_id || '';
    const m = /^(VN-\d{6}-\d{4})(?:-\d{1,3})?$/.exec(clean(ext, 40));
    const order = m ? await rpc('vinor_get_order_admin', { p_number: m[1] }) : null;
    if (order) await novapayApply(order, clean(b.id, 60));
    res.statusCode = 200; res.end('ok');
  } catch (e) {
    // Тимчасова помилка: відповідаємо 500, щоб NovaPay повторив сповіщення.
    console.error('novapay postback', e.message); res.statusCode = 500; res.end('error');
  }
}

export default async function handler(req, res) {
  if (new URL(req.url, 'http://x').searchParams.get('p') === 'np') return novapay(req, res);
  const reply = (code, reason) => send(res, 200, { errorCode: code, reason, responseId: crypto.randomBytes(12).toString('hex') });
  try {
    const b = await readBody(req);
    const shop = clean(b.shopOrderNumber || b.SHOPORDERNUMBER, 60);
    const number = shop.replace(/-\d+$/, '');
    const order = number ? await rpc('vinor_get_order_admin', { p_number: number }) : null;
    if (order) await refreshPayment(order);
    reply('0', 'OK');
  } catch (e) { console.error('pay-notify', e.message); reply('1', 'ERROR'); }
}
