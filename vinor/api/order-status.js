// Статус замовлення для сторінок результату. Portmone: статус звіряється запитом на сервері.
// UPC: статус змінює лише підписане сповіщення шлюзу (api/upc-notify), тут він тільки читається.
import { send, rpc, ensureSettings, novapayApply, clean, publicOrder, providerOf, portmoneReady, portmoneStatus, notifyManager, sendOrderMail } from './_lib.js';
export async function refreshPayment(order, hint) {
  if (order.payment_method === 'card' && providerOf(order) === 'novapay') return order.payment_status === 'paid' ? order : novapayApply(order, null, hint);
  if (order.payment_method !== 'card' || order.payment_status === 'paid' || providerOf(order) !== 'portmone' || !portmoneReady()) return order;
  const st = await portmoneStatus(order);
  let next = st.status;
  if (next === 'pending' && hint === 'f') next = 'cancelled';
  if (next === 'pending' && order.payment_status === 'cancelled') next = 'cancelled';
  if (next === order.payment_status) return order;
  const upd = await rpc('vinor_set_payment', { p_number: order.number, p_status: next, p_data: st.data });
  if (upd?.became_paid) await Promise.all([notifyManager(`✅ Оплачено замовлення ${order.number}: ${order.total} грн (Portmone)`), sendOrderMail(upd.order || order)]);
  return upd?.order || order;
}
export default async function handler(req, res) {
  const u = new URL(req.url, 'http://x');
  const n = clean(u.searchParams.get('n'), 40), k = clean(u.searchParams.get('k'), 80);
  if (!n || !k) return send(res, 400, { ok: false });
  try {
    await ensureSettings();
    let order = await rpc('vinor_get_order', { p_number: n, p_token: k });
    if (!order) return send(res, 404, { ok: false });
    try { order = await refreshPayment(order); } catch (e) { console.error('status', e.message); }
    send(res, 200, { ok: true, order: publicOrder(order) });
  } catch (e) { send(res, e.code === 'storage' ? 503 : 500, { ok: false, code: 'server' }); }
}
