import { useState, useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';

/**
 * Inline SVG flags — no emoji, no Unicode regional indicators.
 * Each flag is a full-bleed SVG sized to fill its circular container.
 */
export const FLAGS = {
  NGN: (
    <svg viewBox="0 0 6 4" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="6" height="1.333" y="0" fill="#008751" />
      <rect width="6" height="1.333" y="1.333" fill="#FFFFFF" />
      <rect width="6" height="1.333" y="2.667" fill="#008751" />
    </svg>
  ),
  GHS: (
    <svg viewBox="0 0 9 6" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="9" height="2" y="0" fill="#CE1126" />
      <rect width="9" height="2" y="2" fill="#FCD116" />
      <rect width="9" height="2" y="4" fill="#006B3F" />
      <polygon points="4.5,0.7 5.3,2.3 3.7,2.3" fill="#000000" />
    </svg>
  ),
  USD: (
    <svg viewBox="0 0 13 10" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="13" height="10" fill="#B22234" />
      {[0, 2, 4, 6, 8].map(y => (
        <rect key={y} width="13" height="0.769" y={y + 0.385} fill="#FFFFFF" />
      ))}
      <rect width="5" height="5.385" fill="#3C3B6E" />
    </svg>
  ),
  EUR: (
    <svg viewBox="0 0 8 6" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="8" height="3" y="0" fill="#003399" />
      <rect width="8" height="3" y="3" fill="#FFCC00" />
    </svg>
  ),
  FR: (
    <svg viewBox="0 0 3 2" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="1" height="2" x="0" fill="#0055A4" />
      <rect width="1" height="2" x="1" fill="#FFFFFF" />
      <rect width="1" height="2" x="2" fill="#EF4135" />
    </svg>
  ),
  ES: (
    <svg viewBox="0 0 3 2" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="3" height="0.5" y="0" fill="#AA151B" />
      <rect width="3" height="1" y="0.5" fill="#F1BF00" />
      <rect width="3" height="0.5" y="1.5" fill="#AA151B" />
    </svg>
  ),
  DE: (
    <svg viewBox="0 0 5 3" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="5" height="1" y="0" fill="#000000" />
      <rect width="5" height="1" y="1" fill="#DD0000" />
      <rect width="5" height="1" y="2" fill="#FFCE00" />
    </svg>
  ),
  PT: (
    <svg viewBox="0 0 5 3" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="2" height="3" x="0" fill="#006600" />
      <rect width="3" height="3" x="2" fill="#FF0000" />
      <circle cx="2" cy="1.5" r="0.5" fill="#FFD700" />
      <circle cx="2" cy="1.5" r="0.28" fill="#006600" />
    </svg>
  ),
  IT: (
    <svg viewBox="0 0 3 2" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="1" height="2" x="0" fill="#009246" />
      <rect width="1" height="2" x="1" fill="#FFFFFF" />
      <rect width="1" height="2" x="2" fill="#CE2B37" />
    </svg>
  ),
  RU: (
    <svg viewBox="0 0 3 2" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="3" height="0.667" y="0" fill="#FFFFFF" />
      <rect width="3" height="0.667" y="0.667" fill="#0039A6" />
      <rect width="3" height="0.667" y="1.333" fill="#D52B1E" />
    </svg>
  ),
  SA: (
    <svg viewBox="0 0 4 3" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="4" height="3" fill="#006C35" />
      <rect width="2.6" height="0.16" x="0.7" y="1.95" fill="#FFFFFF" />
    </svg>
  ),
  CN: (
    <svg viewBox="0 0 5 3" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="5" height="3" fill="#DE2910" />
      <polygon points="0.5,0.5 0.62,0.85 0.98,0.85 0.69,1.07 0.81,1.42 0.5,1.2 0.19,1.42 0.31,1.07 0.02,0.85 0.38,0.85" fill="#FFDE00" />
    </svg>
  ),
  JP: (
    <svg viewBox="0 0 3 2" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="3" height="2" fill="#FFFFFF" />
      <circle cx="1.5" cy="1" r="0.6" fill="#BC002D" />
    </svg>
  ),
  KR: (
    <svg viewBox="0 0 3 2" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="3" height="2" fill="#FFFFFF" />
      <circle cx="1.5" cy="1" r="0.6" fill="#CD2E3A" />
      <path d="M1.5,0.4 A0.6,0.6 0 0 1 1.5,1.6 A0.3,0.3 0 0 0 1.5,1 A0.3,0.3 0 0 1 1.5,0.4 Z" fill="#0047A0" />
    </svg>
  ),
  GBP: (
    <svg viewBox="0 0 6 3" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="6" height="3" fill="#012169" />
      <path d="M0,0 L6,3 M6,0 L0,3" stroke="#FFFFFF" strokeWidth="0.4" />
      <path d="M0,0 L6,3 M6,0 L0,3" stroke="#C8102E" strokeWidth="0.2" clipPath="inset(0)" />
      <path d="M3,0 L3,3 M0,1.5 L6,1.5" stroke="#FFFFFF" strokeWidth="0.6" />
      <path d="M3,0 L3,3 M0,1.5 L6,1.5" stroke="#C8102E" strokeWidth="0.3" />
    </svg>
  ),
  INR: (
    <svg viewBox="0 0 15 10" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="15" height="3.333" fill="#FF9933" />
      <rect width="15" height="3.333" y="3.333" fill="#FFFFFF" />
      <rect width="15" height="3.333" y="6.667" fill="#138808" />
      <circle cx="7.5" cy="5" r="1.2" fill="none" stroke="#000080" strokeWidth="0.2" />
    </svg>
  ),
  BRL: (
    <svg viewBox="0 0 10 7" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="10" height="7" fill="#009C3B" />
      <polygon points="0,3.5 5,0.5 10,3.5 5,6.5" fill="#FFDF00" />
      <circle cx="5" cy="3.5" r="1.4" fill="#002776" />
      <path d="M3.8,3.2 Q5,2.4 6.2,3.6" stroke="#FFFFFF" strokeWidth="0.25" fill="none" />
    </svg>
  ),
  KES: (
    <svg viewBox="0 0 6 4" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="2" height="4" x="0" fill="#000000" />
      <rect width="2" height="4" x="2" fill="#BB0000" />
      <rect width="2" height="4" x="4" fill="#006600" />
      <ellipse cx="3" cy="2" rx="0.9" ry="1.2" fill="#FFFFFF" />
      <ellipse cx="3" cy="2" rx="0.6" ry="0.8" fill="#BB0000" />
    </svg>
  ),
  AUD: (
    <svg viewBox="0 0 6 3" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="6" height="3" fill="#00008B" />
      <polygon points="0,0 0,3 3,1.5" fill="#FFFFFF" />
      <polygon points="0,0 0,3 1.5,1.5" fill="#FF0000" />
      <polygon points="3,0 3,3 6,1.5" fill="#FFFFFF" />
      <polygon points="3,0 3,3 4.5,1.5" fill="#FF0000" />
      <polygon points="0,0 6,0 3,1.5" fill="#FFFFFF" />
      <polygon points="0,0 6,0 3,1" fill="#FF0000" />
      <polygon points="0,3 6,3 3,1.5" fill="#FFFFFF" />
      <polygon points="0,3 6,3 3,2" fill="#FF0000" />
    </svg>
  ),
  SGD: (
    <svg viewBox="0 0 6 4" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="6" height="2" y="0" fill="#ED2939" />
      <rect width="6" height="2" y="2" fill="#FFFFFF" />
      <circle cx="3" cy="2" r="0.8" fill="none" stroke="#FFFFFF" strokeWidth="0.15" />
    </svg>
  ),
};

export function FlagIcon({ code, size = 22, className = '' }) {
  const svg = FLAGS[code];
  return (
    <div
      style={{ width: size, height: size, borderRadius: '50%', overflow: 'hidden', flexShrink: 0 }}
      className={`ring-1 ring-border ${className}`}
    >
      {svg || <div className="w-full h-full bg-secondary" />}
    </div>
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
 * Renders SVG flag + currency code only — no country names.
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
  const filtered = fiats.filter(f => f.code?.toLowerCase().includes(q)).slice(0, 40);
  const posClass = placement === 'top' ? 'bottom-full mb-1' : 'top-full mt-1';

  return (
    <div ref={ref} className="relative flex-shrink-0">
      <button
        onClick={() => { setOpen(o => !o); setSearch(''); }}
        className="flex items-center gap-2 bg-secondary border border-border rounded-xl px-3 py-2 hover:border-primary/40 transition-colors"
      >
        <FlagIcon code={code} size={22} />
        <span className="text-sm font-bold text-foreground">{code}</span>
        <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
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