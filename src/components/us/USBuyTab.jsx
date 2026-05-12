import { useState } from 'react';
import { ArrowRight, Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { AnimatePresence } from 'framer-motion';
import TransfiOrderModal from './TransfiOrderModal';
import TransfiOrderHistory from './TransfiOrderHistory';

const SUPPORTED_CRYPTOS = [
  { value: 'BTC',  label: 'Bitcoin (BTC)',   network: 'bitcoin' },
  { value: 'ETH',  label: 'Ethereum (ETH)',  network: 'ethereum' },
  { value: 'USDT', label: 'Tether (USDT)',   network: 'ethereum' },
  { value: 'USDC', label: 'USD Coin (USDC)', network: 'ethereum' },
  { value: 'SOL',  label: 'Solana (SOL)',    network: 'solana' },
  { value: 'BNB',  label: 'BNB (BSC)',       network: 'bsc' },
  { value: 'XRP',  label: 'XRP',             network: 'xrp' },
  { value: 'LTC',  label: 'Litecoin (LTC)',  network: 'litecoin' },
  { value: 'TRX',  label: 'Tron (TRX)',      network: 'tron' },
];

export default function USBuyTab() {
  const [crypto, setCrypto]           = useState('BTC');
  const [amount, setAmount]           = useState('');
  const [wallet, setWallet]           = useState('');
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState('');
  const [modal, setModal]             = useState(null); // { orderId, paymentUrl }
  const [showHistory, setShowHistory] = useState(false);

  const selectedCoin = SUPPORTED_CRYPTOS.find(c => c.value === crypto);

  const handleBuy = async () => {
    if (!amount || parseFloat(amount) <= 0) return setError('Enter a valid USD amount');
    if (!wallet.trim()) return setError('Enter your wallet address');
    setError('');
    setLoading(true);
    try {
      const res = await base44.functions.invoke('transfi', {
        action: 'createOrder',
        params: {
          walletAddress:  wallet.trim(),
          fiatAmount:     parseFloat(amount),
          fiatCurrency:   'USD',
          cryptoCurrency: crypto,
          cryptoNetwork:  selectedCoin?.network || '',
          paymentType:    'card',
        },
      });
      const d = res.data;
      if (d?.error) return setError(d.error);
      if (!d?.paymentUrl) return setError('Failed to create order. Please try again.');
      setModal({ orderId: d.orderId, paymentUrl: d.paymentUrl });
    } catch (e) {
      setError(e.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleReopen = (order) => {
    setModal({ orderId: order.id, paymentUrl: order.payment_url });
  };

  return (
    <div className="space-y-4">
      {/* Amount */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">USD Amount</label>
        <div className="flex items-center bg-secondary border border-border rounded-xl px-4 py-3 gap-2 focus-within:border-primary/50 transition-colors">
          <span className="text-muted-foreground text-sm font-semibold">$</span>
          <input
            type="number"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="100"
            className="flex-1 bg-transparent outline-none text-sm text-foreground placeholder:text-muted-foreground"
          />
          <span className="text-xs text-muted-foreground">USD</span>
        </div>
      </div>

      {/* Crypto selector */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Receive</label>
        <select
          value={crypto}
          onChange={e => setCrypto(e.target.value)}
          className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm text-foreground outline-none focus:border-primary/50 transition-colors"
        >
          {SUPPORTED_CRYPTOS.map(c => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      </div>

      {/* Wallet address */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Your {crypto} Wallet Address</label>
        <input
          value={wallet}
          onChange={e => setWallet(e.target.value)}
          placeholder={`Enter your ${crypto} wallet address`}
          className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
        />
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button onClick={handleBuy} disabled={loading} className="w-full h-12 text-base font-semibold glow-cyan">
        {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
        {loading ? 'Creating Order…' : <>Buy {crypto} <ArrowRight className="ml-2 w-4 h-4" /></>}
      </Button>

      <div className="flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground">
        <ShieldCheck className="w-3 h-3" />
        <span>Powered by</span>
        <span className="text-primary font-semibold">TransFi</span>
      </div>

      {/* History toggle */}
      <button
        onClick={() => setShowHistory(v => !v)}
        className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors text-center py-1"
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