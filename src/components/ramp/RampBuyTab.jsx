import { useState, useEffect, useCallback } from 'react';
import { ArrowRight, Loader2, AlertCircle, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { countryByCode, coinByCode, networksForCoin } from '@/config/rampConfig';
import CoinIcon from '@/components/us/CoinIcon';
import { CountrySelect, StablecoinSelect, NetworkSelect } from './RampSelectFields';
import RampTransactionStatus from './RampTransactionStatus';

function formatCrypto(n) {
  if (!n) return '—';
  return parseFloat(n).toLocaleString('en-US', { maximumFractionDigits: 6 });
}

export default function RampBuyTab() {
  const [step, setStep] = useState(1);
  const [country, setCountry] = useState('NG');
  const [coin, setCoin] = useState('usdt');
  const [network, setNetwork] = useState('bep20');
  const [fiatAmount, setFiatAmount] = useState('');
  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [error, setError] = useState('');
  const [wallet, setWallet] = useState('');
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [creating, setCreating] = useState(false);
  const [txn, setTxn] = useState(null);

  const fiatCurrency = countryByCode(country).currency;
  const coinObj = coinByCode(coin);
  const fiatSymbol = fiatCurrency === 'ngn' ? '₦' : '₵';

  // Reset network when coin changes
  useEffect(() => {
    const nets = networksForCoin(coin);
    if (!nets.includes(network)) setNetwork(nets[0]);
  }, [coin]);

  // Load payment methods when country changes
  useEffect(() => {
    base44.functions.invoke('quidaxRamp', { action: 'payment-methods', currency: fiatCurrency, side: 'on_ramp' })
      .then(res => setPaymentMethods(res.data?.data || []))
      .catch(() => setPaymentMethods([]));
  }, [fiatCurrency]);

  // Live quote
  const fetchQuote = useCallback(async () => {
    if (!fiatAmount || parseFloat(fiatAmount) <= 0) { setQuote(null); return; }
    setQuoteLoading(true);
    try {
      const res = await base44.functions.invoke('quidaxRamp', {
        action: 'buy-quote', currency: fiatCurrency, token: coin, fiatAmount, network,
      });
      if (res.data?.data?.to_amount) setQuote(res.data.data);
      else setQuote(null);
    } catch { setQuote(null); }
    setQuoteLoading(false);
  }, [fiatAmount, fiatCurrency, coin, network]);

  useEffect(() => {
    const t = setTimeout(fetchQuote, 700);
    return () => clearTimeout(t);
  }, [fetchQuote]);

  const handleContinue = () => {
    if (!fiatAmount || parseFloat(fiatAmount) <= 0) return setError('Enter a valid amount');
    setError(''); setStep(2);
  };

  const handleCreate = async () => {
    if (!wallet.trim()) return setError('Wallet address required');
    if (!email.trim()) return setError('Email required');
    setError(''); setCreating(true);
    try {
      const res = await base44.functions.invoke('quidaxRamp', {
        action: 'initiate-buy',
        country, fiatCurrency, cryptoCurrency: coin, network,
        fiatAmount: parseFloat(fiatAmount),
        walletAddress: wallet.trim(),
        customer: { email: email.trim(), first_name: firstName.trim(), last_name: lastName.trim() },
        paymentMethod: paymentMethods[0]?.code,
      });
      const d = res.data;
      if (!d?.ok) return setError(d?.error || 'Failed to create transaction');
      setTxn(d); setStep(3);
    } catch (e) { setError(e.message || 'Something went wrong'); }
    finally { setCreating(false); }
  };

  const reset = () => { setStep(1); setTxn(null); setFiatAmount(''); setWallet(''); setQuote(null); setError(''); };

  // ── Step 3: status tracking ──────────────────────────────────────────────────
  if (step === 3 && txn) {
    return (
      <div className="space-y-4">
        <RampTransactionStatus reference={txn.reference} side="buy" initialData={txn} />
        <Button variant="outline" onClick={reset} className="w-full">New Transaction</Button>
      </div>
    );
  }

  // ── Step 2: recipient details ────────────────────────────────────────────────
  if (step === 2) {
    return (
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
        <div className="bg-secondary/40 rounded-2xl p-4 border border-border flex items-center justify-between gap-2">
          <div className="text-center flex-1">
            <p className="text-xs text-muted-foreground">You pay</p>
            <p className="text-lg font-space font-bold text-foreground">{fiatSymbol}{parseFloat(fiatAmount).toLocaleString('en-US')}</p>
            <p className="text-xs text-muted-foreground">{fiatCurrency.toUpperCase()}</p>
          </div>
          <ArrowRight className="w-4 h-4 text-primary flex-shrink-0" />
          <div className="text-center flex-1">
            <CoinIcon symbol={coinObj.symbol} size={20} />
            <p className="text-lg font-space font-bold text-primary">{quote ? formatCrypto(quote.to_amount) : '—'}</p>
            <p className="text-xs text-muted-foreground">{coinObj.symbol}</p>
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Your {coinObj.symbol} Wallet Address *</label>
          <input value={wallet} onChange={e => setWallet(e.target.value)} placeholder={`${coinObj.symbol} address (${network})`}
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">First Name</label>
            <input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="John"
              className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground" />
          </div>
          <div>
            <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Last Name</label>
            <input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Doe"
              className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground" />
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Email *</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@email.com"
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground" />
        </div>
        {error && <p className="text-sm text-destructive flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" /> {error}</p>}
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => setStep(1)} className="flex-1 h-11">Back</Button>
          <Button onClick={handleCreate} disabled={creating || !wallet || !email} className="flex-1 h-11 font-semibold glow-cyan">
            {creating && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            {creating ? 'Creating…' : 'Buy Now'}
          </Button>
        </div>
      </motion.div>
    );
  }

  // ── Step 1: configuration + quote ────────────────────────────────────────────
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 bg-green-400/10 border border-green-400/20 rounded-xl px-3 py-2.5">
        <ArrowRight className="w-3.5 h-3.5 text-green-400 flex-shrink-0" />
        <p className="text-xs text-muted-foreground">Buy stablecoins with <span className="text-green-400 font-semibold">{fiatCurrency.toUpperCase()}</span> via bank transfer</p>
      </div>

      <CountrySelect value={country} onChange={setCountry} />

      <div className="grid grid-cols-2 gap-3">
        <StablecoinSelect value={coin} onChange={setCoin} />
        <NetworkSelect value={network} onChange={setNetwork} coin={coin} />
      </div>

      {/* Payment methods */}
      <div>
        <label className="text-xs font-semibold text-foreground/65 mb-1.5 block">Payment Method</label>
        {paymentMethods.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {paymentMethods.map(pm => (
              <span key={pm.public_id || pm.code} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-secondary border border-border text-xs font-medium text-foreground">
                <CreditCard className="w-3 h-3 text-primary" /> {pm.title || pm.code}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground/60">Loading payment methods…</p>
        )}
      </div>

      {/* Fiat amount */}
      <div>
        <label className="text-xs font-semibold text-foreground/65 mb-1.5 block">Amount</label>
        <div className="flex items-center bg-secondary border border-border rounded-xl px-4 py-3 gap-2 focus-within:border-primary/50 transition-colors">
          <span className="text-muted-foreground text-sm font-semibold">{fiatSymbol}</span>
          <input type="number" value={fiatAmount} onChange={e => setFiatAmount(e.target.value)} placeholder="10,000" min="1"
            className="flex-1 bg-transparent outline-none text-lg font-space font-semibold text-foreground placeholder:text-muted-foreground/40" />
          <span className="text-xs text-muted-foreground font-semibold">{fiatCurrency.toUpperCase()}</span>
        </div>
      </div>

      {/* Live quote */}
      <div className="bg-secondary/50 border border-border rounded-xl p-3 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground">You receive ≈</p>
          {quoteLoading
            ? <Loader2 className="w-4 h-4 animate-spin text-muted-foreground mt-1" />
            : quote
            ? <p className="text-base font-space font-bold text-primary">{formatCrypto(quote.to_amount)} {coinObj.symbol}</p>
            : <p className="text-sm text-muted-foreground/40">—</p>}
        </div>
        {quote?.fee && (
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Fee</p>
            <p className="text-xs font-medium text-foreground">{quote.fee} {coinObj.symbol}</p>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-destructive text-center">{error}</p>}

      <Button onClick={handleContinue} disabled={!fiatAmount || quoteLoading} className="w-full h-12 text-base font-semibold glow-cyan">
        Continue <ArrowRight className="ml-2 w-4 h-4" />
      </Button>
    </div>
  );
}