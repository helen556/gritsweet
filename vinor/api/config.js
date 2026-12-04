import { send, cardReady, cardProvider, storageReady, env } from './_lib.js';
export default function handler(req, res) {
  send(res, 200, { ok: true, card: cardReady() && storageReady(), provider: cardProvider(), np: !!env.NP_API_KEY, orders: storageReady() }, { 'Cache-Control': 'public, s-maxage=60' });
}
