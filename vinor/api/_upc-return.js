// Повернення покупця з платіжної сторінки UPC (SUCCESS_URL / FAILURE_URL).
// Сам факт повернення НЕ є доказом оплати: оплаченим замовлення стає лише за підписаним шлюзом результатом.
import { readBody, rpc, clean, upcReady, upcApply } from './_lib.js';
export async function upcReturn(req, res, failed) {
  let n = '', k = '', lang = 'uk';
  try {
    const q = Object.fromEntries(new URL(req.url, 'http://x').searchParams);
    const b = { ...q, ...(req.method === 'POST' ? await readBody(req) : {}) };
    const m = /^(VN-\d{6}-\d{4})-\d{1,3}$/.exec(clean(b.OrderID, 24));
    n = m ? m[1] : ''; k = clean(b.SD, 80);
    if (n && k && upcReady()) {
      if (b.Signature) await upcApply(b);
      const order = await rpc('vinor_get_order', { p_number: n, p_token: k });
      if (order) {
        lang = order.lang === 'en' ? 'en' : 'uk';
        // Покупець повернувся з відмовою, а підписаного результату ще немає — показуємо «не завершено», не «оплачено».
        if (failed && order.payment_method === 'card' && order.payment_provider === 'upc' && order.payment_status === 'pending') await rpc('vinor_set_payment', { p_number: n, p_status: 'cancelled', p_data: null });
      } else { n = ''; k = ''; }
    }
  } catch (e) { console.error('upc-return', e.message); }
  res.statusCode = 303;
  res.setHeader('Location', `${lang === 'en' ? '/en' : ''}/payment/result/${n && k ? `?n=${encodeURIComponent(n)}&k=${encodeURIComponent(k)}` : ''}`);
  res.setHeader('Cache-Control', 'no-store');
  res.end();
}
