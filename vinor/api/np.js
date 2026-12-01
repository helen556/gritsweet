// Підказки «Нової пошти»: населені пункти, відділення, поштомати. Працює лише з ключем NP_API_KEY.
import { send, env, clean } from './_lib.js';
async function np(modelName, calledMethod, methodProperties) {
  const r = await fetch('https://api.novaposhta.ua/v2.0/json/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apiKey: env.NP_API_KEY, modelName, calledMethod, methodProperties }), signal: AbortSignal.timeout(6000) });
  const j = await r.json();
  return j.success ? j.data : [];
}
export default async function handler(req, res) {
  if (!env.NP_API_KEY) return send(res, 503, { ok: false, items: [] });
  const u = new URL(req.url, 'http://x');
  const type = u.searchParams.get('type'), q = clean(u.searchParams.get('q'), 80);
  try {
    if (type === 'city') {
      if (q.length < 2) return send(res, 200, { ok: true, items: [] });
      const d = await np('AddressGeneral', 'searchSettlements', { CityName: q, Limit: '12', Page: '1' });
      const items = (d[0]?.Addresses || []).filter((a) => a.DeliveryCity).map((a) => ({ name: a.Present, ref: a.DeliveryCity }));
      return send(res, 200, { ok: true, items }, { 'Cache-Control': 'public, s-maxage=3600' });
    }
    if (type === 'branch' || type === 'locker') {
      const city = clean(u.searchParams.get('city'), 40);
      if (!/^[0-9a-f-]{36}$/i.test(city)) return send(res, 200, { ok: true, items: [] });
      const d = await np('AddressGeneral', 'getWarehouses', { CityRef: city, FindByString: q, Limit: '40', Page: '1' });
      const isLocker = (w) => /поштомат/i.test(w.CategoryOfWarehouse || '') || /Postomat/i.test(w.CategoryOfWarehouse || '');
      const items = d.filter((w) => (type === 'locker') === isLocker(w)).slice(0, 20).map((w) => ({ name: w.Description, ref: w.Ref }));
      return send(res, 200, { ok: true, items }, { 'Cache-Control': 'public, s-maxage=600' });
    }
    send(res, 400, { ok: false, items: [] });
  } catch { send(res, 200, { ok: true, items: [] }); }
}
