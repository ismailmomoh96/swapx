/**
 * FiatFlagIcon — renders a country flag as inline SVG (no emoji/Unicode).
 * Mirrors the CoinIcon rendering pattern: a small rounded icon component.
 *
 * Props:
 *   currency — 'ngn' | 'ghs' (or any ISO code with a known flag)
 *   size     — pixels, default 22
 */
const FLAGS = {
  ngn: (
    <svg viewBox="0 0 12 6" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="12" height="2" y="0" fill="#008751" />
      <rect width="12" height="2" y="2" fill="#FFFFFF" />
      <rect width="12" height="2" y="4" fill="#008751" />
    </svg>
  ),
  ghs: (
    <svg viewBox="0 0 9 6" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="9" height="2" y="0" fill="#CE1126" />
      <rect width="9" height="2" y="2" fill="#FCD116" />
      <rect width="9" height="2" y="4" fill="#006B3F" />
      <polygon points="4.5,1.1 5.2,2.7 4.5,2.2 3.8,2.7" fill="#000000" opacity="0" />
    </svg>
  ),
};

const LABELS = { ngn: 'NGN', ghs: 'GHS' };

export default function FiatFlagIcon({ currency, size = 22, className = '' }) {
  const key = (currency || '').toLowerCase();
  const svg = FLAGS[key];

  return (
    <div
      style={{ width: size, height: size, borderRadius: '50%', overflow: 'hidden', flexShrink: 0 }}
      className={`ring-1 ring-border ${className}`}
      aria-label={LABELS[key] || currency}
    >
      {svg || <div className="w-full h-full bg-secondary" />}
    </div>
  );
}

export { LABELS };