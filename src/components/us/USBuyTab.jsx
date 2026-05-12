import { useState } from 'react';
import { ExternalLink, CreditCard } from 'lucide-react';

const COINS = ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE', 'ADA', 'LTC', 'MATIC', 'TRX', 'TON'];
const FIAT_OPTIONS = ['USD', 'EUR', 'GBP', 'CAD', 'AUD'];

function transfiBuyUrl(coin, amount, fiat) {
  return `https://buy.transfi.com/?defaultCrypto=${coin}&defaultFiat=${fiat}&defaultFiatAmount=${amount}&partnerApiKey=swapx`;
}

export default function USBuyTab() {
  const [coin, setCoin] = useState('BTC');
  const [fiat, setFiat] = useState('USD');
  const [amount, setAmount] = useState('100');

  const handleOpen = () => {
    console.log('[Transfi] Opening buy flow:', amount, fiat, '→', coin);
    window.open(transfiBuyUrl(coin, amount, fiat), '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 bg-primary/5 border border-primary/20 rounded-xl px-3 py-2">
        <CreditCard className="w-4 h-4 text-primary flex-shrink-0" />
        <p className="text-xs text-muted-foreground">Buy crypto with card or bank transfer via <span className="text-primary font-semibold">Transfi</span></p>
      </div>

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
        <label className="text-xs font-medium text-muted-foreground mb-2 block">Select Crypto to Buy</label>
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

      <button
        onClick={handleOpen}
        className="w-full flex items-center justify-between bg-secondary/40 hover:bg-secondary/70 border border-border hover:border-primary/30 rounded-2xl p-4 transition-all group"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <CreditCard className="w-5 h-5 text-primary" />
          </div>
          <div className="text-left">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-foreground">Buy {coin}</span>
              <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Best rates</span>
            </div>
            <p className="text-xs text-muted-foreground">Pay {amount} {fiat} · Card, bank, wire</p>
          </div>
        </div>
        <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
      </button>

      <div className="flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground">
        <span>Powered by</span>
        <span className="text-primary font-semibold">Transfi</span>
      </div>
    </div>
  );
}