import { useEffect, useState, useRef } from 'react';
import { X, Loader2, CheckCircle2, Clock, AlertCircle, ExternalLink, RefreshCw } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';

const STATUS_CONFIG = {
  PENDING:  { label: 'Awaiting Payment',  color: 'text-yellow-400', bg: 'bg-yellow-400/10', icon: Clock },
  EXCHANGE: { label: 'Processing',        color: 'text-blue-400',   bg: 'bg-blue-400/10',   icon: Loader2 },
  DONE:     { label: 'Completed',         color: 'text-green-400',  bg: 'bg-green-400/10',  icon: CheckCircle2 },
  EXPIRED:  { label: 'Failed / Expired',  color: 'text-red-400',    bg: 'bg-red-400/10',    icon: AlertCircle },
};

export default function TransfiOrderModal({ orderId, paymentUrl, onClose, onComplete }) {
  const [status, setStatus] = useState('PENDING');
  const [orderData, setOrderData] = useState(null);
  const [showWidget, setShowWidget] = useState(true);
  const pollRef = useRef(null);

  const fetchStatus = async () => {
    if (!orderId) return;
    try {
      const res = await base44.functions.invoke('transfi', {
        action: 'getOrderStatus',
        orderId,
      });
      const d = res.data;
      if (d?.status) {
        setStatus(d.status);
        setOrderData(d);
        if (d.status === 'DONE') {
          clearInterval(pollRef.current);
          onComplete?.(d);
        }
        if (d.status === 'EXPIRED') {
          clearInterval(pollRef.current);
        }
      }
    } catch (e) {
      console.warn('[TransfiModal] Status poll failed:', e.message);
    }
  };

  useEffect(() => {
    fetchStatus();
    pollRef.current = setInterval(fetchStatus, 8000);
    return () => clearInterval(pollRef.current);
  }, [orderId]);

  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.PENDING;
  const StatusIcon = cfg.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-lg bg-card border border-border rounded-2xl overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ${cfg.bg} ${cfg.color}`}>
              <StatusIcon className={`w-3.5 h-3.5 ${status === 'EXCHANGE' ? 'animate-spin' : ''}`} />
              {cfg.label}
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary transition-colors">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-border">
          <button
            onClick={() => setShowWidget(true)}
            className={`flex-1 py-2.5 text-xs font-semibold transition-colors ${showWidget ? 'text-primary border-b-2 border-primary' : 'text-muted-foreground'}`}
          >
            Payment
          </button>
          <button
            onClick={() => setShowWidget(false)}
            className={`flex-1 py-2.5 text-xs font-semibold transition-colors ${!showWidget ? 'text-primary border-b-2 border-primary' : 'text-muted-foreground'}`}
          >
            Order Status
          </button>
        </div>

        {/* Content */}
        <div className="h-[480px]">
          {showWidget ? (
            <div className="relative w-full h-full">
              <iframe
                src={paymentUrl}
                className="w-full h-full border-0"
                allow="payment; camera; microphone"
                title="TransFi Payment"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-top-navigation"
              />
              {/* Fallback if iframe blocked */}
              <div className="absolute bottom-0 left-0 right-0 flex justify-center p-3 bg-gradient-to-t from-card">
                <a
                  href={paymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs text-primary hover:underline"
                >
                  Open in new tab <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ) : (
            <div className="p-5 space-y-4 overflow-y-auto h-full">
              {/* Status card */}
              <div className={`rounded-xl p-4 border ${cfg.bg} border-current/20`}>
                <div className="flex items-center gap-3">
                  <StatusIcon className={`w-8 h-8 ${cfg.color} ${status === 'EXCHANGE' ? 'animate-spin' : ''}`} />
                  <div>
                    <p className={`font-semibold ${cfg.color}`}>{cfg.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {status === 'PENDING'  && 'Complete your payment in the widget above'}
                      {status === 'EXCHANGE' && 'Your payment is being processed — this may take a few minutes'}
                      {status === 'DONE'     && 'Your crypto has been sent to your wallet!'}
                      {status === 'EXPIRED'  && 'The transaction failed or expired. Please try again.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Order details */}
              {orderData && (
                <div className="space-y-2">
                  {[
                    ['Order ID',    orderData.id],
                    ['Amount',      `${orderData.fiatAmount} ${orderData.fiatCurrency}`],
                    ['Receiving',   `${orderData.cryptoCurrency} (${orderData.cryptoNetwork})`],
                    ['Wallet',      orderData.walletAddress ? orderData.walletAddress.slice(0, 12) + '…' + orderData.walletAddress.slice(-6) : '—'],
                    ['Last update', orderData.lastUpdated ? new Date(orderData.lastUpdated).toLocaleTimeString() : '—'],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="text-foreground font-mono">{value}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Refresh button */}
              <button
                onClick={fetchStatus}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-xl border border-border text-xs text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh Status
              </button>

              {status === 'PENDING' && (
                <p className="text-center text-xs text-muted-foreground">Status updates automatically every 8 seconds</p>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}