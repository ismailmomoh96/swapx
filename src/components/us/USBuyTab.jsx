import { useState } from 'react';
import { ExternalLink, CreditCard, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

const COINS = ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE', 'ADA', 'LTC', 'MATIC'];
const FIAT_OPTIONS = ['USD', 'EUR', 'GBP', 'CAD', 'AUD'];

const PROVIDERS = [
  {
    id: 'transfi',
    name: 'Transfi',
    desc: 'Buy with card or bank transfer',
    icon: CreditCard,
    tag: 'Low fees',
    url: (coin, amount, fiat) =>
      `https://buy.transfi.com/?defaultCrypto=${coin}&defaultFiat=${fiat}&defaultFiatAmount=${amount}&partnerApiKey=swapx`,
  },
  {
    id: 'changenow',
    name: 'ChangeNOW',
    desc: 'Instant purchase, 300+ coins',
    icon: Building2,
    tag: 'Fast',
    url: (coin, amount, fiat) =>
      `https://changenow.io/buy?from=${fiat.toLowerCase()}&to=${coin.toLowerCase()}&amount=${amount}`,
  },
];

export default function USBuyTab() {
  const [coin, setCoin] = useState('BTC');
  const [fiat, setFiat] = useState('USD');
  const [amount, setAmount] = useState('100');

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Buy crypto instantly with your card or bank transfer.</p>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">You pay ({fiat})</label>
          <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="100"
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground" />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Currency</label>
          <select value={fiat} onChange={e => setFiat(e.target.value)}
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none text-foreground">
            {FIAT_OPTIONS.map(f => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label className="text-xs font-medium text-muted-foreground mb-2 block">Select Crypto</label>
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

      <div className="space-y-2">
        {PROVIDERS.map(({ id, name, desc, icon: Icon, tag, url }) => (
          <a key={id} href={url(coin, amount, fiat)} target="_blank" rel="noopener noreferrer"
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