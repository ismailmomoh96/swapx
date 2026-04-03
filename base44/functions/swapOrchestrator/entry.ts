import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

const CHANGENOW_API_KEY = Deno.env.get("CHANGENOW_API_KEY");
const CHANGENOW_BASE_URL = "https://api.changenow.io/v2";
const PROFIT_PERCENT = 0.01;
const CACHE_TTL_MS = 12000;

const cache = new Map();

function getCache(key) {
  const entry = cache.get(key);
  if (entry && Date.now() - entry.timestamp < CACHE_TTL_MS) {
    return entry.value;
  }
  cache.delete(key);
  return null;
}

function setCache(key, value) {
  cache.set(key, { value, timestamp: Date.now() });
}

async function cnRequest(endpoint, params = {}) {
  const url = new URL(`${CHANGENOW_BASE_URL}${endpoint}`);
  url.searchParams.append('apiKey', CHANGENOW_API_KEY);
  Object.entries(params).forEach(([k, v]) => {
    url.searchParams.append(k, v);
  });
  const res = await fetch(url.toString());
  return res.json();
}

async function getRate(fromCcy, toCcy, amount) {
  const cacheKey = `rate:${fromCcy}:${toCcy}:${amount}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;

  const data = await cnRequest('/exchange-range/fixed-rate', {
    fromCurrency: fromCcy.toLowerCase(),
    toCurrency: toCcy.toLowerCase(),
  });

  // If fixed rate doesn't work, try standard rate
  let rateData = data;
  if (!rateData?.minAmount) {
    rateData = await cnRequest('/exchange-rate/fixed-rate', {
      fromCurrency: fromCcy.toLowerCase(),
      toCurrency: toCcy.toLowerCase(),
      amount: parseFloat(amount),
    });
  }

  const normalized = {
    toAmount: rateData?.rate ? parseFloat(amount) * rateData.rate : rateData?.toAmount || 0,
    minAmount: rateData?.minAmount || 0,
    maxAmount: rateData?.maxAmount || null,
  };

  setCache(cacheKey, normalized);
  return normalized;
}

Deno.serve(async (req) => {
  const { action, params } = await req.json();

  try {
    if (action === 'getCurrencies') {
      const data = await cnRequest('/currencies');
      return Response.json(data);
    }

    if (action === 'getRate') {
      const { fromCcy, toCcy, amount } = params;
      const rate = await getRate(fromCcy, toCcy, amount);
      return Response.json(rate);
    }

    if (action === 'getLimits') {
      const { fromCcy, toCcy } = params;
      const data = await cnRequest('/exchange-range/fixed-rate', {
        fromCurrency: fromCcy.toLowerCase(),
        toCurrency: toCcy.toLowerCase(),
      });
      return Response.json({
        min: data?.minAmount || 0,
        max: data?.maxAmount || null,
      });
    }

    if (action === 'createOrder') {
      const { fromCcy, toCcy, amount, toAddress, refundAddress } = params;
      const orderParams = {
        fromCurrency: fromCcy.toLowerCase(),
        toCurrency: toCcy.toLowerCase(),
        fromAmount: parseFloat(amount),
        address: toAddress,
      };
      if (refundAddress) orderParams.refundAddress = refundAddress;

      const data = await cnRequest('/exchange', orderParams, true);
      
      if (data?.error) {
        return Response.json({ error: data.error }, { status: 400 });
      }

      return Response.json(data);
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
});