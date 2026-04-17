// liveRates — fetches rates from FixedFloat, caches for 60s, serves frontend
// Only 1 real API call per minute (enforced by in-memory cache)
// Falls back to last valid data if API fails

const CACHE_TTL_MS = 60 * 1000;

// Static fallback — always valid, used when no live data available
const STATIC_RATES = [
  { from: 'BTC', to: 'USDT', rate: 65000, min: 0.001, max: 10 },
  { from: 'ETH', to: 'USDT', rate: 3200,  min: 0.01,  max: 100 },
];

// In-memory cache: { rates: [...], updatedAt: number } | null
let ratesCache = null;
let lastValid = null;
let fetchInProgress = false;

async function fetchFromCoinGecko() {
  const res = await fetch(
    'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd',
    { headers: { 'Accept': 'application/json' } }
  );
  if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status}`);
  const json = await res.json();
  const btc = json?.bitcoin?.usd;
  const eth = json?.ethereum?.usd;
  if (!btc || !eth) throw new Error('CoinGecko returned incomplete data');
  const MARGIN = 1.015;
  const btcAdj = +( btc * MARGIN).toFixed(2);
  const ethAdj = +( eth * MARGIN).toFixed(2);
  return [
    { from: 'BTC', to: 'USDT', rate: btcAdj, min: 0.001, max: 10 },
    { from: 'ETH', to: 'USDT', rate: ethAdj, min: 0.01,  max: 100 },
    { from: 'BTC', to: 'ETH',  rate: +(btcAdj / ethAdj).toFixed(4), min: 0.001, max: 10 },
    { from: 'ETH', to: 'BTC',  rate: +(ethAdj / btcAdj).toFixed(8), min: 0.01,  max: 100 },
  ];
}

async function refreshRates() {
  if (fetchInProgress) return;
  fetchInProgress = true;
  console.log('[liveRates] Fetching fresh rates from CoinGecko...');
  try {
    const results = await fetchFromCoinGecko();
    ratesCache = { rates: results, updatedAt: Date.now() };
    lastValid = ratesCache;
    globalThis.__bestchangeXml = buildXml(results);
    console.log(`[liveRates] Cache updated with ${results.length} pairs from CoinGecko`);
  } catch (err) {
    console.error('[liveRates] CoinGecko fetch failed:', err.message, '— keeping last valid cache');
  } finally {
    fetchInProgress = false;
  }
}

function buildXml(rates) {
  const items = rates.map(r => `  <item>
    <from>${r.from}</from>
    <to>${r.to}</to>
    <in>1</in>
    <out>${r.rate}</out>
    <amount>${r.rate}</amount>
    <min>${r.min}</min>
    <max>${r.max}</max>
  </item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rates>\n${items}\n</rates>`;
}

// Background refresh every 60s
setInterval(refreshRates, CACHE_TTL_MS);

Deno.serve(async () => {
  const now = Date.now();
  const cacheStale = !ratesCache || (now - ratesCache.updatedAt) > CACHE_TTL_MS;

  if (cacheStale && !fetchInProgress) {
    await refreshRates();
  }

  const source = ratesCache ?? lastValid;
  if (source) {
    return Response.json({ rates: source.rates, updatedAt: source.updatedAt, source: 'live' });
  }

  // Ultimate fallback: static rates
  console.log('[liveRates] Serving static fallback rates');
  return Response.json({ rates: STATIC_RATES, updatedAt: now, source: 'static' });
});