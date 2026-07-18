import { useState, useEffect, useCallback } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { countryByCode, coinByCode, networksForCoin, networkLabel } from '@/config/rampConfig';
import CoinIcon from '@/components/us/CoinIcon';
import { CountrySelect, NetworkSelect, RampCoinPicker } from './RampSelectFields';
import RampTransactionStatus from './RampTransactionStatus';

function formatFiat(n, currency) {
  if (!n) return null;
  const sym = currency === 'ngn' ? '₦' : '₵';
  return `${sym}${parseFloat(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

export default function RampSellTab({ initialAmount, initialCoin, autoAdvance }) {
  const [step, setStep] = useState(autoAdvance ? 2 : 1);
  const [country, setCountry] = useState('NG');
  const [coin, setCoin] = useState(coinByCode(initialCoin).code === initialCoin ? initialCoin : 'usdt');
  const [network, setNetwork] = useState('bep20');
  const [cryptoAmount, setCryptoAmount] = useState(initialAmount || '');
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
  const fiatSymbol = fiatCurrency === 'ngn' ? '₦' : '₵';

  useEffect(() => {
    const nets = networksForCoin(coin);
    if (!nets.includes(network)) setNetwork(nets[0]);
  }, [coin]);

  // Load banks when country changes (deferred to step 2)
  useEffect(() => {
    if (step !== 2) return;
    setBanksLoading(true); setBanks([]); setBankCode(''); setBankName('');
    base44.functions.invoke('quidaxRamp', { action: 'banks', country })
      .then(res => setBanks(res.data?.data || []))
      .catch(() => setBanks([]))
      .finally(() => setBanksLoading(false));
  }, [country, step]);

  // Live quote (uses default country/network; updates when changed in step 2)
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

  // ── Step 2: provider-specific details ─────────────────────────────────────────
  if (step === 2) {
    return (
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
        {/* Summary */}
        <div className="bg-secondary/40 rounded-2xl p-3 sm:p-4 border border-border flex items-center justify-between gap-2">
          <div className="text-center flex flex-col items-center gap-1 min-w-0 flex-1">
            <CoinIcon symbol={coinObj.symbol} size={24} />
            <p className="text-base sm:text-xl font-space font-bold text-foreground truncate w-full">{cryptoAmount}</p>
            <p className="text-xs sm:text-sm text-muted-foreground">{coinObj.symbol}</p>
          </div>
          <ArrowRight className="w-4 h-4 text-accent flex-shrink-0" />
          <div className="text-center flex flex-col items-center gap-1 min-w-0 flex-1">
            <span className="text-lg sm:text-xl font-space font-semibold text-muted-foreground/60">{fiatSymbol}</span>
            <p className="text-base sm:text-xl font-space font-bold text-accent truncate w-full">{quote ? formatFiat(quote.to_amount, fiatCurrency) : '—'}</p>
            <p className="text-xs sm:text-sm text-muted-foreground">{fiatCurrency.toUpperCase()}</p>
          </div>
        </div>

        <CountrySelect value={country} onChange={setCountry} />
        <NetworkSelect value={network} onChange={setNetwork} coin={coin} />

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

        {error && <p className="text-sm text-destructive">{error}</p>}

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

  // ── Step 1: rate calculator ───────────────────────────────────────────────────
  return (
    <div className="space-y-3">
      {/* You Send */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border focus-within:border-primary/40 transition-colors">
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Send</p>
        <div className="flex items-center gap-2 min-w-0">
          <RampCoinPicker value={coin} onChange={setCoin} />
          <input type="number" value={cryptoAmount} onChange={e => setCryptoAmount(e.target.value)} placeholder="0.00" step="any"
            className="flex-1 min-w-0 bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40 text-right" />
          <span className="text-xs font-bold text-muted-foreground bg-secondary px-2 py-1 rounded-lg flex-shrink-0">{coinObj.symbol}</span>
        </div>
      </div>

      {/* Middle row: provider badge + arrow */}
      <div className="relative h-10" style={{ overflow: 'visible', zIndex: 10 }}>
        <div className="absolute left-0 top-1/2 -translate-y-1/2" style={{ zIndex: 11 }}>
          <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-secondary/60 border border-border">
            <span className="w-1.5 h-1.5 rounded-full bg-accent" />
            <span className="text-[10px] sm:text-xs font-medium text-foreground">Quidax Ramp</span>
          </div>
        </div>
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-xl bg-secondary border border-border flex items-center justify-center">
          <ArrowRight className="w-4 h-4 text-accent" />
        </div>
      </div>

      {/* You Receive */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Receive</p>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xl sm:text-2xl font-space font-semibold text-muted-foreground/60 flex-shrink-0">{fiatSymbol}</span>
          {quoteLoading
            ? <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
            : <p className={`text-2xl font-space font-semibold flex-1 min-w-0 ${quote ? 'text-accent' : 'text-muted-foreground/40'}`}>{quote ? formatFiat(quote.to_amount, fiatCurrency) : '0.00'}</p>}
          <span className="text-xs font-bold text-muted-foreground bg-secondary px-2 py-1 rounded-lg flex-shrink-0">{fiatCurrency.toUpperCase()}</span>
        </div>
      </div>

      {quote && !quoteLoading && (
        <p className="text-xs text-muted-foreground/80 text-center">Rate updated live · Fees included</p>
      )}
      {coin === 'usdc' && !quote && (
        <p className="text-xs text-amber-400 text-center">Live quote available for USDT only</p>
      )}
      {error && <p className="text-sm text-destructive text-center">{error}</p>}

      <Button onClick={handleContinue} disabled={!cryptoAmount || quoteLoading} className="w-full h-12 text-base font-semibold bg-accent hover:bg-accent/90 text-white">
        Continue <ArrowRight className="ml-2 w-4 h-4" />
      </Button>

      <p className="text-center text-[10px] text-muted-foreground">Powered by Quidax Ramp</p>
    </div>
  );
}