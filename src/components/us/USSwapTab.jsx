import { useState, useCallback, useEffect, useRef } from 'react';
import { ArrowUpDown, ArrowRight, Loader2, Copy, CheckCheck } from 'lucide-react';
import QRCode from 'react-qr-code';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { formatAmount } from '@/utils/format';
import CoinIcon from '@/components/us/CoinIcon';

const REFRESH_MS = 15000;

// Human-friendly label for a coin entry: show ticker in caps + network if differs
function coinLabel(coin) {
  if (!coin) return '';
  const t = coin.ticker?.toUpperCase() || coin.legacyTicker?.toUpperCase();
  const net = coin.network?.toUpperCase();
  if (net && net !== t) return `${t} (${net})`;
  return t;
}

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

// Default fallback coin list before API loads
const DEFAULTS = [
  { legacyTicker: 'btc', ticker: 'btc', name: 'Bitcoin', network: 'btc' },
  { legacyTicker: 'eth', ticker: 'eth', name: 'Ethereum', network: 'eth' },
  { legacyTicker: 'sol', ticker: 'sol', name: 'Solana', network: 'sol' },
  { legacyTicker: 'xrp', ticker: 'xrp', name: 'XRP', network: 'xrp' },
  { legacyTicker: 'ltc', ticker: 'ltc', name: 'Litecoin', network: 'ltc' },
  { legacyTicker: 'bnb', ticker: 'bnb', name: 'BNB', network: 'bsc' },
  { legacyTicker: 'doge', ticker: 'doge', name: 'Dogecoin', network: 'doge' },
  { legacyTicker: 'ada', ticker: 'ada', name: 'Cardano', network: 'ada' },
  { legacyTicker: 'trx', ticker: 'trx', name: 'Tron', network: 'trx' },
  { legacyTicker: 'ton', ticker: 'ton', name: 'TON', network: 'ton' },
  { legacyTicker: 'usdttrc20', ticker: 'usdt', name: 'Tether (TRC20)', network: 'trx' },
  { legacyTicker: 'usdterc20', ticker: 'usdt', name: 'Tether (ERC20)', network: 'eth' },
];

function CoinPicker({ value, onChange, label, coins }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  const list = coins.length ? coins : DEFAULTS;
  // value is legacyTicker
  const selected = list.find(c => c.legacyTicker === value) || list[0];

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const q = search.toLowerCase();
  const filtered = list.filter(c =>
    c.legacyTicker?.includes(q) ||
    c.ticker?.includes(q) ||
    c.name?.toLowerCase().includes(q) ||
    c.network?.includes(q)
  ).slice(0, 40);

  return (
    <div ref={ref} className="relative">
      <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
      <button onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 bg-secondary/60 border border-border rounded-xl px-3 py-2 hover:border-primary/40 transition-all">
        <CoinIcon legacyTicker={selected?.legacyTicker} ticker={selected?.ticker} size={22} />
        <span className="font-semibold text-sm text-foreground">{coinLabel(selected)}</span>
        <svg className="w-3 h-3 text-muted-foreground ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-card border border-border rounded-2xl shadow-xl w-64 overflow-hidden">
          <div className="p-2 border-b border-border">
            <input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Search coin or network..."
              className="w-full bg-secondary rounded-lg px-3 py-1.5 text-sm outline-none text-foreground placeholder:text-muted-foreground" />
          </div>
          <div className="max-h-52 overflow-y-auto p-1">
            {filtered.map(c => (
              <button key={c.legacyTicker}
                onClick={() => { onChange(c.legacyTicker); setOpen(false); setSearch(''); }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-secondary transition-colors text-left ${value === c.legacyTicker ? 'bg-primary/10 text-primary' : 'text-foreground'}`}>
                <CoinIcon legacyTicker={c.legacyTicker} ticker={c.ticker} size={22} />
                <div className="flex-1 min-w-0">
                  <span className="font-semibold">{c.ticker?.toUpperCase()}</span>
                  {c.network && c.network !== c.ticker && (
                    <span className="ml-1 text-[10px] text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">{c.network}</span>
                  )}
                  <p className="text-[11px] text-muted-foreground truncate">{c.name}</p>
                </div>
              </button>
            ))}
            {filtered.length === 0 && <p className="text-xs text-muted-foreground text-center py-4">No results</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function CopyButton({ value, label = '' }) {
  const [copied, setCopied] = useState(false);
  return (
    <button onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-primary/10 transition-colors text-xs font-medium">
      {copied
        ? <><CheckCheck className="w-3.5 h-3.5 text-primary" /><span className="text-primary">Copied!</span></>
        : <><Copy className="w-3.5 h-3.5 text-muted-foreground" />{label && <span className="text-muted-foreground">{label}</span>}</>
      }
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
  // State uses legacyTicker (e.g. "btc", "usdttrc20") as the coin identifier
  const [provider, setProvider] = useState('changenow');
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
  const [order, setOrder] = useState(null);
  const [rateType, setRateType] = useState('float');
  const lastKey = useRef('');

  // Resolve coin object from legacyTicker for API calls (need ticker + network)
  const coinList = coins.length ? coins : DEFAULTS;
  const fromCoin = coinList.find(c => c.legacyTicker === fromCcy) || coinList[0];
  const toCoin = coinList.find(c => c.legacyTicker === toCcy) || coinList[1];

  // Fetch min amount whenever pair changes — uses ticker+network (v2 API format)
  useEffect(() => {
    setMinAmount(null);
    setToAmount('');
    lastKey.current = '';
    const fc = coinList.find(c => c.legacyTicker === fromCcy) || coinList[0];
    const tc = coinList.find(c => c.legacyTicker === toCcy) || coinList[1];
    console.log(`[ChangeNOW] Fetching min amount for pair: ${fc.ticker}(${fc.network}) → ${tc.ticker}(${tc.network})`);
    base44.functions.invoke('changenow', {
      action: 'getMinAmount',
      params: { fromCurrency: fc.ticker, toCurrency: tc.ticker, fromNetwork: fc.network, toNetwork: tc.network }
    })
      .then(res => {
        if (res.data?.minAmount) {
          setMinAmount(res.data.minAmount);
        } else if (res.data?.error) {
          console.warn('[ChangeNOW] getMinAmount error:', res.data.message || res.data.error);
        }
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
      const cl = coins.length ? coins : DEFAULTS;
      const fromCoin = cl.find(c => c.legacyTicker === fc) || cl[0];
      const toCoin = cl.find(c => c.legacyTicker === tc) || cl[1];
      console.log('[ChangeNOW] Fetching swap rate:', amt, `${fromCoin.ticker}(${fromCoin.network})`, '→', `${toCoin.ticker}(${toCoin.network})`);
      const res = await base44.functions.invoke('changenow', {
        action: 'getEstimate',
        params: {
          fromCurrency: fromCoin.ticker, toCurrency: toCoin.ticker,
          fromNetwork: fromCoin.network, toNetwork: toCoin.network,
          fromAmount: parseFloat(amt)
        }
      });
      const d = res.data;
      if (d?.toAmount) {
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
      const res = await base44.functions.invoke('changenow', {
        action: 'createTransaction',
        params: {
          fromCurrency: fromCoin.ticker,
          toCurrency: toCoin.ticker,
          fromNetwork: fromCoin.network,
          toNetwork: toCoin.network,
          fromAmount: parseFloat(fromAmount),
          address: toAddress.trim(),
          ...(email.trim() && { email: email.trim() }),
        }
      });
      const d = res.data;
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
          <p className="text-xs text-muted-foreground">Order ID: <span className="font-mono text-foreground">{order.id}</span></p>
        </div>

        {/* Amount to send */}
        <div className="bg-secondary/50 rounded-xl p-3 border border-border">
          <p className="text-xs text-muted-foreground font-medium mb-1">Send exactly</p>
          <div className="flex items-center gap-2 mt-1">
            <CoinIcon legacyTicker={fromCcy} ticker={fromCoin.ticker} size={24} />
            <p className="text-xl font-space font-bold text-foreground">{formatAmount(order.fromAmount)} <span className="text-primary">{fromCoin.ticker.toUpperCase()}</span></p>
          </div>
        </div>

        {/* QR Code + Deposit Address */}
        <div className="bg-secondary/50 rounded-xl p-4 border border-border space-y-3">
          <p className="text-xs text-muted-foreground font-medium">To this {fromCoin.ticker.toUpperCase()} deposit address</p>

          {/* QR Code */}
          <div className="flex flex-col items-center gap-2">
            <div className="bg-white p-3 rounded-2xl inline-block">
              <QRCode
                value={order.payinAddress}
                size={160}
                bgColor="#ffffff"
                fgColor="#0a0f1e"
                level="M"
              />
            </div>
            <p className="text-[10px] text-muted-foreground font-medium tracking-wide uppercase">Scan to pay</p>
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
            <CoinIcon legacyTicker={toCcy} ticker={toCoin.ticker} size={16} />
            <span className="text-xs font-semibold text-primary">{formatAmount(order.toAmount)} {toCoin.ticker.toUpperCase()}</span>
          </div>
        </div>

        <p className="text-xs text-yellow-400 text-center">⚡ Your swap begins automatically after network confirmation.</p>
        <PoweredBy name={provider === 'changenow' ? 'ChangeNOW' : 'FixedFloat'} />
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
          <div className="text-center flex flex-col items-center gap-1">
            <CoinIcon legacyTicker={fromCcy} ticker={fromCoin.ticker} size={28} />
            <p className="text-xl font-space font-bold text-foreground">{formatAmount(fromAmount)}</p>
            <p className="text-sm text-muted-foreground">{fromCoin.ticker.toUpperCase()}</p>
          </div>
          <ArrowRight className="w-5 h-5 text-primary" />
          <div className="text-center flex flex-col items-center gap-1">
            <CoinIcon legacyTicker={toCcy} ticker={toCoin.ticker} size={28} />
            <p className="text-xl font-space font-bold text-primary">{formatAmount(toAmount)}</p>
            <p className="text-sm text-muted-foreground">{toCoin.ticker.toUpperCase()}</p>
          </div>
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Recipient {toCcy.toUpperCase()} Address *</label>
          <input value={toAddress} onChange={e => setToAddress(e.target.value)} placeholder={`Your ${toCcy.toUpperCase()} wallet address`}
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground" />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Email <span className="text-muted-foreground/50">(optional — for status updates)</span></label>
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
          <PoweredBy name={provider === 'changenow' ? 'ChangeNOW' : 'FixedFloat'} />
      </motion.div>
    );
  }

  // Step 1 — Rate calculator
  return (
    <div className="space-y-3">
      {/* Provider Selector */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-2 block">Select Provider</label>
        <div className="flex gap-2">
          {['changenow', 'fixedfloat'].map(p => (
            <button
              key={p}
              onClick={() => setProvider(p)}
              className={`flex-1 px-3 py-2 rounded-xl text-sm font-semibold border transition-all ${
                provider === p
                  ? 'bg-primary/10 border-primary/40 text-primary'
                  : 'bg-secondary border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              {p === 'changenow' ? 'ChangeNOW' : 'FixedFloat'}
            </button>
          ))}
        </div>
      </div>

      {/* Rate Type Toggle (FixedFloat only) */}
      {provider === 'fixedfloat' && (
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-2 block">Rate Type</label>
          <div className="flex gap-2">
            {['float', 'fixed'].map(t => (
              <button
                key={t}
                onClick={() => setRateType(t)}
                className={`flex-1 px-3 py-2 rounded-xl text-sm font-semibold border transition-all ${
                  rateType === t
                    ? 'bg-primary/10 border-primary/40 text-primary'
                    : 'bg-secondary border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                {t === 'float' ? 'Floating' : 'Fixed'}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <CoinPicker coins={coins} value={fromCcy} onChange={c => { setFromCcy(c); lastKey.current = ''; }} label="You send" />
        <input type="number" value={fromAmount} onChange={e => { setFromAmount(e.target.value); lastKey.current = ''; }}
          placeholder="0.00" className="w-full bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40 mt-3" />
        {minAmount && <p className="text-xs text-muted-foreground mt-1">Min: <span className="text-foreground/80">{minAmount}</span> {fromCcy.toUpperCase()}</p>}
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

      <PoweredBy name={provider === 'changenow' ? 'ChangeNOW' : 'FixedFloat'} />
    </div>
  );
}