/**
 * Country Detection & Management
 * Detects user location and manages country selection
 */

import { COUNTRY_REGIONS, RESTRICTED_JURISDICTIONS } from '@/config/providerMetadata';

const COUNTRY_STORAGE_KEY = 'swapx_selected_country';

/**
 * Detect user country from IP geolocation
 * Falls back to browser language preferences
 */
export async function detectUserCountry() {
  try {
    // Try IP geolocation API (free tier available)
    const res = await fetch('https://ipapi.co/json/', { timeout: 3000 });
    if (res.ok) {
      const data = await res.json();
      if (data.country_code) {
        return data.country_code;
      }
    }
  } catch (e) {
    console.warn('[countryDetection] IP geolocation failed:', e.message);
  }

  // Fallback to browser language
  const lang = navigator.language?.split('-')[1]?.toUpperCase();
  if (lang && COUNTRY_REGIONS[lang]) {
    return lang;
  }

  // Default to US
  return 'US';
}

/**
 * Get stored country selection
 */
export function getStoredCountry() {
  try {
    return localStorage.getItem(COUNTRY_STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

/**
 * Store country selection
 */
export function setStoredCountry(country) {
  try {
    localStorage.setItem(COUNTRY_STORAGE_KEY, country);
  } catch (e) {
    console.warn('[countryDetection] Failed to store country:', e);
  }
}

/**
 * Clear stored selection
 */
export function clearStoredCountry() {
  try {
    localStorage.removeItem(COUNTRY_STORAGE_KEY);
  } catch (e) {
    console.warn('[countryDetection] Failed to clear country:', e);
  }
}

/**
 * Get user's effective country (stored > detected > default)
 */
export async function getUserCountry() {
  const stored = getStoredCountry();
  if (stored) return stored;

  const detected = await detectUserCountry();
  return detected;
}

/**
 * Validate country is supported
 */
export function isValidCountry(country) {
  return !!COUNTRY_REGIONS[country];
}

/**
 * Check if country is restricted
 */
export function isRestricted(country) {
  return !!RESTRICTED_JURISDICTIONS[country];
}

/**
 * Get all available countries
 */
export function getAvailableCountries() {
  return Object.entries(COUNTRY_REGIONS)
    .filter(([code]) => !RESTRICTED_JURISDICTIONS[code])
    .map(([code, data]) => ({
      code,
      ...data,
    }));
}