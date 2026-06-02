import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Globe } from 'lucide-react';
import { getCountryByCode } from '@/config/countriesConfig';
import { AnimatePresence, motion } from 'framer-motion';

const COUNTRY_LIST = ['US', 'GB', 'EU', 'NG', 'GH', 'IN', 'BR', 'KE', 'ZA', 'AU', 'SG', 'CA'];
const COUNTRY_LIST_NO_EU = ['US', 'GB', 'NG', 'GH', 'IN', 'BR', 'KE', 'ZA', 'AU', 'SG', 'CA'];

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

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1 text-xs font-semibold text-foreground hover:text-primary transition-colors outline-none"
      >
        <Globe className="w-3 h-3 text-muted-foreground" />
        <span>{selected?.flag || ''} {selected?.fiatCurrency || value}</span>
        <ChevronDown className={`w-3 h-3 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full right-0 mt-1.5 z-50 w-44 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="p-1.5 max-h-52 overflow-y-auto">
              {list.map(code => {
                const cd = getCountryByCode(code);
                if (!cd) return null;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => { onChange(code); setOpen(false); }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                      value === code
                        ? 'bg-primary/10 text-primary'
                        : 'text-foreground hover:bg-secondary'
                    }`}
                  >
                    <span className="text-base leading-none">{cd.flag || code}</span>
                    <span>{cd.fiatCurrency || code}</span>
                    <span className="ml-auto text-muted-foreground font-normal text-[10px]">{cd.name || ''}</span>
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