import { createHmac } from 'node:crypto';

const API_KEY = Deno.env.get('FIXEDFLOAT_API_KEY');
const API_SECRET = Deno.env.get('FIXEDFLOAT_API_SECRET');
const BASE_URL = 'https://ff.io/api/v2';

// ─── In-memory cache ──────────────────────────────────────────────────────────
// key -> { data, expires }
const cache = new Map();
const lastValid = new Map();

const RATE_TTL_MS = 60 * 1000;

// ─── Rate limiter: max 5 real FF API calls per minute ─────────────────────────
let apiCallsThisMinute = 0;
let apiWindowStart = Date.now();

function canCallApi() {
  const now = Date.now();
  if (now - apiWindowStart >= 60 * 1000) {
    console.log(`[bestchange] Resetting rate counter. Last minute: ${apiCallsThisMinute} calls`);
    apiCallsThisMinute = 0;
    apiWindowStart = now;
  }
  if (apiCallsThisMinute >= 5) {
    console.warn(`[bestchange] Rate limit reached (${apiCallsThisMinute}/5). Using cache.`);
    return false;
  }
  return true;
}

// ─── FF API helpers ───────────────────────────────────────────────────────────
function sign(body) {
  return createHmac('sha256', API_SECRET).update(body).digest('hex');
}

async function ffPost(endpoint, params) {
  if (!canCallApi()) throw new Error('Rate limit reached');
  apiCallsThisMinute++;
  console.log(`[bestchange] FF call: ${endpoint} | count: ${apiCallsThisMinute}/5`);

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
  if (json?.code !== 0) throw new Error(`FF code ${json?.code}: ${json?.msg}`);
  return json.data;
}

// ─── Cached fetch with fallback ───────────────────────────────────────────────
function cachedFetch(key, ttlMs, fetchFn) {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expires > now) {
    console.log(`[bestchange][cache] HIT: ${key}`);
    return Promise.resolve(hit.data);
  }

  return fetchFn()
    .then(data => {
      cache.set(key, { data, expires: now + ttlMs });
      lastValid.set(key, data);
      console.log(`[bestchange][cache] SET: ${key}`);
      return data;
    })
    .catch(err => {
      const fallback = lastValid.get(key);
      if (fallback !== undefined) {
        console.warn(`[bestchange][cache] FALLBACK for "${key}". Error: ${err.message}`);
        return fallback;
      }
      throw err;
    });
}

// ─── XML builder ──────────────────────────────────────────────────────────────
function buildXml(pairs) {
  if (!pairs || pairs.length === 0) {
    return '<?xml version="1.0" encoding="UTF-8"?><rates></rates>';
  }
  const items = pairs.map(({ from, to, d }) => {
    const rate = d?.to?.amount ?? 0;
    const min = d?.from?.min ?? 0;
    const max = d?.from?.max ?? 0;
    return `  <item>\n    <from>${from}</from>\n    <to>${to}</to>\n    <in>1</in>\n    <out>${rate}</out>\n    <amount>${rate}</amount>\n    <min>${min}</min>\n    <max>${max}</max>\n  </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rates>\n${items.join('\n')}\n</rates>`;
}

// ─── Background updater ───────────────────────────────────────────────────────
async function fetchAllPairs() {
  const ccyData = await ffPost('/ccies', {});
  const currencies = Array.isArray(ccyData) ? ccyData : Object.values(ccyData);
  const codes = currencies.map(c => c.code).filter(Boolean);

  const pairs = [];
  for (let i = 0; i < codes.length; i++)
    for (let j = 0; j < codes.length; j++)
      if (i !== j) pairs.push([codes[i], codes[j]]);

  const BATCH = 5; // smaller batches to stay under rate limit
  const results = [];
  for (let i = 0; i < pairs.length; i += BATCH) {
    const batch = pairs.slice(i, i + BATCH);
    const batchResults = await Promise.all(
      batch.map(([from, to]) =>
        ffPost('/price', { fromCcy: from, toCcy: to, amount: 1, direction: 'from', type: 'float', refcode: 'd8a7z5wb' })
          .then(d => ({ from, to, d }))
          .catch(() => null)
      )
    );
    results.push(...batchResults.filter(Boolean));
  }

  if (results.length === 0) throw new Error('No valid pairs returned');
  return results;
}

async function runUpdater() {
  try {
    const pairs = await cachedFetch('all-pairs', RATE_TTL_MS, fetchAllPairs);
    const xml = buildXml(pairs);
    // Store as cachedXml for the response handler
    globalThis.__bestchangeXml = xml;
    console.log(`[bestchange] Cache updated. ${pairs.length} pairs.`);
  } catch (err) {
    console.warn('[bestchange] Update failed, keeping previous cache:', err.message);
    // Never clear existing XML — keep serving stale
  }
}

// Initial load + repeat every 60s
runUpdater();
setInterval(runUpdater, 60 * 1000);

// ─── Request handler — NEVER calls FixedFloat directly ────────────────────────
const XML_HEADERS = { 'Content-Type': 'application/xml; charset=UTF-8' };
const EMPTY_XML = '<?xml version="1.0" encoding="UTF-8"?><rates></rates>';

Deno.serve(() => {
  const xml = globalThis.__bestchangeXml ?? EMPTY_XML;
  console.log(`[bestchange] Serving XML (${xml.length} bytes) from cache`);
  return new Response(xml, { headers: XML_HEADERS });
});