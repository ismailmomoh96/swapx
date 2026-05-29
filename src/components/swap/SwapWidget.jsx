import { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowUpDown, ArrowRight, Loader2, RefreshCw, AlertCircle } from 'lucide-react';
import { formatAmount } from '@/utils/format';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import CoinSelector from './CoinSelector';
import RateInfo from './RateInfo';
import QuidaxOrderModal from '@/components/quidax/QuidaxOrderModal';
import QuidaxOrderHistory from '@/components/quidax/QuidaxOrderHistory';
import CoinIcon from '@/components/us/CoinIcon';
import USBuyTab from '@/components/us/USBuyTab';
import USSellTab from '@/components/us/USSellTab';

const RATE_REFRESH_INTERVAL = 12000;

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

const NIGERIAN_BANKS = [
  { name: 'Access Bank', code: '044' },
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
  { name: 'Moniepoint', code: '090405' },
];

// ─── Swap Tab ───────────────────────────────────────────────────────────────
function SwapTab({ coins, onOrderCreated }) {
  const { user } = useAuth();
  const [fromCcy, setFromCcy] = useState('BTC');
  const [toCcy, setToCcy] = useState('ETH');
  const [fromAmount, setFromAmount] = useState('');
  const [toAmount, setToAmount] = useState('');
  const [rateType, setRateType] = useState('float');
  const [rate, setRate] = useState(null);
  const [limits, setLimits] = useState(null);
  const [rateLoading, setRateLoading] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState(1);
  const [toAddress, setToAddress] = useState('');
  const [email, setEmail] = useState('');
  const [creating, setCreating] = useState(false);
  const refreshTimer = useRef(null);
  const lastFetchRef = useRef(null);

  const fetchLimits = useCallback(async (fc, tc) => {
    if (!fc || !tc) return;
    try {
      const res = await base44.functions.invoke('fixedfloat', {
        action: 'getRate',
        params: { fromCcy: fc, toCcy: tc, amount: 1, type: rateType }
      });
      const d = res.data;
      if (d?.code === 0 && d?.data?.from) {
        setLimits({ min: d.data.from.min, max: d.data.from.max, currency: fc });
      }
    } catch {}
  }, [rateType]);

  const fetchRate = useCallback(async (fc, tc, amt) => {
    if (!fc || !tc || !amt || isNaN(parseFloat(amt))) return;
    const key = `${fc}${tc}${amt}${rateType}`;
    if (lastFetchRef.current === key) return;
    lastFetchRef.current = key;
    setRateLoading(true);
    setError('');
    try {
      const res = await base44.functions.invoke('fixedfloat', {
        action: 'getRate',
        params: { fromCcy: fc, toCcy: tc, amount: parseFloat(amt), type: rateType }
      });
      const d = res.data;
      if (d?.code === 0 && d?.data) {
        setRate(d.data);
        setLimits({ min: d.data.from.min, max: d.data.from.max, currency: fc });
        setToAmount(String(d.data.to?.amount || ''));
        setError('');
      } else if (d?.msg) {
        setError(d.code === -1 ? 'Rate temporarily unavailable. Please try again shortly.' : d.msg);
        setRate(null);
        setToAmount('');
      }
    } catch {
      setError('Failed to fetch rate. Please try again.');
    } finally {
      setRateLoading(false);
    }
  }, [rateType]);

  useEffect(() => {
    setLimits(null);
    fetchLimits(fromCcy, toCcy);
  }, [fromCcy, toCcy, rateType, fetchLimits]);

  useEffect(() => {
    if (!fromAmount || isNaN(parseFloat(fromAmount))) {
      setToAmount('');
      setRate(null);
      return;
    }
    const t = setTimeout(() => fetchRate(fromCcy, toCcy, fromAmount), 500);
    return () => clearTimeout(t);
  }, [fromCcy, toCcy, fromAmount, rateType, fetchRate]);

  useEffect(() => {
    if (refreshTimer.current) clearInterval(refreshTimer.current);
    refreshTimer.current = setInterval(() => {
      if (fromAmount) {
        lastFetchRef.current = null;
        fetchRate(fromCcy, toCcy, fromAmount);
      }
    }, RATE_REFRESH_INTERVAL);
    return () => clearInterval(refreshTimer.current);
  }, [fromCcy, toCcy, fromAmount, rateType, fetchRate]);

  const handleSwapCurrencies = () => {
    setFromCcy(toCcy);
    setToCcy(fromCcy);
    setFromAmount(toAmount);
    setToAmount('');
    setRate(null);
    lastFetchRef.current = null;
  };

  const validateAmount = () => {
    if (!fromAmount || isNaN(parseFloat(fromAmount))) return 'Please enter an amount';
    const min = rate?.from?.min ?? limits?.min;
    const max = rate?.from?.max ?? limits?.max;
    if (min && parseFloat(fromAmount) < parseFloat(min)) return `Minimum amount: ${min} ${fromCcy}`;
    if (max && parseFloat(fromAmount) > parseFloat(max)) return `Maximum amount: ${max} ${fromCcy}`;
    return '';
  };

  const handleContinue = () => {
    const err = validateAmount();
    if (err) { setError(err); return; }
    if (!rate) { setError('Please wait for rate calculation'); return; }
    setStep(2);
  };

  const handleCreateOrder = async () => {
    if (!toAddress.trim()) { setError('Recipient address is required'); return; }
    setCreating(true);
    setError('');
    try {
      const res = await base44.functions.invoke('createOrder', {
        from: fromCcy,
        to: toCcy,
        amount: parseFloat(fromAmount),
        address: toAddress,
        email: email.trim() || null,
        userId: user?.email || null,
        userAgent: navigator.userAgent,
        language: navigator.language,
        refSource: localStorage.getItem('swapx_ref') || 'direct',
      });
      const d = res.data;
      if (d?.error) { setError(d.error); setCreating(false); return; }
      onOrderCreated({
        order_id: d.id,
        token: d.token,
        deposit_address: d.payinAddress,
        from_amount: d.expectedAmount,
        to_amount: d.receiveAmount,
        from_currency: fromCcy,
        to_currency: toCcy,
        expires_at: d.expiresAt,
        recipient_address: toAddress,
        status: 'NEW',
      });
    } catch {
      setError('Order creation failed. Please try again.');
      setCreating(false);
    }
  };

  return (
    <div className="w-full space-y-3">
      {/* Compact Rate Type Toggle */}
      <div className="flex items-center justify-end gap-1">
        {[
          { type: 'float', label: 'Float' },
          { type: 'fixed', label: 'Fixed' },
        ].map(({ type, label }) => (
          <button
            key={type}
            onClick={() => { setRateType(type); setRate(null); setToAmount(''); lastFetchRef.current = null; }}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-all duration-200 border ${
              rateType === type
                ? 'bg-primary/10 border-primary/40 text-primary'
                : 'border-border text-muted-foreground hover:text-foreground hover:border-border/80'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {step === 1 ? (
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="space-y-3">
          {/* You Send */}
          <div className="bg-secondary/40 rounded-2xl p-4 border border-border focus-within:border-primary/40 transition-colors">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-muted-foreground">You Send</span>
              {limits && (
                <span className="text-[10px] text-muted-foreground">
                  Min: {limits.min} — Max: {limits.max} {fromCcy}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <CoinSelector coins={coins} selected={fromCcy} onSelect={setFromCcy} />
              <input
                type="number"
                value={fromAmount}
                onChange={e => { setFromAmount(e.target.value); lastFetchRef.current = null; }}
                placeholder="0.00"
                className="flex-1 bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40 text-right"
              />
            </div>
          </div>

          {/* Swap arrow */}
          <div className="flex justify-center">
            <button
              onClick={handleSwapCurrencies}
              className="w-9 h-9 rounded-xl bg-secondary border border-border hover:border-primary/50 hover:bg-primary/10 flex items-center justify-center transition-all duration-200 group"
            >
              <ArrowUpDown className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </button>
          </div>

          {/* You Receive */}
          <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-muted-foreground">You Receive</span>
            </div>
            <div className="flex items-center gap-3">
              <CoinSelector coins={coins} selected={toCcy} onSelect={setToCcy} />
              <div className="flex-1 text-right">
                {rateLoading ? (
                  <Loader2 className="w-5 h-5 text-muted-foreground animate-spin ml-auto" />
                ) : (
                  <p className={`text-2xl font-space font-semibold ${toAmount ? 'text-primary' : 'text-muted-foreground/40'}`}>
                    {toAmount || '0.00'}
                  </p>
                )}
              </div>
            </div>
          </div>

          <RateInfo rate={rate} loading={rateLoading} fromCcy={fromCcy} toCcy={toCcy} rateType={rateType} />

          {error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2 bg-destructive/10 border border-destructive/30 rounded-xl px-3 py-2.5">
              <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0" />
              <p className="text-sm text-destructive">{error}</p>
            </motion.div>
          )}

          <Button
            onClick={handleContinue}
            disabled={!fromAmount || rateLoading || !rate}
            className="w-full h-12 text-base font-semibold glow-cyan"
          >
            Continue <ArrowRight className="ml-2 w-4 h-4" />
          </Button>
        </motion.div>
      ) : (
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-3">
          {/* Trade summary */}
          <div className="bg-secondary/40 rounded-2xl p-4 border border-border flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">You Send</p>
              <p className="text-2xl font-space font-bold text-foreground">{formatAmount(fromAmount)}</p>
              <p className="text-sm text-muted-foreground">{fromCcy}</p>
            </div>
            <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <ArrowRight className="w-4 h-4 text-primary" />
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground mb-0.5">You Receive</p>
              <p className="text-2xl font-space font-bold text-primary">{formatAmount(toAmount)}</p>
              <p className="text-sm text-muted-foreground">{toCcy}</p>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
              Recipient {toCcy} Address <span className="text-destructive">*</span>
            </label>
            <input
              value={toAddress}
              onChange={e => setToAddress(e.target.value)}
              placeholder={`Enter your ${toCcy} wallet address`}
              className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
              Email <span className="text-muted-foreground/50">(optional)</span>
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="Email for order updates (optional)"
              className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
            />
          </div>

          {error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2 bg-destructive/10 border border-destructive/30 rounded-xl px-3 py-2.5">
              <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0" />
              <p className="text-sm text-destructive">{error}</p>
            </motion.div>
          )}

          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setStep(1)} className="flex-1 h-12">Back</Button>
            <Button onClick={handleCreateOrder} disabled={creating} className="flex-1 h-12 font-semibold glow-cyan">
              {creating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {creating ? 'Creating...' : 'Create Order'}
            </Button>
          </div>
        </motion.div>
      )}
    </div>
  );
}

// ─── Country config ──────────────────────────────────────────────────────────
const COUNTRIES = [
  { code: 'NG', label: 'Nigeria', currency: 'NGN', symbol: '₦', flag: '🇳🇬', pair: 'ngn', min: 1000, minLabel: '₦1,000' },
  { code: 'GH', label: 'Ghana',   currency: 'GHS', symbol: '₵', flag: '🇬🇭', pair: 'ghs', min: 50,   minLabel: '₵50'    },
];

const GHANA_BANKS = [
  { name: 'MTN Mobile Money', code: 'mtn_momo' },
  { name: 'Vodafone Cash',    code: 'voda_cash' },
  { name: 'AirtelTigo Money', code: 'airteltigo' },
  { name: 'GCB Bank',         code: 'gcb' },
  { name: 'Ecobank Ghana',    code: 'ecobank_gh' },
  { name: 'Absa Bank Ghana',  code: 'absa_gh' },
  { name: 'Fidelity Bank GH', code: 'fidelity_gh' },
  { name: 'Stanbic Bank GH',  code: 'stanbic_gh' },
];

function formatFiat(n, currency) {
  if (!n) return '—';
  return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 2 }).format(n);
}

function CountryPicker({ value, onChange }) {
  return (
    <div className="flex gap-1.5">
      {COUNTRIES.map(c => (
        <button
          key={c.code}
          onClick={() => onChange(c.code)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
            value === c.code
              ? 'bg-primary/10 border-primary/40 text-primary'
              : 'bg-secondary/40 border-border text-muted-foreground hover:text-foreground'
          }`}
        >
          <span>{c.flag}</span>
          <span>{c.currency}</span>
        </button>
      ))}
    </div>
  );
}

// ─── Buy Tab (Fiat → Crypto) ─────────────────────────────────────────────────
function BuyTab() {
  const [country, setCountry] = useState('NG');
  const [crypto, setCrypto]   = useState('BTC');
  const [amount, setAmount]   = useState('');
  const [wallet, setWallet]   = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [modal, setModal]     = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [ticker, setTicker]   = useState(null);
  const [tickerLoading, setTickerLoading] = useState(false);
  const [tickerError, setTickerError]     = useState(false);
  const retryRef = useRef(null);

  const cc = COUNTRIES.find(c => c.code === country);

  const fetchTicker = useCallback(async (coin, fiatPair, attempt = 0) => {
    setTickerLoading(true);
    setTickerError(false);
    if (retryRef.current) clearTimeout(retryRef.current);
    try {
      const res = await base44.functions.invoke('quidax', {
        action: 'getTicker',
        pair: `${coin.toLowerCase()}${fiatPair}`,
      });
      const t = res.data?.ticker;
      if (t && parseFloat(t.sell || t.last || 0) > 0) {
        setTicker(t);
        setTickerError(false);
      } else {
        throw new Error('Invalid ticker data');
      }
    } catch {
      setTicker(null);
      if (attempt < 3) {
        retryRef.current = setTimeout(() => fetchTicker(coin, fiatPair, attempt + 1), 3000 * (attempt + 1));
      } else {
        setTickerError(true);
      }
    } finally {
      setTickerLoading(false);
    }
  }, []);

  useEffect(() => {
    if (retryRef.current) clearTimeout(retryRef.current);
    setTicker(null);
    setTickerError(false);
    setAmount('');
    setError('');
    fetchTicker(crypto, cc.pair);
    return () => { if (retryRef.current) clearTimeout(retryRef.current); };
  }, [crypto, country]);

  const sellRate = ticker ? parseFloat(ticker.sell || ticker.last) : null;
  const estimatedCrypto = sellRate && amount ? (parseFloat(amount) / sellRate).toFixed(8) : null;

  const handleBuy = async () => {
    if (!amount || parseFloat(amount) < cc.min) return setError(`Minimum amount is ${cc.minLabel}`);
    if (!wallet.trim()) return setError('Enter your wallet address');
    setError('');
    setLoading(true);
    try {
      const res = await base44.functions.invoke('quidax', {
        action: 'createBuyOrder',
        params: { cryptoCurrency: crypto, fiatAmount: parseFloat(amount), fiatCurrency: cc.currency, walletAddress: wallet.trim() },
      });
      const d = res.data;
      if (d?.error) return setError(d.error);
      setModal({ orderId: d.orderId, type: 'buy', cryptoCurrency: crypto, fiatAmount: parseFloat(amount), estimatedCrypto: d.estimatedCrypto, exchangeRate: d.exchangeRate });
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
      {/* Country selector */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">Pay with</span>
        <CountryPicker value={country} onChange={setCountry} />
      </div>

      {/* Coin Grid */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-2 block">Crypto to buy</label>
        <div className="grid grid-cols-5 gap-1.5">
          {SUPPORTED_COINS.map(c => (
            <button
              key={c.symbol}
              onClick={() => setCrypto(c.symbol)}
              className={`flex flex-col items-center gap-1 py-2 px-1 rounded-xl border transition-all ${
                crypto === c.symbol
                  ? 'bg-primary/10 border-primary/40 text-primary'
                  : 'bg-secondary/40 border-border text-muted-foreground hover:text-foreground hover:border-border/80'
              }`}
            >
              <CoinIcon ticker={c.symbol} size={20} />
              <span className="text-[10px] font-semibold">{c.symbol}</span>
            </button>
          ))}
        </div>
      </div>

      {/* From: Fiat Amount */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-medium text-muted-foreground">You pay ({cc.currency})</label>
          <button onClick={() => fetchTicker(crypto, cc.pair)} className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors">
            <RefreshCw className={`w-3 h-3 ${tickerLoading ? 'animate-spin' : ''}`} />
            {tickerLoading
              ? 'Fetching latest rate…'
              : sellRate
                ? `1 ${crypto} = ${formatFiat(sellRate, cc.currency)}`
                : tickerError ? 'Tap to retry' : 'Fetching latest rate…'}
          </button>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-2xl font-space font-semibold text-muted-foreground/60">{cc.symbol}</span>
          <input
            type="number"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="0"
            className="flex-1 bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40"
          />
        </div>
        <p className="text-xs text-muted-foreground mt-1">Minimum: {cc.minLabel}</p>
      </div>

      <div className="flex justify-center">
        <div className="w-10 h-10 rounded-xl bg-secondary border border-border flex items-center justify-center">
          <ArrowRight className="w-4 h-4 text-primary" />
        </div>
      </div>

      {/* To: Crypto */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <label className="text-xs font-medium text-muted-foreground mb-2 block">You receive ({crypto})</label>
        {tickerLoading ? (
          <div className="h-8 w-40 bg-secondary animate-pulse rounded-lg" />
        ) : (
          <p className={`text-2xl font-space font-semibold ${estimatedCrypto ? 'text-primary' : 'text-muted-foreground/40'}`}>
            {estimatedCrypto || '0.00000000'}
          </p>
        )}
      </div>

      {/* Wallet */}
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

      <Button onClick={handleBuy} disabled={loading || !amount || !wallet || tickerLoading || !sellRate} className="w-full h-12 text-base font-semibold glow-cyan">
        {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
        {loading ? 'Creating Order…' : <>Buy {crypto} <ArrowRight className="ml-2 w-4 h-4" /></>}
      </Button>

      <p className="text-center text-[10px] text-muted-foreground">Powered by <span className="text-green-400 font-semibold">Quidax</span></p>

      <button onClick={() => setShowHistory(v => !v)} className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors py-1">
        {showHistory ? 'Hide' : 'View'} buy history
      </button>
      {showHistory && <QuidaxOrderHistory orderType="buy" onReopen={order => setModal({ orderId: order.id, type: 'buy', cryptoCurrency: order.crypto_currency, fiatAmount: order.fiat_amount })} />}

      <AnimatePresence>
        {modal && <QuidaxOrderModal {...modal} onClose={() => setModal(null)} />}
      </AnimatePresence>
    </div>
  );
}

// ─── Sell Tab (Crypto → Fiat) ─────────────────────────────────────────────────
function SellTab() {
  const [country, setCountry]           = useState('NG');
  const [crypto, setCrypto]             = useState('BTC');
  const [cryptoAmount, setCryptoAmount] = useState('');
  const [bankName, setBankName]         = useState('');
  const [bankCode, setBankCode]         = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName]   = useState('');
  const [loading, setLoading]           = useState(false);
  const [error, setError]               = useState('');
  const [modal, setModal]               = useState(null);
  const [showHistory, setShowHistory]   = useState(false);
  const [ticker, setTicker]             = useState(null);
  const [tickerLoading, setTickerLoading] = useState(false);

  const [tickerError, setTickerError] = useState(false);
  const cc = COUNTRIES.find(c => c.code === country);
  const banks = country === 'NG' ? NIGERIAN_BANKS : GHANA_BANKS;
  const numberLabel = country === 'NG' ? '10-digit Account Number' : 'Account / Mobile Number';

  const retryRef = useRef(null);
  const fetchTicker = useCallback(async (coin, fiatPair, attempt = 0) => {
    setTickerLoading(true);
    setTickerError(false);
    if (retryRef.current) clearTimeout(retryRef.current);
    try {
      const res = await base44.functions.invoke('quidax', {
        action: 'getTicker',
        pair: `${coin.toLowerCase()}${fiatPair}`,
      });
      const t = res.data?.ticker;
      if (t && parseFloat(t.buy || t.last || 0) > 0) {
        setTicker(t);
        setTickerError(false);
      } else {
        throw new Error('Invalid ticker data');
      }
    } catch {
      setTicker(null);
      if (attempt < 3) {
        retryRef.current = setTimeout(() => fetchTicker(coin, fiatPair, attempt + 1), 3000 * (attempt + 1));
      } else {
        setTickerError(true);
      }
    } finally {
      setTickerLoading(false);
    }
  }, []);

  useEffect(() => {
    if (retryRef.current) clearTimeout(retryRef.current);
    setTicker(null);
    setTickerError(false);
    setCryptoAmount('');
    setBankCode('');
    setBankName('');
    setAccountNumber('');
    setAccountName('');
    setError('');
    fetchTicker(crypto, cc.pair);
    return () => { if (retryRef.current) clearTimeout(retryRef.current); };
  }, [crypto, country]);

  const buyRate = ticker ? parseFloat(ticker.buy || ticker.last) : null;
  const estimatedFiat = buyRate && cryptoAmount ? parseFloat(cryptoAmount) * buyRate : null;

  const handleBankChange = (e) => {
    const bank = banks.find(b => b.code === e.target.value);
    setBankCode(e.target.value);
    setBankName(bank?.name || '');
  };

  const handleSell = async () => {
    if (!cryptoAmount || parseFloat(cryptoAmount) <= 0) return setError('Enter a valid crypto amount');
    if (!accountNumber.trim()) return setError('Enter your account number');
    if (!accountName.trim()) return setError('Enter account holder name');
    setError('');
    setLoading(true);
    try {
      const res = await base44.functions.invoke('quidax', {
        action: 'createSellOrder',
        params: { cryptoCurrency: crypto, cryptoAmount: parseFloat(cryptoAmount), fiatCurrency: cc.currency, bankName, bankCode, accountNumber: accountNumber.trim(), accountName: accountName.trim() },
      });
      const d = res.data;
      if (d?.error) return setError(d.error);
      setModal({ orderId: d.orderId, type: 'sell', cryptoCurrency: crypto, fiatCurrency: cc.currency, cryptoAmount: parseFloat(cryptoAmount), depositAddress: d.depositAddress, depositMemo: d.depositMemo, estimatedNgn: d.estimatedNgn, exchangeRate: d.exchangeRate });
      setCryptoAmount('');
    } catch (e) {
      setError(e.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Country selector */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">Receive to</span>
        <CountryPicker value={country} onChange={setCountry} />
      </div>

      {/* Coin Grid */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-2 block">Crypto to sell</label>
        <div className="grid grid-cols-5 gap-1.5">
          {SUPPORTED_COINS.slice(0, 9).map(c => (
            <button
              key={c.symbol}
              onClick={() => setCrypto(c.symbol)}
              className={`flex flex-col items-center gap-1 py-2 px-1 rounded-xl border transition-all ${
                crypto === c.symbol
                  ? 'bg-primary/10 border-primary/40 text-primary'
                  : 'bg-secondary/40 border-border text-muted-foreground hover:text-foreground hover:border-border/80'
              }`}
            >
              <CoinIcon ticker={c.symbol} size={20} />
              <span className="text-[10px] font-semibold">{c.symbol}</span>
            </button>
          ))}
        </div>
      </div>

      {/* From: Crypto Amount */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-medium text-muted-foreground">You send ({crypto})</label>
          <button onClick={() => fetchTicker(crypto, cc.pair)} className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors">
            <RefreshCw className={`w-3 h-3 ${tickerLoading ? 'animate-spin' : ''}`} />
            {tickerLoading
              ? 'Fetching latest rate…'
              : buyRate
                ? `1 ${crypto} = ${formatFiat(buyRate, cc.currency)}`
                : tickerError ? 'Tap to retry' : 'Fetching latest rate…'}
          </button>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={cryptoAmount}
            onChange={e => setCryptoAmount(e.target.value)}
            placeholder="0.001"
            step="any"
            className="flex-1 bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40"
          />
          <span className="text-sm font-semibold text-muted-foreground">{crypto}</span>
        </div>
      </div>

      <div className="flex justify-center">
        <div className="w-10 h-10 rounded-xl bg-secondary border border-border flex items-center justify-center">
          <ArrowRight className="w-4 h-4 text-primary" />
        </div>
      </div>

      {/* To: Fiat */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <label className="text-xs font-medium text-muted-foreground mb-2 block">You receive ({cc.currency})</label>
        {tickerLoading ? (
          <div className="h-8 w-40 bg-secondary animate-pulse rounded-lg" />
        ) : (
          <p className={`text-2xl font-space font-semibold ${estimatedFiat ? 'text-primary' : 'text-muted-foreground/40'}`}>
            {estimatedFiat ? formatFiat(estimatedFiat, cc.currency) : `${cc.symbol}0.00`}
          </p>
        )}
      </div>

      {/* Payout Details */}
      <div className="space-y-3">
        <label className="text-xs font-medium text-muted-foreground block">
          {country === 'NG' ? 'Nigerian Bank Account' : 'Ghana Bank / Mobile Money'}
        </label>
        <select
          value={bankCode}
          onChange={handleBankChange}
          className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground"
        >
          <option value="">{country === 'NG' ? 'Select Bank' : 'Select Bank / Mobile Money'}</option>
          {banks.map(b => <option key={b.code} value={b.code}>{b.name}</option>)}
        </select>
        <input
          value={accountNumber}
          onChange={e => setAccountNumber(e.target.value)}
          placeholder={numberLabel}
          maxLength={country === 'NG' ? 10 : 15}
          className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
        />
        <input
          value={accountName}
          onChange={e => setAccountName(e.target.value)}
          placeholder="Account Holder Name"
          className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
        />
      </div>

      {error && <p className="text-sm text-destructive flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" /> {error}</p>}

      <Button
        onClick={handleSell}
        disabled={loading || !cryptoAmount || !accountNumber || !accountName || tickerLoading || !buyRate}
        className="w-full h-12 text-base font-semibold glow-cyan"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
        {loading ? 'Creating Order…' : <>Sell {crypto} for {cc.currency} <ArrowRight className="ml-2 w-4 h-4" /></>}
      </Button>

      <p className="text-center text-[10px] text-muted-foreground">Powered by <span className="text-green-400 font-semibold">Quidax</span></p>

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

// ─── Main SwapWidget ─────────────────────────────────────────────────────────
const TABS = [
  { id: 'swap', label: 'Swap' },
  { id: 'buy',  label: 'Buy' },
  { id: 'sell', label: 'Sell' },
];

export default function SwapWidget({ onOrderCreated, coins = [] }) {
  const [activeTab, setActiveTab] = useState('swap');

  return (
    <div className="w-full">
      {/* Tab Switcher */}
      <div className="flex gap-1 mb-5 bg-secondary/60 rounded-2xl p-1 border border-border">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex-1 py-2.5 px-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
              activeTab === id
                ? 'bg-card text-foreground shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.15 }}
        >
          {activeTab === 'swap' && <SwapTab coins={coins} onOrderCreated={onOrderCreated} />}
          {activeTab === 'buy'  && <USBuyTab />}
          {activeTab === 'sell' && <USSellTab />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}