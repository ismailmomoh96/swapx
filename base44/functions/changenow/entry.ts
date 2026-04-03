import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

const API_KEY = Deno.env.get("CHANGENOW_API_KEY");
const BASE_URL = "https://api.changenow.io/v2";

async function cnRequest(endpoint, method = 'GET', body = null) {
  const options = {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-changenow-api-key': API_KEY,
    },
  };
  if (body) options.body = JSON.stringify(body);
  const res = await fetch(`${BASE_URL}${endpoint}`, options);
  return res.json();
}

Deno.serve(async (req) => {
  const { action, params } = await req.json();

  if (action === 'getCurrencies') {
    const data = await cnRequest('/exchange/currencies?active=true&flow=standard');
    return Response.json({ data });
  }

  if (action === 'getMinAmount') {
    const { fromCcy, toCcy } = params;
    const fromTicker = fromCcy.toLowerCase().split('_')[0];
    const toTicker = toCcy.toLowerCase().split('_')[0];
    const fromNetwork = fromCcy.includes('_') ? fromCcy.split('_')[1].toLowerCase() : undefined;
    const toNetwork = toCcy.includes('_') ? toCcy.split('_')[1].toLowerCase() : undefined;
    let url = `/exchange/min-amount?fromCurrency=${fromTicker}&toCurrency=${toTicker}&flow=standard`;
    if (fromNetwork) url += `&fromNetwork=${fromNetwork}`;
    if (toNetwork) url += `&toNetwork=${toNetwork}`;
    const data = await cnRequest(url);
    return Response.json(data);
  }

  if (action === 'getRate') {
    const { fromCcy, toCcy, amount } = params;
    const fromTicker = fromCcy.toLowerCase().split('_')[0];
    const toTicker = toCcy.toLowerCase().split('_')[0];
    const fromNetwork = fromCcy.includes('_') ? fromCcy.split('_')[1].toLowerCase() : undefined;
    const toNetwork = toCcy.includes('_') ? toCcy.split('_')[1].toLowerCase() : undefined;
    let url = `/exchange/estimated-amount?fromCurrency=${fromTicker}&toCurrency=${toTicker}&fromAmount=${amount}&flow=standard&type=direct`;
    if (fromNetwork) url += `&fromNetwork=${fromNetwork}`;
    if (toNetwork) url += `&toNetwork=${toNetwork}`;
    const data = await cnRequest(url);
    return Response.json(data);
  }

  if (action === 'createOrder') {
    const { fromCcy, toCcy, amount, toAddress, refundAddress } = params;
    const fromTicker = fromCcy.toLowerCase().split('_')[0];
    const toTicker = toCcy.toLowerCase().split('_')[0];
    const fromNetwork = fromCcy.includes('_') ? fromCcy.split('_')[1].toLowerCase() : undefined;
    const toNetwork = toCcy.includes('_') ? toCcy.split('_')[1].toLowerCase() : undefined;
    const body = {
      fromCurrency: fromTicker,
      toCurrency: toTicker,
      fromAmount: parseFloat(amount),
      address: toAddress,
      flow: 'standard',
      type: 'direct',
    };
    if (fromNetwork) body.fromNetwork = fromNetwork;
    if (toNetwork) body.toNetwork = toNetwork;
    if (refundAddress) body.refundAddress = refundAddress;
    const data = await cnRequest('/exchange', 'POST', body);
    return Response.json(data);
  }

  if (action === 'getOrder') {
    const { id } = params;
    const data = await cnRequest(`/exchange/by-id?id=${id}`);
    return Response.json(data);
  }

  return Response.json({ error: 'Unknown action' }, { status: 400 });
});