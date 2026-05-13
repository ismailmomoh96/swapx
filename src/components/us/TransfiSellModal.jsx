import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, ExternalLink, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import CoinIcon from './CoinIcon';

export default function TransfiSellModal({
  orderId,
  paymentUrl,
  depositAddress,
  cryptoCurrency,
  cryptoAmount,
  onClose,
  onComplete,
}) {
  const [synced, setSynced] = useState(false);

  useEffect(() => {
    if (synced) {
      const timer = setTimeout(() => {
        onComplete();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [synced, onComplete]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 20 }}
        onClick={e => e.stopPropagation()}
        className="bg-card rounded-3xl border border-border shadow-2xl max-w-md w-full p-6 space-y-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-space font-bold text-foreground">Sell {cryptoCurrency}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Order Summary */}
        <div className="bg-secondary/50 rounded-xl p-3 border border-border space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Amount to Send</span>
            <div className="flex items-center gap-1.5">
              <CoinIcon ticker={cryptoCurrency} size={16} />
              <span className="font-semibold text-foreground">{cryptoAmount} {cryptoCurrency}</span>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Order ID</span>
            <span className="font-mono text-xs text-foreground">{orderId?.slice(-8) || '—'}</span>
          </div>
        </div>

        {/* Deposit Address */}
        {depositAddress && (
          <div className="bg-secondary/50 rounded-xl p-3 border border-border space-y-2">
            <p className="text-xs text-muted-foreground">Send to Deposit Address</p>
            <div className="bg-secondary rounded-lg p-2 break-all text-xs font-mono text-foreground">
              {depositAddress}
            </div>
          </div>
        )}

        {/* Payment URL if needed */}
        {paymentUrl && (
          <a
            href={paymentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-primary text-sm font-semibold hover:underline"
          >
            Open Payment Portal <ExternalLink className="w-3 h-3" />
          </a>
        )}

        <p className="text-xs text-muted-foreground text-center">
          Your order will be processed once the transaction is confirmed on the blockchain.
        </p>

        <Button onClick={onClose} className="w-full">
          Done
        </Button>

        <div className="text-center text-[10px] text-muted-foreground">
          Powered by <span className="text-primary font-semibold">TransFi</span>
        </div>
      </motion.div>
    </motion.div>
  );
}