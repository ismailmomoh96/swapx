// backfillVolume — recalculates order_volume_usd for DONE orders where it's missing or 0
// Fetches current BTC/ETH/USDT prices from CoinGecko to estimate USD value

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const COINGECKO_IDS = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  USDT: 'tether',
  SOL: 'solana',
  BNB: 'binancecoin',
  LTC: 'litecoin',
  XRP: 'ripple',
  DOGE: 'dogecoin',
  TRX: 'tron',
  MATIC: 'matic-network',
  USDC: 'usd-coin',
};

async function fetchPrices(symbols) {
  const ids = [...new Set(symbols.map(s => COINGECKO_IDS[s]).filter(Boolean))];
  if (!ids.length) return {};
  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(',')}&vs_currencies=usd`;
  const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
  if (!res.ok) return {};
  return await res.json();
}

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);

  const user = await base44.auth.me();
  if (user?.role !== 'admin') {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  // Fetch all DONE orders
  const allDone = await base44.asServiceRole.entities.SwapOrder.filter({ status: 'DONE' }, '-created_date', 10000);

  // Filter only those missing or zero volume
  const toFix = (allDone || []).filter(o => !o.order_volume_usd || o.order_volume_usd <= 0);

  if (!toFix.length) {
    return Response.json({ updated: 0, message: 'All completed orders already have volume data.' });
  }

  // Collect all unique from_currency symbols
  const symbols = [...new Set(toFix.map(o => o.from_currency).filter(Boolean))];

  // Fetch current prices
  const prices = await fetchPrices(symbols);

  let updated = 0;
  let skipped = 0;

  await Promise.all(toFix.map(async (order) => {
    const symbol = order.from_currency;
    const geckoId = COINGECKO_IDS[symbol];
    const usdPrice = geckoId ? prices[geckoId]?.usd : null;

    if (!usdPrice || !order.from_amount) {
      skipped++;
      return;
    }

    const volumeUsd = parseFloat(order.from_amount) * usdPrice;
    await base44.asServiceRole.entities.SwapOrder.update(order.id, {
      order_volume_usd: volumeUsd,
      profit_estimate: volumeUsd * 0.005,
    });
    updated++;
  }));

  return Response.json({
    updated,
    skipped,
    total: toFix.length,
    message: `Updated ${updated} orders, skipped ${skipped} (unknown currency).`,
  });
});