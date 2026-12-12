import WebSocket from 'ws';
if (!globalThis.WebSocket) globalThis.WebSocket = WebSocket;
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = (supabaseUrl && supabaseKey)
  ? createClient(supabaseUrl, supabaseKey)
  : null;

const API = 'https://ff.io/api/v2';
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };

function sign(body) {
  const secret = process.env.FIXEDFLOAT_API_SECRET || '';
  return crypto.createHmac('sha256', secret)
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
    const raw = JSON.parse(event.body || '{}');
    // Accept flat OR nested { params: {...} }
    const p = { ...raw, ...(raw.params && typeof raw.params === 'object' ? raw.params : {}) };

    const from = p.fromCcy || p.from || p.from_currency || p.fromCurrency;
    const to = p.toCcy || p.to || p.to_currency || p.toCurrency;
    const amount = p.amount ?? p.fromQty ?? p.fromAmount;
    const address = p.toAddress || p.address || p.recipient_address || p.recipientAddress || p.payout_address || p.to_address;
    const email = p.email || null;
    const type = p.type || p.rateType || 'float';
    const provider = (p.provider || 'fixedfloat').toString().toLowerCase();

    if (!from || !to || !amount) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Missing from / to / amount' }) };
    }
    if (!address) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Recipient address is required' }) };
    }

    // For now Create Swap on the FixedFloat tab uses FixedFloat.
    // If a future tab sends provider=changenow, it will be handled there.
    if (provider !== 'fixedfloat' && provider !== 'ff') {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown provider: ' + provider }) };
    }

    const data = await ff('/create', {
      fromCcy: from,
      toCcy: to,
      amount: String(amount),
      direction: 'from',
      type: type,
      toAddress: address,
      ...(p.tag || p.extraId ? { tag: String(p.tag || p.extraId) } : {}),
    });

    // FixedFloat returned an error - pass its message back so the site can show it
    if (!data || data.code !== 0) {
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ error: data?.msg || 'FixedFloat order failed' }) };
    }

    const order = data.data;

    // Attach email for status updates, if given
    if (email && order?.id && order?.token) {
      try {
        await ff('/setEmail', { id: order.id, token: order.token, email });
      } catch (_e) {}
    }

    // Log to Supabase - don't fail the order if logging fails
    if (supabase && order?.id) {
      try {
        await supabase.from('SwapOrder').insert([{
          reference: `SWX-${String(order.id).slice(0, 8).toUpperCase()}`,
          provider: 'fixedfloat', provider_order_id: order.id,
          from_asset: from, to_asset: to, from_amount: amount,
          to_amount: order.to?.amount || null, payout_address: address,
          email: email, status: 'pending',
        }]);
      } catch (_dbErr) {}
    }

    // Shape the site expects: { id, token, payinAddress, expectedAmount, receiveAmount, expiresAt }
    return {
      statusCode: 200,
      headers: HEADERS,
      body: JSON.stringify({
        id: order.id,
        token: order.token,
        payinAddress: order.from?.address,
        payinTag: order.from?.tag || null,
        expectedAmount: order.from?.amount,
        receiveAmount: order.to?.amount,
        expiresAt: order.time?.expiration || null,
        from: from,
        to: to,
      }),
    };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
