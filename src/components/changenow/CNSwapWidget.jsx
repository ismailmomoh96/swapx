import { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowUpDown, ArrowRight, Loader2 } from 'lucide-react';
import { formatAmount } from '@/utils/format';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import CNCoinSelector from './CNCoinSelector';

const RATE_REFRESH_INTERVAL = 15000;

export default function CNSwapWidget({ onOrderCreated, coins = [] }) {
  const { user } = useAuth();
  // Use legacyTicker as identifier (unique per coin+network combo on ChangeNOW)
  const [fromCcy, setFromCcy] = useState('btc');
  const [toCcy, setToCcy] = useState('eth');
  const [fromAmount, setFromAmount] = useState('');
  const [toAmount, setToAmount] = useState('');
  const [flow, setFlow] = useState('standard'); // standard = float, fixed-rate = fixed
  const [rateData, setRateData] = useState(null);
  const [minAmount, setMinAmount] = useState(null);
  const [rateLoading, setRateLoading] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState(1);
  const [toAddress, setToAddress] = useState('');
  const [email, setEmail] = useState('');
  const [creating, setCreating] = useState(false);
  const refreshTimer = useRef(null);
  const lastFetchRef = useRef(null);

  const fetchMinAmount = useCallback(async (fc, tc, fl) => {
    try {
      const res = await base44.functions.invoke('changenow', {
        action: 'getMinAmount',
        params: { fromCurrency: fc, toCurrency: tc, flow: fl },
      });
      if (res.data?.data?.minAmount) {
        setMinAmount(parseFloat(res.data.data.minAmount));
      }
    } catch {}
  }, []);

  const fetchRate = useCallback(async (fc, tc, amt, fl) => {
    const parsed = parseFloat(amt);
    if (!fc || !tc || !amt || isNaN(parsed)) return;
    const key = `${fc}${tc}${amt}${fl}`;
    if (lastFetchRef.current === key) return;
    lastFetchRef.current = key;
    setRateLoading(true);
    setError('');
    try {
      const res = await base44.functions.invoke('changenow', {
        action: 'getRate',
        params: { fromCurrency: fc, toCurrency: tc, fromAmount: parsed, flow: fl },
      });
      const d = res.data;
      if (d?.error) {
        setError(d.error);
        setRateData(null);
        setToAmount('');
      } else if (d?.data) {
        setRateData(d.data);
        setToAmount(String(d.data.toAmount || ''));
        setError('');
      }
    } catch {
      setError('Failed to fetch rate. Please try again.');
    } finally {
      setRateLoading(false);
    }
  }, []);

  useEffect(() => {
    setMinAmount(null);
    setRateData(null);
    fetchMinAmount(fromCcy, toCcy, flow);
  }, [fromCcy, toCcy, flow, fetchMinAmount]);

  useEffect(() => {
    if (!fromAmount || isNaN(parseFloat(fromAmount))) {
      setToAmount('');
      setRateData(null);
      return;
    }
    const t = setTimeout(() => fetchRate(fromCcy, toCcy, fromAmount, flow), 500);
    return () => clearTimeout(t);
  }, [fromCcy, toCcy, fromAmount, flow, fetchRate]);

  useEffect(() => {
    if (refreshTimer.current) clearInterval(refreshTimer.current);
    refreshTimer.current = setInterval(() => {
      if (fromAmount) {
        lastFetchRef.current = null;
        fetchRate(fromCcy, toCcy, fromAmount, flow);
      }
    }, RATE_REFRESH_INTERVAL);
    return () => clearInterval(refreshTimer.current);
  }, [fromCcy, toCcy, fromAmount, flow, fetchRate]);

  const handleSwapCurrencies = () => {
    setFromCcy(toCcy);
    setToCcy(fromCcy);
    setFromAmount(toAmount);
    setToAmount('');
    setRateData(null);
    lastFetchRef.current = null;
  };

  const validateAmount = () => {
    const parsed = parseFloat(fromAmount);
    if (!fromAmount || isNaN(parsed)) return 'Please enter an amount';
    if (minAmount && parsed < minAmount) {
      return `Minimum amount: ${minAmount} ${fromCcy.toUpperCase()}`;
    }
    return '';
  };

  const handleContinue = () => {
    const err = validateAmount();
    if (err) { setError(err); return; }
    if (!rateData) { setError('Please wait for rate calculation'); return; }
    setStep(2);
  };

  const handleCreateOrder = async () => {
    if (!toAddress.trim()) { setError('Recipient address is required'); return; }
    setCreating(true);
    setError('');
    try {
      const res = await base44.functions.invoke('changenow', {
        action: 'createExchange',
        params: {
          fromCurrency: fromCcy,
          toCurrency: toCcy,
          fromAmount: parseFloat(fromAmount),
          address: toAddress.trim(),
          flow,
        },
      });
      const d = res.data;
      if (d?.error) {
        setError(d.error);
        setCreating(false);
        return;
      }
      const orderData = d.data;
      onOrderCreated({
        order_id: orderData.id,
        token: orderData.id,
        deposit_address: orderData.payinAddress,
        from_amount: orderData.fromAmount || parseFloat(fromAmount),
        to_amount: orderData.toAmount || parseFloat(toAmount),
        from_currency: (fromCcy || '').toUpperCase(),
        to_currency: (toCcy || '').toUpperCase(),
        expires_at: orderData.validUntil || null,
        recipient_address: toAddress.trim(),
        status: 'NEW',
        provider: 'changenow',
      });
    } catch {
      setError('Order creation failed. Please try again.');
      setCreating(false);
    }
  };

  return (
    <div className="w-full">
      {/* Flow Toggle (float vs fixed) */}
      <div className="flex gap-1 mb-5 bg-secondary/60 rounded-2xl p-1 border border-border">
        {[
          { value: 'standard', label: 'Floating Rate', tag: 'Best price' },
          { value: 'fixed-rate', label: 'Fixed Rate', tag: 'Guaranteed' },
        ].map(({ value, label, tag }) => (
          <button
            key={value}
            onClick={() => { setFlow(value); setRateData(null); setToAmount(''); lastFetchRef.current = null; }}
            className={`flex-1 flex flex-col items-center py-2.5 px-3 rounded-xl text-sm font-medium transition-all duration-200 ${
              flow === value
                ? 'bg-card text-foreground shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <span className="font-semibold text-sm">{label}</span>
            <span className={`text-[10px] mt-0.5 font-medium ${flow === value ? 'text-primary' : 'text-muted-foreground/60'}`}>
              {tag}
            </span>
          </button>
        ))}
      </div>

      {step === 1 ? (
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
          {/* From */}
          <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
            <CNCoinSelector coins={coins} selected={fromCcy} onSelect={(v) => { setFromCcy(v); lastFetchRef.current = null; }} label="You send" />
            <div className="mt-3">
              <input
                type="number"
                value={fromAmount}
                onChange={e => { setFromAmount(e.target.value); lastFetchRef.current = null; }}
                placeholder="0.00"
                className="w-full bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40"
              />
              {minAmount && (
                <p className="text-xs text-muted-foreground mt-1">
                  Min: <span className="text-foreground/70">{minAmount}</span> {fromCcy.toUpperCase()}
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
            <CNCoinSelector coins={coins} selected={toCcy} onSelect={(v) => { setToCcy(v); lastFetchRef.current = null; }} label="You receive" />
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

          {/* Rate Summary */}
          {rateData && !rateLoading && (
            <div className="mt-3 px-1">
              <p className="text-xs text-muted-foreground text-center">
                1 {fromCcy.toUpperCase()} ≈ {rateData.toAmount && fromAmount ? formatAmount(parseFloat(rateData.toAmount) / parseFloat(fromAmount)) : '—'} {toCcy.toUpperCase()}
                <span className="ml-2 text-muted-foreground/50">· {flow === 'fixed-rate' ? 'Fixed' : 'Floating'}</span>
              </p>
            </div>
          )}

          {error && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 text-sm text-destructive text-center">
              {error}
            </motion.p>
          )}

          <Button
            onClick={handleContinue}
            disabled={!fromAmount || rateLoading || !rateData}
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
              <p className="text-2xl font-space font-bold text-foreground">{formatAmount(fromAmount)}</p>
              <p className="text-sm text-muted-foreground">{fromCcy.toUpperCase()}</p>
            </div>
            <ArrowRight className="w-5 h-5 text-primary" />
            <div className="text-center">
              <p className="text-2xl font-space font-bold text-primary">{formatAmount(toAmount)}</p>
              <p className="text-sm text-muted-foreground">{toCcy.toUpperCase()}</p>
            </div>
          </div>

          {/* Recipient Address */}
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
              Recipient {toCcy.toUpperCase()} Address <span className="text-destructive">*</span>
            </label>
            <input
              value={toAddress}
              onChange={e => setToAddress(e.target.value)}
              placeholder={`Enter your ${toCcy.toUpperCase()} wallet address`}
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