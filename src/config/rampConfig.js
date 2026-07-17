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

export function coinByCode(code) {
  return RAMP_STABLECOINS.find(c => c.code === code) || RAMP_STABLECOINS[0];
}

export function networksForCoin(code) {
  return coinByCode(code)?.networks || [];
}