// Створення замовлення. Ціни, наявність і сума перевіряються на сервері; замовлення зберігається в базі.
import { send, readBody, clean, rpc, ensureSettings, priceItems, token, ipHash, origin, cardProviders, PROVIDER_NAME, payForm, notifyManager, sendOrderMail } from './_lib.js';

const DELIVERY = { np_branch: 'Нова пошта — відділення', np_locker: 'Нова пошта — поштомат', np_courier: 'Нова пошта — кур’єр', other: 'Інший спосіб (погодити)' };

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { ok: false, code: 'method' }, { Allow: 'POST' });
  let b;
  try { b = await readBody(req); } catch { return send(res, 413, { ok: false, code: 'validation' }); }
  if (b.website) return send(res, 200, { ok: true, number: 'VN-000000-0000', token: 'x', total: 0 }); // бот потрапив у пастку
  const lang = b.lang === 'en' ? 'en' : 'uk';
  await ensureSettings();
  const priced = priceItems(b.items, lang);
  if (priced.error) return send(res, priced.error === 'changed' ? 409 : 400, { ok: false, code: priced.error === 'changed' ? 'changed' : 'validation' });
  if (Math.abs(Number(b.clientTotal) - priced.total) > 0.005) return send(res, 409, { ok: false, code: 'changed' });

  const c = b.customer || {}, d = b.delivery || {};
  const customer = { type: c.type === 'company' ? 'company' : 'person', firstName: clean(c.firstName, 80), lastName: clean(c.lastName, 80), phone: clean(c.phone, 32), email: clean(c.email, 160).toLowerCase(), company: clean(c.company, 160), companyCode: clean(c.companyCode, 12) };
  const delivery = { method: DELIVERY[d.method] ? d.method : '', city: clean(d.city, 160), point: clean(d.point, 240) };
  const bad = (m) => send(res, 400, { ok: false, code: 'validation', message: m });
  if (!customer.firstName || !customer.lastName) return bad('name');
  if (customer.phone.replace(/\D/g, '').length < 10) return bad('phone');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(customer.email)) return bad('email');
  if (customer.type === 'company' && (!customer.company || !/^\d{8,10}$/.test(customer.companyCode))) return bad('company');
  if (!delivery.method || !delivery.city || !delivery.point) return bad('delivery');
  if (b.agree !== true) return bad('agree');
  let payment = b.payment === 'card' ? 'card' : 'invoice';
  const ready = cardProviders();
  if (payment === 'card' && (!ready.length || customer.type === 'company')) payment = 'invoice';
  const provider = payment === 'card' ? (ready.includes(b.provider) ? b.provider : ready[0]) : null;

  try {
    const order = await rpc('vinor_create_order', { p_order: { token: token(), lang, customer, delivery, payment_method: payment, payment_provider: provider, items: priced.items, subtotal: priced.retailTotal, delivery_cost: null, discount: priced.saving, total: priced.total, comment: clean(b.comment, 1000), ip_hash: ipHash(req) } });
    if (order?.error === 'rate') return send(res, 429, { ok: false, code: 'server' });
    const lines = priced.items.map((i) => `• ${i.name} × ${i.qty} = ${i.sum} грн`).join('\n') + (priced.wholesale ? `\nОптові ціни (від 20 л): так · обсяг ${priced.liters} л · економія ${priced.saving} грн` : `\nОбсяг: ${priced.liters} л · роздрібні ціни`);
    await Promise.all([
      notifyManager(`🛒 Нове замовлення ${order.number}\n${customer.firstName} ${customer.lastName}${customer.company ? ` (${customer.company}, ${customer.companyCode})` : ''}\n${customer.phone} · ${customer.email}\n${DELIVERY[delivery.method]}: ${delivery.city}, ${delivery.point}\nОплата: ${payment === 'card' ? `карткою онлайн через ${PROVIDER_NAME[provider]} (очікує оплати)` : 'за рахунком'}\n${lines}\nРазом: ${priced.total} грн${b.comment ? `\nКоментар: ${clean(b.comment, 500)}` : ''}`),
      // Оплата за рахунком: підтвердження замовлення одразу. Оплата карткою: лист із товарним чеком іде після підтвердження платежу.
      payment === 'card' ? null : sendOrderMail(order),
    ]);
    const out = { ok: true, number: order.number, token: order.token, total: priced.total };
    // Якщо платіжний сервіс тимчасово не відповів, замовлення вже збережене: покупець потрапить на сторінку результату з кнопкою «Оплатити ще раз».
    if (payment === 'card') { try { out.pay = await payForm(order, lang, origin(req)); } catch (e) { console.error('order pay', e.message); out.payLater = true; } }
    send(res, 200, out);
  } catch (e) {
    console.error('order', e.message);
    send(res, e.code === 'storage' ? 503 : 500, { ok: false, code: e.code === 'storage' ? 'storage' : 'server' });
  }
}
