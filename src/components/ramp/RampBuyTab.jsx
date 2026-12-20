import { useState } from 'react';
import { ArrowRight, Loader2, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { countryByCode, countryByCurrency, coinByCode, networkLabel, rampStablecoinAssets, parseRampAsset } from '@/config/rampConfig';
import CoinIcon from '@/components/us/CoinIcon';
import CoinPicker from '@/components/swap/CoinPicker';
import { CountrySelect } from './RampSelectFields';
import RampTransactionStatus from './RampTransactionStatus';
import RampKycGate from './RampKycGate';
import VerificationTypeModal from '@/components/kyc/VerificationTypeModal';
import { useKycStatus } from '@/hooks/useKycStatus';
import { formatTransactionError } from '@/lib/quoteErrors';
import { useRampQuote, formatFiat } from '@/hooks/useRampQuote';
import { sendOrderEmail } from '@/lib/orderEmail';
import { useAuth } from '@/lib/AuthContext';
import TermsGateModal from '@/components/TermsGateModal';
import PoweredBySwapX from '@/components/swap/PoweredBySwapX';

function formatCrypto(n) {
  if (!n) return null;
  return parseFloat(n).toLocaleString('en-US', { maximumFractionDigits: 6 });
}

export default function RampBuyTab({ initialAmount, initialCoin, initialCurrency, initialQuote, autoAdvance, onBack }) {
  const [step, setStep] = useState(autoAdvance ? 2 : 1);
  const [country, setCountry] = useState(initialCurrency ? countryByCurrency(initialCurrency).code : 'NG');
  const [coin, setCoin] = useState(initialCoin && parseRampAsset(initialCoin).network ? initialCoin : 'usdtbep20');
  const [fiatAmount, setFiatAmount] = useState(initialAmount || '');
  const [wallet, setWallet] = useState('');
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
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
    amount: fiatAmount, currency: fiatCurrency, coin, side: 'buy', initialQuote,
  });

  const handleContinue = () => {
    if (!fiatAmount || parseFloat(fiatAmount) <= 0) return setError('Enter a valid amount');
    setError(''); setStep(2);
  };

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
      const response = await fetch('/.netlify/functions/quidaxRamp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error(`initiate-buy failed: ${response.status}`);
      const res = await response.json();
      console.log('[Quidax Buy] ← initiate-buy response:', res?.data || res);
      const d = res.data || res;
      if (!d?.ok) {
        const realError = d?.error || (d?.detail ? JSON.stringify(d.detail) : 'SwapX v1.08 request failed');
        console.error('[Quidax Buy] initiate-buy failed:', realError, d?.detail);
        return setError(realError);
      }
      setTxn(d); setStep(3);
      if (email.trim()) {
        sendOrderEmail({
          to: email.trim(),
          orderId: d.reference || d.id || 'BUY',
          type: 'Buy',
          fromAmount: fiatAmount,
          fromCurrency: fiatCurrency.toUpperCase(),
          toAmount: quote?.to_amount,
          toCurrency: token.toUpperCase(),
          status: 'PENDING',
          payAddress: '',
        });
      }
    } catch (e) {
      console.error('[Quidax Buy] initiate-buy error:', e);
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

  const handleBuyNow = async () => {
    if (!wallet.trim()) return setError('Wallet address required');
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
    setError('Identity verification is required to continue. No payment details were created.');
  };

  const handleKycVerified = () => {
    setKycGate(false);
    refreshKyc();
    runCreate();
  };

  const handleKycCancel = () => {
    setKycGate(false);
    setError('Identity verification is required to continue. No payment details were created.');
  };

  const reset = () => {
    if (onBack) { onBack(); return; }
    setStep(1); setTxn(null); setFiatAmount(''); setWallet(''); setError('');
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
          <PoweredBySwapX />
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
        {quote && rate != null && (
          <p className="text-xs text-muted-foreground/70 text-center">1 {coinObj.symbol} = {fiatSymbol}{formatFiat(rate)} {fiatCurrency.toUpperCase()} · Rate from SwapX v1.08</p>
        )}
        {quote && quote.fee != null && (
          <p className="text-xs text-muted-foreground/70 text-center">Network fee: {formatCrypto(quote.fee)} {coinObj.symbol} · Network: {networkLabel(network)}</p>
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
        <PoweredBySwapX />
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
            className="flex-1 min-w-0 bg-transparent text-xl sm:text-2xl font-space font-semibold text-foreground outline-none placeholder:text-muted-foreground/40" />
        </div>
      </div>

      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Receive</p>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <CoinIcon legacyTicker={coin} ticker={token} size={24} />
            <p className="text-xl sm:text-2xl font-space font-semibold text-foreground truncate">{quote ? formatCrypto(quote.to_amount) : '—'}</p>
          </div>
          <p className="text-sm text-muted-foreground flex-shrink-0">{coinObj.symbol} · {networkLabel(network)}</p>
        </div>
        {quote && rate != null && (
          <p className="text-xs text-muted-foreground/70 mt-2">1 {coinObj.symbol} = {fiatSymbol}{formatFiat(rate)} {fiatCurrency.toUpperCase()} · Rate from SwapX v1.08</p>
        )}
      </div>

      <CountrySelect value={country} onChange={setCountry} />

      {quoteLoading && <p className="text-sm text-muted-foreground text-center">Fetching live rate...</p>}
      {quoteError && (
        <div className="flex items-start gap-2 p-3 bg-destructive/10 border border-destructive/20 rounded-xl">
          <AlertTriangle className="w-4 h-4 text-destructive flex-shrink-0 mt-0.5" />
          <p className="text-sm text-destructive">{quoteError}</p>
        </div>
      )}
      {lowLiquidity && (
        <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
          <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-amber-700">Low liquidity for this amount. Try a smaller amount.</p>
        </div>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button onClick={handleContinue} disabled={!fiatAmount || parseFloat(fiatAmount) <= 0 || quoteLoading} className="w-full h-11 font-semibold glow-cyan">
        Continue
        <ArrowRight className="w-4 h-4 ml-2" />
      </Button>

      <PoweredBySwapX />
    </div>
  );
}