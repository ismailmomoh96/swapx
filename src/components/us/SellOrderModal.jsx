import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Copy, Check, Loader2, ExternalLink, ArrowDownToLine, Clock, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';

const STATUS_CONFIG = {
  AWAITING_DEPOSIT: {
    label: 'Awaiting Deposit',
    color: 'text-yellow-400',
    bg: 'bg-yellow-400/10 border-yellow-400/30',
    icon: Clock,
    description: 'Send the exact crypto amount to the deposit address below.',
  },
  CRYPTO_RECEIVED: {
    label: 'Crypto Received',
    color: 'text-blue-400',
    bg: 'bg-blue-400/10 border-blue-400/30',
    icon: RefreshCw,
    description: 'Your crypto has been received. Initiating fiat payout.',
  },
  PROCESSING_PAYOUT: {
    label: 'Processing Payout',
    color: 'text-primary',
    bg: 'bg-primary/10 border-primary/30',
    icon: Loader2,
    description: 'Your fiat payout is being processed.',
  },
  EXCHANGE: {
    label: 'Converting',
    color: 'text-primary',
    bg: 'bg-primary/10 border-primary/30',
    icon: RefreshCw,
    description: 'Converting your crypto to fiat.',
  },
  DONE: {
    label: 'Completed',
    color: 'text-green-400',
    bg: 'bg-green-400/10 border-green-400/30',
    icon: CheckCircle2,
    description: 'Your fiat payout has been sent successfully.',
  },
  FAILED: {
    label: 'Failed',
    color: 'text-destructive',
    bg: 'bg-destructive/10 border-destructive/30',
    icon: AlertCircle,
    description: 'The order failed. Please contact support.',
  },
  EXPIRED: {
    label: 'Expired',
    color: 'text-muted-foreground',
    bg: 'bg-secondary border-border',
    icon: AlertCircle,
    description: 'This order has expired.',
  },
};

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={handleCopy} className="p-1.5 rounded-lg hover:bg-secondary transition-colors flex-shrink-0">
      {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
    </button>
  );
}

export default function SellOrderModal({ orderId, paymentUrl, depositAddress, depositMemo, cryptoCurrency, cryptoAmount, onClose, onComplete }) {
  const [status, setStatus] = useState('AWAITING_DEPOSIT');
  const [orderData, setOrderData] = useState(null);
  const [activeTab, setActiveTab] = useState('deposit');

  const pollStatus = useCallback(async () => {
    if (!orderId) return;
    try {
      const res = await base44.functions.invoke('sellOrder', { action: 'getSellOrderStatus', orderId });
      if (res.data) {
        setOrderData(res.data);
        setStatus(res.data.status || 'AWAITING_DEPOSIT');
        if (res.data.status === 'DONE') onComplete?.();
      }
    } catch (e) {
      console.warn('[SellOrderModal] Status poll failed:', e.message);
    }
  }, [orderId, onComplete]);

  useEffect(() => {
    pollStatus();
    const interval = setInterval(pollStatus, 15000);
    return () => clearInterval(interval);
  }, [pollStatus]);

  const config = STATUS_CONFIG[status] || STATUS_CONFIG.AWAITING_DEPOSIT;
  const StatusIcon = config.icon;
  const isTerminal = status === 'DONE' || status === 'FAILED' || status === 'EXPIRED';
  const showDeposit = depositAddress && (status === 'AWAITING_DEPOSIT');

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 40 }}
        className="bg-card border border-border rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <ArrowDownToLine className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-foreground">Sell Order</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary transition-colors">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {/* Status Banner */}
        <div className={`mx-5 mt-4 flex items-start gap-3 border rounded-xl p-3 ${config.bg}`}>
          <StatusIcon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${config.color} ${status === 'PROCESSING_PAYOUT' || status === 'CRYPTO_RECEIVED' ? 'animate-spin' : ''}`} />
          <div>
            <p className={`text-sm font-semibold ${config.color}`}>{config.label}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{config.description}</p>
          </div>
        </div>

        {/* Tab Switcher */}
        {paymentUrl && (
          <div className="flex gap-1 mx-5 mt-4 bg-secondary/60 rounded-xl p-1">
            {showDeposit && (
              <button
                onClick={() => setActiveTab('deposit')}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${activeTab === 'deposit' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}
              >
                Deposit Instructions
              </button>
            )}
            <button
              onClick={() => setActiveTab('widget')}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${activeTab === 'widget' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}
            >
              TransFi Widget
            </button>
            <button
              onClick={() => setActiveTab('status')}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${activeTab === 'status' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}
            >
              Order Status
            </button>
          </div>
        )}

        <div className="p-5 space-y-4">
          {/* Deposit Tab */}
          <AnimatePresence mode="wait">
            {activeTab === 'deposit' && showDeposit && (
              <motion.div key="deposit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
                <div className="bg-yellow-400/10 border border-yellow-400/30 rounded-xl p-3">
                  <p className="text-xs text-yellow-400 font-semibold">Send exactly {cryptoAmount} {cryptoCurrency}</p>
                  <p className="text-xs text-yellow-400/80 mt-0.5">Do not send any other coin or amount. Payout will be processed after confirmation.</p>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground mb-1.5 font-medium">Deposit Address ({cryptoCurrency})</p>
                  <div className="bg-secondary border border-border rounded-xl px-3 py-3 flex items-center gap-2">
                    <code className="text-xs text-foreground break-all flex-1">{depositAddress}</code>
                    <CopyButton text={depositAddress} />
                  </div>
                </div>

                {depositMemo && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1.5 font-medium">Memo / Tag (required)</p>
                    <div className="bg-secondary border border-destructive/40 rounded-xl px-3 py-3 flex items-center gap-2">
                      <code className="text-xs text-foreground flex-1">{depositMemo}</code>
                      <CopyButton text={depositMemo} />
                    </div>
                    <p className="text-xs text-destructive mt-1">⚠ Memo is required or funds may be lost</p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 text-xs text-center">
                  <div className="bg-secondary rounded-xl p-3">
                    <p className="text-muted-foreground">You Send</p>
                    <p className="font-semibold text-foreground mt-1">{cryptoAmount} {cryptoCurrency}</p>
                  </div>
                  <div className="bg-secondary rounded-xl p-3">
                    <p className="text-muted-foreground">You Receive</p>
                    <p className="font-semibold text-foreground mt-1">{orderData?.fiatCurrency || '—'}</p>
                  </div>
                </div>

                <button onClick={() => window.open(paymentUrl, '_blank')} className="w-full flex items-center justify-center gap-2 text-xs text-primary hover:text-primary/80 transition-colors">
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open full TransFi widget instead
                </button>
              </motion.div>
            )}

            {/* Widget Tab */}
            {activeTab === 'widget' && paymentUrl && (
              <motion.div key="widget" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <iframe
                  src={paymentUrl}
                  title="TransFi Sell"
                  className="w-full rounded-xl border border-border"
                  style={{ height: '480px' }}
                  allow="camera; microphone; payment"
                />
              </motion.div>
            )}

            {/* Status Tab */}
            {activeTab === 'status' && (
              <motion.div key="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3">
                {[
                  { key: 'AWAITING_DEPOSIT',  label: 'Awaiting Deposit' },
                  { key: 'CRYPTO_RECEIVED',   label: 'Crypto Received' },
                  { key: 'PROCESSING_PAYOUT', label: 'Processing Payout' },
                  { key: 'DONE',              label: 'Payout Complete' },
                ].map((step, i, arr) => {
                  const statusOrder = ['AWAITING_DEPOSIT','CRYPTO_RECEIVED','PROCESSING_PAYOUT','DONE'];
                  const currentIdx = statusOrder.indexOf(status);
                  const stepIdx = statusOrder.indexOf(step.key);
                  const isDone   = stepIdx < currentIdx || status === 'DONE';
                  const isCurrent = stepIdx === currentIdx;
                  const isFuture = stepIdx > currentIdx;
                  return (
                    <div key={step.key} className="flex items-center gap-3">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold border-2 transition-all ${
                        isDone    ? 'bg-green-400/20 border-green-400 text-green-400' :
                        isCurrent ? 'bg-primary/20 border-primary text-primary animate-pulse' :
                                    'bg-secondary border-border text-muted-foreground'
                      }`}>
                        {isDone ? <Check className="w-3.5 h-3.5" /> : i + 1}
                      </div>
                      <div className="flex-1">
                        <p className={`text-sm font-medium ${isDone ? 'text-green-400' : isCurrent ? 'text-foreground' : 'text-muted-foreground'}`}>
                          {step.label}
                        </p>
                      </div>
                    </div>
                  );
                })}

                {(status === 'FAILED' || status === 'EXPIRED') && (
                  <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-3">
                    <p className="text-xs text-destructive font-semibold">Order {status === 'FAILED' ? 'Failed' : 'Expired'}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Please create a new order or contact support.</p>
                  </div>
                )}

                <button onClick={pollStatus} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors mx-auto">
                  <RefreshCw className="w-3 h-3" /> Refresh status
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {isTerminal && status === 'DONE' && (
          <div className="p-5 pt-0">
            <Button onClick={onClose} className="w-full h-11 font-semibold bg-green-500 hover:bg-green-600 text-white">
              Done
            </Button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}