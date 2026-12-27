import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const PROVIDERS = [
  {
    id: 'changenow',
    name: 'SwapX v0.88',
    tagline: 'Fixed & Floating Rates',
    color: '#00e5cc',
  },
  {
    id: 'fixedfloat',
    name: 'SwapX v1.88',
    tagline: 'Fixed & Floating Rates',
    color: '#a78bfa',
    usRestricted: true,
  },
];

export default function ProviderSelector({ provider, setProvider, isUS }) {
  const [open, setOpen] = useState(false);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0 });
  const triggerRef = useRef(null);

  // Close on outside click (click, not mousedown, so flip button click is not eaten)
  useEffect(() => {
    const handler = (e) => {
      if (triggerRef.current && !triggerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);

  // Close on scroll/resize to avoid stale positioning
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const current = PROVIDERS.find(p => p.id === provider) || null;

  const handleToggle = () => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setDropdownPos({
        top: rect.bottom + 6,
        left: rect.left,
      });
    }
    setOpen(o => !o);
  };

  const handleSelect = (id) => {
    if (id !== provider) setProvider(id);
    setOpen(false);
  };

  return (
    <>
      {/* Trigger pill */}
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        className="flex items-center gap-0.5 sm:gap-1 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl bg-secondary/60 border border-border hover:border-primary/40 hover:bg-secondary transition-all font-space font-semibold tracking-tight leading-none text-foreground whitespace-nowrap"
      >
        {current && <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: current.color }} />}
        <span className="text-xs leading-none">{current ? current.name : 'Choose Provider'}</span>
        <ChevronDown className={`w-2.5 h-2.5 sm:w-3 sm:h-3 text-muted-foreground flex-shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      {/* Portal dropdown: rendered into document.body, fully outside widget DOM */}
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
                top: dropdownPos.top,
                left: Math.min(dropdownPos.left, window.innerWidth - 208 - 8),
                zIndex: 99999,
                width: 208,
                maxWidth: 'calc(100vw - 16px)',
              }}
              className="w-52 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden font-sans tracking-normal"
            >
              <div className="p-2 border-b border-border">
                <p className="text-xs font-semibold uppercase tracking-widest leading-none text-muted-foreground px-2 py-1">Choose Provider</p>
              </div>
              <div className="p-2 space-y-1">
                {PROVIDERS.map((p) => {
                  const disabled = p.usRestricted && isUS;
                  const active = provider === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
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
                          <span className="font-space font-semibold text-sm tracking-tight leading-none text-foreground">{p.name}</span>
                        </div>
                        {active && <Check className="w-3.5 h-3.5 text-primary flex-shrink-0" />}
                      </div>
                      <p className="text-xs font-medium leading-snug text-muted-foreground/80 mt-1 pl-4">
                        {disabled ? 'Not available in US' : p.tagline}
                      </p>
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
