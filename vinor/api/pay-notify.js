// Серверне сповіщення Portmone (JSON notification, розділ 8.5 документації).
// Тіло сповіщення використовується лише як сигнал: статус і сума перевіряються запитом result.
import crypto from 'node:crypto';
import { send, readBody, rpc, clean } from './_lib.js';
import { refreshPayment } from './order-status.js';
export default async function handler(req, res) {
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
