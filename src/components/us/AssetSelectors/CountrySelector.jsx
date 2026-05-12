import { useState, useRef, useEffect } from 'react';
import { ChevronDown, AlertCircle } from 'lucide-react';
import { getAvailableCountries, isRestricted } from '@/lib/countryDetection';

export default function CountrySelector({ value, onChange, label = 'Country/Region' }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  const countries = getAvailableCountries();
  const selected = countries.find(c => c.code === value);
  const restricted = isRestricted(value);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const q = search.toLowerCase();
  const filtered = countries.filter(c =>
    c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
  ).slice(0, 30);

  return (
    <div ref={ref} className="relative">
      <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
      <button
        onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-2 w-full border rounded-xl px-3 py-2.5 hover:border-primary/40 transition-all ${
          restricted
            ? 'bg-red-400/10 border-red-400/30'
            : 'bg-secondary/60 border-border'
        }`}
      >
        <span className="font-semibold text-sm text-foreground flex-1 text-left">
          {selected?.name || 'Select country'}
        </span>
        <ChevronDown className="w-4 h-4 text-muted-foreground" />
      </button>

      {restricted && (
        <p className="text-xs text-red-400 mt-1.5 flex items-center gap-1">
          <AlertCircle className="w-3 h-3" /> Service unavailable in this region
        </p>
      )}

      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-card border border-border rounded-2xl shadow-xl w-full overflow-hidden">
          <div className="p-2 border-b border-border">
            <input
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search country..."
              className="w-full bg-secondary rounded-lg px-3 py-1.5 text-xs outline-none text-foreground placeholder:text-muted-foreground"
            />
          </div>
          <div className="max-h-48 overflow-y-auto p-1">
            {filtered.map(country => (
              <button
                key={country.code}
                onClick={() => {
                  onChange(country.code);
                  setOpen(false);
                  setSearch('');
                }}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs hover:bg-secondary transition-colors text-left ${
                  value === country.code ? 'bg-primary/10 text-primary' : 'text-foreground'
                }`}
              >
                <span className="font-semibold">{country.code}</span>
                <span className="text-[10px] text-muted-foreground">{country.name}</span>
              </button>
            ))}
            {filtered.length === 0 && <p className="text-xs text-muted-foreground text-center py-3">No countries found</p>}
          </div>
        </div>
      )}
    </div>
  );
}