/**
 * Cryptocurrency assets configuration
 * Supported assets and networks for TransFi on-ramp
 */

export const CRYPTO_ASSETS = {
  BTC: {
    symbol: 'BTC',
    name: 'Bitcoin',
    icon: '₿',
    networks: ['BTC'],
    minAmount: 0.0001,
    maxAmount: 10,
    kycRequired: false,
    defaultNetwork: 'BTC',
  },
  ETH: {
    symbol: 'ETH',
    name: 'Ethereum',
    icon: 'Ξ',
    networks: ['ETH'],
    minAmount: 0.001,
    maxAmount: 100,
    kycRequired: false,
    defaultNetwork: 'ETH',
  },
  USDT: {
    symbol: 'USDT',
    name: 'Tether',
    icon: '₮',
    networks: ['ETH', 'BSC', 'POLYGON', 'TRON'],
    minAmount: 10,
    maxAmount: 100000,
    kycRequired: false,
    defaultNetwork: 'ETH',
  },
  USDC: {
    symbol: 'USDC',
    name: 'USD Coin',
    icon: 'U',
    networks: ['ETH', 'BSC', 'POLYGON'],
    minAmount: 10,
    maxAmount: 100000,
    kycRequired: false,
    defaultNetwork: 'ETH',
  },
  BNB: {
    symbol: 'BNB',
    name: 'BNB',
    icon: 'B',
    networks: ['BSC'],
    minAmount: 0.01,
    maxAmount: 500,
    kycRequired: false,
    defaultNetwork: 'BSC',
  },
  SOL: {
    symbol: 'SOL',
    name: 'Solana',
    icon: '◎',
    networks: ['SOL'],
    minAmount: 0.01,
    maxAmount: 1000,
    kycRequired: false,
    defaultNetwork: 'SOL',
  },
  XRP: {
    symbol: 'XRP',
    name: 'XRP',
    icon: 'X',
    networks: ['XRP'],
    minAmount: 1,
    maxAmount: 50000,
    kycRequired: false,
    defaultNetwork: 'XRP',
  },
  ADA: {
    symbol: 'ADA',
    name: 'Cardano',
    icon: 'A',
    networks: ['CARDANO'],
    minAmount: 1,
    maxAmount: 10000,
    kycRequired: false,
    defaultNetwork: 'CARDANO',
  },
  DOT: {
    symbol: 'DOT',
    name: 'Polkadot',
    icon: '●',
    networks: ['POLKADOT'],
    minAmount: 0.1,
    maxAmount: 5000,
    kycRequired: false,
    defaultNetwork: 'POLKADOT',
  },
  DOGE: {
    symbol: 'DOGE',
    name: 'Dogecoin',
    icon: 'Ð',
    networks: ['DOGE'],
    minAmount: 1,
    maxAmount: 1000000,
    kycRequired: false,
    defaultNetwork: 'DOGE',
  },
};

/**
 * Blockchain networks configuration
 */
export const BLOCKCHAIN_NETWORKS = {
  BTC: {
    id: 'BTC',
    name: 'Bitcoin',
    symbol: 'BTC',
    type: 'utxo',
    chainId: null,
    decimals: 8,
  },
  ETH: {
    id: 'ETH',
    name: 'Ethereum',
    symbol: 'ETH',
    type: 'evm',
    chainId: 1,
    decimals: 18,
  },
  BSC: {
    id: 'BSC',
    name: 'Binance Smart Chain',
    symbol: 'BNB',
    type: 'evm',
    chainId: 56,
    decimals: 18,
  },
  POLYGON: {
    id: 'POLYGON',
    name: 'Polygon',
    symbol: 'MATIC',
    type: 'evm',
    chainId: 137,
    decimals: 18,
  },
  TRON: {
    id: 'TRON',
    name: 'Tron',
    symbol: 'TRX',
    type: 'utxo',
    chainId: null,
    decimals: 6,
  },
  SOL: {
    id: 'SOL',
    name: 'Solana',
    symbol: 'SOL',
    type: 'spl',
    chainId: null,
    decimals: 9,
  },
  XRP: {
    id: 'XRP',
    name: 'XRP Ledger',
    symbol: 'XRP',
    type: 'ledger',
    chainId: null,
    decimals: 6,
  },
  CARDANO: {
    id: 'CARDANO',
    name: 'Cardano',
    symbol: 'ADA',
    type: 'utxo',
    chainId: null,
    decimals: 6,
  },
  POLKADOT: {
    id: 'POLKADOT',
    name: 'Polkadot',
    symbol: 'DOT',
    type: 'substrate',
    chainId: null,
    decimals: 10,
  },
  DOGE: {
    id: 'DOGE',
    name: 'Dogecoin',
    symbol: 'DOGE',
    type: 'utxo',
    chainId: null,
    decimals: 8,
  },
};

/**
 * Get crypto asset by symbol
 */
export function getCryptoAsset(symbol) {
  return CRYPTO_ASSETS[symbol];
}

/**
 * Get blockchain network by id
 */
export function getBlockchainNetwork(networkId) {
  return BLOCKCHAIN_NETWORKS[networkId];
}

/**
 * Get supported networks for an asset
 */
export function getAssetNetworks(symbol) {
  const asset = getCryptoAsset(symbol);
  if (!asset) return [];
  return asset.networks.map(id => getBlockchainNetwork(id)).filter(Boolean);
}

/**
 * Get default network for an asset
 */
export function getDefaultNetworkForAsset(symbol) {
  const asset = getCryptoAsset(symbol);
  return asset?.defaultNetwork || symbol;
}

/**
 * Get all supported assets
 */
export function getAllCryptoAssets() {
  return Object.values(CRYPTO_ASSETS);
}

/**
 * Check if asset requires KYC
 */
export function requiresKYC(symbol) {
  const asset = getCryptoAsset(symbol);
  return asset?.kycRequired || false;
}