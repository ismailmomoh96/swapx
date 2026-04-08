import { useState } from 'react';

// Strip network suffixes so USDTTRC/USDTERC etc. resolve to USDT for FF CDN fallback
function normalizeCcy(code) {
  if (!code) return '';
  return code.replace(/(TRC20|ERC20|BEP20|TRC|ERC|BEP|BSC|SOL|POL|ARB|TON|AVAX|OP|NEAR|ALGO|ATOM|CRO|FTM|HECO|KLAY|ONE|CELO)$/i, '');
}

/**
 * CoinLogo — renders the logo for a coin.
 * @param {string}   code   - Currency code e.g. "BTC", "USDTTRC"
 * @param {string}   [logo] - Direct logo URL (from FF API coin list). Falls back to FF CDN.
 * @param {string}   [size] - "sm" (w-5 h-5) | "md" (w-7 h-7, default)
 */
export default function CoinLogo({ code, logo, size = 'md' }) {
  const [errored, setErrored] = useState(false);
  const dim = size === 'sm' ? 'w-5 h-5' : 'w-7 h-7';
  const textSize = size === 'sm' ? 'text-[9px]' : 'text-xs';
  const initials = normalizeCcy(code)?.slice(0, 2)?.toUpperCase() || '?';

  // Try supplied logo URL first, then FF CDN
  const normalized = normalizeCcy(code);

const src = !errored
  ? (logo || `https://ff.io/img/coins/${normalized?.toLowerCase()}.svg`)
  : null;

  if (!code || !src) {
    return (
      <div className={`${dim} rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0`}>
        <span className={`${textSize} font-bold text-primary`}>{initials}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={code}
      className={`${dim} rounded-full flex-shrink-0 bg-secondary object-contain`}
      onError={() => setErrored(true)}
    />
  );
}