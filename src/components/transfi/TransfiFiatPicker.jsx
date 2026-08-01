import { useState, useEffect, useRef } from 'react';
import { ChevronDown, Globe } from 'lucide-react';

/**
 * Currency code → ISO 3166-1 alpha-2 country code.
 * Used to resolve a high-quality SVG flag (flagcdn.com) for every fiat
 * TransFi may return. Any currency not listed here (or whose flag fails to
 * load) falls back to a globe icon.
 */
const CURRENCY_COUNTRY = {
  USD: 'us', EUR: 'eu', GBP: 'gb', NGN: 'ng', GHS: 'gh', ZAR: 'za',
  KES: 'ke', UGX: 'ug', TZS: 'tz', RWF: 'rw', ZMW: 'zm',
  AED: 'ae', SAR: 'sa', QAR: 'qa', KWD: 'kw', OMR: 'om', BHD: 'bh', JOD: 'jo',
  EGP: 'eg',
  INR: 'in', PKR: 'pk', BDT: 'bd', LKR: 'lk', NPR: 'np',
  MYR: 'my', SGD: 'sg', THB: 'th', VND: 'vn', IDR: 'id', PHP: 'ph', HKD: 'hk',
  TRY: 'tr',
  BRL: 'br', MXN: 'mx', ARS: 'ar', CLP: 'cl', COP: 'co', PEN: 'pe',
  CAD: 'ca', AUD: 'au', NZD: 'nz',
  JPY: 'jp', KRW: 'kr',
  CHF: 'ch', SEK: 'se', NOK: 'no', DKK: 'dk', PLN: 'pl', CZK: 'cz', HUF: 'hu', RON: 'ro',
};

const flagUrl = (country) => `https://flagcdn.com/${country.toLowerCase()}.svg`;

/**
 * FlagIcon — circular flag rendered from a high-quality SVG asset, keyed by
 * currency code. Falls back to a globe for unmapped currencies or load errors.
 */
export function FlagIcon({ code, size = 22, className = '' }) {
  const [err, setErr] = useState(false);
  const upper = (code || '').toUpperCase();
  const country = CURRENCY_COUNTRY[upper];

  useEffect(() => { setErr(false); }, [upper]);

  const boxStyle = { width: size, height: size, borderRadius: '50%', overflow: 'hidden', flexShrink: 0 };

  if (!country || err) {
    return (
      <div style={boxStyle} className={`ring-1 ring-border bg-secondary flex items-center justify-center ${className}`} aria-label={upper}>
        <Globe style={{ width: size * 0.55, height: size * 0.55 }} className="text-muted-foreground" />
      </div>
    );
  }

  return (
    <img
      src={flagUrl(country)}
      alt={upper}
      onError={() => setErr(true)}
      style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
      className={`ring-1 ring-border bg-secondary ${className}`}
    />
  );
}

/**
 * TransfiFiatPicker — modern, searchable fiat dropdown (flag + ISO code).
 *
 * Props:
 *   fiats     — array of { code, symbol?, name? } from TransFi config
 *   value     — selected currency code (e.g. 'USD')
 *   onChange  — (code) => void
 *   placement — 'bottom' (default) | 'top'
 */
export default function TransfiFiatPicker({ fiats = [], value, onChange, placement = 'bottom' }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  const selected = fiats.find(f => f.code === value) || fiats[0];
  const code = (selected?.code || '').toUpperCase();

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  if (!fiats.length) return null;

  const q = search.toLowerCase();
  const filtered = fiats.filter(f => f.code?.toLowerCase().includes(q)).slice(0, 60);
  const posClass = placement === 'top' ? 'bottom-full mb-1' : 'top-full mt-1';

  return (
    <div ref={ref} className="relative flex-shrink-0">
      <button
        onClick={() => { setOpen(o => !o); setSearch(''); }}
        className="flex items-center gap-2 bg-secondary border border-border rounded-xl px-3 py-2 hover:border-primary/40 transition-colors"
      >
        <FlagIcon code={code} size={22} />
        <span className="text-sm font-bold text-foreground">{code}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className={`absolute left-0 ${posClass} z-[9999] w-64 bg-card border border-border rounded-2xl shadow-xl overflow-hidden`}>
          <div className="p-2 border-b border-border">
            <input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Search currency..."
              className="w-full bg-secondary rounded-lg px-3 py-1.5 text-sm outline-none text-foreground placeholder:text-muted-foreground" />
          </div>
          <div className="max-h-56 overflow-y-auto p-1">
            {filtered.map(f => {
              const c = (f.code || '').toUpperCase();
              return (
                <button key={f.code}
                  onClick={() => { onChange(f.code); setOpen(false); setSearch(''); }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-secondary transition-colors text-left ${value === f.code ? 'bg-primary/10 text-primary' : 'text-foreground'}`}>
                  <FlagIcon code={c} size={22} />
                  <span className="font-semibold">{c}</span>
                </button>
              );
            })}
            {filtered.length === 0 && <p className="text-xs text-foreground/50 text-center py-4">No results</p>}
          </div>
        </div>
      )}
    </div>
  );
}