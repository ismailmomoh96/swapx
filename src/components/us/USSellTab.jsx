import { useState } from 'react';
import { ExternalLink, CreditCard, Building2 } from 'lucide-react';

const COINS = ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE', 'ADA', 'LTC', 'MATIC'];
const FIAT_OPTIONS = ['USD', 'EUR', 'GBP', 'CAD', 'AUD'];

const PROVIDERS = [
  {
    id: 'transfi',
    name: 'Transfi',
    desc: 'Sell crypto, receive bank transfer',
    icon: CreditCard,
    tag: 'Best rates',
    url: (coin, fiat) =>
      `https://sell.transfi.com/?defaultCrypto=${coin}&defaultFiat=${fiat}&partnerApiKey=swapx`,
  },
  {
    id: 'changenow',
    name: 'ChangeNOW',
    desc: 'Sell 300+ coins instantly',
    icon: Building2,
    tag: 'Fast',
    url: (coin, fiat) =>
      `https://changenow.io/sell?from=${coin.toLowerCase()}&to=${fiat.toLowerCase()}`,
  },
];

export default function USSellTab() {
  const [coin, setCoin] = useState('BTC');
  const [fiat, setFiat] = useState('USD');

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Sell your crypto and receive fiat to your bank or card.</p>

      <div>
        <label className="text-xs font-medium text-muted-foreground mb-2 block">Select Crypto to Sell</label>
        <div className="flex flex-wrap gap-2">
          {COINS.map(c => (
            <button key={c} onClick={() => setCoin(c)}
              className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-all ${
                coin === c ? 'bg-primary/10 border-primary/40 text-primary' : 'bg-secondary border-border text-muted-foreground hover:text-foreground'
              }`}>
              {c}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Receive Currency</label>
        <select value={fiat} onChange={e => setFiat(e.target.value)}
          className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none text-foreground">
          {FIAT_OPTIONS.map(f => <option key={f} value={f}>{f}</option>)}
        </select>
      </div>

      <div className="bg-yellow-400/10 border border-yellow-400/20 rounded-xl p-3">
        <p className="text-xs text-yellow-400 font-medium">⚡ Selling {coin} → {fiat}</p>
        <p className="text-xs text-muted-foreground mt-0.5">Choose a provider below to complete your sale. Rates finalized on provider site.</p>
      </div>

      <div className="space-y-2">
        {PROVIDERS.map(({ id, name, desc, icon: Icon, tag, url }) => (
          <a key={id} href={url(coin, fiat)} target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-3 bg-secondary/40 hover:bg-secondary/70 border border-border hover:border-primary/30 rounded-2xl p-4 transition-all group">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Icon className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm text-foreground">{name}</span>
                <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">{tag}</span>
              </div>
              <p className="text-xs text-muted-foreground">{desc}</p>
            </div>
            <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
          </a>
        ))}
      </div>
    </div>
  );
}