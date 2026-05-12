// ChangeNOW API proxy — used exclusively by the /us page swap flow
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const API_KEY = Deno.env.get("CHANGENOW_API_KEY");
const BASE = "https://api.changenow.io/v2";

const headers = () => ({
  'Content-Type': 'application/json',
  'x-changenow-api-key': API_KEY,
});

async function getCurrencies() {
  console.log('[ChangeNOW] Fetching available currencies');
  const res = await fetch(`${BASE}/exchange/currencies?active=true&flow=standard`, { headers: headers() });
  const data = await res.json();
  return data;
}

async function getMinAmount(fromCurrency, toCurrency) {
  console.log(`[ChangeNOW] Fetching min amount for ${fromCurrency} → ${toCurrency}`);
  const res = await fetch(
    `${BASE}/exchange/min-amount?fromCurrency=${fromCurrency}&toCurrency=${toCurrency}&flow=standard`,
    { headers: headers() }
  );
  const data = await res.json();
  return data;
}

async function getEstimate(fromCurrency, toCurrency, fromAmount) {
  console.log(`[ChangeNOW] Fetching swap rate: ${fromAmount} ${fromCurrency} → ${toCurrency}`);
  const res = await fetch(
    `${BASE}/exchange/estimated-amount?fromCurrency=${fromCurrency}&toCurrency=${toCurrency}&fromAmount=${fromAmount}&flow=standard&type=direct`,
    { headers: headers() }
  );
  const data = await res.json();
  return data;
}

async function createTransaction(fromCurrency, toCurrency, fromAmount, address, refundAddress) {
  console.log(`[ChangeNOW] Creating transaction: ${fromAmount} ${fromCurrency} → ${toCurrency}`);
  const res = await fetch(`${BASE}/exchange`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      fromCurrency,
      toCurrency,
      fromAmount,
      address,
      refundAddress: refundAddress || address,
      flow: 'standard',
      type: 'direct',
    }),
  });
  const data = await res.json();
  return data;
}

async function getTransaction(id) {
  console.log(`[ChangeNOW] Fetching transaction status: ${id}`);
  const res = await fetch(`${BASE}/exchange/by-id?id=${id}`, { headers: headers() });
  const data = await res.json();
  return data;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();
    const { action, params = {} } = body;

    let result;

    switch (action) {
      case 'getCurrencies':
        result = await getCurrencies();
        break;
      case 'getMinAmount':
        result = await getMinAmount(params.fromCurrency, params.toCurrency);
        break;
      case 'getEstimate':
        result = await getEstimate(params.fromCurrency, params.toCurrency, params.fromAmount);
        break;
      case 'createTransaction':
        result = await createTransaction(
          params.fromCurrency, params.toCurrency,
          params.fromAmount, params.address, params.refundAddress
        );
        break;
      case 'getTransaction':
        result = await getTransaction(params.id);
        break;
      default:
        return Response.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }

    return Response.json(result);
  } catch (error) {
    console.error('[ChangeNOW] Error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});