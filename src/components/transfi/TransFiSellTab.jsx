import { useState, useEffect } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { transfiProvider } from '@/providers/transfi';
import { useTransfiQuote } from '@/hooks/useTransfiQuote';
import TransFiAssetPicker from './TransFiAssetPicker';
import ComingSoonModal from '@/components/ramp/ComingSoonModal';

function formatFiat(n, code) {
  if (!n || isNaN(n)) return '—';
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: code, maximumFractionDigits: 2 }).format(n);
  } catch {
    return `${n.toFixed(2)} ${code}`;
  }
}

function formatCrypto(n, symbol) {
  if (!n || isNaN(n)) return '—';
  const val = parseFloat(n);
  const dp = val >= 1 ? 6 : 8;
  return `${val.toFixed(dp)} ${symbol}`;
}

export default function TransFiSellTab() {
  const [cryptos, setCryptos] = useState([]);
  const [fiats, setFiats] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [loadingConfig, setLoadingConfig] = useState(true);

  const [cryptoAmount, setCryptoAmount] = useState('');
  const [fiatCurrency, setFiatCurrency] = useState('USD');
  const [cryptoSymbol, setCryptoSymbol] = useState('USDT');
  const [cryptoNetwork, setCryptoNetwork] = useState('ETH');
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
  const [comingSoon, setComingSoon] = useState(false);

  useEffect(() => {
    Promise.all([
      transfiProvider.fetchSupportedCryptos(),
      transfiProvider.fetchSupportedFiats(),
      transfiProvider.fetchPaymentMethods(),
    ]).then(([cs, fs, pms]) => {
      setCryptos(cs);
      setFiats(fs);
      setPaymentMethods(pms.filter(m => m.id !== 'CARD'));
      if (cs.length > 0) { setCryptoSymbol(cs[0].symbol); setCryptoNetwork(cs[0].networks?.[0] || ''); }
      if (fs.length > 0) setFiatCurrency(fs[0].code);
      if (pms.filter(m => m.id !== 'CARD').length > 0) setPaymentMethod(pms.filter(m => m.id !== 'CARD')[0].id);
    }).finally(() => setLoadingConfig(false));
  }, []);

  const selectedFiat = fiats.find(f => f.code === fiatCurrency) || {};
  const fiatSymbol = selectedFiat.symbol || '$';

  const { quote, loading: quoteLoading } = useTransfiQuote({
    side: 'sell',
    fiatCurrency, cryptoCurrency: cryptoSymbol, cryptoNetwork,
    amount: cryptoAmount, paymentMethod,
  });

  const rate = quote?.rate;
  const estFiat = quote?.fiatAmount;
  const fee = quote?.fee;
  const total = parseFloat(cryptoAmount) || 0;

  const handleAssetChange = (sym, net) => {
    setCryptoSymbol(sym);
    setCryptoNetwork(net);
  };

  if (loadingConfig) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 text-accent animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* You Send */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border focus-within:border-accent/40 transition-colors">
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Send</p>
        <div className="flex items-center gap-2 min-w-0">
          <input type="number" value={cryptoAmount} onChange={e => setCryptoAmount(e.target.value)} placeholder="0.00" step="any"
            className="flex-1 min-w-0 bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40" />
          <TransFiAssetPicker
            cryptos={cryptos}
            symbol={cryptoSymbol}
            network={cryptoNetwork}
            onChange={handleAssetChange}
          />
        </div>
      </div>

      {/* Divider */}
      <div className="relative h-10" style={{ overflow: 'visible', zIndex: 10 }}>
        <div className="absolute left-0 top-1/2 -translate-y-1/2" style={{ zIndex: 11 }}>
          <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-secondary/60 border border-border">
            <span className="w-1.5 h-1.5 rounded-full bg-accent" />
            <span className="text-[10px] sm:text-xs font-medium text-foreground">TransFi</span>
          </div>
        </div>
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-xl bg-secondary border border-border flex items-center justify-center">
          <ArrowRight className="w-4 h-4 text-accent" />
        </div>
      </div>

      {/* You Receive */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Receive</p>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xl sm:text-2xl font-space font-semibold text-muted-foreground/60 flex-shrink-0">{fiatSymbol}</span>
          <div className="flex-1 min-w-0 text-2xl font-space font-semibold text-accent">
            {quoteLoading
              ? <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              : <span>{estFiat != null ? formatFiat(estFiat, fiatCurrency) : '0.00'}</span>}
          </div>
          <select value={fiatCurrency} onChange={e => setFiatCurrency(e.target.value)}
            className="bg-secondary border border-border rounded-lg px-2 py-1 text-xs font-bold text-muted-foreground outline-none">
            {fiats.map(f => <option key={f.code} value={f.code}>{f.code}</option>)}
          </select>
        </div>
      </div>

      {/* Live Quote Section */}
      <div className="bg-secondary/50 border border-border rounded-xl p-3 space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Exchange Rate</p>
            {quoteLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground mt-1" />
            ) : rate != null ? (
              <p className="text-sm font-bold text-foreground">1 {cryptoSymbol} = {formatFiat(rate, fiatCurrency)}</p>
            ) : (
              <p className="text-xs text-muted-foreground">Fetching live rate…</p>
            )}
          </div>
        </div>

        {cryptoAmount && parseFloat(cryptoAmount) > 0 && (
          <div className="border-t border-border/60 pt-2 space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">You Send</span>
              <span className="font-semibold text-foreground">{formatCrypto(total, cryptoSymbol)}</span>
            </div>
            {fee != null && (
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Estimated Fee</span>
                <span className="font-semibold text-foreground">{formatFiat(fee, fiatCurrency)}</span>
              </div>
            )}
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">You Receive</span>
              <span className="font-semibold text-accent">{estFiat != null ? formatFiat(estFiat, fiatCurrency) : '—'}</span>
            </div>
          </div>
        )}
      </div>

      {/* Payout Method */}
      {paymentMethods.length > 0 && (
        <div>
          <label className="text-xs font-semibold text-foreground/65 mb-1.5 block">Payout Method</label>
          <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}
            className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary/50 transition-colors text-foreground">
            {paymentMethods.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
      )}

      <Button
        onClick={() => setComingSoon(true)}
        disabled={!cryptoAmount || parseFloat(cryptoAmount) <= 0}
        className="w-full h-12 text-base font-semibold bg-accent hover:bg-accent/90 text-white"
      >
        Continue <ArrowRight className="ml-2 w-4 h-4" />
      </Button>

      <p className="text-center text-[10px] text-muted-foreground">Powered by TransFi</p>

      <ComingSoonModal open={comingSoon} onClose={() => setComingSoon(false)} side="sell" />
    </div>
  );
}