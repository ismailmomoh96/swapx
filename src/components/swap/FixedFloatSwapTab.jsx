import { useState, useCallback, useEffect, useRef } from 'react';
import { ArrowUpDown, ArrowRight, Loader2, Copy, CheckCheck, AlertCircle, Zap } from 'lucide-react';
import ProviderSelector from '@/components/swap/ProviderSelector';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { formatAmount } from '@/utils/format';
import { useAuth } from '@/lib/AuthContext';
import { useSearchParams } from 'react-router-dom';
import { trackSwapStarted } from '@/lib/redditTracking';
import { sendOrderEmail } from '@/lib/orderEmail';
import CoinIcon from '@/components/us/CoinIcon';


function coinLabel(code, net) {
  const c = String(code || '').toUpperCase();
  const n = String(net || '').toUpperCase();
  const suffix = { TRX: 'TRC20', TRON: 'TRC20', TRC20: 'TRC20', ETH: 'ERC20', ERC20: 'ERC20', BSC: 'BSC', BEP20: 'BSC' }[n];
  if (!suffix || c.endsWith(suffix)) return c;
  return c.replace(/(TRC|ERC)$/, '') + suffix;
}

const RATE_REFRESH_MS = 12000;

const RATE_TYPE_KEY = 'swapx_rate_type';
const FORM_KEY = 'swapx_swap_form';

// Load saved Swap form (if user left Home and came back)
function loadSavedForm() {
  try {
    const raw = localStorage.getItem(FORM_KEY);
    if (!raw) return {};
    const d = JSON.parse(raw);
    return d && typeof d === 'object' ? d : {};
  } catch { return {}; }
}

// Fallback coin list before FixedFloat API loads
const DEFAULTS = [
  { code: 'BTC',  name: 'Bitcoin',       network: 'BTC' },
  { code: 'ETH',  name: 'Ethereum',      network: 'ETH' },
  { code: 'SOL',  name: 'Solana',        network: 'SOL' },
  { code: 'XRP',  name: 'XRP',           network: 'XRP' },
  { code: 'LTC',  name: 'Litecoin',      network: 'LTC' },
  { code: 'BNB',  name: 'BNB',           network: 'BSC' },
  { code: 'DOGE', name: 'Dogecoin',      network: 'DOGE' },
  { code: 'ADA',  name: 'Cardano',       network: 'ADA' },
  { code: 'USDT', name: 'Tether (TRC20)',network: 'TRX' },
  { code: 'USDT', name: 'Tether (ERC20)',network: 'ETH' },
  { code: 'XMR',  name: 'Monero',        network: 'XMR' },
  { code: 'TRX',  name: 'Tron',          network: 'TRX' },
];

// ─── Coin Picker (matches USSwapTab CoinPicker style) ─────────────────────────
function CoinPicker({ coins, value, onChange, label }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  const list = (coins && coins.length) ? [...coins, ...DEFAULTS.filter(d => !coins.some(c => c.code === d.code && ({TRC20:'TRX',TRON:'TRX',ERC20:'ETH'}[(c.network||'').toUpperCase()] || (c.network||'').toUpperCase()) === d.network))] : DEFAULTS;
  // value is coin.code (uppercase, e.g. "BTC")
  const [vCode, vNet] = String(value || '').split(':');
  const normNet = (n) => ({ TRC20: 'TRX', TRON: 'TRX', ERC20: 'ETH', BEP20: 'BSC' }[(n || '').toUpperCase()] || (n || '').toUpperCase());
  const selected = list.find(c => c.code === vCode && (!vNet || normNet(c.network) === normNet(vNet))) || list.find(c => c.code === vCode) || list[0];

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const q = search.toLowerCase();
  const filtered = list.filter(c =>
    c.code?.toLowerCase().includes(q) ||
    c.name?.toLowerCase().includes(q) ||
    c.network?.toLowerCase().includes(q)
  ).slice(0, 50);

  return (
    <div ref={ref} className="relative">
      <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 bg-secondary/60 border border-border rounded-xl px-3 py-2 hover:border-primary/40 transition-all"
      >
        <CoinIcon legacyTicker={selected?.code?.toLowerCase()} ticker={selected?.code} logo={selected?.logo} size={22} />
        <span className="font-semibold text-sm text-foreground">
          {selected?.code}
          {selected?.network && selected.network !== selected.code && (
            <span className="ml-1 text-xs text-muted-foreground font-normal">({({TRC20:'TRX',TRON:'TRX',ERC20:'ETH',BEP20:'BSC'}[selected.network?.toUpperCase()] || selected.network)})</span>
          )}
        </span>
        <svg className="w-3 h-3 text-muted-foreground ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1.5 z-50 bg-card border border-border rounded-2xl shadow-xl w-64 overflow-hidden">
          <div className="p-2 border-b border-border">
            <input
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search coin or network…"
              className="w-full bg-secondary rounded-lg px-3 py-1.5 text-sm outline-none text-foreground placeholder:text-muted-foreground"
            />
          </div>
          <div className="max-h-52 overflow-y-auto p-1">
            {filtered.map((c, i) => (
              <button
                key={`${c.code}-${c.network}-${i}`}
                onClick={() => { onChange(c.code, c); setOpen(false); setSearch(''); }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-secondary transition-colors text-left ${value === c.code ? 'bg-primary/10 text-primary' : 'text-foreground'}`}
              >
                <CoinIcon legacyTicker={c.code?.toLowerCase()} ticker={c.code} logo={c.logo} size={22} />
                <div className="flex-1 min-w-0">
                  <span className="font-semibold">{c.code}</span>
                  {c.network && c.network !== c.code && (
                    <span className="ml-1 text-xs text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">{c.network}</span>
                  )}
                  <p className="text-xs text-muted-foreground truncate">{c.name}</p>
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

function CopyButton({ value }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-primary/10 transition-colors text-xs font-medium flex-shrink-0"
    >
      {copied
        ? <><CheckCheck className="w-3.5 h-3.5 text-primary" /><span className="text-primary">Copied!</span></>
        : <><Copy className="w-3.5 h-3.5 text-muted-foreground" /><span className="text-muted-foreground">Copy</span></>
      }
    </button>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────────
export default function FixedFloatSwapTab({ coins = [], onOrderCreated, provider, setProvider, isUS }) {
  const { user } = useAuth();
  const [savedForm] = useState(() => loadSavedForm());

  const [rateType, setRateType] = useState(() => localStorage.getItem(RATE_TYPE_KEY) || 'float');
  const [fromCcy, setFromCcy] = useState(savedForm.fromCcy || 'BTC');
  const [toCcy, setToCcy]     = useState(savedForm.toCcy || 'ETH');
  const [fromNet, setFromNet] = useState(savedForm.fromNet || '');
  const [toNet, setToNet]     = useState(savedForm.toNet || '');
  const [fromCoin, setFromCoin] = useState(null);
  const [toCoin, setToCoin]   = useState(null);
  const [fromAmount, setFromAmount] = useState(savedForm.fromAmount || '');
  const [toAmount, setToAmount]   = useState('');
  const [rate, setRate]           = useState(null);
  const [limits, setLimits]       = useState(null);
  const [rateLoading, setRateLoading] = useState(false);
  const [error, setError]         = useState('');
  const [step, setStep]           = useState(savedForm.step === 2 ? 2 : 1);
  const [toAddress, setToAddress] = useState(savedForm.toAddress || '');
  const [email, setEmail]         = useState(savedForm.email || '');
  const [creating, setCreating]   = useState(false);
  const [order, setOrder]         = useState(null);

  const [searchParams] = useSearchParams();
  // Popular footer links: /?tab=swap&from=XMR&to=BTC pre-fills coins
  useEffect(() => {
    const parse = (v) => {
      if (!v) return null;
      const s = v.toLowerCase();
      if (s === 'usdttrc20') return { code: 'USDT', net: 'TRX' };
      if (s === 'usdterc20') return { code: 'USDT', net: 'ETH' };
      if (s === 'usdtbsc') return { code: 'USDT', net: 'BSC' };
      return { code: v.toUpperCase(), net: '' };
    };
    const from = parse(searchParams.get('from'));
    const to = parse(searchParams.get('to'));
    if (from) { setFromCcy(from.code); setFromNet(from.net); }
    if (to) { setToCcy(to.code); setToNet(to.net); }
    if (from || to) { setStep(1); setRate(null); setToAmount(''); }
  }, [searchParams]);

  const lastFetchRef = useRef('');
  const refreshTimer = useRef(null);

  // Persist Swap form so leaving Home and coming back does NOT clear it.
  // Saves on every keystroke. Never saves Step 3 (deposit instructions).
  useEffect(() => {
    try {
      localStorage.setItem(FORM_KEY, JSON.stringify({
        fromCcy, toCcy, fromNet, toNet, fromAmount, toAddress, email,
        step: step === 2 ? 2 : 1,
      }));
    } catch {}
  }, [fromCcy, toCcy, fromNet, toNet, fromAmount, toAddress, email, step]);

  // Persist rate type choice
  const handleRateType = (t) => {
    setRateType(t);
    localStorage.setItem(RATE_TYPE_KEY, t);
    setRate(null); setToAmount(''); lastFetchRef.current = '';
  };

  // Resolve coin objects from the list
  useEffect(() => {
    const list = coins.length ? [...coins, ...DEFAULTS.filter(d => !coins.some(c => c.code === d.code && ({TRC20:'TRX',TRON:'TRX',ERC20:'ETH'}[(c.network||'').toUpperCase()] || (c.network||'').toUpperCase()) === d.network))] : DEFAULTS;
    setFromCoin(list.find(c => c.code === fromCcy && (!fromNet || ({TRC20:'TRX',TRON:'TRX',ERC20:'ETH',BEP20:'BSC'}[(c.network||'').toUpperCase()] || (c.network||'').toUpperCase()) === fromNet)) || list.find(c => c.code === fromCcy) || list[0]);
    setToCoin(list.find(c => c.code === toCcy && (!toNet || ({TRC20:'TRX',TRON:'TRX',ERC20:'ETH',BEP20:'BSC'}[(c.network||'').toUpperCase()] || (c.network||'').toUpperCase()) === toNet)) || list.find(c => c.code === toCcy) || list[1]);
  }, [fromCcy, toCcy, fromNet, toNet, coins]);

  const fetchRate = useCallback(async (fc, tc, amt) => {
    if (!fc || !tc || !amt || isNaN(parseFloat(amt))) return;
    const key = `${fc}${tc}${amt}${rateType}`;
    if (lastFetchRef.current === key) return;
    lastFetchRef.current = key;
    setRateLoading(true);
    setError('');
    try {
      const res = await fetch('/.netlify/functions/fixedfloat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'getRate',
          params: { fromCcy: fc, toCcy: tc, amount: parseFloat(amt), type: rateType, ...(fromNet ? { fromNetwork: fromNet } : {}), ...(toNet ? { toNetwork: toNet } : {}) }
        }),
      });
      const d = await res.json();
      if (d?.code === 0 && d?.data) {
        setRate(d.data);
        setLimits({ min: d.data.from?.min, max: d.data.from?.max });
        setToAmount(String(d.data.to?.amount || ''));
        setError('');
      } else if (d?.msg) {
        setError(d.code === -1 ? 'Rate temporarily unavailable — try again shortly.' : d.msg);
        setRate(null); setToAmount('');
      }
    } catch {
      setError('Failed to fetch rate. Please try again.');
    } finally {
      setRateLoading(false);
    }
  }, [rateType]);

  useEffect(() => {
    if (!fromAmount || isNaN(parseFloat(fromAmount))) { setToAmount(''); setRate(null); return; }
    const t = setTimeout(() => fetchRate(fromCcy, toCcy, fromAmount), 500);
    return () => clearTimeout(t);
  }, [fromCcy, toCcy, fromAmount, rateType, fetchRate]);

  useEffect(() => {
    if (refreshTimer.current) clearInterval(refreshTimer.current);
    refreshTimer.current = setInterval(() => {
      if (fromAmount) { lastFetchRef.current = ''; fetchRate(fromCcy, toCcy, fromAmount); }
    }, RATE_REFRESH_MS);
    return () => clearInterval(refreshTimer.current);
  }, [fromCcy, toCcy, fromAmount, rateType, fetchRate]);

  const handleSwapCurrencies = () => {
    setFromCcy(toCcy); setToCcy(fromCcy); setFromNet(toNet); setToNet(fromNet);
    setFromAmount(toAmount); setToAmount('');
    setRate(null); lastFetchRef.current = '';
  };

  const handleContinue = () => {
    if (!fromAmount || isNaN(parseFloat(fromAmount))) return setError('Please enter an amount');
    if (limits?.min && parseFloat(fromAmount) < parseFloat(limits.min)) return setError(`Minimum: ${limits.min} ${fromCcy}`);
    if (limits?.max && parseFloat(fromAmount) > parseFloat(limits.max)) return setError(`Maximum: ${limits.max} ${fromCcy}`);
    if (!rate) return setError('Waiting for rate — please try again');
    setError(''); setStep(2);
  };

  const handleCreateOrder = async () => {
    if (!toAddress.trim()) return setError('Recipient address is required');
    setCreating(true); setError('');
    try {
      const res = await fetch('/.netlify/functions/createOrder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: fromCcy,
          to: toCcy,
          fromNetwork: fromNet || null,
          toNetwork: toNet || null,
          amount: parseFloat(fromAmount),
          rateType,
          address: toAddress.trim(),
          email: email.trim() || null,
          userId: user?.email || null,
          userAgent: navigator.userAgent,
          language: navigator.language,
          refSource: localStorage.getItem('swapx_ref') || 'direct',
        }),
      });
      const d = await res.json();
      if (d?.error) { setError(d.error); setCreating(false); return; }
      const orderData = {
        order_id: d.id,
        token: d.token,
        deposit_address: d.payinAddress,
        from_amount: d.expectedAmount,
        to_amount: d.receiveAmount,
        from_currency: fromCcy,
        to_currency: toCcy,
        expires_at: d.expiresAt,
        recipient_address: toAddress,
        rate_type: rateType,
        status: 'NEW',
      };
      setOrder({ ...orderData, payinAddress: d.payinAddress, fromAmount: d.expectedAmount, toAmount: d.receiveAmount, id: d.id });
      try { localStorage.removeItem(FORM_KEY); } catch {}
      setStep(3);
      onOrderCreated?.(orderData);
      // Reddit Ads: SwapStarted when a user initiates a crypto swap.
      trackSwapStarted({ value: parseFloat(d.expectedAmount), currency: fromCcy, itemCount: 1 });
      const userEmail = email.trim() || user?.email || null;
      if (userEmail) {
        sendOrderEmail({ to: userEmail, orderId: d.id, type: 'Swap', fromAmount: d.expectedAmount, fromCurrency: fromCcy, toAmount: d.receiveAmount, toCurrency: toCcy, status: 'PENDING', payAddress: d.payinAddress });
      }
    } catch {
      setError('Order creation failed. Please try again.');
      setCreating(false);
    }
  };

  // ── Step 3: Deposit instructions ────────────────────────────────────────────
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
            <CoinIcon legacyTicker={fromCcy?.toLowerCase()} ticker={fromCcy} logo={fromCoin?.logo} size={24} />
            <p className="text-xl font-space font-bold text-foreground">
              {formatAmount(order.fromAmount)} <span className="text-primary">{fromCcy}</span>
            </p>
          </div>
        </div>

        {/* QR + Address */}
        <div className="bg-secondary/50 rounded-xl p-4 border border-border space-y-3">
          <p className="text-xs text-muted-foreground font-medium">To this {fromCcy} deposit address</p>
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
          <div className="flex items-center gap-2 bg-secondary border border-border rounded-xl px-3 py-2.5">
            <p className="font-mono text-xs text-foreground break-all flex-1 leading-relaxed">{order.payinAddress}</p>
            <CopyButton value={order.payinAddress} />
          </div>
        </div>

        {/* You receive */}
        <div className="bg-secondary/40 rounded-xl p-3 border border-border flex items-center justify-between">
          <span className="text-xs text-muted-foreground">You will receive ≈</span>
          <div className="flex items-center gap-1.5">
            <CoinIcon legacyTicker={toCcy?.toLowerCase()} ticker={toCcy} logo={toCoin?.logo} size={16} />
            <span className="text-xs font-semibold text-primary">{formatAmount(order.toAmount)} {coinLabel(toCcy, toNet)}</span>
          </div>
        </div>

        {toAddress && <p className="text-xs text-muted-foreground text-center break-all">To your address: <span className="font-mono text-foreground">{toAddress}</span></p>}

        <p className="text-xs text-yellow-400 text-center">⚡ Your swap begins automatically after network confirmation.</p>

        <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <div className="flex justify-center"><span className="inline-flex items-center gap-2 bg-secondary/30 border border-border/60 rounded-full pl-1.5 pr-4 py-1.5 text-[13px] font-sans not-italic"><span className="flex items-center justify-center w-5 h-5 rounded-full border border-primary/30 bg-primary/10 shrink-0"><Zap className="w-3 h-3 text-primary fill-primary" /></span><span className="text-muted-foreground font-medium">Powered by</span><span className="text-primary font-semibold -ml-1">SwapX</span></span></div>
        </div>

        <Button variant="outline" onClick={() => { try { localStorage.removeItem(FORM_KEY); } catch {} setStep(1); setOrder(null); setFromAmount(''); setToAmount(''); setRate(null); lastFetchRef.current = ''; }} className="w-full">
          New Swap
        </Button>
      </div>
    );
  }

  // ── Step 2: Address entry ────────────────────────────────────────────────────
  if (step === 2) {
    return (
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-3">
        {/* Trade summary */}
        <div className="bg-secondary/40 rounded-2xl p-3 sm:p-4 border border-border flex items-center justify-between gap-2">
          <div className="text-center flex flex-col items-center gap-1 min-w-0 flex-1">
            <CoinIcon legacyTicker={fromCcy?.toLowerCase()} ticker={fromCcy} logo={fromCoin?.logo} size={24} />
            <p className="text-base sm:text-xl font-space font-bold text-foreground truncate w-full">{formatAmount(fromAmount)}</p>
            <p className="text-xs sm:text-sm text-muted-foreground">{coinLabel(fromCcy, fromNet)}</p>
          </div>
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <ArrowRight className="w-3.5 h-3.5 text-primary" />
          </div>
          <div className="text-center flex flex-col items-center gap-1 min-w-0 flex-1">
            <CoinIcon legacyTicker={toCcy?.toLowerCase()} ticker={toCcy} logo={toCoin?.logo} size={24} />
            <p className="text-base sm:text-xl font-space font-bold text-primary truncate w-full">{formatAmount(toAmount)}</p>
            <p className="text-xs sm:text-sm text-muted-foreground">{coinLabel(toCcy, toNet)}</p>
          </div>
        </div>

        {/* Rate type badge */}
        <div className="flex items-center justify-center">
          <span className={`text-xs px-3 py-1 rounded-full border font-medium ${rateType === 'fixed' ? 'bg-accent/10 border-accent/40 text-accent' : 'bg-primary/10 border-primary/40 text-primary'}`}>
            {rateType === 'fixed' ? '🔒 Fixed Rate' : '〜 Floating Rate'}
          </span>
        </div>

        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
            Recipient {coinLabel(toCcy, toNet)} Address <span className="text-destructive">*</span>
          </label>
          <input
            value={toAddress}
            onChange={e => setToAddress(e.target.value)}
            placeholder={`Your ${coinLabel(toCcy, toNet)} wallet address`}
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
          />
        </div>

        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
            Email <span className="text-muted-foreground/50">(optional — for status updates)</span>
          </label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="your@email.com"
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
          />
        </div>

        {error && (
          <div className="flex items-center gap-2 bg-destructive/10 border border-destructive/30 rounded-xl px-3 py-2.5">
            <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0" />
            <p className="text-sm text-destructive">{error}</p>
          </div>
        )}

        <div className="flex gap-3">
          <Button variant="outline" onClick={() => setStep(1)} className="flex-1 h-11">Back</Button>
          <Button onClick={handleCreateOrder} disabled={creating} className="flex-1 h-11 font-semibold glow-cyan">
            {creating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            {creating ? 'Creating...' : 'Create Swap'}
          </Button>
        </div>
        <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <div className="flex justify-center"><span className="inline-flex items-center gap-2 bg-secondary/30 border border-border/60 rounded-full pl-1.5 pr-4 py-1.5 text-[13px] font-sans not-italic"><span className="flex items-center justify-center w-5 h-5 rounded-full border border-primary/30 bg-primary/10 shrink-0"><Zap className="w-3 h-3 text-primary fill-primary" /></span><span className="text-muted-foreground font-medium">Powered by</span><span className="text-primary font-semibold -ml-1">SwapX</span></span></div>
        </div>
      </motion.div>
    );
  }

  // ── Step 1: Rate calculator ──────────────────────────────────────────────────
  return (
    <div className="space-y-3">
      {/* You Send */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border focus-within:border-primary/40 transition-colors">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs text-muted-foreground font-medium">You send</span>
          <div className="flex gap-1 bg-secondary/60 border border-border rounded-full p-0.5">
            {[{ id: 'fixed', label: 'Fixed' }, { id: 'float', label: 'Floating' }].map(({ id, label }) => (
              <button key={id} type="button" onClick={() => handleRateType(id)}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors ${rateType === id ? 'bg-primary/20 text-primary ring-1 ring-primary/50' : 'text-muted-foreground hover:text-foreground hover:bg-secondary'}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <CoinPicker coins={coins} value={`${fromCcy}:${fromNet}`} onChange={(code, coin) => { setFromCcy(code); setFromNet(coin?.network || ''); if (coin) setFromCoin(coin); lastFetchRef.current = ''; }} label="" />
        <input
          type="number"
          value={fromAmount}
          onChange={e => { setFromAmount(e.target.value); lastFetchRef.current = ''; }}
          placeholder="0.00"
          className="w-full bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40 mt-3"
        />
        {limits && (
          <p className="text-xs text-muted-foreground mt-1">
            Min: <span className="text-foreground/80">{limits.min}</span> — Max: <span className="text-foreground/80">{limits.max}</span> {fromCcy}
          </p>
        )}
      </div>

      {/* Swap direction button + Provider selector */}
      <div className="relative h-10" style={{ overflow: 'visible' }}>
        {/* Provider selector — anchored left, max half-width so it never overlaps the center button */}
        {provider && setProvider && (
          <div className="absolute left-0 top-1/2 -translate-y-1/2 max-w-[48%] pointer-events-none [&>*]:pointer-events-auto" style={{ zIndex: 1 }}>
            <ProviderSelector provider={provider} setProvider={setProvider} isUS={isUS} />
          </div>
        )}
        {/* Swap button — always dead-center of the widget, independent of provider selector */}
        <button
          type="button" onClick={handleSwapCurrencies} style={{ zIndex: 999 }}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-secondary border border-border hover:border-primary/50 hover:bg-primary/10 flex items-center justify-center transition-all group"
        >
          <ArrowUpDown className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
        </button>
      </div>

      {/* You Receive */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <p className="text-xs text-muted-foreground font-medium mb-1.5">You receive</p>
        <CoinPicker coins={coins} value={`${toCcy}:${toNet}`} onChange={(code, coin) => { setToCcy(code); setToNet(coin?.network || ''); if (coin) setToCoin(coin); lastFetchRef.current = ''; }} label="" />
        <div className="mt-3">
          {rateLoading
            ? <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
            : <p className={`text-2xl font-space font-semibold ${toAmount ? 'text-primary' : 'text-muted-foreground/40'}`}>{toAmount ? formatAmount(toAmount) : '0.00'}</p>
          }
        </div>
      </div>

      {/* Rate info row */}
      {toAmount && !rateLoading && rate && (
        <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
          <span>
            Rate: 1 {coinLabel(fromCcy, fromNet)} ≈ {rate.to?.rate ? formatAmount(1 / parseFloat(rate.to.rate)) : '—'} {coinLabel(toCcy, toNet)}
          </span>
          <span className={rateType === 'fixed' ? 'text-accent' : 'text-primary'}>
            {rateType === 'fixed' ? '🔒 Fixed' : '〜 Floating'}
          </span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 bg-destructive/10 border border-destructive/30 rounded-xl px-3 py-2.5">
          <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0" />
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      <Button
        onClick={handleContinue}
        disabled={!fromAmount || rateLoading || !rate}
        className="w-full h-12 text-base font-semibold glow-cyan"
      >
        Continue <ArrowRight className="ml-2 w-4 h-4" />
      </Button>

      <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <div className="flex justify-center"><span className="inline-flex items-center gap-2 bg-secondary/30 border border-border/60 rounded-full pl-1.5 pr-4 py-1.5 text-[13px] font-sans not-italic"><span className="flex items-center justify-center w-5 h-5 rounded-full border border-primary/30 bg-primary/10 shrink-0"><Zap className="w-3 h-3 text-primary fill-primary" /></span><span className="text-muted-foreground font-medium">Powered by</span><span className="text-primary font-semibold -ml-1">SwapX</span></span></div>
      </div>
    </div>
  );
}
