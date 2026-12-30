// Публічні параметри магазину для сторінки оформлення + офіційний курс НБУ (?x=rates).
import { send, cardReady, cardProviders, storageReady, mailReady, ensureSettings, env } from './_lib.js';
import { paymentFlags } from '../src/settings.mjs';

// Курс НБУ. Кешується на CDN на годину; за недоступності API віддається помилка, а клієнт показує гривню.
async function rates(res) {
  try {
    const r = await fetch('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json', { signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error('nbu ' + r.status);
    const list = await r.json();
    const pick = (cc) => list.find((x) => x.cc === cc);
    const usd = pick('USD'), eur = pick('EUR');
    if (!usd?.rate || !eur?.rate) throw new Error('no rates');
    send(res, 200, { ok: true, USD: usd.rate, EUR: eur.rate, date: usd.exchangedate, source: 'bank.gov.ua' }, { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=43200' });
  } catch (e) {
    send(res, 502, { ok: false, code: 'rates' });
  }
}

export default async function handler(req, res) {
  if (new URL(req.url, 'http://x').searchParams.get('x') === 'rates') return rates(res);
  await ensureSettings();
  send(res, 200, { ok: true, card: cardReady() && storageReady(), providers: cardProviders(), wallets: env.UPC_WALLETS === '1' || paymentFlags().wallets, mail: mailReady(), np: !!env.NP_API_KEY, orders: storageReady() }, { 'Cache-Control': 'public, s-maxage=30' });
}
