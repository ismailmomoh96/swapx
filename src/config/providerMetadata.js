/**
 * Provider Metadata Configuration
 * Centralized source of truth for provider capabilities
 * Supports fallbacks when provider APIs are unavailable
 */

export const PROVIDER_CONFIGS = {
  transfi: {
    name: 'TransFi',
    slug: 'transfi',
    apiUrl: 'https://sandbox-api.transfi.com/v3', // Update to prod when ready
    hasMetadataApi: false, // Set to true once TransFi releases public metadata API
    metadataEndpoint: null, // /v3/metadata or similar when available
    capabilities: {
      // Fallback configs — used when API is unavailable
      countries: {
        US: {
          fiatCurrencies: ['USD'],
          paymentMethods: ['card', 'bank', 'wire'],
          kycRequired: true,
          minAmount: 10,
          maxAmount: 50000,
          supportedAssets: ['BTC', 'ETH', 'USDT', 'USDC', 'BNB'],
        },
        CA: {
          fiatCurrencies: ['CAD'],
          paymentMethods: ['card', 'bank'],
          kycRequired: true,
          minAmount: 15,
          maxAmount: 40000,
          supportedAssets: ['BTC', 'ETH', 'USDT', 'USDC'],
        },
        GB: {
          fiatCurrencies: ['GBP'],
          paymentMethods: ['card', 'bank'],
          kycRequired: true,
          minAmount: 10,
          maxAmount: 40000,
          supportedAssets: ['BTC', 'ETH', 'USDT', 'USDC'],
        },
        EU: {
          fiatCurrencies: ['EUR'],
          paymentMethods: ['card', 'bank'],
          kycRequired: true,
          minAmount: 10,
          maxAmount: 50000,
          supportedAssets: ['BTC', 'ETH', 'USDT', 'USDC'],
        },
        AU: {
          fiatCurrencies: ['AUD'],
          paymentMethods: ['card', 'bank'],
          kycRequired: true,
          minAmount: 20,
          maxAmount: 60000,
          supportedAssets: ['BTC', 'ETH', 'USDT', 'USDC'],
        },
      },
      assets: {
        BTC: {
          name: 'Bitcoin',
          networks: ['BTC'],
          kycGated: false,
          minOrder: 0.0001,
        },
        ETH: {
          name: 'Ethereum',
          networks: ['ERC20'],
          kycGated: false,
          minOrder: 0.01,
        },
        USDT: {
          name: 'Tether',
          networks: ['ERC20', 'TRC20', 'BEP20'],
          kycGated: false,
          minOrder: 10,
        },
        USDC: {
          name: 'USD Coin',
          networks: ['ERC20', 'BEP20'],
          kycGated: false,
          minOrder: 10,
        },
        BNB: {
          name: 'BNB',
          networks: ['BSC'],
          kycGated: false,
          minOrder: 0.01,
        },
      },
      networkDetails: {
        BTC: { name: 'Bitcoin', code: 'btc', type: 'utxo' },
        ETH: { name: 'Ethereum', code: 'eth', type: 'evm' },
        ERC20: { name: 'Ethereum (ERC20)', code: 'ethereum', type: 'evm' },
        TRC20: { name: 'Tron (TRC20)', code: 'trx', type: 'utxo' },
        BEP20: { name: 'Binance Smart Chain', code: 'bsc', type: 'evm' },
        BSC: { name: 'Binance Smart Chain', code: 'bsc', type: 'evm' },
      },
      paymentMethods: {
        card: { name: 'Credit/Debit Card', code: 'card' },
        bank: { name: 'Bank Transfer', code: 'bank' },
        wire: { name: 'Wire Transfer', code: 'wire' },
      },
      fiatCurrencies: {
        USD: { name: 'US Dollar', symbol: '$' },
        CAD: { name: 'Canadian Dollar', symbol: '$' },
        GBP: { name: 'British Pound', symbol: '£' },
        EUR: { name: 'Euro', symbol: '€' },
        AUD: { name: 'Australian Dollar', symbol: '$' },
      },
    },
  },
  changenow: {
    name: 'ChangeNOW',
    slug: 'changenow',
    apiUrl: 'https://api.changenow.io',
    hasMetadataApi: true,
    metadataEndpoint: '/v2/currencies',
    capabilities: {
      countries: {
        US: {
          fiatCurrencies: ['USD'],
          paymentMethods: ['card'],
          kycRequired: false,
          minAmount: 5,
          maxAmount: 100000,
          supportedAssets: ['BTC', 'ETH', 'SOL', 'USDT', 'USDC', 'BNB', 'XRP'],
        },
      },
      assets: {
        BTC: { name: 'Bitcoin', networks: ['BTC'], kycGated: false },
        ETH: { name: 'Ethereum', networks: ['ERC20'], kycGated: false },
        SOL: { name: 'Solana', networks: ['SOL'], kycGated: false },
        USDT: { name: 'Tether', networks: ['ERC20', 'TRC20', 'BEP20'], kycGated: false },
        USDC: { name: 'USD Coin', networks: ['ERC20'], kycGated: false },
        BNB: { name: 'BNB', networks: ['BSC'], kycGated: false },
        XRP: { name: 'XRP', networks: ['XRP'], kycGated: false },
      },
    },
  },
};

/**
 * Country region mapping for geolocation
 */
export const COUNTRY_REGIONS = {
  US: { name: 'United States', region: 'americas', code: 'US' },
  CA: { name: 'Canada', region: 'americas', code: 'CA' },
  GB: { name: 'United Kingdom', region: 'europe', code: 'GB' },
  DE: { name: 'Germany', region: 'europe', code: 'DE' },
  FR: { name: 'France', region: 'europe', code: 'FR' },
  IT: { name: 'Italy', region: 'europe', code: 'IT' },
  ES: { name: 'Spain', region: 'europe', code: 'ES' },
  AU: { name: 'Australia', region: 'apac', code: 'AU' },
  NZ: { name: 'New Zealand', region: 'apac', code: 'NZ' },
  SG: { name: 'Singapore', region: 'apac', code: 'SG' },
  JP: { name: 'Japan', region: 'apac', code: 'JP' },
  HK: { name: 'Hong Kong', region: 'apac', code: 'HK' },
};

/**
 * Restricted jurisdictions (KYC-only, limited features, etc.)
 */
export const RESTRICTED_JURISDICTIONS = {
  KR: { name: 'South Korea', reason: 'Regulatory restrictions' },
  CN: { name: 'China', reason: 'Crypto ban' },
  IR: { name: 'Iran', reason: 'Sanctions' },
};