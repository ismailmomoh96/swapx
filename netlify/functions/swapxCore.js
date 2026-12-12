import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const body = JSON.parse(event.body || '{}');
    const action = body.action;
    // Accept every param name the Track page might send
    const src = body.params || body;
    const rawRef = src.reference || src.id || src.orderId || src.order_id || src.orderID || src.orderReference || src.ref || body.reference || body.id || body.orderId || '';

    if (action === 'recentSwaps') {
      const { data, error } = await supabase.from('SwapOrder')
        .select('*').order('created_at', { ascending: false }).limit(20);
      if (error) throw error;
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    if (['trackOrder', 'getOrder', 'track', 'getStatus', 'status', 'getOrderStatus'].includes(action)) {
      const ref = String(rawRef || '').trim();
      if (!ref) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Missing reference' }) };

      // Try every ID format: 6EWPWN, swx-6ewpwn, SWX-6EWPWN, 6ewpwn, etc.
      const upper = ref.toUpperCase();
      const lower = ref.toLowerCase();
      const stripped = upper.replace(/^SWX-/, '').replace(/^SWX-RAMP-/, '');
      const candidates = [...new Set([ref, upper, lower, stripped, stripped.toLowerCase(), `SWX-${stripped}`, `SWX-${stripped.toUpperCase()}`, `SWX-RAMP-${stripped}`])];

      // 1) Look in SwapX database - new orders are saved here by createOrder.js
      for (const cand of candidates) {
        const { data } = await supabase.from('SwapOrder')
          .select('*').or(`reference.eq.${cand},provider_order_id.eq.${cand},id.eq.${cand}`).maybeSingle();
        if (data) {
          return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
        }
      }

      // 2) Case-insensitive try - in case DB has different case
      for (const cand of candidates) {
        const { data } = await supabase.from('SwapOrder')
          .select('*').or(`reference.ilike.${cand},provider_order_id.ilike.${cand}`).limit(1).maybeSingle();
        if (data) {
          return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
        }
      }

      // 3) Fallback: ChangeNOW orders only need ID, no token - try live lookup
      try {
        if (process.env.CHANGENOW_API_KEY) {
          const r = await fetch(`https://api.changenow.io/v1/transactions/${stripped}?apiKey=${process.env.CHANGENOW_API_KEY}`);
          const j = await r.json();
          if (j && j.id) {
            return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ provider: 'changenow', provider_order_id: j.id, status: j.status, reference: j.id, ...j }) };
          }
        }
      } catch (_) {}

      // FixedFloat needs ID + token, so old FixedFloat orders that were never saved can't be found from ID alone
      return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Order not found. If this is an old FixedFloat order, check it on FixedFloat with your Order ID + token. New SwapX orders can be tracked with their SwapX ID.' }) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown action' }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
