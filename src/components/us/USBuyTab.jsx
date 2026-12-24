import { useState } from 'react';
import { ArrowRight, Loader2, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { rampStablecoinAssets } from '@/config/rampConfig';
import { RampCurrencyPicker } from '@/components/ramp/RampSelectFields';
import CoinPicker from '@/components/swap/CoinPicker';
import BuySellProviderSelector from '@/components/swap/BuySellProviderSelector';
import TransFiAssetPicker from '@/components/transfi/TransFiAssetPicker';
import TransfiCountryPicker from '@/components/transfi/TransfiCountryPicker';
import { useRampQuote, formatCrypto, formatFiat } from '@/hooks/useRampQuote';
import { useTransFiCalculator } from '@/hooks/useTransFiCalculator';
import { useTransfiQuote } from '@/hooks/useTransfiQuote';
import PoweredBySwapX from '@/components/swap/PoweredBySwapX';

export default function USBuyTab({ onContinue, initialProvider = null }) {
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('ngn');
  const [coin, setCoin] = useState('usdtbep20');
  const [provider, setProvider] = useState(initialProvider && initialProvider !== 'transfi' ? initialProvider : 'quidax');
  const [error, setError] = useState('');

  const fiatSymbol = currency === 'ngn' ? '₦' : '₵';
  const { receiveAmount, fee, loading: quoteLoading, error: quoteError, rate, token, lowLiquidity } = useRampQuote({
    amount, currency, coin, side: 'buy',
  });

  const tf = useTransFiCalculator('buy');
  const tfQuote = useTransfiQuote({
    side: 'buy',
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
    if (!onContinue) return;
    setError('');
    onContinue({
      amount,
      currency,
      coin,
      quote: receiveAmount != null ? { to_amount: receiveAmount, fee } : null,
      provider,
    });
  };

  return (
    <div className="space-y-3">
      {/* You Pay */}
      <div className={`bg-secondary/40 rounded-2xl p-4 border border-border transition-opacity ${noProvider ? 'opacity-50 pointer-events-none select-none' : ''}`}>
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Pay</p>
        {(isTransfi || noProvider) ? (
          <>
            <TransfiCountryPicker fiats={tf.fiats} value={tf.fiatCurrency} onChange={tf.setFiatCurrency} />
            <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" min="1"
              className="w-full bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40 mt-3" />
          </>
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
        {(isTransfi || noProvider) ? (
          <TransFiAssetPicker
            cryptos={tf.cryptos}
            symbol={tf.cryptoSymbol}
            network={tf.cryptoNetwork}
            onChange={(sym, net) => { tf.setCryptoSymbol(sym); tf.setCryptoNetwork(net); }}
          />
        ) : (
          <CoinPicker coins={rampStablecoinAssets()} value={coin} onChange={setCoin} />
        )}
        <div className="mt-3">
          {(isTransfi || noProvider) ? (
            tfQuote.loading ? (
              <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
            ) : tfQuote.quote?.cryptoAmount != null ? (
              <div className="space-y-1">
                <p className="text-2xl font-space font-semibold text-primary">
                  {formatCrypto(tfQuote.quote.cryptoAmount)} {tf.cryptoSymbol}
                </p>
                {tfQuote.quote.rate != null && (
                  <p className="text-xs text-muted-foreground">
                    1 {tf.cryptoSymbol} = {formatFiat(tfQuote.quote.rate)} {tf.fiatCurrency}
                  </p>
                )}
                {tfQuote.quote.fee != null && (
                  <p className="text-xs text-muted-foreground/70">
                    Estimated Fee: {formatFiat(tfQuote.quote.fee)} {tf.fiatCurrency}
                  </p>
                )}
                <p className="text-xs text-muted-foreground/70">
                  Total: {formatFiat(parseFloat(amount) || 0)} {tf.fiatCurrency}
                </p>
              </div>
            ) : (
              <p className="text-2xl font-space font-semibold text-muted-foreground/40">0.00</p>
            )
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
                <p className="text-xs text-muted-foreground/70 mt-0.5">
                  Fee: {formatCrypto(fee)} {token.toUpperCase()}
                </p>
              )}
              {quoteError && (
                <p className="text-xs text-destructive mt-0.5">{quoteError}</p>
              )}
              {lowLiquidity && (
                <p className="text-xs text-amber-400 mt-1 flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                  <span>Low liquidity — SwapX v1.08 can't quote this network/amount. Try another network or amount.</span>
                </p>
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

      <Button onClick={handleContinue} disabled={!amount || (!isTransfi && (quoteLoading || lowLiquidity || !!quoteError || receiveAmount == null))} className="w-full h-12 text-base font-semibold glow-cyan">
        Continue <ArrowRight className="ml-2 w-4 h-4" />
      </Button>

      <PoweredBySwapX />
    </div>
  );
}