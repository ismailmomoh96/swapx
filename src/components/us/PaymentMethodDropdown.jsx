import { useState, useRef, useEffect } from 'react';
import { ChevronDown, CreditCard, Building2, Wallet, Banknote } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

const METHOD_ICONS = {
  CARD:          <CreditCard className="w-3.5 h-3.5" />,
  ACH:           <Building2 className="w-3.5 h-3.5" />,
  BANK_TRANSFER: <Building2 className="w-3.5 h-3.5" />,
  SEPA:          <Building2 className="w-3.5 h-3.5" />,
  UPI:           <Wallet className="w-3.5 h-3.5" />,
  PIX:           <Banknote className="w-3.5 h-3.5" />,
};

const METHOD_LABELS = {
  CARD:          'Credit / Debit Card',
  ACH:           'ACH Transfer',
  BANK_TRANSFER: 'Bank Transfer',
  SEPA:          'SEPA Transfer',
  UPI:           'UPI',
  PIX:           'Pix',
};

export default function PaymentMethodDropdown({ value, onChange, methods = [] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const activeLabel = METHOD_LABELS[value] || value;
  const activeIcon  = METHOD_ICONS[value] || <CreditCard className="w-3.5 h-3.5" />;

  return (
    <div ref={ref} className="relative w-full">
      {/* Trigger */}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-border text-sm font-semibold text-foreground transition-colors hover:border-primary/40 focus:outline-none focus:border-primary/60"
        style={{ backgroundColor: 'hsl(var(--secondary))' }}
      >
        <span className="flex items-center gap-2 text-foreground">
          <span className="text-muted-foreground">{activeIcon}</span>
          {activeLabel}
        </span>
        <ChevronDown className={`w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full left-0 right-0 mt-1.5 z-50 border border-border rounded-2xl shadow-2xl overflow-hidden"
            style={{ backgroundColor: 'hsl(var(--card))' }}
          >
            <div className="p-1.5">
              {methods.map(m => {
                const label = METHOD_LABELS[m.id] || m.name || m.id;
                const icon  = METHOD_ICONS[m.id]  || <CreditCard className="w-3.5 h-3.5" />;
                const active = value === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => { onChange(m.id); setOpen(false); }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-primary/10 text-primary'
                        : 'text-foreground hover:bg-secondary'
                    }`}
                  >
                    <span className={active ? 'text-primary' : 'text-muted-foreground'}>{icon}</span>
                    {label}
                    {active && (
                      <span className="ml-auto w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}