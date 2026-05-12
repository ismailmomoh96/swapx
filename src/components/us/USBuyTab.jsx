import { useState } from 'react';
import { ExternalLink, CreditCard, Loader2, AlertCircle } from 'lucide-react';
import { base44 } from '@/api/base44Client';

const COINS = [
  { symbol: 'BTC',  network: 'BTC'     },
  { symbol: 'ETH',  network: 'ERC20'   },
  { symbol: 'USDT', network: 'ERC20'   },
  { symbol: 'SOL',  network: 'SOL'     },
  { symbol: 'XRP',  network: 'XRP'     },
  { symbol: 'DOGE', network: 'DOGE'    },
  { symbol: 'ADA',  network: 'ADA'     },
  { symbol: 'LTC',  network: 'LTC'     },
  { symbol: 'TRX',  network: 'TRC20'   },
  { symbol: 'BNB',  network: 'BEP20'   },
];

const FIAT_OPTIONS = ['USD', 'EUR', 'GBP', 'CAD', 'AUD'];
const PAYMENT_TYPES = [
  { value: 'card', label: 'Card' },
  { value: 'bank', label: 'Bank Transfer' },
];

export default function USBuyTab() {
  const [coin, setCoin] = useState(COINS[0]);
  const [fiat, setFiat] = useState('USD');
  const [amount, setAmount] = useState('100');
  const [wallet, setWallet] = useState('');
  const [paymentType, setPaymentType] = useState('card');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleBuy = async () => {
    if (!wallet.trim()) return setError('Enter your ' + coin.symbol + ' wallet address');
    if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) return setError('Enter a valid amount');

    setLoading(true);
    setError('');

    try {
      const res = await base44.functions.invoke('transfi', {
        action: 'createOrder',
        params: {
          walletAddress: wallet.trim(),
          fiatAmount: parseFloat(amount),
          fiatCurrency: fiat,
          cryptoCurrency: coin.symbol,
          cryptoNetwork: coin.network,
          paymentType,
        },
      });

      const { paymentUrl, error: apiError } = res.data || {};

      if (apiError) {
        setError(apiError);
        return;
      }
      if (!paymentUrl) {
        setError('No payment URL returned. Please try again.');
        return;
      }

      window.open(paymentUrl, '_blank', 'noopener,noreferrer');
    } catch (e) {
      setError(e.message || 'Failed to create order. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 bg-primary/5 border border-primary/20 rounded-xl px-3 py-2">
        <CreditCard className="w-4 h-4 text-primary flex-shrink-0" />
        <p className="text-xs text-muted-foreground">Buy crypto with card or bank transfer via <span className="text-primary font-semibold">Transfi</span></p>
      </div>

      {/* Amount + Currency */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">You pay ({fiat})</label>
          <input
            type="number"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="100"
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Fiat Currency</label>
          <select
            value={fiat}
            onChange={e => setFiat(e.target.value)}
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none text-foreground"
          >
            {FIAT_OPTIONS.map(f => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
      </div>

      {/* Coin selector */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-2 block">Select Crypto to Buy</label>
        <div className="flex flex-wrap gap-2">
          {COINS.map(c => (
            <button
              key={c.symbol}
              onClick={() => setCoin(c)}
              className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-all ${
                coin.symbol === c.symbol
                  ? 'bg-primary/10 border-primary/40 text-primary'
                  : 'bg-secondary border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              {c.symbol}
            </button>
          ))}
        </div>
      </div>

      {/* Wallet Address */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
          Your {coin.symbol} Wallet Address <span className="text-destructive">*</span>
        </label>
        <input
          type="text"
          value={wallet}
          onChange={e => setWallet(e.target.value)}
          placeholder={`Your ${coin.symbol} receiving address`}
          className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
        />
      </div>

      {/* Payment Type */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-2 block">Payment Method</label>
        <div className="flex gap-2">
          {PAYMENT_TYPES.map(pt => (
            <button
              key={pt.value}
              onClick={() => setPaymentType(pt.value)}
              className={`flex-1 py-2 rounded-xl text-sm font-medium border transition-all ${
                paymentType === pt.value
                  ? 'bg-primary/10 border-primary/40 text-primary'
                  : 'bg-secondary border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              {pt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 bg-destructive/10 border border-destructive/30 rounded-xl px-3 py-2">
          <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0 mt-0.5" />
          <p className="text-xs text-destructive">{error}</p>
        </div>
      )}

      {/* CTA */}
      <button
        onClick={handleBuy}
        disabled={loading}
        className="w-full flex items-center justify-between bg-primary/10 hover:bg-primary/20 border border-primary/30 hover:border-primary/50 rounded-2xl p-4 transition-all group disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            {loading
              ? <Loader2 className="w-5 h-5 text-primary animate-spin" />
              : <CreditCard className="w-5 h-5 text-primary" />
            }
          </div>
          <div className="text-left">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-foreground">
                {loading ? 'Creating order...' : `Buy ${coin.symbol}`}
              </span>
              {!loading && <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Best rates</span>}
            </div>
            <p className="text-xs text-muted-foreground">Pay {amount} {fiat} · {paymentType === 'card' ? 'Card' : 'Bank transfer'}</p>
          </div>
        </div>
        {!loading && <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />}
      </button>

      <div className="flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground">
        <span>Powered by</span>
        <span className="text-primary font-semibold">Transfi</span>
      </div>
    </div>
  );
}