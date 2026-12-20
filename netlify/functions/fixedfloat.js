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

// SwapX earnings: fixed afftax 0.4 = 0.4%, float afftax 0.25 = 0.25%
function affiliateFields(type) {
  const refcode = process.env.FIXEDFLOAT_REFCODE;
  if (!refcode) return {};
  return { refcode, afftax: type === 'fixed' ? 0.4 : 0.25 };
}

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const raw = JSON.parse(event.body || '{}');
    const action = raw.action;
    // Accept BOTH shapes:
    // 1) flat: { action, fromCcy, toCcy, amount }
    // 2) nested: { action, params: { fromCcy, toCcy, amount } }
    const p = { ...raw, ...(raw.params && typeof raw.params === 'object' ? raw.params : {}) };

    // Accept BOTH namings: fromCcy/from, toCcy/to, amount/fromQty
    const from = p.fromCcy || p.from || p.fromCode;
    const to = p.toCcy || p.to || p.toCode;
    const amount = p.amount ?? p.fromQty ?? p.fromAmount;
    const type = p.type || 'float';

    // --- Currencies: 'currencies' / 'ccies' / 'getCurrencies' ---
    if (action === 'currencies' || action === 'ccies' || action === 'getCurrencies') {
      const data = await ff('/ccies', {});
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    // --- Price / Rate: 'price' / 'getRate' / 'getPrice' ---
    if (action === 'price' || action === 'getRate' || action === 'getPrice') {
      if (!from || !to || amount === undefined || amount === null || amount === '') {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ code: -1, msg: 'Missing from / to / amount' }) };
      }
      const data = await ff('/price', {
        fromCcy: from,
        toCcy: to,
        amount: String(amount),
        direction: 'from',
        type: type,
        ...affiliateFields(type),
      });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    // --- Create order: 'create' / 'createOrder' ---
    if (action === 'create' || action === 'createOrder') {
      const address = p.toAddress || p.address || p.recipient_address || p.payout_address || p.to_address;
      const data = await ff('/create', {
        fromCcy: from,
        toCcy: to,
        amount: String(amount),
        direction: 'from',
        type: type,
        toAddress: address,
        ...affiliateFields(type),
        ...(p.tag || p.extraId ? { tag: String(p.tag || p.extraId) } : {}),
      });
      if (data?.data?.id && supabase) {
        try {
          await supabase.from('SwapOrder').insert([{
            reference: `SWX-${String(data.data.id).slice(0, 8).toUpperCase()}`,
            provider: 'fixedfloat', provider_order_id: data.data.id,
            from_asset: from, to_asset: to, from_amount: amount,
            to_amount: data.data.to?.amount || null, payout_address: address,
            email: p.email || null, status: 'pending',
          }]);
        } catch (_dbErr) {
          // Don't fail the order if the DB log fails
        }
      }
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    // --- Emergency choice: 'emergency' ---
    if (action === 'emergency') {
      const id = p.id || p.orderId || p.order_id;
      const token = p.token;
      const choice = String(p.choice || '').toUpperCase();
      if (!id || !token || !['EXCHANGE', 'REFUND'].includes(choice)) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Missing id / token / choice' }) };
      }
      if (choice === 'REFUND' && !p.address) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Refund address is required' }) };
      }
      const data = await ff('/emergency', {
        id, token, choice,
        ...(choice === 'REFUND' ? { address: p.address } : {}),
        ...(p.tag ? { tag: String(p.tag) } : {}),
      });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    // --- Order status: 'status' / 'getOrder' / 'order' ---
    if (action === 'status' || action === 'getOrder' || action === 'order') {
      const id = p.id || p.orderId || p.order_id;
      const token = p.token;
      const data = await ff('/order', { id, token });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown action' }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}