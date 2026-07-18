import { useState, useEffect, useRef } from 'react';
import CoinIcon from '@/components/us/CoinIcon';

function coinLabel(coin) {
  if (!coin) return '';
  const t = coin.ticker?.toUpperCase() || coin.legacyTicker?.toUpperCase();
  const net = coin.network?.toUpperCase();
  if (net && net !== t) return `${t} (${net})`;
  return t;
}

export const DEFAULT_COINS = [
  { legacyTicker: 'btc', ticker: 'btc', name: 'Bitcoin', network: 'btc' },
  { legacyTicker: 'eth', ticker: 'eth', name: 'Ethereum', network: 'eth' },
  { legacyTicker: 'sol', ticker: 'sol', name: 'Solana', network: 'sol' },
  { legacyTicker: 'xrp', ticker: 'xrp', name: 'XRP', network: 'xrp' },
  { legacyTicker: 'ltc', ticker: 'ltc', name: 'Litecoin', network: 'ltc' },
  { legacyTicker: 'bnb', ticker: 'bnb', name: 'BNB', network: 'bsc' },
  { legacyTicker: 'doge', ticker: 'doge', name: 'Dogecoin', network: 'doge' },
  { legacyTicker: 'ada', ticker: 'ada', name: 'Cardano', network: 'ada' },
  { legacyTicker: 'trx', ticker: 'trx', name: 'Tron', network: 'trx' },
  { legacyTicker: 'ton', ticker: 'ton', name: 'TON', network: 'ton' },
  { legacyTicker: 'usdttrc20', ticker: 'usdt', name: 'Tether (TRC20)', network: 'trx' },
  { legacyTicker: 'usdterc20', ticker: 'usdt', name: 'Tether (ERC20)', network: 'eth' },
];

export default function CoinPicker({ value, onChange, label, coins = [] }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  const list = coins.length ? coins : DEFAULT_COINS;
  const selected = list.find(c => c.legacyTicker === value) || list[0];

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const q = search.toLowerCase();
  const filtered = list.filter(c =>
    c.legacyTicker?.includes(q) ||
    c.ticker?.includes(q) ||
    c.name?.toLowerCase().includes(q) ||
    c.network?.includes(q)
  ).slice(0, 40);

  return (
    <div ref={ref} className="relative">
      {label && <p className="text-xs font-semibold text-foreground/65 mb-1.5">{label}</p>}
      <button onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 bg-secondary/60 border border-border rounded-xl px-3 py-2 hover:border-primary/40 transition-all">
        <CoinIcon legacyTicker={selected?.legacyTicker} ticker={selected?.ticker} displayLogo={selected?.image} size={22} />
        <span className="font-semibold text-sm text-foreground">{coinLabel(selected)}</span>
        <svg className="w-3 h-3 text-muted-foreground ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-card border border-border rounded-2xl shadow-xl w-64 overflow-hidden">
          <div className="p-2 border-b border-border">
            <input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Search coin or network..."
              className="w-full bg-secondary rounded-lg px-3 py-1.5 text-sm outline-none text-foreground placeholder:text-muted-foreground" />
          </div>
          <div className="max-h-52 overflow-y-auto p-1">
            {filtered.map(c => (
              <button key={c.legacyTicker}
                onClick={() => { onChange(c.legacyTicker); setOpen(false); setSearch(''); }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-secondary transition-colors text-left ${value === c.legacyTicker ? 'bg-primary/10 text-primary' : 'text-foreground'}`}>
                <CoinIcon legacyTicker={c.legacyTicker} ticker={c.ticker} displayLogo={c.image} size={22} />
                <div className="flex-1 min-w-0">
                  <span className="font-semibold">{c.ticker?.toUpperCase()}</span>
                  {c.network && c.network !== c.ticker && (
                    <span className="ml-1 text-[10px] text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">{c.network}</span>
                  )}
                  <p className="text-[11px] text-muted-foreground truncate">{c.name}</p>
                </div>
              </button>
            ))}
            {filtered.length === 0 && <p className="text-xs text-foreground/50 text-center py-4">No results</p>}
          </div>
        </div>
      )}
    </div>
  );
}