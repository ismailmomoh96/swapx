import { useState, useRef, useEffect } from 'react';
import { ChevronDown, AlertCircle } from 'lucide-react';
import { getAllCountries, getCountryByCode } from '@/config/countriesConfig';

export default function CountrySelector({ value, onChange, label = 'Country/Region' }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropdownRef = useRef(null);

  const countries = getAllCountries(false);
  const selected = getCountryByCode(value);

  const filtered = countries.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.code.toLowerCase().includes(search.toLowerCase())
  );

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  return (
    <div ref={dropdownRef} className="relative">
      <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{label}</label>

      <button
        onClick={() => setOpen(!open)}
        className="w-full bg-secondary border border-border rounded-xl px-4 py-3 flex items-center justify-between text-sm text-foreground hover:border-primary/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          {selected && (
            <>
              <span className="text-lg">{selected.flag}</span>
              <span className="font-medium">{selected.name}</span>
            </>
          )}
        </div>
        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-xl shadow-lg z-50">
          <div className="p-2 border-b border-border">
            <input
              type="text"
              placeholder="Search countries..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs outline-none focus:border-primary/50 transition-colors"
              autoFocus
            />
          </div>

          <div className="max-h-60 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-3 text-xs text-muted-foreground text-center">No countries found</div>
            ) : (
              filtered.map(country => (
                <button
                  key={country.code}
                  onClick={() => {
                    onChange(country.code);
                    setOpen(false);
                    setSearch('');
                  }}
                  className={`w-full text-left px-4 py-2.5 text-sm flex items-center gap-3 hover:bg-secondary transition-colors ${
                    value === country.code ? 'bg-secondary border-l-2 border-primary' : ''
                  }`}
                >
                  <span className="text-lg">{country.flag}</span>
                  <div className="flex-1">
                    <p className="font-medium text-foreground">{country.name}</p>
                    <p className="text-xs text-muted-foreground">{country.code}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}