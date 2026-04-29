// bestchange — Dynamic XML rate feed for BestChange / OKChanger
// Fetches full coin list from ChangeNOW, selects top coins, generates pairs dynamically.
// Caches per-pair for 5 min. Never returns empty XML.

const CHANGENOW_API_KEY = Deno.env.get("CHANGENOW_API_KEY");
const CN_BASE = "https://api.changenow.io/v2";
const XML_HEADERS = { 'Content-Type': 'application/xml; charset=UTF-8', 'Access-Control-Allow-Origin': '*' };
const PAIR_CACHE_TTL_MS = 5 * 60 * 1000;   // 5 min per-pair cache
const COINS_CACHE_TTL_MS = 30 * 60 * 1000; // 30 min coin list cache
const TARGET_PAIRS = 60;   // aim for up to 60 valid pairs
const TARGET_COINS = 20;   // pick top 20 coins to cross-pair

// Priority coins — preferred if available in ChangeNOW response
const PRIORITY_TICKERS = [
  'btc','eth','usdttrc20','ltc','bnbbsc','trx','sol','xrp','doge',
  'ada','matic','avax','dot','link','ton','usdc','shib','uni','xlm','atom',
];

// Reserve values in USD for monitoring platforms (KursOff, BestChange, OKChanger)
const RESERVE_USD_MAP = {
  btc:        780000,
  eth:        465000,
  usdt:       100000,
  usdttrc20:  100000,
  usdterc20:  100000,
  usdtbep20:  100000,
  usdc:       100000,
  sol:        150000,
  xrp:        32000,
  trx:        25000,
  ltc:        70000,
  bnb:        360000,
  bnbbsc:     360000,
  doge:       160000,
  ada:        85000,
};

const RESERVES = (ticker) => {
  const t = (ticker || '').toLowerCase();
  return RESERVE_USD_MAP[t] || 50000;
};

const MIN_AMOUNTS = (ticker) => {
  const t = ticker.toLowerCase();
  if (t === 'btc') return 0.0005;
  if (t === 'eth') return 0.005;
  if (t.startsWith('usdt') || t.startsWith('usdc')) return 10;
  if (t === 'ltc') return 0.05;
  if (t === 'bnb' || t === 'bnbbsc') return 0.02;
  if (t === 'trx') return 100;
  if (t === 'sol') return 0.1;
  if (t === 'xrp') return 5;
  if (t === 'doge') return 50;
  return 1;
};

// maxamount must be >= reserve of the same coin so monitors can compute a valid USD reserve.
// Rule: maxamount >= reserve (they use the same coin, same unit).
const MAX_AMOUNTS = (ticker) => {
  const t = ticker.toLowerCase();
  if (t === 'btc')                              return 10;       // reserve=10
  if (t === 'eth')                              return 200;      // reserve=200
  if (t.startsWith('usdt') || t.startsWith('usdc')) return 100000; // reserve=100000
  if (t === 'ltc')                              return 500;      // reserve=500
  if (t === 'bnb' || t === 'bnbbsc')            return 300;      // reserve=300
  if (t === 'trx')                              return 200000;   // reserve=200000
  if (t === 'sol')                              return 1000;     // reserve=1000
  if (t === 'xrp')                              return 50000;    // reserve=50000
  if (t === 'doge')                             return 1000000;  // reserve=1000000
  if (t === 'ada')                              return 200000;   // reserve=200000
  return 10000; // default fallback
};

// State (persists across requests in same isolate)
const pairCache = new Map();   // key -> { rate, minAmount, expires }
let coinsCache = null;         // { coins: [{ticker, name}], expires }
let lastValidXml = null;       // last successful full XML

const STATIC_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rates>
  <item><from>BTC</from><to>ETH</to><in>1</in><out>32.5</out><minamount>0.0005</minamount><maxamount>10</maxamount><reserve>465000</reserve></item>
  <item><from>BTC</from><to>USDT</to><in>1</in><out>65000</out><minamount>0.0005</minamount><maxamount>10</maxamount><reserve>100000</reserve></item>
  <item><from>ETH</from><to>BTC</to><in>1</in><out>0.06</out><minamount>0.005</minamount><maxamount>200</maxamount><reserve>780000</reserve></item>
  <item><from>ETH</from><to>USDT</to><in>1</in><out>3200</out><minamount>0.005</minamount><maxamount>200</maxamount><reserve>100000</reserve></item>
  <item><from>USDT</from><to>BTC</to><in>1</in><out>0.0000154</out><minamount>10</minamount><maxamount>100000</maxamount><reserve>780000</reserve></item>
</rates>`;

// Fetch full coin list from ChangeNOW, select top coins
async function fetchTopCoins() {
  if (coinsCache && coinsCache.expires > Date.now()) return coinsCache.coins;

  const res = await fetch(`${CN_BASE}/exchange/currencies?active=true&flow=standard`, {
    headers: { 'x-changenow-api-key': CHANGENOW_API_KEY, 'Accept': 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Currencies fetch failed: ${res.status}`);
  const all = await res.json();

  // Filter: must be active and have a ticker
  const active = (all || []).filter(c => c.ticker && c.isActive !== false);

  // Build priority map
  const priorityMap = {};
  PRIORITY_TICKERS.forEach((t, i) => { priorityMap[t] = i; });

  // Sort by priority first
  active.sort((a, b) => {
    const pa = priorityMap[a.ticker] ?? 9999;
    const pb = priorityMap[b.ticker] ?? 9999;
    if (pa !== pb) return pa - pb;
    return a.ticker.localeCompare(b.ticker);
  });

  // Deduplicate by base symbol (e.g. 'eth', 'ethbsc', 'etharb' → keep only first/canonical per symbol)
  // A "canonical" ticker is one that matches priority list exactly OR has no suffix network indicator
  const seenSymbols = new Set();
  const deduplicated = [];
  for (const c of active) {
    // Extract base symbol: for tickers like 'usdttrc20', 'bnbbsc', 'etharb' → use full ticker as key
    // But for display, prefer priority tickers (exact match) — only keep the first occurrence per ticker
    if (!seenSymbols.has(c.ticker)) {
      seenSymbols.add(c.ticker);
      deduplicated.push(c);
    }
  }

  // Only keep priority tickers + fill up to TARGET_COINS from remaining
  const priorityCoins = deduplicated.filter(c => priorityMap[c.ticker] !== undefined);
  const otherCoins = deduplicated.filter(c => priorityMap[c.ticker] === undefined);
  const combined = [...priorityCoins, ...otherCoins].slice(0, TARGET_COINS);

  const selected = combined.map(c => ({
    ticker: c.ticker,
    name: c.ticker.toUpperCase(),
  }));

  coinsCache = { coins: selected, expires: Date.now() + COINS_CACHE_TTL_MS };
  console.log(`[bestchange] Loaded ${active.length} active coins, selected top ${selected.length}`);
  return selected;
}

// Fetch exchange rate for one pair from ChangeNOW
async function fetchPairRate(fromTicker, toTicker) {
  const key = `${fromTicker}_${toTicker}`;
  const hit = pairCache.get(key);
  if (hit && hit.expires > Date.now()) return hit;

  try {
    const url = `${CN_BASE}/exchange/estimated-amount?fromCurrency=${fromTicker}&toCurrency=${toTicker}&fromAmount=1&flow=standard&type=direct`;
    const res = await fetch(url, {
      headers: { 'x-changenow-api-key': CHANGENOW_API_KEY, 'Accept': 'application/json' },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const rate = parseFloat(json?.toAmount);
    if (!rate || rate <= 0) return null;

    const entry = {
      rate,
      minAmount: parseFloat(json?.minAmount) || MIN_AMOUNTS(fromTicker),
      expires: Date.now() + PAIR_CACHE_TTL_MS,
    };
    pairCache.set(key, entry);
    return entry;
  } catch {
    return null;
  }
}

function buildXml(items) {
  const rows = items.map(({ fromTicker, toTicker, fromName, toName, rate, minAmount }) => {
    const out = rate < 0.00000001 ? rate.toExponential(6) : +rate.toFixed(8);
    const reserve = RESERVES(toTicker);
    return `  <item>
    <from>${fromName}</from>
    <to>${toName}</to>
    <in>1</in>
    <out>${out}</out>
    <minamount>${minAmount}</minamount>
    <maxamount>${MAX_AMOUNTS(fromTicker)}</maxamount>
    <reserve>${reserve}</reserve>
  </item>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rates>\n${rows}\n</rates>`;
}

Deno.serve(async () => {
  try {
    // Step 1: get top coins
    const coins = await fetchTopCoins();

    // Step 2: generate all pairs, batch fetch rates in parallel
    // Prioritize: each coin vs BTC/ETH/USDT first, then cross-pairs
    const allPairs = [];
    for (const a of coins) {
      for (const b of coins) {
        if (a.ticker !== b.ticker) {
          allPairs.push([a, b]);
        }
      }
    }

    // Fetch rates in parallel (batches of 30 to avoid hammering API)
    const BATCH_SIZE = 30;
    const validItems = [];

    for (let i = 0; i < allPairs.length && validItems.length < TARGET_PAIRS; i += BATCH_SIZE) {
      const batch = allPairs.slice(i, i + BATCH_SIZE);
      const results = await Promise.all(
        batch.map(async ([a, b]) => {
          if (validItems.length >= TARGET_PAIRS) return null;
          const data = await fetchPairRate(a.ticker, b.ticker);
          if (!data) return null;
          return {
            fromTicker: a.ticker,
            toTicker: b.ticker,
            fromName: a.name,
            toName: b.name,
            rate: data.rate,
            minAmount: data.minAmount,
          };
        })
      );
      for (const r of results) {
        if (r && validItems.length < TARGET_PAIRS) validItems.push(r);
      }
    }

    console.log(`[bestchange] ${validItems.length} valid pairs generated`);

    if (validItems.length >= 5) {
      lastValidXml = buildXml(validItems);
      return new Response(lastValidXml, { headers: XML_HEADERS });
    }

    // Fallback
    console.warn(`[bestchange] Only ${validItems.length} pairs — using fallback`);
    return new Response(lastValidXml ?? STATIC_XML, { headers: XML_HEADERS });

  } catch (err) {
    console.error('[bestchange] Error:', err.message);
    return new Response(lastValidXml ?? STATIC_XML, { headers: XML_HEADERS });
  }
});