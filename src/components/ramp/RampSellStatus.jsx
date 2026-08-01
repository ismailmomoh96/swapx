import { useState, useEffect, useRef } from 'react';
import { RefreshCw, CheckCircle2, Clock, AlertCircle, Copy, CheckCheck, Loader2, ArrowDownToLine, ArrowUpFromLine, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import QRCode from 'react-qr-code';
import { networkLabel, coinByCode } from '@/config/rampConfig';
import { formatTransactionError } from '@/lib/quoteErrors';

// Off-ramp payout stages, in order.
const STAGES = [
  { key: 'awaiting_deposit',  label: 'Awaiting Deposit' },
  { key: 'deposit_detected',  label: 'Deposit Detected' },
  { key: 'confirming',        label: 'Confirming' },
  { key: 'sending',           label: 'Sending NGN' },
  { key: 'completed',         label: 'Completed' },
];
const STAGE_INDEX = Object.fromEntries(STAGES.map((s, i) => [s.key, i]));

const STATUS_META = {
  awaiting_deposit:  { color: 'text-yellow-400 bg-yellow-400/10',  icon: Clock },
  deposit_detected:  { color: 'text-blue-400 bg-blue-400/10',      icon: ArrowDownToLine },
  confirming:        { color: 'text-purple-400 bg-purple-400/10',  icon: RefreshCw },
  sending:           { color: 'text-cyan-400 bg-cyan-400/10',      icon: ArrowUpFromLine },
  completed:         { color: 'text-green-400 bg-green-400/10',    icon: CheckCircle2 },
  failed:            { color: 'text-red-400 bg-red-400/10',        icon: AlertCircle },
  expired:           { color: 'text-muted-foreground bg-secondary', icon: AlertCircle },
};

function CopyButton({ value }) {
  const [copied, setCopied] = useState(false);
  return (
    <button onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-accent/10 transition-colors text-xs font-medium flex-shrink-0">
      {copied ? <><CheckCheck className="w-3.5 h-3.5 text-accent" /><span className="text-accent">Copied</span></>
              : <><Copy className="w-3.5 h-3.5 text-muted-foreground" /></>}
    </button>
  );
}

function fmtFiat(n, currency) {
  if (n == null || n === '') return '—';
  const sym = currency === 'ghs' ? '₵' : '₦';
  return `${sym}${parseFloat(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

export default function RampSellStatus({ reference, country = 'NG', initialData }) {
  const [txn, setTxn] = useState(initialData || null);
  const [loading, setLoading] = useState(!initialData);
  const [pollError, setPollError] = useState('');
  const txnRef = useRef(initialData || null);
  const statusRef = useRef(initialData?.status);
  useEffect(() => { txnRef.current = txn; }, [txn]);
  useEffect(() => { statusRef.current = txn?.status; }, [txn?.status]);

  const merchantReference = reference || initialData?.merchantReference;

  const fetchStatus = async () => {
    setLoading(true); setPollError('');
    // ALWAYS poll with the merchant_reference (SWX-RAMP-…).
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
      const res = await base44.functions.invoke('quidaxRamp', reqPayload);
      const d = res.data;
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
      console.error('[Quidax Sell] UI falling back to "Couldn\'t refresh status" because invoke threw:', { action: 'track-off-ramp', merchantReference: mr, message: e?.message, error: realError, stack: e?.stack, httpStatus: e?.response?.status, response: e?.response?.data });
      if (txnRef.current) setPollError(realError);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchStatus();
    const id = setInterval(() => {
      if (['completed', 'failed', 'expired'].includes(statusRef.current)) { clearInterval(id); return; }
      fetchStatus();
    }, 10000);
    return () => clearInterval(id);
  }, [merchantReference]);

  const status = txn?.status || 'awaiting_deposit';
  const meta = STATUS_META[status] || STATUS_META.awaiting_deposit;
  const isTerminal = ['completed', 'failed', 'expired'].includes(status);
  const depositAddress = txn?.depositAddress;
  const memo = txn?.memo;
  const hasBank = !!txn?.accountNumber;
  const activeStage = STAGE_INDEX[status] ?? 0;
  const fiatCurrency = (txn?.fiatCurrency || 'ngn').toLowerCase();
  const coinObj = coinByCode(txn?.cryptoCurrency || 'usdt');

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="text-center space-y-1">
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto ${meta.color}`}>
          {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : <meta.icon className="w-6 h-6" />}
        </div>
        <h3 className="font-space font-bold text-lg text-foreground">{meta.label || 'Sell Order'}</h3>
        <p className="text-xs text-muted-foreground font-mono break-all">Ref: {txn?.reference || merchantReference}</p>
      </div>

      {/* Status badge + refresh */}
      <div className="flex items-center justify-between bg-secondary/50 border border-border rounded-xl px-3 py-2.5">
        <span className={`text-xs px-2.5 py-1 rounded-lg font-semibold ${meta.color}`}>{meta.label || status}</span>
        <button onClick={fetchStatus} disabled={loading}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Syncing…' : 'Refresh'}
        </button>
      </div>

      {pollError && <p className="text-xs text-muted-foreground text-center">Couldn't refresh status right now — showing the latest known state.</p>}

      {/* Stage stepper */}
      <div className="bg-secondary/40 border border-border rounded-xl p-3">
        <div className="flex items-center justify-between gap-1">
          {STAGES.map((s, i) => {
            const done = i < activeStage || status === 'completed';
            const active = i === activeStage && !isTerminal;
            return (
              <div key={s.key} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold border transition-all
                  ${done ? 'bg-green-400/15 text-green-400 border-green-400/30'
                    : active ? 'bg-accent/15 text-accent border-accent/40 pulse-glow'
                    : 'bg-secondary text-muted-foreground border-border'}`}>
                  {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : i + 1}
                </div>
                <span className={`text-[9px] sm:text-[10px] text-center leading-tight ${active || done ? 'text-foreground font-medium' : 'text-muted-foreground'}`}>{s.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Deposit address + QR (until terminal) */}
      {depositAddress && !isTerminal && (
        <div className="bg-secondary/50 rounded-xl p-4 border border-border space-y-3">
          <p className="text-xs text-muted-foreground font-medium flex items-center gap-1.5">
            <ArrowDownToLine className="w-3.5 h-3.5 text-accent" /> Send {coinObj?.symbol || 'USDT'} ({networkLabel(txn?.network)}) to this address
          </p>
          <div className="flex flex-col items-center gap-2">
            <div className="bg-white p-3 rounded-2xl inline-block">
              <QRCode value={depositAddress} size={160} bgColor="#ffffff" fgColor="#0a0f1e" level="M" />
            </div>
          </div>
          <div className="flex items-center gap-2 bg-secondary border border-border rounded-xl px-3 py-2.5">
            <p className="font-mono text-xs text-foreground break-all flex-1 leading-relaxed">{depositAddress}</p>
            <CopyButton value={depositAddress} />
          </div>
          {memo && (
            <div className="flex items-center gap-2 bg-yellow-400/5 border border-yellow-400/20 rounded-xl px-3 py-2.5">
              <p className="font-mono text-xs text-foreground break-all flex-1 leading-relaxed">Memo/Tag: {memo}</p>
              <CopyButton value={memo} />
            </div>
          )}
          <p className="text-[11px] text-muted-foreground/80 text-center">
            Send exactly {txn?.cryptoAmount ? `${parseFloat(txn.cryptoAmount).toLocaleString('en-US', { maximumFractionDigits: 6 })} ${coinObj?.symbol || ''}` : 'the quoted amount'} · single-use address
          </p>
        </div>
      )}

      {/* Awaiting deposit hint */}
      {status === 'awaiting_deposit' && (
        <div className="bg-yellow-400/5 border border-yellow-400/20 rounded-xl p-3 text-center">
          <p className="text-xs text-yellow-400 flex items-center justify-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> Waiting for your deposit. We'll detect it automatically.
          </p>
        </div>
      )}

      {/* Bank payout summary (bank collected at initiation) */}
      {hasBank && (
        <div className="bg-secondary/50 rounded-xl p-4 border border-border space-y-2.5 text-sm">
          <p className="text-xs text-muted-foreground font-medium flex items-center gap-1.5 mb-1">
            <Wallet className="w-3.5 h-3.5 text-accent" /> Payout account
          </p>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Bank</span>
            <span className="font-semibold text-foreground text-right">{txn?.bankName || '—'}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Account Number</span>
            <div className="flex items-center gap-2">
              <span className="font-mono font-semibold text-foreground">{txn?.accountNumber || '—'}</span>
              {txn?.accountNumber && <CopyButton value={txn.accountNumber} />}
            </div>
          </div>
        </div>
      )}

      {/* Transaction summary */}
      <div className="bg-secondary/40 rounded-xl p-4 border border-border space-y-2.5 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">You Send</span>
          <span className="font-semibold text-foreground text-right">
            {txn?.cryptoAmount ? `${parseFloat(txn.cryptoAmount).toLocaleString('en-US', { maximumFractionDigits: 6 })}` : '—'} {coinObj?.symbol || ''}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">You Receive</span>
          <span className="font-semibold text-accent text-right">{fmtFiat(txn?.fiatAmount, fiatCurrency)}</span>
        </div>
        {txn?.fee != null && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Network Fee</span>
            <span className="font-semibold text-foreground text-right">{txn.fee ? `${parseFloat(txn.fee).toLocaleString('en-US', { maximumFractionDigits: 6 })} ${coinObj?.symbol || ''}` : '—'}</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border">
          <span className="text-muted-foreground">Est. Completion</span>
          <span className="text-xs text-foreground text-right">
            {status === 'completed' ? 'Done' : '~10–20 min after deposit confirmed, then ~5 min for payout'}
          </span>
        </div>
      </div>

      {isTerminal && (
        <div className={`rounded-xl p-3 text-center border ${status === 'completed' ? 'bg-green-400/5 border-green-400/20' : 'bg-red-400/5 border-red-400/20'}`}>
          <p className={`text-xs ${status === 'completed' ? 'text-green-400' : 'text-red-400'}`}>
            {status === 'completed' ? '✓ Payout completed successfully'
              : status === 'expired' ? 'This transaction has expired'
              : 'Transaction failed'}
          </p>
        </div>
      )}
    </div>
  );
}