import { useState, useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import CoinIcon from '@/components/us/CoinIcon';
import FiatFlagIcon from '@/components/ramp/FiatFlagIcon';
import { RAMP_COUNTRIES, RAMP_STABLECOINS, networksForCoin, networkLabel } from '@/config/rampConfig';

export function CountrySelect({ value, onChange }) {
  return (
    <div>
      <label className="text-xs font-semibold text-foreground/65 mb-1.5 block">Country</label>
      <div className="grid grid-cols-2 gap-2">
        {RAMP_COUNTRIES.map(c => (
          <button key={c.code} onClick={() => onChange(c.code)}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border transition-all text-sm ${value === c.code ? 'bg-primary/10 border-primary/40 text-primary' : 'bg-secondary border-border text-muted-foreground hover:text-foreground'}`}>
            <span className="text-base">{c.flag}</span>
            <span className="font-semibold">{c.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function NetworkSelect({ value, onChange, coin }) {
  const networks = networksForCoin(coin);
  return (
    <div>
      <label className="text-xs font-semibold text-foreground/65 mb-1.5 block">Network</label>
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary/50 transition-colors text-foreground">
        {networks.map(n => <option key={n} value={n}>{networkLabel(n)}</option>)}
      </select>
    </div>
  );
}

/** Compact coin picker matching the Swap interface dropdown pattern. */
export function RampCoinPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const selected = RAMP_STABLECOINS.find(c => c.code === value) || RAMP_STABLECOINS[0];

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="relative flex-shrink-0" ref={ref}>
      <button onClick={() => setOpen(v => !v)}
        className="flex items-center gap-2 bg-secondary border border-border rounded-xl px-3 py-2 hover:border-primary/40 transition-colors">
        <CoinIcon symbol={selected.symbol} size={22} />
        <span className="text-sm font-bold text-foreground">{selected.symbol}</span>
        <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="absolute top-full mt-1.5 left-0 z-50 w-48 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="p-2">
              {RAMP_STABLECOINS.map(c => (
                <button key={c.code} onClick={() => { onChange(c.code); setOpen(false); }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${value === c.code ? 'bg-primary/10 text-primary' : 'hover:bg-secondary text-foreground'}`}>
                  <CoinIcon symbol={c.symbol} size={20} />
                  <span className="font-semibold">{c.symbol}</span>
                  <span className="text-muted-foreground text-xs ml-auto truncate">{c.name}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Generic fiat currency picker — flag icon + currency code only.
 * Mirrors the CoinPicker layout. Accepts a dynamic list of currency codes.
 *
 * @param {string[]} currencies — e.g. ['USD', 'NGN', 'GHS']
 * @param {string}   value      — selected currency code
 * @param {function} onChange   — callback(code)
 */
export function FiatCurrencyPicker({ currencies = [], value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const list = currencies.length ? currencies : [];
  const selectedCode = value && list.includes(value) ? value : list[0] || '';

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  if (!list.length) return null;

  return (
    <div className="relative flex-shrink-0" ref={ref}>
      <button onClick={() => setOpen(v => !v)}
        className="flex items-center gap-2 bg-secondary border border-border rounded-xl px-3 py-2 hover:border-primary/40 transition-colors">
        <FiatFlagIcon currency={selectedCode} size={22} />
        <span className="text-sm font-bold text-foreground">{selectedCode.toUpperCase()}</span>
        <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="absolute top-full mt-1.5 left-0 z-50 max-h-60 overflow-y-auto w-44 bg-card border border-border rounded-2xl shadow-2xl"
          >
            <div className="p-2">
              {list.map(code => (
                <button key={code} onClick={() => { onChange(code); setOpen(false); }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${value === code ? 'bg-primary/10 text-primary' : 'hover:bg-secondary text-foreground'}`}>
                  <FiatFlagIcon currency={code} size={20} />
                  <span className="font-semibold">{code.toUpperCase()}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Compact fiat currency picker for Quidax (NGN/GHS) — delegates to the generic picker. */
export function RampCurrencyPicker({ value, onChange }) {
  const currencies = RAMP_COUNTRIES.map(c => c.currency);
  return <FiatCurrencyPicker currencies={currencies} value={value} onChange={onChange} />;
}