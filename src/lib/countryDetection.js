import { COUNTRY_REGIONS, RESTRICTED_JURISDICTIONS } from '@/config/providerMetadata';

const COUNTRY_STORAGE_KEY = 'swapx_selected_country';
let cachedCountry = null;
let pendingDetection = null;

async function fetchCountry(url, pick) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    const code = pick(data);
    return code ? String(code).toUpperCase() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function detectUserCountry() {
  if (cachedCountry) return cachedCountry;
  if (pendingDetection) return pendingDetection;

  pendingDetection = (async () => {
    const services = [
      ['https://ipwho.is/', (d) => d.success !== false && d.country_code],
      ['https://ipapi.co/json/', (d) => !d.error && d.country_code],
      ['https://freeipapi.com/api/json', (d) => d.countryCode],
    ];

    for (const [url, pick] of services) {
      const code = await fetchCountry(url, pick);
      if (code) {
        cachedCountry = code;
        return code;
      }
    }

    return (cachedCountry = 'US');
  })();

  return pendingDetection;
}

export function getStoredCountry() {
  try { return localStorage.getItem(COUNTRY_STORAGE_KEY) || null; } catch { return null; }
}

export function setStoredCountry(country) {
  try { localStorage.setItem(COUNTRY_STORAGE_KEY, country); } catch {}
}

export function clearStoredCountry() {
  try { localStorage.removeItem(COUNTRY_STORAGE_KEY); } catch {}
}

export async function getUserCountry() {
  return getStoredCountry() || detectUserCountry();
}

export function isValidCountry(country) {
  return !!COUNTRY_REGIONS[country];
}

export function isRestricted(country) {
  return !!RESTRICTED_JURISDICTIONS[country];
}

export function getAvailableCountries() {
  return Object.entries(COUNTRY_REGIONS)
    .filter(([code]) => !RESTRICTED_JURISDICTIONS[code])
    .map(([code, data]) => ({ code, ...data }));
}