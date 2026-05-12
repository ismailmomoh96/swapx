import { useState, useCallback, useEffect, useRef } from 'react';
import { ArrowUpDown, ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { formatAmount } from '@/utils/format';
import CoinSelector from '@/components/swap/CoinSelector';

const REFRESH_MS = 15000;

export default function USSwapTab({ coins }) {
  const [fromCcy, setFromCcy] = useState('BTC');
  const [toCcy, setToCcy] = useState('ETH');
  const [fromAmount, setFromAmount] = useState('');
  const [toAmount, setToAmount] = useState('');
  const [rate, setRate] = useState(null);
  const [limits, setLimits] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState(1);
  const [toAddress, setToAddress] = useState('');
  const [email, setEmail] = useState('');
  const [creating, setCreating] = useState(false);
  const [order, setOrder] = useState(null);
  const lastKey = useRef('');

  const fetchRate = useCallback(async (fc, tc, amt) => {
    if (!fc || !tc || !amt || isNaN(parseFloat(amt))) return;
    const key = `${fc}${tc}${amt}`;
    if (lastKey.current === key) return;
    lastKey.current = key;
    setLoading(true);
    setError('');
    try {
      const res = await base44.functions.invoke('fixedfloat', {
        action: 'getRate',
        params: { fromCcy: fc, toCcy: tc, amount: parseFloat(amt), type: 'float' }
      });
      const d = res.data;
      if (d?.code === 0 && d?.data) {
        setRate(d.data);
        setLimits({ min: d.data.from.min, max: d.data.from.max });
        setToAmount(String(d.data.to?.amount || ''));
      } else {
        setError(d?.msg || 'Rate unavailable');
        setRate(null);
        setToAmount('');
      }
    } catch {
      setError('Failed to fetch rate');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!fromAmount || isNaN(parseFloat(fromAmount))) { setToAmount(''); setRate(null); return; }
    const t = setTimeout(() => fetchRate(fromCcy, toCcy, fromAmount), 500);
    return () => clearTimeout(t);
  }, [fromCcy, toCcy, fromAmount, fetchRate]);

  useEffect(() => {
    if (!fromAmount) return;
    const id = setInterval(() => { lastKey.current = ''; fetchRate(fromCcy, toCcy, fromAmount); }, REFRESH_MS);
    return () => clearInterval(id);
  }, [fromCcy, toCcy, fromAmount, fetchRate]);

  const handleSwap = () => {
    setFromCcy(toCcy); setToCcy(fromCcy);
    setFromAmount(toAmount); setToAmount('');
    setRate(null); lastKey.current = '';
  };

  const handleContinue = () => {
    if (!fromAmount) return setError('Enter an amount');
    const min = rate?.from?.min ?? limits?.min;
    const max = rate?.from?.max ?? limits?.max;
    if (min && parseFloat(fromAmount) < parseFloat(min)) return setError(`Min: ${min} ${fromCcy}`);
    if (max && parseFloat(fromAmount) > parseFloat(max)) return setError(`Max: ${max} ${fromCcy}`);
    if (!rate) return setError('Wait for rate');
    setError('');
    setStep(2);
  };

  const handleCreate = async () => {
    if (!toAddress.trim()) return setError('Wallet address required');
    setCreating(true); setError('');
    try {
      const res = await base44.functions.invoke('createOrder', {
        from: fromCcy, to: toCcy, amount: parseFloat(fromAmount),
        address: toAddress, email: email.trim() || null,
        userId: null, userAgent: navigator.userAgent,
        language: navigator.language,
        refSource: localStorage.getItem('swapx_ref') || 'direct',
      });
      const d = res.data;
      if (d?.error) { setError(d.error); setCreating(false); return; }
      setOrder({ ...d, from_currency: fromCcy, to_currency: toCcy });
      setStep(3);
    } catch {
      setError('Order creation failed. Please try again.');
      setCreating(false);
    }
  };

  if (step === 3 && order) {
    return (
      <div className="space-y-4 text-center">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
          <ArrowRight className="w-7 h-7 text-primary" />
        </div>
        <h3 className="font-space font-bold text-lg text-foreground">Order Created!</h3>
        <p className="text-sm text-muted-foreground">Send <span className="text-foreground font-semibold">{formatAmount(order.expectedAmount)} {fromCcy}</span> to:</p>
        <div className="bg-secondary rounded-xl p-3 font-mono text-xs text-foreground break-all border border-border">
          {order.payinAddress}
        </div>
        <p className="text-xs text-yellow-400">⚡ Your swap begins automatically after network confirmation.</p>
        <Button variant="outline" onClick={() => { setStep(1); setOrder(null); setFromAmount(''); setToAmount(''); setRate(null); lastKey.current = ''; }} className="w-full">
          New Swap
        </Button>
      </div>
    );
  }

  if (step === 2) {
    return (
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
        <div className="bg-secondary/40 rounded-2xl p-4 border border-border flex items-center justify-between">
          <div className="text-center">
            <p className="text-xl font-space font-bold text-foreground">{formatAmount(fromAmount)}</p>
            <p className="text-sm text-muted-foreground">{fromCcy}</p>
          </div>
          <ArrowRight className="w-5 h-5 text-primary" />
          <div className="text-center">
            <p className="text-xl font-space font-bold text-primary">{formatAmount(toAmount)}</p>
            <p className="text-sm text-muted-foreground">{toCcy}</p>
          </div>
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Recipient {toCcy} Address *</label>
          <input value={toAddress} onChange={e => setToAddress(e.target.value)} placeholder={`Your ${toCcy} wallet address`}
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground" />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Email <span className="text-muted-foreground/50">(optional)</span></label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Order updates (optional)"
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground" />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => setStep(1)} className="flex-1 h-11">Back</Button>
          <Button onClick={handleCreate} disabled={creating} className="flex-1 h-11 font-semibold glow-cyan">
            {creating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            {creating ? 'Creating...' : 'Create Order'}
          </Button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <CoinSelector coins={coins} selected={fromCcy} onSelect={c => { setFromCcy(c); lastKey.current = ''; }} label="You send" />
        <input type="number" value={fromAmount} onChange={e => { setFromAmount(e.target.value); lastKey.current = ''; }}
          placeholder="0.00" className="w-full bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40 mt-3" />
        {limits && <p className="text-xs text-muted-foreground mt-1">Min: {limits.min} — Max: {limits.max} {fromCcy}</p>}
      </div>
      <div className="flex justify-center">
        <button onClick={handleSwap} className="w-10 h-10 rounded-xl bg-secondary border border-border hover:border-primary/50 hover:bg-primary/10 flex items-center justify-center transition-all group">
          <ArrowUpDown className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
        </button>
      </div>
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <CoinSelector coins={coins} selected={toCcy} onSelect={c => { setToCcy(c); lastKey.current = ''; }} label="You receive" />
        <div className="mt-3">
          {loading ? <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" /> :
            <p className={`text-2xl font-space font-semibold ${toAmount ? 'text-primary' : 'text-muted-foreground/40'}`}>{toAmount || '0.00'}</p>}
        </div>
      </div>
      {rate && (
        <p className="text-xs text-muted-foreground text-center">
          1 {fromCcy} ≈ {formatAmount(rate.to?.amount / rate.from?.amount)} {toCcy} · Floating rate · Fees included
        </p>
      )}
      {error && <p className="text-sm text-destructive text-center">{error}</p>}
      <Button onClick={handleContinue} disabled={!fromAmount || loading || !rate} className="w-full h-12 text-base font-semibold glow-cyan">
        Continue <ArrowRight className="ml-2 w-4 h-4" />
      </Button>
    </div>
  );
}