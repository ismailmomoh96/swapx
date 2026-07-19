import { useState } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { rampStablecoinAssets } from '@/config/rampConfig';
import { RampCurrencyPicker } from '@/components/ramp/RampSelectFields';
import CoinPicker from '@/components/swap/CoinPicker';
import BuySellProviderSelector from '@/components/swap/BuySellProviderSelector';
import { useRampQuote, formatFiat } from '@/hooks/useRampQuote';

export default function USSellTab({ onContinue }) {
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('ngn');
  const [coin, setCoin] = useState('usdtbep20');
  const [provider, setProvider] = useState('quidax');
  const [error, setError] = useState('');

  const fiatSymbol = currency === 'ngn' ? '₦' : '₵';
  const { receiveAmount, fee, loading, error: quoteError, rate, token } = useRampQuote({
    amount, currency, coin, side: 'sell',
  });

  const handleContinue = () => {
    if (!amount || parseFloat(amount) <= 0) return setError('Enter a valid amount');
    if (provider !== 'quidax') return setError('Selected provider is not available yet');
    if (!receiveAmount) return setError('Waiting for rate — please try again');
    setError('');
    onContinue({
      amount,
      currency,
      coin,
      quote: receiveAmount ? { to_amount: String(receiveAmount) } : null,
      provider,
    });
  };

  return (
    <div className="space-y-3">
      {/* You Send */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border focus-within:border-primary/40 transition-colors">
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Send</p>
        <CoinPicker coins={rampStablecoinAssets()} value={coin} onChange={setCoin} />
        <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" step="any"
          className="w-full bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40 mt-3" />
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
        <RampCurrencyPicker value={currency} onChange={setCurrency} />
        <div className="mt-3">
          {loading
            ? <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
            : receiveAmount
              ? <>
                  <p className="text-2xl font-space font-semibold text-accent">{fiatSymbol}{formatFiat(receiveAmount)}</p>
                  {rate && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      1 {token.toUpperCase()} = {fiatSymbol}{formatFiat(rate)}
                    </p>
                  )}
                </>
              : quoteError
                ? <p className="text-sm text-destructive">{quoteError}</p>
                : <p className="text-2xl font-space font-semibold text-muted-foreground/40">0.00</p>
          }
        </div>
      </div>

      {error && <p className="text-sm text-destructive text-center">{error}</p>}

      <Button onClick={handleContinue} disabled={!amount || loading || !receiveAmount} className="w-full h-12 text-base font-semibold glow-cyan">
        Continue <ArrowRight className="ml-2 w-4 h-4" />
      </Button>

      <p className="text-center text-[10px] text-muted-foreground">Powered by Quidax Ramp</p>
    </div>
  );
}