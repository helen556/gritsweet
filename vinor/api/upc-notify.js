// NOTIFY_URL: серверне сповіщення UPC eCommerce Connect про результат транзакції (POST, form-urlencoded).
// Перевіряються підпис, MerchantID/TerminalID, номер замовлення, сума й валюта. Відповідь — «Параметр = Значення».
// approve — шлюз завершує транзакцію; reverse — шлюз скасовує її (код 503), гроші не списуються.
import { readBody, upcApply } from './_lib.js';
export default async function handler(req, res) {
  let b = {}, r;
  if (req.method !== 'POST') { res.statusCode = 405; res.setHeader('Allow', 'POST'); return res.end(); }
  try { b = await readBody(req); r = await upcApply(b); }
  catch (e) { console.error('upc-notify', e.message); r = { action: 'reverse', reason: 'temporary error' }; }
  if (r.action !== 'approve' || r.reason !== 'ok') console.log('upc-notify', String(b.OrderID || '').slice(0, 24), String(b.TranCode || '').slice(0, 8), r.action, r.reason);
  const v = (k) => String(b[k] ?? '').replace(/[\r\n]/g, ' ').slice(0, 120);
  const lines = ['MerchantID', 'TerminalID', 'OrderID', 'Currency', 'TotalAmount', 'XID', 'PurchaseTime'].map((k) => `${k} = ${v(k)}`);
  lines.push(`Response.action= ${r.action}`, `Response.reason= ${r.reason}`, 'Response.forwardUrl= ');
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(lines.join('\n') + '\n');
}
