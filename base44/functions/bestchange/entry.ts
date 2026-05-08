// bestchange — Dynamic XML rate feed for BestChange / OKChanger / ExchangeHunter
// Uses a hardcoded curated coin list with verified ChangeNOW tickers.
// Cold start: concurrency-pooled fetches. Warm: sub-ms from cache.

const CHANGENOW_API_KEY = Deno.env.get("CHANGENOW_API_KEY");
const CN_BASE = "https://api.changenow.io/v2";
const XML_HEADERS = { 'Content-Type': 'application/xml; charset=UTF-8', 'Access-Control-Allow-Origin': '*' };

const PAIR_CACHE_TTL_MS  = 5 * 60 * 1000;  // 5 min fresh
const PAIR_STALE_TTL_MS  = 15 * 60 * 1000; // 15 min stale-serve
const XML_CACHE_TTL_MS   = 4 * 60 * 1000;  // 4 min assembled XML
const PER_PAIR_TIMEOUT   = 6000;
const CONCURRENCY        = 12;  // balanced: fast enough, below ChangeNOW rate limit
const RETRY_DELAY_MS     = 600; // wait before retrying a 429

// Curated coin list — confirmed working on ChangeNOW v2 estimated-amount endpoint.
// usdterc20, dot, bnb, bnbbsc, usdt, usdttrc20 all return "not supported" on v2.
// probe = fromAmount used in query — must be above ChangeNOW minAmount to get a valid rate.
const COINS = [
  { ticker: 'btc',  name: 'BTC',  probe: 0.05  },
  { ticker: 'eth',  name: 'ETH',  probe: 1     },
  { ticker: 'ltc',  name: 'LTC',  probe: 5     },
  { ticker: 'trx',  name: 'TRX',  probe: 5000  },
  { ticker: 'sol',  name: 'SOL',  probe: 10    },
  { ticker: 'xrp',  name: 'XRP',  probe: 500   },
  { ticker: 'doge', name: 'DOGE', probe: 5000  },
  { ticker: 'ada',  name: 'ADA',  probe: 1000  },
  { ticker: 'ton',  name: 'TON',  probe: 50    },
  { ticker: 'xlm',  name: 'XLM',  probe: 2000  },
  { ticker: 'atom', name: 'ATOM', probe: 20    },
  { ticker: 'xmr',  name: 'XMR',  probe: 3     },
  { ticker: 'bch',  name: 'BCH',  probe: 2     },
  { ticker: 'etc',  name: 'ETC',  probe: 20    },
  { ticker: 'dash', name: 'DASH', probe: 5     },
  { ticker: 'zec',  name: 'ZEC',  probe: 5     },
  { ticker: 'near', name: 'NEAR', probe: 200   },
  { ticker: 'algo', name: 'ALGO', probe: 2000  },
];

// Reserve amounts per destination coin
const RESERVE_MAP = {
  btc:10, eth:80, ltc:200, trx:200000, sol:500, xrp:20000,
  doge:300000, ada:50000, ton:500, xlm:500, atom:500,
  xmr:5, bch:50, etc:200, dash:200, zec:100, near:2000, algo:5000,
};
const getReserve = (t) => RESERVE_MAP[(t||'').toLowerCase()] ?? 500;

// Isolate-level state
const pairCache   = new Map();
const failedPairs = new Set(); // permanently bad pairs — skip on future requests
let xmlCache      = null;
let lastValidXml  = null;
let bgRefreshing  = false;

const STATIC_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rates>
  <item><from>BTC</from><to>ETH</to><in>1</in><out>32.5</out><amount>80</amount></item>
  <item><from>BTC</from><to>USDTTRC20</to><in>1</in><out>95000</out><amount>50000</amount></item>
  <item><from>ETH</from><to>BTC</to><in>1</in><out>0.03</out><amount>10</amount></item>
  <item><from>ETH</from><to>USDTTRC20</to><in>1</in><out>3200</out><amount>50000</amount></item>
</rates>`;

// ── Concurrency pool ──────────────────────────────────────────────────────────
async function poolAll(tasks, concurrency) {
  const results = new Array(tasks.length);
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const i = idx++;
      results[i] = await tasks[i]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, worker));
  return results;
}

// Probe amounts by ticker (must match COINS list)
const PROBE_MAP = Object.fromEntries(COINS.map(c => [c.ticker, c.probe]));
const getProbe = (t) => PROBE_MAP[(t||'').toLowerCase()] ?? 10;

// ── Fetch one pair rate (with one 429 retry) ──────────────────────────────────
async function fetchPairRateFresh(key, fromTicker, toTicker, isRetry = false) {
  const probe = getProbe(fromTicker);
  const url = `${CN_BASE}/exchange/estimated-amount?fromCurrency=${fromTicker}&toCurrency=${toTicker}&fromAmount=${probe}&flow=standard&type=direct`;
  try {
    const res = await fetch(url, {
      headers: { 'x-changenow-api-key': CHANGENOW_API_KEY, 'Accept': 'application/json' },
      signal: AbortSignal.timeout(PER_PAIR_TIMEOUT),
    });

    if (!res.ok) {
      if (res.status === 429 && !isRetry) {
        // Rate limited — wait and retry once
        await new Promise(r => setTimeout(r, RETRY_DELAY_MS));
        return fetchPairRateFresh(key, fromTicker, toTicker, true);
      }
      const body = await res.text().catch(() => '');
      console.warn(`[bc] FAIL ${key} HTTP${res.status}: ${body.slice(0, 100)}`);
      // 400/422 = permanently unsupported pair — skip in future requests
      if (res.status === 400 || res.status === 422) failedPairs.add(key);
      return null;
    }

    const json = await res.json();
    const toAmount = parseFloat(json?.toAmount);
    if (!toAmount || toAmount <= 0) {
      console.warn(`[bc] INVALID ${key} toAmount=${json?.toAmount} err=${json?.error || ''}`);
      if (json?.error) failedPairs.add(key);
      return null;
    }

    // Normalize: rate = output per 1 unit of input
    const probe = getProbe(fromTicker);
    const rate = toAmount / probe;

    const now = Date.now();
    const entry = { rate, expires: now + PAIR_CACHE_TTL_MS, staleExpires: now + PAIR_STALE_TTL_MS };
    pairCache.set(key, entry);
    return entry;

  } catch (err) {
    const type = (err.name === 'TimeoutError' || err.name === 'AbortError') ? 'TIMEOUT' : 'ERROR';
    console.warn(`[bc] ${type} ${key}: ${err.message}`);
    return null;
  }
}

// ── XML assembly ──────────────────────────────────────────────────────────────
function buildXml(items) {
  let body = '';
  for (const { fromName, toName, toTicker, rate } of items) {
    const out = rate < 0.00000001 ? rate.toExponential(6) : +rate.toFixed(8);
    body += `  <item><from>${fromName}</from><to>${toName}</to><in>1</in><out>${out}</out><amount>${getReserve(toTicker)}</amount></item>\n`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rates>\n${body}</rates>`;
}

// ── Core generation ───────────────────────────────────────────────────────────
async function generateXml(label = 'req') {
  const t0  = Date.now();
  const now = Date.now();

  // All N×(N-1) directed pairs
  const allPairs = [];
  for (const a of COINS) {
    for (const b of COINS) {
      if (a.ticker !== b.ticker) allPairs.push([a, b]);
    }
  }

  let fromCache = 0, fetched = 0, skipped = 0, failed = 0;
  const cacheHits = [];
  const toFetch   = [];

  for (const [a, b] of allPairs) {
    const key = `${a.ticker}_${b.ticker}`;
    const hit = pairCache.get(key);
    if (hit && hit.staleExpires > now) {
      cacheHits.push({ fromTicker: a.ticker, toTicker: b.ticker, fromName: a.name, toName: b.name, rate: hit.rate });
      fromCache++;
    } else if (failedPairs.has(key)) {
      skipped++;
    } else {
      toFetch.push([a, b]);
    }
  }

  let fetchedItems = [];
  if (toFetch.length > 0) {
    console.log(`[bc][${label}] cache=${fromCache} toFetch=${toFetch.length} skipped=${skipped}`);
    const tasks = toFetch.map(([a, b]) => async () => {
      const key = `${a.ticker}_${b.ticker}`;
      const entry = await fetchPairRateFresh(key, a.ticker, b.ticker);
      if (entry) { fetched++; return { fromTicker: a.ticker, toTicker: b.ticker, fromName: a.name, toName: b.name, rate: entry.rate }; }
      failed++;
      return null;
    });
    const results = await poolAll(tasks, CONCURRENCY);
    fetchedItems = results.filter(Boolean);
  }

  const validItems = [...cacheHits, ...fetchedItems];
  console.log(`[bc][${label}] DONE ${Date.now()-t0}ms total=${allPairs.length} valid=${validItems.length} fromCache=${fromCache} fetched=${fetched} failed=${failed} skipped=${skipped} failedKnown=${failedPairs.size}`);
  return validItems;
}

// ── Background refresh ────────────────────────────────────────────────────────
function scheduleBackgroundRefresh() {
  if (bgRefreshing) return;
  bgRefreshing = true;
  generateXml('bg')
    .then(items => {
      if (items.length >= 5) {
        lastValidXml = buildXml(items);
        xmlCache = { xml: lastValidXml, expires: Date.now() + XML_CACHE_TTL_MS };
        console.log(`[bc][bg] cache updated: ${items.length} pairs`);
      }
    })
    .catch(err => console.error('[bc][bg] error:', err.message))
    .finally(() => { bgRefreshing = false; });
}

// ── Request handler ───────────────────────────────────────────────────────────
Deno.serve(async () => {
  const now = Date.now();

  if (xmlCache && xmlCache.expires > now) {
    return new Response(xmlCache.xml, { headers: XML_HEADERS });
  }

  if (lastValidXml) {
    scheduleBackgroundRefresh();
    return new Response(lastValidXml, { headers: XML_HEADERS });
  }

  try {
    const items = await generateXml('cold');
    if (items.length >= 5) {
      const xml = buildXml(items);
      lastValidXml = xml;
      xmlCache = { xml, expires: Date.now() + XML_CACHE_TTL_MS };
      return new Response(xml, { headers: XML_HEADERS });
    }
    console.warn(`[bc][cold] only ${items.length} pairs — fallback`);
    return new Response(STATIC_XML, { headers: XML_HEADERS });
  } catch (err) {
    console.error('[bc][cold] error:', err.message);
    scheduleBackgroundRefresh();
    return new Response(lastValidXml ?? STATIC_XML, { headers: XML_HEADERS });
  }
});