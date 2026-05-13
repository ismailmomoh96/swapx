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

// Build query params supporting both v2 (ticker+network) and legacy (ticker only)
function ccyParams(prefix, ticker, network) {
  let p = `${prefix}Currency=${encodeURIComponent(ticker)}`;
  if (network && network !== ticker) p += `&${prefix}Network=${encodeURIComponent(network)}`;
  return p;
}

async function getMinAmount(fromTicker, toTicker, fromNetwork, toNetwork) {
  console.log(`[ChangeNOW] Fetching min amount for ${fromTicker}(${fromNetwork}) → ${toTicker}(${toNetwork})`);
  const q = `${ccyParams('from', fromTicker, fromNetwork)}&${ccyParams('to', toTicker, toNetwork)}&flow=standard`;
  const res = await fetch(`${BASE}/exchange/min-amount?${q}`, { headers: headers() });
  const data = await res.json();
  return data;
}

async function getEstimate(fromTicker, toTicker, fromAmount, fromNetwork, toNetwork) {
  console.log(`[ChangeNOW] Fetching swap rate: ${fromAmount} ${fromTicker}(${fromNetwork}) → ${toTicker}(${toNetwork})`);
  const q = `${ccyParams('from', fromTicker, fromNetwork)}&${ccyParams('to', toTicker, toNetwork)}&fromAmount=${fromAmount}&flow=standard&type=direct`;
  const res = await fetch(`${BASE}/exchange/estimated-amount?${q}`, { headers: headers() });
  const data = await res.json();
  return data;
}

async function createTransaction(fromTicker, toTicker, fromAmount, address, refundAddress, fromNetwork, toNetwork) {
  console.log(`[ChangeNOW] Creating transaction: ${fromAmount} ${fromTicker}(${fromNetwork}) → ${toTicker}(${toNetwork})`);
  const body = {
    fromCurrency: fromTicker,
    toCurrency: toTicker,
    fromAmount,
    address,
    flow: 'standard',
    type: 'direct',
  };
  // Only include refundAddress if explicitly provided — it must match the FROM network.
  // Never default it to the recipient (TO) address as that causes cross-network validation errors.
  if (refundAddress) body.refundAddress = refundAddress;
  if (fromNetwork && fromNetwork !== fromTicker) body.fromNetwork = fromNetwork;
  if (toNetwork && toNetwork !== toTicker) body.toNetwork = toNetwork;
  const res = await fetch(`${BASE}/exchange`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(body),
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
        result = await getMinAmount(params.fromCurrency, params.toCurrency, params.fromNetwork, params.toNetwork);
        break;
      case 'getEstimate':
        result = await getEstimate(params.fromCurrency, params.toCurrency, params.fromAmount, params.fromNetwork, params.toNetwork);
        break;
      case 'createTransaction':
        result = await createTransaction(
          params.fromCurrency, params.toCurrency,
          params.fromAmount, params.address, params.refundAddress,
          params.fromNetwork, params.toNetwork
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