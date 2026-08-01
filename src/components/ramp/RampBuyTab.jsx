import { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowRight, Loader2, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { countryByCode, countryByCurrency, coinByCode, networkLabel, rampStablecoinAssets, parseRampAsset } from '@/config/rampConfig';
import CoinIcon from '@/components/us/CoinIcon';
import CoinPicker from '@/components/swap/CoinPicker';
import { CountrySelect } from './RampSelectFields';
import RampTransactionStatus from './RampTransactionStatus';
import RampKycGate from './RampKycGate';
import VerificationTypeModal from '@/components/kyc/VerificationTypeModal';
import { useKycStatus } from '@/hooks/useKycStatus';
import { formatQuoteError, formatTransactionError } from '@/lib/quoteErrors';

function formatCrypto(n) {
  if (!n) return null;
  return parseFloat(n).toLocaleString('en-US', { maximumFractionDigits: 6 });
}

export default function RampBuyTab({ initialAmount, initialCoin, initialCurrency, initialQuote, autoAdvance, onBack }) {
  const [step, setStep] = useState(autoAdvance ? 2 : 1);
  const [country, setCountry] = useState(initialCurrency ? countryByCurrency(initialCurrency).code : 'NG');
  const [coin, setCoin] = useState(initialCoin && parseRampAsset(initialCoin).network ? initialCoin : 'usdtbep20');
  const [fiatAmount, setFiatAmount] = useState(initialAmount || '');
  const [quote, setQuote] = useState(initialQuote || null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [wallet, setWallet] = useState('');
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState('');
  const [quoteError, setQuoteError] = useState('');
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

  const fetchQuote = useCallback(async () => {
    if (!fiatAmount || parseFloat(fiatAmount) <= 0) { setQuote(null); setQuoteError(''); return; }
    setQuoteLoading(true);
    setQuoteError('');
    try {
      const res = await base44.functions.invoke('quidaxRamp', {
        action: 'buy-quote', currency: fiatCurrency, token, fiatAmount, network,
      });
      // Dev-only: log the raw Quidax quote so rate/fee/amount/network can be
      // compared against the UI. (The backend also logs the full HTTP response.)
      console.log('[Quidax Buy] raw buy-quote response:', { network, token, fiatAmount, raw: res.data });
      if (res.data?.data?.to_amount) setQuote(res.data.data);
      else { setQuote(null); setQuoteError(formatQuoteError({ response: { data: res.data } })); }
    } catch (e) { setQuote(null); setQuoteError(formatQuoteError(e)); }
    setQuoteLoading(false);
  }, [fiatAmount, fiatCurrency, token, network]);

  // No valid live quote for the current amount/network — never let the user
  // proceed on a stale or estimated price.
  const lowLiquidity = !!fiatAmount && parseFloat(fiatAmount) > 0 && !quoteLoading && (!quote || !!quoteError);

  const skipInitialFetch = useRef(!!initialQuote);
  useEffect(() => {
    if (skipInitialFetch.current) { skipInitialFetch.current = false; return; }
    const t = setTimeout(fetchQuote, 700);
    return () => clearTimeout(t);
  }, [fetchQuote]);

  const handleContinue = () => {
    if (!fiatAmount || parseFloat(fiatAmount) <= 0) return setError('Enter a valid amount');
    setError(''); setStep(2);
  };

  // Creates the Quidax buy order. Only ever called AFTER successful KYC
  // (or once the user is already verified). Never reached without it.
  const runCreate = async () => {
    setError(''); setCreating(true);
    const payload = {
      action: 'initiate-buy',
      country, fiatCurrency, cryptoCurrency: token, network,
      fiatAmount: parseFloat(fiatAmount),
      walletAddress: wallet.trim(),
      customer: { email: email.trim(), first_name: firstName.trim(), last_name: lastName.trim() },
    };
    console.log('[Quidax Buy] → initiate-buy request:', payload);
    try {
      const res = await base44.functions.invoke('quidaxRamp', payload);
      console.log('[Quidax Buy] ← initiate-buy response:', res?.data);
      const d = res.data;
      if (!d?.ok) {
        const realError = d?.error || (d?.detail ? JSON.stringify(d.detail) : 'Quidax request failed');
        console.error('[Quidax Buy] initiate-buy failed:', realError, d?.detail);
        return setError(realError);
      }
      setTxn(d); setStep(3);
    } catch (e) {
      console.error('[Quidax Buy] initiate-buy error:', e);
      setError(formatTransactionError(e));
    }
    finally { setCreating(false); }
  };

  // Buy Now → validate form, ensure KYC, then create the Quidax order.
  const handleBuyNow = async () => {
    if (!wallet.trim()) return setError('Wallet address required');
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
    setError('Identity verification is required to continue. No payment details were created.');
  };

  // KYC succeeded inside the gate → resume the buy flow with saved form data.
  const handleKycVerified = () => {
    setKycGate(false);
    refreshKyc();
    runCreate();
  };

  // KYC cancelled/failed → stop. No Quidax order is created.
  const handleKycCancel = () => {
    setKycGate(false);
    setError('Identity verification is required to continue. No payment details were created.');
  };

  const reset = () => {
    if (onBack) { onBack(); return; }
    setStep(1); setTxn(null); setFiatAmount(''); setWallet(''); setQuote(null); setError('');
  };

  if (step === 3 && txn) {
    return <RampTransactionStatus reference={txn.reference} side="buy" initialData={txn} onNew={reset} />;
  }

  if (step === 2) {
    if (kycGate) {
      return (
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
          <div className="glass rounded-2xl p-4 sm:p-6 border border-border">
            <RampKycGate
              actionLabel="buy order"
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
            <span className="text-lg sm:text-xl font-space font-semibold text-muted-foreground/60">{fiatSymbol}</span>
            <p className="text-base sm:text-xl font-space font-bold text-foreground truncate w-full">{parseFloat(fiatAmount).toLocaleString('en-US')}</p>
            <p className="text-xs sm:text-sm text-muted-foreground">{fiatCurrency.toUpperCase()}</p>
          </div>
          <ArrowRight className="w-4 h-4 text-primary flex-shrink-0" />
          <div className="text-center flex flex-col items-center gap-1 min-w-0 flex-1">
            <CoinIcon legacyTicker={coin} ticker={token} size={24} />
            <p className="text-base sm:text-xl font-space font-bold text-primary truncate w-full">{quote ? formatCrypto(quote.to_amount) : '—'}</p>
            <p className="text-xs sm:text-sm text-muted-foreground">{coinObj.symbol} · {networkLabel(network)}</p>
          </div>
        </div>
        {quote && quote.fee != null && (
          <p className="text-[11px] text-muted-foreground/70 text-center">Network fee: {formatCrypto(quote.fee)} {coinObj.symbol} · Rate from Quidax</p>
        )}

        <CountrySelect value={country} onChange={setCountry} />

        <div>
          <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Your {coinObj.symbol} Wallet Address *</label>
          <input value={wallet} onChange={e => setWallet(e.target.value)} placeholder={`${coinObj.symbol} address (${networkLabel(network)})`}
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
          <Button variant="outline" onClick={() => onBack ? onBack() : setStep(1)} className="flex-1 h-11">Back</Button>
          <Button onClick={handleBuyNow} disabled={creating || !wallet || !email} className="flex-1 h-11 font-semibold glow-cyan">
            {creating && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            {creating ? 'Creating…' : 'Buy Now'}
          </Button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border focus-within:border-primary/40 transition-colors">
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Pay</p>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xl sm:text-2xl font-space font-semibold text-muted-foreground/60 flex-shrink-0">{fiatSymbol}</span>
          <input type="number" value={fiatAmount} onChange={e => setFiatAmount(e.target.value)} placeholder="0.00" min="1"
            className="flex-1 min-w-0 bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40" />
          <span className="text-xs font-bold text-muted-foreground bg-secondary px-2 py-1 rounded-lg flex-shrink-0">{fiatCurrency.toUpperCase()}</span>
        </div>
      </div>

      <div className="relative h-10" style={{ overflow: 'visible', zIndex: 10 }}>
        <div className="absolute left-0 top-1/2 -translate-y-1/2" style={{ zIndex: 11 }}>
          <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-secondary/60 border border-border">
            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
            <span className="text-[10px] sm:text-xs font-medium text-foreground">Quidax Ramp</span>
          </div>
        </div>
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-xl bg-secondary border border-border flex items-center justify-center">
          <ArrowRight className="w-4 h-4 text-primary" />
        </div>
      </div>

      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Receive</p>
        <div className="flex items-center gap-3">
          <div className="flex-shrink-0">
            <CoinPicker coins={rampStablecoinAssets()} value={coin} onChange={setCoin} />
          </div>
          <div className="flex-1 min-w-0">
            {quoteLoading
              ? <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
              : <p className={`text-2xl font-space font-semibold ${quote ? 'text-primary' : 'text-muted-foreground/40'}`}>{quote ? formatCrypto(quote.to_amount) : '0.00'}</p>}
            <p className="text-xs text-muted-foreground mt-0.5">{quote ? `${coinObj.symbol} · ${networkLabel(network)}` : 'Rate at checkout'}</p>
            {quote && quote.fee != null && (
              <p className="text-[11px] text-muted-foreground/70 mt-0.5">Network fee: {formatCrypto(quote.fee)} {coinObj.symbol}</p>
            )}
            {lowLiquidity && (
              <p className="text-xs text-amber-400 mt-1 flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                <span>Low liquidity — Quidax can't quote this network/amount. Try another network or amount.</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {quote && !quoteLoading && (
        <p className="text-xs text-muted-foreground/80 text-center">Live Quidax rate · Network fee shown separately</p>
      )}
      {error && <p className="text-sm text-destructive text-center">{error}</p>}

      <Button onClick={handleContinue} disabled={!fiatAmount || quoteLoading || lowLiquidity} className="w-full h-12 text-base font-semibold glow-cyan">
        Continue <ArrowRight className="ml-2 w-4 h-4" />
      </Button>

      <p className="text-center text-[10px] text-muted-foreground">Powered by Quidax Ramp</p>
    </div>
  );
}