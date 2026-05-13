import { useState, useEffect } from 'react';
import { ArrowRight, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { AnimatePresence } from 'framer-motion';
import SellOrderModal from './SellOrderModal';
import SellOrderHistory from './SellOrderHistory';
import CountrySelector from './AssetSelectors/CountrySelector';
import SimpleNetworkSelector from './AssetSelectors/SimpleNetworkSelector';
import SimplePaymentMethodSelector from './AssetSelectors/SimplePaymentMethodSelector';
import { getUserCountry, setStoredCountry } from '@/lib/countryDetection';
import { getCountryByCode } from '@/config/countriesConfig';
import PayoutDetailsForm from './PayoutDetailsForm';
import { useTransfiCryptos, useTransfiPaymentMethods, getDefaultFiatForCountry, getDefaultNetworkForAsset } from '@/lib/useTransfiAssets';

export default function USSellTab() {
  const [country, setCountry]               = useState('US');
  const [crypto, setCrypto]                 = useState('BTC');
  const [network, setNetwork]               = useState('BTC');
  const [cryptoAmount, setCryptoAmount]     = useState('');
  const [payoutMethod, setPayoutMethod]     = useState('CARD');
  const [payoutDetails, setPayoutDetails]   = useState({});
  const [loading, setLoading]               = useState(false);
  const [error, setError]                   = useState('');
  const [modal, setModal]                   = useState(null);
  const [showHistory, setShowHistory]       = useState(false);
  const [initLoading, setInitLoading]       = useState(true);

  const countryData = getCountryByCode(country);
  const fiat = getDefaultFiatForCountry(country);
  const { cryptos: allCryptos } = useTransfiCryptos();
  const { methods: paymentMethods } = useTransfiPaymentMethods(country);
  const assets = allCryptos.filter(a => ['BTC','ETH','USDT','USDC','BNB','SOL','XRP','DOGE'].includes(a.symbol));

  useEffect(() => {
    getUserCountry().then(detected => {
      const c = detected && getCountryByCode(detected) ? detected : 'US';
      setCountry(c);
      setInitLoading(false);
    });
  }, []);

  const handleCountryChange = (c) => {
    setCountry(c);
    setStoredCountry(c);
    setPayoutMethod('CARD');
    setPayoutDetails({});
    setError('');
  };

  const handleCryptoChange = (symbol) => {
    setCrypto(symbol);
    setNetwork(getDefaultNetworkForAsset(symbol));
  };

  const handleSell = async () => {
    if (!cryptoAmount || parseFloat(cryptoAmount) <= 0) {
      return setError('Enter a valid amount to sell');
    }

    setError('');
    setLoading(true);

    try {
      const res = await base44.functions.invoke('sellOrder', {
        action: 'createSellOrder',
        params: {
          cryptoCurrency: crypto,
          cryptoNetwork:  network,
          cryptoAmount:   parseFloat(cryptoAmount),
          fiatCurrency:   fiat,
          payoutMethod,
          payoutDetails:  Object.keys(payoutDetails).length > 0 ? JSON.stringify(payoutDetails) : null,
          country,
        },
      });

      const d = res.data;
      if (d?.error) return setError(d.error || 'Failed to create sell order');
      if (!d?.paymentUrl && !d?.depositAddress) return setError('Failed to create order. Please try again.');

      setModal({
        orderId:        d.orderId,
        paymentUrl:     d.paymentUrl,
        depositAddress: d.depositAddress,
        depositMemo:    d.depositMemo,
        cryptoCurrency: crypto,
        cryptoAmount:   parseFloat(cryptoAmount),
      });
      setCryptoAmount('');
      setPayoutDetails({});
    } catch (e) {
      setError(e.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleReopen = (order) => {
    setModal({
      orderId:        order.id,
      paymentUrl:     order.payment_url,
      depositAddress: order.deposit_address,
      depositMemo:    order.deposit_memo,
      cryptoCurrency: order.crypto_currency,
      cryptoAmount:   order.crypto_amount,
    });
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
    <div className="space-y-4">
      {/* Info Banner */}
      <div className="flex items-start gap-2 bg-primary/5 border border-primary/20 rounded-xl px-3 py-2.5">
        <AlertCircle className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-0.5" />
        <p className="text-xs text-muted-foreground">
          Sell crypto and receive <span className="text-primary font-semibold">{fiat}</span> via your preferred payout method.
        </p>
      </div>

      {/* Country Selector */}
      <CountrySelector value={country} onChange={handleCountryChange} label="Country/Region" />

      {/* Crypto Asset Selector */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Crypto to Sell</label>
        <div className="flex flex-wrap gap-2">
          {assets.map(asset => (
            <button
              key={asset.symbol}
              onClick={() => handleCryptoChange(asset.symbol)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                crypto === asset.symbol
                  ? 'bg-primary/10 border-primary/40 text-primary'
                  : 'bg-secondary border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              {asset.symbol}
            </button>
          ))}
        </div>
      </div>

      {/* Network Selector */}
      <SimpleNetworkSelector value={network} onChange={setNetwork} asset={crypto} label="Blockchain Network" />

      {/* Amount */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Amount to Sell</label>
        <div className="flex items-center bg-secondary border border-border rounded-xl px-4 py-3 gap-2 focus-within:border-primary/50 transition-colors">
          <input
            type="number"
            value={cryptoAmount}
            onChange={e => setCryptoAmount(e.target.value)}
            placeholder="0.01"
            min="0"
            step="any"
            className="flex-1 bg-transparent outline-none text-sm text-foreground placeholder:text-muted-foreground"
          />
          <span className="text-xs font-semibold text-muted-foreground">{crypto}</span>
        </div>
      </div>

      {/* Payout Method */}
      <SimplePaymentMethodSelector
        value={payoutMethod}
        onChange={(m) => {
          setPayoutMethod(m);
          setPayoutDetails({});
        }}
        country={country}
        label="Payout Method"
      />

      {/* Payout Details Form */}
      <PayoutDetailsForm
        payoutMethod={payoutMethod}
        country={country}
        value={payoutDetails}
        onChange={setPayoutDetails}
      />

      {/* Summary */}
      {cryptoAmount && parseFloat(cryptoAmount) > 0 && (
        <div className="bg-secondary/60 border border-border rounded-xl p-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">You sell</span>
            <span className="font-semibold text-foreground">{cryptoAmount} {crypto}</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">You receive</span>
            <span className="font-semibold text-primary">{fiat} (rate confirmed at TransFi)</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Payout via</span>
            <span className="font-semibold text-foreground">{payoutMethod}</span>
          </div>
        </div>
      )}

      {error && (
        <p className="text-sm text-destructive flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5" /> {error}
        </p>
      )}

      <Button
        onClick={handleSell}
        disabled={loading || !cryptoAmount || parseFloat(cryptoAmount) <= 0}
        className="w-full h-12 text-base font-semibold"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
        {loading ? 'Creating Order…' : <>Sell {crypto} for {fiat} <ArrowRight className="ml-2 w-4 h-4" /></>}
      </Button>

      <div className="text-center text-[10px] text-muted-foreground">
        Powered by <span className="text-primary font-semibold">TransFi</span>
      </div>

      {/* History toggle */}
      <button
        onClick={() => setShowHistory(v => !v)}
        className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
      >
        {showHistory ? 'Hide' : 'View'} sell history
      </button>

      {showHistory && <SellOrderHistory onReopen={handleReopen} />}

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