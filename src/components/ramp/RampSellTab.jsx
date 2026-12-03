import { useState, useEffect } from 'react';
import { ArrowRight, Loader2, AlertTriangle } from 'lucide-react';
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

function formatFiat(n, currency) {
  if (!n) return null;
  const sym = currency === 'ngn' ? '₦' : '₵';
  return `${sym}${parseFloat(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

export default function RampSellTab({ initialAmount, initialCoin, initialCurrency, initialQuote, autoAdvance, onBack }) {
  const [step, setStep] = useState(autoAdvance ? 2 : 1);
  const [country, setCountry] = useState(initialCurrency ? countryByCurrency(initialCurrency).code : 'NG');
  // Default to USDT on TRC20 (Tron) per the sell flow spec.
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
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [txn, setTxn] = useState(null);
  const [kycGate, setKycGate] = useState(false);
  const [kycSelectOpen, setKycSelectOpen] = useState(false);
  const [kycType, setKycType] = useState('personal');

  const { verified: kycVerified, refresh: refreshKyc } = useKycStatus();

  const fiatCurrency = countryByCode(country).currency;
  const { token, network } = parseRampAsset(coin);
  const coinObj = coinByCode(token);
  const fiatSymbol = fiatCurrency === 'ngn' ? '₦' : '₵';

  // Single shared live-quote service (Buy & Sell use the same hook). Every
  // quote comes straight from the Quidax Quote API — no caching, estimating,
  // or deriving from liquidity. Re-fetches on amount/currency/asset/network
  // change and auto-refreshes before a quote can expire.
  const { quote, loading: quoteLoading, error: quoteError, lowLiquidity, rate } = useRampQuote({
    amount: cryptoAmount, currency: fiatCurrency, coin, side: 'sell', initialQuote,
  });

  // Load the bank list when the details step opens.
  useEffect(() => {
    if (step !== 2) return;
    setBanksLoading(true); setBanks([]);
    fetch('/.netlify/functions/quidaxRamp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'banks', country }),
    })
      .then(res => { if (!res.ok) throw new Error(`banks failed: ${res.status}`); return res.json(); })
      .then(res => setBanks((res.data || res)?.data || []))
      .catch(() => setBanks([]))
      .finally(() => setBanksLoading(false));
  }, [country, step]);

  const handleBankChange = (val) => {
    const bank = banks.find(b => b.code === val);
    setBankCode(val); setBankName(bank?.name || '');
  };

  const handleContinue = () => {
    if (!cryptoAmount || parseFloat(cryptoAmount) <= 0) return setError('Enter a valid amount');
    setError(''); setStep(2);
  };

  // Creates the Quidax sell order. Only ever called AFTER successful KYC
  // (or once the user is already verified). Never reached without it.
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
        const realError = d?.error || (d?.detail ? JSON.stringify(d.detail) : 'Quidax request failed');
        console.error('[Quidax Sell] initiate-sell failed:', realError, d?.detail);
        return setError(realError);
      }
      setTxn(d); setStep(3);
    } catch (e) {
      console.error('[Quidax Sell] initiate-sell error:', e);
      setError(formatTransactionError(e));
    }
    finally { setCreating(false); }
  };

  // Sell Now → validate form, ensure KYC, then create the Quidax sell order.
  const handleSellNow = async () => {
    if (!firstName.trim() || !lastName.trim()) return setError('Enter the account holder name');
    if (!bankCode) return setError('Select your bank');
    if (!accountNumber.trim()) return setError('Enter your account number');
    if (!email.trim()) return setError('Email required');
    setError('');
    let verified = kycVerified;
    if (!verified) verified = await refreshKyc();
    if (verified) { runCreate(); return; }
    // Not verified → open the verification selection modal. No Quidax order is created yet.
    setKycSelectOpen(true);
  };

  // User chose a verification type → launch the matching Dojah widget.
  const handleSelectContinue = (type) => {
    setKycType(type);
    setKycSelectOpen(false);
    setKycGate(true);
  };

  const handleSelectCancel = () => {
    setKycSelectOpen(false);
    setError('Identity verification is required to continue. No deposit details were created.');
  };

  // KYC succeeded inside the gate → resume the sell flow with saved form data.
  const handleKycVerified = () => {
    setKycGate(false);
    refreshKyc();
    runCreate();
  };

  // KYC cancelled/failed → stop. No Quidax order is created.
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
          <p className="text- text-muted-foreground/70 text-center">1 {coinObj.symbol} = {fiatSymbol}{formatFiatNum(rate)} {fiatCurrency.toUpperCase()} · Rate from Quidax</p>
        )}
        {quote && quote.fee != null && (
          <p className="text- text-muted-foreground/70 text-center">Network fee: {formatFiat(quote.fee, fiatCurrency)} · Network: {networkLabel(network)}</p>
        )}

        <CountrySelect value={country} onChange={setCountry} />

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
          <input value={accountNumber} onChange={e => setAccountNumber(e.target.value)} placeholder="10-digit account number" maxLength={12}
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-accent/50 transition-colors text-foreground placeholder:text-muted-foreground" />
        </div>

        <p className="text-xs text-muted-foreground/80 text-center">
          Name must match the bank account. We'll generate your deposit address next.
        </p>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex gap-3">
          <Button variant="outline" onClick={() => onBack ? onBack() : setStep(1)} className="flex-1 h-11">Back</Button>
          <Button onClick={handleSellNow} disabled={creating || !email || !bankCode || !accountNumber || !firstName || !lastName}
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
            <span className="text- sm:text-xs font-medium text-foreground">Quidax Ramp</span>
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
        <p className="text-xs text-muted-foreground/80 text-center">Live Quidax rate · Network fee shown separately</p>
      )}
      {error && <p className="text-sm text-destructive text-center">{error}</p>}

      <Button onClick={handleContinue} disabled={!cryptoAmount || quoteLoading || lowLiquidity} className="w-full h-12 text-base font-semibold bg-accent hover:bg-accent/90 text-white">
        Continue <ArrowRight className="ml-2 w-4 h-4" />
      </Button>

      <p className="text-center text- text-muted-foreground">Powered by Quidax Ramp</p>
    </div>
  );
}
