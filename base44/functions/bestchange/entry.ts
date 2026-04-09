import { createHmac } from 'node:crypto';

const API_KEY = Deno.env.get("FIXEDFLOAT_API_KEY");
const API_SECRET = Deno.env.get("FIXEDFLOAT_API_SECRET");
const BASE_URL = "https://ff.io/api/v2";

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
  return res.json();
}

// Network-specific stablecoin suffixes to keep as-is in BestChange labels
const KEEP_NETWORK_SUFFIX = /^(USDT|USDC|BUSD|DAI|TUSD|USDP)(TRC20|ERC20|BEP20|TRC|ERC|BEP|SOL|AVAX|ARB|OP|TON|POL)$/i;

// Convert FF code to BestChange label:
// - USDTTRC20, USDTERC20, USDTBEP20 → keep as-is (network matters)
// - everything else → strip network suffix, use base ticker
function toBestChangeLabel(code) {
  if (!code) return code;
  if (KEEP_NETWORK_SUFFIX.test(code)) return code.toUpperCase();
  // Strip known network suffixes from non-stablecoin codes
  return code.replace(/(TRC20|ERC20|BEP20|TRC|ERC|BEP|BSC|SOL|POL|ARB|TON|AVAX|OP|NEAR|ALGO|ATOM|FTM|KLAY|ONE|CELO)$/i, '').toUpperCase();
}

// Fetch all currencies, then get live rates for a representative set of pairs
Deno.serve(async (_req) => {
  // 1. Get currency list
  const cciesData = await ffRequest('/ccies', {});
  const allCoins = cciesData?.data
    ? (Array.isArray(cciesData.data) ? cciesData.data : Object.values(cciesData.data))
    : [];

  if (allCoins.length === 0) {
    return new Response('<rates></rates>', {
      headers: { 'Content-Type': 'application/xml; charset=utf-8' },
    });
  }

  const codes = allCoins.map(c => c.code).filter(Boolean);

  // 2. Build pairs: each coin vs USDT (TRC20) and BTC as anchors
  const anchors = ['BTC', 'USDTTRC20', 'ETH'];
  const pairs = [];

  for (const anchor of anchors) {
    if (!codes.includes(anchor)) continue;
    for (const code of codes) {
      if (code === anchor) continue;
      pairs.push({ from: anchor, to: code });
      pairs.push({ from: code, to: anchor });
    }
  }

  // Deduplicate
  const seen = new Set();
  const uniquePairs = pairs.filter(p => {
    const key = `${p.from}|${p.to}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // 3. Fetch rates in parallel (batch to avoid overload)
  const BATCH = 20;
  const items = [];

  for (let i = 0; i < uniquePairs.length; i += BATCH) {
    const batch = uniquePairs.slice(i, i + BATCH);
    const results = await Promise.allSettled(
      batch.map(({ from, to }) =>
        ffRequest('/price', {
          fromCcy: from,
          toCcy: to,
          amount: 1,
          direction: 'from',
          type: 'float',
          refcode: 'd8a7z5wb',
        }).then(d => ({ from, to, d }))
      )
    );

    for (const result of results) {
      if (result.status !== 'fulfilled') continue;
      const { from, to, d } = result.value;
      if (d?.code !== 0 || !d?.data) continue;

      const { from: fromData, to: toData } = d.data;
      if (!fromData || !toData) continue;

      const inAmount = parseFloat(fromData.amount) || 1;
      const outAmount = parseFloat(toData.amount) || 0;
      const min = parseFloat(fromData.min) || 0;
      const max = parseFloat(fromData.max) || 0;
      const reserve = parseFloat(toData.max) || 0;

      items.push({
        from: toBestChangeLabel(from),
        to: toBestChangeLabel(to),
        in: inAmount,
        out: outAmount,
        amount: reserve,
        min,
        max,
      });
    }
  }

  // 4. Build XML
  const xmlItems = items.map(item => `
  <item>
    <from>${item.from}</from>
    <to>${item.to}</to>
    <in>${item.in}</in>
    <out>${item.out}</out>
    <amount>${item.amount}</amount>
    <min>${item.min}</min>
    <max>${item.max}</max>
  </item>`).join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rates>${xmlItems}\n</rates>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
});