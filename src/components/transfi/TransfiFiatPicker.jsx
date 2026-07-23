import { useState, useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

/**
 * Currency code → ISO 3166-1 alpha-2 country code (for flag image lookup).
 * Every supported TransFi fiat currency must have an entry here.
 */
const CURRENCY_TO_COUNTRY = {
  NGN: 'ng',
  GHS: 'gh',
  USD: 'us',
  EUR: 'eu',
  GBP: 'gb',
};

/**
 * Ordered list of flag SVG URL builders.
 * Each is tried in sequence by FlagIcon until one loads successfully.
 * All three sources are reliable, widely-used flag icon sets.
 */
const buildFlagUrls = (cc) => [
  `https://flagcdn.com/${cc}.svg`,
  `https://hatscripts.github.io/country-flags/svg/${cc}.svg`,
  `https://raw.githubusercontent.com/lipis/flag-icons/main/flags/4x3/${cc}.svg`,
];

/**
 * Module-level preload tracker.
 * Once a flag's primary URL is preloaded via new Image(), the browser
 * caches the SVG.  Subsequent renders (and dropdown re-opens) are instant.
 */
const preloaded = new Set();

function preloadFlag(countryCode) {
  if (preloaded.has(countryCode)) return;
  preloaded.add(countryCode);
  const img = new Image();
  img.src = buildFlagUrls(countryCode)[0];
}

/**
 * Monogram fallback — colored circle with the currency code's initial.
 * Only shown if every flag source fails (should never happen for supported currencies).
 */
function Monogram({ code, size }) {
  const letter = (code[0] || '?').toUpperCase();
  const palettes = [
    ['#F97316', '#431407'], ['#3B82F6', '#1E3A5F'], ['#A855F7', '#3B0764'],
    ['#22C55E', '#052E16'], ['#EC4899', '#500724'], ['#EAB308', '#422006'],
    ['#EF4444', '#450A0A'], ['#14B8A6', '#042F2E'],
  ];
  const [fg, bg] = palettes[letter.charCodeAt(0) % palettes.length];
  return (
    <div
      style={{ width: size, height: size, fontSize: size * 0.42, background: bg, color: fg }}
      className="rounded-full flex items-center justify-center font-bold select-none flex-shrink-0 ring-1 ring-border"
    >
      {letter}
    </div>
  );
}

/**
 * FlagIcon — renders a country flag SVG with multi-source fallback.
 *
 * Loading is non-blocking: the <img> tag renders immediately and the SVG
 * appears as soon as it loads (instant if already cached by the browser).
 * Falls through each URL on error; if all fail, shows a Monogram.
 */
function FlagIcon({ code, size = 22 }) {
  const country = CURRENCY_TO_COUNTRY[code];
  const urls = country ? buildFlagUrls(country) : [];
  const [idx, setIdx] = useState(0);
  const [failed, setFailed] = useState(false);

  // Reset fallback chain when the currency changes
  useEffect(() => {
    setIdx(0);
    setFailed(false);
  }, [code]);

  // Ensure this flag is preloaded (idempotent via module-level Set)
  useEffect(() => {
    if (country) preloadFlag(country);
  }, [country]);

  if (failed || !urls.length) {
    return <Monogram code={code} size={size} />;
  }

  return (
    <img
      src={urls[idx]}
      alt={code}
      width={size}
      height={size}
      onError={() => (idx + 1 < urls.length ? setIdx(idx + 1) : setFailed(true))}
      className="rounded-full object-cover flex-shrink-0 ring-1 ring-border"
      style={{ width: size, height: size }}
    />
  );
}

/**
 * TransfiFiatPicker — CoinPicker-style dropdown for fiat currencies.
 *
 * Props:
 *   fiats     — array of { code, symbol?, name? } from TransFi config
 *   value     — selected currency code (e.g. 'USD')
 *   onChange  — (code) => void
 *
 * Renders SVG flag + currency code only — no country names, no emoji.
 * All flags are preloaded on mount and cached for instant dropdown opens.
 */
export default function TransfiFiatPicker({ fiats = [], value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const selected = fiats.find(f => f.code === value) || fiats[0];
  const code = (selected?.code || '').toUpperCase();

  // Preload every supported flag on mount so the dropdown opens instantly
  useEffect(() => {
    fiats.forEach(f => {
      const cc = CURRENCY_TO_COUNTRY[(f.code || '').toUpperCase()];
      if (cc) preloadFlag(cc);
    });
  }, [fiats]);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  if (!fiats.length) return null;

  return (
    <div ref={ref} className="relative flex-shrink-0">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 bg-secondary border border-border rounded-xl px-3 py-2 hover:border-primary/40 transition-colors"
      >
        <FlagIcon code={code} size={22} />
        <span className="text-sm font-bold text-foreground">{code}</span>
        <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full mt-1.5 right-0 z-50 w-44 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="p-2">
              {fiats.map(f => {
                const c = (f.code || '').toUpperCase();
                return (
                  <button
                    key={f.code}
                    onClick={() => { onChange(f.code); setOpen(false); }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${
                      value === f.code ? 'bg-primary/10 text-primary' : 'hover:bg-secondary text-foreground'
                    }`}
                  >
                    <FlagIcon code={c} size={20} />
                    <span className="font-semibold">{c}</span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}