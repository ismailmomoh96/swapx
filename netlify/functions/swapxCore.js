import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const body = JSON.parse(event.body || '{}');
    const action = body.action;
    const src = body.params || body;
    const rawRef = src.reference || src.id || src.orderId || src.order_id || src.orderID || src.orderReference || src.ref || body.reference || body.id || body.orderId || '';

    if (action === 'listMyOrders') {
      const emailRaw = src.email || src.user_email || src.userEmail || src.created_by || body.email || body.user_email || '';
      const email = String(emailRaw || '').trim().toLowerCase();
      if (!email) {
        return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ orders: [] }) };
      }

      const matchesEmail = (o) => {
        if (!o) return false;
        const vals = [o.created_by, o.user_email, o.email, o.userEmail];
        return vals.some(v => v && String(v).toLowerCase() === email);
      };

      let swaps = [];
      try {
        // FIX: Don't order by created_at here - your table uses created_date.
        // We sort in JS below, so this can't fail anymore.
        const { data } = await supabase.from('SwapOrder').select('*').limit(200);
        swaps = (data || []).filter(matchesEmail).map(o => ({
          ...o,
          kind: 'swap',
          order_type: 'swap',
          provider: o.provider || 'FixedFloat',
          created_date: o.created_date || o.created_at || null,
          created_at: o.created_at || o.created_date || null,
        }));
      } catch (e) {
        console.error('[swapxCore] listMyOrders swaps failed:', e.message);
      }

      let ramps = [];
      try {
        const { data } = await supabase.from('QuidaxRampOrder').select('*').limit(200);
        ramps = (data || []).filter(matchesEmail).map(o => {
          const rawType = String(o.type || o.order_type || o.side || o.kind || '').toLowerCase();
          const isBuy = rawType.includes('buy');
          const isSell = rawType.includes('sell');
          const kind = isBuy ? 'buy' : isSell ? 'sell' : 'ramp';
          const fiatCcy = o.fiat_currency || o.fiatCurrency || 'NGN';
          const cryptoCcy = o.crypto_currency || o.cryptoCurrency || o.currency || o.to_currency || o.from_currency || '';
          const fiatAmt = o.fiat_amount ?? o.fiatAmount ?? o.amount ?? null;
          const cryptoAmt = o.crypto_amount ?? o.cryptoAmount ?? o.crypto_amt ?? o.to_amount ?? null;

          return {
            ...o,
            kind,
            order_type: kind,
            provider: 'Quidax Ramp',
            order_id: o.order_id || o.provider_order_id || o.reference || o.id,
            from_currency: isBuy ? fiatCcy : cryptoCcy,
            to_currency: isBuy ? cryptoCcy : fiatCcy,
            from_amount: isBuy ? fiatAmt : cryptoAmt,
            to_amount: isBuy ? cryptoAmt : fiatAmt,
            created_date: o.created_date || o.created_at || null,
            created_at: o.created_at || o.created_date || null,
          };
        });
      } catch (e) {
        console.error('[swapxCore] listMyOrders ramp failed:', e.message);
      }

      const all = [...swaps, ...ramps].sort((a, b) => {
        const da = new Date(a.created_date || a.created_at || 0).getTime();
        const db = new Date(b.created_date || b.created_at || 0).getTime();
        return db - da;
      }).slice(0, 100);

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ orders: all }) };
    }

    if (action === 'recentSwaps') {
      const { data, error } = await supabase.from('SwapOrder').select('*').limit(20);
      if (error) throw error;
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    if (['trackOrder', 'getOrder', 'track', 'getStatus', 'status', 'getOrderStatus'].includes(action)) {
      const ref = String(rawRef || '').trim();
      if (!ref) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Missing reference' }) };
      const upper = ref.toUpperCase();
      const lower = ref.toLowerCase();
      const stripped = upper.replace(/^SWX-/, '').replace(/^SWX-RAMP-/, '');
      const candidates = [...new Set([ref, upper, lower, stripped, stripped.toLowerCase(), `SWX-${stripped}`, `SWX-${stripped.toUpperCase()}`, `SWX-RAMP-${stripped}`])];

      for (const cand of candidates) {
        const { data } = await supabase.from('SwapOrder').select('*').or(`order_id.eq.${cand},reference.eq.${cand},provider_order_id.eq.${cand},id.eq.${cand}`).maybeSingle();
        if (data) return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
      }
      for (const cand of candidates) {
        const { data } = await supabase.from('SwapOrder').select('*').or(`reference.ilike.${cand},provider_order_id.ilike.${cand},order_id.ilike.${cand}`).limit(1).maybeSingle();
        if (data) return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
      }
      for (const cand of candidates) {
        const { data } = await supabase.from('QuidaxRampOrder').select('*').or(`order_id.eq.${cand},reference.eq.${cand},provider_order_id.eq.${cand},id.eq.${cand}`).maybeSingle();
        if (data) return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ ...data, provider: 'Quidax Ramp', kind: 'ramp' }) };
      }
      try {
        if (process.env.CHANGENOW_API_KEY) {
          const r = await fetch(`https://api.changenow.io/v1/transactions/${stripped}?apiKey=${process.env.CHANGENOW_API_KEY}`);
          const j = await r.json();
          if (j && j.id) return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ provider: 'changenow', provider_order_id: j.id, status: j.status, reference: j.id, ...j }) };
        }
      } catch (_) {}
      return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Order not found. If this is an old FixedFloat order, check it on FixedFloat with your Order ID + token. New SwapX orders can be tracked with their SwapX ID.' }) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown action' }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}