import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, Copy, Check, Loader2, Clock, CheckCircle2, AlertCircle,
  RefreshCw, ArrowRight, Building2, Hash, User, Banknote
} from 'lucide-react';
import { Button } from '@/components/ui/button';

const STATUS_CONFIG = {
  PENDING:    { label: 'Awaiting Payment',    color: 'text-yellow-400', bg: 'bg-yellow-400/10 border-yellow-400/30', icon: Clock },
  PROCESSING: { label: 'Payment Received',    color: 'text-blue-400',   bg: 'bg-blue-400/10 border-blue-400/30',    icon: RefreshCw },
  DONE:       { label: 'Crypto Sent!',        color: 'text-green-400',  bg: 'bg-green-400/10 border-green-400/30',  icon: CheckCircle2 },
  FAILED:     { label: 'Order Failed',        color: 'text-red-400',    bg: 'bg-red-400/10 border-red-400/30',      icon: AlertCircle },
};

const STEPS = [
  { key: 'PENDING',    label: 'Make Bank Transfer' },
  { key: 'PROCESSING', label: 'Payment Confirmed' },
  { key: 'DONE',       label: 'Crypto Delivered' },
];

function CopyBtn({ text }) {
  const [copied, setCopied] = useState(false);
  const handle = async () => {
    await navigator.clipboard.writeText(String(text));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={handle}
      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-secondary hover:bg-muted transition-colors flex-shrink-0 text-xs font-medium text-muted-foreground hover:text-foreground">
      {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? 'Copied!' : 'Copy'}
    </button>
  );
}

function InfoRow({ icon: Icon, label, value, mono, copyable }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-border/50 last:border-0">
      <div className="w-7 h-7 rounded-lg bg-secondary flex items-center justify-center flex-shrink-0 mt-0.5">
        <Icon className="w-3.5 h-3.5 text-muted-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text- text-muted-foreground mb-0.5">{label}</p>
        <p className={`text-sm font-semibold text-foreground break-all ${mono ? 'font-mono' : ''}`}>{value}</p>
      </div>
      {copyable && <CopyBtn text={value} />}
    </div>
  );
}

function Countdown({ expiresAt }) {
  const [remaining, setRemaining] = useState('');
  useEffect(() => {
    if (!expiresAt) return;
    const tick = () => {
      const diff = new Date(expiresAt) - Date.now();
      if (diff <= 0) { setRemaining('Expired'); return; }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setRemaining(h > 0 ? `${h}h ${m}m ${s}s` : `${m}m ${s}s`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);
  if (!expiresAt || !remaining) return null;
  const isExpiring = new Date(expiresAt) - Date.now() < 300000;
  return (
    <div className={`flex items-center gap-1.5 text-xs font-mono font-semibold ${isExpiring ? 'text-red-400' : 'text-yellow-400'}`}>
      <Clock className="w-3.5 h-3.5" />
      {remaining}
    </div>
  );
}

function formatNgn(n) {
  if (!n) return '—';
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 2 }).format(n);
}

const POLL_INTERVAL = 15000;
const PAYMENT_FETCH_RETRIES = 6;
const PAYMENT_RETRY_DELAY = 5000;

export default function QuidaxBuyModal({
  orderId, cryptoCurrency, fiatCurrency = 'NGN', fiatAmount,
  estimatedCrypto, exchangeRate, apiResponse,
  onClose
}) {
  const [status, setStatus] = useState('PENDING');
  const [orderData, setOrderData] = useState(null);
  const [paymentDetails, setPaymentDetails] = useState(null);
  const [paymentLoading, setPaymentLoading] = useState(true);
  const [paymentError, setPaymentError] = useState(false);
  const retryCount = useRef(0);
  const retryTimer = useRef(null);

  const conf = STATUS_CONFIG[status] || STATUS_CONFIG.PENDING;
  const StatusIcon = conf.icon;
  const isTerminal = status === 'DONE' || status === 'FAILED';
  const stepIdx = STEPS.findIndex(s => s.key === status);

  // ── Fetch virtual bank account details ──────────────────────────────────
  const fetchPaymentDetails = useCallback(async () => {
    setPaymentLoading(true);
    setPaymentError(false);
    try {
      const response = await fetch('/.netlify/functions/quidax', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'getBuyPaymentDetails' }),
      });
      if (!response.ok) throw new Error(`getBuyPaymentDetails failed: ${response.status}`);
      const res = await response.json();
      if (res.data?.paymentDetails) {
        setPaymentDetails(res.data.paymentDetails);
        setPaymentLoading(false);
        return true;
      }
      throw new Error('No details returned');
    } catch (_) {
      retryCount.current += 1;
      if (retryCount.current < PAYMENT_FETCH_RETRIES) {
        retryTimer.current = setTimeout(fetchPaymentDetails, PAYMENT_RETRY_DELAY);
      } else {
        setPaymentError(true);
        setPaymentLoading(false);
      }
      return false;
    }
  }, []);

  // ── Poll order status ────────────────────────────────────────────────────
  const pollStatus = useCallback(async () => {
    if (!orderId || isTerminal) return;
    try {
      const response = await fetch('/.netlify/functions/quidax', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'getOrderStatus', orderId }),
      });
      if (!response.ok) throw new Error(`getOrderStatus failed: ${response.status}`);
      const res = await response.json();
      if (res.data?.order) {
        const o = res.data.order;
        setOrderData(o);
        setStatus(o.status || 'PENDING');
      }
    } catch (_) {}
  }, [orderId, isTerminal]);

  useEffect(() => {
    fetchPaymentDetails();
    return () => { if (retryTimer.current) clearTimeout(retryTimer.current); };
  }, []);

  useEffect(() => {
    pollStatus();
    const id = setInterval(pollStatus, POLL_INTERVAL);
    return () => clearInterval(id);
  }, [pollStatus]);

  const handleManualRetry = () => {
    retryCount.current = 0;
    fetchPaymentDetails();
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 40 }}
        className="bg-card border border-border rounded-2xl w-full max-w-md max-h- overflow-y-auto">

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <ArrowRight className="w-5 h-5 text-green-400" />
            <div>
              <h3 className="font-bold text-foreground text-sm">Buy {cryptoCurrency}</h3>
              <p className="text- text-muted-foreground">Transfer NGN to pay for your order</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary transition-colors">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        <div className="p-5 space-y-4">

          {/* Status badge */}
          <div className={`flex items-center justify-between border rounded-xl p-3 ${conf.bg}`}>
            <div className="flex items-center gap-2">
              <StatusIcon className={`w-4 h-4 flex-shrink-0 ${conf.color} ${status === 'PROCESSING' ? 'animate-spin' : ''}`} />
              <span className={`text-sm font-semibold ${conf.color}`}>{conf.label}</span>
            </div>
            {paymentDetails?.expiresAt && status === 'PENDING' && (
              <Countdown expiresAt={paymentDetails.expiresAt} />
            )}
          </div>

          {/* Payment instructions — only when PENDING */}
          {status === 'PENDING' && (
            <div className="space-y-3">
              <div className="bg-blue-400/10 border border-blue-400/30 rounded-xl p-3">
                <p className="text-xs font-bold text-blue-400 mb-0.5">How to complete your order</p>
                <p className="text- text-blue-400/80">
                  Transfer exactly <span className="font-bold text-blue-400">{formatNgn(fiatAmount)}</span> to the bank account below. 
                  Your {cryptoCurrency} will be sent to your wallet automatically after confirmation.
                </p>
              </div>

              {/* Bank account card */}
              <div className="bg-secondary border border-border rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-border/60 flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">Bank Transfer Details</span>
                  <span className="text- text-green-400 font-medium bg-green-400/10 px-2 py-0.5 rounded-full">Use exactly</span>
                </div>

                {paymentLoading ? (
                  <div className="p-6 flex flex-col items-center gap-3">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    <p className="text-xs text-muted-foreground">Generating your payment account…</p>
                    <p className="text- text-muted-foreground/60">This may take a few seconds</p>
                  </div>
                ) : paymentError ? (
                  <div className="p-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0" />
                      <p className="text-xs text-destructive">Could not load payment details.</p>
                    </div>
                    <button onClick={handleManualRetry}
                      className="flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 transition-colors font-medium">
                      <RefreshCw className="w-3 h-3" /> Try again
                    </button>
                  </div>
                ) : paymentDetails ? (
                  <div className="px-4 py-1 divide-y divide-border/40">
                    <InfoRow icon={Building2} label="Bank Name"       value={paymentDetails.bankName}      />
                    <InfoRow icon={Hash}      label="Account Number"  value={paymentDetails.accountNumber} mono copyable />
                    <InfoRow icon={User}      label="Account Name"    value={paymentDetails.accountName}   />
                    <InfoRow icon={Banknote}  label="Amount to Pay"   value={formatNgn(fiatAmount)}        copyable />
                    {paymentDetails.reference && (
                      <InfoRow icon={Hash} label="Payment Reference / Narration" value={paymentDetails.reference} mono copyable />
                    )}
                  </div>
                ) : null}
              </div>

              {/* Amount highlight */}
              <div className="bg-yellow-400/10 border border-yellow-400/30 rounded-xl p-3 flex items-center justify-between">
                <div>
                  <p className="text- text-yellow-400/80 mb-0.5">Transfer exactly</p>
                  <p className="text-lg font-bold text-yellow-400 font-mono">{formatNgn(fiatAmount)}</p>
                </div>
                <CopyBtn text={fiatAmount} />
              </div>
            </div>
          )}

          {/* Processing / Done state */}
          {status === 'PROCESSING' && (
            <div className="bg-blue-400/10 border border-blue-400/30 rounded-xl p-4 text-center space-y-2">
              <Loader2 className="w-6 h-6 animate-spin text-blue-400 mx-auto" />
              <p className="text-sm font-semibold text-blue-400">Payment received!</p>
              <p className="text-xs text-blue-400/80">We're processing your crypto. This usually takes 1–5 minutes.</p>
            </div>
          )}

          {status === 'DONE' && (
            <div className="bg-green-400/10 border border-green-400/30 rounded-xl p-4 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-green-400 mx-auto" />
              <p className="text-sm font-bold text-green-400">Order Complete!</p>
              <p className="text-xs text-green-400/80">
                {estimatedCrypto || orderData?.estimated_crypto || ''} {cryptoCurrency} has been sent to your wallet.
              </p>
            </div>
          )}

          {/* Order summary */}
          <div className="bg-secondary/50 border border-border rounded-xl p-3 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">You pay</span>
              <span className="font-semibold">{formatNgn(fiatAmount)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">You receive (est.)</span>
              <span className="font-semibold text-green-400">
                {estimatedCrypto || orderData?.estimated_crypto || '—'} {cryptoCurrency}
              </span>
            </div>
            {exchangeRate && (
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Rate</span>
                <span className="font-semibold">1 {cryptoCurrency} = {formatNgn(exchangeRate)}</span>
              </div>
            )}
          </div>

          {/* Progress steps */}
          <div className="space-y-2">
            {STEPS.map((step, i) => {
              const done = i < stepIdx || status === 'DONE';
              const cur  = i === stepIdx;
              return (
                <div key={step.key} className="flex items-center gap-3">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text- font-bold border-2 flex-shrink-0 transition-all ${
                    done ? 'bg-green-400/20 border-green-400 text-green-400' :
                    cur  ? 'bg-primary/20 border-primary text-primary animate-pulse' :
                           'bg-secondary border-border text-muted-foreground'
                  }`}>
                    {done ? <Check className="w-3 h-3" /> : i + 1}
                  </div>
                  <p className={`text-xs font-medium ${done ? 'text-green-400' : cur ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {step.label}
                  </p>
                </div>
              );
            })}
          </div>

          <button onClick={pollStatus}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors mx-auto">
            <RefreshCw className="w-3 h-3" /> Refresh status
          </button>
        </div>

        {isTerminal && (
          <div className="p-5 pt-0">
            <Button onClick={onClose} className={`w-full h-11 font-semibold ${status === 'DONE' ? 'bg-green-500 hover:bg-green-600 text-white' : ''}`}>
              {status === 'DONE' ? '🎉 Done' : 'Close'}
            </Button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
