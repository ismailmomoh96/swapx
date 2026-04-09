import { useState } from 'react';

function normalizeCcy(code) {
  if (!code) return '';
  return code.replace(/(TRC20|ERC20|BEP20|TRC|ERC|BEP|BSC|SOL|POL|ARB|TON|AVAX|OP|NEAR|ALGO|ATOM|CRO|FTM|HECO|KLAY|ONE|CELO)$/i, '');
}

export default function CoinLogo({ code, logo, size = 'md' }) {
  const [errored, setErrored] = useState(false);
  const dim = size === 'sm' ? 'w-5 h-5' : 'w-7 h-7';
  const textSize = size === 'sm' ? 'text-[9px]' : 'text-xs';
  const initials = normalizeCcy(code)?.slice(0, 2)?.toUpperCase() || '?';

  const normalized = normalizeCcy(code || '')?.toLowerCase();

  // 1. Use passed logo URL first
  // 2. Fall back to jsdelivr cryptocurrency-icons CDN (confirmed working)
  const src = !errored
    ? (logo || `https://cdn.jsdelivr.net/gh/spothq/cryptocurrency-icons/svg/color/${normalized}.svg`)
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