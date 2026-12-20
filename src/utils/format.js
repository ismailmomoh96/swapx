/**
 * Format a crypto amount for display only.
 * - 1 and above: 3 decimals        29.7090888 -> 29.709
 * - Below 1: longer, so it never looks cut
 *   0.646536 -> 0.6465
 *   0.0646536 -> 0.06465
 *   0.000646536 -> 0.000647
 */
export function formatAmount(value) {
  if (value === null || value === undefined || value === '') return '';
  const num = parseFloat(value);
  if (isNaN(num)) return String(value);
  if (num === 0) return '0.000';

  const abs = Math.abs(num);
  let decimals = 3;
  if (abs < 1) {
    decimals = Math.min(8, 3 - Math.floor(Math.log10(abs)));
  }

  return num.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Fiat / dollar figures: always 2 decimals.
 * 1500 -> 1,500.00   994.5 -> 994.50
 */
export function formatFiat(value) {
  if (value === null || value === undefined || value === '') return '';
  const num = parseFloat(value);
  if (isNaN(num)) return String(value);
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}