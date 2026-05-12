// ChangeNOW API proxy — keeps API key server-side
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const CN_KEY = Deno.env.get("CHANGENOW_API_KEY");
const CN_BASE = "https://api.changenow.io/v2";

async function cnFetch(path, opts = {}) {
  const url = `${CN_BASE}${path}`;
  const res = await fetch(url, {
    ...opts,
    headers: {
      'x-changenow-api-key': CN_KEY,
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { error: text }; }
  if (!res.ok) return { error: json?.message || json?.error || `HTTP ${res.status}`, status: res.status };
  return json;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();
    const { action, params = {} } = body;

    if (action === 'getCurrencies') {
      // Get list of available currencies for exchange
      const data = await cnFetch('/exchange/currencies?active=true&flow=standard');
      if (data.error) return Response.json({ error: data.error }, { status: 400 });
      return Response.json({ data });
    }

    if (action === 'getRate') {
      const { fromCurrency, toCurrency, fromAmount, flow = 'standard' } = params;
      if (!fromCurrency || !toCurrency || !fromAmount) {
        return Response.json({ error: 'Missing required params' }, { status: 400 });
      }
      // ChangeNOW v2 uses legacyTicker as fromCurrency/toCurrency for multi-network coins
      const path = `/exchange/estimated-amount?fromCurrency=${encodeURIComponent(fromCurrency)}&toCurrency=${encodeURIComponent(toCurrency)}&fromAmount=${fromAmount}&flow=${flow}&type=direct`;
      const data = await cnFetch(path);
      if (data.error) return Response.json({ error: data.error }, { status: 400 });
      return Response.json({ data });
    }

    if (action === 'getMinAmount') {
      const { fromCurrency, toCurrency, flow = 'standard' } = params;
      if (!fromCurrency || !toCurrency) {
        return Response.json({ error: 'Missing required params' }, { status: 400 });
      }
      const path = `/exchange/min-amount?fromCurrency=${fromCurrency}&toCurrency=${toCurrency}&flow=${flow}`;
      const data = await cnFetch(path);
      if (data.error) return Response.json({ error: data.error }, { status: 400 });
      return Response.json({ data });
    }

    if (action === 'createExchange') {
      const { fromCurrency, toCurrency, fromAmount, address, flow = 'standard', refundAddress } = params;
      if (!fromCurrency || !toCurrency || !fromAmount || !address) {
        return Response.json({ error: 'Missing required params' }, { status: 400 });
      }
      const payload = { fromCurrency, toCurrency, fromAmount, address, flow };
      if (refundAddress) payload.refundAddress = refundAddress;

      const data = await cnFetch('/exchange', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (data.error) return Response.json({ error: data.error }, { status: 400 });

      // Store in SwapOrder entity using service role
      try {
        const user = await base44.auth.me().catch(() => null);
        await base44.asServiceRole.entities.SwapOrder.create({
          order_id: data.id,
          token: data.id, // CN uses id as token
          user_id: user?.email || null,
          from_currency: (fromCurrency || '').toUpperCase(),
          to_currency: (toCurrency || '').toUpperCase(),
          from_amount: parseFloat(fromAmount),
          to_amount: parseFloat(data.toAmount || 0),
          rate_type: flow === 'fixed-rate' ? 'fixed' : 'float',
          deposit_address: data.payinAddress,
          recipient_address: address,
          status: 'NEW',
          expires_at: data.validUntil || null,
        });
      } catch (dbErr) {
        console.warn('DB save failed (non-fatal):', dbErr.message);
      }

      return Response.json({ data });
    }

    if (action === 'getStatus') {
      const { id } = params;
      if (!id) return Response.json({ error: 'Missing id' }, { status: 400 });
      const data = await cnFetch(`/exchange/by-id?id=${id}`);
      if (data.error) return Response.json({ error: data.error }, { status: 400 });
      return Response.json({ data });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });

  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
});