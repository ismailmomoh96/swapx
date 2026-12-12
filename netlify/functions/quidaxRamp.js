import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };
const headers = { 'Authorization': `Bearer ${process.env.QUIDAX_SECRET_KEY}`, 'Content-Type': 'application/json' };

// USDT (BSC) -> coin: USDT, network: BEP20
// USDT (ERC20) -> coin: USDT, network: ERC20
// USDT (TRC20) -> coin: USDT, network: TRC20
function parseCoin(raw) {
  const s = String(raw || '').trim();
  const coin = s.split(' ')[0].split('(')[0].split('-')[0].toUpperCase();
  let network = '';
  const m = s.match(/\(([^)]+)\)/);
  if (m) network = m[1].trim().toUpperCase();
  // Map SwapX network names to Quidax Ramp network names
  if (network === 'BSC' || network === 'BNB' || network === 'BEP20') network = 'BEP20';
  if (network === 'ETH' || network === 'ERC20') network = 'ERC20';
  if (network === 'TRX' || network === 'TRC20') network = 'TRC20';
  if (network === 'SOL' || network === 'SOLANA') network = 'Solana';
  return { coin, network };
}

function getParams(body) {
  const src = body?.params || body || {};
  const fromRaw = src.from || src.from_currency || src.fromCurrency || src.fromCcy || src.from_asset;
  const toRaw = src.to || src.to_currency || src.toCurrency || src.toCcy || src.to_asset;
  const fromP = parseCoin(fromRaw);
  const toP = parseCoin(toRaw);
  const amount = src.amount ?? src.fromAmount ?? src.from_amount ?? src.fromQty ?? src.volume;
  const address = src.address || src.wallet_address || src.walletAddress || src.toAddress || src.payout_address || src.payoutAddress || src.to_address || '';
  const type = src.type || src.side || src.flow || (fromP.coin === 'NGN' ? 'buy' : 'sell');
  return {
    from: fromP.coin.toLowerCase(), to: toP.coin.toLowerCase(),
    fromCoin: fromP.coin, toCoin: toP.coin,
    toNetwork: toP.network, fromNetwork: fromP.network,
    amount, address,
    bank_account: src.bank_account || src.bankAccount || null,
    email: src.email || src.contactEmail || '',
    id: src.id || src.orderId || src.order_id || '',
  };
}

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const body = JSON.parse(event.body || '{}');
    const action = body.action;
    const p = getParams(body);

    // RATE / QUOTE - was missing, caused "Unable to fetch rate" if Buy tab asks Ramp for rate
    if (['getRate', 'estimate', 'price', 'getPrice', 'quote', 'getQuote', 'rate', 'ticker'].includes(action)) {
      if (!p.from || !p.to || !p.amount) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Missing from/to/amount' }) };
      }
      const crypto = p.from === 'ngn' ? p.to : p.from;
      const r = await fetch('https://www.quidax.com/api/v1/markets', { headers });
      const j = await r.json();
      const list = Array.isArray(j) ? j : (j?.data || []);
      const m = list.find((x) => String(x?.id || '').toLowerCase() === `${crypto}ngn`);
      const ticker = m?.ticker || m || {};
      const price = Number(ticker.last || ticker.last_price || ticker.price || m?.last || m?.price);
      if (!price || isNaN(price)) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Low liquidity — Quidax can\'t quote this network/amount. Try another network or amount.' }) };
      }
      const amt = Number(p.amount);
      const toAmount = p.from === 'ngn' ? amt / price : amt * price;
      return {
        statusCode: 200, headers: HEADERS,
        body: JSON.stringify({ price, rate: price, toAmount, estimatedAmount: toAmount, fromAmount: amt, fromCurrency: p.from, toCurrency: p.to, data: { from: { amount: amt }, to: { amount: toAmount } } }),
      };
    }

    if (action === 'create') {
      const r = await fetch('https://www.quidax.com/api/v1/ramp/orders', {
        method: 'POST', headers,
        body: JSON.stringify({
          type: p.type || 'buy',
          from_currency: p.from, to_currency: p.to, amount: p.amount,
          wallet_address: p.address, bank_account: p.bank_account || null, email: p.email,
          // Keep network for Ramp - BSC = BEP20, ETH = ERC20, etc.
          ...(p.toNetwork ? { network: p.toNetwork, to_network: p.toNetwork } : {}),
        }),
      });
      const data = await r.json();
      if (data?.data?.id) {
        try {
          await supabase.from('SwapOrder').insert([{ reference: `SWX-RAMP-${data.data.id.slice(0, 8).toUpperCase()}`, provider: 'quidax-ramp', provider_order_id: data.data.id, from_asset: p.from, to_asset: p.to, from_amount: p.amount, payout_address: p.address || null, email: p.email || null, status: 'pending' }]);
        } catch (_) {}
      }
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    if (action === 'status') {
      const r = await fetch(`https://www.quidax.com/api/v1/ramp/orders/${p.id}`, { headers });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(await r.json()) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown action: ' + action }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
