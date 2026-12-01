// Повернення покупця з платіжної сторінки Portmone (success_url / failure_url).
// Параметри з браузера НЕ вважаються доказом оплати: статус перевіряється запитом до Portmone.
import { rpc, clean } from './_lib.js';
import { refreshPayment } from './order-status.js';
export default async function handler(req, res) {
  const u = new URL(req.url, 'http://x');
  const n = clean(u.searchParams.get('n'), 40), k = clean(u.searchParams.get('k'), 80);
  const lang = u.searchParams.get('l') === 'en' ? 'en' : 'uk', hint = u.searchParams.get('r') === 'f' ? 'f' : 's';
  try { const order = await rpc('vinor_get_order', { p_number: n, p_token: k }); if (order) await refreshPayment(order, hint); } catch (e) { console.error('pay-return', e.message); }
  res.statusCode = 303;
  res.setHeader('Location', `${lang === 'en' ? '/en' : ''}/payment/result/?n=${encodeURIComponent(n)}&k=${encodeURIComponent(k)}`);
  res.setHeader('Cache-Control', 'no-store');
  res.end();
}
