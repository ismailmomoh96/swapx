import { useState, useEffect, useCallback } from 'react';
import { ArrowRight, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatePresence } from 'framer-motion';
import QuidaxOrderModal from './QuidaxOrderModal';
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
];

const NIGERIAN_BANKS = [
  { name: '【entity-Access Bank¦canonical_name=Access Bank】', code: '044' },
  { name: 'First Bank of Nigeria', code: '011' },
  { name: 'Guaranty Trust Bank (GTBank)', code: '058' },
  { name: 'United Bank for Africa (UBA)', code: '033' },
  { name: 'Zenith Bank', code: '057' },
  { name: 'Fidelity Bank', code: '070' },
  { name: 'Union Bank', code: '032' },
  { name: 'Sterling Bank', code: '232' },
  { name: 'Wema Bank', code: '035' },
  { name: 'Polaris Bank', code: '076' },
  { name: 'Ecobank Nigeria', code: '050' },
  { name: 'FCMB', code: '214' },
  { name: 'Jaiz Bank', code: '301' },
  { name: 'Keystone Bank', code: '082' },
  { name: 'Opay', code: '999992' },
  { name: 'Palmpay', code: '999991' },
  { name: 'Kuda Bank', code: '090267' },
  { name: '【entity-Moniepoint¦canonical_name=Moniepoint】', code: '090405' },
];

function formatNgn(n) {
  if (!n) return '—';
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 2 }).format(n);
}

export default function QuidaxSellTab() {
  const [crypto, setCrypto]           = useState('BTC');
  const [cryptoAmount, setCryptoAmount] = useState('');
  const [bankName, setBankName]       = useState('');
  const [bankCode, setBankCode]       = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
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

  const buyRate = ticker ? parseFloat(ticker.buy || ticker.last) : null;
  const estimatedNgn = buyRate && cryptoAmount ? (parseFloat(cryptoAmount) * buyRate) : null;

  const handleBankChange = (e) => {
    const bank = NIGERIAN_BANKS.find(b => b.code === e.target.value);
    setBankCode(e.target.value);
    setBankName(bank?.name || '');
  };

  const handleSell = async () => {
    if (!cryptoAmount || parseFloat(cryptoAmount) <= 0) return setError('Enter a valid crypto amount');
    if (!accountNumber.trim()) return setError('Enter your bank account number');
    if (!accountName.trim()) return setError('Enter account holder name');
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/.netlify/functions/quidax', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createSellOrder',
          params: {
            cryptoCurrency: crypto,
            cryptoAmount: parseFloat(cryptoAmount),
            bankName,
            bankCode,
            accountNumber: accountNumber.trim(),
            accountName: accountName.trim(),
          },
        }),
      });
      if (!response.ok) throw new Error(`createSellOrder failed: ${response.status}`);
      const res = await response.json();
      const d = res.data || res;
      if (d?.error) return setError(d.error);
      setModal({
        orderId:        d.orderId,
        type:           'sell',
        cryptoCurrency: crypto,
        cryptoAmount:   parseFloat(cryptoAmount),
        depositAddress: d.depositAddress,
        depositMemo:    d.depositMemo,
        estimatedNgn:   d.estimatedNgn,
        exchangeRate:   d.exchangeRate,
      });
      setCryptoAmount('');
    } catch (e) {
      setError(e.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Info bar */}
      <div className="flex items-center gap-2 bg-accent/10 border border-accent/20 rounded-xl px-3 py-2.5">
        <AlertCircle className="w-3.5 h-3.5 text-accent flex-shrink-0" />
        <p className="text-xs text-muted-foreground">Sell crypto and receive <span className="text-accent font-semibold">NGN</span> directly to your Nigerian bank account</p>
      </div>

      {/* Coin selector */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-2 block">Crypto to Sell</label>
        <div className="grid grid-cols-5 gap-2">
          {SUPPORTED_COINS.map(c => (
            <button
              key={c.symbol}
              onClick={() => setCrypto(c.symbol)}
              className={`flex flex-col items-center gap-1 p-2 rounded-xl border transition-all ${
                crypto === c.symbol
                  ? 'bg-accent/10 border-accent/40 text-accent'
                  : 'bg-secondary border-border text-muted-foreground hover:text-foreground'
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
          <p className="text-xs text-muted-foreground">Buy Rate (you receive)</p>
          {tickerLoading ? (
            <Loader2 className="w-4 h-4 animate-spin text-muted-foreground mt-1" />
          ) : buyRate ? (
            <p className="text-sm font-bold text-foreground">1 {crypto} = {formatNgn(buyRate)}</p>
          ) : (
            <p className="text-xs text-muted-foreground">Rate unavailable</p>
          )}
        </div>
        <button onClick={() => fetchTicker(crypto)} className="p-1.5 rounded-lg hover:bg-secondary transition-colors">
          <RefreshCw className={`w-3.5 h-3.5 text-muted-foreground ${tickerLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Crypto Amount */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Amount to Sell</label>
        <div className="flex items-center bg-secondary border border-border rounded-xl px-4 py-3 gap-2 focus-within:border-primary/50 transition-colors">
          <input
            type="number"
            value={cryptoAmount}
            onChange={e => setCryptoAmount(e.target.value)}
            placeholder="0.001"
            min="0"
            step="any"
            className="flex-1 bg-transparent outline-none text-sm text-foreground placeholder:text-muted-foreground"
          />
          <span className="text-xs font-semibold text-muted-foreground">{crypto}</span>
        </div>
        {estimatedNgn && (
          <p className="text-xs text-accent mt-1 font-medium">≈ {formatNgn(estimatedNgn)}</p>
        )}
      </div>

      {/* Bank Details */}
      <div className="space-y-3">
        <label className="text-xs font-medium text-muted-foreground block">Nigerian Bank Account Details</label>

        <select
          value={bankCode}
          onChange={handleBankChange}
          className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground"
        >
          <option value="">Select Bank</option>
          {NIGERIAN_BANKS.map(b => (
            <option key={b.code} value={b.code}>{b.name}</option>
          ))}
        </select>

        <input
          value={accountNumber}
          onChange={e => setAccountNumber(e.target.value)}
          placeholder="10-digit Account Number"
          maxLength={10}
          className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
        />

        <input
          value={accountName}
          onChange={e => setAccountName(e.target.value)}
          placeholder="Account Holder Name"
          className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
        />
      </div>

      {/* Summary */}
      {cryptoAmount && parseFloat(cryptoAmount) > 0 && (
        <div className="bg-secondary/60 border border-border rounded-xl p-3 space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">You sell</span>
            <span className="font-semibold text-foreground">{cryptoAmount} {crypto}</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">You receive</span>
            <span className="font-semibold text-accent">{estimatedNgn ? formatNgn(estimatedNgn) : '—'}</span>
          </div>
          {bankName && (
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Payout to</span>
              <span className="font-semibold text-foreground">{bankName}</span>
            </div>
          )}
        </div>
      )}

      {error && <p className="text-sm text-destructive flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" /> {error}</p>}

      <Button
        onClick={handleSell}
        disabled={loading || !cryptoAmount || !accountNumber || !accountName}
        className="w-full h-12 text-base font-semibold bg-accent hover:bg-accent/90 text-white"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
        {loading ? 'Creating Order…' : <>Sell {crypto} for NGN <ArrowRight className="ml-2 w-4 h-4" /></>}
      </Button>

      <p className="text-center text- text-muted-foreground">Powered by <span className="text-accent font-semibold">Quidax</span></p>

      <button onClick={() => setShowHistory(v => !v)} className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors py-1">
        {showHistory ? 'Hide' : 'View'} sell history
      </button>
      {showHistory && <QuidaxOrderHistory orderType="sell" onReopen={order => setModal({ orderId: order.id, type: 'sell', cryptoCurrency: order.crypto_currency, depositAddress: order.deposit_address, depositMemo: order.deposit_memo })} />}

      <AnimatePresence>
        {modal && <QuidaxOrderModal {...modal} onClose={() => setModal(null)} />}
      </AnimatePresence>
    </div>
  );
}
