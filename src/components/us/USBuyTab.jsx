import { useState } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { rampStablecoinAssets } from '@/config/rampConfig';
import { RampCurrencyPicker } from '@/components/ramp/RampSelectFields';
import CoinPicker from '@/components/swap/CoinPicker';
import BuySellProviderSelector from '@/components/swap/BuySellProviderSelector';
import ComingSoonModal from '@/components/ramp/ComingSoonModal';
import CoinIcon from '@/components/us/CoinIcon';
import { useRampQuote, formatCrypto, formatFiat } from '@/hooks/useRampQuote';
import { useTransFiCalculator } from '@/hooks/useTransFiCalculator';

export default function USBuyTab({ onContinue, initialProvider = null }) {
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('ngn');
  const [coin, setCoin] = useState('usdtbep20');
  const [provider, setProvider] = useState(initialProvider);
  const [error, setError] = useState('');
  const [showComingSoon, setShowComingSoon] = useState(false);

  const fiatSymbol = currency === 'ngn' ? '₦' : '₵';
  const { receiveAmount, fee, loading: quoteLoading, error: quoteError, rate, token } = useRampQuote({
    amount, currency, coin, side: 'buy',
  });

  const tf = useTransFiCalculator('buy');

  const noProvider = !provider;
  const isTransfi = provider === 'transfi';

  const handleContinue = () => {
    if (!amount || parseFloat(amount) <= 0) return setError('Enter a valid amount');
    setError('');
    setShowComingSoon(true);
  };

  return (
    <div className="space-y-3">
      {/* You Pay */}
      <div className={`bg-secondary/40 rounded-2xl p-4 border border-border transition-opacity ${noProvider ? 'opacity-50 pointer-events-none select-none' : ''}`}>
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Pay</p>
        {isTransfi ? (
          <div className="flex items-center gap-2">
            <select value={tf.fiatCurrency} onChange={e => tf.setFiatCurrency(e.target.value)}
              className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm font-bold text-foreground outline-none flex-shrink-0">
              {tf.fiats.map(f => <option key={f.code} value={f.code}>{f.code}</option>)}
            </select>
            <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" min="1"
              className="flex-1 min-w-0 bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40" />
          </div>
        ) : (
          <>
            <RampCurrencyPicker value={currency} onChange={setCurrency} />
            <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" min="1"
              className="w-full bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40 mt-3" />
          </>
        )}
      </div>

      {/* Middle row: provider selector + arrow */}
      <div className="relative h-10" style={{ overflow: 'visible', zIndex: 10 }}>
        <div className="absolute left-0 top-1/2 -translate-y-1/2" style={{ zIndex: 11 }}>
          <BuySellProviderSelector value={provider} onChange={setProvider} />
        </div>
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-xl bg-secondary border border-border flex items-center justify-center">
          <ArrowRight className="w-4 h-4 text-primary" />
        </div>
      </div>

      {/* You Receive */}
      <div className={`bg-secondary/40 rounded-2xl p-4 border border-border transition-opacity ${noProvider ? 'opacity-50 pointer-events-none select-none' : ''}`}>
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Receive</p>
        {isTransfi ? (
          <div className="flex items-center gap-2 flex-wrap">
            <CoinIcon legacyTicker={tf.cryptoSymbol.toLowerCase()} ticker={tf.cryptoSymbol.toLowerCase()} size={22} />
            <select value={tf.cryptoSymbol} onChange={e => {
              const c = tf.cryptos.find(x => x.symbol === e.target.value);
              tf.setCryptoSymbol(e.target.value);
              if (c?.networks?.length) tf.setCryptoNetwork(c.networks[0]);
            }} className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm font-bold text-foreground outline-none">
              {tf.cryptos.map(c => <option key={c.symbol} value={c.symbol}>{c.symbol}</option>)}
            </select>
            {tf.selectedCrypto?.networks?.length > 1 && (
              <select value={tf.cryptoNetwork} onChange={e => tf.setCryptoNetwork(e.target.value)}
                className="bg-secondary border border-border rounded-lg px-2 py-1 text-xs text-muted-foreground outline-none">
                {tf.selectedCrypto.networks.map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            )}
          </div>
        ) : (
          <CoinPicker coins={rampStablecoinAssets()} value={coin} onChange={setCoin} />
        )}
        <div className="mt-3">
          {isTransfi ? (
            <p className="text-sm text-muted-foreground">Rate determined at checkout</p>
          ) : quoteLoading ? (
            <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
          ) : (
            <>
              <p className={`text-2xl font-space font-semibold ${receiveAmount ? 'text-primary' : 'text-muted-foreground/40'}`}>
                {receiveAmount ? formatCrypto(receiveAmount) : '0.00'}
              </p>
              {receiveAmount && rate && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  1 {token.toUpperCase()} = {fiatSymbol}{formatFiat(rate)}
                </p>
              )}
              {fee != null && receiveAmount && (
                <p className="text-[11px] text-muted-foreground/70 mt-0.5">
                  Fee: {formatCrypto(fee)} {token.toUpperCase()}
                </p>
              )}
              {quoteError && (
                <p className="text-xs text-destructive mt-0.5">{quoteError}</p>
              )}
            </>
          )}
        </div>
      </div>

      {/* Payment Method (TransFi only) */}
      {isTransfi && tf.paymentMethods.length > 0 && (
        <div>
          <label className="text-xs font-semibold text-foreground/65 mb-1.5 block">Payment Method</label>
          <select value={tf.paymentMethod} onChange={e => tf.setPaymentMethod(e.target.value)}
            className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary/50 transition-colors text-foreground">
            {tf.paymentMethods.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
      )}

      {/* Helper text when no provider */}
      {noProvider && (
        <p className="text-xs text-amber-400 text-center">
          Select a provider to load available assets and rates.
        </p>
      )}

      {/* TransFi supported countries */}
      {isTransfi && tf.countries?.length > 0 && (
        <p className="text-xs text-muted-foreground/70 text-center">
          Supported in {tf.countries.length} countries
        </p>
      )}

      {error && <p className="text-sm text-destructive text-center">{error}</p>}

      <Button onClick={handleContinue} disabled={!amount} className="w-full h-12 text-base font-semibold glow-cyan">
        Continue <ArrowRight className="ml-2 w-4 h-4" />
      </Button>

      <p className="text-center text-[10px] text-muted-foreground">Trusted Liquidity Network</p>

      <ComingSoonModal open={showComingSoon} onClose={() => setShowComingSoon(false)} side="buy" />
    </div>
  );
}