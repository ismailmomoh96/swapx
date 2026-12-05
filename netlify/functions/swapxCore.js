import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const { action, ...p } = JSON.parse(event.body || '{}');

    if (action === 'recentSwaps') {
      const { data, error } = await supabase.from('RecentSwaps')
        .select('*').order('created_at', { ascending: false }).limit(20);
      if (error) throw error;
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    if (action === 'trackOrder' || action === 'getOrder') {
      const ref = (p.reference || p.id || '').trim();
      if (!ref) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Missing reference' }) };
      const { data, error } = await supabase.from('SwapOrder')
        .select('*').or(`reference.eq.${ref},provider_order_id.eq.${ref},id.eq.${ref}`).single();
      if (error) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Order not found' }) };
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown action' }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
