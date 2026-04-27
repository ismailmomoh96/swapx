import { useState, useMemo } from 'react';
import { Search, ChevronDown, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getCoinName, getActiveLang } from '@/lib/coinNames';

export default function CoinSelector({ coins, selected, onSelect, label }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const lang = getActiveLang();

  const filtered = useMemo(() => {
    if (!coins) return [];
    const q = search.toLowerCase();
    return coins.filter(c =>
      c.code?.toLowerCase().includes(q) ||
      c.name?.toLowerCase().includes(q) ||
      getCoinName(c.code, c.name, lang).toLowerCase().includes(q)
    ).slice(0, 40);
  }, [coins, search, lang]);

  const coin = coins?.find(c => c.code === selected);
  const getImg = (c) => c?.logo || c?.image;

  return (
    <div className="relative">
      <p className="text-xs text-muted-foreground mb-1.5 font-medium">{label}</p>
      <button
        onClick={() => setOpen(true)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-secondary border border-border hover:border-primary/50 transition-all duration-200 group"
      >
        <div className="flex items-center gap-2">
          {getImg(coin) ? (
            <img src={getImg(coin)} alt={coin.code} className="w-6 h-6 rounded-full" onError={(e) => { e.target.style.display='none'; }} />
          ) : (
            <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary">
              {selected?.slice(0,1) || '?'}
            </div>
          )}
          <div className="text-left">
            <p className="font-semibold text-sm text-foreground">{coin?.code || 'Select'}</p>
            <p className="text-xs text-muted-foreground truncate max-w-[80px]">{coin?.network || getCoinName(coin?.code, coin?.name, lang) || ''}</p>
          </div>
        </div>
        <ChevronDown className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => { setOpen(false); setSearch(''); }} />
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.15 }}
              className="absolute z-50 top-full mt-2 left-0 right-0 glass rounded-2xl border border-border shadow-2xl overflow-hidden"
              style={{ minWidth: '240px' }}
            >
              <div className="p-3 border-b border-border">
                <div className="flex items-center gap-2 bg-background rounded-lg px-3 py-2">
                  <Search className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                  <input
                    autoFocus
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search coins..."
                    className="bg-transparent text-sm flex-1 outline-none text-foreground placeholder:text-muted-foreground"
                  />
                  {search && <button onClick={() => setSearch('')}><X className="w-3 h-3 text-muted-foreground" /></button>}
                </div>
              </div>
              <div className="overflow-y-auto max-h-60">
                {filtered.length === 0 ? (
                  <p className="text-center text-muted-foreground text-sm py-6">No coins found</p>
                ) : (
                  filtered.map(c => (
                    <button
                      key={`${c.code}-${c.network}`}
                      onClick={() => { onSelect(c.code); setOpen(false); setSearch(''); }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 hover:bg-primary/10 transition-colors ${selected === c.code ? 'bg-primary/10' : ''}`}
                    >
                      {c.logo || c.image ? (
                        <img src={c.logo || c.image} alt={c.code} className="w-7 h-7 rounded-full flex-shrink-0" onError={(e) => { e.target.style.display='none'; }} />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
                          {c.code?.slice(0,2)}
                        </div>
                      )}
                      <div className="text-left flex-1 min-w-0">
                        <p className="font-semibold text-sm text-foreground">{c.code}</p>
                        <p className="text-xs text-muted-foreground truncate">{getCoinName(c.code, c.name, lang)}</p>
                      </div>
                      {c.network && (
                        <span className="text-xs text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">{c.network}</span>
                      )}
                    </button>
                  ))
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}