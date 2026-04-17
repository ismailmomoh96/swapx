// bestchange — serves XML rates for monitoring partners (e.g. KursOff, BestChange)
// Fetches live rates from CoinGecko, caches 60s, falls back to static.
// Never returns empty XML.

const XML_HEADERS = { 'Content-Type': 'application/xml; charset=UTF-8' };
const CACHE_TTL_MS = 60 * 1000;

let ratesCache = null;   // { xml: string, updatedAt: number }
let lastValidXml = null; // last known good XML string
let fetchInProgress = false;

const STATIC_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rates>
  <item>
    <from>BTC</from>
    <to>USDT</to>
    <in>1</in>
    <out>65000</out>
    <amount>65000</amount>
    <min>0.001</min>
    <max>10</max>
  </item>
  <item>
    <from>ETH</from>
    <to>USDT</to>
    <in>1</in>
    <out>3200</out>
    <amount>3200</amount>
    <min>0.01</min>
    <max>100</max>
  </item>
</rates>`;

function buildXml(btc, eth) {
  const btcEth = +(btc / eth).toFixed(4);
  const ethBtc = +(eth / btc).toFixed(8);
  const pairs = [
    { from: 'BTC', to: 'USDT', rate: btc,    min: 0.001, max: 10 },
    { from: 'ETH', to: 'USDT', rate: eth,    min: 0.01,  max: 100 },
    { from: 'BTC', to: 'ETH',  rate: btcEth, min: 0.001, max: 10 },
    { from: 'ETH', to: 'BTC',  rate: ethBtc, min: 0.01,  max: 100 },
  ];
  const items = pairs.map(r => `  <item>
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

async function refreshRates() {
  if (fetchInProgress) return;
  fetchInProgress = true;
  try {
    const res = await fetch(
      'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd',
      { headers: { 'Accept': 'application/json' } }
    );
    if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status}`);
    const json = await res.json();
    const btc = json?.bitcoin?.usd;
    const eth = json?.ethereum?.usd;
    if (!btc || !eth) throw new Error('Incomplete data from CoinGecko');
    const MARGIN = 1.015;
    const btcAdj = +(btc * MARGIN).toFixed(2);
    const ethAdj = +(eth * MARGIN).toFixed(2);
    const xml = buildXml(btcAdj, ethAdj);
    ratesCache = { xml, updatedAt: Date.now() };
    lastValidXml = xml;
    console.log(`[bestchange] Cache updated — BTC=$${btc}, ETH=$${eth}`);
  } catch (err) {
    console.warn('[bestchange] CoinGecko fetch failed:', err.message, '— using fallback');
  } finally {
    fetchInProgress = false;
  }
}

// Background refresh every 60s
setInterval(refreshRates, CACHE_TTL_MS);

Deno.serve(async () => {
  const now = Date.now();
  const stale = !ratesCache || (now - ratesCache.updatedAt) > CACHE_TTL_MS;

  if (stale && !fetchInProgress) {
    await refreshRates();
  }

  const xml = ratesCache?.xml ?? lastValidXml ?? STATIC_XML;
  const source = ratesCache?.xml ? 'live' : lastValidXml ? 'last-valid' : 'static';
  console.log(`[bestchange] Serving XML (${xml.length} bytes) — ${source}`);
  return new Response(xml, { headers: XML_HEADERS });
});