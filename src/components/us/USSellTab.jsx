import { useState, useEffect } from 'react';
import { ArrowRight, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';
import CoinIcon from './CoinIcon';
import CountrySelector from './AssetSelectors/CountrySelector';
import SimpleNetworkSelector from './AssetSelectors/SimpleNetworkSelector';
import SimplePaymentMethodSelector from './AssetSelectors/SimplePaymentMethodSelector';
import { getUserCountry, setStoredCountry } from '@/lib/countryDetection';
import { getCountryByCode } from '@/config/countriesConfig';
import { getDefaultFiatForCountry } from '@/lib/useTransfiAssets';
import QuidaxSellModal from './QuidaxSellModal';
import TransfiSellModal from './TransfiSellModal';
import SellOrderHistory from './SellOrderHistory';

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

export default function USSellTab() {
  const [country, setCountry] = useState('US');
  const [crypto, setCrypto] = useState('BTC');
  const [network, setNetwork] = useState('BTC');
  const [cryptoAmount, setCryptoAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('CARD');
  const [provider, setProvider] = useState('transfi');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [initLoading, setInitLoading] = useState(true);

  const countryData = getCountryByCode(country);
  const fiat = getDefaultFiatForCountry(country);

  // Detect user country on mount
  useEffect(() => {
    getUserCountry().then(detected => {
      if (detected && getCountryByCode(detected)) {
        setCountry(detected);
      } else {
        setCountry('US');
      }
      setInitLoading(false);
    });
  }, []);

  const handleCountryChange = (c) => {
    setCountry(c);
    setStoredCountry(c);
    setCryptoAmount('');
    setError('');
    setPayoutMethod('CARD');
  };

  const handleSell = async () => {
    if (!cryptoAmount || parseFloat(cryptoAmount) <= 0) {
      return setError('Enter a valid amount to sell');
    }

    setError('');
    setLoading(true);

    try {
      if (provider === 'quidax') {
        // Quidax sell flow
        const res = await base44.functions.invoke('quidax', {
          action: 'createSellOrder',
          params: {
            cryptoCurrency: crypto,
            cryptoNetwork: network,
            cryptoAmount: parseFloat(cryptoAmount),
            fiatCurrency: fiat,
            payoutMethod,
            country,
          },
        });

        const d = res.data;
        if (d?.error) return setError(d.error || 'Failed to create sell order');

        setModal({
          provider: 'quidax',
          orderId: d.orderId,
          depositAddress: d.depositAddress,
          depositMemo: d.depositMemo,
          cryptoCurrency: crypto,
          cryptoAmount: parseFloat(cryptoAmount),
        });
      } else {
        // Transfi sell flow
        const res = await base44.functions.invoke('transfi', {
          action: 'createSellOrder',
          params: {
            cryptoCurrency: crypto,
            cryptoNetwork: network,
            cryptoAmount: parseFloat(cryptoAmount),
            fiatCurrency: fiat,
            payoutMethod,
            country,
          },
        });

        const d = res.data;
        if (d?.error) return setError(d.error || 'Failed to create sell order');

        setModal({
          provider: 'transfi',
          orderId: d.orderId,
          paymentUrl: d.paymentUrl,
          depositAddress: d.depositAddress,
          cryptoCurrency: crypto,
          cryptoAmount: parseFloat(cryptoAmount),
        });
      }

      setCryptoAmount('');
    } catch (e) {
      setError(e.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleReopen = (order) => {
    const modalData = {
      orderId: order.id,
      cryptoCurrency: order.crypto_currency,
      cryptoAmount: order.crypto_amount,
    };

    if (order.provider === 'quidax') {
      setModal({
        ...modalData,
        provider: 'quidax',
        depositAddress: order.deposit_address,
        depositMemo: order.deposit_memo,
      });
    } else {
      setModal({
        ...modalData,
        provider: 'transfi',
        paymentUrl: order.payment_url,
        depositAddress: order.deposit_address,
      });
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
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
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
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <label className="text-xs font-medium text-muted-foreground mb-3 block">Crypto to Sell</label>
        <div className="flex flex-wrap gap-2">
          {SUPPORTED_CRYPTOS.map(asset => (
            <button
              key={asset.symbol}
              onClick={() => {
                setCrypto(asset.symbol);
                setNetwork(asset.symbol);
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

      {/* Amount */}
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <label className="text-xs font-medium text-muted-foreground mb-3 block">Amount to Sell</label>
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={cryptoAmount}
            onChange={e => setCryptoAmount(e.target.value)}
            placeholder="0.01"
            min="0"
            step="any"
            className="flex-1 bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40"
          />
          <span className="text-xs font-semibold text-muted-foreground">{crypto}</span>
        </div>
      </div>

      {/* Payout Method */}
      <SimplePaymentMethodSelector
        value={payoutMethod}
        onChange={setPayoutMethod}
        country={country}
        label="Payout Method"
      />

      {/* Provider Selector */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-2 block">Select Provider</label>
        <div className="flex gap-2">
          {['transfi', 'quidax'].map(p => (
            <button
              key={p}
              onClick={() => setProvider(p)}
              className={`flex-1 px-3 py-2 rounded-xl text-sm font-semibold border transition-all ${
                provider === p
                  ? 'bg-primary/10 border-primary/40 text-primary'
                  : 'bg-secondary border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              {p === 'transfi' ? 'TransFi' : 'Quidax'}
            </button>
          ))}
        </div>
      </div>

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
        Powered by <span className="text-primary font-semibold">{provider === 'transfi' ? 'TransFi' : 'Quidax'}</span>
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
        {modal && modal.provider === 'quidax' && (
          <QuidaxSellModal
            orderId={modal.orderId}
            depositAddress={modal.depositAddress}
            depositMemo={modal.depositMemo}
            cryptoCurrency={modal.cryptoCurrency}
            cryptoAmount={modal.cryptoAmount}
            onClose={() => setModal(null)}
            onComplete={() => setModal(null)}
          />
        )}
        {modal && modal.provider === 'transfi' && (
          <TransfiSellModal
            orderId={modal.orderId}
            paymentUrl={modal.paymentUrl}
            depositAddress={modal.depositAddress}
            cryptoCurrency={modal.cryptoCurrency}
            cryptoAmount={modal.cryptoAmount}
            onClose={() => setModal(null)}
            onComplete={() => setModal(null)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}