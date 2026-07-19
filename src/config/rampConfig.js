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

// Minimum transaction amounts — provider requires ~$1.30 USD for buy, 2 units for sell.
// NGN threshold set conservatively above the confirmed Quidax minimum (₦2,000 fails, ₦2,500 passes).
export const RAMP_MINIMUMS = {
  buy: { ngn: 2500, ghs: 25 },
  sell: 2,
};

/** Check if an amount is below the provider minimum. Returns false for empty/zero (not a min violation). */
export function isBelowMin(side, amount, currency) {
  const amt = parseFloat(amount);
  if (!amt || amt <= 0) return false;
  if (side === 'buy') return amt < (RAMP_MINIMUMS.buy[currency] || RAMP_MINIMUMS.buy.ngn);
  return amt < RAMP_MINIMUMS.sell;
}

/** User-facing message shown when the amount is below the provider minimum. */
export function minErrorMessage(side) {
  return side === 'buy'
    ? 'Minimum purchase amount is approximately $1.30 USD (or the NGN equivalent).'
    : 'Minimum sell amount is 2 USDT.';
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