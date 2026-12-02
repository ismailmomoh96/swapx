import { useState, useEffect, useCallback } from 'react';
import { ArrowRight, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatePresence } from 'framer-motion';
import QuidaxBuyModal from './QuidaxBuyModal';
import QuidaxOrderHistory from './QuidaxOrderHistory';
import CoinIcon from '@/components/us/CoinIcon';

const SUPPORTED_COINS = [
  { symbol: 'BTC', name: 'Bitcoin' },
  { symbol: 'ETH', name: 'Ethereum' },
  { symbol: 'USDT', name: 'Tether' },
  { symbol: 'USDC', name: 'USD Coin' },
  { symbol: 'BNB', name: 'BNB' },
  { symbol: 'SOL', name: 'Solana' },
  { symbol: 'XRP', name: 'XRP' },
  { symbol: 'DOGE', name: 'Dogecoin' },
  { symbol: 'LTC', name: 'Litecoin' },
  { symbol: 'ADA', name: 'Cardano' },
];

function formatNgn(n) {
  if (!n) return '—';
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 2 }).format(n);
}

export default function QuidaxBuyTab() {
  const [crypto, setCrypto]           = useState('BTC');
  const [amount, setAmount]           = useState('');
  const [wallet, setWallet]           = useState('');
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState('');
  const [modal, setModal]             = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [ticker, setTicker]           = useState(null);
  const [tickerLoading, setTickerLoading] = useState(false);

  const fetchTicker = useCallback(async (coin) => {
    setTickerLoading(true);
    setTicker(null);
    try {
      const response = await fetch('/.netlify/functions/quidax', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'getTicker',
          pair: `${coin.toLowerCase()}ngn`,
        }),
      });
      if (!response.ok) throw new Error(`getTicker failed: ${response.status}`);
      const res = await response.json();
      setTicker(res.data?.ticker?.ticker || res.data?.ticker || null);
    } catch (_) {}
    setTickerLoading(false);
  }, []);

  useEffect(() => { fetchTicker(crypto); }, [crypto, fetchTicker]);

  const sellRate = ticker ? parseFloat(ticker.sell || ticker.last) : null;
  const estimatedCrypto = sellRate && amount ? (parseFloat(amount) / sellRate).toFixed(8) : null;

  const handleBuy = async () => {
    if (!amount || parseFloat(amount) < 1000) return setError('Minimum amount is ₦1,000');
    if (!wallet.trim()) return setError('Enter your wallet address');
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/.netlify/functions/quidax', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createBuyOrder',
          params: { cryptoCurrency: crypto, fiatAmount: parseFloat(amount), walletAddress: wallet.trim() },
        }),
      });
      if (!response.ok) throw new Error(`createBuyOrder failed: ${response.status}`);
      const res = await response.json();
      const d = res.data || res;
      if (d?.error) return setError(d.error);
      setModal({
        orderId:         d.orderId,
        cryptoCurrency:  crypto,
        fiatCurrency:    'NGN',
        fiatAmount:      parseFloat(amount),
        estimatedCrypto: d.estimatedCrypto,
        exchangeRate:    d.exchangeRate,
        apiResponse:     d.apiResponse,
      });
      setAmount('');
      setWallet('');
    } catch (e) {
      setError(e.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Info bar */}
      <div className="flex items-center gap-2 bg-green-400/10 border border-green-400/20 rounded-xl px-3 py-2.5">
        <ArrowRight className="w-3.5 h-3.5 text-green-400 flex-shrink-0" />
        <p className="text-xs text-muted-foreground">Buy crypto with <span className="text-green-400 font-semibold">Nigerian Naira (NGN)</span> via Quidax</p>
      </div>

      {/* Coin selector */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-2 block">Select Crypto to Buy</label>
        <div className="grid grid-cols-5 gap-2">
          {SUPPORTED_COINS.map(c => (
            <button
              key={c.symbol}
              onClick={() => setCrypto(c.symbol)}
              className={`flex flex-col items-center gap-1 p-2 rounded-xl border transition-all ${
                crypto === c.symbol
                  ? 'bg-primary/10 border-primary/40 text-primary'
                  : 'bg-secondary border-border text-muted-foreground hover:text-foreground hover:border-border/80'
              }`}
            >
              <CoinIcon symbol={c.symbol} size={22} />
              <span className="text- font-semibold">{c.symbol}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Live rate */}
      <div className="bg-secondary/50 border border-border rounded-xl p-3 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground">Current Rate</p>
          {tickerLoading ? (
            <Loader2 className="w-4 h-4 animate-spin text-muted-foreground mt-1" />
          ) : sellRate ? (
            <p className="text-sm font-bold text-foreground">1 {crypto} = {formatNgn(sellRate)}</p>
          ) : (
            <p className="text-xs text-muted-foreground">Rate unavailable</p>
          )}
        </div>
        <button onClick={() => fetchTicker(crypto)} className="p-1.5 rounded-lg hover:bg-secondary transition-colors">
          <RefreshCw className={`w-3.5 h-3.5 text-muted-foreground ${tickerLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* NGN Amount */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Amount (NGN)</label>
        <div className="flex items-center bg-secondary border border-border rounded-xl px-4 py-3 gap-2 focus-within:border-primary/50 transition-colors">
          <span className="text-muted-foreground text-sm font-semibold">₦</span>
          <input
            type="number"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="10,000"
            min="1000"
            className="flex-1 bg-transparent outline-none text-sm text-foreground placeholder:text-muted-foreground"
          />
          <span className="text-xs text-muted-foreground">NGN</span>
        </div>
        {estimatedCrypto && (
          <p className="text-xs text-green-400 mt-1 font-medium">≈ {estimatedCrypto} {crypto}</p>
        )}
      </div>

      {/* Wallet address */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Your {crypto} Wallet Address</label>
        <input
          value={wallet}
          onChange={e => setWallet(e.target.value)}
          placeholder={`Enter your ${crypto} wallet address`}
          className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
        />
      </div>

      {error && <p className="text-sm text-destructive flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" /> {error}</p>}

      <Button
        onClick={handleBuy}
        disabled={loading || !amount || !wallet}
        className="w-full h-12 text-base font-semibold bg-green-500 hover:bg-green-600 text-white"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
        {loading ? 'Creating Order…' : <>Buy {crypto} with NGN <ArrowRight className="ml-2 w-4 h-4" /></>}
      </Button>

      <p className="text-center text- text-muted-foreground">Powered by <span className="text-green-400 font-semibold">Quidax</span></p>

      <button onClick={() => setShowHistory(v => !v)} className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors py-1">
        {showHistory ? 'Hide' : 'View'} buy history
      </button>
      {showHistory && <QuidaxOrderHistory orderType="buy" onReopen={order => setModal({ orderId: order.id, cryptoCurrency: order.crypto_currency, fiatCurrency: order.fiat_currency || 'NGN', fiatAmount: order.fiat_amount, estimatedCrypto: order.estimated_crypto, exchangeRate: order.exchange_rate })} />}

      <AnimatePresence>
        {modal && <QuidaxBuyModal {...modal} onClose={() => setModal(null)} />}
      </AnimatePresence>
    </div>
  );
}
