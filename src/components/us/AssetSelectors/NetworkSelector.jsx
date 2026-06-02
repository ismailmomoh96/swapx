import { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { getNetworksForCrypto } from '@/lib/assetManager';

export default function NetworkSelector({ value, onChange, crypto, label = 'Network' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const networks = getNetworksForCrypto(crypto);
  const selected = networks.find(n => n.code === value);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Auto-select first network if current value not available
  useEffect(() => {
    if (!selected && networks.length > 0 && value !== networks[0].code) {
      onChange(networks[0].code);
    }
  }, [networks, value, onChange, selected]);

  return (
    <div ref={ref} className="relative">
      <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
      <button
        onClick={() => networks.length > 1 && setOpen(o => !o)}
        disabled={networks.length === 0}
        className="flex items-center gap-2 w-full bg-secondary/60 border border-border rounded-xl px-3 py-2.5 hover:border-primary/40 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <span className="font-semibold text-sm text-foreground flex-1 text-left">{selected?.name || 'Select network'}</span>
        {networks.length > 1 && <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>

      {open && networks.length > 1 && (
        <div className="absolute top-full left-0 mt-1 z-50 border border-border rounded-2xl shadow-xl w-full overflow-hidden" style={{ backgroundColor: 'hsl(var(--card))' }}>
          <div className="p-1">
            {networks.map(net => (
              <button
                key={net.code}
                onClick={() => {
                  onChange(net.code);
                  setOpen(false);
                }}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs hover:bg-secondary transition-colors text-left ${
                  value === net.code ? 'bg-primary/10 text-primary' : 'text-foreground'
                }`}
              >
                <span className="font-semibold">{net.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}