/**
 * Asset Manager — Provider abstraction layer
 * Handles asset queries, validation, and provider routing
 */

import {
  CRYPTO_ASSETS,
  FIAT_CURRENCIES,
  PAYMENT_METHODS,
  BLOCKCHAIN_NETWORKS,
  PROVIDERS,
} from '@/config/assetConfig';

/**
 * Get all supported cryptocurrencies
 */
export function getSupportedCryptos(provider = null) {
  if (!provider) {
    return Object.keys(CRYPTO_ASSETS);
  }
  const p = PROVIDERS[provider];
  return p ? p.supportedCryptos : [];
}

/**
 * Get crypto asset details
 */
export function getCryptoAsset(symbol) {
  return CRYPTO_ASSETS[symbol] || null;
}

/**
 * Get networks available for a cryptocurrency
 */
export function getNetworksForCrypto(symbol) {
  const asset = CRYPTO_ASSETS[symbol];
  if (!asset) return [];
  return asset.networks.map(net => BLOCKCHAIN_NETWORKS[net]).filter(Boolean);
}

/**
 * Get fiat currency details
 */
export function getFiatCurrency(code) {
  return FIAT_CURRENCIES[code] || null;
}

/**
 * Get all fiat currencies
 */
export function getAllFiatCurrencies() {
  return Object.entries(FIAT_CURRENCIES).map(([code, data]) => ({
    code,
    ...data,
  }));
}

/**
 * Get payment methods for a provider
 */
export function getPaymentMethodsForProvider(provider) {
  const p = PROVIDERS[provider];
  if (!p) return [];
  return p.supportedPayments.map(pm => ({
    code: pm,
    ...PAYMENT_METHODS[pm],
  })).filter(Boolean);
}

/**
 * Check if a provider supports a crypto/fiat pair
 */
export function providerSupportsPair(provider, crypto, fiat) {
  const p = PROVIDERS[provider];
  if (!p) return false;
  return p.supportedCryptos.includes(crypto) && p.supportedFiats.includes(fiat);
}

/**
 * Get providers that support a specific crypto/fiat pair
 */
export function getProvidersForPair(crypto, fiat) {
  return Object.entries(PROVIDERS)
    .filter(([, p]) => p.supportedCryptos.includes(crypto) && p.supportedFiats.includes(fiat))
    .map(([slug, p]) => ({ slug, ...p }));
}

/**
 * Get all providers
 */
export function getAllProviders() {
  return Object.entries(PROVIDERS).map(([slug, p]) => ({ slug, ...p }));
}

/**
 * Get provider details
 */
export function getProvider(slug) {
  return PROVIDERS[slug] || null;
}

/**
 * Check if a cryptocurrency is supported by any provider
 */
export function isCryptoSupported(symbol) {
  return !!CRYPTO_ASSETS[symbol];
}

/**
 * Check if a fiat currency is supported by any provider
 */
export function isFiatSupported(code) {
  return !!FIAT_CURRENCIES[code];
}

/**
 * Get network name from code
 */
export function getNetworkName(networkCode) {
  return BLOCKCHAIN_NETWORKS[networkCode]?.name || networkCode;
}

/**
 * Get blockchain network details
 */
export function getBlockchainNetwork(code) {
  return BLOCKCHAIN_NETWORKS[code] || null;
}