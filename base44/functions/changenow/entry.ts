import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

const API_KEY = Deno.env.get("CHANGENOW_API_KEY");
const BASE_URL = "https://api.changenow.io/v1";

// Normalize FixedFloat-style codes to ChangeNOW format
function normalizeCcy(code) {
  const map = {
    'USDTTRC': 'usdttrc20',
    'USDTERC': 'usdterc20',
    'USDTSOL': 'usdtsol',
    'USDTBSC': 'usdtbsc',
    'USDTMATIC': 'usdtmatic',
  };
  return map[code.toUpperCase()] || code.toLowerCase();
}

async function cnFetch(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, options);
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const text = await res.text();
    console.error('[CN] non-JSON:', res.status, text.slice(0, 200));
    return { error: `ChangeNOW API error (HTTP ${res.status})` };
  }
  return res.json();
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const { action, params } = await req.json();

    if (action === 'getRate') {
      const { fromCcy, toCcy, amount } = params;
      const from = normalizeCcy(fromCcy);
      const to = normalizeCcy(toCcy);
      const pair = `${from}_${to}`;

      const [minRes, estRes] = await Promise.all([
        cnFetch(`/min-amount/${pair}?api_key=${API_KEY}&fixed=true`),
        cnFetch(`/exchange-amount/${parseFloat(amount)}/${pair}?api_key=${API_KEY}&fixed=true`),
      ]);

      if (minRes.error || estRes.error || estRes.message) {
        return Response.json({
          code: -1,
          msg: minRes.error || estRes.error || estRes.message || 'Fixed rate not available for this pair',
        });
      }

      return Response.json({
        code: 0,
        data: {
          from: { min: minRes.minAmount, max: null, amount: parseFloat(amount), currency: fromCcy },
          to: { amount: estRes.estimatedAmount, currency: toCcy },
          rate: parseFloat(amount) > 0 ? estRes.estimatedAmount / parseFloat(amount) : 0,
        },
      });
    }

    if (action === 'createOrder') {
      const { fromCcy, toCcy, amount, toAddress, email, userId, userAgent, language, fromAmount, toAmount } = params;
      const from = normalizeCcy(fromCcy);
      const to = normalizeCcy(toCcy);

      const body = JSON.stringify({
        from,
        to,
        address: toAddress,
        amount: parseFloat(amount),
        flow: 'fixed-rate',
        ...(email ? { contactEmail: email } : {}),
      });

      const data = await cnFetch(`/transactions/fixed-rate/${API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });

      if (data.error || data.message || !data.id) {
        return Response.json({ code: -1, msg: data.error || data.message || 'Failed to create ChangeNOW order' });
      }

      // Save to DB in background
      const saveRecord = async () => {
        await base44.asServiceRole.entities.SwapOrder.create({
          order_id: data.id,
          token: data.id,
          user_id: userId || null,
          email: email || null,
          from_currency: fromCcy,
          to_currency: toCcy,
          from_amount: parseFloat(fromAmount || amount),
          to_amount: parseFloat(toAmount || data.amount || 0),
          rate_type: 'fixed',
          deposit_address: data.payinAddress || null,
          recipient_address: toAddress,
          status: 'NEW',
          provider: 'changenow',
          user_agent: userAgent || null,
          language: language || null,
        });
      };
      saveRecord().catch(() => {});

      return Response.json({
        code: 0,
        data: {
          id: data.id,
          token: data.id,
          from: { address: data.payinAddress, amount: parseFloat(fromAmount || amount), currency: fromCcy },
          to: { address: toAddress, amount: data.amount, currency: toCcy },
          status: 'NEW',
          provider: 'changenow',
        },
      });
    }

    if (action === 'getOrder') {
      const { id } = params;
      const data = await cnFetch(`/transactions/${id}?api_key=${API_KEY}`);
      if (data.error) {
        return Response.json({ code: -1, msg: data.error });
      }
      return Response.json({ code: 0, data });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('changenow error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});