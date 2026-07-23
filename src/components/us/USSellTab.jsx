import { useState } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { rampStablecoinAssets } from '@/config/rampConfig';
import { RampCurrencyPicker } from '@/components/ramp/RampSelectFields';
import CoinPicker from '@/components/swap/CoinPicker';
import BuySellProviderSelector from '@/components/swap/BuySellProviderSelector';
import ComingSoonModal from '@/components/ramp/ComingSoonModal';
import TransFiAssetPicker from '@/components/transfi/TransFiAssetPicker';
import { useRampQuote, formatFiat, formatCrypto } from '@/hooks/useRampQuote';
import { useTransFiCalculator } from '@/hooks/useTransFiCalculator';
import { useTransfiQuote } from '@/hooks/useTransfiQuote';

export default function USSellTab({ onContinue, initialProvider = null }) {
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('ngn');
  const [coin, setCoin] = useState('usdtbep20');
  const [provider, setProvider] = useState(initialProvider);
  const [error, setError] = useState('');
  const [showComingSoon, setShowComingSoon] = useState(false);

  const fiatSymbol = currency === 'ngn' ? '₦' : '₵';
  const { receiveAmount, fee, loading: quoteLoading, error: quoteError, rate, token } = useRampQuote({
    amount, currency, coin, side: 'sell',
  });

  const tf = useTransFiCalculator('sell');
  const tfQuote = useTransfiQuote({
    side: 'sell',
    fiatCurrency: tf.fiatCurrency,
    cryptoCurrency: tf.cryptoSymbol,
    cryptoNetwork: tf.cryptoNetwork,
    amount,
    paymentMethod: tf.paymentMethod,
    enabled: provider === 'transfi',
  });

  const noProvider = !provider;
  const isTransfi = provider === 'transfi';

  const handleContinue = () => {
    if (!amount || parseFloat(amount) <= 0) return setError('Enter a valid amount');
    setError('');
    setShowComingSoon(true);
  };

  return (
    <div className="space-y-3">
      {/* You Send */}
      <div className={`bg-secondary/40 rounded-2xl p-4 border border-border transition-opacity ${noProvider ? 'opacity-50 pointer-events-none select-none' : ''}`}>
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Send</p>
        {isTransfi ? (
          <>
            <TransFiAssetPicker
              cryptos={tf.cryptos}
              symbol={tf.cryptoSymbol}
              network={tf.cryptoNetwork}
              onChange={(sym, net) => { tf.setCryptoSymbol(sym); tf.setCryptoNetwork(net); }}
            />
            <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" step="any"
              className="w-full bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40 mt-3" />
          </>
        ) : (
          <>
            <CoinPicker coins={rampStablecoinAssets()} value={coin} onChange={setCoin} />
            <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" step="any"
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
          <ArrowRight className="w-4 h-4 text-accent" />
        </div>
      </div>

      {/* You Receive */}
      <div className={`bg-secondary/40 rounded-2xl p-4 border border-border transition-opacity ${noProvider ? 'opacity-50 pointer-events-none select-none' : ''}`}>
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Receive</p>
        {isTransfi ? (
          <select value={tf.fiatCurrency} onChange={e => tf.setFiatCurrency(e.target.value)}
            className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm font-bold text-foreground outline-none">
            {tf.fiats.map(f => <option key={f.code} value={f.code}>{f.code}</option>)}
          </select>
        ) : (
          <RampCurrencyPicker value={currency} onChange={setCurrency} />
        )}
        <div className="mt-3">
          {isTransfi ? (
            tfQuote.loading ? (
              <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
            ) : tfQuote.quote?.fiatAmount != null ? (
              <div className="space-y-1">
                <p className="text-2xl font-space font-semibold text-accent">
                  {formatFiat(tfQuote.quote.fiatAmount)} {tf.fiatCurrency}
                </p>
                {tfQuote.quote.rate != null && (
                  <p className="text-xs text-muted-foreground">
                    1 {tf.cryptoSymbol} = {formatFiat(tfQuote.quote.rate)} {tf.fiatCurrency}
                  </p>
                )}
                {tfQuote.quote.fee != null && (
                  <p className="text-[11px] text-muted-foreground/70">
                    Estimated Fee: {formatFiat(tfQuote.quote.fee)} {tf.fiatCurrency}
                  </p>
                )}
                <p className="text-[11px] text-muted-foreground/70">
                  Total: {formatCrypto(parseFloat(amount) || 0)} {tf.cryptoSymbol}
                </p>
              </div>
            ) : (
              <p className="text-2xl font-space font-semibold text-muted-foreground/40">0.00</p>
            )
          ) : quoteLoading ? (
            <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
          ) : (
            <>
              <p className={`text-2xl font-space font-semibold ${receiveAmount ? 'text-accent' : 'text-muted-foreground/40'}`}>
                {receiveAmount ? `${fiatSymbol}${formatFiat(receiveAmount)}` : '0.00'}
              </p>
              {receiveAmount && rate && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  1 {token.toUpperCase()} = {fiatSymbol}{formatFiat(rate)}
                </p>
              )}
              {fee != null && receiveAmount && (
                <p className="text-[11px] text-muted-foreground/70 mt-0.5">
                  Fee: {fiatSymbol}{formatFiat(fee)}
                </p>
              )}
              {quoteError && (
                <p className="text-xs text-destructive mt-0.5">{quoteError}</p>
              )}
            </>
          )}
        </div>
      </div>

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

      <ComingSoonModal open={showComingSoon} onClose={() => setShowComingSoon(false)} side="sell" />
    </div>
  );
}