import { useState, useEffect, useRef } from 'react';
import CoinIcon from '@/components/us/CoinIcon';

const NET_LABELS = {
  ETH: 'ERC20', TRON: 'TRC20', BSC: 'BSC', POLYGON: 'Polygon',
  BTC: 'BTC', SOL: 'Solana', XRP: 'XRP', DOGE: 'DOGE',
  TRX: 'TRX', ADA: 'Cardano', TON: 'TON', BNB: 'BSC',
};
const netLabel = (n) => NET_LABELS[n] || n;

function assetLabel(symbol, network) {
  if (network && network !== symbol) return `${symbol} (${netLabel(network)})`;
  return symbol;
}

/**
 * Custom asset+network dropdown for TransFi ramps.
 * Matches the Swap widget CoinPicker button style — auto-width, centered,
 * with coin icons for every entry in the list.
 */
export default function TransFiAssetPicker({ cryptos = [], symbol, network, onChange }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Flatten cryptos into {symbol, network} entries
  const entries = cryptos.flatMap(c =>
    (c.networks?.length ? c.networks : [c.symbol]).map(n => ({
      symbol: c.symbol,
      name: c.name,
      network: n,
      key: `${c.symbol}::${n}`,
    }))
  );

  const selectedKey = `${symbol}::${network}`;
  const q = search.toLowerCase();
  const filtered = entries.filter(e =>
    e.symbol.toLowerCase().includes(q) ||
    e.name?.toLowerCase().includes(q) ||
    e.network?.toLowerCase().includes(q) ||
    netLabel(e.network).toLowerCase().includes(q)
  ).slice(0, 40);

  return (
    <div ref={ref} className="relative flex justify-center w-full">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 bg-secondary/60 border border-border rounded-xl px-3 py-2 hover:border-primary/40 transition-all"
      >
        <CoinIcon legacyTicker={symbol?.toLowerCase()} ticker={symbol?.toLowerCase()} size={22} />
        <span className="font-semibold text-sm text-foreground whitespace-nowrap">
          {assetLabel(symbol, network)}
        </span>
        <svg className="w-3 h-3 text-muted-foreground ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1 z-50 bg-card border border-border rounded-2xl shadow-xl w-64 max-w-[calc(100vw-2rem)] overflow-hidden">
          <div className="p-2 border-b border-border">
            <input
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search asset or network..."
              className="w-full bg-secondary rounded-lg px-3 py-1.5 text-sm outline-none text-foreground placeholder:text-muted-foreground"
            />
          </div>
          <div className="max-h-52 overflow-y-auto p-1">
            {filtered.map(e => (
              <button
                key={e.key}
                onClick={() => { onChange(e.symbol, e.network); setOpen(false); setSearch(''); }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-secondary transition-colors text-left ${selectedKey === e.key ? 'bg-primary/10 text-primary' : 'text-foreground'}`}
              >
                <CoinIcon legacyTicker={e.symbol.toLowerCase()} ticker={e.symbol.toLowerCase()} size={22} />
                <div className="flex-1 min-w-0">
                  <span className="font-semibold">{e.symbol}</span>
                  {e.network && e.network !== e.symbol && (
                    <span className="ml-1 text-[10px] text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">
                      {netLabel(e.network)}
                    </span>
                  )}
                  {e.name && <p className="text-[11px] text-muted-foreground truncate">{e.name}</p>}
                </div>
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="text-xs text-foreground/50 text-center py-4">No results</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}