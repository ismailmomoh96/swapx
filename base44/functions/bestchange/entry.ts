import { createHmac } from 'node:crypto';

const API_KEY = Deno.env.get('FIXEDFLOAT_API_KEY');
const API_SECRET = Deno.env.get('FIXEDFLOAT_API_SECRET');
const BASE_URL = 'https://ff.io/api/v2';

const RATE_TTL_MS = 60 * 1000;       // 60 seconds between API refreshes
const CCIES_TTL_MS = 5 * 60 * 1000;  // 5 minutes for currency list

// Module-level state — persists across warm requests in the same isolate
let cachedXml = null;          // last successful XML response
let lastRefreshedAt = 0;       // timestamp of last successful refresh
let refreshInProgress = false; // deduplication flag

// Per-key rate cache for individual pairs
const rateCache = new Map();  // key -> { data, expires }
const rateLast = new Map();   // key -> data (fallback, never expires)
const rateInFlight = new Map(); // key -> Promise

// Currency list cache
let cciesData = null;
let cciesExpires = 0;
let cciesInFlight = null;

function sign(body) {
  return createHmac('sha256', API_SECRET).update(body).digest('hex');
}

async function ffRequest(endpoint, params) {
  const body = JSON.stringify(params);
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
      'X-API-KEY': API_KEY,
      'X-API-SIGN': sign(body),
    },
    body,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (json?.code !== 0) throw new Error(`FF error: ${json?.msg || 'unknown'}`);
  return json;
}

async function getCcies() {
  const now = Date.now();
  if (cciesData && now < cciesExpires) return cciesData;
  if (cciesInFlight) return cciesInFlight;
  cciesInFlight = ffRequest('/ccies', {})
    .then(json => {
      cciesData = json;
      cciesExpires = Date.now() + CCIES_TTL_MS;
      cciesInFlight = null;
      return json;
    })
    .catch(err => {
      cciesInFlight = null;
      if (cciesData) return cciesData; // serve stale
      throw err;
    });
  return cciesInFlight;
}

async function getRateForPair(fromCcy, toCcy) {
  const key = `${fromCcy}:${toCcy}`;
  const now = Date.now();
  const hit = rateCache.get(key);
  if (hit && hit.expires > now) return hit.data;
  if (rateInFlight.has(key)) return rateInFlight.get(key);

  const p = ffRequest('/price', {
    fromCcy, toCcy, amount: 1, direction: 'from', type: 'float', refcode: 'd8a7z5wb',
  })
    .then(json => {
      rateCache.set(key, { data: json.data, expires: Date.now() + RATE_TTL_MS });
      rateLast.set(key, json.data);
      rateInFlight.delete(key);
      return json.data;
    })
    .catch(err => {
      rateInFlight.delete(key);
      if (rateLast.has(key)) return rateLast.get(key);
      throw err;
    });

  rateInFlight.set(key, p);
  return p;
}

async function buildXml() {
  const ccyRes = await getCcies();
  const currencies = Array.isArray(ccyRes.data) ? ccyRes.data : Object.values(ccyRes.data);
  const codes = currencies.map(c => c.code).filter(Boolean);

  const pairs = [];
  for (let i = 0; i < codes.length; i++)
    for (let j = 0; j < codes.length; j++)
      if (i !== j) pairs.push([codes[i], codes[j]]);

  const BATCH = 10;
  const results = [];
  for (let i = 0; i < pairs.length; i += BATCH) {
    const batch = pairs.slice(i, i + BATCH);
    const batchRes = await Promise.all(
      batch.map(([from, to]) => getRateForPair(from, to).then(d => ({ from, to, d })).catch(() => null))
    );
    results.push(...batchRes);
  }

  const items = results
    .filter(r => r?.d)
    .map(({ from, to, d }) => {
      const rate = d.to?.amount ?? 0;
      const min = d.from?.min ?? 0;
      const max = d.from?.max ?? 0;
      return `  <item>\n    <from>${from}</from>\n    <to>${to}</to>\n    <in>1</in>\n    <out>${rate}</out>\n    <amount>${rate}</amount>\n    <min>${min}</min>\n    <max>${max}</max>\n  </item>`;
    });

  if (items.length === 0) throw new Error('No valid pairs');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rates>\n${items.join('\n')}\n</rates>`;
}

// Background refresh — never blocks a response
function triggerRefresh() {
  if (refreshInProgress) return;
  if (Date.now() - lastRefreshedAt < RATE_TTL_MS) return;
  refreshInProgress = true;
  buildXml()
    .then(xml => {
      cachedXml = xml;
      lastRefreshedAt = Date.now();
      console.log('[bestchange] Cache refreshed successfully');
    })
    .catch(err => console.warn('[bestchange] Background refresh failed:', err.message))
    .finally(() => { refreshInProgress = false; });
}

const XML_HEADERS = { 'Content-Type': 'application/xml; charset=UTF-8' };

Deno.serve(async () => {
  // Always serve cache instantly if available
  if (cachedXml) {
    triggerRefresh(); // fire-and-forget background refresh if stale
    return new Response(cachedXml, { headers: XML_HEADERS });
  }

  // First ever request — must fetch synchronously (cold start)
  try {
    const xml = await buildXml();
    cachedXml = xml;
    lastRefreshedAt = Date.now();
    return new Response(xml, { headers: XML_HEADERS });
  } catch (err) {
    console.error('[bestchange] Cold start failed:', err.message);
    // Return a minimal valid XML so monitoring tools never get an error
    return new Response('<?xml version="1.0" encoding="UTF-8"?><rates></rates>', { headers: XML_HEADERS });
  }
});