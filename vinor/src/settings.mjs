// НАЛАШТУВАННЯ З АДМІНКИ (/admin/). Значення зберігаються в базі (vinor_config → settings) і накладаються
// на дані з коду: src/catalog.mjs (ціни, наявність, показ), src/site.mjs (контакти, аналітика), src/commerce.mjs (експортні ціни).
// Те саме накладання виконують і збірка сайту (build.mjs), і серверні функції (api/), тому сторінки, кошик і перевірка цін збігаються.
import { site } from './site.mjs';
import { products } from './catalog.mjs';
import { exportOffers } from './commerce.mjs';

const pick = (v) => ({ price: typeof v.price === 'number' ? v.price : null, wholesale: typeof v.wholesale === 'number' ? v.wholesale : null, available: !!v.available, published: !!v.published });
const expKey = (o, i) => `${o.id}:${i}`;

// Значення з коду — до будь-яких змін з адмінки. До них сайт повертається, якщо налаштування очистити.
export const BASE = {
  variants: Object.fromEntries(products.flatMap((p) => p.variants.map((v) => [v.id, pick(v)]))),
  contacts: { phone: site.phone, phone2: site.phone2, email: site.email, showInstagram: !!site.showInstagram, instagram: site.instagram, hoursUk: site.hours?.uk || '', hoursEn: site.hours?.en || '' },
  analytics: { ...site.analytics },
  exportPrices: Object.fromEntries(exportOffers.flatMap((o) => o.destinations.map((d, i) => [expKey(o, i), d.price]))),
  payments: { card: true, wallets: false },
};

const flags = { ...BASE.payments };
export const paymentFlags = () => flags;

const digits = (s) => String(s || '').replace(/\D/g, '');
// Телефон зберігається у єдиному вигляді: +38 (0XX) XXX-XX-XX.
export function formatPhone(input) {
  let d = digits(input);
  if (d.length === 10 && d[0] === '0') d = '38' + d;
  if (d.length !== 12 || !d.startsWith('380')) return null;
  return { text: `+38 (${d.slice(2, 5)}) ${d.slice(5, 8)}-${d.slice(8, 10)}-${d.slice(10, 12)}`, href: '+' + d };
}
const igName = (url) => '@' + String(url).replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop();

export function applySettings(s = {}) {
  for (const p of products) for (const v of p.variants) {
    const o = { ...BASE.variants[v.id], ...(s.variants?.[v.id] || {}) };
    v.price = typeof o.price === 'number' && o.price > 0 ? o.price : null;
    v.wholesale = v.price !== null && typeof o.wholesale === 'number' && o.wholesale > 0 ? o.wholesale : null;
    v.available = !!o.available; v.published = !!o.published;
  }
  const c = { ...BASE.contacts, ...(s.contacts || {}) };
  const p1 = formatPhone(c.phone) || formatPhone(BASE.contacts.phone), p2 = formatPhone(c.phone2) || formatPhone(BASE.contacts.phone2);
  site.phone = p1.text; site.phoneHref = p1.href; site.phone2 = p2.text; site.phone2Href = p2.href;
  site.email = c.email || BASE.contacts.email;
  site.showInstagram = !!c.showInstagram; site.instagram = c.instagram || BASE.contacts.instagram; site.instagramName = igName(site.instagram);
  site.hours = c.hoursUk || c.hoursEn ? { uk: c.hoursUk || c.hoursEn, en: c.hoursEn || c.hoursUk } : null;
  Object.assign(site.analytics, BASE.analytics, s.analytics || {});
  for (const o of exportOffers) o.destinations.forEach((d, i) => { const n = s.exportPrices?.[expKey(o, i)]; d.price = typeof n === 'number' && n > 0 ? n : BASE.exportPrices[expKey(o, i)]; });
  Object.assign(flags, BASE.payments, s.payments || {});
  return s;
}

// Поточні значення для форми адмінки (після applySettings).
export function effectiveSettings() {
  return {
    products: products.map((p) => ({ id: p.id, name: p.name.uk, variants: p.variants.map((v) => ({ id: v.id, label: v.label.uk, sku: v.sku, volMl: v.volMl, ...pick(v), base: BASE.variants[v.id] })) })),
    contacts: { phone: site.phone, phone2: site.phone2, email: site.email, showInstagram: site.showInstagram, instagram: site.instagram, hoursUk: site.hours?.uk || '', hoursEn: site.hours?.en || '' },
    analytics: { ...site.analytics },
    exportOffers: exportOffers.map((o) => ({ id: o.id, name: o.product.uk, unit: o.unitShort, destinations: o.destinations.map((d, i) => ({ key: expKey(o, i), country: d.country.uk, price: d.price })) })),
    payments: { ...flags },
  };
}

// Перевірка та очищення даних, які прийшли з форми адмінки. Повертає { settings } або { error: 'текст для адміністратора' }.
export function sanitizeSettings(input) {
  const inp = input && typeof input === 'object' ? input : {};
  const out = { variants: {}, contacts: {}, analytics: {}, exportPrices: {}, payments: {} };
  const money = (x) => { if (x === null || x === '' || x === undefined) return null; const n = Math.round(Number(String(x).replace(',', '.')) * 100) / 100; return Number.isFinite(n) ? n : NaN; };
  for (const p of products) {
    let shown = 0;
    for (const v of p.variants) {
      const name = `«${p.name.uk}, ${v.label.uk}»`;
      const src = { ...BASE.variants[v.id], ...(inp.variants?.[v.id] || {}) };
      const price = money(src.price), ws = money(src.wholesale);
      if (Number.isNaN(price) || (price !== null && (price <= 0 || price > 1000000))) return { error: `Некоректна роздрібна ціна: ${name}.` };
      if (Number.isNaN(ws) || (ws !== null && (ws <= 0 || ws > 1000000))) return { error: `Некоректна оптова ціна: ${name}.` };
      if (ws !== null && price === null) return { error: `Оптова ціна без роздрібної: ${name}. Вкажіть роздрібну ціну або приберіть оптову.` };
      if (ws !== null && ws > price) return { error: `Оптова ціна більша за роздрібну: ${name}.` };
      out.variants[v.id] = { price, wholesale: ws, available: !!src.available, published: !!src.published };
      if (src.published) shown++;
    }
    if (!shown) return { error: `У товару «${p.name.uk}» має лишитися хоча б один показаний об’єм.` };
  }
  const c = { ...BASE.contacts, ...(inp.contacts || {}) };
  const p1 = formatPhone(c.phone), p2 = formatPhone(c.phone2);
  if (!p1 || !p2) return { error: 'Телефон має бути українським номером із 12 цифр, наприклад +38 (095) 021-34-53.' };
  const email = String(c.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) return { error: 'Некоректний e-mail у контактах.' };
  const ig = String(c.instagram || '').trim();
  if (!/^https:\/\/(www\.)?instagram\.com\/[A-Za-z0-9._]{1,40}\/?$/.test(ig)) return { error: 'Посилання на Instagram має виглядати так: https://www.instagram.com/назва_сторінки' };
  const txt = (x) => String(x || '').replace(/[<>\u0000-\u001f]/g, ' ').trim().slice(0, 120);
  out.contacts = { phone: p1.text, phone2: p2.text, email, showInstagram: !!c.showInstagram, instagram: ig.replace(/\/$/, ''), hoursUk: txt(c.hoursUk), hoursEn: txt(c.hoursEn) };
  const a = { ...BASE.analytics, ...(inp.analytics || {}) };
  const id = (x) => String(x || '').trim();
  const rules = { ga4: [/^G-[A-Z0-9]{4,20}$/, 'Google Analytics 4 (вигляд G-XXXXXXXXXX)'], metaPixel: [/^\d{5,20}$/, 'Meta Pixel (лише цифри)'], tiktokPixel: [/^[A-Z0-9]{10,30}$/, 'TikTok Pixel (великі літери й цифри)'], gsc: [/^[A-Za-z0-9_-]{20,100}$/, 'Google Search Console (код підтвердження)'] };
  for (const [k, [re, label]] of Object.entries(rules)) { const val = id(a[k]); if (val && !re.test(val)) return { error: `Некоректний ідентифікатор: ${label}.` }; out.analytics[k] = val; }
  for (const [k, base] of Object.entries(BASE.exportPrices)) {
    const n = money(inp.exportPrices?.[k] ?? base);
    if (n === null || Number.isNaN(n) || n <= 0 || n > 1000000) return { error: 'Некоректна експортна ціна.' };
    out.exportPrices[k] = n;
  }
  const pay = { ...BASE.payments, ...(inp.payments || {}) };
  out.payments = { card: !!pay.card, wallets: !!pay.wallets };
  return { settings: out };
}
