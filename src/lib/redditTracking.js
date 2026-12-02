/**
  * Reddit Ads Pixel + Conversions API tracking utilities.
 *
  * - Browser Pixel is loaded globally in index.html <head> (init + initial PageVisit).
  * - Each track call fires the browser pixel AND the server-side Conversions API
  *   (via the `redditConversions` backend function) using a SHARED conversion_id
  *   so Reddit deduplicates the two channels and no event is double-counted.
 */

export const REDDIT_PIXEL_ID = 'a2_jehyxa6kmbxl';

// Events that are not standard Reddit events → sent as tracking_type=CUSTOM.
const CUSTOM_EVENTS = new Set(['SwapStarted', 'BuyCrypto', 'SellCrypto']);

// Events allowed to carry commerce metadata (value, currency, item_count, products).
// Reddit only accepts these on revenue-related events; PageVisit/SignUp/Lead must
// send conversion_id only, otherwise Reddit Diagnostics flags "Unsupported metadata".
const COMMERCE_EVENTS = new Set(['Purchase', 'SwapStarted', 'BuyCrypto', 'SellCrypto']);

// Map our event names → Reddit CAPI tracking_type enum.
const TRACKING_TYPE_MAP = {
  PageVisit: 'PAGE_VISIT',
  SignUp: 'SIGN_UP',
  Lead: 'LEAD',
  Purchase: 'PURCHASE',
};

/** SHA-256 hex hash (normalized: trim + lowercase) for advanced-matching PII. */
export async function sha256Hex(value) {
  if (!value) return null;
  const normalized = String(value).trim().toLowerCase();
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
  * Re-initialize the pixel with hashed user data for Advanced Matching.
  * Called after the authenticated user is known. No-op if pixel missing or no user.
 */
export async function applyRedditAdvancedMatching(user) {
  if (typeof window === 'undefined' || !window.rdt || !user) return;
  try {
    const data = {};
    if (user.email) data.email = await sha256Hex(user.email);
    if (user.id) data.externalId = await sha256Hex(user.id);
    if (user.phone_number) data.phoneNumber = await sha256Hex(user.phone_number);
    if (Object.keys(data).length) {
      window.rdt('init', REDDIT_PIXEL_ID, data);
    }
  } catch {
    /* advanced matching is best-effort */
  }
}

function newConversionId() {
  return 'rdt_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
}

function getTestId() {
  if (typeof window === 'undefined') return null;
  try {
    return new URLSearchParams(window.location.search).get('rdt_test_id')
      || localStorage.getItem('rdt_test_id')
      || null;
  } catch {
    return null;
  }
}

/**
  * Fire a Reddit event on BOTH the browser Pixel and the Conversions API,
  * sharing one conversion_id for deduplication.
 *
  * @param {string} event  PageVisit | SignUp | Lead | Purchase | SwapStarted | BuyCrypto | SellCrypto
  * @param {object} opts   { value, currency, itemCount, products, eventSourceUrl, conversionId }
 */
export function trackRedditEvent(event, opts = {}) {
  if (typeof window === 'undefined') return null;
  const isCustom = CUSTOM_EVENTS.has(event);
  const isCommerce = COMMERCE_EVENTS.has(event);
  const trackingType = isCustom ? 'CUSTOM' : (TRACKING_TYPE_MAP[event] || 'CUSTOM');
  const conversionId = opts.conversionId || newConversionId();
  const url = opts.eventSourceUrl || window.location.href;
  const testId = getTestId();

  // --- Browser Pixel ---
  try {
    if (window.rdt) {
      const payload = { eventMetadata: { conversion_id: conversionId } };
      // Commerce metadata only for revenue-related events; PageVisit etc. send conversion_id only.
      if (isCommerce) {
        if (opts.value != null) payload.value = opts.value;
        if (opts.currency) payload.currency = opts.currency;
        if (opts.itemCount != null) payload.itemCount = opts.itemCount;
        if (opts.products) payload.products = opts.products;
      }
      if (isCustom) {
        payload.customEventName = event;
        window.rdt('track', 'Custom', payload);
      } else {
        window.rdt('track', event, payload);
      }
    }
  } catch {
    /* ignore pixel errors */
  }

  // --- Conversions API (server-side) with the SAME conversion_id ---
  try {
    fetch('/.netlify/functions/redditConversions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pixel_id: REDDIT_PIXEL_ID,
        tracking_type: trackingType,
        custom_event_name: isCustom ? event : null,
        conversion_id: conversionId,
        // Commerce fields only for revenue-related events; null otherwise (backend omits nulls).
        value: isCommerce ? (opts.value ?? null) : null,
        currency: isCommerce ? (opts.currency || null) : null,
        item_count: isCommerce ? (opts.itemCount ?? null) : null,
        products: isCommerce ? (opts.products || null) : null,
        event_source_url: url,
        test_id: testId,
      }),
    }).catch(() => {});
  } catch {
    /* ignore server errors — tracking must never break UX */
  }

  return conversionId;
}

export const trackPageVisit   = (opts) => trackRedditEvent('PageVisit', opts);
export const trackSignUp      = (opts) => trackRedditEvent('SignUp', opts);
export const trackLead        = (opts) => trackRedditEvent('Lead', opts);
export const trackPurchase    = (opts) => trackRedditEvent('Purchase', opts);
export const trackSwapStarted = (opts) => trackRedditEvent('SwapStarted', opts);
export const trackBuyCrypto   = (opts) => trackRedditEvent('BuyCrypto', opts);
export const trackSellCrypto  = (opts) => trackRedditEvent('SellCrypto', opts);
