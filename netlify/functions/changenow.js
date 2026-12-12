import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const API = 'https://api.changenow.io/v2';
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };
const headers = { 'x-changenow-api-key': process.env.CHANGENOW_API_KEY, 'Content-Type': 'application/json' };

// ChangeNOW needs lowercase: BTC -> btc, SOL -> sol
const norm = (c) => String(c || '').toLowerCase().trim();

// Accept every param style the frontend might send:
// { from, to, amount } OR { fromCcy, toCcy, amount } OR { params: { ... } } OR { fromCurrency, toCurrency, fromAmount }
function getParams(p) {
  const src = p?.params || p || {};
  const fromRaw = src.from || src.fromCurrency || src.fromCcy || src.from_asset || src.fromAsset;
  const toRaw = src.to || src.toCurrency || src.toCcy || src.to_asset || src.toAsset;
  const amountRaw = src.amount ?? src.fromAmount ?? src.from_amount ?? src.fromAmountValue;
  let flow = src.flow || 'standard';
  // Map FixedFloat style type: fixed / float -> ChangeNOW flow: fixed / standard
  if (src.type === 'fixed') flow = 'fixed';
  if (src.type === 'float') flow = 'standard';
  if (src.rateType === 'fixed') flow = 'fixed';
  if (src.rateType === 'float') flow = 'standard';
  return {
    from: norm(fromRaw),
    to: norm(toRaw),
    amount: amountRaw,
    flow,
    address: src.address || src.payoutAddress || src.toAddress || '',
    extraId: src.extraId || src.extra_id || '',
    refundAddress: src.refundAddress || src.refund_address || '',
    email: src.email || src.contactEmail || '',
    id: src.id || src.orderId || src.exchangeId || src.provider_order_id || '',
  };
}

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const body = JSON.parse(event.body || '{}');
    const action = body.action;
    const p = getParams(body);

    if (action === 'currencies') {
      const r = await fetch(`${API}/exchange/currencies?active=true`, { headers });
      const data = await r.json();
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    // estimate / getRate / getPrice / rate / price all do the same thing
    if (['estimate', 'getRate', 'getPrice', 'rate', 'price', 'getEstimate'].includes(action)) {
      if (!p.from || !p.to || !p.amount) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Missing from/to/amount' }) };
      }
      const url = `${API}/exchange/estimated-amount?fromCurrency=${p.from}&toCurrency=${p.to}&fromAmount=${p.amount}&flow=${p.flow}`;
      const r = await fetch(url, { headers });
      const data = await r.json();

      if (data?.error || data?.message) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: data.error || data.message, raw: data }) };
      }

      const toAmount = data?.toAmount ?? data?.estimatedAmount ?? data?.to?.amount ?? null;
      // Return every shape the frontend might expect, so it can't miss:
      // - top level toAmount (ChangeNOW style)
      // - data.to.amount (FixedFloat style)
      return {
        statusCode: 200,
        headers: HEADERS,
        body: JSON.stringify({
          ...data,
          toAmount,
          estimatedAmount: toAmount,
          fromAmount: p.amount,
          fromCurrency: p.from,
          toCurrency: p.to,
          flow: p.flow,
          data: {
            from: { amount: p.amount, currency: p.from, code: p.from },
            to: { amount: toAmount, currency: p.to, code: p.to },
          },
        }),
      };
    }

    // min / max limits
    if (['range', 'minAmount', 'limits', 'getLimits', 'getRange', 'minMax'].includes(action)) {
      const r = await fetch(`${API}/exchange/range?fromCurrency=${p.from}&toCurrency=${p.to}&flow=${p.flow}`, { headers });
      const data = await r.json();
      const min = data?.minAmount ?? data?.min ?? null;
      const max = data?.maxAmount ?? data?.max ?? null;
      return {
        statusCode: 200,
        headers: HEADERS,
        body: JSON.stringify({ ...data, min, max, minAmount: min, maxAmount: max, data: { from: { min, max }, to: { min, max } } }),
      };
    }

    if (action === 'create') {
      const r = await fetch(`${API}/exchange`, {
        method: 'POST', headers,
        body: JSON.stringify({
          fromCurrency: p.from, toCurrency: p.to, fromAmount: p.amount,
          address: p.address, extraId: p.extraId || '', refundAddress: p.refundAddress || '',
          contactEmail: p.email || '', flow: p.flow || 'standard',
        }),
      });
      const data = await r.json();
      if (data?.id) {
        try {
          await supabase.from('SwapOrder').insert([{
            reference: `SWX-${data.id.slice(0, 8).toUpperCase()}`,
            provider: 'changenow', provider_order_id: data.id,
            from_asset: p.from, to_asset: p.to, from_amount: p.amount,
            to_amount: data.toAmount, payout_address: p.address,
            email: p.email || null, status: 'waiting',
          }]);
        } catch (_) { /* don't fail the order if DB logging fails */ }
      }
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    if (action === 'status') {
      const r = await fetch(`${API}/exchange/by-id?id=${p.id}`, { headers });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(await r.json()) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown action: ' + action }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
