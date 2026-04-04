import { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowUpDown, ArrowRight, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import CoinSelector from './CoinSelector';
import RateInfo from './RateInfo';

const RATE_REFRESH_INTERVAL = 12000;

export default function SwapWidget({ onOrderCreated }) {
  const { user } = useAuth();
  const [coins, setCoins] = useState([]);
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

  // Load currencies
  useEffect(() => {
    base44.functions.invoke('fixedfloat', { action: 'getCurrencies', params: {} })
      .then(res => {
        const data = res.data;
        if (data?.data) {
          const mapped = (Array.isArray(data.data) ? data.data : Object.values(data.data)).map(c => ({
            ...c,
            image: c.logo,
          }));
          setCoins(mapped);
        }
      });
  }, []);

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
        setError(d.msg);
        setRate(null);
        setToAmount('');
      }
    } catch {
      setError('Failed to fetch rate. Please try again.');
    } finally {
      setRateLoading(false);
    }
  }, [rateType]);

  // Fetch limits on currency pair / rate type change
  useEffect(() => {
    setLimits(null);
    fetchLimits(fromCcy, toCcy);
  }, [fromCcy, toCcy, rateType, fetchLimits]);

  // Debounced rate fetch
  useEffect(() => {
    if (!fromAmount || isNaN(parseFloat(fromAmount))) {
      setToAmount('');
      setRate(null);
      return;
    }
    const t = setTimeout(() => fetchRate(fromCcy, toCcy, fromAmount), 500);
    return () => clearTimeout(t);
  }, [fromCcy, toCcy, fromAmount, rateType, fetchRate]);

  // Auto-refresh rates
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
    if (min && parseFloat(fromAmount) < parseFloat(min)) {
      return `Minimum amount: ${min} ${fromCcy}`;
    }
    if (max && parseFloat(fromAmount) > parseFloat(max)) {
      return `Maximum amount: ${max} ${fromCcy}`;
    }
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
      const res = await base44.functions.invoke('fixedfloat', {
        action: 'createOrder',
        params: { fromCcy, toCcy, amount: parseFloat(fromAmount), type: rateType, toAddress }
      });
      const d = res.data;
      if (d?.code === 0 && d?.data) {
        // Save to DB always (to enable order tracking), include email if provided
        const orderData = {
          order_id: d.data.id,
          token: d.data.token,
          user_id: user?.email || null,
          from_currency: fromCcy,
          to_currency: toCcy,
          from_amount: parseFloat(fromAmount),
          to_amount: parseFloat(toAmount),
          rate_type: rateType,
          deposit_address: d.data.from?.address,
          recipient_address: toAddress,
          status: 'NEW',
          expires_at: d.data.time?.expiration ? new Date(d.data.time.expiration * 1000).toISOString() : null,
        };
        if (email.trim()) orderData.email = email.trim();
        await base44.entities.SwapOrder.create(orderData);
        onOrderCreated(d.data);
      } else {
        setError(d?.msg || 'Failed to create order');
      }
    } catch {
      setError('Order creation failed. Please try again.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="w-full">
      {/* Rate Type Toggle */}
      <div className="flex gap-1 mb-4 bg-secondary rounded-xl p-1">
        {['float', 'fixed'].map(type => (
          <button
            key={type}
            onClick={() => { setRateType(type); setRate(null); setToAmount(''); lastFetchRef.current = null; }}
            className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all duration-200 ${
              rateType === type
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {type === 'float' ? '⚡ Floating' : '🔒 Fixed'}
          </button>
        ))}
      </div>

      {step === 1 ? (
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
          {/* From */}
          <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
            <CoinSelector coins={coins} selected={fromCcy} onSelect={setFromCcy} label="You send" />
            <div className="mt-3">
              <input
                type="number"
                value={fromAmount}
                onChange={e => { setFromAmount(e.target.value); lastFetchRef.current = null; }}
                placeholder="0.00"
                className="w-full bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40"
              />
              {limits && (
                <p className="text-xs text-muted-foreground mt-1">
                  Min: <span className="text-foreground/70">{limits.min}</span> — Max: <span className="text-foreground/70">{limits.max}</span> {fromCcy}
                </p>
              )}
            </div>
          </div>

          {/* Swap Button */}
          <div className="flex justify-center my-2">
            <button
              onClick={handleSwapCurrencies}
              className="w-10 h-10 rounded-xl bg-secondary border border-border hover:border-primary/50 hover:bg-primary/10 flex items-center justify-center transition-all duration-200 group"
            >
              <ArrowUpDown className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </button>
          </div>

          {/* To */}
          <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
            <CoinSelector coins={coins} selected={toCcy} onSelect={setToCcy} label="You receive" />
            <div className="mt-3 flex items-center gap-2">
              {rateLoading ? (
                <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
              ) : (
                <p className={`text-2xl font-space font-semibold ${toAmount ? 'text-primary' : 'text-muted-foreground/40'}`}>
                  {toAmount || '0.00'}
                </p>
              )}
            </div>
          </div>

          <RateInfo rate={rate} loading={rateLoading} fromCcy={fromCcy} toCcy={toCcy} rateType={rateType} />

          {error && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 text-sm text-destructive text-center">
              {error}
            </motion.p>
          )}

          <Button
            onClick={handleContinue}
            disabled={!fromAmount || rateLoading || !rate}
            className="w-full mt-4 h-12 text-base font-semibold glow-cyan"
          >
            Continue <ArrowRight className="ml-2 w-4 h-4" />
          </Button>
        </motion.div>
      ) : (
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
          {/* Summary */}
          <div className="bg-secondary/40 rounded-2xl p-4 border border-border flex items-center justify-between">
            <div className="text-center">
              <p className="text-2xl font-space font-bold text-foreground">{fromAmount}</p>
              <p className="text-sm text-muted-foreground">{fromCcy}</p>
            </div>
            <ArrowRight className="w-5 h-5 text-primary" />
            <div className="text-center">
              <p className="text-2xl font-space font-bold text-primary">{toAmount}</p>
              <p className="text-sm text-muted-foreground">{toCcy}</p>
            </div>
          </div>

          {/* Recipient Address */}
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

          {/* Email (optional) */}
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
              Email <span className="text-muted-foreground/50">(optional)</span>
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="Enter your email for order updates (optional)"
              className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
            />
            <p className="text-xs text-muted-foreground mt-1.5">Optional: receive updates about your transaction</p>
          </div>

          {error && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-sm text-destructive">
              {error}
            </motion.p>
          )}

          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setStep(1)} className="flex-1 h-12">
              Back
            </Button>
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