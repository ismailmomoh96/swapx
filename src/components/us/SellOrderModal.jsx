import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Copy, Check, Loader2, ExternalLink, ArrowDownToLine, Clock, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

const SELL_STEPS = [
  { key: 'AWAITING_DEPOSIT',  label: 'Awaiting Deposit' },
  { key: 'CRYPTO_RECEIVED',   label: 'Crypto Received' },
  { key: 'PROCESSING_PAYOUT', label: 'Processing Payout' },
  { key: 'DONE',              label: 'Payout Sent' },
];

const STATUS_CONFIG = {
  AWAITING_DEPOSIT:  { label: 'Awaiting Deposit',   color: 'text-yellow-400', bg: 'bg-yellow-400/10 border-yellow-400/30', icon: Clock, spin: false },
  CRYPTO_RECEIVED:   { label: 'Crypto Received',    color: 'text-blue-400',   bg: 'bg-blue-400/10 border-blue-400/30',     icon: RefreshCw, spin: true },
  PROCESSING_PAYOUT: { label: 'Processing Payout',  color: 'text-primary',    bg: 'bg-primary/10 border-primary/30',       icon: Loader2, spin: true },
  EXCHANGE:          { label: 'Converting',          color: 'text-primary',    bg: 'bg-primary/10 border-primary/30',       icon: RefreshCw, spin: true },
  DONE:              { label: 'Completed',           color: 'text-green-400',  bg: 'bg-green-400/10 border-green-400/30',   icon: CheckCircle2, spin: false },
  FAILED:            { label: 'Failed',              color: 'text-destructive',bg: 'bg-destructive/10 border-destructive/30', icon: AlertCircle, spin: false },
  EXPIRED:           { label: 'Expired',             color: 'text-muted-foreground', bg: 'bg-secondary border-border', icon: AlertCircle, spin: false },
};

function CopyButton({ text, className = '' }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={handleCopy} className={`p-1.5 rounded-lg hover:bg-secondary transition-colors flex-shrink-0 ${className}`}>
      {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
    </button>
  );
}

export default function SellOrderModal({ orderId, paymentUrl, depositAddress, depositMemo, cryptoCurrency, cryptoAmount, onClose, onComplete }) {
  const [status, setStatus]       = useState('AWAITING_DEPOSIT');
  const [orderData, setOrderData] = useState(null);
  const [activeTab, setActiveTab] = useState('deposit');

  const pollStatus = useCallback(async () => {
    if (!orderId) return;
    try {
      const r = await fetch('/.netlify/functions/sellOrder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'getSellOrderStatus', orderId }),
      });
      const res = await r.json();
      if (res.data) {
        setOrderData(res.data);
        setStatus(res.data.status || 'AWAITING_DEPOSIT');
        if (res.data.status === 'DONE') onComplete?.();
      }
    } catch {}
  }, [orderId, onComplete]);

  useEffect(() => {
    pollStatus();
    const interval = setInterval(pollStatus, 15000);
    return () => clearInterval(interval);
  }, [pollStatus]);

  const config = STATUS_CONFIG[status] || STATUS_CONFIG.AWAITING_DEPOSIT;
  const StatusIcon = config.icon;
  const isTerminal = status === 'DONE' || status === 'FAILED' || status === 'EXPIRED';
  const statusOrder = ['AWAITING_DEPOSIT', 'CRYPTO_RECEIVED', 'PROCESSING_PAYOUT', 'DONE'];
  const currentStepIdx = statusOrder.indexOf(status);

  const tabs = [
    { id: 'deposit', label: 'Deposit' },
    { id: 'status',  label: 'Progress' },
    ...(paymentUrl ? [{ id: 'widget', label: 'Widget' }] : []),
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 40 }}
        transition={{ duration: 0.2 }}
        className="bg-card border border-border rounded-3xl w-full max-w-md max-h- overflow-y-auto shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
              <ArrowDownToLine className="w-4 h-4 text-primary" />
            </div>
            <div>
              <p className="font-bold text-foreground text-sm">Sell {cryptoCurrency}</p>
              <p className="text-xs text-muted-foreground">SwapX Order</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${config.bg} ${config.color}`}>
              <StatusIcon className={`w-3 h-3 ${config.spin ? 'animate-spin' : ''}`} />
              {config.label}
            </div>
            <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-secondary transition-colors">
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* Amount summary */}
        <div className="mx-5 mt-4 bg-secondary/40 border border-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Sending</p>
            <p className="text-xl font-space font-bold text-foreground">{cryptoAmount} <span className="text-muted-foreground text-sm">{cryptoCurrency}</span></p>
          </div>
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
            <ArrowDownToLine className="w-4 h-4 text-primary" />
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Receiving</p>
            <p className="text-xl font-space font-bold text-primary">{orderData?.fiatCurrency || '—'}</p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex gap-0 mx-5 mt-4 bg-secondary/60 rounded-xl p-1">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${
                activeTab === tab.id ? 'bg-card text-foreground shadow-sm border border-border' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-4">
          <AnimatePresence mode="wait">
            {/* Deposit Tab */}
            {activeTab === 'deposit' && (
              <motion.div key="deposit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
                {/* Instruction banner */}
                <div className="flex items-start gap-2 bg-yellow-400/10 border border-yellow-400/30 rounded-xl px-3 py-3">
                  <AlertCircle className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-yellow-400 font-semibold">Send exactly {cryptoAmount} {cryptoCurrency}</p>
                    <p className="text-xs text-yellow-400/70 mt-0.5">Do not send any other amount or coin.</p>
                  </div>
                </div>

                {depositAddress ? (
                  <>
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-1.5">Deposit Address ({cryptoCurrency})</p>
                      <div className="bg-secondary border border-border rounded-xl px-3 py-3 flex items-center gap-2">
                        <code className="text-xs text-foreground break-all flex-1 leading-relaxed">{depositAddress}</code>
                        <CopyButton text={depositAddress} />
                      </div>
                    </div>

                    {depositMemo && (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1.5">Memo / Tag <span className="text-destructive font-bold">(required)</span></p>
                        <div className="bg-secondary border border-destructive/40 rounded-xl px-3 py-3 flex items-center gap-2">
                          <code className="text-xs text-foreground flex-1 font-mono">{depositMemo}</code>
                          <CopyButton text={depositMemo} />
                        </div>
                        <p className="text-xs text-destructive mt-1">⚠ Missing memo = lost funds</p>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex items-center gap-3 bg-secondary/40 border border-border rounded-xl p-4">
                    <Loader2 className="w-5 h-5 animate-spin text-primary flex-shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-foreground">Generating deposit address…</p>
                      <p className="text-xs text-muted-foreground mt-0.5">This may take a few seconds.</p>
                    </div>
                  </div>
                )}

                {paymentUrl && (
                  <button onClick={() => window.open(paymentUrl, '_blank')} className="w-full flex items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors py-1">
                    <ExternalLink className="w-3 h-3" /> Open full checkout page
                  </button>
                )}
              </motion.div>
            )}

            {/* Progress Tab */}
            {activeTab === 'status' && (
              <motion.div key="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3">
                {/* Status card */}
                <div className={`rounded-2xl p-4 border ${config.bg}`}>
                  <div className="flex items-center gap-3">
                    <StatusIcon className={`w-7 h-7 ${config.color} ${config.spin ? 'animate-spin' : ''}`} />
                    <div>
                      <p className={`font-semibold text-sm ${config.color}`}>{config.label}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {status === 'AWAITING_DEPOSIT' && 'Send crypto to the deposit address to continue.'}
                        {status === 'CRYPTO_RECEIVED' && 'Crypto received — initiating your fiat payout.'}
                        {status === 'PROCESSING_PAYOUT' && 'Processing your payout. Funds will arrive shortly.'}
                        {status === 'DONE' && 'Your fiat payout has been sent successfully!'}
                        {(status === 'FAILED' || status === 'EXPIRED') && 'This order has ended. Please create a new one if needed.'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Steps */}
                <div className="space-y-2">
                  {SELL_STEPS.map((step, i) => {
                    const isDone    = i < currentStepIdx || status === 'DONE';
                    const isCurrent = i === currentStepIdx && status !== 'DONE';
                    return (
                      <div key={step.key} className="flex items-center gap-3">
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold border-2 transition-all ${
                          isDone    ? 'bg-green-400/20 border-green-400 text-green-400' :
                          isCurrent ? 'bg-primary/20 border-primary text-primary animate-pulse' :
                                      'bg-secondary border-border text-muted-foreground'
                        }`}>
                          {isDone ? '✓' : i + 1}
                        </div>
                        <div className="flex-1">
                          <p className={`text-sm font-medium ${isDone ? 'text-green-400' : isCurrent ? 'text-foreground' : 'text-muted-foreground'}`}>
                            {step.label}
                          </p>
                        </div>
                        {isCurrent && <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />}
                      </div>
                    );
                  })}
                </div>

                {(status === 'FAILED' || status === 'EXPIRED') && (
                  <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-3">
                    <p className="text-xs text-destructive font-semibold">Order {status}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Please create a new order or contact support.</p>
                  </div>
                )}

                <button onClick={() => pollStatus()} className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-border text-xs text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all">
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh status
                </button>
              </motion.div>
            )}

            {/* Widget Tab */}
            {activeTab === 'widget' && paymentUrl && (
              <motion.div key="widget" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <iframe
                  src={paymentUrl}
                  title="SwapX Sell"
                  className="w-full rounded-2xl border border-border"
                  style={{ height: '440px' }}
                  allow="camera; microphone; payment"
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {isTerminal && status === 'DONE' && (
          <div className="px-5 pb-5">
            <Button onClick={onClose} className="w-full h-11 font-semibold bg-green-500 hover:bg-green-600 text-white">
              Done ✓
            </Button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
