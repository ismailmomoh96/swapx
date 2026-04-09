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

function toXmlItem(item) {
  return `
  <item>
    <from>${item.from}</from>
    <to>${item.to}</to>
    <in>${item.in}</in>
    <out>${item.out}</out>
    <amount>${item.amount}</amount>
    <min>${item.min}</min>
    <max>${item.max}</max>
  </item>`;
}

const FALLBACK_ITEM = {
  from: 'BTC', to: 'USDT',
  in: 1, out: 60000,
  amount: 1000000, min: 0.001, max: 10,
};

Deno.serve(async (req) => {
  try { await req.json(); } catch { /* no body */ }

  // Always start with fallback
  const items = [FALLBACK_ITEM];

  // Try to fetch ff.io pairs and append them
  try {
    const cciesData = await ffRequest('/ccies', {});
    const allCoins = cciesData?.data
      ? (Array.isArray(cciesData.data) ? cciesData.data : Object.values(cciesData.data))
      : [];

    if (allCoins.length > 0) {
      const codes = allCoins.map(c => c.code).filter(Boolean);
      const anchors = ['BTC', 'USDTTRC20', 'ETH'];
      const pairs = [];
      const seen = new Set();

      for (const anchor of anchors) {
        if (!codes.includes(anchor)) continue;
        for (const code of codes) {
          if (code === anchor) continue;
          for (const [f, t] of [[anchor, code], [code, anchor]]) {
            const key = `${f}|${t}`;
            if (!seen.has(key)) { seen.add(key); pairs.push({ from: f, to: t }); }
          }
        }
      }

      const BATCH = 20;
      for (let i = 0; i < pairs.length; i += BATCH) {
        const batch = pairs.slice(i, i + BATCH);
        const results = await Promise.allSettled(
          batch.map(({ from, to }) =>
            ffRequest('/price', {
              fromCcy: from, toCcy: to,
              amount: 1, direction: 'from', type: 'float', refcode: 'd8a7z5wb',
            }).then(d => ({ from, to, d }))
          )
        );

        for (const result of results) {
          if (result.status !== 'fulfilled') continue;
          const { from, to, d } = result.value;
          if (d?.code !== 0 || !d?.data) continue;
          const { from: fd, to: td } = d.data;
          if (!fd || !td) continue;
          items.push({
            from, to,
            in: parseFloat(fd.amount) || 1,
            out: parseFloat(td.amount) || 0,
            amount: parseFloat(td.max) || 0,
            min: parseFloat(fd.min) || 0,
            max: parseFloat(fd.max) || 0,
          });
        }
      }
    }
  } catch {
    // ff.io fetch failed — fallback only, that's fine
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rates>${items.map(toXmlItem).join('')}\n</rates>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
});