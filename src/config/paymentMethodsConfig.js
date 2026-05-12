/**
 * TransFi-supported payment methods by country
 * Source of truth for localized payment rails
 */

export const PAYMENT_METHODS = {
  // Universal methods
  CARD: {
    id: 'CARD',
    name: 'Credit/Debit Card',
    icon: '💳',
    global: true,
    countries: ['US', 'CA', 'GB', 'DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'PL', 'SE', 'AU', 'NZ', 'SG', 'JP', 'BR', 'PH', 'TH', 'VN', 'MY'],
  },

  // Europe
  SEPA: {
    id: 'SEPA',
    name: 'SEPA Bank Transfer',
    icon: '🏦',
    global: false,
    countries: ['DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'PL', 'SE', 'GB'],
  },
  OPEN_BANKING: {
    id: 'OPEN_BANKING',
    name: 'Open Banking (PSD2)',
    icon: '🔗',
    global: false,
    countries: ['GB', 'DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'PL', 'SE'],
  },

  // North America
  ACH: {
    id: 'ACH',
    name: 'ACH Bank Transfer',
    icon: '🏦',
    global: false,
    countries: ['US', 'CA'],
  },
  WIRE: {
    id: 'WIRE',
    name: 'Wire Transfer',
    icon: '💸',
    global: false,
    countries: ['US', 'CA'],
  },

  // Africa
  BANK_TRANSFER: {
    id: 'BANK_TRANSFER',
    name: 'Bank Transfer',
    icon: '🏦',
    global: false,
    countries: ['NG', 'KE', 'ZA', 'GH'],
  },
  MPESA: {
    id: 'MPESA',
    name: 'M-Pesa',
    icon: '📱',
    global: false,
    countries: ['KE'],
  },
  AIRTEL: {
    id: 'AIRTEL',
    name: 'Airtel Money',
    icon: '📱',
    global: false,
    countries: ['KE', 'NG'],
  },

  // India
  UPI: {
    id: 'UPI',
    name: 'UPI (Unified Payments Interface)',
    icon: '📱',
    global: false,
    countries: ['IN'],
  },
  NEFT: {
    id: 'NEFT',
    name: 'NEFT Bank Transfer',
    icon: '🏦',
    global: false,
    countries: ['IN'],
  },

  // Brazil
  PIX: {
    id: 'PIX',
    name: 'Pix',
    icon: '📱',
    global: false,
    countries: ['BR'],
  },
  BOLETO: {
    id: 'BOLETO',
    name: 'Boleto Bancário',
    icon: '📋',
    global: false,
    countries: ['BR'],
  },

  // Philippines
  GCASH: {
    id: 'GCASH',
    name: 'GCash',
    icon: '📱',
    global: false,
    countries: ['PH'],
  },
  PAYMAYA: {
    id: 'PAYMAYA',
    name: 'PayMaya',
    icon: '📱',
    global: false,
    countries: ['PH'],
  },
  QRPH: {
    id: 'QRPH',
    name: 'Philippine QR Code',
    icon: '📲',
    global: false,
    countries: ['PH'],
  },

  // Indonesia
  QRIS: {
    id: 'QRIS',
    name: 'QRIS (Indonesia Standard QR)',
    icon: '📲',
    global: false,
    countries: ['ID'],
  },
  OVO: {
    id: 'OVO',
    name: 'OVO',
    icon: '📱',
    global: false,
    countries: ['ID'],
  },
  DANA: {
    id: 'DANA',
    name: 'Dana',
    icon: '📱',
    global: false,
    countries: ['ID'],
  },

  // Southeast Asia
  PROMPTPAY: {
    id: 'PROMPTPAY',
    name: 'PromptPay (Thailand)',
    icon: '📲',
    global: false,
    countries: ['TH'],
  },
  TRUEMONEY: {
    id: 'TRUEMONEY',
    name: 'True Money Wallet',
    icon: '📱',
    global: false,
    countries: ['TH'],
  },
  VIETTELPAY: {
    id: 'VIETTELPAY',
    name: 'Viettel Pay',
    icon: '📱',
    global: false,
    countries: ['VN'],
  },
  MOMO: {
    id: 'MOMO',
    name: 'Momo',
    icon: '📱',
    global: false,
    countries: ['VN'],
  },

  // Australia
  BPAY: {
    id: 'BPAY',
    name: 'BPAY',
    icon: '🏦',
    global: false,
    countries: ['AU'],
  },
  POLi: {
    id: 'POLi',
    name: 'POLi',
    icon: '🔗',
    global: false,
    countries: ['AU', 'NZ'],
  },
};

/**
 * Country-to-payment-methods mapping
 */
export const COUNTRY_PAYMENT_METHODS = {
  // North America
  US: ['CARD', 'ACH', 'WIRE'],
  CA: ['CARD', 'ACH', 'WIRE'],

  // Europe
  GB: ['CARD', 'SEPA', 'OPEN_BANKING'],
  DE: ['CARD', 'SEPA', 'OPEN_BANKING'],
  FR: ['CARD', 'SEPA', 'OPEN_BANKING'],
  IT: ['CARD', 'SEPA', 'OPEN_BANKING'],
  ES: ['CARD', 'SEPA', 'OPEN_BANKING'],
  NL: ['CARD', 'SEPA', 'OPEN_BANKING'],
  BE: ['CARD', 'SEPA', 'OPEN_BANKING'],
  PL: ['CARD', 'SEPA', 'OPEN_BANKING'],
  SE: ['CARD', 'SEPA', 'OPEN_BANKING'],

  // Africa
  NG: ['CARD', 'BANK_TRANSFER'],
  KE: ['CARD', 'MPESA', 'AIRTEL'],
  ZA: ['CARD', 'BANK_TRANSFER'],
  GH: ['CARD', 'BANK_TRANSFER'],

  // Asia-Pacific
  AU: ['CARD', 'BPAY', 'POLi'],
  NZ: ['CARD', 'POLi'],
  SG: ['CARD'],
  JP: ['CARD'],
  IN: ['CARD', 'UPI', 'NEFT'],
  BR: ['CARD', 'PIX', 'BOLETO'],
  PH: ['CARD', 'GCASH', 'PAYMAYA', 'QRPH'],
  ID: ['CARD', 'QRIS', 'OVO', 'DANA'],
  TH: ['CARD', 'PROMPTPAY', 'TRUEMONEY'],
  VN: ['CARD', 'VIETTELPAY', 'MOMO'],
  MY: ['CARD'],
};

/**
 * Get payment methods for a country
 */
export function getPaymentMethodsForCountry(countryCode) {
  const methodIds = COUNTRY_PAYMENT_METHODS[countryCode] || ['CARD'];
  return methodIds.map(id => PAYMENT_METHODS[id]).filter(Boolean);
}

/**
 * Get single payment method
 */
export function getPaymentMethod(methodId) {
  return PAYMENT_METHODS[methodId];
}

/**
 * Check if country supports a payment method
 */
export function supportsPaymentMethod(countryCode, methodId) {
  return (COUNTRY_PAYMENT_METHODS[countryCode] || []).includes(methodId);
}