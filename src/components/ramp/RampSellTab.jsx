import { useState, useEffect, useCallback } from 'react';
import { ArrowRight, Loader2, AlertCircle, Landmark } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { countryByCode, coinByCode, networksForCoin } from '@/config/rampConfig';
import CoinIcon from '@/components/us/CoinIcon';
import { CountrySelect, StablecoinSelect, NetworkSelect } from './RampSelectFields';
import RampTransactionStatus from './RampTransactionStatus';

function formatFiat(n, currency) {
  if (!n) return '—';
  const sym = currency === 'ngn' ? '₦' : '₵';
  return `${sym}${parseFloat(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

export default function RampSellTab() {
  const [step, setStep] = useState(1);
  const [country, setCountry] = useState('NG');
  const [coin, setCoin] = useState('usdt');
  const [network, setNetwork] = useState('bep20');
  const [cryptoAmount, setCryptoAmount] = useState('');
  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [banks, setBanks] = useState([]);
  const [banksLoading, setBanksLoading] = useState(false);
  const [bankCode, setBankCode] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [txn, setTxn] = useState(null);

  const fiatCurrency = countryByCode(country).currency;
  const coinObj = coinByCode(coin);

  useEffect(() => {
    const nets = networksForCoin(coin);
    if (!nets.includes(network)) setNetwork(nets[0]);
  }, [coin]);

  // Load banks when country changes
  useEffect(() => {
    setBanksLoading(true); setBanks([]); setBankCode(''); setBankName('');
    base44.functions.invoke('quidaxRamp', { action: 'banks', country })
      .then(res => setBanks(res.data?.data || []))
      .catch(() => setBanks([]))
      .finally(() => setBanksLoading(false));
  }, [country]);

  // Live quote (sell quotes only support USDT)
  const fetchQuote = useCallback(async () => {
    if (!cryptoAmount || parseFloat(cryptoAmount) <= 0) { setQuote(null); return; }
    setQuoteLoading(true);
    try {
      const res = await base44.functions.invoke('quidaxRamp', {
        action: 'sell-quote', token: coin, currency: fiatCurrency, tokenAmount: cryptoAmount, network,
      });
      if (res.data?.data?.to_amount) setQuote(res.data.data);
      else setQuote(null);
    } catch { setQuote(null); }
    setQuoteLoading(false);
  }, [cryptoAmount, coin, fiatCurrency, network]);

  useEffect(() => {
    const t = setTimeout(fetchQuote, 700);
    return () => clearTimeout(t);
  }, [fetchQuote]);

  const handleBankChange = (val) => {
    const bank = banks.find(b => b.code === val);
    setBankCode(val); setBankName(bank?.name || '');
  };

  const handleContinue = () => {
    if (!cryptoAmount || parseFloat(cryptoAmount) <= 0) return setError('Enter a valid amount');
    setError(''); setStep(2);
  };

  const handleCreate = async () => {
    if (!bankCode) return setError('Select your bank');
    if (!accountNumber.trim()) return setError('Enter your account number');
    if (!email.trim()) return setError('Email required');
    setError(''); setCreating(true);
    try {
      const res = await base44.functions.invoke('quidaxRamp', {
        action: 'initiate-sell',
        country, fiatCurrency, cryptoCurrency: coin, network,
        cryptoAmount: parseFloat(cryptoAmount),
        bankCode, accountNumber: accountNumber.trim(), bankName,
        customer: { email: email.trim(), first_name: firstName.trim(), last_name: lastName.trim() },
      });
      const d = res.data;
      if (!d?.ok) return setError(d?.error || 'Failed to create transaction');
      setTxn(d); setStep(3);
    } catch (e) { setError(e.message || 'Something went wrong'); }
    finally { setCreating(false); }
  };

  const reset = () => { setStep(1); setTxn(null); setCryptoAmount(''); setBankCode(''); setAccountNumber(''); setQuote(null); setError(''); };

  // ── Step 3: status tracking ──────────────────────────────────────────────────
  if (step === 3 && txn) {
    return (
      <div className="space-y-4">
        <RampTransactionStatus reference={txn.reference} side="sell" initialData={txn} />
        <Button variant="outline" onClick={reset} className="w-full">New Transaction</Button>
      </div>
    );
  }

  // ── Step 2: bank + customer details ───────────────────────────────────────────
  if (step === 2) {
    return (
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
        <div className="bg-secondary/40 rounded-2xl p-4 border border-border flex items-center justify-between gap-2">
          <div className="text-center flex-1">
            <CoinIcon symbol={coinObj.symbol} size={20} />
            <p className="text-lg font-space font-bold text-foreground">{cryptoAmount}</p>
            <p className="text-xs text-muted-foreground">{coinObj.symbol}</p>
          </div>
          <ArrowRight className="w-4 h-4 text-accent flex-shrink-0" />
          <div className="text-center flex-1">
            <p className="text-xs text-muted-foreground">You receive</p>
            <p className="text-lg font-space font-bold text-accent">{quote ? formatFiat(quote.to_amount, fiatCurrency) : '—'}</p>
            <p className="text-xs text-muted-foreground">{fiatCurrency.toUpperCase()}</p>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Select Bank</label>
          {banksLoading ? (
            <div className="flex items-center gap-2 px-4 py-3 bg-secondary border border-border rounded-xl text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading banks…
            </div>
          ) : (
            <select value={bankCode} onChange={e => handleBankChange(e.target.value)}
              className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground">
              <option value="">Select your bank</option>
              {banks.map(b => <option key={b.public_id || b.code} value={b.code}>{b.name}</option>)}
            </select>
          )}
        </div>

        <div>
          <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Account Number *</label>
          <input value={accountNumber} onChange={e => setAccountNumber(e.target.value)} placeholder="10-digit account number" maxLength={12}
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
          <Button onClick={handleCreate} disabled={creating || !bankCode || !accountNumber || !email}
            className="flex-1 h-11 font-semibold bg-accent hover:bg-accent/90 text-white">
            {creating && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            {creating ? 'Creating…' : 'Sell Now'}
          </Button>
        </div>
      </motion.div>
    );
  }

  // ── Step 1: configuration + quote ────────────────────────────────────────────
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 bg-accent/10 border border-accent/20 rounded-xl px-3 py-2.5">
        <Landmark className="w-3.5 h-3.5 text-accent flex-shrink-0" />
        <p className="text-xs text-muted-foreground">Sell stablecoins and receive <span className="text-accent font-semibold">{fiatCurrency.toUpperCase()}</span> to your bank account</p>
      </div>

      <CountrySelect value={country} onChange={setCountry} />

      <div className="grid grid-cols-2 gap-3">
        <StablecoinSelect value={coin} onChange={setCoin} />
        <NetworkSelect value={network} onChange={setNetwork} coin={coin} />
      </div>

      {/* Crypto amount */}
      <div>
        <label className="text-xs font-semibold text-foreground/65 mb-1.5 block">Amount to Sell</label>
        <div className="flex items-center bg-secondary border border-border rounded-xl px-4 py-3 gap-2 focus-within:border-primary/50 transition-colors">
          <input type="number" value={cryptoAmount} onChange={e => setCryptoAmount(e.target.value)} placeholder="0.00" min="0" step="any"
            className="flex-1 bg-transparent outline-none text-lg font-space font-semibold text-foreground placeholder:text-muted-foreground/40" />
          <span className="text-xs text-muted-foreground font-semibold">{coinObj.symbol}</span>
        </div>
      </div>

      {/* Live quote */}
      <div className="bg-secondary/50 border border-border rounded-xl p-3 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground">You receive ≈</p>
          {quoteLoading
            ? <Loader2 className="w-4 h-4 animate-spin text-muted-foreground mt-1" />
            : quote
            ? <p className="text-base font-space font-bold text-accent">{formatFiat(quote.to_amount, fiatCurrency)}</p>
            : <p className="text-sm text-muted-foreground/40">—</p>}
        </div>
        {quote?.fee && (
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Fee</p>
            <p className="text-xs font-medium text-foreground">{formatFiat(quote.fee, fiatCurrency)}</p>
          </div>
        )}
      </div>
      {coin === 'usdc' && (
        <p className="text-xs text-amber-400 text-center">Live quote available for USDT only. Final rate determined at initiation.</p>
      )}

      {error && <p className="text-sm text-destructive text-center">{error}</p>}

      <Button onClick={handleContinue} disabled={!cryptoAmount || quoteLoading} className="w-full h-12 text-base font-semibold bg-accent hover:bg-accent/90 text-white">
        Continue <ArrowRight className="ml-2 w-4 h-4" />
      </Button>
    </div>
  );
}