// Заявка корпоративного / міжнародного клієнта (опт, партнерство, Private Label, експорт).
// Зберігається в базі, передається менеджеру в Telegram і листом на корпоративну пошту (якщо налаштовано поштовий сервіс).
import { send, readBody, clean, rpc, ipHash, notifyManager, mailManager } from './_lib.js';

const KINDS = { offer: 'Комерційна пропозиція', wholesale: 'Оптова закупівля', partner: 'Партнерство / дистрибуція', 'private-label': 'Private Label', export: 'Експортна поставка' };
const UNITS = { l: 'л', t: 'т' };

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { ok: false }, { Allow: 'POST' });
  let b;
  try { b = await readBody(req); } catch { return send(res, 413, { ok: false }); }
  // Захист від спаму: приховане поле-пастка та мінімальний час заповнення форми. Ботам відповідаємо «ок» і нічого не зберігаємо.
  if (b.website || (Number(b.elapsed) >= 0 && Number(b.elapsed) < 3)) return send(res, 200, { ok: true });
  const kind = KINDS[b.kind] ? b.kind : 'offer';
  const qty = clean(b.quantity, 40), unit = UNITS[b.unit] || '';
  const destination = clean(b.destination, 200), wishes = clean(b.comment, 1800);
  const r = {
    lang: b.lang === 'en' ? 'en' : 'uk', company: clean(b.company, 160), name: clean(b.name, 120), phone: clean(b.phone, 32), email: clean(b.email, 160).toLowerCase(),
    country: clean(b.country, 80), product: clean(b.product, 160), volume: clean(b.packaging ?? b.volume, 80), quantity: qty ? `${qty}${unit ? ' ' + unit : ''}` : '',
    comment: [`Тип запиту: ${KINDS[kind]}`, destination && `Місце доставки: ${destination}`, wishes].filter(Boolean).join('\n'), ip_hash: ipHash(req),
  };
  const bad = (field) => send(res, 400, { ok: false, code: 'validation', field });
  if (!r.company) return bad('company');
  if (!r.name) return bad('name');
  if (r.phone.replace(/\D/g, '').length < 9) return bad('phone');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r.email)) return bad('email');
  if (/https?:\/\/|www\./i.test(r.company + r.name)) return bad('company');
  try {
    const saved = await rpc('vinor_create_wholesale', { p_req: r });
    if (saved?.error === 'rate') return send(res, 429, { ok: false, code: 'rate' });
    const text = `${kind === 'export' ? '🌍' : '📦'} Заявка: ${KINDS[kind]}\nКомпанія: ${r.company}\nКраїна: ${r.country || '—'}\nКонтактна особа: ${r.name}\nТелефон / WhatsApp: ${r.phone}\nE-mail: ${r.email}\nПродукція: ${r.product || '—'}\nОбсяг: ${r.quantity || '—'}\nФасування: ${r.volume || '—'}\nМісце доставки: ${destination || '—'}\nПобажання: ${wishes || '—'}\nМова сайту: ${r.lang}`;
    await Promise.all([notifyManager(text), mailManager(`VINOR: ${KINDS[kind]} — ${r.company}`, text + '\n\nvinortrade.com', r.email)]);
    send(res, 200, { ok: true });
  } catch (e) { console.error('wholesale', e.message); send(res, e.code === 'storage' ? 503 : 500, { ok: false, code: e.code === 'storage' ? 'storage' : 'server' }); }
}
