// Офіційний курс НБУ. Кешується на CDN на годину; за недоступності API віддається помилка, а клієнт показує гривню.
import { send } from './_lib.js';
export default async function handler(req, res) {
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
