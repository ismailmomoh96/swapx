import { useState, useRef, useEffect, useCallback } from 'react';
import { ArrowRight, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { motion } from 'framer-motion';
import CoinIcon from './CoinIcon';
import { validateWalletAddress, getWalletValidationError } from '@/utils/walletValidation';
import { useTransfiCryptos, useTransfiPaymentMethods, getDefaultFiatForCountry } from '@/lib/useTransfiAssets';
import { getUserCountry, setStoredCountry } from '@/lib/countryDetection';
import { getCountryByCode } from '@/config/countriesConfig';
import CountrySelector from './AssetSelectors/CountrySelector';
import SimplePaymentMethodSelector from './AssetSelectors/SimplePaymentMethodSelector';
import SimpleNetworkSelector from './AssetSelectors/SimpleNetworkSelector';

const SUPPORTED_CRYPTOS = [
  { symbol: 'BTC', name: 'Bitcoin' },
  { symbol: 'ETH', name: 'Ethereum' },
  { symbol: 'USDT', name: 'Tether' },
  { symbol: 'USDC', name: 'USD Coin' },
  { symbol: 'BNB', name: 'BNB' },
  { symbol: 'SOL', name: 'Solana' },
  { symbol: 'XRP', name: 'XRP' },
  { symbol: 'DOGE', name: 'Dogecoin' },
];

export default function USBuyTab() {
  const [country, setCountry] = useState('');
  const [crypto, setCrypto] = useState('BTC');
  const [network, setNetwork] = useState('BTC');
  const [fiat, setFiat] = useState('USD');
  const [paymentMethod, setPaymentMethod] = useState('CARD');
  const [amount, setAmount] = useState('');
  const [wallet, setWallet] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [initLoading, setInitLoading] = useState(true);
  const [estimatedCrypto, setEstimatedCrypto] = useState('');

  const countryData = getCountryByCode(country);
  const { cryptos } = useTransfiCryptos();
  const { methods: paymentMethods } = useTransfiPaymentMethods(country);

  // Detect user country on mount
  useEffect(() => {
    getUserCountry().then(detected => {
      if (detected && getCountryByCode(detected)) {
        setCountry(detected);
        setFiat(getDefaultFiatForCountry(detected));
      } else {
        setCountry('US');
        setFiat('USD');
      }
      setInitLoading(false);
    });
  }, []);

  const handleCountryChange = (c) => {
    setCountry(c);
    setStoredCountry(c);
    setFiat(getDefaultFiatForCountry(c));
    setAmount('');
    setWallet('');
    setError('');
    setPaymentMethod('CARD');
    setEstimatedCrypto('');
  };

  const handleBuy = async () => {
    // Validate amount
    if (!amount || parseFloat(amount) <= 0) {
      return setError('Enter a valid amount');
    }

    // Validate wallet address
    const walletError = getWalletValidationError(wallet, network);
    if (walletError) {
      return setError(walletError);
    }

    setError('');
    setLoading(true);

    try {
      // Invoke Transfi to get payment URL
      const res = await base44.functions.invoke('transfi', {
        action: 'createOrder',
        params: {
          walletAddress: wallet.trim(),
          fiatAmount: parseFloat(amount),
          fiatCurrency: fiat,
          cryptoCurrency: crypto,
          cryptoNetwork: network,
          paymentType: paymentMethod,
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

      // Redirect to Transfi payment flow
      window.location.href = d.paymentUrl;
    } catch (e) {
      setError(e.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  if (initLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!countryData || countryData.restricted) {
    return (
      <div className="space-y-3 text-center py-8">
        <AlertCircle className="w-8 h-8 text-destructive mx-auto" />
        <p className="text-sm text-destructive font-semibold">Service Unavailable</p>
        <p className="text-xs text-muted-foreground">This service is not available in your region.</p>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
      {/* Country/Region Selector */}
      <CountrySelector value={country} onChange={handleCountryChange} label="Country/Region" />

      {/* Fiat Amount */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <label className="text-xs font-medium text-muted-foreground mb-3 block">Amount ({fiat})</label>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-sm font-semibold">
            {countryData?.fiatCurrency === 'USD' ? '$' : countryData?.fiatCurrency === 'EUR' ? '€' : countryData?.fiatCurrency === 'GBP' ? '£' : ''}
          </span>
          <input
            type="number"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="100"
            min="10"
            className="flex-1 bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40"
          />
        </div>
        <p className="text-xs text-muted-foreground mt-2">Minimum: 10 {fiat}</p>
      </div>

      {/* Crypto Asset Selector */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <label className="text-xs font-medium text-muted-foreground mb-3 block">Select Crypto</label>
        <div className="flex flex-wrap gap-2">
          {SUPPORTED_CRYPTOS.map(asset => (
            <button
              key={asset.symbol}
              onClick={() => {
                setCrypto(asset.symbol);
                setNetwork(asset.symbol);
                setEstimatedCrypto('');
              }}
              className={`px-3 py-2 rounded-xl text-sm font-semibold border transition-all ${
                crypto === asset.symbol
                  ? 'bg-primary/10 border-primary/40 text-primary'
                  : 'bg-secondary border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <CoinIcon ticker={asset.symbol} size={18} />
                {asset.symbol}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Network Selector */}
      <SimpleNetworkSelector value={network} onChange={setNetwork} asset={crypto} label="Blockchain Network" />

      {/* Payment Method Selector */}
      <SimplePaymentMethodSelector 
        value={paymentMethod} 
        onChange={setPaymentMethod} 
        country={country} 
        label="Payment Method" 
      />

      {/* Wallet Address */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Wallet Address</label>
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

      {error && (
        <p className="text-sm text-destructive flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5" /> {error}
        </p>
      )}

      <Button
        onClick={handleBuy}
        disabled={loading || !validateWalletAddress(wallet, network)}
        className="w-full h-12 text-base font-semibold glow-cyan"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
        {loading ? 'Redirecting...' : <>Buy {crypto} <ArrowRight className="ml-2 w-4 h-4" /></>}
      </Button>

      <div className="text-center text-[10px] text-muted-foreground">
        Powered by <span className="text-primary font-semibold">TransFi</span>
      </div>
    </motion.div>
  );
}