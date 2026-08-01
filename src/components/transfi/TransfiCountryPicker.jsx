import { useState, useEffect, useRef } from 'react';
import { ChevronDown, Globe } from 'lucide-react';

/**
 * Official TransFi supported locations (ISO-2 → { name, currency }).
 * Only these locations ever appear in the picker. At runtime the list is
 * further filtered to the currencies TransFi actually supports (`fiats`), so a
 * country whose currency isn't supported is not shown (and gets no flag).
 */
const SUPPORTED_LOCATIONS = [
  { code: 'AD', name: 'Andorra',          currency: 'EUR' },
  { code: 'AR', name: 'Argentina',        currency: 'ARS' },
  { code: 'AU', name: 'Australia',        currency: 'AUD' },
  { code: 'AT', name: 'Austria',          currency: 'EUR' },
  { code: 'BD', name: 'Bangladesh',       currency: 'BDT' },
  { code: 'BE', name: 'Belgium',          currency: 'EUR' },
  { code: 'BW', name: 'Botswana',         currency: 'BWP' },
  { code: 'BR', name: 'Brazil',           currency: 'BRL' },
  { code: 'BG', name: 'Bulgaria',         currency: 'BGN' },
  { code: 'CM', name: 'Cameroon',         currency: 'XAF' },
  { code: 'CA', name: 'Canada',           currency: 'CAD' },
  { code: 'KY', name: 'Cayman Islands',    currency: 'KYD' },
  { code: 'CL', name: 'Chile',            currency: 'CLP' },
  { code: 'CN', name: 'China',            currency: 'CNY' },
  { code: 'CO', name: 'Colombia',         currency: 'COP' },
  { code: 'HR', name: 'Croatia',          currency: 'EUR' },
  { code: 'CZ', name: 'Czech Republic',   currency: 'CZK' },
  { code: 'DK', name: 'Denmark',          currency: 'DKK' },
  { code: 'EE', name: 'Estonia',          currency: 'EUR' },
  { code: 'FI', name: 'Finland',         currency: 'EUR' },
  { code: 'FR', name: 'France',          currency: 'EUR' },
  { code: 'DE', name: 'Germany',         currency: 'EUR' },
  { code: 'GH', name: 'Ghana',           currency: 'GHS' },
  { code: 'GR', name: 'Greece',          currency: 'EUR' },
  { code: 'HK', name: 'Hong Kong',       currency: 'HKD' },
  { code: 'HU', name: 'Hungary',        currency: 'HUF' },
  { code: 'IS', name: 'Iceland',        currency: 'ISK' },
  { code: 'ID', name: 'Indonesia',     currency: 'IDR' },
  { code: 'IE', name: 'Ireland',      currency: 'EUR' },
  { code: 'IT', name: 'Italy',        currency: 'EUR' },
  { code: 'CI', name: 'Ivory Coast',  currency: 'XOF' },
  { code: 'JP', name: 'Japan',       currency: 'JPY' },
  { code: 'KE', name: 'Kenya',      currency: 'KES' },
  { code: 'XK', name: 'Kosovo',     currency: 'EUR' },
  { code: 'LV', name: 'Latvia',    currency: 'EUR' },
  { code: 'LI', name: 'Liechtenstein', currency: 'CHF' },
  { code: 'LT', name: 'Lithuania',  currency: 'EUR' },
  { code: 'LU', name: 'Luxembourg', currency: 'EUR' },
  { code: 'MY', name: 'Malaysia',  currency: 'MYR' },
  { code: 'MX', name: 'Mexico',   currency: 'MXN' },
  { code: 'NL', name: 'Netherlands', currency: 'EUR' },
  { code: 'NG', name: 'Nigeria',     currency: 'NGN' },
  { code: 'NO', name: 'Norway',     currency: 'NOK' },
  { code: 'PK', name: 'Pakistan',   currency: 'PKR' },
  { code: 'PE', name: 'Peru',      currency: 'PEN' },
  { code: 'PH', name: 'Philippines', currency: 'PHP' },
  { code: 'PL', name: 'Poland',    currency: 'PLN' },
  { code: 'PT', name: 'Portugal', currency: 'EUR' },
  { code: 'RO', name: 'Romania',  currency: 'RON' },
  { code: 'SM', name: 'San Marino', currency: 'EUR' },
  { code: 'SK', name: 'Slovakia',  currency: 'EUR' },
  { code: 'ZA', name: 'South Africa', currency: 'ZAR' },
  { code: 'KR', name: 'South Korea',  currency: 'KRW' },
  { code: 'ES', name: 'Spain',        currency: 'EUR' },
  { code: 'SE', name: 'Sweden',       currency: 'SEK' },
  { code: 'CH', name: 'Switzerland',  currency: 'CHF' },
  { code: 'TZ', name: 'Tanzania',     currency: 'TZS' },
  { code: 'TH', name: 'Thailand',     currency: 'THB' },
  { code: 'UG', name: 'Uganda',       currency: 'UGX' },
  { code: 'US', name: 'United States', currency: 'USD' },
  { code: 'UY', name: 'Uruguay',       currency: 'UYU' },
  { code: 'VA', name: 'Vatican City',  currency: 'EUR' },
  { code: 'VN', name: 'Vietnam',       currency: 'VND' },
  { code: 'ZM', name: 'Zambia',        currency: 'ZMW' },
];

const flagUrl = (code) => `https://flagcdn.com/${code.toLowerCase()}.svg`;

/** Circular official flag (flagcdn SVG) with a globe fallback on error. */
function CountryFlag({ code, size = 22, className = '' }) {
  const [err, setErr] = useState(false);
  useEffect(() => { setErr(false); }, [code]);
  const box = { width: size, height: size, borderRadius: '50%', overflow: 'hidden', flexShrink: 0 };

  if (err || !code) {
    return (
      <div style={box} className={`ring-1 ring-border bg-secondary flex items-center justify-center ${className}`}>
        <Globe style={{ width: size * 0.55, height: size * 0.55 }} className="text-muted-foreground" />
      </div>
    );
  }
  return (
    <img
      src={flagUrl(code)}
      alt={code}
      onError={() => setErr(true)}
      style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
      className={`ring-1 ring-border bg-secondary ${className}`}
    />
  );
}

/**
 * TransfiCountryPicker — country + currency dropdown for the TransFi ramp.
 *
 * Lists only the official supported locations (above), filtered to the
 * currencies TransFi supports. Each row shows the official country flag, the
 * country name, and its currency code. The trigger shows flag + currency code.
 *
 * Props (same interface as TransfiFiatPicker — no parent logic changes):
 *   fiats     — array of { code, ... } from TransFi (filters supported locations)
 *   value     — selected currency code (e.g. 'USD')
 *   onChange  — (currencyCode) => void
 *   placement — 'bottom' (default) | 'top'
 */
export default function TransfiCountryPicker({ fiats = [], value, onChange, placement = 'bottom' }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  const fiatCodes = new Set(fiats.map(f => (f.code || '').toUpperCase()));
  // Only show locations whose currency TransFi supports.
  const locations = SUPPORTED_LOCATIONS.filter(l => fiatCodes.has(l.currency.toUpperCase()));

  // Track the chosen country so the trigger shows the correct flag — several
  // countries share a currency (e.g. EUR), so we can't derive it from `value`.
  const [selectedCode, setSelectedCode] = useState(() => {
    const match = locations.find(l => l.currency.toUpperCase() === (value || '').toUpperCase());
    return match?.code || locations[0]?.code || 'US';
  });

  // Sync only when the parent's currency changes to a *different* currency
  // than the currently displayed country's currency.
  useEffect(() => {
    const cur = SUPPORTED_LOCATIONS.find(l => l.code === selectedCode)?.currency;
    if (value && value.toUpperCase() !== cur?.toUpperCase()) {
      const match = locations.find(l => l.currency.toUpperCase() === value.toUpperCase());
      if (match) setSelectedCode(match.code);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  if (!locations.length) return null;

  const selected = SUPPORTED_LOCATIONS.find(l => l.code === selectedCode) || locations[0];
  const q = search.toLowerCase();
  const filtered = locations.filter(l =>
    l.name.toLowerCase().includes(q) ||
    l.currency.toLowerCase().includes(q) ||
    l.code.toLowerCase().includes(q)
  ).slice(0, 60);
  const posClass = placement === 'top' ? 'bottom-full mb-1' : 'top-full mt-1';

  const select = (loc) => {
    setSelectedCode(loc.code);
    onChange(loc.currency);
    setOpen(false);
    setSearch('');
  };

  return (
    <div ref={ref} className="relative flex-shrink-0">
      <button
        onClick={() => { setOpen(o => !o); setSearch(''); }}
        className="flex items-center gap-2 bg-secondary border border-border rounded-xl px-3 py-2 hover:border-primary/40 transition-colors"
      >
        <CountryFlag code={selected.code} size={22} />
        <span className="text-sm font-bold text-foreground">{selected.currency}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className={`absolute left-0 ${posClass} z-[9999] w-64 bg-card border border-border rounded-2xl shadow-xl overflow-hidden`}>
          <div className="p-2 border-b border-border">
            <input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Search country or currency..."
              className="w-full bg-secondary rounded-lg px-3 py-1.5 text-sm outline-none text-foreground placeholder:text-muted-foreground" />
          </div>
          <div className="max-h-56 overflow-y-auto p-1">
            {filtered.map(l => (
              <button key={l.code} onClick={() => select(l)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-secondary transition-colors text-left ${selectedCode === l.code ? 'bg-primary/10 text-primary' : 'text-foreground'}`}>
                <CountryFlag code={l.code} size={22} />
                <span className="flex-1 min-w-0 truncate font-medium">{l.name}</span>
                <span className="text-xs font-semibold text-muted-foreground flex-shrink-0">{l.currency}</span>
              </button>
            ))}
            {filtered.length === 0 && <p className="text-xs text-foreground/50 text-center py-4">No results</p>}
          </div>
        </div>
      )}
    </div>
  );
}