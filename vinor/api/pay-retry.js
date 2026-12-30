// Повторна оплата невдалого або незавершеного платежу: нова спроба з новим номером (OrderID / рахунок).
import { send, readBody, rpc, ensureSettings, clean, origin, cardProviders, providerOf, payForm } from './_lib.js';
import { refreshPayment } from './order-status.js';
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { ok: false }, { Allow: 'POST' });
  try {
    const b = await readBody(req);
    await ensureSettings();
    const n = clean(b.n, 40), k = clean(b.k, 80), lang = b.lang === 'en' ? 'en' : 'uk';
    let order = await rpc('vinor_get_order', { p_number: n, p_token: k });
    if (!order || order.payment_method !== 'card' || !cardProviders().includes(providerOf(order))) return send(res, 400, { ok: false });
    order = await refreshPayment(order);
    if (order.payment_status === 'paid') return send(res, 409, { ok: false, code: 'paid' });
    order = await rpc('vinor_new_attempt', { p_number: n, p_token: k });
    send(res, 200, { ok: true, pay: await payForm(order, lang, origin(req)) });
  } catch (e) { console.error('pay-retry', e.message); send(res, 500, { ok: false }); }
}
