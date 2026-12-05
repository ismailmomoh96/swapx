import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ error: 'POST only' }) };

  try {
    const p = JSON.parse(event.body || '{}');
    if (!p.from_asset || !p.to_asset || !p.amount || !p.payout_address) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Missing from_asset, to_asset, amount or payout_address' }) };
    }

    const reference = `SWX-SELL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    const { data, error } = await supabase.from('SwapOrder').insert([{
      reference,
      provider: 'manual-sell',
      type: 'sell',
      from_asset: p.from_asset, to_asset: p.to_asset,
      from_amount: p.amount, to_amount: p.expected_amount || null,
      payout_address: p.payout_address,
      bank_details: p.bank_details || null,
      email: p.email || null,
      status: 'pending',
    }]).select().single();

    if (error) throw error;
    return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true, order: data, reference }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
