/**
 * Format a crypto amount for display only.
 * - Min 4 decimals, max 6 decimals
 * - Trim trailing zeros (but keep at least 4)
 */
export function formatAmount(value) {
  if (value === null || value === undefined || value === '') return '';
  const num = parseFloat(value);
  if (isNaN(num)) return String(value);

  // Format to 6 decimal places then trim trailing zeros, keeping min 4
  let str = num.toFixed(6);
  // Remove trailing zeros beyond 4 decimals
  str = str.replace(/(\.\d{4})\d*?0+$/, '$1').replace(/(\.\d{4,})0+$/, '$1');
  return str;
}