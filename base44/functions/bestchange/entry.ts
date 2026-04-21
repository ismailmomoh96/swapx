// bestchange — XML rate feed for BestChange / OKChanger
// Uses ChangeNOW API for live rates, caches per-pair for 5 min,
// falls back to last valid XML or static minimum — never returns empty.

const CHANGENOW_API_KEY = Deno.env.get("CHANGENOW_API_KEY");
const XML_HEADERS = { 'Content-Type': 'application/xml; charset=UTF-8', 'Access-Control-Allow-Origin': '*' };
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

// --- Supported coins ---
const COINS = ['BTC', 'ETH', 'USDT', 'LTC', 'BNB', 'TRX', 'SOL', 'XRP', 'DOGE', 'ADA', 'MATIC', 'AVAX', 'DOT', 'LINK', 'TON'];

// ChangeNOW ticker mapping (lowercase)
const CN_TICKER = {
  BTC: 'btc', ETH: 'eth', USDT: 'usdttrc20', LTC: 'ltc', BNB: 'bnbbsc',
  TRX: 'trx', SOL: 'sol', XRP: 'xrp', DOGE: 'doge', ADA: 'ada',
  MATIC: 'matic', AVAX: 'avax', DOT: 'dot', LINK: 'link', TON: 'ton',
};

// Static reserves (realistic)
const RESERVES = {
  BTC: 25, ETH: 200, USDT: 100000, LTC: 500, BNB: 300,
  TRX: 2000000, SOL: 1000, XRP: 500000, DOGE: 2000000, ADA: 500000,
  MATIC: 300000, AVAX: 5000, DOT: 20000, LINK: 30000, TON: 50000,
};

// Min amounts for sending
const MIN_AMOUNTS = {
  BTC: 0.0005, ETH: 0.005, USDT: 10, LTC: 0.05, BNB: 0.02,
  TRX: 100, SOL: 0.1, XRP: 5, DOGE: 50, ADA: 10,
  MATIC: 5, AVAX: 0.05, DOT: 1, LINK: 0.5, TON: 1,
};

// Max amounts for sending
const MAX_AMOUNTS = {
  BTC: 5, ETH: 50, USDT: 50000, LTC: 200, BNB: 100,
  TRX: 500000, SOL: 500, XRP: 100000, DOGE: 1000000, ADA: 200000,
  MATIC: 100000, AVAX: 2000, DOT: 10000, LINK: 10000, TON: 20000,
};

// Chosen pairs (30 pairs for good coverage without overloading)
const PAIRS = [
  ['BTC', 'ETH'], ['BTC', 'USDT'], ['BTC', 'LTC'], ['BTC', 'TRX'], ['BTC', 'SOL'],
  ['ETH', 'BTC'], ['ETH', 'USDT'], ['ETH', 'TRX'], ['ETH', 'SOL'], ['ETH', 'BNB'],
  ['USDT', 'BTC'], ['USDT', 'ETH'], ['USDT', 'TRX'], ['USDT', 'SOL'], ['USDT', 'BNB'],
  ['LTC', 'BTC'], ['LTC', 'ETH'], ['LTC', 'USDT'],
  ['BNB', 'BTC'], ['BNB', 'ETH'], ['BNB', 'USDT'],
  ['TRX', 'BTC'], ['TRX', 'ETH'], ['TRX', 'USDT'],
  ['SOL', 'BTC'], ['SOL', 'ETH'], ['SOL', 'USDT'],
  ['XRP', 'BTC'], ['XRP', 'ETH'], ['XRP', 'USDT'],
];

// Per-pair cache: key -> { rate, minAmount, maxAmount, expires }
const pairCache = new Map();

// Last valid full XML (survives across requests in same isolate)
let lastValidXml = null;

// Static fallback XML (5 pairs, always safe)
const STATIC_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rates>
  <item>
    <from>BTC</from><to>ETH</to><in>1</in><out>16.5</out>
    <amount>200</amount><minamount>0.0005</minamount><maxamount>5</maxamount>
  </item>
  <item>
    <from>BTC</from><to>USDT</to><in>1</in><out>65000</out>
    <amount>100000</amount><minamount>0.0005</minamount><maxamount>5</maxamount>
  </item>
  <item>
    <from>ETH</from><to>BTC</to><in>1</in><out>0.06</out>
    <amount>25</amount><minamount>0.005</minamount><maxamount>50</maxamount>
  </item>
  <item>
    <from>ETH</from><to>USDT</to><in>1</in><out>3200</out>
    <amount>100000</amount><minamount>0.005</minamount><maxamount>50</maxamount>
  </item>
  <item>
    <from>USDT</from><to>BTC</to><in>1</in><out>0.0000154</out>
    <amount>25</amount><minamount>10</minamount><maxamount>50000</maxamount>
  </item>
</rates>`;

async function fetchPairRate(from, to) {
  const key = `${from}_${to}`;
  const hit = pairCache.get(key);
  if (hit && hit.expires > Date.now()) return hit;

  const fromTicker = CN_TICKER[from];
  const toTicker = CN_TICKER[to];
  if (!fromTicker || !toTicker) return null;

  try {
    const url = `https://api.changenow.io/v2/exchange/estimated-amount?fromCurrency=${fromTicker}&toCurrency=${toTicker}&fromAmount=1&flow=standard&type=direct`;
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
      minAmount: parseFloat(json?.minAmount) || MIN_AMOUNTS[from],
      maxAmount: MAX_AMOUNTS[from],
      expires: Date.now() + CACHE_TTL_MS,
    };
    pairCache.set(key, entry);
    return entry;
  } catch {
    return null;
  }
}

function buildXml(items) {
  const rows = items.map(({ from, to, rate, minAmount, maxAmount }) => `  <item>
    <from>${from}</from>
    <to>${to}</to>
    <in>1</in>
    <out>${rate}</out>
    <amount>${RESERVES[to] ?? 1000}</amount>
    <minamount>${minAmount}</minamount>
    <maxamount>${maxAmount}</maxamount>
  </item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rates>\n${rows}\n</rates>`;
}

Deno.serve(async () => {
  try {
    // Fetch all pairs in parallel
    const results = await Promise.all(
      PAIRS.map(async ([from, to]) => {
        const data = await fetchPairRate(from, to);
        if (!data) return null;
        return { from, to, rate: +data.rate.toFixed(8), minAmount: data.minAmount, maxAmount: data.maxAmount };
      })
    );

    const valid = results.filter(Boolean);
    console.log(`[bestchange] ${valid.length}/${PAIRS.length} pairs fetched successfully`);

    if (valid.length >= 5) {
      lastValidXml = buildXml(valid);
      return new Response(lastValidXml, { headers: XML_HEADERS });
    }

    // Partial success — merge live results with cache / fallback
    if (valid.length > 0) {
      lastValidXml = buildXml(valid);
    }

    // Return last valid if available, otherwise static
    const xml = lastValidXml ?? STATIC_XML;
    console.warn(`[bestchange] Low pair count (${valid.length}), serving fallback XML`);
    return new Response(xml, { headers: XML_HEADERS });

  } catch (err) {
    console.error('[bestchange] Unexpected error:', err.message);
    const xml = lastValidXml ?? STATIC_XML;
    return new Response(xml, { headers: XML_HEADERS });
  }
});