import { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { getCryptoAsset, getSupportedCryptos } from '@/lib/assetManager';
import { getCoinLogo } from '@/config/coinLogos';

export default function CryptoSelector({ value, onChange, provider, label = 'Crypto' }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  const cryptos = getSupportedCryptos(provider);
  const selected = getCryptoAsset(value);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const q = search.toLowerCase();
  const filtered = cryptos
    .map(c => getCryptoAsset(c))
    .filter(a => a && (a.symbol.toLowerCase().includes(q) || a.name.toLowerCase().includes(q)))
    .slice(0, 30);

  const logo = getCoinLogo(value);

  return (
    <div ref={ref} className="relative">
      <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 w-full bg-secondary/60 border border-border rounded-xl px-3 py-2.5 hover:border-primary/40 transition-all"
      >
        <div className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold" style={{ backgroundColor: logo.color, color: 'white' }}>
          {logo.emoji}
        </div>
        <span className="font-semibold text-sm text-foreground flex-1 text-left">{value}</span>
        <ChevronDown className="w-4 h-4 text-muted-foreground" />
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 border border-border rounded-2xl shadow-xl w-full min-w-max overflow-hidden" style={{ backgroundColor: 'hsl(var(--card))' }}>
          <div className="p-2 border-b border-border">
            <input
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search coin..."
              className="w-full rounded-lg px-3 py-1.5 text-xs outline-none text-foreground placeholder:text-muted-foreground border border-border" style={{ backgroundColor: 'hsl(var(--secondary))' }}
            />
          </div>
          <div className="max-h-48 overflow-y-auto p-1">
            {filtered.map(asset => {
              const assetLogo = getCoinLogo(asset.symbol);
              return (
                <button
                  key={asset.symbol}
                  onClick={() => {
                    onChange(asset.symbol);
                    setOpen(false);
                    setSearch('');
                  }}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs hover:bg-secondary transition-colors text-left ${
                    value === asset.symbol ? 'bg-primary/10 text-primary' : 'text-foreground'
                  }`}
                >
                  <div className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0" style={{ backgroundColor: assetLogo.color, color: 'white' }}>
                    {assetLogo.emoji}
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="font-semibold">{asset.symbol}</span>
                    <p className="text-[10px] text-muted-foreground truncate">{asset.name}</p>
                  </div>
                </button>
              );
            })}
            {filtered.length === 0 && <p className="text-xs text-muted-foreground text-center py-3">No assets found</p>}
          </div>
        </div>
      )}
    </div>
  );
}