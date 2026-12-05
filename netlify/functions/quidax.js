import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };
const headers = { 'Authorization': `Bearer ${process.env.QUIDAX_SECRET_KEY}`, 'Content-Type': 'application/json' };

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const { action, ...p } = JSON.parse(event.body || '{}');

    if (action === 'markets') {
      const r = await fetch('https://www.quidax.com/api/v1/markets', { headers });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(await r.json()) };
    }

    if (action === 'create') {
      const r = await fetch('https://www.quidax.com/api/v1/users/me/instant_orders', {
        method: 'POST', headers,
        body: JSON.stringify({ market: `${p.from.toLowerCase()}${p.to.toLowerCase()}`, side: p.side || 'sell', volume: String(p.amount) }),
      });
      const data = await r.json();
      if (data?.data?.id) {
        await supabase.from('SwapOrder').insert([{ reference: `SWX-QDX-${data.data.id.slice(0, 8).toUpperCase()}`, provider: 'quidax', provider_order_id: data.data.id, from_asset: p.from, to_asset: p.to, from_amount: p.amount, email: p.email || null, status: 'pending' }]);
      }
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    if (action === 'status') {
      const r = await fetch(`https://www.quidax.com/api/v1/users/me/instant_orders/${p.id}`, { headers });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(await r.json()) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown action' }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
