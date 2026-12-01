// Оптовий комерційний запит: зберігається в базі та передається менеджеру.
import { send, readBody, clean, rpc, ipHash, notifyManager } from './_lib.js';
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { ok: false }, { Allow: 'POST' });
  let b;
  try { b = await readBody(req); } catch { return send(res, 413, { ok: false }); }
  if (b.website) return send(res, 200, { ok: true });
  const r = { lang: b.lang === 'en' ? 'en' : 'uk', company: clean(b.company, 160), name: clean(b.name, 120), phone: clean(b.phone, 32), email: clean(b.email, 160).toLowerCase(), country: clean(b.country, 80), product: clean(b.product, 120), volume: clean(b.volume, 80), quantity: clean(b.quantity, 80), comment: clean(b.comment, 2000), ip_hash: ipHash(req) };
  if (!r.company || !r.name || r.phone.replace(/\D/g, '').length < 10 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r.email)) return send(res, 400, { ok: false, code: 'validation' });
  try {
    const saved = await rpc('vinor_create_wholesale', { p_req: r });
    if (saved?.error === 'rate') return send(res, 429, { ok: false, code: 'server' });
    await notifyManager(`📦 Оптовий запит\n${r.company} — ${r.name}\n${r.phone} · ${r.email}\n${r.country}\n${r.product} · ${r.volume} · ${r.quantity}\n${r.comment}`);
    send(res, 200, { ok: true });
  } catch (e) { console.error('wholesale', e.message); send(res, e.code === 'storage' ? 503 : 500, { ok: false, code: e.code === 'storage' ? 'storage' : 'server' }); }
}
