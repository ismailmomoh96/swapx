import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const PROVIDERS = [
  // { id: 'transfi', name: 'TransFi', color: 'hsl(262 80% 65%)' }, // hidden for now
  { id: 'quidax', name: 'SwapX v1.08', color: 'hsl(186 100% 50%)' },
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

  const current = PROVIDERS.find(p => p.id === value) || null;

  const handleToggle = () => { if (PROVIDERS.length < 2) return;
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
        className="flex items-center gap-0.5 sm:gap-1 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl bg-secondary/60 border border-border cursor-default font-space font-semibold tracking-tight leading-none text-foreground whitespace-nowrap"
      >
        {current && <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: current.color }} />}
        <span className="text-xs leading-none">{current ? current.name : 'Choose Provider'}</span>
        {PROVIDERS.length > 1 && <ChevronDown className={`w-2.5 h-2.5 sm:w-3 sm:h-3 text-muted-foreground flex-shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />}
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
                left: Math.min(pos.left, window.innerWidth - 176 - 8),
                zIndex: 99999,
                width: 176,
                maxWidth: 'calc(100vw - 16px)',
              }}
              className="w-44 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-2 border-b border-border">
                <p className="text-xs font-semibold uppercase tracking-widest leading-none text-muted-foreground px-2 py-1">Choose Provider</p>
              </div>
              <div className="p-2 space-y-1">
                {PROVIDERS.map(p => {
                  const active = value === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => handleSelect(p.id)}
                      className={`w-full text-left rounded-xl px-3 py-3 transition-all ${
                        active
                          ? 'bg-primary/10 border border-primary/30'
                          : 'hover:bg-secondary border border-transparent'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: p.color }} />
                          <span className="font-space font-semibold text-sm tracking-tight leading-none text-foreground">{p.name}</span>
                        </div>
                        {active && <Check className="w-3.5 h-3.5 text-primary flex-shrink-0" />}
                      </div>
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