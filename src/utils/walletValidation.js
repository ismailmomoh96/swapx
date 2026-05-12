/**
 * Wallet address validation per blockchain network
 */

/**
 * Validate a wallet address based on blockchain network
 */
export function validateWalletAddress(address, networkCode) {
  if (!address || !networkCode) return false;

  const addr = address.trim();

  // EVM chains (Ethereum, BSC, Polygon, etc.)
  if (['eth', 'ethereum', 'bsc', 'polygon'].includes(networkCode?.toLowerCase())) {
    return /^0x[a-fA-F0-9]{40}$/.test(addr);
  }

  // Bitcoin
  if (['btc', 'bitcoin'].includes(networkCode?.toLowerCase())) {
    return /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$|^bc1[a-z0-9]{39,59}$/.test(addr);
  }

  // Solana
  if (['sol', 'solana'].includes(networkCode?.toLowerCase())) {
    return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr);
  }

  // Tron (TRX)
  if (['trx', 'tron'].includes(networkCode?.toLowerCase())) {
    return /^T[a-zA-Z0-9]{33}$/.test(addr);
  }

  // XRP Ledger
  if (['xrp', 'ripple'].includes(networkCode?.toLowerCase())) {
    return /^r[rpshnaf39wBUDNEGHJKLM4PQRST7VWXYZ2bcdeCg65jkm8oFqi1tuvAxyz]{24,34}$/.test(addr);
  }

  // Litecoin
  if (['ltc', 'litecoin'].includes(networkCode?.toLowerCase())) {
    return /^[LM3][a-km-zA-HJ-NP-Z1-9]{26,33}$|^ltc1[a-z0-9]{39,59}$/.test(addr);
  }

  // Dogecoin
  if (['doge', 'dogecoin'].includes(networkCode?.toLowerCase())) {
    return /^D{1}[5-9A-HJ-NP-U]{1}[1-9A-HJ-NP-Za-km-z]{32}$/.test(addr);
  }

  // Cardano
  if (['ada', 'cardano'].includes(networkCode?.toLowerCase())) {
    return /^addr1[a-z0-9]{58}$/.test(addr);
  }

  // Fallback: just check it's not empty
  return addr.length > 10;
}

/**
 * Get validation error message
 */
export function getWalletValidationError(address, networkCode) {
  const networkName = {
    eth: 'Ethereum',
    ethereum: 'Ethereum',
    bsc: 'BSC',
    bitcoin: 'Bitcoin',
    btc: 'Bitcoin',
    sol: 'Solana',
    solana: 'Solana',
    trx: 'Tron',
    tron: 'Tron',
    xrp: 'XRP',
    ripple: 'XRP',
    ltc: 'Litecoin',
    litecoin: 'Litecoin',
    doge: 'Dogecoin',
    dogecoin: 'Dogecoin',
    ada: 'Cardano',
    cardano: 'Cardano',
  }[networkCode?.toLowerCase()] || networkCode;

  if (!address || !address.trim()) {
    return `Enter a valid ${networkName} wallet address`;
  }

  if (!validateWalletAddress(address, networkCode)) {
    return `Invalid ${networkName} wallet address format`;
  }

  return null;
}