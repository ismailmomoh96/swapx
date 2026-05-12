import { AlertCircle } from 'lucide-react';
import { getPaymentMethodsForCountry } from '@/config/paymentMethodsConfig';

export default function SimplePaymentMethodSelector({
  value,
  onChange,
  country,
  label = 'Payment Method',
}) {
  const methods = getPaymentMethodsForCountry(country);

  if (!methods || methods.length === 0) {
    return (
      <div className="bg-yellow-400/10 border border-yellow-400/30 rounded-lg p-3 flex items-start gap-2">
        <AlertCircle className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-xs text-yellow-400 font-semibold">No Payment Methods</p>
          <p className="text-xs text-yellow-400/80 mt-0.5">Payment methods unavailable for {country}</p>
        </div>
      </div>
    );
  }

  if (methods.length === 1) {
    const method = methods[0];
    return (
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{label}</label>
        <div className="w-full bg-secondary border border-border rounded-xl px-4 py-3 flex items-center gap-2 text-sm text-foreground">
          <span className="text-lg">{method.icon}</span>
          <span className="font-medium">{method.name}</span>
        </div>
      </div>
    );
  }

  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{label}</label>
      <div className="grid grid-cols-2 gap-2">
        {methods.map(method => (
          <button
            key={method.id}
            onClick={() => onChange(method.id)}
            className={`px-3 py-2.5 rounded-lg border text-xs font-medium transition-all flex items-center justify-center gap-2 ${
              value === method.id
                ? 'bg-primary border-primary text-primary-foreground'
                : 'bg-secondary border-border hover:border-primary/50 text-foreground'
            }`}
          >
            <span className="text-sm">{method.icon}</span>
            <span className="truncate">{method.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}