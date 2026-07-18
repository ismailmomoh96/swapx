import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { coinByCode } from '@/config/rampConfig';
import { RampCoinPicker } from '@/components/ramp/RampSelectFields';
import BuySellProviderSelector from '@/components/swap/BuySellProviderSelector';

const FIAT_SYMBOL = '₦';
const FIAT_CURRENCY = 'NGN';

export default function USSellTab() {
  const [amount, setAmount] = useState('');
  const [coin, setCoin] = useState('usdt');
  const [provider, setProvider] = useState('quidax');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const coinObj = coinByCode(coin);

  const handleContinue = () => {
    if (!amount || parseFloat(amount) <= 0) return setError('Enter a valid amount');
    if (provider !== 'quidax') return setError('Selected provider is not available yet');
    setError('');
    navigate(`/quidax-ramp?tab=sell&amount=${encodeURIComponent(amount)}&coin=${coin}`);
  };

  return (
    <div className="space-y-3">
      {/* You Send */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border focus-within:border-primary/40 transition-colors">
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Send</p>
        <div className="flex items-center gap-2 min-w-0">
          <RampCoinPicker value={coin} onChange={setCoin} />
          <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" step="any"
            className="flex-1 min-w-0 bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40 text-right" />
          <span className="text-xs font-bold text-muted-foreground bg-secondary px-2 py-1 rounded-lg flex-shrink-0">{coinObj.symbol}</span>
        </div>
      </div>

      {/* Middle row: provider selector + arrow */}
      <div className="relative h-10" style={{ overflow: 'visible', zIndex: 10 }}>
        <div className="absolute left-0 top-1/2 -translate-y-1/2" style={{ zIndex: 11 }}>
          <BuySellProviderSelector value={provider} onChange={setProvider} />
        </div>
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-xl bg-secondary border border-border flex items-center justify-center">
          <ArrowRight className="w-4 h-4 text-accent" />
        </div>
      </div>

      {/* You Receive */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Receive</p>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xl sm:text-2xl font-space font-semibold text-muted-foreground/60 flex-shrink-0">{FIAT_SYMBOL}</span>
          <p className="text-2xl font-space font-semibold text-muted-foreground/40 flex-1 min-w-0">—</p>
          <span className="text-xs font-bold text-muted-foreground bg-secondary px-2 py-1 rounded-lg flex-shrink-0">{FIAT_CURRENCY}</span>
        </div>
      </div>

      {error && <p className="text-sm text-destructive text-center">{error}</p>}

      <Button onClick={handleContinue} disabled={!amount} className="w-full h-12 text-base font-semibold glow-cyan">
        Continue <ArrowRight className="ml-2 w-4 h-4" />
      </Button>

      <p className="text-center text-[10px] text-muted-foreground">Powered by Quidax Ramp</p>
    </div>
  );
}