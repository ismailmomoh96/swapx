import { useState, useRef, useEffect } from 'react';
import { ChevronDown, AlertCircle, Loader2 } from 'lucide-react';
import { getSupportedAssets } from '@/lib/providerCapabilities';
import { getCoinLogo } from '@/config/coinLogos';

export default function DynamicAssetSelector({ value, onChange, provider, country, label = 'Crypto' }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const ref = useRef(null);

  // Keep latest callbacks/values in refs so the fetch effect
  // only re-runs when provider/country actually change.
  const onChangeRef = useRef(onChange);
  const valueRef = useRef(value);
  onChangeRef.current = onChange;
  valueRef.current = value;

  const selected = assets.find(a => a.symbol === value);

  // Fetch assets when provider/country changes
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getSupportedAssets(provider, country)
      .then(data => {
        if (cancelled) return;
        setAssets(data);
        // Auto-select first if current not available
        if (!data.some(a => a.symbol === valueRef.current) && data.length > 0) {
          onChangeRef.current?.(data[0].symbol);
        }
      })
      .catch(e => {
        if (cancelled) return;
        console.error('[DynamicAssetSelector] Failed to fetch assets:', e);
        setError('Failed to load assets');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [provider, country]);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const q = search.toLowerCase();
  const filtered = assets.filter(a =>
    a.symbol.toLowerCase().includes(q) || a.name?.toLowerCase().includes(q)
  ).slice(0, 40);

  const logo = getCoinLogo(value);

  if (loading) {
    return (
      <div>
        <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
        <div className="flex items-center gap-2 w-full bg-secondary/60 border border-border rounded-xl px-3 py-2.5">
          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
          <span className="text-xs text-muted-foreground">Loading assets...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
        <div className="flex items-center gap-2 bg-destructive/10 border border-destructive/30 rounded-xl px-3 py-2.5">
          <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0" />
          <span className="text-xs text-destructive">{error}</span>
        </div>
      </div>
    );
  }

  if (assets.length === 0) {
    return (
      <div>
        <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
        <div className="flex items-center gap-2 bg-secondary/40 border border-border rounded-xl px-3 py-2.5">
          <span className="text-xs text-muted-foreground">No assets available in this region</span>
        </div>
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 w-full bg-secondary/60 border border-border rounded-xl px-3 py-2.5 hover:border-primary/40 transition-all"
      >
        <div className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0" style={{ backgroundColor: logo.color, color: 'white' }}>
          {logo.emoji}
        </div>
        <span className="font-semibold text-sm text-foreground flex-1 text-left">{value}</span>
        <ChevronDown className="w-4 h-4 text-muted-foreground" />
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-card border border-border rounded-2xl shadow-xl w-full min-w-max overflow-hidden">
          <div className="p-2 border-b border-border">
            <input
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search asset..."
              className="w-full bg-secondary rounded-lg px-3 py-1.5 text-xs outline-none text-foreground placeholder:text-muted-foreground"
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
                    <p className="text- text-muted-foreground truncate">{asset.name}</p>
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
