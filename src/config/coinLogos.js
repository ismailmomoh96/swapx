/**
 * Coin logo mapping system
 * Maps cryptocurrency symbols to logo URLs/sources
 */

export const COIN_LOGOS = {
  BTC: { name: 'Bitcoin', emoji: '₿', color: '#F7931A' },
  ETH: { name: 'Ethereum', emoji: '◆', color: '#627EEA' },
  USDT: { name: 'Tether', emoji: '₮', color: '#26A17B' },
  USDC: { name: 'USD Coin', emoji: '$', color: '#2775CA' },
  SOL: { name: 'Solana', emoji: '◎', color: '#9945FF' },
  BNB: { name: 'BNB', emoji: '⬡', color: '#F3BA2F' },
  XRP: { name: 'XRP', emoji: '✕', color: '#23292F' },
  LTC: { name: 'Litecoin', emoji: 'Ł', color: '#345D9D' },
  DOGE: { name: 'Dogecoin', emoji: 'Ð', color: '#BA9F33' },
  ADA: { name: 'Cardano', emoji: '₳', color: '#0033FF' },
  TRX: { name: 'Tron', emoji: '◉', color: '#EB0029' },
};

/**
 * Get logo data for a coin
 */
export function getCoinLogo(symbol) {
  return COIN_LOGOS[symbol] || { name: symbol, emoji: '●', color: '#666' };
}

/**
 * Get coin emoji
 */
export function getCoinEmoji(symbol) {
  return getCoinLogo(symbol).emoji;
}

/**
 * Get coin color
 */
export function getCoinColor(symbol) {
  return getCoinLogo(symbol).color;
}