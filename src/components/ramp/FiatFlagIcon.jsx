/**
 * FiatFlagIcon — renders a country flag as an SVG image (no emoji/Unicode).
 * Mirrors the CoinIcon rendering pattern: a small rounded icon component
 * backed by an external CDN, with a monogram fallback.
 *
 * Uses flagcdn.com SVG flags keyed by ISO country code.
 *
 * Props:
 *   currency — ISO currency code (e.g. 'NGN', 'USD', 'EUR', 'GHS', 'GBP')
 *   size     — pixels, default 22
 *   className — extra tailwind classes
 */

// Map currency codes to ISO 3166-1 alpha-2 country codes for flagcdn.com
const CURRENCY_TO_COUNTRY = {
  ngn: 'ng',
  ghs: 'gh',
  usd: 'us',
  eur: 'eu',
  gbp: 'gb',
  zar: 'za',
  kes: 'ke',
  ugx: 'ug',
  tzs: 'tz',
  rwf: 'rw',
  inr: 'in',
  cny: 'cn',
  jpy: 'jp',
  cad: 'ca',
  aud: 'au',
  chf: 'ch',
  aed: 'ae',
  sgd: 'sg',
  try: 'tr',
  brl: 'br',
  mxn: 'mx',
  php: 'ph',
  pkr: 'pk',
  bdt: 'bd',
  thb: 'th',
  vnd: 'vn',
  idr: 'id',
  myr: 'my',
  egp: 'eg',
  mad: 'ma',
  ghc: 'gh',
  sek: 'se',
  nok: 'no',
  dkk: 'dk',
  pln: 'pl',
  czk: 'cz',
  huf: 'hu',
  ron: 'ro',
  rub: 'ru',
  uah: 'ua',
  naira: 'ng',
  cedi: 'gh',
};

function Placeholder({ code, size }) {
  const letter = (code || '?')[0].toUpperCase();
  return (
    <div
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      className="rounded-full flex items-center justify-center font-bold select-none bg-secondary text-muted-foreground"
    >
      {letter}
    </div>
  );
}

export default function FiatFlagIcon({ currency, size = 22, className = '' }) {
  const key = (currency || '').toLowerCase();
  const country = CURRENCY_TO_COUNTRY[key];

  if (!country) {
    return <Placeholder code={key} size={size} />;
  }

  return (
    <img
      src={`https://flagcdn.com/${country}.svg`}
      alt={key.toUpperCase()}
      width={size}
      height={size}
      loading="lazy"
      onError={(e) => {
        e.currentTarget.style.display = 'none';
        const parent = e.currentTarget.parentElement;
        if (parent && !parent.querySelector('[data-fallback]')) {
          const fb = document.createElement('div');
          fb.setAttribute('data-fallback', 'true');
          fb.style.width = `${size}px`;
          fb.style.height = `${size}px`;
          fb.style.fontSize = `${size * 0.42}px`;
          fb.className = 'rounded-full flex items-center justify-center font-bold select-none bg-secondary text-muted-foreground';
          fb.textContent = (key[0] || '?').toUpperCase();
          parent.appendChild(fb);
        }
      }}
      style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover' }}
      className={`ring-1 ring-border flex-shrink-0 ${className}`}
    />
  );
}

export { CURRENCY_TO_COUNTRY };