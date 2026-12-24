import { useState, useEffect, useRef } from 'react';
import { ArrowRight, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { countryByCode, countryByCurrency, coinByCode, networkLabel, rampStablecoinAssets, parseRampAsset } from '@/config/rampConfig';
import CoinIcon from '@/components/us/CoinIcon';
import CoinPicker from '@/components/swap/CoinPicker';
import { CountrySelect } from './RampSelectFields';
import RampSellStatus from './RampSellStatus';
import RampKycGate from './RampKycGate';
import VerificationTypeModal from '@/components/kyc/VerificationTypeModal';
import { useKycStatus } from '@/hooks/useKycStatus';
import { formatTransactionError } from '@/lib/quoteErrors';
import { useRampQuote, formatFiat as formatFiatNum } from '@/hooks/useRampQuote';
import { sendOrderEmail } from '@/lib/orderEmail';
import { useAuth } from '@/lib/AuthContext';
import TermsGateModal from '@/components/TermsGateModal';

function formatFiat(n, currency) {
  if (!n) return null;
  const sym = currency === 'ngn' ? '₦' : '₵';
  return `${sym}${parseFloat(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

export default function RampSellTab({ initialAmount, initialCoin, initialCurrency, initialQuote, autoAdvance, onBack }) {
  const [step, setStep] = useState(autoAdvance ? 2 : 1);
  const [country, setCountry] = useState(initialCurrency ? countryByCurrency(initialCurrency).code : 'NG');
  const [coin, setCoin] = useState(initialCoin && parseRampAsset(initialCoin).network ? initialCoin : 'usdttrc20');
  const [cryptoAmount, setCryptoAmount] = useState(initialAmount || '');
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [banks, setBanks] = useState([]);
  const [banksLoading, setBanksLoading] = useState(false);
  const [bankCode, setBankCode] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [nameStatus, setNameStatus] = useState('idle');
  const [nameError, setNameError] = useState('');
  const nameCacheRef = useRef(new Map());
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [txn, setTxn] = useState(null);
  const [kycGate, setKycGate] = useState(false);
  const [kycSelectOpen, setKycSelectOpen] = useState(false);
  const [kycType, setKycType] = useState('personal');
  const [showTerms, setShowTerms] = useState(false);

  const { verified: kycVerified, refresh: refreshKyc } = useKycStatus();
  const { user } = useAuth();

  const fiatCurrency = countryByCode(country).currency;
  const { token, network } = parseRampAsset(coin);
  const coinObj = coinByCode(token);
  const fiatSymbol = fiatCurrency === 'ngn' ? '₦' : '₵';

  const { quote, loading: quoteLoading, error: quoteError, lowLiquidity, rate } = useRampQuote({
    amount: cryptoAmount, currency: fiatCurrency, coin, side: 'sell', initialQuote,
  });

  useEffect(() => {
    if (step !== 2) return;
    setBanksLoading(true); setBanks([]);
    fetch('/.netlify/functions/quidaxRamp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'banks', country }),
    })
      .then(res => { if (!res.ok) throw new Error(`banks failed: ${res.status}`); return res.json(); })
      .then(res => setBanks(res.data || []))
      .catch(() => setBanks([]))
      .finally(() => setBanksLoading(false));
  }, [country, step]);

  const handleBankChange = (val) => {
    const bank = banks.find(b => b.code === val);
    setBankCode(val); setBankName(bank?.name || '');
    setAccountName(''); setNameStatus('idle'); setNameError('');
  };

  const handleCountryChange = (val) => {
    setCountry(val);
    setBankCode(''); setBankName('');
    setAccountName(''); setNameStatus('idle'); setNameError('');
  };

  const isGhanaMomo = country === 'GH' && /MTN|VODAFONE|TELECEL|TIGO|AIRTEL/i.test(bankName || '');

  useEffect(() => {
    if (step !== 2 || (country !== 'NG' && country !== 'GH')) return;
    const digits = accountNumber.replace(/\D/g, '');
    const ready = country === 'NG'
      ? digits.length === 10
      : isGhanaMomo
        ? (digits.length === 10 || (digits.length === 12 && digits.startsWith('233')))
        : digits.length >= 10;
    if (!bankCode || !ready) {
      setAccountName(''); setNameStatus('idle'); setNameError('');
      return;
    }
    const cacheKey = `${bankCode}:${digits}`;
    const cached = nameCacheRef.current.get(cacheKey);
    if (cached) {
      setAccountName(cached.accountName || '');
      setNameStatus(cached.ok ? 'ok' : 'error');
      setNameError(cached.ok ? '' : (cached.error || ''));
      return;
    }
    let cancelled = false;
    setNameStatus('checking'); setAccountName(''); setNameError('');
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/.netlify/functions/quidaxRamp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'verify-bank', country, bankCode, bankName, accountNumber: digits }),
        });
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        const result = data?.ok && data?.accountName
          ? { ok: true, accountName: data.accountName }
          : { ok: false, error: data?.error || 'Could not confirm this account name. Check the bank and account number.' };
        nameCacheRef.current.set(cacheKey, result);
        setAccountName(result.accountName || '');
        setNameStatus(result.ok ? 'ok' : 'error');
        setNameError(result.ok ? '' : result.error);
      } catch {
        if (cancelled) return;
        setNameStatus('error');
        setNameError('Could not confirm this account name right now.');
      }
    }, country === 'GH' && !isGhanaMomo ? 1200 : 700);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [step, country, bankCode, bankName, accountNumber, isGhanaMomo]);

  const resolvedTokens = accountName.toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean);
  const typedTokens = [firstName, lastName].map(s => s.trim().toLowerCase()).filter(Boolean);
  const nameMismatch = nameStatus === 'ok' && typedTokens.length === 2 && resolvedTokens.length > 0 &&
    !typedTokens.every(t => resolvedTokens.some(r => r === t || r.startsWith(t) || t.startsWith(r)));

  const handleContinue = () => {
    if (!cryptoAmount || parseFloat(cryptoAmount) <= 0) return setError('Enter a valid amount');
    setError(''); setStep(2);
  };

  const runCreate = async () => {
    setError(''); setCreating(true);
    const payload = {
      action: 'initiate-sell',
      country, fiatCurrency, cryptoCurrency: token, network,
      cryptoAmount: parseFloat(cryptoAmount),
      bankCode, accountNumber: accountNumber.trim(), bankName,
      customer: { email: email.trim(), first_name: firstName.trim(), last_name: lastName.trim() },
    };
    console.log('[Quidax Sell] → initiate-sell request:', payload);
    try {
      const response = await fetch('/.netlify/functions/quidaxRamp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error(`initiate-sell failed: ${response.status}`);
      const res = await response.json();
      console.log('[Quidax Sell] ← initiate-sell response:', res?.data || res);
      const d = res.data || res;
      if (!d?.ok) {
        const realError = d?.error || (d?.detail ? JSON.stringify(d.detail) : 'Request failed');
        console.error('[Quidax Sell] initiate-sell failed:', realError, d?.detail);
        return setError(realError);
      }
      setTxn(d); setStep(3);
      if (email.trim()) {
        sendOrderEmail({
          to: email.trim(),
          orderId: d.merchantReference || d.reference || d.id || 'SELL',
          type: 'Sell',
          fromAmount: cryptoAmount,
          fromCurrency: token.toUpperCase(),
          toAmount: quote?.to_amount,
          toCurrency: fiatCurrency.toUpperCase(),
          status: 'PENDING',
          payAddress: d.depositAddress || d.deposit_address || d.address || d.pay_address || '',
        });
      }
    } catch (e) {
      console.error('[Quidax Sell] initiate-sell error:', e);
      setError(formatTransactionError(e));
    }
    finally { setCreating(false); }
  };

  // After Terms (or if logged in / already agreed) → Verify check.
  const proceedToVerify = async () => {
    setError('');
    let verified = kycVerified;
    if (!verified) verified = await refreshKyc();
    if (verified) { runCreate(); return; }
    setKycSelectOpen(true);
  };

  const handleSellNow = async () => {
    if (!firstName.trim() || !lastName.trim()) return setError('Enter the account holder name');
    if (!bankCode) return setError('Select your bank');
    if (!accountNumber.trim()) return setError('Enter your account number');
    if (country === 'NG' && accountNumber.replace(/\D/g, '').length !== 10) return setError('Enter your 10-digit account number');
    if (country === 'GH' && isGhanaMomo && ![10, 12].includes(accountNumber.replace(/\D/g, '').length)) return setError('Enter your 10-digit mobile money number');
    if (country === 'GH' && !isGhanaMomo && accountNumber.replace(/\D/g, '').length < 10) return setError('Enter your full account number');
    if (nameStatus === 'checking') return setError('Wait for the account name check to finish');
    if (!email.trim()) return setError('Email required');
    // Guest: Terms popup first, then Verify. Logged-in ticked at Sign Up.
    if (!user && sessionStorage.getItem('swapx_terms_guest') !== '1') {
      setShowTerms(true);
      return;
    }
    proceedToVerify();
  };

  const handleSelectContinue = (type) => {
    setKycType(type);
    setKycSelectOpen(false);
    setKycGate(true);
  };

  const handleSelectCancel = () => {
    setKycSelectOpen(false);
    setError('Identity verification is required to continue. No deposit details were created.');
  };

  const handleKycVerified = () => {
    setKycGate(false);
    refreshKyc();
    runCreate();
  };

  const handleKycCancel = () => {
    setKycGate(false);
    setError('Identity verification is required to continue. No deposit details were created.');
  };

  const reset = () => {
    if (onBack) { onBack(); return; }
    setStep(1); setTxn(null); setCryptoAmount(''); setError('');
  };

  if (step === 3 && txn) {
    return <RampSellStatus reference={txn.merchantReference || txn.reference} country={country} initialData={txn} onNew={reset} />;
  }

  if (step === 2) {
    if (kycGate) {
      return (
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
          <div className="glass rounded-2xl p-4 sm:p-6 border border-border">
            <RampKycGate
              actionLabel="sell order"
              verificationType={kycType}
              onVerified={handleKycVerified}
              onCancel={handleKycCancel}
            />
          </div>
          <Button variant="outline" onClick={() => { setKycGate(false); setStep(1); }} className="w-full h-11">Back</Button>
        </motion.div>
      );
    }
    return (
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
        {showTerms && (
          <TermsGateModal
            onClose={() => setShowTerms(false)}
            onAccept={() => {
              sessionStorage.setItem('swapx_terms_guest', '1');
              setShowTerms(false);
              proceedToVerify();
            }}
          />
        )}
        <VerificationTypeModal
          open={kycSelectOpen}
          onContinue={handleSelectContinue}
          onCancel={handleSelectCancel}
        />
        <div className="bg-secondary/40 rounded-2xl p-3 sm:p-4 border border-border flex items-center justify-between gap-2">
          <div className="text-center flex flex-col items-center gap-1 min-w-0 flex-1">
            <CoinIcon legacyTicker={coin} ticker={token} size={24} />
            <p className="text-base sm:text-xl font-space font-bold text-foreground truncate w-full">{cryptoAmount}</p>
            <p className="text-xs sm:text-sm text-muted-foreground">{coinObj.symbol} · {networkLabel(network)}</p>
          </div>
          <ArrowRight className="w-4 h-4 text-accent flex-shrink-0" />
          <div className="text-center flex flex-col items-center gap-1 min-w-0 flex-1">
            <span className="text-lg sm:text-xl font-space font-semibold text-muted-foreground/60">{fiatSymbol}</span>
            <p className="text-base sm:text-xl font-space font-bold text-accent truncate w-full">{quote ? formatFiat(quote.to_amount, fiatCurrency) : '—'}</p>
            <p className="text-xs sm:text-sm text-muted-foreground">{fiatCurrency.toUpperCase()}</p>
          </div>
        </div>
        {quote && rate != null && (
          <p className="text- text-muted-foreground/70 text-center">1 {coinObj.symbol} = {fiatSymbol}{formatFiatNum(rate)} {fiatCurrency.toUpperCase()} · Rate from SwapX v1.08</p>
        )}
        {quote && quote.fee != null && (
          <p className="text- text-muted-foreground/70 text-center">Network fee: {formatFiat(quote.fee, fiatCurrency)} · Network: {networkLabel(network)}</p>
        )}

        <CountrySelect value={country} onChange={handleCountryChange} />

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Account Holder First Name</label>
            <input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="John"
              className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-accent/50 transition-colors text-foreground placeholder:text-muted-foreground" />
          </div>
          <div>
            <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Account Holder Last Name</label>
            <input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Doe"
              className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-accent/50 transition-colors text-foreground placeholder:text-muted-foreground" />
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Email *</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@email.com"
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-accent/50 transition-colors text-foreground placeholder:text-muted-foreground" />
        </div>

        <div>
          <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Payout Bank *</label>
          {banksLoading ? (
            <div className="flex items-center gap-2 px-4 py-3 bg-secondary border border-border rounded-xl text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading banks…
            </div>
          ) : (
            <select value={bankCode} onChange={e => handleBankChange(e.target.value)}
              className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-accent/50 transition-colors text-foreground">
              <option value="">Select your bank</option>
              {banks.map(b => <option key={b.public_id || b.code} value={b.code}>{b.name}</option>)}
            </select>
          )}
        </div>
        <div>
          <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Account Number *</label>
          <input value={accountNumber} onChange={e => setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 16))} inputMode="numeric"
            placeholder={country === 'NG' ? '10-digit account number' : isGhanaMomo ? '10-digit mobile money number' : 'Full account number'} maxLength={16}
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-accent/50 transition-colors text-foreground placeholder:text-muted-foreground" />
        </div>

        {nameStatus === 'checking' && (
          <div className="flex items-center gap-2 px-4 py-3 bg-secondary/60 border border-border rounded-xl text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" /> Checking account name…
          </div>
        )}
        {nameStatus === 'ok' && accountName && (
          <div className="px-4 py-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span className="break-words">{accountName.toUpperCase()}</span>
            </p>
            {nameMismatch && (
              <p className="flex items-start gap-1.5 text-xs text-amber-400 mt-1.5">
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                <span>This does not match the first and last name above. Fix the name to match the bank account.</span>
              </p>
            )}
          </div>
        )}
        {nameStatus === 'error' && (
          <div className="flex items-start gap-2 px-4 py-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-sm text-amber-400">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{nameError || 'Could not confirm this account name. Check the bank/provider and account number.'}</span>
          </div>
        )}

        <p className="text-xs text-muted-foreground/80 text-center">
          Name must match the bank account. We'll generate your deposit address next.
        </p>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex gap-3">
          <Button variant="outline" onClick={() => onBack ? onBack() : setStep(1)} className="flex-1 h-11">Back</Button>
          <Button onClick={handleSellNow} disabled={creating || nameStatus === 'checking' || !email || !bankCode || !accountNumber || !firstName || !lastName}
            className="flex-1 h-11 font-semibold bg-accent hover:bg-accent/90 text-white">
            {creating && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            {creating ? 'Creating…' : 'Continue'}
          </Button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border focus-within:border-accent/40 transition-colors">
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Send</p>
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex-shrink-0">
            <CoinPicker coins={rampStablecoinAssets()} value={coin} onChange={setCoin} />
          </div>
          <input type="number" value={cryptoAmount} onChange={e => setCryptoAmount(e.target.value)} placeholder="0.00" step="any"
            className="flex-1 min-w-0 bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40 text-right" />
          <span className="text-xs font-bold text-muted-foreground bg-secondary px-2 py-1 rounded-lg flex-shrink-0">{coinObj.symbol}</span>
        </div>
      </div>

      <div className="relative h-10" style={{ overflow: 'visible', zIndex: 10 }}>
        <div className="absolute left-0 top-1/2 -translate-y-1/2" style={{ zIndex: 11 }}>
          <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-secondary/60 border border-border">
            <span className="w-1.5 h-1.5 rounded-full bg-accent" />
            <span className="text- sm:text-xs font-medium text-foreground">SwapX v1.08</span>
          </div>
        </div>
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-xl bg-secondary border border-border flex items-center justify-center">
          <ArrowRight className="w-4 h-4 text-accent" />
        </div>
      </div>

      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Receive</p>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xl sm:text-2xl font-space font-semibold text-muted-foreground/60 flex-shrink-0">{fiatSymbol}</span>
          {quoteLoading
            ? <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
            : <p className={`text-2xl font-space font-semibold flex-1 min-w-0 ${quote ? 'text-accent' : 'text-muted-foreground/40'}`}>{quote ? formatFiat(quote.to_amount, fiatCurrency) : '0.00'}</p>}
          <span className="text-xs font-bold text-muted-foreground bg-secondary px-2 py-1 rounded-lg flex-shrink-0">{fiatCurrency.toUpperCase()}</span>
        </div>
        {quote && rate != null && (
          <p className="text- text-muted-foreground/70 mt-1">1 {coinObj.symbol} = {fiatSymbol}{formatFiatNum(rate)} {fiatCurrency.toUpperCase()}</p>
        )}
        {quote && quote.fee != null && (
          <p className="text- text-muted-foreground/70 mt-0.5">Network fee: {formatFiat(quote.fee, fiatCurrency)}</p>
        )}
        {lowLiquidity && (
          <p className="text-xs text-amber-400 mt-1 flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
            <span>{quoteError || 'Insufficient liquidity for this amount. Try another network or amount.'}</span>
          </p>
        )}
      </div>

      {quote && !quoteLoading && (
        <p className="text-xs text-muted-foreground/80 text-center">Live rate · Network fee shown separately</p>
      )}
      {error && <p className="text-sm text-destructive text-center">{error}</p>}

      <Button onClick={handleContinue} disabled={!cryptoAmount || quoteLoading || lowLiquidity || !!quoteError || !quote} className="w-full h-12 text-base font-semibold bg-accent hover:bg-accent/90 text-white">
        Continue <ArrowRight className="ml-2 w-4 h-4" />
      </Button>

               <PoweredBySwapX />
    </div>
  );
}