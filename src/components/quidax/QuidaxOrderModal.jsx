import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Copy, Check, Loader2, Clock, CheckCircle2, AlertCircle, RefreshCw, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

const BUY_STATUS_CONFIG = {
  PENDING:    { label: 'Order Pending',     color: 'text-yellow-400', bg: 'bg-yellow-400/10 border-yellow-400/30', icon: Clock },
  PROCESSING: { label: 'Processing',        color: 'text-blue-400',   bg: 'bg-blue-400/10 border-blue-400/30',    icon: RefreshCw },
  DONE:       { label: 'Completed!',        color: 'text-green-400',  bg: 'bg-green-400/10 border-green-400/30',  icon: CheckCircle2 },
  FAILED:     { label: 'Failed',            color: 'text-destructive',bg: 'bg-destructive/10 border-destructive/30', icon: AlertCircle },
};

const SELL_STATUS_CONFIG = {
  AWAITING_DEPOSIT:  { label: 'Awaiting Deposit',       color: 'text-yellow-400', bg: 'bg-yellow-400/10 border-yellow-400/30', icon: Clock },
  PROCESSING_PAYOUT: { label: 'Processing Payout',      color: 'text-blue-400',   bg: 'bg-blue-400/10 border-blue-400/30',    icon: RefreshCw },
  DONE:              { label: 'Payout Sent to Bank!',   color: 'text-green-400',  bg: 'bg-green-400/10 border-green-400/30',  icon: CheckCircle2 },
  FAILED:            { label: 'Order Failed',           color: 'text-destructive',bg: 'bg-destructive/10 border-destructive/30', icon: AlertCircle },
};

function CopyBtn({ text }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-secondary hover:bg-muted transition-colors flex-shrink-0 text-xs font-medium text-muted-foreground hover:text-foreground"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? 'Copied!' : 'Copy'}
    </button>
  );
}

function QRCode({ address, size = 160 }) {
  const url = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(address)}&bgcolor=1a1f36&color=ffffff&margin=2`;
  return (
    <div className="flex justify-center">
      <div className="bg-secondary border border-border rounded-2xl p-3 inline-block">
        <img
          src={url}
          alt="QR Code"
          width={size}
          height={size}
          className="rounded-xl block"
        />
      </div>
    </div>
  );
}

function formatFiat(n, currency = 'NGN') {
  if (!n) return '—';
  return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 2 }).format(n);
}

const BUY_STEPS  = ['PENDING', 'PROCESSING', 'DONE'];
const SELL_STEPS = ['AWAITING_DEPOSIT', 'PROCESSING_PAYOUT', 'DONE'];

export default function QuidaxOrderModal({
  orderId, type, cryptoCurrency, fiatCurrency = 'NGN', fiatAmount, cryptoAmount,
  depositAddress: initialDepositAddress, depositMemo: initialDepositMemo,
  estimatedCrypto, estimatedNgn, exchangeRate,
  onClose
}) {
  const [status, setStatus]         = useState(type === 'sell' ? 'AWAITING_DEPOSIT' : 'PENDING');
  const [orderData, setOrderData]   = useState(null);
  const [depositAddress, setDepositAddress] = useState(initialDepositAddress || '');
  const [depositMemo, setDepositMemo]       = useState(initialDepositMemo || '');
  const [addrLoading, setAddrLoading]       = useState(!initialDepositAddress && type === 'sell');
  const [addrError, setAddrError]           = useState(false);

  const isSell = type === 'sell';
  const statusConf = (isSell ? SELL_STATUS_CONFIG : BUY_STATUS_CONFIG)[status]
    || (isSell ? SELL_STATUS_CONFIG.AWAITING_DEPOSIT : BUY_STATUS_CONFIG.PENDING);
  const StatusIcon = statusConf.icon;
  const steps = isSell ? SELL_STEPS : BUY_STEPS;

  const poll = useCallback(async () => {
    if (!orderId) return;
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
        setStatus(o.status || (isSell ? 'AWAITING_DEPOSIT' : 'PENDING'));
        if (o.deposit_address && !depositAddress) {
          setDepositAddress(o.deposit_address);
          setAddrLoading(false);
          setAddrError(false);
        }
        if (o.deposit_memo && !depositMemo) setDepositMemo(o.deposit_memo);
      }
    } catch (_) {}
  }, [orderId, isSell, depositAddress, depositMemo]);

  // Dedicated deposit address fetch — called on mount for sell orders with no address
  const fetchDepositAddress = useCallback(async () => {
    if (!isSell || !cryptoCurrency) return;
    setAddrLoading(true);
    setAddrError(false);
    try {
      const response = await fetch('/.netlify/functions/quidax', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'getDepositAddress',
          currency: cryptoCurrency,
        }),
      });
      if (!response.ok) throw new Error(`getDepositAddress failed: ${response.status}`);
      const res = await response.json();
      if (res.data?.depositAddress) {
        setDepositAddress(res.data.depositAddress);
        setDepositMemo(res.data.depositMemo || '');
        setAddrLoading(false);
        setAddrError(false);
      } else {
        throw new Error('No address in response');
      }
    } catch (_) {
      setAddrError(true);
      setAddrLoading(false);
    }
  }, [isSell, cryptoCurrency]);

  useEffect(() => {
    poll();
    const interval = setInterval(poll, 15000);
    return () => clearInterval(interval);
  }, [poll]);

  // If sell order has no address on open, fetch it directly
  useEffect(() => {
    if (isSell && !initialDepositAddress) {
      fetchDepositAddress();
    }
  }, []);

  const isTerminal = status === 'DONE' || status === 'FAILED';
  const showDeposit = isSell && status !== 'DONE' && status !== 'FAILED';

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 40 }}
        className="bg-card border border-border rounded-2xl w-full max-w-md max-h- overflow-y-auto">

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <ArrowRight className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-foreground">
              {isSell ? 'Sell' : 'Buy'} {cryptoCurrency} → {fiatCurrency}
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary transition-colors">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {/* Status Badge */}
        <div className={`mx-5 mt-4 flex items-center gap-3 border rounded-xl p-3 ${statusConf.bg}`}>
          <StatusIcon className={`w-5 h-5 flex-shrink-0 ${statusConf.color} ${status === 'PROCESSING' || status === 'PROCESSING_PAYOUT' ? 'animate-spin' : ''}`} />
          <p className={`text-sm font-semibold ${statusConf.color}`}>{statusConf.label}</p>
        </div>

        <div className="p-5 space-y-4">

          {/* ── SELL DEPOSIT INSTRUCTIONS ── */}
          {showDeposit && (
            <div className="space-y-4">
              {/* Amount to send */}
              <div className="bg-yellow-400/10 border border-yellow-400/30 rounded-xl p-3.5">
                <p className="text-sm font-bold text-yellow-400">
                  Send exactly {cryptoAmount} {cryptoCurrency}
                </p>
                <p className="text-xs text-yellow-400/80 mt-1">
                  Send only {cryptoCurrency} to the address below. Your bank payout will be processed after network confirmation.
                </p>
              </div>

              {/* Deposit Address */}
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">
                  Deposit Address <span className="text-primary">({cryptoCurrency})</span>
                </p>
                {depositAddress ? (
                  <>
                    <div className="bg-secondary border border-border rounded-xl px-3.5 py-3 flex items-start gap-2">
                      <code className="text-xs font-mono text-foreground break-all flex-1 leading-relaxed">
                        {depositAddress}
                      </code>
                      <CopyBtn text={depositAddress} />
                    </div>
                    <div className="mt-3">
                      <QRCode address={depositAddress} size={160} />
                    </div>
                  </>
                ) : addrError ? (
                  <div className="bg-secondary border border-destructive/40 rounded-xl p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0" />
                      <p className="text-xs text-destructive">Could not retrieve deposit address.</p>
                    </div>
                    <button
                      onClick={fetchDepositAddress}
                      className="flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 transition-colors font-medium"
                    >
                      <RefreshCw className="w-3 h-3" /> Retry
                    </button>
                  </div>
                ) : (
                  <div className="bg-secondary border border-border rounded-xl p-4 flex items-center gap-3">
                    <Loader2 className="w-4 h-4 animate-spin text-primary flex-shrink-0" />
                    <p className="text-xs text-muted-foreground">Generating deposit address…</p>
                  </div>
                )}
              </div>

              {/* Memo / Tag */}
              {depositMemo && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-2">
                    Memo / Tag <span className="text-destructive font-semibold">(required)</span>
                  </p>
                  <div className="bg-secondary border border-destructive/40 rounded-xl px-3.5 py-3 flex items-center gap-2">
                    <code className="text-xs font-mono text-foreground flex-1">{depositMemo}</code>
                    <CopyBtn text={depositMemo} />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── BUY SUMMARY ── */}
          {!isSell && (
            <div className="bg-secondary/60 border border-border rounded-xl p-3 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">You pay</span>
                <span className="font-semibold">{fiatAmount ? formatFiat(fiatAmount, fiatCurrency) : '—'}</span>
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
                  <span className="font-semibold">1 {cryptoCurrency} = {formatFiat(exchangeRate, fiatCurrency)}</span>
                </div>
              )}
            </div>
          )}

          {/* ── SELL SUMMARY ── */}
          {isSell && (
            <div className="bg-secondary/60 border border-border rounded-xl p-3 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">You sell</span>
                <span className="font-semibold">{cryptoAmount} {cryptoCurrency}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">You receive (est.)</span>
                <span className="font-semibold text-accent">
                  {estimatedNgn
                    ? formatFiat(estimatedNgn, fiatCurrency)
                    : orderData?.estimated_fiat
                      ? formatFiat(orderData.estimated_fiat, fiatCurrency)
                      : '—'}
                </span>
              </div>
              {(exchangeRate || orderData?.exchange_rate) && (
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Rate</span>
                  <span className="font-semibold">
                    1 {cryptoCurrency} = {formatFiat(exchangeRate || orderData?.exchange_rate, fiatCurrency)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* ── PROGRESS STEPS ── */}
          <div className="space-y-2">
            {steps.map((step, i) => {
              const idx = steps.indexOf(status);
              const isDone = i < idx || status === 'DONE';
              const isCur  = i === idx;
              const labels = isSell
                ? ['Awaiting Deposit', 'Processing Payout', 'Payout Sent']
                : ['Order Placed', 'Processing', 'Completed'];
              return (
                <div key={step} className="flex items-center gap-3">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text- font-bold border-2 flex-shrink-0 transition-all ${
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
