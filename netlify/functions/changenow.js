import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const API = 'https://api.changenow.io/v2';
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };
const headers = { 'x-changenow-api-key': process.env.CHANGENOW_API_KEY, 'Content-Type': 'application/json' };

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const { action, ...p } = JSON.parse(event.body || '{}');

    if (action === 'currencies') {
      const r = await fetch(`${API}/exchange/currencies?active=true`, { headers });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(await r.json()) };
    }

    if (action === 'estimate') {
      const r = await fetch(`${API}/exchange/estimated-amount?fromCurrency=${p.from}&toCurrency=${p.to}&fromAmount=${p.amount}&flow=${p.flow || 'standard'}`, { headers });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(await r.json()) };
    }

    if (action === 'create') {
      const r = await fetch(`${API}/exchange`, {
        method: 'POST', headers,
        body: JSON.stringify({
          fromCurrency: p.from, toCurrency: p.to, fromAmount: p.amount,
          address: p.address, extraId: p.extraId || '', refundAddress: p.refundAddress || '',
          contactEmail: p.email || '', flow: p.flow || 'standard',
        }),
      });
      const data = await r.json();
      if (data?.id) {
        await supabase.from('SwapOrder').insert([{
          reference: `SWX-${data.id.slice(0, 8).toUpperCase()}`,
          provider: 'changenow', provider_order_id: data.id,
          from_asset: p.from, to_asset: p.to, from_amount: p.amount,
          to_amount: data.toAmount, payout_address: p.address,
          email: p.email || null, status: 'waiting',
        }]);
      }
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    if (action === 'status') {
      const r = await fetch(`${API}/exchange/by-id?id=${p.id}`, { headers });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(await r.json()) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown action' }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
