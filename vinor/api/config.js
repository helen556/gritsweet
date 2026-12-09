import { send, cardReady, cardProviders, storageReady, mailReady, env } from './_lib.js';
export default function handler(req, res) {
  send(res, 200, { ok: true, card: cardReady() && storageReady(), providers: cardProviders(), wallets: env.UPC_WALLETS === '1', mail: mailReady(), np: !!env.NP_API_KEY, orders: storageReady() }, { 'Cache-Control': 'public, s-maxage=60' });
}
