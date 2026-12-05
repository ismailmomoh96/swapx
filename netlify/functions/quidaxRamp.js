import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };
const headers = { 'Authorization': `Bearer ${process.env.QUIDAX_SECRET_KEY}`, 'Content-Type': 'application/json' };

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const { action, ...p } = JSON.parse(event.body || '{}');

    if (action === 'create') {
      const r = await fetch('https://www.quidax.com/api/v1/ramp/orders', {
        method: 'POST', headers,
        body: JSON.stringify({ type: p.type || 'buy', from_currency: p.from, to_currency: p.to, amount: p.amount, wallet_address: p.address, bank_account: p.bank_account || null, email: p.email }),
      });
      const data = await r.json();
      if (data?.data?.id) {
        await supabase.from('SwapOrder').insert([{ reference: `SWX-RAMP-${data.data.id.slice(0, 8).toUpperCase()}`, provider: 'quidax-ramp', provider_order_id: data.data.id, from_asset: p.from, to_asset: p.to, from_amount: p.amount, payout_address: p.address || null, email: p.email || null, status: 'pending' }]);
      }
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    if (action === 'status') {
      const r = await fetch(`https://www.quidax.com/api/v1/ramp/orders/${p.id}`, { headers });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(await r.json()) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown action' }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
