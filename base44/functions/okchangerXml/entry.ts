// okchangerXml — dynamic XML rate feed for OKChanger
// Fetches live rates from ChangeNOW API, caches 60s, skips invalid pairs

const CHANGENOW_API_KEY = Deno.env.get("CHANGENOW_API_KEY");
const CACHE_TTL_MS = 60 * 1000;
const XML_HEADERS = { 'Content-Type': 'application/xml; charset=UTF-8' };

const PAIRS = [
  { from: 'BTC', to: 'ETH' },
  { from: 'ETH', to: 'BTC' },
  { from: 'BTC', to: 'USDT' },
  { from: 'ETH', to: 'USDT' },
];

const MIN_AMOUNT = { BTC: 0.0001, ETH: 0.001, USDT: 10 };
const RESERVE    = { BTC: 2,      ETH: 20,     USDT: 50000 };

// cache: key -> { rate, expires }
const cache = new Map();

function nowTicker(currency) {
  if (currency === 'USDT') return null; // handled separately
  return currency.toLowerCase();
}

async function fetchRate(fromTicker, toTicker) {
  const key = `${fromTicker}_${toTicker}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.rate;

  const url = `https://api.changenow.io/v1/exchange-amount/1/${fromTicker}_${toTicker}?api_key=${CHANGENOW_API_KEY}`;
  const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
  if (!res.ok) return null;
  const json = await res.json();
  const rate = json?.estimatedAmount;
  if (!rate || rate <= 0) return null;

  cache.set(key, { rate, expires: Date.now() + CACHE_TTL_MS });
  return rate;
}

async function resolveRate(from, to) {
  if (to === 'USDT') {
    // Try TRC20 first, then ERC20
    let rate = await fetchRate(from.toLowerCase(), 'usdttrc20');
    if (!rate) rate = await fetchRate(from.toLowerCase(), 'usdterc20');
    return rate;
  }
  return fetchRate(from.toLowerCase(), to.toLowerCase());
}

Deno.serve(async () => {
  const results = await Promise.all(
    PAIRS.map(async ({ from, to }) => {
      const rate = await resolveRate(from, to);
      if (!rate || rate <= 0) return null;
      return { from, to, rate };
    })
  );

  const items = results
    .filter(Boolean)
    .map(({ from, to, rate }) => `  <item>
    <from>${from}</from>
    <to>${to}</to>
    <rate>${rate}</rate>
    <minamount>${MIN_AMOUNT[from]}</minamount>
    <reserve>${RESERVE[to]}</reserve>
  </item>`)
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rates>\n${items}\n</rates>`;
  return new Response(xml, { headers: XML_HEADERS });
});