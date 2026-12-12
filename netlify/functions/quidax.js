import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };
const headers = { 'Authorization': `Bearer ${process.env.QUIDAX_SECRET_KEY}`, 'Content-Type': 'application/json' };

// USDT (BSC) -> USDT, USDT (ERC20) -> USDT, BTC -> BTC
// Quidax only knows the coin code, not the network
function cleanCoin(c) {
  return String(c || '').trim().split(' ')[0].split('(')[0].split('-')[0].toUpperCase();
}
const lower = (c) => cleanCoin(c).toLowerCase();

function getParams(body) {
  const src = body?.params || body || {};
  const from = src.from || src.fromCurrency || src.fromCcy || src.from_asset || src.fromAsset;
  const to = src.to || src.toCurrency || src.toCcy || src.to_asset || src.toAsset;
  const amount = src.amount ?? src.fromAmount ?? src.from_amount ?? src.volume ?? src.fromQty;
  const toAmount = src.toAmount ?? src.to_amount;
  let side = src.side || '';
  if (!side) {
    // NGN -> crypto = buy, crypto -> NGN = sell
    if (cleanCoin(from) === 'NGN') side = 'buy';
    else side = 'sell';
  }
  return { from: cleanCoin(from), to: cleanCoin(to), amount, toAmount, side, address: src.address || '', email: src.email || '', id: src.id || src.orderId || '' };
}

// Find market price for crypto/NGN. Quidax markets are always crypto+ngn: usdtngn, btcngn
async function getMarketPrice(crypto) {
  const r = await fetch('https://www.quidax.com/api/v1/markets', { headers });
  const j = await r.json();
  const list = Array.isArray(j) ? j : (j?.data || j?.markets || []);
  const want = `${lower(crypto)}ngn`;
  const m = list.find((x) => String(x?.id || x?.market || '').toLowerCase() === want);
  if (!m) return { price: null, market: null, raw: m };
  const ticker = m.ticker || m;
  const price = Number(ticker.last || ticker.last_price || ticker.price || ticker.lastPrice || m.last || m.last_price || m.price);
  return { price: isNaN(price) ? null : price, market: m };
}

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const body = JSON.parse(event.body || '{}');
    const action = body.action;
    const p = getParams(body);

    if (action === 'markets') {
      const r = await fetch('https://www.quidax.com/api/v1/markets', { headers });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(await r.json()) };
    }

    // RATE - this was missing, caused "Unable to fetch rate"
    // Handles: getRate / estimate / price / getPrice / quote / ticker / rate
    if (['getRate', 'estimate', 'price', 'getPrice', 'quote', 'getQuote', 'ticker', 'rate', 'getEstimate'].includes(action)) {
      if (!p.from || !p.to || !p.amount) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Missing from/to/amount' }) };
      }
      // NGN <-> crypto only. Crypto <-> crypto goes via NGN in Quidax.
      const crypto = p.from === 'NGN' ? p.to : p.from;
      const { price } = await getMarketPrice(crypto);
      if (!price) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Low liquidity — Quidax can\'t quote this network/amount. Try another network or amount.' }) };
      }
      const amt = Number(p.amount);
      // NGN -> crypto: divide. Crypto -> NGN: multiply.
      const toAmount = p.from === 'NGN' ? amt / price : amt * price;
      return {
        statusCode: 200, headers: HEADERS,
        body: JSON.stringify({
          price, rate: price, toAmount, estimatedAmount: toAmount,
          fromCurrency: lower(p.from), toCurrency: lower(p.to),
          fromAmount: amt, market: `${lower(crypto)}ngn`,
          data: { from: { amount: amt, currency: lower(p.from) }, to: { amount: toAmount, currency: lower(p.to) } },
        }),
      };
    }

    if (action === 'create') {
      const crypto = p.from === 'NGN' ? p.to : p.from;
      const market = `${lower(crypto)}ngn`;
      // volume is ALWAYS crypto amount for Quidax
      let volume = null;
      if (p.side === 'buy') {
        // Buy: user sent NGN, we need crypto amount
        if (p.toAmount) volume = String(p.toAmount);
        else {
          const { price } = await getMarketPrice(crypto);
          if (!price) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Cannot get price for order' }) };
          volume = String(Number(p.amount) / price);
        }
      } else {
        // Sell: user sent crypto, volume = that crypto amount
        volume = String(p.amount);
      }
      const r = await fetch('https://www.quidax.com/api/v1/users/me/instant_orders', {
        method: 'POST', headers,
        body: JSON.stringify({ market, side: p.side || 'sell', volume }),
      });
      const data = await r.json();
      if (data?.data?.id) {
        try {
          await supabase.from('SwapOrder').insert([{ reference: `SWX-QDX-${data.data.id.slice(0, 8).toUpperCase()}`, provider: 'quidax', provider_order_id: data.data.id, from_asset: p.from, to_asset: p.to, from_amount: p.amount, email: p.email || null, status: 'pending' }]);
        } catch (_) {}
      }
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    if (action === 'status') {
      const r = await fetch(`https://www.quidax.com/api/v1/users/me/instant_orders/${p.id}`, { headers });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(await r.json()) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown action: ' + action }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
