/**
 * Fallback message for the current production/testing transaction limit.
 * Used ONLY when the provider doesn't return a more specific error.
 * This is NOT a permanent business rule — it will be updated once the
 * final merchant limit is confirmed and increased by Quidax.
 */
const LIMIT_FALLBACK_MSG = 'This amount exceeds the available limit. Please try a smaller amount.';
const GOLD_SELL_LIMIT_MSG = 'Maximum sell is 1.7 XAUT per transaction.';

/**
 * Format a quote request error into a user-friendly message.
 *
 * The quidaxRamp backend wraps provider errors as:
 *   { ok: false, error: 'Quote unavailable', detail: <raw Quidax response> }
 *
 * Priority:
 *   1. If the provider (Quidax) returned a specific error message in `detail`, surface it.
 *   2. If the backend returned a non-generic `error` field, surface it.
 *   3. If the request failed with HTTP 400 (likely limit exceeded), use the fallback limit message.
 *   4. Otherwise, a generic friendly message.
 *
 * Never exposes raw errors like "Request failed with status code 400".
 *
 * @param {Error|{response?:{status?:number,data?:any}}} e
 * @returns {string}
 */
export function formatQuoteError(e, context = {}) {
  const resp = e?.response;
  const data = resp?.data;

  if (data) {
    // 1. Check the raw provider response in `detail` for a specific message
    const detail = data.detail;
    if (detail) {
      let msg = '';
      if (typeof detail === 'string') {
        msg = detail;
      } else if (typeof detail === 'object') {
        msg =
          detail.message ||
          detail.error ||
          (Array.isArray(detail.errors) ? detail.errors[0]?.message : '') ||
          detail.errors?.message ||
          '';
      }
      // "Invalid amount" from the provider actually means the amount exceeds the limit —
      // skip it so the fallback limit message is used instead.
      if (msg && msg.trim() && !/invalid amount/i.test(msg)) {
        return msg.trim();
      }
    }

    // 2. Check the backend's own error field (skip generic messages that actually indicate a limit issue)
    if (data.error && data.error !== 'Quote unavailable' && !/invalid amount/i.test(data.error)) {
      return data.error;
    }
  }

  // 3. Fallback: HTTP 400 → likely amount exceeds current limit
  const status = resp?.status;
  if (status === 400) {
        return context.side === 'sell' && ['xaut', 'paxg'].includes((context.token || '').toLowerCase()) ? GOLD_SELL_LIMIT_MSG : LIMIT_FALLBACK_MSG;
  }

  // 4. Generic fallback for network errors or other failures
  return 'Unable to fetch rate. Please try again.';
}

/**
 * Format a transaction creation error into a user-friendly message.
 * Surfaces the actual provider error whenever available — no limit fallback.
 */
export function formatTransactionError(e) {
  const resp = e?.response;
  const data = resp?.data;

  // Surface the exact provider/backend error — never a generic placeholder.
  if (data) {
    const detail = data.detail;
    if (detail) {
      let msg = '';
      if (typeof detail === 'string') {
        msg = detail;
      } else if (typeof detail === 'object') {
        msg =
          detail.message ||
          detail.error ||
          detail.description ||
          (Array.isArray(detail.errors)
            ? (typeof detail.errors[0] === 'string'
                ? detail.errors[0]
                : detail.errors[0]?.message || detail.errors[0]?.error || detail.errors[0]?.description || '')
            : '') ||
          detail.errors?.message ||
          '';
      }
      if (msg && msg.trim()) return msg.trim();
      // No specific message — surface the raw response so the real error is visible
      try { return JSON.stringify(detail); } catch { return String(detail); }
    }
    if (typeof data.error === 'string' && data.error.trim()) return data.error;
    if (typeof data.message === 'string' && data.message.trim()) return data.message;
    // Raw fallback: the full response body
    try { return JSON.stringify(data); } catch { return String(data); }
  }

  // Transport/network error with no response body
  if (e?.message) return e.message;
  return 'Quidax request failed';
}