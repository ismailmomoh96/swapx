import { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { getAllFiatCurrencies, getProvider } from '@/lib/assetManager';

export default function FiatSelector({ value, onChange, provider, label = 'Fiat Currency' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const p = getProvider(provider);
  const allFiats = getAllFiatCurrencies();
  const supportedFiats = p ? allFiats.filter(f => p.supportedFiats.includes(f.code)) : allFiats;
  const selected = supportedFiats.find(f => f.code === value);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Auto-select first fiat if current not available
  useEffect(() => {
    if (!selected && supportedFiats.length > 0 && value !== supportedFiats[0].code) {
      onChange(supportedFiats[0].code);
    }
  }, [supportedFiats, value, onChange, selected]);

  return (
    <div ref={ref} className="relative">
      <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
      <button
        onClick={() => supportedFiats.length > 1 && setOpen(o => !o)}
        disabled={supportedFiats.length === 0}
        className="flex items-center gap-2 w-full bg-secondary/60 border border-border rounded-xl px-3 py-2.5 hover:border-primary/40 transition-all disabled:opacity-50"
      >
        <span className="font-semibold text-sm text-foreground flex-1 text-left">{selected?.symbol || 'Select fiat'}</span>
        {supportedFiats.length > 1 && <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>

      {open && supportedFiats.length > 1 && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-card border border-border rounded-2xl shadow-xl w-full overflow-hidden">
          <div className="p-1 max-h-48 overflow-y-auto">
            {supportedFiats.map(fiat => (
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