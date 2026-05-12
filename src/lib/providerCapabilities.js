/**
 * Provider Capability Discovery System
 * Fetches provider capabilities from APIs or uses fallback configs
 * Implements caching and regional logic
 */

import { PROVIDER_CONFIGS, COUNTRY_REGIONS, RESTRICTED_JURISDICTIONS } from '@/config/providerMetadata';

// In-memory cache with TTL (5 minutes)
const CACHE_TTL = 5 * 60 * 1000;
const capabilityCache = new Map();

/**
 * Get cached value or fetch fresh
 */
function getCachedOrFresh(key, ttl = CACHE_TTL) {
  const cached = capabilityCache.get(key);
  if (cached && Date.now() - cached.timestamp < ttl) {
    return cached.data;
  }
  return null;
}

/**
 * Set cached value
 */
function setCached(key, data) {
  capabilityCache.set(key, { data, timestamp: Date.now() });
}

/**
 * Clear cache
 */
export function clearCapabilityCache() {
  capabilityCache.clear();
}

/**
 * Fetch provider capabilities (with API fallback to config)
 */
async function fetchProviderCapabilities(provider) {
  const key = `provider_${provider}`;
  const cached = getCachedOrFresh(key);
  if (cached) return cached;

  try {
    const config = PROVIDER_CONFIGS[provider];
    if (!config) throw new Error(`Unknown provider: ${provider}`);

    // If provider has public metadata API, fetch from it
    if (config.hasMetadataApi && config.metadataEndpoint) {
      try {
        const url = `${config.apiUrl}${config.metadataEndpoint}`;
        const res = await fetch(url, { method: 'GET', timeout: 5000 });
        if (res.ok) {
          const data = await res.json();
          setCached(key, data);
          return data;
        }
      } catch (e) {
        console.warn(`[ProviderCapabilities] ${provider} API fetch failed, using fallback:`, e.message);
      }
    }

    // Fallback to config
    setCached(key, config.capabilities);
    return config.capabilities;
  } catch (e) {
    console.error(`[ProviderCapabilities] Failed to fetch for ${provider}:`, e);
    return null;
  }
}

/**
 * Get supported countries
 */
export async function getSupportedCountries(provider) {
  const caps = await fetchProviderCapabilities(provider);
  if (!caps?.countries) return [];
  return Object.keys(caps.countries);
}

/**
 * Get fiat currencies for a country
 */
export async function getSupportedFiatCurrencies(provider, country) {
  const caps = await fetchProviderCapabilities(provider);
  if (!caps?.countries?.[country]) return [];
  return caps.countries[country].fiatCurrencies || [];
}

/**
 * Get payment methods for a country
 */
export async function getSupportedPaymentMethods(provider, country) {
  const caps = await fetchProviderCapabilities(provider);
  const country_config = caps?.countries?.[country];
  if (!country_config?.paymentMethods) return [];

  const methods = country_config.paymentMethods;
  const paymentMethodDetails = caps.paymentMethods || {};

  return methods.map(m => ({
    code: m,
    ...paymentMethodDetails[m],
  })).filter(Boolean);
}

/**
 * Get supported assets for a country
 */
export async function getSupportedAssets(provider, country) {
  const caps = await fetchProviderCapabilities(provider);
  const assets = caps?.countries?.[country]?.supportedAssets || [];
  const assetDetails = caps.assets || {};

  return assets.map(symbol => ({
    symbol,
    ...assetDetails[symbol],
  })).filter(Boolean);
}

/**
 * Get networks for an asset
 */
export async function getSupportedNetworks(provider, asset) {
  const caps = await fetchProviderCapabilities(provider);
  const assetConfig = caps?.assets?.[asset];
  if (!assetConfig?.networks) return [];

  const networks = assetConfig.networks;
  const networkDetails = caps.networkDetails || {};

  return networks.map(net => ({
    code: net,
    ...networkDetails[net],
  })).filter(Boolean);
}

/**
 * Get fiat currency details
 */
export async function getFiatCurrencyDetails(provider, code) {
  const caps = await fetchProviderCapabilities(provider);
  return caps?.fiatCurrencies?.[code] || null;
}

/**
 * Check if country is restricted
 */
export function isCountryRestricted(country) {
  return !!RESTRICTED_JURISDICTIONS[country];
}

/**
 * Check if country requires KYC
 */
export async function requiresKYC(provider, country) {
  const caps = await fetchProviderCapabilities(provider);
  return caps?.countries?.[country]?.kycRequired || false;
}

/**
 * Get country details
 */
export function getCountryDetails(country) {
  return COUNTRY_REGIONS[country] || null;
}

/**
 * Get all supported countries across all providers
 */
export async function getAllSupportedCountries(providers = Object.keys(PROVIDER_CONFIGS)) {
  const countrySet = new Set();
  for (const provider of providers) {
    const countries = await getSupportedCountries(provider);
    countries.forEach(c => countrySet.add(c));
  }
  return Array.from(countrySet);
}

/**
 * Check provider support for specific combination
 */
export async function providerSupports(provider, country, fiat, asset, network) {
  try {
    const fiats = await getSupportedFiatCurrencies(provider, country);
    const assets = await getSupportedAssets(provider, country);
    const networks = await getSupportedNetworks(provider, asset);

    return (
      fiats.includes(fiat) &&
      assets.some(a => a.symbol === asset) &&
      networks.some(n => n.code === network)
    );
  } catch (e) {
    console.error('[providerSupports] Error:', e);
    return false;
  }
}

/**
 * Get available providers for a country/fiat pair
 */
export async function getProvidersForCountry(country, fiat, providers = Object.keys(PROVIDER_CONFIGS)) {
  const available = [];
  for (const provider of providers) {
    const fiats = await getSupportedFiatCurrencies(provider, country);
    if (fiats.includes(fiat)) {
      available.push(provider);
    }
  }
  return available;
}

/**
 * Get min/max amounts for country
 */
export async function getAmountLimits(provider, country) {
  const caps = await fetchProviderCapabilities(provider);
  const config = caps?.countries?.[country];
  if (!config) return { min: 0, max: Infinity };
  return {
    min: config.minAmount || 0,
    max: config.maxAmount || Infinity,
  };
}