import { getPaymentMethodsForProvider } from '@/lib/assetManager';

export default function PaymentMethodSelector({ value, onChange, provider, label = 'Payment Method' }) {
  const methods = getPaymentMethodsForProvider(provider);

  if (methods.length === 0) {
    return null;
  }

  if (methods.length === 1) {
    return (
      <div>
        <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
        <div className="flex items-center gap-2 bg-secondary/60 border border-border rounded-xl px-3 py-2.5">
          <span className="font-semibold text-sm text-foreground flex-1">{methods[0].name}</span>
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