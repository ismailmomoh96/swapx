import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Copy, Check, Loader2, Clock, CheckCircle2, AlertCircle, RefreshCw, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';

const BUY_STATUS_CONFIG = {
  PENDING:    { label: 'Order Pending',     color: 'text-yellow-400', bg: 'bg-yellow-400/10 border-yellow-400/30', icon: Clock },
  PROCESSING: { label: 'Processing',        color: 'text-blue-400',   bg: 'bg-blue-400/10 border-blue-400/30',    icon: RefreshCw },
  DONE:       { label: 'Completed!',        color: 'text-green-400',  bg: 'bg-green-400/10 border-green-400/30',  icon: CheckCircle2 },
  FAILED:     { label: 'Failed',            color: 'text-destructive',bg: 'bg-destructive/10 border-destructive/30', icon: AlertCircle },
};

const SELL_STATUS_CONFIG = {
  AWAITING_DEPOSIT:  { label: 'Send Crypto to Deposit Address', color: 'text-yellow-400', bg: 'bg-yellow-400/10 border-yellow-400/30', icon: Clock },
  PROCESSING_PAYOUT: { label: 'Processing NGN Payout',          color: 'text-blue-400',   bg: 'bg-blue-400/10 border-blue-400/30',    icon: RefreshCw },
  DONE:              { label: 'NGN Sent to Bank!',               color: 'text-green-400',  bg: 'bg-green-400/10 border-green-400/30',  icon: CheckCircle2 },
  FAILED:            { label: 'Order Failed',                    color: 'text-destructive',bg: 'bg-destructive/10 border-destructive/30', icon: AlertCircle },
};

function CopyBtn({ text }) {
  const [copied, setCopied] = useState(false);
  return (
    <button onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="p-1.5 rounded-lg hover:bg-secondary transition-colors flex-shrink-0">
      {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
    </button>
  );
}

function formatNgn(n) {
  if (!n) return '—';
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 2 }).format(n);
}

const BUY_STEPS  = ['PENDING', 'PROCESSING', 'DONE'];
const SELL_STEPS = ['AWAITING_DEPOSIT', 'PROCESSING_PAYOUT', 'DONE'];

export default function QuidaxOrderModal({
  orderId, type, cryptoCurrency, fiatAmount, cryptoAmount,
  depositAddress, depositMemo, estimatedCrypto, estimatedNgn, exchangeRate,
  onClose
}) {
  const [status, setStatus]     = useState(type === 'sell' ? 'AWAITING_DEPOSIT' : 'PENDING');
  const [orderData, setOrderData] = useState(null);

  const isSell = type === 'sell';
  const statusConf = (isSell ? SELL_STATUS_CONFIG : BUY_STATUS_CONFIG)[status] || (isSell ? SELL_STATUS_CONFIG.AWAITING_DEPOSIT : BUY_STATUS_CONFIG.PENDING);
  const StatusIcon = statusConf.icon;
  const steps = isSell ? SELL_STEPS : BUY_STEPS;

  const poll = useCallback(async () => {
    if (!orderId) return;
    try {
      const res = await base44.functions.invoke('quidax', { action: 'getOrderStatus', orderId });
      if (res.data?.order) {
        setOrderData(res.data.order);
        setStatus(res.data.order.status || (isSell ? 'AWAITING_DEPOSIT' : 'PENDING'));
      }
    } catch (_) {}
  }, [orderId, isSell]);

  useEffect(() => {
    poll();
    const interval = setInterval(poll, 15000);
    return () => clearInterval(interval);
  }, [poll]);

  const isTerminal = status === 'DONE' || status === 'FAILED';

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 40 }}
        className="bg-card border border-border rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <ArrowRight className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-foreground">{isSell ? 'Sell' : 'Buy'} Order — {cryptoCurrency}/NGN</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary transition-colors">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {/* Status */}
        <div className={`mx-5 mt-4 flex items-start gap-3 border rounded-xl p-3 ${statusConf.bg}`}>
          <StatusIcon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${statusConf.color} ${status === 'PROCESSING' || status === 'PROCESSING_PAYOUT' ? 'animate-spin' : ''}`} />
          <div>
            <p className={`text-sm font-semibold ${statusConf.color}`}>{statusConf.label}</p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* SELL — Deposit Instructions */}
          {isSell && depositAddress && status === 'AWAITING_DEPOSIT' && (
            <div className="space-y-3">
              <div className="bg-yellow-400/10 border border-yellow-400/30 rounded-xl p-3">
                <p className="text-xs text-yellow-400 font-semibold">Send exactly {cryptoAmount} {cryptoCurrency}</p>
                <p className="text-xs text-yellow-400/80 mt-0.5">Send only {cryptoCurrency} to this address. NGN will be sent to your bank after confirmation.</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1.5">Deposit Address ({cryptoCurrency})</p>
                <div className="bg-secondary border border-border rounded-xl px-3 py-3 flex items-center gap-2">
                  <code className="text-xs text-foreground break-all flex-1">{depositAddress}</code>
                  <CopyBtn text={depositAddress} />
                </div>
              </div>
              {depositMemo && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1.5">Memo / Tag <span className="text-destructive">(required)</span></p>
                  <div className="bg-secondary border border-destructive/40 rounded-xl px-3 py-2.5 flex items-center gap-2">
                    <code className="text-xs text-foreground flex-1">{depositMemo}</code>
                    <CopyBtn text={depositMemo} />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* BUY — Order Summary */}
          {!isSell && (
            <div className="bg-secondary/60 border border-border rounded-xl p-3 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">You pay</span>
                <span className="font-semibold">{fiatAmount ? formatNgn(fiatAmount) : '—'}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">You receive (est.)</span>
                <span className="font-semibold text-green-400">{estimatedCrypto || orderData?.estimated_crypto || '—'} {cryptoCurrency}</span>
              </div>
              {exchangeRate && (
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Rate</span>
                  <span className="font-semibold">1 {cryptoCurrency} = {formatNgn(exchangeRate)}</span>
                </div>
              )}
            </div>
          )}

          {/* Sell Summary */}
          {isSell && (
            <div className="bg-secondary/60 border border-border rounded-xl p-3 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">You sell</span>
                <span className="font-semibold">{cryptoAmount} {cryptoCurrency}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">You receive (est.)</span>
                <span className="font-semibold text-accent">{estimatedNgn ? formatNgn(estimatedNgn) : '—'}</span>
              </div>
            </div>
          )}

          {/* Progress Steps */}
          <div className="space-y-2">
            {steps.map((step, i) => {
              const idx = steps.indexOf(status);
              const isDone = i < idx || status === 'DONE';
              const isCur  = i === idx;
              const labels = isSell
                ? ['Awaiting Deposit', 'Processing Payout', 'NGN Sent']
                : ['Order Placed', 'Processing', 'Completed'];
              return (
                <div key={step} className="flex items-center gap-3">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold border-2 flex-shrink-0 transition-all ${
                    isDone ? 'bg-green-400/20 border-green-400 text-green-400' :
                    isCur  ? 'bg-primary/20 border-primary text-primary animate-pulse' :
                             'bg-secondary border-border text-muted-foreground'
                  }`}>
                    {isDone ? <Check className="w-3 h-3" /> : i + 1}
                  </div>
                  <p className={`text-xs font-medium ${isDone ? 'text-green-400' : isCur ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {labels[i]}
                  </p>
                </div>
              );
            })}
          </div>

          <button onClick={poll} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors mx-auto">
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