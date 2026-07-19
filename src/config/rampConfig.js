/**
 * Quidax Ramp — static configuration
 * Countries, stablecoins, and blockchain networks supported by the Ramp API.
 * Reference: https://docs.quidax.io/docs/supported-crypto-assets
 */

export const RAMP_COUNTRIES = [
  { code: 'NG', name: 'Nigeria', currency: 'ngn', flag: '🇳🇬', dial: '+234' },
  { code: 'GH', name: 'Ghana', currency: 'ghs', flag: '🇬🇭', dial: '+233' },
];

export const RAMP_STABLECOINS = [
  { code: 'usdt', name: 'Tether', symbol: 'USDT', networks: ['bep20', 'erc20', 'solana', 'trc20', 'celo'] },
  { code: 'usdc', name: 'USD Coin', symbol: 'USDC', networks: ['bep20', 'erc20', 'solana', 'trc20'] },
];

export const NETWORK_LABELS = {
  bep20: 'BEP20 (BSC)',
  erc20: 'ERC20 (Ethereum)',
  solana: 'Solana',
  trc20: 'TRC20 (Tron)',
  celo: 'Celo',
  polygon: 'Polygon',
  base: 'Base',
  ton: 'TON',
  lsk: 'Lisk',
};

export function networkLabel(code) {
  return NETWORK_LABELS[code] || code?.toUpperCase();
}

export function countryByCode(code) {
  return RAMP_COUNTRIES.find(c => c.code === code) || RAMP_COUNTRIES[0];
}

export function countryByCurrency(currency) {
  return RAMP_COUNTRIES.find(c => c.currency === currency) || RAMP_COUNTRIES[0];
}

export function coinByCode(code) {
  return RAMP_STABLECOINS.find(c => c.code === code) || RAMP_STABLECOINS[0];
}

export function networksForCoin(code) {
  return coinByCode(code)?.networks || [];
}

export const RAMP_NETWORK_META = {
  trc20: { badge: 'TRX', display: 'TRC20' },
  erc20: { badge: 'ETH', display: 'ERC20' },
  bep20: { badge: 'BSC', display: 'BEP20' },
  solana: { badge: 'SOL', display: 'Solana' },
  celo: { badge: 'CELO', display: 'Celo' },
};

// SwapX spread applied on top of the live Quidax rate (per USDT, in fiat currency).
// Buy:  SwapX rate = Quidax rate + ₦20 → user pays more fiat per USDT
// Sell: SwapX rate = Quidax rate - ₦30 → user receives less fiat per USDT
export const BUY_SPREAD = 20;
export const SELL_SPREAD = 30;

/** Apply SwapX buy spread — user receives less crypto for the same fiat. */
export function applyBuySpread(fiatAmount, quidaxToAmount) {
  const fa = parseFloat(fiatAmount);
  const qt = parseFloat(quidaxToAmount);
  if (!qt || qt <= 0 || !fa || fa <= 0) return { receiveAmount: 0, rate: 0 };
  const quidaxRate = fa / qt;
  const swapxRate = quidaxRate + BUY_SPREAD;
  return { receiveAmount: fa / swapxRate, rate: swapxRate };
}

/** Apply SwapX sell spread — user receives less fiat for the same crypto. */
export function applySellSpread(tokenAmount, quidaxToAmount) {
  const ta = parseFloat(tokenAmount);
  const qt = parseFloat(quidaxToAmount);
  if (!qt || qt <= 0 || !ta || ta <= 0) return { receiveAmount: 0, rate: 0 };
  const quidaxRate = qt / ta;
  const swapxRate = quidaxRate - SELL_SPREAD;
  return { receiveAmount: ta * swapxRate, rate: swapxRate };
}

/** Expand stablecoins into per-network asset entries matching the Swap CoinPicker format. */
export function rampStablecoinAssets() {
  const assets = [];
  for (const coin of RAMP_STABLECOINS) {
    for (const network of coin.networks) {
      const meta = RAMP_NETWORK_META[network];
      if (!meta) continue;
      assets.push({
        legacyTicker: `${coin.code}${network}`,
        ticker: coin.code,
        name: `${coin.name} (${meta.display})`,
        network: meta.badge,
      });
    }
  }
  return assets;
}

/** Parse a legacyTicker (e.g. "usdttrc20") into { token, network } for API calls. */
export function parseRampAsset(legacyTicker) {
  const NETWORK_SUFFIXES = ['trc20', 'erc20', 'bep20', 'solana', 'celo'];
  const lt = (legacyTicker || '').toLowerCase();
  for (const s of NETWORK_SUFFIXES) {
    if (lt.endsWith(s) && lt.length > s.length) {
      return { token: lt.slice(0, -s.length), network: s };
    }
  }
  return { token: lt || 'usdt', network: null };
}