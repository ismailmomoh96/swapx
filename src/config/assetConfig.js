/**
 * Centralized asset configuration system
 * Supports multiple providers: TransFi, ChangeNOW, MoonPay, AlchemyPay
 * Easily scalable for 300+ assets
 */

const CRYPTO_ASSETS = {
  BTC: {
    name: 'Bitcoin',
    symbol: 'BTC',
    networks: ['BTC'],
    providers: ['transfi', 'changenow'],
  },
  ETH: {
    name: 'Ethereum',
    symbol: 'ETH',
    networks: ['ERC20'],
    providers: ['transfi', 'changenow'],
  },
  USDT: {
    name: 'Tether',
    symbol: 'USDT',
    networks: ['ERC20', 'TRC20', 'BEP20'],
    providers: ['transfi', 'changenow'],
  },
  USDC: {
    name: 'USD Coin',
    symbol: 'USDC',
    networks: ['ERC20', 'BEP20'],
    providers: ['transfi', 'changenow'],
  },
  SOL: {
    name: 'Solana',
    symbol: 'SOL',
    networks: ['SOL'],
    providers: ['changenow'],
  },
  BNB: {
    name: 'BNB',
    symbol: 'BNB',
    networks: ['BEP20', 'BSC'],
    providers: ['transfi', 'changenow'],
  },
  XRP: {
    name: 'XRP',
    symbol: 'XRP',
    networks: ['XRP'],
    providers: ['changenow'],
  },
  LTC: {
    name: 'Litecoin',
    symbol: 'LTC',
    networks: ['LTC'],
    providers: ['changenow'],
  },
  DOGE: {
    name: 'Dogecoin',
    symbol: 'DOGE',
    networks: ['DOGE'],
    providers: ['changenow'],
  },
  ADA: {
    name: 'Cardano',
    symbol: 'ADA',
    networks: ['ADA'],
    providers: ['changenow'],
  },
  TRX: {
    name: 'Tron',
    symbol: 'TRX',
    networks: ['TRX'],
    providers: ['changenow'],
  },
};

const FIAT_CURRENCIES = {
  USD: { name: 'US Dollar', symbol: 'USD' },
  EUR: { name: 'Euro', symbol: 'EUR' },
  GBP: { name: 'British Pound', symbol: 'GBP' },
  CAD: { name: 'Canadian Dollar', symbol: 'CAD' },
  AUD: { name: 'Australian Dollar', symbol: 'AUD' },
};

const PAYMENT_METHODS = {
  card: { name: 'Credit/Debit Card', code: 'card' },
  bank: { name: 'Bank Transfer', code: 'bank' },
  wire: { name: 'Wire Transfer', code: 'wire' },
};

const BLOCKCHAIN_NETWORKS = {
  BTC:    { name: 'Bitcoin', code: 'btc', type: 'utxo' },
  ETH:    { name: 'Ethereum', code: 'eth', type: 'evm' },
  ERC20:  { name: 'Ethereum (ERC20)', code: 'ethereum', type: 'evm' },
  BEP20:  { name: 'Binance Smart Chain', code: 'bsc', type: 'evm' },
  BSC:    { name: 'Binance Smart Chain', code: 'bsc', type: 'evm' },
  TRC20:  { name: 'Tron (TRC20)', code: 'trx', type: 'utxo' },
  TRX:    { name: 'Tron', code: 'trx', type: 'utxo' },
  SOL:    { name: 'Solana', code: 'sol', type: 'spl' },
  XRP:    { name: 'XRP Ledger', code: 'xrp', type: 'ripple' },
  LTC:    { name: 'Litecoin', code: 'ltc', type: 'utxo' },
  DOGE:   { name: 'Dogecoin', code: 'doge', type: 'utxo' },
  ADA:    { name: 'Cardano', code: 'cardano', type: 'utxo' },
};

const PROVIDERS = {
  transfi: {
    name: 'TransFi',
    slug: 'transfi',
    supportedCryptos: ['BTC', 'ETH', 'USDT', 'USDC', 'BNB'],
    supportedFiats: ['USD', 'EUR', 'GBP', 'CAD'],
    supportedPayments: ['card', 'bank'],
  },
  changenow: {
    name: 'ChangeNOW',
    slug: 'changenow',
    supportedCryptos: Object.keys(CRYPTO_ASSETS),
    supportedFiats: ['USD'],
    supportedPayments: ['card'],
  },
  moonpay: {
    name: 'MoonPay',
    slug: 'moonpay',
    supportedCryptos: ['BTC', 'ETH', 'USDT', 'USDC', 'SOL', 'BNB'],
    supportedFiats: ['USD', 'EUR', 'GBP'],
    supportedPayments: ['card', 'bank'],
  },
  alchemypay: {
    name: 'AlchemyPay',
    slug: 'alchemypay',
    supportedCryptos: ['BTC', 'ETH', 'USDT', 'BNB'],
    supportedFiats: ['USD'],
    supportedPayments: ['card'],
  },
};

export {
  CRYPTO_ASSETS,
  FIAT_CURRENCIES,
  PAYMENT_METHODS,
  BLOCKCHAIN_NETWORKS,
  PROVIDERS,
};