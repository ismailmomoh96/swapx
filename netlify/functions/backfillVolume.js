import { createClient } from '@supabase/supabase-js';
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const { data: orders, error } = await supabase.from('SwapOrder').select('from_asset,to_asset,from_amount,created_at').order('created_at', { ascending: false }).limit(100);
    if (error) throw error;

    const recent = orders.map(o => ({ from_asset: o.from_asset, to_asset: o.to_asset, amount: o.from_amount, created_at: o.created_at }));
    await supabase.from('RecentSwaps').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (recent.length) await supabase.from('RecentSwaps').insert(recent);

    return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true, backfilled: recent.length }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
