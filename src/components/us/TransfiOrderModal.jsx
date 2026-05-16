import { useEffect, useState, useRef, useCallback } from 'react';
import { X, Loader2, CheckCircle2, Clock, AlertCircle, ExternalLink, RefreshCw, CreditCard } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { motion } from 'framer-motion';

const STATUS_CONFIG = {
  PENDING:  { label: 'Awaiting Payment',  color: 'text-yellow-400', bg: 'bg-yellow-400/10', icon: Clock },
  EXCHANGE: { label: 'Processing',        color: 'text-blue-400',   bg: 'bg-blue-400/10',   icon: Loader2 },
  DONE:     { label: 'Completed',         color: 'text-green-400',  bg: 'bg-green-400/10',  icon: CheckCircle2 },
  EXPIRED:  { label: 'Failed / Expired',  color: 'text-red-400',    bg: 'bg-red-400/10',    icon: AlertCircle },
};

export default function TransfiOrderModal({ orderId, paymentUrl, onClose, onComplete }) {
  const [status, setStatus]         = useState('PENDING');
  const [orderData, setOrderData]   = useState(null);
  const [popupOpened, setPopupOpened] = useState(false);
  const pollRef  = useRef(null);
  const popupRef = useRef(null);

  const fetchStatus = useCallback(async () => {
    if (!orderId) return;
    try {
      const res = await base44.functions.invoke('transfi', { action: 'getOrderStatus', orderId });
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
  }, [orderId]);

  useEffect(() => {
    fetchStatus();
    pollRef.current = setInterval(fetchStatus, 8000);
    return () => clearInterval(pollRef.current);
  }, [fetchStatus]);

  // Open payment in a popup window — far more reliable than iframe for payment widgets
  const openPopup = () => {
    // Close existing popup if open
    if (popupRef.current && !popupRef.current.closed) {
      popupRef.current.focus();
      return;
    }

    const width  = 480;
    const height = 700;
    const left   = Math.max(0, (window.screen.width  - width)  / 2);
    const top    = Math.max(0, (window.screen.height - height) / 2);

    const popup = window.open(
      paymentUrl,
      'transfi_payment',
      `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes,toolbar=no,menubar=no,location=no`
    );

    if (!popup) {
      // Popup blocked — fallback to new tab
      window.open(paymentUrl, '_blank', 'noopener');
      return;
    }

    popupRef.current = popup;
    setPopupOpened(true);
    console.log('[TransfiModal] Payment popup opened');

    // Poll until popup closes, then refresh status
    const timer = setInterval(() => {
      if (!popup || popup.closed) {
        clearInterval(timer);
        console.log('[TransfiModal] Payment popup closed — refreshing status');
        fetchStatus();
      }
    }, 500);
  };

  // Auto-open popup on first render
  useEffect(() => {
    // Small delay so the modal animates in first
    const t = setTimeout(openPopup, 400);
    return () => clearTimeout(t);
  }, []);

  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.PENDING;
  const StatusIcon = cfg.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-md bg-card border border-border rounded-2xl overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ${cfg.bg} ${cfg.color}`}>
              <StatusIcon className={`w-3.5 h-3.5 ${status === 'EXCHANGE' ? 'animate-spin' : ''}`} />
              {cfg.label}
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary transition-colors">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {/* Payment window prompt */}
          <div className="rounded-xl border border-border bg-secondary/50 p-5 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
              <CreditCard className="w-6 h-6 text-primary" />
            </div>
            <div>
              <p className="font-semibold text-sm text-foreground">
                {popupOpened ? 'Complete payment in the popup window' : 'Opening payment window…'}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                A secure TransFi payment window has been opened. Complete your payment there — this screen will update automatically.
              </p>
            </div>
            <button
              onClick={openPopup}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {popupOpened ? 'Reopen Payment Window' : 'Open Payment Window'}
            </button>
          </div>

          {/* Status card */}
          <div className={`rounded-xl p-4 border ${cfg.bg} border-current/20`}>
            <div className="flex items-center gap-3">
              <StatusIcon className={`w-7 h-7 ${cfg.color} ${status === 'EXCHANGE' ? 'animate-spin' : ''}`} />
              <div>
                <p className={`font-semibold text-sm ${cfg.color}`}>{cfg.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {status === 'PENDING'  && 'Waiting for your payment to be confirmed'}
                  {status === 'EXCHANGE' && 'Payment received — processing your crypto'}
                  {status === 'DONE'     && 'Crypto has been sent to your wallet!'}
                  {status === 'EXPIRED'  && 'Transaction failed or expired. Please try again.'}
                </p>
              </div>
            </div>
          </div>

          {/* Order details */}
          {orderData && (
            <div className="space-y-2 text-xs">
              {[
                ['Order ID',    orderData.id],
                ['Amount',      `${orderData.fiatAmount} ${orderData.fiatCurrency}`],
                ['Receiving',   `${orderData.cryptoCurrency}${orderData.cryptoNetwork ? ' · ' + orderData.cryptoNetwork : ''}`],
                ['Wallet',      orderData.walletAddress ? orderData.walletAddress.slice(0, 10) + '…' + orderData.walletAddress.slice(-6) : '—'],
                ['Updated',     orderData.lastUpdated ? new Date(orderData.lastUpdated).toLocaleTimeString() : '—'],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="text-foreground font-mono">{value}</span>
                </div>
              ))}
            </div>
          )}

          {/* Refresh */}
          <button
            onClick={fetchStatus}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl border border-border text-xs text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Status
          </button>

          <p className="text-center text-[10px] text-muted-foreground">
            Status updates automatically every 8 seconds · Powered by <span className="text-primary font-semibold">TransFi</span>
          </p>
        </div>
      </motion.div>
    </div>
  );
}