import { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowUpDown, ArrowRight, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import CoinSelector from './CoinSelector';
import RateInfo from './RateInfo';

const RATE_REFRESH_INTERVAL = 12000;

// Map FF rate type → normalized label and back
const RATE_OPTIONS = [
  { value: 'float',  label: 'Floating', tag: 'Lower fee',   provider: 'fixedfloat' },
  { value: 'fixed',  label: 'Fixed',    tag: 'Rate Locked', provider: 'changenow'  },
];

export default function SwapWidget({ onOrderCreated, coins = [] }) {
  const { user } = useAuth();
  const [fromCcy, setFromCcy] = useState('BTC');
  const [toCcy, setToCcy] = useState('ETH');
  const [fromAmount, setFromAmount] = useState('');
  const [toAmount, setToAmount] = useState('');
  const [rateType, setRateType] = useState('float');
  const [fixedUnavailable, setFixedUnavailable] = useState(false);
  const [rateId, setRateId] = useState(null);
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
    if (!fc || !tc || rateType === 'fixed') return;
    try {
      const res = await base44.functions.invoke('fixedfloat', {
        action: 'getRate',
        params: { fromCcy: fc, toCcy: tc, amount: 1, type: 'float' }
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
      if (rateType === 'fixed') {
        const res = await base44.functions.invoke('changenow', {
          action: 'getRate',
          params: { fromCcy: fc, toCcy: tc, amount: parseFloat(amt) }
        });
        const d = res.data;
        if (d?.code === 0 && d?.data) {
          setRate(d.data);
          setRateId(d.data.rateId || null);
          setToAmount(String(d.data.to?.amount || ''));
          setFixedUnavailable(false);
          setError('');
        } else {
          setFixedUnavailable(true);
          setError(d?.msg || 'Fixed rate temporarily unavailable');
          setRate(null);
          setToAmount('');
          // auto-switch to floating
          setRateType('float');
          lastFetchRef.current = null;
        }
      } else {
        const res = await base44.functions.invoke('fixedfloat', {
          action: 'getRate',
          params: { fromCcy: fc, toCcy: tc, amount: parseFloat(amt), type: 'float' }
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
    setFixedUnavailable(false);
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

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      let res;
      if (rateType === 'fixed') {
        res = await base44.functions.invoke('changenow', {
          action: 'createOrder',
          params: {
            fromCcy,
            toCcy,
            amount: parseFloat(fromAmount),
            toAddress,
            rateId: rateId || null,
            userId: user?.email || null,
            email: email.trim() || null,
            userAgent: navigator.userAgent,
            language: navigator.language,
          }
        });
      } else {
        res = await base44.functions.invoke('fixedfloat', {
          action: 'createOrder',
          params: {
            fromCcy,
            toCcy,
            amount: parseFloat(fromAmount),
            type: 'float',
            toAddress,
            fromAmount,
            toAmount,
            userId: user?.email || null,
            email: email.trim() || null,
            userAgent: navigator.userAgent,
            language: navigator.language,
          }
        });
      }
      clearTimeout(timeout);
      const d = res.data;
      if (d?.code === 0 && d?.data) {
        onOrderCreated(d.data);
      } else {
        setError(d?.msg || 'Failed to create order');
        setCreating(false);
      }
    } catch {
      clearTimeout(timeout);
      setError('Order creation failed. Please try again.');
      setCreating(false);
    }
  };

  return (
    <div className="w-full">
      {/* Rate Type Toggle */}
      <div className="flex gap-1 mb-5 bg-secondary/60 rounded-2xl p-1 border border-border">
        {RATE_OPTIONS.map(({ value, label, tag }) => (
          <button
            key={value}
            onClick={() => { setRateType(value); setRate(null); setToAmount(''); lastFetchRef.current = null; setFixedUnavailable(false); }}
            className={`flex-1 flex flex-col items-center py-2.5 px-3 rounded-xl text-sm font-medium transition-all duration-200 ${
              rateType === value
                ? 'bg-card text-foreground shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <span className="font-semibold text-sm">{label}</span>
            <span className={`text-[10px] mt-0.5 font-medium ${rateType === value ? 'text-primary' : 'text-muted-foreground/60'}`}>
              {tag}
            </span>
          </button>
        ))}
      </div>
      {fixedUnavailable && (
        <p className="text-xs text-yellow-400 text-center mb-3">Fixed rate unavailable for this pair — switched to Floating</p>
      )}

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