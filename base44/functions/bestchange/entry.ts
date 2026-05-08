// bestchange — Dynamic XML rate feed for BestChange / OKChanger / ExchangeHunter
// Optimized: all pairs fetched in parallel, stale-while-revalidate cache, bg refresh.

const CHANGENOW_API_KEY = Deno.env.get("CHANGENOW_API_KEY");
const CN_BASE = "https://api.changenow.io/v2";
const XML_HEADERS = { 'Content-Type': 'application/xml; charset=UTF-8', 'Access-Control-Allow-Origin': '*' };

// Cache TTLs
const PAIR_CACHE_TTL_MS    = 4 * 60 * 1000;  // 4 min — fresh window
const PAIR_STALE_TTL_MS    = 8 * 60 * 1000;  // 8 min — serve stale while refreshing
const COINS_CACHE_TTL_MS   = 30 * 60 * 1000; // 30 min coin list
const XML_CACHE_TTL_MS     = 3 * 60 * 1000;  // 3 min assembled XML cache
const PER_PAIR_TIMEOUT_MS  = 3500;            // abort individual pair fetches early
const REQUEST_DEADLINE_MS  = 6000;            // hard cap on total request time

const TARGET_COINS = 20; // top coins to cross-pair (20×19 = 380 max pairs)

// Priority coins — ordered by importance
const PRIORITY_TICKERS = [
  'btc','eth','usdttrc20','ltc','bnbbsc','trx','sol','xrp','doge',
  'ada','matic','avax','dot','link','ton','usdc','shib','uni','xlm','atom',
];

// Pre-built lookup maps (computed once at module load — zero per-request overhead)
const RESERVE_MAP = {
  btc:10, eth:80, usdt:50000, usdttrc20:50000, usdterc20:30000, usdtbep20:20000,
  usdc:30000, sol:500, xrp:20000, trx:200000, ltc:200, bnb:100, bnbbsc:100,
  doge:300000, ada:50000,
};
const getReserve = (t) => RESERVE_MAP[(t||'').toLowerCase()] ?? 500;

// Isolate-level state — survives across requests in same Deno isolate
const pairCache  = new Map();  // key → { rate, expires, staleExpires }
let coinsCache   = null;       // { coins, expires }
let xmlCache     = null;       // { xml, expires }
let lastValidXml = null;       // last ever successful full XML
let bgRefreshing = false;      // guard: only one background refresh at a time

const STATIC_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rates>
  <item><from>BTC</from><to>ETH</to><in>1</in><out>32.5</out><amount>80</amount></item>
  <item><from>BTC</from><to>USDT</to><in>1</in><out>65000</out><amount>50000</amount></item>
  <item><from>ETH</from><to>BTC</to><in>1</in><out>0.06</out><amount>5</amount></item>
  <item><from>ETH</from><to>USDT</to><in>1</in><out>3200</out><amount>50000</amount></item>
  <item><from>USDT</from><to>BTC</to><in>1</in><out>0.0000154</out><amount>5</amount></item>
</rates>`;

// ── Coin list ──────────────────────────────────────────────────────────────────
async function fetchTopCoins() {
  if (coinsCache && coinsCache.expires > Date.now()) return coinsCache.coins;

  const res = await fetch(`${CN_BASE}/exchange/currencies?active=true&flow=standard`, {
    headers: { 'x-changenow-api-key': CHANGENOW_API_KEY, 'Accept': 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Currencies fetch failed: ${res.status}`);
  const all = await res.json();

  const priorityMap = Object.fromEntries(PRIORITY_TICKERS.map((t, i) => [t, i]));
  const active = (all || []).filter(c => c.ticker && c.isActive !== false);

  active.sort((a, b) => {
    const pa = priorityMap[a.ticker] ?? 9999;
    const pb = priorityMap[b.ticker] ?? 9999;
    return pa !== pb ? pa - pb : a.ticker.localeCompare(b.ticker);
  });

  const seen = new Set();
  const selected = [];
  for (const c of active) {
    if (!seen.has(c.ticker)) {
      seen.add(c.ticker);
      selected.push({ ticker: c.ticker, name: c.ticker.toUpperCase() });
      if (selected.length === TARGET_COINS) break;
    }
  }

  coinsCache = { coins: selected, expires: Date.now() + COINS_CACHE_TTL_MS };
  return selected;
}

// ── Single pair rate (stale-while-revalidate) ─────────────────────────────────
async function fetchPairRate(fromTicker, toTicker) {
  const key = `${fromTicker}_${toTicker}`;
  const hit = pairCache.get(key);
  const now = Date.now();

  if (hit && hit.expires > now) return hit;           // fresh — serve immediately
  if (hit && hit.staleExpires > now) return hit;      // stale — serve and let BG refresh

  // Cache miss or fully expired — fetch now
  return fetchPairRateFresh(key, fromTicker, toTicker);
}

async function fetchPairRateFresh(key, fromTicker, toTicker) {
  try {
    const url = `${CN_BASE}/exchange/estimated-amount?fromCurrency=${fromTicker}&toCurrency=${toTicker}&fromAmount=1&flow=standard&type=direct`;
    const res = await fetch(url, {
      headers: { 'x-changenow-api-key': CHANGENOW_API_KEY, 'Accept': 'application/json' },
      signal: AbortSignal.timeout(PER_PAIR_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const rate = parseFloat(json?.toAmount);
    if (!rate || rate <= 0) return null;

    const now = Date.now();
    const entry = {
      rate,
      expires:      now + PAIR_CACHE_TTL_MS,
      staleExpires: now + PAIR_STALE_TTL_MS,
    };
    pairCache.set(key, entry);
    return entry;
  } catch {
    return null;
  }
}

// ── XML assembly (pre-built string concat — no join overhead) ─────────────────
function buildXml(items) {
  let body = '';
  for (const { fromName, toName, toTicker, rate } of items) {
    const out = rate < 0.00000001 ? rate.toExponential(6) : +rate.toFixed(8);
    body += `  <item><from>${fromName}</from><to>${toName}</to><in>1</in><out>${out}</out><amount>${getReserve(toTicker)}</amount></item>\n`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rates>\n${body}</rates>`;
}

// ── Core generation logic (used by request handler + background refresh) ──────
async function generateXml(deadline) {
  const coins = await fetchTopCoins();

  // All N×(N-1) directed pairs
  const allPairs = [];
  for (const a of coins) {
    for (const b of coins) {
      if (a.ticker !== b.ticker) allPairs.push([a, b]);
    }
  }

  // For each pair: if cached (fresh or stale) return instantly, otherwise fetch with deadline.
  // Use allSettled so a slow/failed pair never blocks the others.
  const timeLeft = Math.max(1000, deadline - Date.now());

  const results = await Promise.allSettled(
    allPairs.map(([a, b]) => {
      const key = `${a.ticker}_${b.ticker}`;
      const hit = pairCache.get(key);
      const now = Date.now();

      // Already in cache (fresh or stale) — resolve immediately, no network call
      if (hit && hit.staleExpires > now) {
        return Promise.resolve({ fromTicker: a.ticker, toTicker: b.ticker, fromName: a.name, toName: b.name, rate: hit.rate });
      }

      // Not cached — fetch with per-request deadline
      return Promise.race([
        fetchPairRateFresh(key, a.ticker, b.ticker).then(data =>
          data ? { fromTicker: a.ticker, toTicker: b.ticker, fromName: a.name, toName: b.name, rate: data.rate } : null
        ),
        new Promise(res => setTimeout(() => res(null), timeLeft)),
      ]);
    })
  );

  // Collect all fulfilled non-null results — no cap, include every valid pair
  const validItems = results
    .filter(r => r.status === 'fulfilled' && r.value !== null)
    .map(r => r.value);

  return validItems;
}

// ── Background refresh (fire-and-forget, keeps cache warm) ───────────────────
function scheduleBackgroundRefresh() {
  if (bgRefreshing) return;
  bgRefreshing = true;
  const deadline = Date.now() + 20000; // bg refresh — no scanner timeout risk, let all pairs complete
  generateXml(deadline)
    .then(items => {
      if (items.length >= 5) {
        lastValidXml = buildXml(items);
        xmlCache = { xml: lastValidXml, expires: Date.now() + XML_CACHE_TTL_MS };
      }
    })
    .catch(() => {})
    .finally(() => { bgRefreshing = false; });
}

// ── Request handler ───────────────────────────────────────────────────────────
Deno.serve(async () => {
  // 1. Return XML cache if still fresh (sub-millisecond)
  if (xmlCache && xmlCache.expires > Date.now()) {
    return new Response(xmlCache.xml, { headers: XML_HEADERS });
  }

  // 2. Serve stale XML immediately while triggering a background refresh
  if (lastValidXml && xmlCache) {
    scheduleBackgroundRefresh();
    return new Response(lastValidXml, { headers: XML_HEADERS });
  }

  // 3. Cold start or fully expired — generate now with hard deadline
  try {
    const deadline = Date.now() + REQUEST_DEADLINE_MS;
    const items = await Promise.race([
      generateXml(deadline),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), REQUEST_DEADLINE_MS)),
    ]);

    if (items.length >= 5) {
      const xml = buildXml(items);
      lastValidXml = xml;
      xmlCache = { xml, expires: Date.now() + XML_CACHE_TTL_MS };
      console.log(`[bestchange] ${items.length} pairs built`);
      return new Response(xml, { headers: XML_HEADERS });
    }

    console.warn(`[bestchange] Only ${items.length} pairs — serving stale or fallback`);
    return new Response(lastValidXml ?? STATIC_XML, { headers: XML_HEADERS });

  } catch (err) {
    console.error('[bestchange] Error:', err.message);
    scheduleBackgroundRefresh(); // try to warm cache for next request
    return new Response(lastValidXml ?? STATIC_XML, { headers: XML_HEADERS });
  }
});