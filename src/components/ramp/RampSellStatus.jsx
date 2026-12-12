import { useState, useEffect, useRef } from 'react';
import {
  RefreshCw, CheckCircle2, Clock, AlertCircle, Loader2, ArrowDownToLine, Wallet,
  Timer, Hash, Calendar, Network as NetworkIcon, Percent, Receipt,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { networkLabel, coinByCode } from '@/config/rampConfig';
import { formatTransactionError } from '@/lib/quoteErrors';
import RampCopyButton from './RampCopyButton';
import RampTimeline from './RampTimeline';

// Off-ramp payout stages, in order.
const STAGES = [
  { key: 'awaiting_deposit', label: 'Awaiting Deposit' },
  { key: 'deposit_detected', label: 'Deposit Detected' },
  { key: 'confirming', label: 'Confirming' },
  { key: 'sending', label: 'Sending Fiat' },
  { key: 'completed', label: 'Completed' },
];
const SELL_ACTIVE = { awaiting_deposit: 0, deposit_detected: 1, confirming: 2, sending: 3 };

const STATUS_META = {
  awaiting_deposit: { label: 'Awaiting Deposit', color: 'text-yellow-400 bg-yellow-400/10',  icon: Clock },
  deposit_detected: { label: 'Deposit Detected', color: 'text-blue-400 bg-blue-400/10',      icon: ArrowDownToLine },
  confirming:       { label: 'Confirming',        color: 'text-purple-400 bg-purple-400/10',  icon: RefreshCw },
  sending:          { label: 'Sending Fiat',      color: 'text-cyan-400 bg-cyan-400/10',      icon: Wallet },
  completed:        { label: 'Completed',         color: 'text-green-400 bg-green-400/10',    icon: CheckCircle2 },
  failed:           { label: 'Failed',             color: 'text-red-400 bg-red-400/10',        icon: AlertCircle },
  expired:          { label: 'Expired',            color: 'text-muted-foreground bg-secondary', icon: AlertCircle },
};

const EXPIRY_MS = 30 * 60 * 1000;

function fmtTime(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function fmtFiat(n, currency) {
  if (n == null || n === '') return '—';
  const sym = currency === 'ghs' ? '₵' : '₦';
  return `${sym}${parseFloat(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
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

export default function RampSellStatus({ reference, country = 'NG', initialData, onNew }) {
  const [txn, setTxn] = useState(initialData || null);
  const [loading, setLoading] = useState(!initialData);
  const [pollError, setPollError] = useState('');
  const [now, setNow] = useState(Date.now());

  const txnRef = useRef(initialData || null);
  const statusRef = useRef(initialData?.status);
  const expiredRef = useRef(false);
  const mountMsRef = useRef(Date.now());

  useEffect(() => { txnRef.current = txn; }, [txn]);
  useEffect(() => { statusRef.current = txn?.status; }, [txn?.status]);

  // 1s tick for the countdown timer.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const merchantReference = reference || initialData?.merchantReference;

  // ── Polling logic (unchanged: merchant_reference only, full logging) ──
  const fetchStatus = async () => {
    setLoading(true); setPollError('');
    const mr = txnRef.current?.merchantReference || initialData?.merchantReference || merchantReference || '';
    const reqPayload = { action: 'track-off-ramp', merchantReference: mr, reference: mr };
    console.log('[Quidax Sell] poll →', { action: 'track-off-ramp', merchantReference: mr, referenceProp: reference, initialDataMr: initialData?.merchantReference, txnMr: txnRef.current?.merchantReference });
    if (!mr) {
      const reason = 'Merchant reference missing — cannot poll.';
      console.error('[Quidax Sell] UI falling back to "Couldn\'t refresh status" because:', reason);
      setPollError(reason);
      setLoading(false);
      return;
    }
    try {
      const response = await fetch('/.netlify/functions/quidaxRamp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reqPayload),
      });
      if (!response.ok) throw new Error(`track-off-ramp failed: ${response.status}`);
      const res = await response.json();
      const d = res.data || res;
      console.log('[Quidax Sell] poll ←', { ok: d?.ok, status: d?.status, rampStatus: d?.rampStatus, httpStatus: d?.httpStatus, error: d?.error, raw: d?.raw });
      if (d?.ok) {
        setTxn(prev => ({ ...prev, ...d, reference: prev?.reference || d.reference }));
      } else {
        const realError = d?.error || (d?.detail ? JSON.stringify(d.detail) : 'Could not refresh status');
        console.error('[Quidax Sell] UI falling back to "Couldn\'t refresh status" because backend returned ok=false:', { stage: d?.stage, action: 'track-off-ramp', merchantReference: mr, error: realError, httpStatus: d?.httpStatus, detail: d?.detail });
        if (txnRef.current) setPollError(realError);
      }
    } catch (e) {
      const realError = formatTransactionError(e);
      console.error('[Quidax Sell] UI falling back to "Couldn\'t refresh status" because fetch threw:', { action: 'track-off-ramp', merchantReference: mr, message: e?.message, error: realError, stack: e?.stack });
      if (txnRef.current) setPollError(realError);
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
  }, [merchantReference]);

  // ── Derived state ──
  const status = txn?.status || 'awaiting_deposit';

  // Expiry: use Quidax created_at + 30 min (Quidax doesn't return an expiry).
  const createdMs = txn?.createdAt ? new Date(txn.createdAt).getTime() : mountMsRef.current;
  const expiresAt = createdMs + EXPIRY_MS;
  const timeLeft = Math.max(0, expiresAt - now);
  const expired = timeLeft <= 0 && status !== 'completed';
  expiredRef.current = expired;

  const displayStatus = expired ? 'expired' : status;
  const displayMeta = STATUS_META[displayStatus] || STATUS_META.awaiting_deposit;
  const displayLabel = displayMeta.label || 'Sell Order';
  const isDisplayTerminal = ['completed', 'failed', 'expired'].includes(displayStatus);

  const activeIndex = isDisplayTerminal && displayStatus === 'completed'
    ? STAGES.length
    : isDisplayTerminal ? 0 : (SELL_ACTIVE[displayStatus] ?? 0);
  const timelineFailed = displayStatus === 'failed' || displayStatus === 'expired';

  const depositAddress = txn?.depositAddress;
  const memo = txn?.memo;
  const hasBank = !!txn?.accountNumber;
  const fiatCurrency = (txn?.fiatCurrency || 'ngn').toLowerCase();
  const coinObj = coinByCode(txn?.cryptoCurrency || 'usdt');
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
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${displayMeta.color}`}>
          {loading && !txn ? <Loader2 className="w-6 h-6 animate-spin" /> : <displayMeta.icon className="w-6 h-6" />}
        </div>
        <div className="min-w-0 w-full">
          <h3 className="font-space font-bold text-lg text-foreground">{displayLabel}</h3>
          <div className="flex items-center justify-center gap-1.5 mt-0.5 min-w-0">
            <p className="text-xs text-muted-foreground font-mono break-all max-w-full sm:max-w-none">{txn?.reference || merchantReference}</p>
            {(txn?.reference || merchantReference) && <RampCopyButton value={txn?.reference || merchantReference} label="Reference ID" />}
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
        <span className={`text-xs px-2.5 py-1 rounded-lg font-semibold ${displayMeta.color}`}>{displayLabel}</span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className={`w-1.5 h-1.5 rounded-full ${loading ? 'bg-accent animate-pulse' : 'bg-green-400'}`} />
          {loading ? 'Syncing' : 'Auto · 10s'}
        </span>
      </div>

      {/* Transient sync issue — keep last status, retry silently */}
      {pollError && (
        <p className="text-xs text-muted-foreground/70 text-center">Last sync unavailable — retrying automatically…</p>
      )}

      {/* Timeline */}
      <div className="bg-secondary/40 border border-border rounded-xl p-4">
        <RampTimeline stages={STAGES} activeIndex={activeIndex} isTerminal={isDisplayTerminal} failed={timelineFailed} />
      </div>

      {/* Deposit address + QR (until terminal) */}
      {depositAddress && !isDisplayTerminal && (
        <div className="bg-secondary/50 rounded-xl p-4 border border-border space-y-3">
          <p className="text-xs text-muted-foreground font-medium flex items-center gap-1.5">
            <ArrowDownToLine className="w-3.5 h-3.5 text-accent" />
            Send {cryptoSym} ({networkLabel(txn?.network)}) to this address
          </p>
          <div className="flex flex-col items-center gap-2">
            <div className="bg-white p-3 rounded-2xl inline-block">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&bgcolor=ffffff&color=0a0f1e&data=${encodeURIComponent(depositAddress)}`}
                alt="Scan to pay"
                width={160}
                height={160}
              />
            </div>
          </div>
          <div className="flex items-center gap-2 bg-secondary border border-border rounded-xl px-3 py-2.5">
            <p className="font-mono text-xs text-foreground break-all flex-1 leading-relaxed min-w-0">{depositAddress}</p>
            <RampCopyButton value={depositAddress} label="Deposit address" />
          </div>
          {memo && (
            <div className="flex items-center gap-2 bg-yellow-400/5 border border-yellow-400/20 rounded-xl px-3 py-2.5">
              <p className="font-mono text-xs text-foreground break-all flex-1 leading-relaxed min-w-0">Memo/Tag: {memo}</p>
              <RampCopyButton value={memo} label="Memo/Tag" />
            </div>
          )}
          <p className="text-xs text-muted-foreground/80 text-center">
            Send exactly {txn?.cryptoAmount ? `${parseFloat(txn.cryptoAmount).toLocaleString('en-US', { maximumFractionDigits: 6 })} ${cryptoSym}` : 'the quoted amount'} · single-use address
          </p>
        </div>
      )}

      {/* Awaiting deposit hint */}
      {displayStatus === 'awaiting_deposit' && (
        <div className="bg-yellow-400/5 border border-yellow-400/20 rounded-xl p-3 text-center">
          <p className="text-xs text-yellow-400 flex items-center justify-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> Waiting for your deposit. We'll detect it automatically.
          </p>
        </div>
      )}

      {/* Bank payout summary (account holder name wherever available) */}
      {hasBank && (
        <div className="bg-secondary/50 rounded-xl p-4 border border-border space-y-2.5 text-sm">
          <p className="text-xs text-muted-foreground font-medium flex items-center gap-1.5 mb-1">
            <Wallet className="w-3.5 h-3.5 text-accent" /> Payout account
          </p>
          <DetailRow label="Bank" value={txn?.bankName} />
          {txn?.accountName && <DetailRow label="Account Holder" value={txn?.accountName} />}
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground flex-shrink-0">Account Number</span>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono font-semibold text-foreground truncate">{txn?.accountNumber || '—'}</span>
              {txn?.accountNumber && <RampCopyButton value={txn.accountNumber} label="Account number" />}
            </div>
          </div>
        </div>
      )}

      {/* Transaction details */}
      <div className="bg-secondary/40 rounded-xl p-4 border border-border space-y-2.5 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-muted-foreground flex-shrink-0">
            <Hash className="w-3.5 h-3.5" /> Reference
          </span>
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-xs text-foreground truncate max-w-full sm:max-w-none">{txn?.reference || merchantReference}</span>
            <RampCopyButton value={txn?.reference || merchantReference} label="Reference ID" />
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground flex-shrink-0">You Send</span>
          <span className="font-semibold text-foreground text-right">
            {txn?.cryptoAmount ? parseFloat(txn.cryptoAmount).toLocaleString('en-US', { maximumFractionDigits: 6 }) : '—'} {cryptoSym}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground flex-shrink-0">You Receive</span>
          <span className="font-semibold text-accent text-right">{fmtFiat(txn?.fiatAmount, fiatCurrency)}</span>
        </div>
        <DetailRow icon={Calendar} label="Created" value={fmtTime(txn?.createdAt)} />
        <DetailRow icon={Clock} label="Expires" value={fmtTime(expiresAt)} />
        <DetailRow icon={NetworkIcon} label="Network" value={networkLabel(txn?.network) || '—'} />
        {rate != null && (
          <DetailRow icon={Percent} label="Rate" value={`1 ${cryptoSym} = ${fmtFiat(rate, fiatCurrency)}`} />
        )}
        {txn?.fee != null && (
          <DetailRow icon={Receipt} label="Fee" value={`${txn.fee ? parseFloat(txn.fee).toLocaleString('en-US', { maximumFractionDigits: 6 }) : '0'} ${cryptoSym}`} />
        )}
        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border">
          <span className="flex items-center gap-1.5 text-muted-foreground flex-shrink-0">
            <Clock className="w-3.5 h-3.5" /> Est. completion
          </span>
          <span className="text-xs text-foreground text-right">
            {displayStatus === 'completed' ? 'Done' : '~10–20 min after deposit, then ~5 min payout'}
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
                ? 'Payout completed successfully'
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
    </div>
  );
}
