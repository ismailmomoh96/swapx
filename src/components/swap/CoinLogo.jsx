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

  const normalized = normalizeCcy(code)?.toLowerCase();

  // Try multiple CDN sources with fallback order
  let src = null;
  if (!errored && logo) {
    // 1. Use passed custom logo first (highest priority)
    src = logo;
  } else if (!errored) {
    // 2. Try CoinGecko CDN source (more reliable)
    src = `https://assets.coingecko.com/coins/images/1/standard/${normalized}.png`;
  }

  if (!code) {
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