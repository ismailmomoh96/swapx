import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const PROVIDERS = [
  { id: 'quidax', name: 'Quidax', tagline: 'Local bank transfer · NG & GH', color: 'hsl(186 100% 50%)' },
  { id: 'transfi', name: 'TransFi', tagline: 'Coming Soon', color: 'hsl(262 80% 65%)', comingSoon: true },
];

export default function BuySellProviderSelector({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => { window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); };
  }, [open]);

  const current = PROVIDERS.find(p => p.id === value) || PROVIDERS[0];

  const handleToggle = () => {
    if (!open && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      setPos({ top: rect.bottom + 6, left: rect.left });
    }
    setOpen(o => !o);
  };

  const handleSelect = (id) => {
    onChange(id);
    setOpen(false);
  };

  return (
    <>
      <button
        ref={ref}
        onClick={handleToggle}
        className="flex items-center gap-0.5 sm:gap-1 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl bg-secondary/60 border border-border hover:border-primary/40 hover:bg-secondary transition-all font-medium text-foreground whitespace-nowrap"
      >
        <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: current.color }} />
        <span className="text-[10px] sm:text-xs">{current.name}</span>
        <ChevronDown className={`w-2.5 h-2.5 sm:w-3 sm:h-3 text-muted-foreground flex-shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.97 }}
              transition={{ duration: 0.15 }}
              style={{
                position: 'fixed',
                top: pos.top,
                left: Math.min(pos.left, window.innerWidth - 264 - 8),
                zIndex: 99999,
                width: 264,
                maxWidth: 'calc(100vw - 16px)',
              }}
              className="w-64 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-2 border-b border-border">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-2 py-1">Choose Provider</p>
              </div>
              <div className="p-2 space-y-1">
                {PROVIDERS.map(p => {
                  const disabled = p.comingSoon;
                  const active = value === p.id;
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
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: p.color }} />
                          <span className="font-semibold text-sm text-foreground">{p.name}</span>
                        </div>
                        {active && <Check className="w-3.5 h-3.5 text-primary flex-shrink-0" />}
                      </div>
                      <p className="text-[11px] text-muted-foreground/80 mt-1 pl-4">{p.tagline}</p>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}