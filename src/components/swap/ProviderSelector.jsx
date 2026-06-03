import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const PROVIDERS = [
  {
    id: 'changenow',
    name: 'ChangeNOW',
    tagline: 'Best for most swaps',
    features: ['488+ assets', 'Instant swaps', 'No account needed'],
    color: '#00e5cc',
  },
  {
    id: 'fixedfloat',
    name: 'FixedFloat',
    tagline: 'Fixed & floating rates',
    features: ['188+ assets', 'Fixed & floating rates', 'Fast execution'],
    color: '#a78bfa',
    usRestricted: true,
  },
];

export default function ProviderSelector({ provider, setProvider, isUS }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const current = PROVIDERS.find(p => p.id === provider) || PROVIDERS[0];

  const handleSelect = (id) => {
    if (id === provider) { setOpen(false); return; }
    setProvider(id);
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative w-auto max-w-[160px]">
      {/* Trigger pill */}
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-secondary/60 border border-border hover:border-primary/40 hover:bg-secondary transition-all text-sm font-medium text-foreground w-full"
      >
        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: current.color }} />
        <span className="flex-1 text-left truncate">{current.name}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground flex-shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 top-full mt-2 z-50 w-64 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="p-2 border-b border-border">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 px-2 py-1">Choose Provider</p>
            </div>
            <div className="p-2 space-y-1">
              {PROVIDERS.map((p) => {
                const disabled = p.usRestricted && isUS;
                const active = provider === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => !disabled && handleSelect(p.id)}
                    disabled={disabled}
                    className={`w-full text-left rounded-xl px-3 py-3 transition-all ${
                      disabled
                        ? 'opacity-40 cursor-not-allowed'
                        : active
                        ? 'bg-primary/10 border border-primary/30'
                        : 'hover:bg-secondary border border-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: p.color }} />
                        <span className="font-semibold text-sm text-foreground">{p.name}</span>
                        {disabled && <span className="text-[10px] text-muted-foreground/60 font-normal">(US unavailable)</span>}
                      </div>
                      {active && <Check className="w-3.5 h-3.5 text-primary flex-shrink-0" />}
                    </div>
                    <p className="text-[11px] text-muted-foreground mb-1.5 pl-4">{p.tagline}</p>
                    <div className="flex flex-wrap gap-1 pl-4">
                      {p.features.map(f => (
                        <span key={f} className="text-[10px] px-1.5 py-0.5 rounded-md bg-secondary text-muted-foreground">{f}</span>
                      ))}
                    </div>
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