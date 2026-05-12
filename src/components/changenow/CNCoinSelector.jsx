import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Search } from 'lucide-react';

export default function CNCoinSelector({ coins = [], selected, onSelect, label }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Use legacyTicker as unique key (e.g. "ethbsc", "etharb") to disambiguate multi-network coins
  const selectedCoin = coins.find(c => (c.legacyTicker || '').toLowerCase() === (selected || '').toLowerCase());
  const displayName = selectedCoin?.legacyTicker?.toUpperCase() || selected?.toUpperCase() || '—';
  const displayLegacy = selectedCoin?.name || '';

  const filtered = coins.filter(c => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (c.legacyTicker || '').toLowerCase().includes(q)
      || (c.ticker || '').toLowerCase().includes(q)
      || (c.name || '').toLowerCase().includes(q);
  }).slice(0, 80);

  return (
    <div className="relative" ref={ref}>
      <p className="text-xs text-muted-foreground mb-2 font-medium">{label}</p>
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 bg-secondary/60 hover:bg-secondary rounded-xl px-3 py-2 border border-border hover:border-primary/40 transition-all"
      >
        <div className="flex flex-col items-start">
          <span className="text-sm font-space font-bold text-foreground leading-tight">{displayName}</span>
          {displayLegacy && <span className="text-[10px] text-muted-foreground leading-tight">{displayLegacy}</span>}
        </div>
        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 w-64 bg-popover border border-border rounded-2xl shadow-xl overflow-hidden">
          <div className="p-2 border-b border-border">
            <div className="flex items-center gap-2 bg-secondary rounded-xl px-3 py-2">
              <Search className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
              <input
                autoFocus
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search coin..."
                className="bg-transparent text-sm outline-none text-foreground placeholder:text-muted-foreground w-full"
              />
            </div>
          </div>
          <div className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">No coins found</p>
            )}
            {filtered.map(coin => {
              const key = coin.legacyTicker || coin.ticker || '';
              const isSelected = key.toLowerCase() === (selected || '').toLowerCase();
              return (
                <button
                  key={key}
                  onClick={() => { onSelect(key.toLowerCase()); setOpen(false); setSearch(''); }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 hover:bg-secondary transition-colors text-left ${isSelected ? 'bg-primary/10' : ''}`}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{key.toUpperCase()}</p>
                    <p className="text-xs text-muted-foreground truncate">{coin.name || ''}</p>
                  </div>
                  {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}