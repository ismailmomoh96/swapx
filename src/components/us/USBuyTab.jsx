import { useState, useEffect } from 'react';
import { ArrowRight, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { AnimatePresence } from 'framer-motion';
import TransfiOrderModal from './TransfiOrderModal';
import TransfiOrderHistory from './TransfiOrderHistory';
import CountrySelector from './AssetSelectors/CountrySelector';
import DynamicAssetSelector from './AssetSelectors/DynamicAssetSelector';
import DynamicNetworkSelector from './AssetSelectors/DynamicNetworkSelector';
import DynamicFiatSelector from './AssetSelectors/DynamicFiatSelector';
import DynamicPaymentMethodSelector from './AssetSelectors/DynamicPaymentMethodSelector';
import { validateWalletAddress, getWalletValidationError } from '@/utils/walletValidation';
import { getBlockchainNetwork } from '@/lib/assetManager';
import { getUserCountry, setStoredCountry, isRestricted } from '@/lib/countryDetection';
import { getAmountLimits } from '@/lib/providerCapabilities';

const PROVIDER = 'transfi';

export default function USBuyTab() {
  const [country, setCountry]         = useState('');
  const [crypto, setCrypto]           = useState('BTC');
  const [network, setNetwork]         = useState('BTC');
  const [fiat, setFiat]               = useState('USD');
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [amount, setAmount]           = useState('');
  const [wallet, setWallet]           = useState('');
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState('');
  const [modal, setModal]             = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [initLoading, setInitLoading] = useState(true);
  const [amountLimits, setAmountLimits] = useState({ min: 0, max: Infinity });

  const networkData = getBlockchainNetwork(network);
  const isRestricted_ = isRestricted(country);

  // Detect user country on mount
  useEffect(() => {
    getUserCountry().then(detected => {
      setCountry(detected);
      setInitLoading(false);
    });
  }, []);

  // Fetch amount limits when country/provider changes
  useEffect(() => {
    if (country) {
      getAmountLimits(PROVIDER, country)
        .then(limits => setAmountLimits(limits))
        .catch(e => console.warn('[USBuyTab] Failed to fetch limits:', e));
    }
  }, [country]);

  const handleCountryChange = (c) => {
    setCountry(c);
    setStoredCountry(c);
    // Reset form when country changes
    setAmount('');
    setWallet('');
    setError('');
  };

  const handleBuy = async () => {
    // Validate amount
    if (!amount || parseFloat(amount) <= 0) {
      return setError('Enter a valid amount');
    }

    if (parseFloat(amount) < amountLimits.min) {
      return setError(`Minimum amount: ${amountLimits.min} ${fiat}`);
    }

    if (parseFloat(amount) > amountLimits.max) {
      return setError(`Maximum amount: ${amountLimits.max} ${fiat}`);
    }

    // Validate wallet address
    const walletError = getWalletValidationError(wallet, network);
    if (walletError) {
      return setError(walletError);
    }

    setError('');
    setLoading(true);

    try {
      const res = await base44.functions.invoke('transfi', {
        action: 'createOrder',
        params: {
          walletAddress:  wallet.trim(),
          fiatAmount:     parseFloat(amount),
          fiatCurrency:   fiat,
          cryptoCurrency: crypto,
          cryptoNetwork:  networkData?.code || network,
          paymentType:    paymentMethod,
          country,
        },
      });

      const d = res.data;
      if (d?.error) {
        return setError(d.error || 'Failed to create order');
      }
      if (!d?.paymentUrl) {
        return setError('Failed to create order. Please try again.');
      }

      setModal({ orderId: d.orderId, paymentUrl: d.paymentUrl });
      setAmount('');
      setWallet('');
    } catch (e) {
      setError(e.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleReopen = (order) => {
    setModal({ orderId: order.id, paymentUrl: order.payment_url });
  };

  if (initLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isRestricted_) {
    return (
      <div className="space-y-3 text-center py-8">
        <AlertCircle className="w-8 h-8 text-destructive mx-auto" />
        <p className="text-sm text-destructive font-semibold">Service Unavailable</p>
        <p className="text-xs text-muted-foreground">This service is not available in your region.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Country Selector */}
      <CountrySelector value={country} onChange={handleCountryChange} label="Country/Region" />

      {/* Fiat Amount */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Amount</label>
        <div className="flex items-center bg-secondary border border-border rounded-xl px-4 py-3 gap-2 focus-within:border-primary/50 transition-colors">
          <span className="text-muted-foreground text-sm font-semibold">
            {fiat === 'USD' ? '$' : fiat === 'EUR' ? '€' : fiat === 'GBP' ? '£' : fiat === 'CAD' ? '$' : fiat === 'AUD' ? '$' : ''}
          </span>
          <input
            type="number"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="100"
            min={amountLimits.min}
            max={amountLimits.max}
            className="flex-1 bg-transparent outline-none text-sm text-foreground placeholder:text-muted-foreground"
          />
          <span className="text-xs text-muted-foreground">{fiat}</span>
        </div>
        <p className="text-xs text-muted-foreground mt-1">Min: {amountLimits.min} | Max: {amountLimits.max}</p>
      </div>

      {/* Dynamic Fiat Currency Selector */}
      <DynamicFiatSelector value={fiat} onChange={setFiat} provider={PROVIDER} country={country} label="Fiat Currency" />

      {/* Dynamic Crypto Selector */}
      <DynamicAssetSelector value={crypto} onChange={setCrypto} provider={PROVIDER} country={country} label="You Receive" />

      {/* Dynamic Network Selector */}
      <DynamicNetworkSelector value={network} onChange={setNetwork} provider={PROVIDER} asset={crypto} label="Blockchain Network" />

      {/* Dynamic Payment Method Selector */}
      <DynamicPaymentMethodSelector value={paymentMethod} onChange={setPaymentMethod} provider={PROVIDER} country={country} label="Payment Method" />

      {/* Wallet Address */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
          Your {crypto} Wallet Address
        </label>
        <input
          value={wallet}
          onChange={e => setWallet(e.target.value)}
          placeholder={`Enter your ${crypto} wallet address`}
          className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
        />
        {wallet && !validateWalletAddress(wallet, network) && (
          <p className="text-xs text-yellow-400 mt-1.5 flex items-center gap-1">
            <AlertCircle className="w-3 h-3" /> Invalid wallet format
          </p>
        )}
      </div>

      {error && <p className="text-sm text-destructive flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" /> {error}</p>}

      <Button
        onClick={handleBuy}
        disabled={loading || !validateWalletAddress(wallet, network)}
        className="w-full h-12 text-base font-semibold glow-cyan"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
        {loading ? 'Creating Order…' : <>Buy {crypto} <ArrowRight className="ml-2 w-4 h-4" /></>}
      </Button>

      <div className="text-center text-[10px] text-muted-foreground">Powered by <span className="text-primary font-semibold">TransFi</span></div>

      {/* History toggle */}
      <button
        onClick={() => setShowHistory(v => !v)}
        className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
      >
        {showHistory ? 'Hide' : 'View'} purchase history
      </button>

      {showHistory && <TransfiOrderHistory onReopen={handleReopen} />}

      {/* Modal */}
      <AnimatePresence>
        {modal && (
          <TransfiOrderModal
            orderId={modal.orderId}
            paymentUrl={modal.paymentUrl}
            onClose={() => setModal(null)}
            onComplete={() => setModal(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}