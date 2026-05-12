import { useState, useCallback, useEffect, useRef } from 'react';
import { ArrowUpDown, ArrowRight, Loader2, Copy, CheckCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { formatAmount } from '@/utils/format';

const REFRESH_MS = 15000;
const POPULAR = ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE', 'LTC', 'ADA', 'TRX', 'TON', 'BNB'];

function CoinPicker({ value, onChange, label, coins }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = coins.length
    ? coins.filter(c => c.ticker?.toUpperCase().includes(search.toUpperCase()) || c.name?.toLowerCase().includes(search.toLowerCase())).slice(0, 30)
    : POPULAR.filter(t => t.includes(search.toUpperCase())).map(t => ({ ticker: t, name: t }));

  return (
    <div ref={ref} className="relative">
      <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
      <button onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 bg-secondary/60 border border-border rounded-xl px-3 py-2 hover:border-primary/40 transition-all">
        <img src={`https://changenow.io/images/sprite/currencies/${value.toLowerCase()}.svg`} alt={value}
          className="w-5 h-5 rounded-full" onError={e => { e.target.style.display = 'none'; }} />
        <span className="font-semibold text-sm text-foreground">{value}</span>
        <svg className="w-3 h-3 text-muted-foreground ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-card border border-border rounded-2xl shadow-xl w-56 overflow-hidden">
          <div className="p-2 border-b border-border">
            <input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Search coin..."
              className="w-full bg-secondary rounded-lg px-3 py-1.5 text-sm outline-none text-foreground placeholder:text-muted-foreground" />
          </div>
          <div className="max-h-48 overflow-y-auto p-1">
            {filtered.map(c => (
              <button key={c.ticker} onClick={() => { onChange(c.ticker.toUpperCase()); setOpen(false); setSearch(''); }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-secondary transition-colors text-left ${value === c.ticker?.toUpperCase() ? 'bg-primary/10 text-primary' : 'text-foreground'}`}>
                <img src={`https://changenow.io/images/sprite/currencies/${c.ticker?.toLowerCase()}.svg`} alt={c.ticker}
                  className="w-5 h-5 rounded-full flex-shrink-0" onError={e => { e.target.style.display = 'none'; }} />
                <span className="font-semibold">{c.ticker?.toUpperCase()}</span>
                <span className="text-muted-foreground text-xs truncate">{c.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CopyButton({ value }) {
  const [copied, setCopied] = useState(false);
  return (
    <button onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="p-1.5 rounded-lg hover:bg-primary/10 transition-colors">
      {copied ? <CheckCheck className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
    </button>
  );
}

function PoweredBy({ name }) {
  return (
    <div className="flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground">
      <span>Powered by</span>
      <span className="text-primary font-semibold">{name}</span>
    </div>
  );
}

export default function USSwapTab({ coins = [] }) {
  const [fromCcy, setFromCcy] = useState('BTC');
  const [toCcy, setToCcy] = useState('ETH');
  const [fromAmount, setFromAmount] = useState('');
  const [toAmount, setToAmount] = useState('');
  const [minAmount, setMinAmount] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState(1);
  const [toAddress, setToAddress] = useState('');
  const [refundAddress, setRefundAddress] = useState('');
  const [creating, setCreating] = useState(false);
  const [order, setOrder] = useState(null);
  const lastKey = useRef('');

  // Fetch min amount whenever pair changes
  useEffect(() => {
    setMinAmount(null);
    setToAmount('');
    lastKey.current = '';
    base44.functions.invoke('changenow', { action: 'getMinAmount', params: { fromCurrency: fromCcy.toLowerCase(), toCurrency: toCcy.toLowerCase() } })
      .then(res => {
        if (res.data?.minAmount) setMinAmount(res.data.minAmount);
      })
      .catch(() => {});
  }, [fromCcy, toCcy]);

  const fetchEstimate = useCallback(async (fc, tc, amt) => {
    if (!fc || !tc || !amt || isNaN(parseFloat(amt))) return;
    const key = `${fc}${tc}${amt}`;
    if (lastKey.current === key) return;
    lastKey.current = key;
    setLoading(true);
    setError('');
    try {
      console.log('[ChangeNOW] Fetching swap rate:', amt, fc, '→', tc);
      const res = await base44.functions.invoke('changenow', {
        action: 'getEstimate',
        params: { fromCurrency: fc.toLowerCase(), toCurrency: tc.toLowerCase(), fromAmount: parseFloat(amt) }
      });
      const d = res.data;
      if (d?.toAmount) {
        setToAmount(String(d.toAmount));
        setError('');
      } else if (d?.error) {
        setError(d.error === 'deposit_too_small' ? `Minimum amount: ${minAmount} ${fc}` : d.error);
        setToAmount('');
      } else {
        setError('Rate unavailable for this pair');
        setToAmount('');
      }
    } catch {
      setError('Failed to fetch rate. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [minAmount]);

  useEffect(() => {
    if (!fromAmount || isNaN(parseFloat(fromAmount))) { setToAmount(''); return; }
    const t = setTimeout(() => fetchEstimate(fromCcy, toCcy, fromAmount), 600);
    return () => clearTimeout(t);
  }, [fromCcy, toCcy, fromAmount, fetchEstimate]);

  useEffect(() => {
    if (!fromAmount) return;
    const id = setInterval(() => { lastKey.current = ''; fetchEstimate(fromCcy, toCcy, fromAmount); }, REFRESH_MS);
    return () => clearInterval(id);
  }, [fromCcy, toCcy, fromAmount, fetchEstimate]);

  const handleSwap = () => {
    setFromCcy(toCcy); setToCcy(fromCcy);
    setFromAmount(toAmount); setToAmount('');
    lastKey.current = '';
  };

  const handleContinue = () => {
    if (!fromAmount) return setError('Enter an amount');
    if (minAmount && parseFloat(fromAmount) < parseFloat(minAmount)) return setError(`Minimum: ${minAmount} ${fromCcy}`);
    if (!toAmount) return setError('Wait for rate calculation');
    setError('');
    setStep(2);
  };

  const handleCreate = async () => {
    if (!toAddress.trim()) return setError('Recipient wallet address required');
    setCreating(true); setError('');
    try {
      console.log('[ChangeNOW] Creating transaction:', fromAmount, fromCcy, '→', toCcy);
      const res = await base44.functions.invoke('changenow', {
        action: 'createTransaction',
        params: {
          fromCurrency: fromCcy.toLowerCase(),
          toCurrency: toCcy.toLowerCase(),
          fromAmount: parseFloat(fromAmount),
          address: toAddress.trim(),
          refundAddress: refundAddress.trim() || toAddress.trim(),
        }
      });
      const d = res.data;
      if (d?.error || d?.message) { setError(d.error || d.message); setCreating(false); return; }
      if (!d?.payinAddress) { setError('Transaction creation failed. Please try again.'); setCreating(false); return; }
      setOrder(d);
      setStep(3);
    } catch {
      setError('Transaction creation failed. Please try again.');
      setCreating(false);
    }
  };

  // Step 3 — Deposit instructions
  if (step === 3 && order) {
    return (
      <div className="space-y-4">
        <div className="text-center space-y-1">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
            <ArrowRight className="w-6 h-6 text-primary" />
          </div>
          <h3 className="font-space font-bold text-lg text-foreground">Send Your Funds</h3>
          <p className="text-xs text-muted-foreground">Order ID: <span className="font-mono text-foreground">{order.id}</span></p>
        </div>
        <div className="bg-secondary/50 rounded-xl p-3 border border-border">
          <p className="text-xs text-muted-foreground font-medium mb-1">Send exactly</p>
          <p className="text-xl font-space font-bold text-foreground">{formatAmount(order.fromAmount)} <span className="text-primary">{fromCcy}</span></p>
        </div>
        <div className="bg-secondary/50 rounded-xl p-3 border border-border">
          <p className="text-xs text-muted-foreground font-medium mb-1">To this {fromCcy} address</p>
          <div className="flex items-center gap-2">
            <p className="font-mono text-xs text-foreground break-all flex-1">{order.payinAddress}</p>
            <CopyButton value={order.payinAddress} />
          </div>
        </div>
        <div className="bg-secondary/40 rounded-xl p-3 border border-border flex justify-between">
          <span className="text-xs text-muted-foreground">You will receive ≈</span>
          <span className="text-xs font-semibold text-primary">{formatAmount(order.toAmount)} {toCcy}</span>
        </div>
        <p className="text-xs text-yellow-400 text-center">⚡ Your swap begins automatically after network confirmation.</p>
        <PoweredBy name="ChangeNOW" />
        <Button variant="outline" onClick={() => { setStep(1); setOrder(null); setFromAmount(''); setToAmount(''); lastKey.current = ''; }} className="w-full">
          New Swap
        </Button>
      </div>
    );
  }

  // Step 2 — Address entry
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
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Refund Address <span className="text-muted-foreground/50">(optional, same {fromCcy} address)</span></label>
          <input value={refundAddress} onChange={e => setRefundAddress(e.target.value)} placeholder={`Your ${fromCcy} refund address`}
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground" />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => setStep(1)} className="flex-1 h-11">Back</Button>
          <Button onClick={handleCreate} disabled={creating} className="flex-1 h-11 font-semibold glow-cyan">
            {creating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            {creating ? 'Creating...' : 'Create Swap'}
          </Button>
        </div>
        <PoweredBy name="ChangeNOW" />
      </motion.div>
    );
  }

  // Step 1 — Rate calculator
  return (
    <div className="space-y-3">
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <CoinPicker coins={coins} value={fromCcy} onChange={c => { setFromCcy(c); lastKey.current = ''; }} label="You send" />
        <input type="number" value={fromAmount} onChange={e => { setFromAmount(e.target.value); lastKey.current = ''; }}
          placeholder="0.00" className="w-full bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40 mt-3" />
        {minAmount && <p className="text-xs text-muted-foreground mt-1">Min: <span className="text-foreground/80">{minAmount}</span> {fromCcy}</p>}
      </div>

      <div className="flex justify-center">
        <button onClick={handleSwap} className="w-10 h-10 rounded-xl bg-secondary border border-border hover:border-primary/50 hover:bg-primary/10 flex items-center justify-center transition-all group">
          <ArrowUpDown className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
        </button>
      </div>

      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <CoinPicker coins={coins} value={toCcy} onChange={c => { setToCcy(c); lastKey.current = ''; }} label="You receive" />
        <div className="mt-3">
          {loading
            ? <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
            : <p className={`text-2xl font-space font-semibold ${toAmount ? 'text-primary' : 'text-muted-foreground/40'}`}>{toAmount || '0.00'}</p>
          }
        </div>
      </div>

      {toAmount && !loading && (
        <p className="text-xs text-muted-foreground text-center">
          Rate updated live · Fees included · No hidden charges
        </p>
      )}

      {error && <p className="text-sm text-destructive text-center">{error}</p>}

      <Button onClick={handleContinue} disabled={!fromAmount || loading || !toAmount} className="w-full h-12 text-base font-semibold glow-cyan">
        Continue <ArrowRight className="ml-2 w-4 h-4" />
      </Button>

      <PoweredBy name="ChangeNOW" />
    </div>
  );
}