/**
 * TransFi-supported countries configuration
 * Source of truth for region availability and localization
 */

export const COUNTRIES = {
  // North America
  US: {
    code: 'US',
    name: 'United States',
    flag: '🇺🇸',
    fiatCurrency: 'USD',
    region: 'americas',
    restricted: false,
  },
  CA: {
    code: 'CA',
    name: 'Canada',
    flag: '🇨🇦',
    fiatCurrency: 'CAD',
    region: 'americas',
    restricted: false,
  },

  // Europe
  GB: {
    code: 'GB',
    name: 'United Kingdom',
    flag: '🇬🇧',
    fiatCurrency: 'GBP',
    region: 'europe',
    restricted: false,
  },
  DE: {
    code: 'DE',
    name: 'Germany',
    flag: '🇩🇪',
    fiatCurrency: 'EUR',
    region: 'europe',
    restricted: false,
  },
  FR: {
    code: 'FR',
    name: 'France',
    flag: '🇫🇷',
    fiatCurrency: 'EUR',
    region: 'europe',
    restricted: false,
  },
  IT: {
    code: 'IT',
    name: 'Italy',
    flag: '🇮🇹',
    fiatCurrency: 'EUR',
    region: 'europe',
    restricted: false,
  },
  ES: {
    code: 'ES',
    name: 'Spain',
    flag: '🇪🇸',
    fiatCurrency: 'EUR',
    region: 'europe',
    restricted: false,
  },
  NL: {
    code: 'NL',
    name: 'Netherlands',
    flag: '🇳🇱',
    fiatCurrency: 'EUR',
    region: 'europe',
    restricted: false,
  },
  BE: {
    code: 'BE',
    name: 'Belgium',
    flag: '🇧🇪',
    fiatCurrency: 'EUR',
    region: 'europe',
    restricted: false,
  },
  PL: {
    code: 'PL',
    name: 'Poland',
    flag: '🇵🇱',
    fiatCurrency: 'EUR',
    region: 'europe',
    restricted: false,
  },
  SE: {
    code: 'SE',
    name: 'Sweden',
    flag: '🇸🇪',
    fiatCurrency: 'EUR',
    region: 'europe',
    restricted: false,
  },

  // Africa
  NG: {
    code: 'NG',
    name: 'Nigeria',
    flag: '🇳🇬',
    fiatCurrency: 'NGN',
    region: 'africa',
    restricted: false,
  },
  KE: {
    code: 'KE',
    name: 'Kenya',
    flag: '🇰🇪',
    fiatCurrency: 'KES',
    region: 'africa',
    restricted: false,
  },
  ZA: {
    code: 'ZA',
    name: 'South Africa',
    flag: '🇿🇦',
    fiatCurrency: 'ZAR',
    region: 'africa',
    restricted: false,
  },
  GH: {
    code: 'GH',
    name: 'Ghana',
    flag: '🇬🇭',
    fiatCurrency: 'GHS',
    region: 'africa',
    restricted: false,
  },

  // Asia-Pacific
  AU: {
    code: 'AU',
    name: 'Australia',
    flag: '🇦🇺',
    fiatCurrency: 'AUD',
    region: 'apac',
    restricted: false,
  },
  NZ: {
    code: 'NZ',
    name: 'New Zealand',
    flag: '🇳🇿',
    fiatCurrency: 'NZD',
    region: 'apac',
    restricted: false,
  },
  SG: {
    code: 'SG',
    name: 'Singapore',
    flag: '🇸🇬',
    fiatCurrency: 'SGD',
    region: 'apac',
    restricted: false,
  },
  JP: {
    code: 'JP',
    name: 'Japan',
    flag: '🇯🇵',
    fiatCurrency: 'JPY',
    region: 'apac',
    restricted: false,
  },
  IN: {
    code: 'IN',
    name: 'India',
    flag: '🇮🇳',
    fiatCurrency: 'INR',
    region: 'apac',
    restricted: false,
  },
  BR: {
    code: 'BR',
    name: 'Brazil',
    flag: '🇧🇷',
    fiatCurrency: 'BRL',
    region: 'americas',
    restricted: false,
  },
  PH: {
    code: 'PH',
    name: 'Philippines',
    flag: '🇵🇭',
    fiatCurrency: 'PHP',
    region: 'apac',
    restricted: false,
  },
  ID: {
    code: 'ID',
    name: 'Indonesia',
    flag: '🇮🇩',
    fiatCurrency: 'IDR',
    region: 'apac',
    restricted: false,
  },
  TH: {
    code: 'TH',
    name: 'Thailand',
    flag: '🇹🇭',
    fiatCurrency: 'THB',
    region: 'apac',
    restricted: false,
  },
  VN: {
    code: 'VN',
    name: 'Vietnam',
    flag: '🇻🇳',
    fiatCurrency: 'VND',
    region: 'apac',
    restricted: false,
  },
  MY: {
    code: 'MY',
    name: 'Malaysia',
    flag: '🇲🇾',
    fiatCurrency: 'MYR',
    region: 'apac',
    restricted: false,
  },

  // Restricted jurisdictions
  CN: {
    code: 'CN',
    name: 'China',
    flag: '🇨🇳',
    fiatCurrency: 'CNY',
    region: 'apac',
    restricted: true,
    reason: 'Crypto trading restrictions',
  },
  KR: {
    code: 'KR',
    name: 'South Korea',
    flag: '🇰🇷',
    fiatCurrency: 'KRW',
    region: 'apac',
    restricted: true,
    reason: 'Regulatory restrictions',
  },
  IR: {
    code: 'IR',
    name: 'Iran',
    flag: '🇮🇷',
    fiatCurrency: 'IRR',
    region: 'asia',
    restricted: true,
    reason: 'International sanctions',
  },
};

/**
 * Get country by code
 */
export function getCountryByCode(code) {
  return COUNTRIES[code];
}

/**
 * Get all countries sorted by name
 */
export function getAllCountries(includeRestricted = false) {
  return Object.values(COUNTRIES)
    .filter(c => includeRestricted || !c.restricted)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Get countries by region
 */
export function getCountriesByRegion(region, includeRestricted = false) {
  return Object.values(COUNTRIES)
    .filter(c => c.region === region && (includeRestricted || !c.restricted))
    .sort((a, b) => a.name.localeCompare(b.name));
}