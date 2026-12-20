// netlify/functions/rates.js
// Live BestChange XML feed via ChangeNOW. Almost all coins <-> USDT (TRC20).
// Public URL after redirect: https://swapx.pro/rates.xml
const API = 'https://api.changenow.io/v2';
const headers = { 'x-changenow-api-key': process.env.CHANGENOW_API_KEY, 'Content-Type': 'application/json' };
const MAX_COINS = 150;
let cache = { at: 0, xml: '' };

const num = (v) => {
  const n = Number(v);
  if (!isFinite(n) || n <= 0) return null;
  return n.toFixed(10).replace(/\.?0+$/, '');
};
async function get(path) {
  const r = await fetch(`${API}${path}`, { headers });
  return r.json();
}
function bcCode(c) {
  const t = String(c.ticker || '').toUpperCase();
  const n = String(c.network || '').toLowerCase();
  if (t === 'USDT' || t === 'USDC') {
    if (n === 'trx') return t + 'TRC20';
    if (n === 'eth') return t + 'ERC20';
    if (n === 'bsc') return t + 'BEP20';
    if (n === 'sol') return t + 'SOL';
    if (n === 'ton') return t + 'TON';
    return t;
  }
  if (n === 'eth' && t !== 'ETH') return t + 'ERC20';
  if (n === 'bsc' && t !== 'BNB') return t + 'BEP20';
  if (n === 'trx' && t !== 'TRX') return t + 'TRC20';
  return t;
}
const USDT = { ticker: 'usdt', network: 'trx' };

async function pair(from, to) {
  try {
    const q = new URLSearchParams({ fromCurrency: from.ticker, toCurrency: to.ticker, flow: 'standard' });
    if (from.network) q.set('fromNetwork', from.network);
    if (to.network) q.set('toNetwork', to.network);
    const range = await get(`/exchange/range?${q}`);
    const min = Number(range?.minAmount ?? range?.min);
    let max = Number(range?.maxAmount ?? range?.max);
    if (!min) return '';
    if (!max) max = min * 10000; // ChangeNOW returns maxAmount:null = no max, cap it for BestChange
    const sample = Math.min(max, Math.max(min * 20, min));
    const eq = new URLSearchParams(q); eq.set('fromAmount', String(sample));
    const est = await get(`/exchange/estimated-amount?${eq}`);
    const out = num(est?.toAmount ?? est?.estimatedAmount);
    if (!out) return '';
    const reserve = num((Number(out) / sample) * max);
    return `  <item>\n    <from>${bcCode(from)}</from>\n    <to>${bcCode(to)}</to>\n    <in>${num(sample)}</in>\n    <out>${out}</out>\n    <amount>${reserve}</amount>\n    <frommin>${num(min)}</frommin>\n    <frommax>${num(max)}</frommax>\n    <floating>0</floating>\n  </item>`;
  } catch { return ''; }
}

export async function handler() {
  if (cache.xml && Date.now() - cache.at < 5 * 60 * 1000) {
    return { statusCode: 200, headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=60' }, body: cache.xml };
  }
  const list = await get('/exchange/currencies?active=true');
  const seen = new Set(); const coins = [];
  const sorted = [...(Array.isArray(list) ? list : [])].sort((a,b) => (b.featured?1:0)-(a.featured?1:0));
  for (const c of sorted) {
    if (!c?.ticker || c.isFiat || c.ticker === 'usdt') continue;
    const key = bcCode(c);
    if (seen.has(key)) continue;
    seen.add(key); coins.push(c);
    if (coins.length >= MAX_COINS) break;
  }
  const jobs = [];
  for (const c of coins) { jobs.push(() => pair(c, USDT)); jobs.push(() => pair(USDT, c)); }
  const items = [];
  for (let i = 0; i < jobs.length; i += 25) {
    const batch = await Promise.all(jobs.slice(i, i + 25).map((f) => f()));
    items.push(...batch.filter(Boolean));
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rates>\n${items.join('\n')}\n</rates>\n`;
  if (items.length) cache = { at: Date.now(), xml };
  return { statusCode: items.length ? 200 : 502, headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=60' }, body: xml };
}
