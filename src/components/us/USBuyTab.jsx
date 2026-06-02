import { useState, useEffect, useRef } from 'react';
import { ArrowRight, AlertCircle, ChevronDown, Wallet, Globe, CreditCard, Mail, CheckCircle2, X, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatePresence, motion } from 'framer-motion';
import { validateWalletAddress, getWalletValidationError } from '@/utils/walletValidation';
import { getUserCountry, setStoredCountry } from '@/lib/countryDetection';
import { getCountryByCode } from '@/config/countriesConfig';
import { useTransfiCryptos, useTransfiPaymentMethods, getDefaultFiatForCountry, getDefaultNetworkForAsset } from '@/lib/useTransfiAssets';
import CoinIcon from './CoinIcon';

function WaitlistModal({ open, onClose }) {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (email) setSubmitted(true);
  };

  const handleClose = () => { setEmail(''); setSubmitted(false); onClose(); };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={handleClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.2 }}
            className="glass rounded-3xl border border-accent/30 p-6 w-full max-w-sm relative"
            onClick={e => e.stopPropagation()}
          >
            <button onClick={handleClose} className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors">
              <X className="w-5 h-5" />
            </button>
            {submitted ? (
              <div className="text-center py-4">
                <div className="w-12 h-12 rounded-full bg-accent/15 border border-accent/30 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-6 h-6 text-accent" />
                </div>
                <h3 className="font-space font-bold text-lg text-foreground mb-2">You're on the list!</h3>
                <p className="text-sm text-muted-foreground">We'll notify you at <span className="text-foreground font-medium">{email}</span> when fiat buy launches.</p>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-2xl bg-accent/15 border border-accent/30 flex items-center justify-center">
                    <Mail className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <h3 className="font-space font-bold text-lg text-foreground">Join the Waitlist</h3>
                    <p className="text-xs text-muted-foreground">Fiat Buy — launching soon</p>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
                  Be the first to know when fiat buy services go live on SwapX.
                </p>
                <form onSubmit={handleSubmit} className="space-y-3">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="w-full h-10 rounded-xl bg-secondary border border-border px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent/50 transition-colors"
                  />
                  <button
                    type="submit"
                    className="w-full h-10 rounded-xl text-sm font-semibold transition-all duration-200 border"
                    style={{ background: 'hsl(262 80% 65% / 0.18)', borderColor: 'hsl(262 80% 65% / 0.4)', color: 'hsl(262 80% 65%)' }}
                  >
                    Notify Me
                  </button>
                </form>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const PAYMENT_LABELS = {
  CARD: 'Credit / Debit Card',
  BANK_TRANSFER: 'Bank Transfer',
  UPI: 'UPI',
  PIX: 'Pix',
  SEPA: 'SEPA Transfer',
  ACH: 'ACH Transfer',
};

const FIAT_SYMBOLS = { USD: '$', EUR: '€', GBP: '£', NGN: '₦', GHS: '₵', INR: '₹', BRL: 'R$', KES: 'KSh' };

export default function USBuyTab() {
  const [country, setCountry]       = useState('');
  const [crypto, setCrypto]         = useState('BTC');
  const [network, setNetwork]       = useState('BTC');
  const [fiat, setFiat]             = useState('USD');
  const [paymentMethod, setPaymentMethod] = useState('CARD');
  const [amount, setAmount]         = useState('');
  const [wallet, setWallet]         = useState('');
  const [error, setError]           = useState('');
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [initLoading, setInitLoading] = useState(true);
  const [showCryptoDropdown, setShowCryptoDropdown] = useState(false);
  const dropdownRef = useRef(null);

  const countryData = getCountryByCode(country);
  const { cryptos } = useTransfiCryptos();
  const { methods: paymentMethods } = useTransfiPaymentMethods(country);

  const selectedCrypto = cryptos.find(c => c.symbol === crypto) || { symbol: crypto, name: crypto, networks: [network] };
  const fiatSymbol = FIAT_SYMBOLS[fiat] || fiat;

  useEffect(() => {
    getUserCountry().then(detected => {
      const c = (detected && getCountryByCode(detected)) ? detected : 'US';
      setCountry(c);
      setFiat(getDefaultFiatForCountry(c));
      setInitLoading(false);
    });
  }, []);

  useEffect(() => {
    const handleClick = (e) => { if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setShowCryptoDropdown(false); };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleCountryChange = (e) => {
    const c = e.target.value;
    setCountry(c);
    setStoredCountry(c);
    setFiat(getDefaultFiatForCountry(c));
    setAmount('');
    setError('');
    setPaymentMethod('CARD');
  };

  const handleCryptoSelect = (symbol) => {
    setCrypto(symbol);
    setNetwork(getDefaultNetworkForAsset(symbol));
    setShowCryptoDropdown(false);
  };



  const walletValid = wallet ? validateWalletAddress(wallet, network) : true;
  const walletError = wallet && !walletValid ? getWalletValidationError(wallet, network) : null;

  if (initLoading) {
    return (
      <div className="space-y-3 animate-pulse p-1">
        <div className="h-16 bg-secondary/60 rounded-2xl" />
        <div className="h-10 bg-secondary/40 rounded-xl" />
        <div className="h-16 bg-secondary/60 rounded-2xl" />
        <div className="h-12 bg-secondary/40 rounded-xl" />
      </div>
    );
  }

  if (!countryData || countryData.restricted) {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
          <AlertCircle className="w-6 h-6 text-destructive" />
        </div>
        <p className="font-semibold text-foreground">Service Unavailable</p>
        <p className="text-sm text-muted-foreground">Buy crypto is not available in your region yet.</p>
      </div>
    );
  }

  const networks = selectedCrypto.networks || [network];

  return (
    <div className="space-y-3">
      {/* You Pay */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border focus-within:border-primary/40 transition-colors">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-muted-foreground">You Pay</span>
          {/* Country + Fiat */}
          <div className="flex items-center gap-1.5">
            <Globe className="w-3 h-3 text-muted-foreground" />
            <select
              value={country}
              onChange={handleCountryChange}
              className="bg-transparent text-xs font-semibold text-foreground outline-none cursor-pointer"
            >
              {['US','GB','EU','NG','GH','IN','BR','KE','ZA','AU','SG','CA'].map(c => {
                const cd = getCountryByCode(c);
                return cd ? <option key={c} value={c}>{cd.flag || c} {cd.fiatCurrency || c}</option> : null;
              }).filter(Boolean)}
            </select>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-2xl font-space font-semibold text-muted-foreground/60">{fiatSymbol}</span>
          <input
            type="number"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="100"
            min="10"
            className="flex-1 bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40"
          />
          <span className="text-xs font-bold text-muted-foreground bg-secondary px-2 py-1 rounded-lg">{fiat}</span>
        </div>
        <p className="text-xs text-muted-foreground mt-1.5">Min: 10 {fiat}</p>
      </div>

      {/* Arrow */}
      <div className="flex justify-center">
        <div className="w-9 h-9 rounded-xl bg-secondary border border-border flex items-center justify-center">
          <ArrowRight className="w-4 h-4 text-primary" />
        </div>
      </div>

      {/* You Receive */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-muted-foreground">You Receive</span>
        </div>
        <div className="flex items-center gap-3">
          {/* Crypto Selector Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setShowCryptoDropdown(v => !v)}
              className="flex items-center gap-2 bg-secondary border border-border rounded-xl px-3 py-2 hover:border-primary/40 transition-colors"
            >
              <CoinIcon ticker={crypto} size={22} />
              <span className="text-sm font-bold text-foreground">{crypto}</span>
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
            <AnimatePresence>
              {showCryptoDropdown && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="absolute top-full mt-1.5 left-0 z-30 w-56 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
                >
                  <div className="p-2 max-h-52 overflow-y-auto">
                    {cryptos.map(asset => (
                      <button
                        key={asset.symbol}
                        onClick={() => handleCryptoSelect(asset.symbol)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${
                          crypto === asset.symbol ? 'bg-primary/10 text-primary' : 'hover:bg-secondary text-foreground'
                        }`}
                      >
                        <CoinIcon ticker={asset.symbol} size={20} />
                        <span className="font-semibold">{asset.symbol}</span>
                        <span className="text-muted-foreground text-xs ml-auto truncate">{asset.name}</span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="flex-1">
            <p className="text-2xl font-space font-semibold text-primary/60">—</p>
            <p className="text-xs text-muted-foreground mt-0.5">Amount confirmed at checkout</p>
          </div>
        </div>

        {/* Network selector */}
        {networks.length > 1 && (
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <span className="text-xs text-muted-foreground">Network:</span>
            {networks.map(n => (
              <button
                key={n}
                onClick={() => setNetwork(n)}
                className={`text-xs px-2.5 py-1 rounded-lg border font-semibold transition-all ${
                  network === n ? 'bg-primary/10 border-primary/40 text-primary' : 'bg-secondary border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Payment Method */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1.5 block">
          <CreditCard className="w-3.5 h-3.5" /> Payment Method
        </label>
        <div className="flex flex-wrap gap-1.5">
          {(paymentMethods.length > 0 ? paymentMethods : [{ id: 'CARD', name: 'Card' }]).map(m => (
            <button
              key={m.id}
              onClick={() => setPaymentMethod(m.id)}
              className={`text-xs px-3 py-1.5 rounded-xl border font-semibold transition-all ${
                paymentMethod === m.id
                  ? 'bg-primary/10 border-primary/40 text-primary'
                  : 'bg-secondary border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              {PAYMENT_LABELS[m.id] || m.name || m.id}
            </button>
          ))}
        </div>
      </div>

      {/* Wallet Address */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1.5 block">
          <Wallet className="w-3.5 h-3.5" /> Your {crypto} Wallet Address
        </label>
        <div className={`flex items-center gap-2 bg-secondary border rounded-xl px-3 py-3 transition-colors ${
          walletError ? 'border-destructive/50' : wallet && walletValid ? 'border-green-400/50' : 'border-border focus-within:border-primary/40'
        }`}>
          <input
            value={wallet}
            onChange={e => setWallet(e.target.value)}
            placeholder={`Enter your ${crypto} wallet address`}
            className="flex-1 bg-transparent outline-none text-sm text-foreground placeholder:text-muted-foreground"
          />
          {wallet && walletValid && <div className="w-2 h-2 rounded-full bg-green-400 flex-shrink-0" />}
        </div>
        {walletError && (
          <p className="text-xs text-yellow-400 mt-1 flex items-center gap-1">
            <AlertCircle className="w-3 h-3" /> {walletError}
          </p>
        )}
      </div>

      {/* CTA */}
      <Button
        onClick={() => setWaitlistOpen(true)}
        className="w-full h-12 text-base font-semibold"
        style={{ background: 'hsl(262 80% 65% / 0.18)', borderColor: 'hsl(262 80% 65% / 0.4)', color: 'hsl(262 80% 65%)', border: '1px solid hsl(262 80% 65% / 0.4)' }}
      >
        <Clock className="w-4 h-4 mr-2" />
        Join Waitlist
      </Button>
      <p className="text-center text-xs text-muted-foreground/70">Fiat Buy &amp; Sell launching soon.</p>

      <WaitlistModal open={waitlistOpen} onClose={() => setWaitlistOpen(false)} />
    </div>
  );
}