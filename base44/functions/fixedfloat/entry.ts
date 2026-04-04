import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';
import { createHmac } from 'node:crypto';

const API_KEY = Deno.env.get("FIXEDFLOAT_API_KEY");
const API_SECRET = Deno.env.get("FIXEDFLOAT_API_SECRET");
const BASE_URL = "https://ff.io/api/v2";

function sign(body) {
  return createHmac('sha256', API_SECRET).update(body).digest('hex');
}

async function ffRequest(endpoint, params = {}) {
  const body = JSON.stringify(params);
  const signature = sign(body);
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
      'X-API-KEY': API_KEY,
      'X-API-SIGN': signature,
    },
    body,
  });
  return res.json();
}

Deno.serve(async (req) => {
  const { action, params } = await req.json();

  if (action === 'getCurrencies') {
    const data = await ffRequest('/ccies', {});
    return Response.json(data);
  }

  if (action === 'getRate') {
    const { fromCcy, toCcy, amount, type } = params;
    const data = await ffRequest('/price', {
      fromCcy,
      toCcy,
      amount: parseFloat(amount),
      direction: 'from',
      type: type || 'float',
      refcode: 'd8a7z5wb',
    });
    return Response.json(data);
  }

  if (action === 'createOrder') {
    const { fromCcy, toCcy, amount, type, toAddress, refundAddress } = params;
    const orderParams = {
      fromCcy,
      toCcy,
      amount: parseFloat(amount),
      direction: 'from',
      type: type || 'float',
      toAddress,
      refcode: 'd8a7z5wb',
    };
    if (refundAddress) orderParams.refundAddress = refundAddress;
    const data = await ffRequest('/create', orderParams);
    return Response.json(data);
  }

  if (action === 'getOrder') {
    const { id, token } = params;
    const data = await ffRequest('/order', { id, token });
    return Response.json(data);
  }

  return Response.json({ error: 'Unknown action' }, { status: 400 });
});