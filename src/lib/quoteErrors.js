/**
 * Format a quote request error into a user-facing message.
 *
 * The quidaxRamp backend wraps provider errors as:
 *   { ok: false, error: 'Quote unavailable', detail: <raw Quidax response> }
 *
 * The native Quidax error message is always surfaced exactly as returned —
 * never replaced, filtered, or substituted with a SwapX-generated liquidity
 * or transaction-limit message.
 *
 * @param {Error|{response?:{status?:number,data?:any}}} e
 * @returns {string}
 */
export function formatQuoteError(e) {
  const resp = e?.response;
  const data = resp?.data;

  if (data) {
    // 1. Surface the exact native provider message from `detail`.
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
      if (msg && msg.trim()) return msg.trim();
    }

    // 2. Surface the backend's own non-generic error field.
    if (data.error && data.error !== 'Quote unavailable') {
      return data.error;
    }
  }

  // 3. Generic fallback for network errors with no provider message.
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