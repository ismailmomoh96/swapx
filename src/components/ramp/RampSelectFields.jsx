import CoinIcon from '@/components/us/CoinIcon';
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

export function StablecoinSelect({ value, onChange }) {
  return (
    <div>
      <label className="text-xs font-semibold text-foreground/65 mb-1.5 block">Stablecoin</label>
      <div className="grid grid-cols-2 gap-2">
        {RAMP_STABLECOINS.map(c => (
          <button key={c.code} onClick={() => onChange(c.code)}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border transition-all text-sm ${value === c.code ? 'bg-primary/10 border-primary/40 text-primary' : 'bg-secondary border-border text-muted-foreground hover:text-foreground'}`}>
            <CoinIcon symbol={c.symbol} size={18} />
            <span className="font-semibold">{c.symbol}</span>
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