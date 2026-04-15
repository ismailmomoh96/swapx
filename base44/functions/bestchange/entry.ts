import { createHmac } from 'node:crypto';

const API_KEY = Deno.env.get('FIXEDFLOAT_API_KEY');
const API_SECRET = Deno.env.get('FIXEDFLOAT_API_SECRET');
const BASE_URL = 'https://ff.io/api/v2';

// ─── In-memory cache ─────────────────────────────────────────────────────────
let cachedXml = null; // last successful XML — never cleared on error

// ─── FF API helpers ───────────────────────────────────────────────────────────
function sign(body) {
  return createHmac('sha256', API_SECRET).update(body).digest('hex');
}

async function ffPost(endpoint, params) {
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

// ─── Background updater ───────────────────────────────────────────────────────
async function fetchAllPairs() {
  // 1. Get currency list
  const ccyData = await ffPost('/ccies', {});
  const currencies = Array.isArray(ccyData) ? ccyData : Object.values(ccyData);
  const codes = currencies.map(c => c.code).filter(Boolean);

  // 2. Fetch all pairs in parallel batches of 10
  const pairs = [];
  for (let i = 0; i < codes.length; i++)
    for (let j = 0; j < codes.length; j++)
      if (i !== j) pairs.push([codes[i], codes[j]]);

  const BATCH = 10;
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

  // 3. Build XML
  const items = results
    .filter(r => r.d)
    .map(({ from, to, d }) => {
      const rate = d.to?.amount ?? 0;
      const min  = d.from?.min ?? 0;
      const max  = d.from?.max ?? 0;
      return `  <item>\n    <from>${from}</from>\n    <to>${to}</to>\n    <in>1</in>\n    <out>${rate}</out>\n    <amount>${rate}</amount>\n    <min>${min}</min>\n    <max>${max}</max>\n  </item>`;
    });

  if (items.length === 0) throw new Error('No valid pairs returned');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rates>\n${items.join('\n')}\n</rates>`;
}

async function runUpdater() {
  try {
    const xml = await fetchAllPairs();
    cachedXml = xml; // only update on success — never clear on failure
    console.log('[bestchange] Cache updated successfully');
  } catch (err) {
    console.warn('[bestchange] Update failed, keeping previous cache:', err.message);
  }
}

// Kick off immediately on cold start, then repeat every 60 seconds
runUpdater();
setInterval(runUpdater, 60 * 1000);

// ─── Request handler — never calls FixedFloat ────────────────────────────────
const XML_HEADERS = { 'Content-Type': 'application/xml; charset=UTF-8' };
const EMPTY_XML = '<?xml version="1.0" encoding="UTF-8"?><rates></rates>';

Deno.serve(() => {
  return new Response(cachedXml ?? EMPTY_XML, { headers: XML_HEADERS });
});