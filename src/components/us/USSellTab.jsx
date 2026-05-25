import { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowRight, Loader2, AlertCircle, RefreshCw, ChevronDown, Building2, Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { AnimatePresence, motion } from 'framer-motion';
import SellOrderModal from './SellOrderModal';
import { getUserCountry, setStoredCountry } from '@/lib/countryDetection';
import { getCountryByCode } from '@/config/countriesConfig';
import { useTransfiCryptos, useTransfiPaymentMethods, getDefaultFiatForCountry, getDefaultNetworkForAsset } from '@/lib/useTransfiAssets';
import CoinIcon from './CoinIcon';

const FIAT_SYMBOLS = { USD: '$', EUR: '€', GBP: '£', NGN: '₦', GHS: '₵', INR: '₹', BRL: 'R$', KES: 'KSh' };

const PAYOUT_FIELDS = {
  BANK_TRANSFER: [
    { key: 'bankName', label: 'Bank Name', placeholder: 'e.g. First National Bank' },
    { key: 'accountNumber', label: 'Account Number', placeholder: 'Enter account number' },
    { key: 'accountName', label: 'Account Holder Name', placeholder: 'Full name as on account' },
  ],
  UPI: [
    { key: 'upiId', label: 'UPI ID', placeholder: 'yourname@upi' },
  ],
  PIX: [
    { key: 'pixKey', label: 'Pix Key', placeholder: 'CPF, phone, email, or random key' },
  ],
  CARD: [],
};

const PAYOUT_LABELS = {
  CARD: 'Credit / Debit Card',
  BANK_TRANSFER: 'Bank Transfer',
  UPI: 'UPI',
  PIX: 'Pix',
  SEPA: 'SEPA Transfer',
  ACH: 'ACH Transfer',
};

export default function USSellTab() {
  const [country, setCountry]         = useState('US');
  const [crypto, setCrypto]           = useState('BTC');
  const [network, setNetwork]         = useState('BTC');
  const [cryptoAmount, setCryptoAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('BANK_TRANSFER');
  const [payoutDetails, setPayoutDetails] = useState({});
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState('');
  const [modal, setModal]             = useState(null);
  const [initLoading, setInitLoading] = useState(true);
  const [showCryptoDropdown, setShowCryptoDropdown] = useState(false);
  const dropdownRef = useRef(null);

  const countryData = getCountryByCode(country);
  const fiat = getDefaultFiatForCountry(country);
  const fiatSymbol = FIAT_SYMBOLS[fiat] || fiat;
  const { cryptos: allCryptos } = useTransfiCryptos();
  const { methods: paymentMethods } = useTransfiPaymentMethods(country);
  const assets = allCryptos.filter(a => ['BTC','ETH','USDT','USDC','BNB','SOL','XRP','DOGE'].includes(a.symbol));
  const selectedCrypto = allCryptos.find(c => c.symbol === crypto) || { symbol: crypto, networks: [network] };

  useEffect(() => {
    getUserCountry().then(detected => {
      const c = (detected && getCountryByCode(detected)) ? detected : 'US';
      setCountry(c);
      setInitLoading(false);
    });
  }, []);

  useEffect(() => {
    const handleClick = (e) => { if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setShowCryptoDropdown(false); };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleCountryChange = (e) => {
    setCountry(e.target.value);
    setStoredCountry(e.target.value);
    setPayoutMethod('BANK_TRANSFER');
    setPayoutDetails({});
    setError('');
  };

  const handleCryptoSelect = (symbol) => {
    setCrypto(symbol);
    setNetwork(getDefaultNetworkForAsset(symbol));
    setShowCryptoDropdown(false);
  };

  const handleSell = async () => {
    if (!cryptoAmount || parseFloat(cryptoAmount) <= 0) return setError('Enter a valid amount to sell');
    setError('');
    setLoading(true);
    try {
      const res = await base44.functions.invoke('sellOrder', {
        action: 'createSellOrder',
        params: {
          cryptoCurrency: crypto,
          cryptoNetwork: network,
          cryptoAmount: parseFloat(cryptoAmount),
          fiatCurrency: fiat,
          payoutMethod,
          payoutDetails: Object.keys(payoutDetails).length > 0 ? JSON.stringify(payoutDetails) : null,
          country,
        },
      });
      const d = res.data;
      if (d?.error) return setError(d.error);
      if (!d?.paymentUrl && !d?.depositAddress) return setError('Failed to create order. Please try again.');
      setModal({ orderId: d.orderId, paymentUrl: d.paymentUrl, depositAddress: d.depositAddress, depositMemo: d.depositMemo, cryptoCurrency: crypto, cryptoAmount: parseFloat(cryptoAmount) });
      setCryptoAmount('');
      setPayoutDetails({});
    } catch (e) {
      setError(e.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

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
        <p className="text-sm text-muted-foreground">Sell crypto is not available in your region yet.</p>
      </div>
    );
  }

  const networks = selectedCrypto.networks || [network];
  const payoutFields = PAYOUT_FIELDS[payoutMethod] || [];

  return (
    <div className="space-y-3">
      {/* You Send */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border focus-within:border-primary/40 transition-colors">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-muted-foreground">You Send</span>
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
                    {assets.map(asset => (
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
            <input
              type="number"
              value={cryptoAmount}
              onChange={e => setCryptoAmount(e.target.value)}
              placeholder="0.001"
              step="any"
              className="w-full bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40"
            />
          </div>
          <span className="text-sm font-bold text-muted-foreground">{crypto}</span>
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
          <div className="flex items-center gap-1.5">
            <Globe className="w-3 h-3 text-muted-foreground" />
            <select
              value={country}
              onChange={handleCountryChange}
              className="bg-transparent text-xs font-semibold text-foreground outline-none cursor-pointer"
            >
              {['US','GB','NG','GH','IN','BR','KE','ZA','AU','SG','CA'].map(c => {
                const cd = getCountryByCode(c);
                return cd ? <option key={c} value={c}>{cd.flag || c} {cd.fiatCurrency || c}</option> : null;
              }).filter(Boolean)}
            </select>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-2xl font-space font-semibold text-muted-foreground/60">{fiatSymbol}</span>
          <p className="text-2xl font-space font-semibold text-primary/60">—</p>
          <span className="text-xs font-bold text-muted-foreground bg-secondary px-2 py-1 rounded-lg ml-auto">{fiat}</span>
        </div>
        <p className="text-xs text-muted-foreground mt-1">Rate confirmed at checkout</p>
      </div>

      {/* Payout Method */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1.5 block">
          <Building2 className="w-3.5 h-3.5" /> Payout Method
        </label>
        <div className="flex flex-wrap gap-1.5">
          {(paymentMethods.length > 0 ? paymentMethods : [{ id: 'BANK_TRANSFER', name: 'Bank Transfer' }]).map(m => (
            <button
              key={m.id}
              onClick={() => { setPayoutMethod(m.id); setPayoutDetails({}); }}
              className={`text-xs px-3 py-1.5 rounded-xl border font-semibold transition-all ${
                payoutMethod === m.id
                  ? 'bg-primary/10 border-primary/40 text-primary'
                  : 'bg-secondary border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              {PAYOUT_LABELS[m.id] || m.name || m.id}
            </button>
          ))}
        </div>
      </div>

      {/* Dynamic Payout Fields */}
      {payoutFields.length > 0 && (
        <div className="space-y-2.5 bg-secondary/30 border border-border rounded-2xl p-4">
          <p className="text-xs font-semibold text-muted-foreground mb-1">Payout Details</p>
          {payoutFields.map(field => (
            <div key={field.key}>
              <label className="text-xs text-muted-foreground mb-1 block">{field.label}</label>
              <input
                value={payoutDetails[field.key] || ''}
                onChange={e => setPayoutDetails(prev => ({ ...prev, [field.key]: e.target.value }))}
                placeholder={field.placeholder}
                className="w-full bg-secondary border border-border rounded-xl px-3 py-2.5 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
              />
            </div>
          ))}
        </div>
      )}

      {/* Summary */}
      {cryptoAmount && parseFloat(cryptoAmount) > 0 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="bg-secondary/30 border border-border rounded-xl px-4 py-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">You sell</span>
            <span className="font-semibold text-foreground">{cryptoAmount} {crypto}</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Payout via</span>
            <span className="font-semibold text-foreground">{PAYOUT_LABELS[payoutMethod] || payoutMethod}</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Receive currency</span>
            <span className="font-semibold text-primary">{fiat}</span>
          </div>
        </motion.div>
      )}

      {/* Error */}
      {error && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2 bg-destructive/10 border border-destructive/30 rounded-xl px-3 py-2.5">
          <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0" />
          <p className="text-sm text-destructive">{error}</p>
        </motion.div>
      )}

      {/* CTA */}
      <Button
        onClick={handleSell}
        disabled={loading || !cryptoAmount || parseFloat(cryptoAmount) <= 0}
        className="w-full h-12 text-base font-semibold glow-cyan"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
        {loading ? 'Creating Order…' : <>Sell {crypto} for {fiat} <ArrowRight className="ml-2 w-4 h-4" /></>}
      </Button>

      {/* Modal */}
      <AnimatePresence>
        {modal && (
          <SellOrderModal
            orderId={modal.orderId}
            paymentUrl={modal.paymentUrl}
            depositAddress={modal.depositAddress}
            depositMemo={modal.depositMemo}
            cryptoCurrency={modal.cryptoCurrency}
            cryptoAmount={modal.cryptoAmount}
            onClose={() => setModal(null)}
            onComplete={() => setModal(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}