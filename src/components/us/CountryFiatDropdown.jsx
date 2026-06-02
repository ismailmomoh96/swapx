import { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { getCountryByCode } from '@/config/countriesConfig';
import { AnimatePresence, motion } from 'framer-motion';

// Ordered: majors first, then rest
const COUNTRY_LIST    = ['US', 'EU', 'GB', 'CA', 'AU', 'NG', 'GH', 'IN', 'BR', 'KE', 'ZA', 'SG'];
const COUNTRY_LIST_NO_EU = ['US', 'GB', 'CA', 'AU', 'NG', 'GH', 'IN', 'BR', 'KE', 'ZA', 'SG'];

export default function CountryFiatDropdown({ value, onChange, includeEU = true }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const list = includeEU ? COUNTRY_LIST : COUNTRY_LIST_NO_EU;

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const selected = getCountryByCode(value);
  const fiatCode = selected?.fiatCurrency || value;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1 text-xs font-semibold text-foreground hover:text-primary transition-colors outline-none"
      >
        <span>{fiatCode}</span>
        <ChevronDown className={`w-3 h-3 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full right-0 mt-1.5 z-50 w-28 border border-border rounded-2xl shadow-2xl overflow-hidden"
            style={{ backgroundColor: 'hsl(var(--card))' }}
          >
            <div className="p-1.5 max-h-52 overflow-y-auto">
              {list.map(code => {
                const cd = getCountryByCode(code);
                if (!cd) return null;
                const currency = cd.fiatCurrency || code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => { onChange(code); setOpen(false); }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                      value === code
                        ? 'bg-primary/10 text-primary'
                        : 'text-foreground hover:bg-secondary'
                    }`}
                  >
                    <span>{currency}</span>
                    {value === code && <span className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />}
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