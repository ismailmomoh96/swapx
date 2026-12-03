import { useState, useEffect, useRef } from 'react';
import {
  RefreshCw, CheckCircle2, Clock, AlertCircle, ExternalLink, Loader2,
  ArrowDownToLine, Timer, Hash, Calendar, Network as NetworkIcon, Percent, Receipt,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { networkLabel, coinByCode } from '@/config/rampConfig';
import { formatTransactionError } from '@/lib/quoteErrors';
import RampCopyButton from './RampCopyButton';
import RampTimeline from './RampTimeline';

const STATUS_CONFIG = {
  initiated:        { label: 'Awaiting Payment', color: 'text-yellow-400 bg-yellow-400/10',  icon: Clock },
  pending_payment:  { label: 'Awaiting Payment', color: 'text-yellow-400 bg-yellow-400/10',  icon: Clock },
  processing:       { label: 'Processing',       color: 'text-purple-400 bg-purple-400/10', icon: RefreshCw },
  completed:        { label: 'Completed',        color: 'text-green-400 bg-green-400/10',   icon: CheckCircle2 },
  failed:           { label: 'Failed',            color: 'text-red-400 bg-red-400/10',       icon: AlertCircle },
  expired:          { label: 'Expired',            color: 'text-muted-foreground bg-secondary', icon: AlertCircle },
};

// Buy flow timeline stages.
const BUY_STAGES = [
  { key: 'awaiting_payment', label: 'Awaiting Payment' },
  { key: 'payment_received', label: 'Payment Received' },
  { key: 'processing', label: 'Processing' },
  { key: 'sending', label: 'Sending Crypto' },
  { key: 'completed', label: 'Completed' },
];
// Quidax collapses buy progress into a few statuses; map them onto the timeline.
const BUY_ACTIVE = { initiated: 0, pending_payment: 0, processing: 2 };

const EXPIRY_MS = 30 * 60 * 1000;

function fmtTime(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function DetailRow({ icon: Icon, label, value, copyValue, copyLabel }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-1.5 text-muted-foreground flex-shrink-0">
        {Icon && <Icon className="w-3.5 h-3.5" />}{label}
      </span>
      <span className="flex items-center gap-2 min-w-0">
        <span className="font-semibold text-foreground text-right break-words min-w-0">{value || '—'}</span>
        {copyValue && <RampCopyButton value={copyValue} label={copyLabel} />}
      </span>
    </div>
  );
}

export default function RampTransactionStatus({ reference, side = 'buy', initialData, onNew }) {
  const [txn, setTxn] = useState(initialData || null);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState('');
  const [pollError, setPollError] = useState('');
  const [now, setNow] = useState(Date.now());

  const statusRef = useRef(initialData?.status);
  const txnRef = useRef(initialData || null);
  const expiredRef = useRef(false);
  const mountMsRef = useRef(Date.now());

  useEffect(() => { statusRef.current = txn?.status; }, [txn?.status]);
  useEffect(() => { txnRef.current = txn; }, [txn]);

  // 1s tick for the countdown timer.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // ── Polling logic (unchanged: merchant_reference only, full logging) ──
  const fetchStatus = async () => {
    setLoading(true); setError(''); setPollError('');
    const action = side === 'buy' ? 'track-on-ramp' : 'track-off-ramp';
    const mr = txnRef.current?.merchantReference || initialData?.merchantReference || '';
    const reqPayload = { action, merchantReference: mr, reference: mr };
    console.log('[Quidax Buy] poll →', { action, merchantReference: mr, referenceProp: reference, initialDataMr: initialData?.merchantReference, txnMr: txnRef.current?.merchantReference });
    if (!mr) {
      const reason = 'Merchant reference missing — cannot poll (reference prop was a Quidax TRX- ref, not the merchant_reference).';
      console.error('[Quidax Buy] UI falling back to "Couldn\'t refresh status" because:', reason);
      if (txnRef.current) setPollError(reason); else setError(reason);
      setLoading(false);
      return;
    }
    try {
      const response = await fetch('/.netlify/functions/quidaxRamp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reqPayload),
      });
      if (!response.ok) throw new Error(`${action} failed: ${response.status}`);
      const res = await response.json();
      const d = res.data || res;
      console.log('[Quidax Buy] poll ←', { ok: d?.ok, status: d?.status, rampStatus: d?.rampStatus, httpStatus: d?.httpStatus, error: d?.error, raw: d?.raw });
      if (d?.ok) {
        setTxn(prev => ({ ...prev, ...d, reference: prev?.reference || d.reference }));
      } else {
        const realError = d?.error || (d?.detail ? JSON.stringify(d.detail) : 'Could not refresh status');
        console.error('[Quidax Buy] UI falling back to "Couldn\'t refresh status" because backend returned ok=false:', { stage: d?.stage || 'transaction status polling', action, merchantReference: mr, error: realError, httpStatus: d?.httpStatus, detail: d?.detail });
        if (txnRef.current) setPollError(realError); else setError(realError);
      }
    } catch (e) {
      const realError = formatTransactionError(e);
      console.error('[Quidax Buy] UI falling back to "Couldn\'t refresh status" because fetch threw:', { action, merchantReference: mr, message: e?.message, error: realError, stack: e?.stack });
      if (txnRef.current) setPollError(realError); else setError(realError);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchStatus();
    const id = setInterval(() => {
      if (['completed', 'failed', 'expired'].includes(statusRef.current) || expiredRef.current) {
        clearInterval(id); return;
      }
      fetchStatus();
    }, 10000);
    return () => clearInterval(id);
  }, [reference]);

  // ── Derived state ──
  const status = txn?.status || 'initiated';

  // Expiry: use Quidax created_at + 30 min (Quidax doesn't return an expiry).
  const createdMs = txn?.createdAt ? new Date(txn.createdAt).getTime() : mountMsRef.current;
  const expiresAt = createdMs + EXPIRY_MS;
  const timeLeft = Math.max(0, expiresAt - now);
  const expired = timeLeft <= 0 && status !== 'completed';
  expiredRef.current = expired;

  const displayStatus = expired ? 'expired' : status;
  const displayCfg = STATUS_CONFIG[displayStatus] || STATUS_CONFIG.initiated;
  const isDisplayTerminal = ['completed', 'failed', 'expired'].includes(displayStatus);

  const activeIndex = isDisplayTerminal && displayStatus === 'completed'
    ? BUY_STAGES.length
    : isDisplayTerminal ? 0 : (BUY_ACTIVE[displayStatus] ?? 0);
  const timelineFailed = displayStatus === 'failed' || displayStatus === 'expired';

  const coinObj = coinByCode(txn?.cryptoCurrency || 'usdt');
  const fiatCurrency = (txn?.fiatCurrency || 'ngn').toLowerCase();
  const fiatSymbol = fiatCurrency === 'ghs' ? '₵' : '₦';
  const cryptoSym = coinObj?.symbol || 'USDT';
  const rate = (txn?.fiatAmount && txn?.cryptoAmount && parseFloat(txn.cryptoAmount) > 0)
    ? parseFloat(txn.fiatAmount) / parseFloat(txn.cryptoAmount) : null;

  const mm = Math.floor(timeLeft / 60000);
  const ss = Math.floor((timeLeft % 60000) / 1000);
  const timeStr = `${mm}:${ss.toString().padStart(2, '0')}`;
  const lowTime = !expired && timeLeft <= 5 * 60 * 1000;

  // Loading skeleton (only before any data is available).
  if (!txn) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="w-12 h-12 rounded-2xl bg-secondary mx-auto" />
        <div className="h-4 w-1/2 bg-secondary rounded mx-auto" />
        <div className="h-12 bg-secondary rounded-xl" />
        <div className="h-40 bg-secondary rounded-xl" />
        <div className="h-28 bg-secondary rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col items-center text-center gap-2">
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${displayCfg.color}`}>
          {loading && !txn ? <Loader2 className="w-6 h-6 animate-spin" /> : <displayCfg.icon className="w-6 h-6" />}
        </div>
        <div className="min-w-0 w-full">
          <h3 className="font-space font-bold text-lg text-foreground">{displayCfg.label}</h3>
          <div className="flex items-center justify-center gap-1.5 mt-0.5 min-w-0">
            <p className="text-xs text-muted-foreground font-mono break-all max-w- sm:max-w-none">{txn?.reference || reference}</p>
            {(txn?.reference || reference) && <RampCopyButton value={txn?.reference || reference} label="Reference ID" />}
          </div>
        </div>
      </div>

      {/* Countdown */}
      {!isDisplayTerminal && (
        <div className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 border ${lowTime ? 'bg-red-400/5 border-red-400/20' : 'bg-secondary/50 border-border'}`}>
          <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Timer className="w-3.5 h-3.5" /> Time remaining
          </span>
          <span className={`font-mono font-bold text-sm ${lowTime ? 'text-red-400' : 'text-foreground'}`}>
            {expired ? 'Expired' : timeStr}
          </span>
        </div>
      )}

      {/* Status badge + auto-refresh indicator */}
      <div className="flex items-center justify-between bg-secondary/50 border border-border rounded-xl px-3 py-2.5">
        <span className={`text-xs px-2.5 py-1 rounded-lg font-semibold ${displayCfg.color}`}>{displayCfg.label}</span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className={`w-1.5 h-1.5 rounded-full ${loading ? 'bg-primary animate-pulse' : 'bg-green-400'}`} />
          {loading ? 'Syncing' : 'Auto · 10s'}
        </span>
      </div>

      {/* Transient sync issue — keep last status, retry silently */}
      {pollError && !error && (
        <p className="text- text-muted-foreground/70 text-center">Last sync unavailable — retrying automatically…</p>
      )}

      {/* Timeline */}
      <div className="bg-secondary/40 border border-border rounded-xl p-4">
        <RampTimeline stages={BUY_STAGES} activeIndex={activeIndex} isTerminal={isDisplayTerminal} failed={timelineFailed} />
      </div>

      {/* Action area (non-terminal) */}
      {!isDisplayTerminal && (
        <>
          {txn?.paymentUrl && (
            <a href={txn.paymentUrl} target="_blank" rel="noopener noreferrer" className="block">
              <Button className="w-full h-11 font-semibold glow-cyan gap-2">
                <ExternalLink className="w-4 h-4" /> Complete Payment
              </Button>
            </a>
          )}

          {(txn?.accountNumber || txn?.accountName) && (
            <div className="bg-secondary/50 rounded-xl p-4 border border-border space-y-3">
              <p className="text-xs text-muted-foreground font-medium flex items-center gap-1.5">
                <ArrowDownToLine className="w-3.5 h-3.5 text-primary" /> Transfer exactly to this bank account
              </p>
              <div className="space-y-2.5 text-sm">
                <DetailRow label="Bank" value={txn.bankName} />
                {txn?.accountName && <DetailRow label="Account Holder" value={txn.accountName} />}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground flex-shrink-0">Account Number</span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-semibold text-foreground truncate">{txn.accountNumber || '—'}</span>
                    {txn.accountNumber && <RampCopyButton value={txn.accountNumber} label="Account number" />}
                  </div>
                </div>
                {txn?.amountExpected && (
                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border">
                    <span className="text-muted-foreground">Amount to pay</span>
                    <span className="font-semibold text-yellow-400">
                      {fiatSymbol}{parseFloat(txn.amountExpected).toLocaleString('en-US', { maximumFractionDigits: 2 })}
                    </span>
                  </div>
                )}
              </div>
              <p className="text- text-muted-foreground/80 text-center">Use this exact amount · single-use account</p>
            </div>
          )}

          {!txn?.paymentUrl && !txn?.accountNumber && (
            <div className="bg-yellow-400/5 border border-yellow-400/20 rounded-xl p-3 text-center">
              <p className="text-xs text-yellow-400">Complete your bank transfer to finalize this transaction.</p>
            </div>
          )}
        </>
      )}

      {/* Transaction details */}
      <div className="bg-secondary/40 rounded-xl p-4 border border-border space-y-2.5 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-muted-foreground flex-shrink-0">
            <Hash className="w-3.5 h-3.5" /> Reference
          </span>
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-xs text-foreground truncate max-w- sm:max-w-none">{txn?.reference || reference}</span>
            <RampCopyButton value={txn?.reference || reference} label="Reference ID" />
          </div>
        </div>
        <DetailRow icon={Calendar} label="Created" value={fmtTime(txn?.createdAt)} />
        <DetailRow icon={Clock} label="Expires" value={fmtTime(expiresAt)} />
        <DetailRow icon={NetworkIcon} label="Network" value={networkLabel(txn?.network) || '—'} />
        {rate != null && (
          <DetailRow icon={Percent} label="Rate" value={`1 ${cryptoSym} = ${fiatSymbol}${rate.toLocaleString('en-US', { maximumFractionDigits: 2 })}`} />
        )}
        {txn?.fee != null && (
          <DetailRow icon={Receipt} label="Fee" value={`${txn.fee ? parseFloat(txn.fee).toLocaleString('en-US', { maximumFractionDigits: 6 }) : '0'} ${cryptoSym}`} />
        )}
        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border">
          <span className="flex items-center gap-1.5 text-muted-foreground flex-shrink-0">
            <Clock className="w-3.5 h-3.5" /> Est. completion
          </span>
          <span className="text-xs text-foreground text-right">
            {displayStatus === 'completed' ? 'Done' : '~10–20 min after payment'}
          </span>
        </div>
      </div>

      {/* Terminal / expired banner */}
      {isDisplayTerminal && (
        <div className="space-y-3">
          <div className={`rounded-xl p-4 text-center border ${
            displayStatus === 'completed'
              ? 'bg-green-400/5 border-green-400/20'
              : displayStatus === 'expired'
                ? 'bg-secondary border-border'
                : 'bg-red-400/5 border-red-400/20'
          }`}>
            <div className={`w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-2 ${
              displayStatus === 'completed'
                ? 'bg-green-400/15 text-green-400'
                : displayStatus === 'expired'
                  ? 'bg-secondary text-muted-foreground'
                  : 'bg-red-400/15 text-red-400'
            }`}>
              {displayStatus === 'completed'
                ? <CheckCircle2 className="w-5 h-5" />
                : <AlertCircle className="w-5 h-5" />}
            </div>
            <p className={`text-sm font-semibold ${
              displayStatus === 'completed'
                ? 'text-green-400'
                : displayStatus === 'expired'
                  ? 'text-foreground'
                  : 'text-red-400'
            }`}>
              {displayStatus === 'completed'
                ? 'Transaction completed successfully'
                : displayStatus === 'expired'
                  ? 'Transaction Expired'
                  : 'Transaction Failed'}
            </p>
            {displayStatus === 'expired' && (
              <p className="text-xs text-muted-foreground mt-1">
                The 30-minute window has passed. Start a new transaction to continue.
              </p>
            )}
          </div>
          {onNew && (
            <Button onClick={onNew} className="w-full h-11 font-semibold glow-cyan gap-2">
              Start New Transaction
            </Button>
          )}
        </div>
      )}

      {error && <p className="text-sm text-destructive text-center">{error}</p>}
    </div>
  );
}
