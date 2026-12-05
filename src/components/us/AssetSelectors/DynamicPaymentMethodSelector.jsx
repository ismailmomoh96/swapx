import { useState, useEffect, useRef } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { getSupportedPaymentMethods } from '@/lib/providerCapabilities';

export default function DynamicPaymentMethodSelector({ value, onChange, provider, country, label = 'Payment Method' }) {
  const [methods, setMethods] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Keep latest callbacks/values in refs so the fetch effect
  // only re-runs when provider/country actually change.
  const onChangeRef = useRef(onChange);
  const valueRef = useRef(value);
  onChangeRef.current = onChange;
  valueRef.current = value;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getSupportedPaymentMethods(provider, country)
      .then(data => {
        if (cancelled) return;
        setMethods(data);
        if (!data.some(m => m.code === valueRef.current) && data.length > 0) {
          onChangeRef.current?.(data[0].code);
        }
      })
      .catch(e => {
        if (cancelled) return;
        console.error('[DynamicPaymentMethodSelector] Failed to fetch methods:', e);
        setError('Failed to load payment methods');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [provider, country]);

  if (loading) {
    return (
      <div>
        <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
        <div className="flex items-center gap-2 w-full bg-secondary/60 border border-border rounded-xl px-3 py-2.5">
          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
          <span className="text-xs text-muted-foreground">Loading methods...</span>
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

  if (methods.length === 0) {
    return (
      <div>
        <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
        <div className="flex items-center gap-2 bg-secondary/40 border border-border rounded-xl px-3 py-2.5">
          <span className="text-xs text-muted-foreground">No payment methods available</span>
        </div>
      </div>
    );
  }

  if (methods.length === 1) {
    return (
      <div>
        <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
        <div className="flex items-center gap-2 bg-secondary/60 border border-border rounded-xl px-3 py-2.5">
          <span className="font-semibold text-sm text-foreground">{methods[0].name}</span>
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
      <div className="grid grid-cols-2 gap-2">
        {methods.map(method => (
          <button
            key={method.code}
            onClick={() => onChange(method.code)}
            className={`px-3 py-2.5 rounded-xl text-xs font-semibold transition-all border ${
              value === method.code
                ? 'bg-primary/20 border-primary text-primary'
                : 'bg-secondary/60 border-border text-foreground hover:border-primary/40'
            }`}
          >
            {method.name}
          </button>
        ))}
      </div>
    </div>
  );
}
