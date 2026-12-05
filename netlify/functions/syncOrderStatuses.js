import { createClient } from '@supabase/supabase-js';
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const { data: orders, error } = await supabase.from('SwapOrder').select('*').in('status', ['pending', 'waiting', 'processing']).limit(50);
    if (error) throw error;

    let updated = 0;
    for (const o of orders) {
      if (o.provider === 'changenow') {
        const r = await fetch(`https://api.changenow.io/v2/exchange/by-id?id=${o.provider_order_id}`, { headers: { 'x-changenow-api-key': process.env.CHANGENOW_API_KEY } });
        const d = await r.json();
        if (d?.status && d.status !== o.status) {
          await supabase.from('SwapOrder').update({ status: d.status, updated_at: new Date().toISOString() }).eq('id', o.id);
          updated++;
        }
      }
    }
    return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true, checked: orders.length, updated }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
