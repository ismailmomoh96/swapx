import { useState } from 'react';
import { ExternalLink, ArrowDownToLine } from 'lucide-react';

const COINS = ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE', 'ADA', 'LTC', 'MATIC', 'TRX', 'TON'];
const FIAT_OPTIONS = ['USD', 'EUR', 'GBP', 'CAD', 'AUD'];

function transfiSellUrl(coin, fiat) {
  return `https://sell.transfi.com/?defaultCrypto=${coin}&defaultFiat=${fiat}&partnerApiKey=swapx`;
}

export default function USSellTab() {
  const [coin, setCoin] = useState('BTC');
  const [fiat, setFiat] = useState('USD');

  const handleOpen = () => {
    console.log('[Transfi] Opening sell flow:', coin, '→', fiat);
    window.open(transfiSellUrl(coin, fiat), '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 bg-primary/5 border border-primary/20 rounded-xl px-3 py-2">
        <ArrowDownToLine className="w-4 h-4 text-primary flex-shrink-0" />
        <p className="text-xs text-muted-foreground">Sell crypto and receive fiat via <span className="text-primary font-semibold">Transfi</span></p>
      </div>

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
        <p className="text-xs text-muted-foreground mt-0.5">Final rate confirmed on Transfi. Funds sent to your bank or card.</p>
      </div>

      <button
        onClick={handleOpen}
        className="w-full flex items-center justify-between bg-secondary/40 hover:bg-secondary/70 border border-border hover:border-primary/30 rounded-2xl p-4 transition-all group"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <ArrowDownToLine className="w-5 h-5 text-primary" />
          </div>
          <div className="text-left">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-foreground">Sell {coin} for {fiat}</span>
              <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Best rates</span>
            </div>
            <p className="text-xs text-muted-foreground">Receive directly to bank or card</p>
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