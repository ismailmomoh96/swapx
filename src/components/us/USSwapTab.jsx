import { useState, useCallback, useEffect, useRef } from 'react';
import { ArrowUpDown, ArrowRight, Loader2, Copy, CheckCheck, Zap } from 'lucide-react';
import ProviderSelector from '@/components/swap/ProviderSelector';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { formatAmount } from '@/utils/format';
import CoinIcon from '@/components/us/CoinIcon';
import CoinPicker, { DEFAULT_COINS as DEFAULTS } from '@/components/swap/CoinPicker';
import { useSearchParams } from 'react-router-dom';

const REFRESH_MS = 15000;

// Map ChangeNOW error codes → user-friendly messages
function friendlyError(data) {
  if (!data?.error) return null;
  const msg = data.message || data.error;
  const map = {
    not_valid_params: data.message || 'Invalid pair or parameters.',
    deposit_too_small: `Amount too small — minimum is higher for this pair.`,
    pair_is_inactive: 'This trading pair is currently unavailable.',
    out_of_range: 'Amount is outside the allowed range for this pair.',
  };
  return map[data.error] || `Error: ${msg}`;
}

function CopyButton({ value, label = '' }) {
  const [copied, setCopied] = useState(false);
  return (
    <button onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-primary/10 transition-colors text-xs font-medium">
      {copied
        ? <><CheckCheck className="w-3.5 h-3.5 text-primary" /><span className="text-primary">Copied!</span></>
        : <><Copy className="w-3.5 h-3.5 text-muted-foreground" />{label && <span className="text-muted-foreground">{label}</span>}</>}
    </button>
  );
}

function PoweredBy() {
  return (
    <div className="flex justify-center"><span className="inline-flex items-center gap-2 bg-secondary/30 border border-border/60 rounded-full pl-1.5 pr-4 py-1.5 text-[13px] font-sans not-italic"><span className="flex items-center justify-center w-5 h-5 rounded-full border border-primary/30 bg-primary/10 shrink-0"><Zap className="w-3 h-3 text-primary fill-primary" /></span><span className="text-muted-foreground font-medium">Powered by</span><span className="text-primary font-semibold -ml-1">SwapX</span></span></div>
  );
}

const fmtReceive = (v) => { const n = parseFloat(v); if (isNaN(n)) return v; return n >= 1 ? n.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) : formatAmount(v); };

export default function USSwapTab({ coins = [], coinsLoading, provider, setProvider, isUS }) {
  // State uses legacyTicker (e.g. "btc", "usdttrc20") as the coin identifier
  const [fromCcy, setFromCcy] = useState('btc');
  const [toCcy, setToCcy] = useState('eth');
  const [fromAmount, setFromAmount] = useState('');
  const [toAmount, setToAmount] = useState('');
  const [minAmount, setMinAmount] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState(1);
  const [toAddress, setToAddress] = useState('');
  const [email, setEmail] = useState('');
  const [creating, setCreating] = useState(false);
  const [rateType, setRateType] = useState('float');
  const [rateId, setRateId] = useState(null);
  const [order, setOrder] = useState(null);
  const [searchParams] = useSearchParams();
  // Popular footer links pre-fill coins, e.g. from=usdttrc20&to=usdterc20
  useEffect(() => {
    const from = searchParams.get('from')?.toLowerCase();
    const to = searchParams.get('to')?.toLowerCase();
    if (from) setFromCcy(from);
    if (to) setToCcy(to);
    if (from || to) { setStep(1); setToAmount(''); }
  }, [searchParams]);

  const lastKey = useRef('');

  // Resolve coin object from legacyTicker for API calls (need ticker + network)
  const coinList = coins.length ? coins : DEFAULTS;
  const fromCoin = coinList.find(c => c.legacyTicker === fromCcy) || coinList[0];
  const toCoin = coinList.find(c => c.legacyTicker === toCcy) || coinList[1];

  // Fetch min amount whenever pair changes — only when provider is selected
  useEffect(() => {
    if (!provider) return;
    setMinAmount(null);
    setToAmount('');
    lastKey.current = '';
    const fc = coinList.find(c => c.legacyTicker === fromCcy) || coinList[0];
    const tc = coinList.find(c => c.legacyTicker === toCcy) || coinList[1];
    console.log(`[ChangeNOW] Fetching min amount for pair: ${fc.ticker}(${fc.network}) → ${tc.ticker}(${tc.network})`);
    fetch('/.netlify/functions/changenow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'getMinAmount',
        params: { fromCurrency: fc.ticker, toCurrency: tc.ticker, fromNetwork: fc.network, toNetwork: tc.network, flow: rateType === 'fixed' ? 'fixed' : 'standard' }
      }),
    })
      .then(r => r.json())
      .then(d => {
        if (d?.minAmount) {
          setMinAmount(d.minAmount);
        } else if (d?.error) {
          console.warn('[ChangeNOW] getMinAmount error:', d.message || d.error);
        }
      })
      .catch(() => {});
  }, [fromCcy, toCcy, provider, rateType]);

  const fetchEstimate = useCallback(async (fc, tc, amt, rt = 'float') => {
    if (!fc || !tc || !amt || isNaN(parseFloat(amt))) return;
    const key = `${fc}${tc}${amt}${rt}`;
    if (lastKey.current === key) return;
    lastKey.current = key;
    setLoading(true);
    setError('');
    try {
      const cl = coins.length ? coins : DEFAULTS;
      const fromCoin = cl.find(c => c.legacyTicker === fc) || cl[0];
      const toCoin = cl.find(c => c.legacyTicker === tc) || cl[1];
      console.log('[ChangeNOW] Fetching swap rate:', amt, `${fromCoin.ticker}(${fromCoin.network})`, '→', `${toCoin.ticker}(${toCoin.network})`);
      const r = await fetch('/.netlify/functions/changenow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'getEstimate',
          params: {
            fromCurrency: fromCoin.ticker, toCurrency: toCoin.ticker,
            fromNetwork: fromCoin.network, toNetwork: toCoin.network,
            fromAmount: parseFloat(amt),
            flow: rt === 'fixed' ? 'fixed' : 'standard'
          }
        }),
      });
      const d = await r.json();
      if (d?.toAmount) {
        setRateId(d.rateId || null);
        setToAmount(String(d.toAmount));
        setError('');
      } else {
        const msg = friendlyError(d);
        setError(msg || 'Rate unavailable for this pair');
        setToAmount('');
      }
    } catch {
      setError('Failed to fetch rate. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!provider || !fromAmount || isNaN(parseFloat(fromAmount))) { setToAmount(''); return; }
    const t = setTimeout(() => fetchEstimate(fromCcy, toCcy, fromAmount, rateType), 600);
    return () => clearTimeout(t);
  }, [fromCcy, toCcy, fromAmount, fetchEstimate, provider, rateType]);

  useEffect(() => {
    if (!provider || !fromAmount) return;
    const id = setInterval(() => { lastKey.current = ''; fetchEstimate(fromCcy, toCcy, fromAmount, rateType); }, REFRESH_MS);
    return () => clearInterval(id);
  }, [fromCcy, toCcy, fromAmount, fetchEstimate, provider, rateType]);

  const handleSwap = () => {
    setFromCcy(toCcy); setToCcy(fromCcy);
    const n = parseFloat(toAmount); setFromAmount(isNaN(n) ? '' : n >= 1 ? n.toFixed(3) : String(n)); setToAmount('');
    lastKey.current = '';
  };

  const handleContinue = () => {
    if (!fromAmount) return setError('Enter an amount');
    if (minAmount && parseFloat(fromAmount) < parseFloat(minAmount)) {
      return setError(`Minimum amount: ${minAmount} ${fromCcy.toUpperCase()}`);
    }
    if (!toAmount) return setError('Waiting for rate — please try again');
    setError('');
    setStep(2);
  };

  const handleCreate = async () => {
    if (!toAddress.trim()) return setError('Recipient wallet address required');
    setCreating(true); setError('');
    try {
      console.log('[ChangeNOW] Creating transaction:', fromAmount, `${fromCoin.ticker}(${fromCoin.network})`, '→', `${toCoin.ticker}(${toCoin.network})`);
      const r = await fetch('/.netlify/functions/changenow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createTransaction',
          params: {
            fromCurrency: fromCoin.ticker,
            toCurrency: toCoin.ticker,
            fromNetwork: fromCoin.network,
            toNetwork: toCoin.network,
            fromAmount: parseFloat(fromAmount),
            flow: rateType === 'fixed' ? 'fixed' : 'standard',
            ...(rateType === 'fixed' && rateId ? { rateId } : {}),
            address: toAddress.trim(),
            ...(email.trim() && { email: email.trim() }),
          }
        }),
      });
      const d = await r.json();
      if (d?.error) {
        setError(friendlyError(d) || 'Transaction creation failed. Please try again.');
        setCreating(false);
        return;
      }
      if (!d?.payinAddress) {
        setError('Transaction creation failed — no deposit address returned.');
        setCreating(false);
        return;
      }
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
          <p className="text-xs text-muted-foreground">Track ID: <span className="font-mono text-foreground">{order.id}</span></p>
        </div>

        {/* Amount to send */}
        <div className="bg-secondary/50 rounded-xl p-3 border border-border">
          <p className="text-xs text-muted-foreground font-medium mb-1">Send exactly</p>
          <div className="flex items-center gap-2 mt-1">
            <CoinIcon legacyTicker={fromCcy} ticker={fromCoin.ticker} displayLogo={fromCoin.image} size={24} />
            <p className="text-xl font-space font-bold text-foreground">{formatAmount(order.fromAmount)} <span className="text-primary">{fromCcy.toUpperCase()}</span></p>
          </div>
        </div>

        {/* QR Code + Deposit Address */}
        <div className="bg-secondary/50 rounded-xl p-4 border border-border space-y-3">
          <p className="text-xs text-muted-foreground font-medium">To this {fromCcy.toUpperCase()} deposit address</p>

          {/* QR Code */}
          <div className="flex flex-col items-center gap-2">
            <div className="bg-white p-3 rounded-2xl inline-block">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&bgcolor=ffffff&color=0a0f1e&data=${encodeURIComponent(order.payinAddress)}`}
                alt="Scan to pay"
                width={160}
                height={160}
              />
            </div>
            <p className="text-xs text-muted-foreground font-medium tracking-wide uppercase">Scan to pay</p>
          </div>

          {/* Address + copy */}
          <div className="flex items-center gap-2 bg-secondary border border-border rounded-xl px-3 py-2.5">
            <p className="font-mono text-xs text-foreground break-all flex-1 leading-relaxed">{order.payinAddress}</p>
            <CopyButton value={order.payinAddress} label="Copy" />
          </div>
        </div>

        {/* You receive */}
        <div className="bg-secondary/40 rounded-xl p-3 border border-border flex items-center justify-between">
          <span className="text-xs text-muted-foreground">You will receive ≈</span>
          <div className="flex items-center gap-1.5">
            <CoinIcon legacyTicker={toCcy} ticker={toCoin.ticker} displayLogo={toCoin.image} size={16} />
            <span className="text-xs font-semibold text-primary">{fmtReceive(order.toAmount)} {toCcy.toUpperCase()}</span>
          </div>
        </div>

        {(order.payoutAddress || toAddress) && <p className="text-xs text-muted-foreground text-center break-all">To your address: <span className="font-mono text-foreground">{order.payoutAddress || toAddress}</span></p>}
        <p className="text-xs text-yellow-400 text-center">⚡ Your swap begins automatically after network confirmation.</p>
        <PoweredBy />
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
        <div className="bg-secondary/40 rounded-2xl p-3 sm:p-4 border border-border flex items-center justify-between gap-2">
          <div className="text-center flex flex-col items-center gap-1 min-w-0 flex-1">
            <CoinIcon legacyTicker={fromCcy} ticker={fromCoin.ticker} displayLogo={fromCoin.image} size={24} />
            <p className="text-base sm:text-xl font-space font-bold text-foreground truncate w-full">{formatAmount(fromAmount)}</p>
            <p className="text-xs sm:text-sm text-muted-foreground">{fromCoin.ticker.toUpperCase()}</p>
          </div>
          <ArrowRight className="w-4 h-4 text-primary flex-shrink-0" />
          <div className="text-center flex flex-col items-center gap-1 min-w-0 flex-1">
            <CoinIcon legacyTicker={toCcy} ticker={toCoin.ticker} displayLogo={toCoin.image} size={24} />
            <p className="text-base sm:text-xl font-space font-bold text-primary truncate w-full">{fmtReceive(toAmount)}</p>
            <p className="text-xs sm:text-sm text-muted-foreground">{toCoin.ticker.toUpperCase()}</p>
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Recipient {toCcy.toUpperCase()} Address *</label>
          <input value={toAddress} onChange={e => setToAddress(e.target.value)} placeholder={`Your ${toCcy.toUpperCase()} wallet address`}
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground" />
        </div>
        <div>
          <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Email <span className="text-muted-foreground">(optional — for status updates)</span></label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com"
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
        <PoweredBy />
      </motion.div>
    );
  }

  const noProvider = !provider;

  // Step 1 — Rate calculator
  return (
    <div className="space-y-3">
      {/* You Send */}
      <div className={`relative bg-secondary/40 rounded-2xl p-4 border border-border transition-opacity ${noProvider ? 'opacity-50 pointer-events-none select-none' : ''}`}>
        <div className="absolute top-3 right-3 flex bg-secondary border border-border rounded-full p-0.5 z-10">
          {[['fixed', 'Fixed'], ['float', 'Floating']].map(([id, label]) => (
            <button key={id} type="button" onClick={() => { setRateType(id); setRateId(null); setToAmount(''); lastKey.current = ''; }}
              className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors ${rateType === id ? 'bg-primary/20 text-primary ring-1 ring-primary/50' : 'text-muted-foreground'}`}>
              {label}
            </button>
          ))}
        </div>
        <CoinPicker coins={coins} value={fromCcy} onChange={c => { setFromCcy(c); lastKey.current = ''; }} label="You send" />
        <input type="number" value={fromAmount} onChange={e => { setFromAmount(e.target.value); lastKey.current = ''; }}
          placeholder="0.00" className="w-full bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40 mt-3" />
        {minAmount && <p className="text-xs text-muted-foreground mt-1">Min: <span className="text-foreground/80">{minAmount}</span> {fromCcy.toUpperCase()}</p>}
      </div>

      {/* Middle row: Provider selector (left) + Swap button (center) */}
      <div className="relative h-10 pointer-events-none" style={{ overflow: 'visible', zIndex: 10 }}>
        {setProvider && (
          <div className="absolute left-0 top-1/2 -translate-y-1/2 max-w-[42%] pointer-events-auto" style={{ zIndex: 1 }}>
            <ProviderSelector provider={provider} setProvider={setProvider} isUS={isUS} />
          </div>
        )}
        <button
          type="button" onClick={handleSwap} style={{ zIndex: 999 }}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-secondary border border-border hover:border-primary/50 hover:bg-primary/10 flex items-center justify-center transition-all group cursor-pointer pointer-events-auto touch-manipulation select-none"
        >
          <ArrowUpDown className="pointer-events-none w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
        </button>
      </div>

      {/* You Receive */}
      <div className={`bg-secondary/40 rounded-2xl p-4 border border-border transition-opacity ${noProvider ? 'opacity-50 pointer-events-none select-none' : ''}`}>
        <CoinPicker coins={coins} value={toCcy} onChange={c => { setToCcy(c); lastKey.current = ''; }} label="You receive" />
        <div className="mt-3">
          {loading
            ? <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
            : <p className={`text-2xl font-space font-semibold ${toAmount ? 'text-primary' : 'text-muted-foreground/40'}`}>{toAmount ? fmtReceive(toAmount) : '0.00'}</p>
          }
        </div>
      </div>

      {/* Helper text when no provider selected */}
      {noProvider && (
        <p className="text-xs text-amber-400 text-center">
          Select a provider to load available assets and rates.
        </p>
      )}

      {toAmount && !loading && !noProvider && (
        <p className="text-xs text-muted-foreground/80 text-center">
          Rate updated live · Fees included · No hidden charges
        </p>
      )}

      {error && !noProvider && <p className="text-sm text-destructive text-center">{error}</p>}

      <Button onClick={handleContinue} disabled={noProvider || !fromAmount || loading || !toAmount} className="w-full h-12 text-base font-semibold glow-cyan">
        Continue <ArrowRight className="ml-2 w-4 h-4" />
      </Button>

      <PoweredBy />
    </div>
  );
}
