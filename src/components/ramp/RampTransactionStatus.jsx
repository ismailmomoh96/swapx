import { useState, useEffect, useRef } from 'react';
import { RefreshCw, CheckCircle2, Clock, AlertCircle, ExternalLink, Copy, CheckCheck, Loader2, ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import QRCode from 'react-qr-code';
import { networkLabel } from '@/config/rampConfig';
import { formatTransactionError } from '@/lib/quoteErrors';

const STATUS_CONFIG = {
  initiated:        { label: 'Initiated',        color: 'text-blue-400 bg-blue-400/10',   icon: Clock },
  pending_payment:  { label: 'Awaiting Payment', color: 'text-yellow-400 bg-yellow-400/10', icon: Clock },
  processing:       { label: 'Processing',       color: 'text-purple-400 bg-purple-400/10', icon: RefreshCw },
  completed:        { label: 'Completed',        color: 'text-green-400 bg-green-400/10',  icon: CheckCircle2 },
  failed:           { label: 'Failed',           color: 'text-red-400 bg-red-400/10',      icon: AlertCircle },
  expired:          { label: 'Expired',           color: 'text-muted-foreground bg-secondary', icon: AlertCircle },
};

function CopyButton({ value }) {
  const [copied, setCopied] = useState(false);
  return (
    <button onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-primary/10 transition-colors text-xs font-medium flex-shrink-0">
      {copied ? <><CheckCheck className="w-3.5 h-3.5 text-primary" /><span className="text-primary">Copied</span></>
              : <><Copy className="w-3.5 h-3.5 text-muted-foreground" /></>}
    </button>
  );
}

export default function RampTransactionStatus({ reference, side, initialData }) {
  const [txn, setTxn] = useState(initialData || null);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState('');
  const [pollError, setPollError] = useState('');
  const statusRef = useRef(initialData?.status);
  const txnRef = useRef(initialData || null);

  useEffect(() => { statusRef.current = txn?.status; }, [txn?.status]);
  useEffect(() => { txnRef.current = txn; }, [txn]);

  const fetchStatus = async () => {
    setLoading(true); setError(''); setPollError('');
    const action = side === 'buy' ? 'track-on-ramp' : 'track-off-ramp';
    // ALWAYS poll with the merchant_reference (SWX-RAMP-…). The `reference` prop
    // for buy is the Quidax TRX- ref, which the status endpoint 404s on — never
    // fall back to it. Derive merchantReference only from stored txn data.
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
      const res = await base44.functions.invoke('quidaxRamp', reqPayload);
      const d = res.data;
      console.log('[Quidax Buy] poll ←', { ok: d?.ok, status: d?.status, rampStatus: d?.rampStatus, httpStatus: d?.httpStatus, error: d?.error, raw: d?.raw });
      if (d?.ok) {
        // Merge so bank details + the displayed reference survive status refreshes.
        setTxn(prev => ({ ...prev, ...d, reference: prev?.reference || d.reference }));
      } else {
        const realError = d?.error || (d?.detail ? JSON.stringify(d.detail) : 'Could not refresh status');
        console.error('[Quidax Buy] UI falling back to "Couldn\'t refresh status" because backend returned ok=false:', { stage: d?.stage || 'transaction status polling', action, merchantReference: mr, error: realError, httpStatus: d?.httpStatus, detail: d?.detail });
        // A failed refresh must NOT discard an already-created transaction.
        if (txnRef.current) setPollError(realError); else setError(realError);
      }
    } catch (e) {
      const realError = formatTransactionError(e);
      console.error('[Quidax Buy] UI falling back to "Couldn\'t refresh status" because invoke threw:', { action, merchantReference: mr, message: e?.message, error: realError, stack: e?.stack, httpStatus: e?.response?.status, response: e?.response?.data });
      if (txnRef.current) setPollError(realError); else setError(realError);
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
  }, [reference]);

  const status = txn?.status || 'initiated';
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.initiated;
  const isTerminal = ['completed', 'failed', 'expired'].includes(status);
  const depositAddress = txn?.depositAddress;
  const paymentUrl = txn?.paymentUrl;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="text-center space-y-1">
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto ${cfg.color}`}>
          {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : <cfg.icon className="w-6 h-6" />}
        </div>
        <h3 className="font-space font-bold text-lg text-foreground">{cfg.label}</h3>
        <p className="text-xs text-muted-foreground font-mono">Ref: {reference}</p>
      </div>

      {/* Status badge + refresh */}
      <div className="flex items-center justify-between bg-secondary/50 border border-border rounded-xl px-3 py-2.5">
        <span className={`text-xs px-2.5 py-1 rounded-lg font-semibold ${cfg.color}`}>{cfg.label}</span>
        <button onClick={fetchStatus} disabled={loading}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Syncing…' : 'Refresh'}
        </button>
      </div>

      {pollError && !error && (
        <p className="text-xs text-muted-foreground text-center">Couldn't refresh status right now — showing the latest known state.</p>
      )}
      {error && <p className="text-sm text-destructive text-center">{error}</p>}

      {/* Buy: payment URL */}
      {side === 'buy' && paymentUrl && (
        <a href={paymentUrl} target="_blank" rel="noopener noreferrer">
          <Button className="w-full h-11 font-semibold glow-cyan gap-2">
            <ExternalLink className="w-4 h-4" /> Complete Payment
          </Button>
        </a>
      )}

      {/* Sell: deposit address + QR */}
      {side === 'sell' && depositAddress && (
        <div className="bg-secondary/50 rounded-xl p-4 border border-border space-y-3">
          <p className="text-xs text-muted-foreground font-medium flex items-center gap-1.5">
            <ArrowDownToLine className="w-3.5 h-3.5" /> Send your crypto to this address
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
        </div>
      )}

      {/* Buy: bank deposit details */}
      {side === 'buy' && !isTerminal && (txn?.accountNumber || txn?.accountName) && (
        <div className="bg-secondary/50 rounded-xl p-4 border border-border space-y-3">
          <p className="text-xs text-muted-foreground font-medium flex items-center gap-1.5">
            <ArrowDownToLine className="w-3.5 h-3.5" /> Transfer exactly to this bank account
          </p>
          <div className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Bank</span>
              <span className="font-semibold text-foreground text-right">{txn.bankName || '—'}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Account Name</span>
              <span className="font-semibold text-foreground text-right">{txn.accountName || '—'}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Account Number</span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold text-foreground">{txn.accountNumber || '—'}</span>
                {txn.accountNumber && <CopyButton value={txn.accountNumber} />}
              </div>
            </div>
            {txn.amountExpected && (
              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border">
                <span className="text-muted-foreground">Amount to pay</span>
                <span className="font-semibold text-yellow-400">
                  {txn.fiatCurrency?.toUpperCase() === 'GHS' ? '₵' : '₦'}
                  {parseFloat(txn.amountExpected).toLocaleString('en-US', { maximumFractionDigits: 2 })}
                </span>
              </div>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground/80 text-center pt-0.5">
            Use this exact amount · single-use account
          </p>
        </div>
      )}

      {/* Buy: awaiting payment info (fallback when bank details not yet available) */}
      {side === 'buy' && !paymentUrl && !isTerminal && !txn?.accountNumber && (
        <div className="bg-yellow-400/5 border border-yellow-400/20 rounded-xl p-3 text-center">
          <p className="text-xs text-yellow-400">Complete your bank transfer to finalize this transaction.</p>
        </div>
      )}

      {/* Terminal state message */}
      {isTerminal && (
        <div className={`rounded-xl p-3 text-center border ${status === 'completed' ? 'bg-green-400/5 border-green-400/20' : 'bg-red-400/5 border-red-400/20'}`}>
          <p className={`text-xs ${status === 'completed' ? 'text-green-400' : 'text-red-400'}`}>
            {status === 'completed'
              ? '✓ Transaction completed successfully'
              : status === 'expired'
              ? 'This transaction has expired'
              : 'Transaction failed'}
          </p>
        </div>
      )}
    </div>
  );
}