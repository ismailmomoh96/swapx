import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Loader2, AlertCircle } from 'lucide-react';
import { getSupportedNetworks } from '@/lib/providerCapabilities';

export default function DynamicNetworkSelector({ value, onChange, provider, asset, label = 'Network' }) {
  const [networks, setNetworks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Keep latest callbacks/values in refs so the fetch effect
  // only re-runs when provider/asset actually change.
  const onChangeRef = useRef(onChange);
  const valueRef = useRef(value);
  onChangeRef.current = onChange;
  valueRef.current = value;

  const selected = networks.find(n => n.code === value);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getSupportedNetworks(provider, asset)
      .then(data => {
        if (cancelled) return;
        setNetworks(data);
        if (!data.some(n => n.code === valueRef.current) && data.length > 0) {
          onChangeRef.current?.(data[0].code);
        }
      })
      .catch(e => {
        if (cancelled) return;
        console.error('[DynamicNetworkSelector] Failed to fetch networks:', e);
        setError('Failed to load networks');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [provider, asset]);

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
          <span className="text-xs text-muted-foreground">Loading networks...</span>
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

  if (networks.length === 0) {
    return (
      <div>
        <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
        <div className="flex items-center gap-2 bg-secondary/40 border border-border rounded-xl px-3 py-2.5">
          <span className="text-xs text-muted-foreground">No networks available</span>
        </div>
      </div>
    );
  }

  if (networks.length === 1) {
    return (
      <div>
        <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
        <div className="flex items-center gap-2 bg-secondary/60 border border-border rounded-xl px-3 py-2.5">
          <span className="font-semibold text-sm text-foreground">{networks[0].name}</span>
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
        <span className="font-semibold text-sm text-foreground flex-1 text-left">{selected?.name || 'Select network'}</span>
        <ChevronDown className="w-4 h-4 text-muted-foreground" />
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-card border border-border rounded-2xl shadow-xl w-full overflow-hidden">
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
