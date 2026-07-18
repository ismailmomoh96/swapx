import { useState, useEffect, useRef } from 'react';
import { RefreshCw, CheckCircle2, Clock, AlertCircle, ExternalLink, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { transfiProvider } from '@/providers/transfi';

const STATUS_CONFIG = {
  PENDING:  { label: 'Pending',       color: 'text-yellow-400 bg-yellow-400/10', icon: Clock },
  EXCHANGE: { label: 'Processing',    color: 'text-purple-400 bg-purple-400/10', icon: RefreshCw },
  DONE:     { label: 'Completed',     color: 'text-green-400 bg-green-400/10', icon: CheckCircle2 },
  EXPIRED:  { label: 'Expired',       color: 'text-muted-foreground bg-secondary', icon: AlertCircle },
  FAILED:   { label: 'Failed',        color: 'text-red-400 bg-red-400/10', icon: AlertCircle },
};

export default function TransFiTransactionStatus({ reference, side, initialData }) {
  const [txn, setTxn] = useState(initialData || null);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState('');
  const statusRef = useRef(initialData?.status);

  useEffect(() => { statusRef.current = txn?.status; }, [txn?.status]);

  const fetchStatus = async () => {
    setLoading(true); setError('');
    try {
      const result = await transfiProvider.trackTransaction({ reference, side });
      if (result.error) setError(result.error);
      else setTxn(result);
    } catch (e) { setError(e.message); }
    setLoading(false);
  };

  useEffect(() => {
    fetchStatus();
    const id = setInterval(() => {
      if (['DONE', 'EXPIRED', 'FAILED'].includes(statusRef.current)) { clearInterval(id); return; }
      fetchStatus();
    }, 10000);
    return () => clearInterval(id);
  }, [reference]);

  const status = txn?.status || 'PENDING';
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.PENDING;
  const isTerminal = ['DONE', 'EXPIRED', 'FAILED'].includes(status);
  const paymentUrl = txn?.paymentUrl;

  return (
    <div className="space-y-4">
      <div className="text-center space-y-1">
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto ${cfg.color}`}>
          {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : <cfg.icon className="w-6 h-6" />}
        </div>
        <h3 className="font-space font-bold text-lg text-foreground">{cfg.label}</h3>
        <p className="text-xs text-muted-foreground font-mono">Ref: {reference}</p>
      </div>

      <div className="flex items-center justify-between bg-secondary/50 border border-border rounded-xl px-3 py-2.5">
        <span className={`text-xs px-2.5 py-1 rounded-lg font-semibold ${cfg.color}`}>{cfg.label}</span>
        <button onClick={fetchStatus} disabled={loading}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Syncing…' : 'Refresh'}
        </button>
      </div>

      {error && <p className="text-sm text-destructive text-center">{error}</p>}

      {paymentUrl && !isTerminal && (
        <a href={paymentUrl} target="_blank" rel="noopener noreferrer">
          <Button className="w-full h-11 font-semibold glow-cyan gap-2">
            <ExternalLink className="w-4 h-4" /> Open Payment Widget
          </Button>
        </a>
      )}

      {!paymentUrl && !isTerminal && (
        <div className="bg-yellow-400/5 border border-yellow-400/20 rounded-xl p-3 text-center">
          <p className="text-xs text-yellow-400">Complete your payment via the TransFi widget.</p>
        </div>
      )}

      {isTerminal && (
        <div className={`rounded-xl p-3 text-center border ${status === 'DONE' ? 'bg-green-400/5 border-green-400/20' : 'bg-red-400/5 border-red-400/20'}`}>
          <p className={`text-xs ${status === 'DONE' ? 'text-green-400' : 'text-red-400'}`}>
            {status === 'DONE'
              ? '✓ Transaction completed successfully'
              : status === 'EXPIRED'
              ? 'This transaction has expired'
              : 'Transaction failed'}
          </p>
        </div>
      )}
    </div>
  );
}