import { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowUpDown, ArrowRight, Loader2, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import CoinSelector from './CoinSelector';
import RateInfo from './RateInfo';

const PROFIT_PERCENT = 0.01; // 1% margin
const RATE_REFRESH_MS = 12000;

export default function SwapWidget({ onOrderCreated }) {
  const [coins, setCoins] = useState([]);
  const [coinsLoading, setCoinsLoading] = useState(true);
  const [fromCcy, setFromCcy] = useState('USDT');
  const [toCcy, setToCcy] = useState('BTC');
  const [fromAmount, setFromAmount] = useState('');
  const [toAmount, setToAmount] = useState('');

  // ChangeNOW only
  const [rate, setRate] = useState(null);
  const [limits, setLimits] = useState(null);

  const [rateLoading, setRateLoading] = useState(false);
  const [limitsLoading, setLimitsLoading] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState(1);
  const [toAddress, setToAddress] = useState('');
  const [refundAddress, setRefundAddress] = useState('');
  const [creating, setCreating] = useState(false);

  const refreshTimer = useRef(null);
  const lastRateKey = useRef(null);

  // Load currencies from ChangeNOW
  useEffect(() => {
    setCoinsLoading(true);
    base44.functions.invoke('swapOrchestrator', { action: 'getCurrencies', params: {} })
      .then(res => {
        const data = res.data;
        if (Array.isArray(data)) {
          setCoins(data);
        }
      })
      .catch(() => setCoins([]))
      .finally(() => setCoinsLoading(false));
  }, []);

  // Fetch limits from ChangeNOW
  const fetchLimits = useCallback(async (fc, tc) => {
    setLimitsLoading(true);
    try {
      const res = await base44.functions.invoke('swapOrchestrator', {
        action: 'getLimits',
        params: { fromCcy: fc, toCcy: tc },
      });
      setLimits(res.data);
    } catch {
      setLimits(null);
    } finally {
      setLimitsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLimits(fromCcy, toCcy);
  }, [fromCcy, toCcy, fetchLimits]);

  // Fetch rate from ChangeNOW only
  const fetchRate = useCallback(async (fc, tc, amt) => {
    if (!fc || !tc || !amt || isNaN(parseFloat(amt))) return;
    const key = `${fc}${tc}${amt}`;
    if (lastRateKey.current === key) return;
    lastRateKey.current = key;
    setRateLoading(true);
    setError('');
    try {
      const res = await base44.functions.invoke('swapOrchestrator', {
        action: 'getRate',
        params: { fromCcy: fc, toCcy: tc, amount: parseFloat(amt) },
      });
      const rateData = res.data;
      setRate(rateData);
      
      if (rateData?.toAmount) {
        const output = rateData.toAmount * (1 - PROFIT_PERCENT);
        setToAmount(output.toFixed(8).replace(/\.?0+$/, ''));
      } else {
        setError('No rate available for this pair');
        setToAmount('');
      }
    } catch {
      setError('Failed to fetch rate. Please try again.');
      setToAmount('');
    } finally {
      setRateLoading(false);
    }
  }, []);

  // Debounced rate fetch
  useEffect(() => {
    if (!fromAmount || isNaN(parseFloat(fromAmount))) {
      setToAmount('');
      setRate(null);
      return;
    }
    const t = setTimeout(() => fetchRate(fromCcy, toCcy, fromAmount), 500);
    return () => clearTimeout(t);
  }, [fromCcy, toCcy, fromAmount, fetchRate]);

  // Auto-refresh
  useEffect(() => {
    if (refreshTimer.current) clearInterval(refreshTimer.current);
    refreshTimer.current = setInterval(() => {
      if (fromAmount) {
        lastRateKey.current = null;
        fetchRate(fromCcy, toCcy, fromAmount);
      }
    }, RATE_REFRESH_MS);
    return () => clearInterval(refreshTimer.current);
  }, [fromCcy, toCcy, fromAmount, fetchRate]);

  const handleSwapCurrencies = () => {
    setFromCcy(toCcy);
    setToCcy(fromCcy);
    setFromAmount(toAmount);
    setToAmount('');
    setRate(null);
    lastRateKey.current = null;
  };

  const validateAmount = () => {
    if (!fromAmount || isNaN(parseFloat(fromAmount))) return 'Please enter an amount';
    const amt = parseFloat(fromAmount);

    if (limits?.min && amt < limits.min) {
      return `Minimum amount: ${limits.min} ${fromCcy}`;
    }
    if (limits?.max && amt > limits.max) {
      return `Maximum amount: ${limits.max} ${fromCcy}`;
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
      const res = await base44.functions.invoke('swapOrchestrator', {
        action: 'createOrder',
        params: {
          fromCcy,
          toCcy,
          amount: parseFloat(fromAmount),
          toAddress,
          refundAddress,
        },
      });
      const result = res.data;
      if (result?.error) {
        setError('Swap temporarily unavailable, try again later');
        return;
      }

      // ChangeNOW order format
      const d = result;
      const orderData = {
        id: d.id,
        provider: 'changenow',
        from: { address: d.payinAddress, amount: parseFloat(fromAmount), currency: fromCcy },
        to: { address: toAddress, amount: parseFloat(toAmount), currency: toCcy },
        token: d.id,
      };

      await base44.entities.SwapOrder.create({
        order_id: d.id,
        token: d.id,
        from_currency: fromCcy,
        to_currency: toCcy,
        from_amount: parseFloat(fromAmount),
        to_amount: parseFloat(toAmount),
        rate_type: 'float',
        deposit_address: d.payinAddress,
        recipient_address: toAddress,
        refund_address: refundAddress,
        status: 'NEW',
      });

      onOrderCreated(orderData);
    } catch {
      setError('Swap temporarily unavailable, try again later');
    } finally {
      setCreating(false);
    }
  };

  if (coinsLoading) {
    return (
      <div className="w-full flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="w-full">
      {step === 1 ? (
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
          {/* From */}
          <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
            <CoinSelector coins={coins} selected={fromCcy} onSelect={(c) => { setFromCcy(c); lastRateKey.current = null; }} label="You send" />
            <div className="mt-3">
              <input
                type="number"
                value={fromAmount}
                onChange={e => { setFromAmount(e.target.value); lastRateKey.current = null; }}
                placeholder="0.00"
                className="w-full bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40"
              />
              {limits && (
                <p className="text-xs text-muted-foreground mt-1">
                  Min: <span className="text-foreground/70">{limits.min}</span>
                  {limits.max ? <> — Max: <span className="text-foreground/70">{limits.max}</span></> : null}
                  {' '}{fromCcy}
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
            <CoinSelector coins={coins} selected={toCcy} onSelect={(c) => { setToCcy(c); lastRateKey.current = null; }} label="You receive" />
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

          <RateInfo
            rate={rate}
            loading={rateLoading}
            fromCcy={fromCcy}
            toCcy={toCcy}
          />

          {/* Provider badge */}
          <div className="mt-2 flex items-center justify-between">
            <span className="text-xs px-2 py-1 rounded-full border text-primary border-primary/30 bg-primary/10">
              ✓ Powered by ChangeNOW
            </span>
          </div>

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

          {/* Provider */}
          <div className="text-xs px-3 py-2 rounded-xl border text-center text-primary border-primary/30 bg-primary/5">
            ✓ Powered by ChangeNOW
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

          {/* Refund Address */}
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
              Refund {fromCcy} Address <span className="text-muted-foreground/50">(optional)</span>
            </label>
            <input
              value={refundAddress}
              onChange={e => setRefundAddress(e.target.value)}
              placeholder={`Enter refund address for ${fromCcy}`}
              className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
            />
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