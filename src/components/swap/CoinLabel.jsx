import { getCoinName, getActiveLang } from '@/lib/coinNames';

/**
 * CoinLabel — displays a coin's full name (or symbol fallback) as a styled text badge.
 * No images/logos are rendered.
 *
 * @param {string} code    - Currency code e.g. "BTC", "USDTTRC"
 * @param {string} [name]  - Full coin name e.g. "Bitcoin". Falls back to code.
 * @param {string} [size]  - "sm" | "md" (default)
 */

const GRADIENT_PAIRS = [
  ['#00d4ff', '#a78bfa'], // cyan → violet
  ['#34d399', '#06b6d4'], // emerald → cyan
  ['#f59e0b', '#f97316'], // amber → orange
  ['#a78bfa', '#ec4899'], // violet → pink
  ['#60a5fa', '#818cf8'], // blue → indigo
  ['#f472b6', '#fb7185'], // pink → rose
];

function colorForCode(code) {
  if (!code) return GRADIENT_PAIRS[0];
  let hash = 0;
  for (let i = 0; i < code.length; i++) hash = (hash * 31 + code.charCodeAt(i)) >>> 0;
  return GRADIENT_PAIRS[hash % GRADIENT_PAIRS.length];
}

export default function CoinLabel({ code, name, size = 'md' }) {
  const lang = getActiveLang();
  const displayName = getCoinName(code, name, lang) || code || '?';
  const [from, to] = colorForCode(code);

  const isSmall = size === 'sm';
  const padding = isSmall ? 'px-2 py-0.5' : 'px-3 py-1';
  const textSize = isSmall ? 'text-[11px]' : 'text-xs';

  return (
    <span
      className={`inline-flex items-center rounded-full font-bold tracking-wide ${padding} ${textSize}`}
      style={{
        background: `linear-gradient(135deg, ${from}22, ${to}22)`,
        border: `1px solid ${from}55`,
        color: from,
      }}
    >
      {displayName}
    </span>
  );
}