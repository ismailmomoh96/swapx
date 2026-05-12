import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Loader2, AlertCircle } from 'lucide-react';
import { getSupportedFiatCurrencies, getFiatCurrencyDetails } from '@/lib/providerCapabilities';

export default function DynamicFiatSelector({ value, onChange, provider, country, label = 'Fiat Currency' }) {
  const [open, setOpen] = useState(false);
  const [fiats, setFiats] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const ref = useRef(null);

  const selected = fiats.find(f => f.code === value);

  // Fetch fiats when provider/country changes
  useEffect(() => {
    setLoading(true);
    setError(null);
    getSupportedFiatCurrencies(provider, country)
      .then(async codes => {
        const details = await Promise.all(
          codes.map(code => getFiatCurrencyDetails(provider, code))
        );
        const fiatList = codes.map((code, i) => ({
          code,
          ...details[i],
        })).filter(Boolean);
        setFiats(fiatList);
        
        // Auto-select first if current not available
        if (!fiatList.some(f => f.code === value) && fiatList.length > 0) {
          onChange(fiatList[0].code);
        }
      })
      .catch(e => {
        console.error('[DynamicFiatSelector] Failed to fetch fiats:', e);
        setError('Failed to load currencies');
      })
      .finally(() => setLoading(false));
  }, [provider, country, onChange, value]);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  if (loading) {
    return (
      <div>
        <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
        <div className="flex items-center gap-2 w-full bg-secondary/60 border border-border rounded-xl px-3 py-2.5">
          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
          <span className="text-xs text-muted-foreground">Loading currencies...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
        <div className="flex items-center gap-2 bg-destructive/10 border border-destructive/30 rounded-xl px-3 py-2.5">
          <AlertCircle className="w-4 h-4 text-destructive" />
          <span className="text-xs text-destructive">{error}</span>
        </div>
      </div>
    );
  }

  if (fiats.length === 0) {
    return (
      <div>
        <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
        <div className="flex items-center gap-2 bg-secondary/40 border border-border rounded-xl px-3 py-2.5">
          <span className="text-xs text-muted-foreground">No currencies available</span>
        </div>
      </div>
    );
  }

  if (fiats.length === 1) {
    return (
      <div>
        <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
        <div className="flex items-center gap-2 bg-secondary/60 border border-border rounded-xl px-3 py-2.5">
          <span className="font-semibold text-sm text-foreground">{fiats[0].symbol}</span>
          <span className="text-xs text-muted-foreground">{fiats[0].name}</span>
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
        <span className="font-semibold text-sm text-foreground flex-1 text-left">{selected?.symbol || 'Select currency'}</span>
        <ChevronDown className="w-4 h-4 text-muted-foreground" />
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-card border border-border rounded-2xl shadow-xl w-full overflow-hidden">
          <div className="p-1 max-h-48 overflow-y-auto">
            {fiats.map(fiat => (
              <button
                key={fiat.code}
                onClick={() => {
                  onChange(fiat.code);
                  setOpen(false);
                }}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs hover:bg-secondary transition-colors text-left ${
                  value === fiat.code ? 'bg-primary/10 text-primary' : 'text-foreground'
                }`}
              >
                <span className="font-semibold">{fiat.symbol}</span>
                <span className="text-[10px] text-muted-foreground">{fiat.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}