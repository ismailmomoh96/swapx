import { useEffect, useState, useRef } from 'react';
import { X, Loader2, CheckCircle2, Clock, AlertCircle, ExternalLink, RefreshCw, ShoppingCart } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';

const STEPS = [
  { key: 'PENDING',  label: 'Payment Initiated' },
  { key: 'EXCHANGE', label: 'Processing Payment' },
  { key: 'DONE',     label: 'Crypto Sent' },
];

const STATUS_CONFIG = {
  PENDING:  { label: 'Awaiting Payment',  color: 'text-yellow-400', bg: 'bg-yellow-400/10 border-yellow-400/30', icon: Clock },
  EXCHANGE: { label: 'Processing',        color: 'text-primary',    bg: 'bg-primary/10 border-primary/30',       icon: Loader2 },
  DONE:     { label: 'Completed',         color: 'text-green-400',  bg: 'bg-green-400/10 border-green-400/30',   icon: CheckCircle2 },
  EXPIRED:  { label: 'Failed / Expired',  color: 'text-destructive',bg: 'bg-destructive/10 border-destructive/30', icon: AlertCircle },
};

export default function TransfiOrderModal({ orderId, paymentUrl, onClose, onComplete }) {
  const [status, setStatus]     = useState('PENDING');
  const [orderData, setOrderData] = useState(null);
  const [activeTab, setActiveTab] = useState('payment');
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const pollRef = useRef(null);

  const fetchStatus = async () => {
    if (!orderId) return;
    try {
      const r = await fetch('/.netlify/functions/transfi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'getOrderStatus', orderId }),
      });
      const res = await r.json();
      const d = res.data;
      if (d?.status) {
        setStatus(d.status);
        setOrderData(d);
        if (d.status === 'DONE') { clearInterval(pollRef.current); onComplete?.(d); }
        if (d.status === 'EXPIRED') clearInterval(pollRef.current);
      }
    } catch {}
  };

  useEffect(() => {
    fetchStatus();
    pollRef.current = setInterval(fetchStatus, 8000);
    return () => clearInterval(pollRef.current);
  }, [orderId]);

  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.PENDING;
  const StatusIcon = cfg.icon;
  const statusOrder = ['PENDING', 'EXCHANGE', 'DONE'];
  const currentStepIdx = statusOrder.indexOf(status);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-lg bg-card border border-border rounded-3xl overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
              <ShoppingCart className="w-4 h-4 text-primary" />
            </div>
            <div>
              <p className="font-bold text-foreground text-sm">Buy Crypto</p>
              <p className="text-xs text-muted-foreground">SwapX Order</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${cfg.bg} ${cfg.color}`}>
              <StatusIcon className={`w-3 h-3 ${status === 'EXCHANGE' ? 'animate-spin' : ''}`} />
              {cfg.label}
            </div>
            <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-secondary transition-colors">
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* Progress Steps */}
        <div className="px-5 py-3 border-b border-border">
          <div className="flex items-center gap-0">
            {STEPS.map((step, i) => {
              const done = i < currentStepIdx || status === 'DONE';
              const active = i === currentStepIdx && status !== 'DONE';
              const future = i > currentStepIdx;
              return (
                <div key={step.key} className="flex items-center flex-1">
                  <div className="flex flex-col items-center gap-1">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text- font-bold border-2 transition-all ${
                      done ? 'bg-green-400/20 border-green-400 text-green-400' :
                      active ? 'bg-primary/20 border-primary text-primary animate-pulse' :
                      'bg-secondary border-border text-muted-foreground'
                    }`}>
                      {done ? '✓' : i + 1}
                    </div>
                    <span className={`text- font-medium whitespace-nowrap ${done ? 'text-green-400' : active ? 'text-primary' : 'text-muted-foreground'}`}>
                      {step.label}
                    </span>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div className={`flex-1 h-0.5 mx-1 mb-4 rounded-full transition-all ${done ? 'bg-green-400/50' : 'bg-border'}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-border px-5 pt-3 gap-0">
          {[
            { id: 'payment', label: 'Payment' },
            { id: 'status', label: 'Order Details' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 pb-2.5 text-xs font-semibold transition-colors border-b-2 ${
                activeTab === tab.id ? 'text-primary border-primary' : 'text-muted-foreground border-transparent hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div style={{ height: '420px' }}>
          {activeTab === 'payment' ? (
            <div className="relative w-full h-full">
              {/* Loading skeleton */}
              {!iframeLoaded && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-card">
                  <div className="w-8 h-8 border-2 border-border border-t-primary rounded-full animate-spin" />
                  <p className="text-sm text-muted-foreground">Loading secure checkout…</p>
                </div>
              )}
              <iframe
                src={paymentUrl}
                className="w-full h-full border-0"
                allow="payment; camera; microphone"
                title="SwapX Checkout"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-top-navigation"
                onLoad={() => setIframeLoaded(true)}
              />
              <div className="absolute bottom-0 left-0 right-0 flex justify-center p-3 bg-gradient-to-t from-card/90 via-card/40 to-transparent pointer-events-none">
                <a
                  href={paymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs text-primary hover:underline pointer-events-auto"
                >
                  Open in new tab <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ) : (
            <div className="p-5 space-y-4 overflow-y-auto h-full">
              {/* Status card */}
              <div className={`rounded-2xl p-4 border ${cfg.bg}`}>
                <div className="flex items-center gap-3">
                  <StatusIcon className={`w-8 h-8 ${cfg.color} ${status === 'EXCHANGE' ? 'animate-spin' : ''}`} />
                  <div>
                    <p className={`font-semibold ${cfg.color}`}>{cfg.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {status === 'PENDING'  && 'Complete your payment in the Payment tab above.'}
                      {status === 'EXCHANGE' && 'Your payment is being processed. This may take a few minutes.'}
                      {status === 'DONE'     && 'Your crypto has been sent to your wallet!'}
                      {status === 'EXPIRED'  && 'This order has failed or expired. Please create a new order.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Order details */}
              {orderData && (
                <div className="bg-secondary/40 rounded-2xl border border-border divide-y divide-border overflow-hidden">
                  {[
                    ['Order ID', orderData.id ? orderData.id.slice(0, 8) + '…' : '—'],
                    ['Paying', `${orderData.fiatAmount} ${orderData.fiatCurrency}`],
                    ['Receiving', `${orderData.cryptoCurrency}${orderData.cryptoNetwork ? ` (${orderData.cryptoNetwork})` : ''}`],
                    ['Wallet', orderData.walletAddress ? orderData.walletAddress.slice(0, 10) + '…' + orderData.walletAddress.slice(-6) : '—'],
                    ['Updated', orderData.lastUpdated ? new Date(orderData.lastUpdated).toLocaleTimeString() : '—'],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="text-foreground font-mono font-medium">{value}</span>
                    </div>
                  ))}
                </div>
              )}

              <button
                onClick={fetchStatus}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-border text-xs text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh Status
              </button>

              {status === 'DONE' && (
                <Button onClick={onClose} className="w-full h-11 font-semibold bg-green-500 hover:bg-green-600 text-white">
                  Done ✓
                </Button>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
