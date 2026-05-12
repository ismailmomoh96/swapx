/**
 * Fiat currencies configuration
 * Supported currencies by TransFi for on-ramp
 */

export const FIAT_CURRENCIES = {
  USD: {
    code: 'USD',
    name: 'US Dollar',
    symbol: '$',
    countries: ['US', 'CA'],
  },
  CAD: {
    code: 'CAD',
    name: 'Canadian Dollar',
    symbol: '$',
    countries: ['CA'],
  },
  GBP: {
    code: 'GBP',
    name: 'British Pound',
    symbol: '£',
    countries: ['GB'],
  },
  EUR: {
    code: 'EUR',
    name: 'Euro',
    symbol: '€',
    countries: ['DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'PL', 'SE'],
  },
  AUD: {
    code: 'AUD',
    name: 'Australian Dollar',
    symbol: '$',
    countries: ['AU', 'NZ'],
  },
  NZD: {
    code: 'NZD',
    name: 'New Zealand Dollar',
    symbol: '$',
    countries: ['NZ'],
  },
  SGD: {
    code: 'SGD',
    name: 'Singapore Dollar',
    symbol: '$',
    countries: ['SG'],
  },
  JPY: {
    code: 'JPY',
    name: 'Japanese Yen',
    symbol: '¥',
    countries: ['JP'],
  },
  INR: {
    code: 'INR',
    name: 'Indian Rupee',
    symbol: '₹',
    countries: ['IN'],
  },
  BRL: {
    code: 'BRL',
    name: 'Brazilian Real',
    symbol: 'R$',
    countries: ['BR'],
  },
  PHP: {
    code: 'PHP',
    name: 'Philippine Peso',
    symbol: '₱',
    countries: ['PH'],
  },
  IDR: {
    code: 'IDR',
    name: 'Indonesian Rupiah',
    symbol: 'Rp',
    countries: ['ID'],
  },
  THB: {
    code: 'THB',
    name: 'Thai Baht',
    symbol: '฿',
    countries: ['TH'],
  },
  VND: {
    code: 'VND',
    name: 'Vietnamese Dong',
    symbol: '₫',
    countries: ['VN'],
  },
  MYR: {
    code: 'MYR',
    name: 'Malaysian Ringgit',
    symbol: 'RM',
    countries: ['MY'],
  },
  NGN: {
    code: 'NGN',
    name: 'Nigerian Naira',
    symbol: '₦',
    countries: ['NG'],
  },
  KES: {
    code: 'KES',
    name: 'Kenyan Shilling',
    symbol: 'KSh',
    countries: ['KE'],
  },
  ZAR: {
    code: 'ZAR',
    name: 'South African Rand',
    symbol: 'R',
    countries: ['ZA'],
  },
  GHS: {
    code: 'GHS',
    name: 'Ghanaian Cedi',
    symbol: '₵',
    countries: ['GH'],
  },
};

/**
 * Get fiat currency by code
 */
export function getFiatCurrency(code) {
  return FIAT_CURRENCIES[code];
}

/**
 * Get fiat currencies for a country
 */
export function getFiatCurrenciesForCountry(countryCode) {
  return Object.values(FIAT_CURRENCIES)
    .filter(currency => currency.countries.includes(countryCode));
}

/**
 * Get default fiat currency for a country
 */
export function getDefaultFiatForCountry(countryCode) {
  const currencies = getFiatCurrenciesForCountry(countryCode);
  return currencies.length > 0 ? currencies[0].code : 'USD';
}

/**
 * Format amount with currency symbol
 */
export function formatCurrency(amount, currencyCode) {
  const currency = getFiatCurrency(currencyCode);
  if (!currency) return `${amount} ${currencyCode}`;
  return `${currency.symbol}${amount}`;
}