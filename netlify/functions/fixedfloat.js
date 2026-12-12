import WebSocket from 'ws';
if (!globalThis.WebSocket) globalThis.WebSocket = WebSocket;
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const API = 'https://api.fixedfloat.com/v1';
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };

function sign(body) {
  return crypto.createHmac('sha256', process.env.FIXEDFLOAT_API_SECRET)
    .update(JSON.stringify(body)).digest('hex');
}

async function ff(path, body) {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: {
      'X-API-KEY': process.env.FIXEDFLOAT_API_KEY,
      'X-API-SIGN': sign(body),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  return res.json();
}

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const { action, ...p } = JSON.parse(event.body || '{}');

    if (action === 'currencies') {
      const res = await fetch(`${API}/getCurrencies`, { method: 'POST', headers: { 'X-API-KEY': process.env.FIXEDFLOAT_API_KEY, 'X-API-SIGN': sign({}), 'Content-Type': 'application/json' }, body: '{}' });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(await res.json()) };
    }

    if (action === 'price') {
      const data = await ff('/getPrice', { fromCcy: p.from, toCcy: p.to, fromQty: String(p.amount), type: p.type || 'fixed' });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    if (action === 'create') {
      const data = await ff('/createOrder', {
        fromCcy: p.from, toCcy: p.to, fromQty: String(p.amount),
        toAddress: p.address, type: p.type || 'fixed', extraId: p.extraId || '',
      });
      if (data?.data?.id) {
        await supabase.from('SwapOrder').insert([{
          reference: `SWX-${data.data.id.slice(0, 8).toUpperCase()}`,
          provider: 'fixedfloat', provider_order_id: data.data.id,
          from_asset: p.from, to_asset: p.to, from_amount: p.amount,
          to_amount: data.data.toQty, payout_address: p.address,
          email: p.email || null, status: 'pending',
        }]);
      }
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    if (action === 'status') {
      const data = await ff('/getOrder', { id: p.id, token: p.token });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown action' }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
