import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };
const headers = { 'api-key': process.env.TRANSFI_API_KEY, 'Content-Type': 'application/json' };

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const { action, ...p } = JSON.parse(event.body || '{}');

    if (action === 'quote') {
      const r = await fetch('https://api.transfi.com/api/v1/quote', { method: 'POST', headers, body: JSON.stringify({ fromCurrency: p.from, toCurrency: p.to, amount: p.amount }) });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(await r.json()) };
    }

    if (action === 'create') {
      const r = await fetch('https://api.transfi.com/api/v1/order', {
        method: 'POST', headers,
        body: JSON.stringify({ fromCurrency: p.from, toCurrency: p.to, amount: p.amount, walletAddress: p.address, email: p.email, redirectUrl: p.redirectUrl || '' }),
      });
      const data = await r.json();
      if (data?.data?.orderId) {
        await supabase.from('SwapOrder').insert([{ reference: `SWX-TF-${data.data.orderId.slice(0, 8).toUpperCase()}`, provider: 'transfi', provider_order_id: data.data.orderId, from_asset: p.from, to_asset: p.to, from_amount: p.amount, payout_address: p.address, email: p.email || null, status: 'pending' }]);
      }
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    if (action === 'status') {
      const r = await fetch(`https://api.transfi.com/api/v1/order/${p.id}`, { headers });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(await r.json()) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown action' }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
