import { useState, useEffect } from 'react';
import { X, RefreshCw, ExternalLink, Copy, CheckCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { motion, AnimatePresence } from 'framer-motion';

const STATUS_COLORS = {
  AWAITING_DEPOSIT: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20',
  RECEIVED:         'text-blue-400 bg-blue-400/10 border-blue-400/20',
  EXCHANGING:       'text-purple-400 bg-purple-400/10 border-purple-400/20',
  SENDING:          'text-cyan-400 bg-cyan-400/10 border-cyan-400/20',
  DONE:             'text-green-400 bg-green-400/10 border-green-400/20',
  FAILED:           'text-red-400 bg-red-400/10 border-red-400/20',
  REFUNDED:         'text-orange-400 bg-orange-400/10 border-orange-400/20',
  EXPIRED:          'text-muted-foreground bg-secondary border-border',
  PENDING:          'text-yellow-400 bg-yellow-400/10 border-yellow-400/20',
};

function CopyField({ value, label }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(value || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div>
      <p className="text-xs text-muted-foreground mb-1">{label}</p>
      <div className="flex items-center gap-2 bg-secondary/50 rounded-lg px-3 py-2 border border-border">
        <span className="text-xs font-mono text-foreground flex-1 break-all">{value || '—'}</span>
        {value && (
          <button onClick={copy} className="shrink-0 text-muted-foreground hover:text-foreground transition-colors">
            {copied ? <CheckCheck className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-border/50 last:border-0">
      <span className="text-xs text-muted-foreground shrink-0 w-32">{label}</span>
      <span className="text-xs text-foreground text-right break-all">{value || '—'}</span>
    </div>
  );
}

export default function ChangeNowOrderDetailModal({ order, onClose, onStatusUpdate }) {
  const [liveData, setLiveData] = useState(null);
  const [syncing, setSyncing] = useState(false);

  const syncStatus = async () => {
    if (!order?.provider_order_id) return;
    setSyncing(true);
    try {
      const r = await fetch('/.netlify/functions/changenow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'getTransaction', params: { id: order.provider_order_id } }),
      });
      const d = await r.json();
      if (d && !d.error) {
        setLiveData(d);
        // Normalize the live status using the same map as the backend
        const CN_STATUS_MAP = {
          waiting: 'AWAITING_DEPOSIT', confirming: 'RECEIVED', verifying: 'RECEIVED',
          exchanging: 'EXCHANGING', sending: 'SENDING', finished: 'DONE',
          failed: 'FAILED', refunded: 'REFUNDED', expired: 'EXPIRED',
        };
        const newStatus = CN_STATUS_MAP[d.status?.toLowerCase()];
        if (newStatus && newStatus !== order.status) {
          await supabase.from('InternalOrder').update({ status: newStatus }).eq('id', order.id);
          onStatusUpdate?.(order.id, newStatus);
        }
      }
    } catch {}
    setSyncing(false);
  };

  useEffect(() => {
    syncStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id]);

  const currentStatus = liveData?.status
    ? (liveData.status.charAt(0).toUpperCase() + liveData.status.slice(1))
    : order?.status;

  // Live values from ChangeNOW API (fall back to persisted record)
  const fromTxHash = liveData?.payinTxId || order?.from_tx_hash;
  const toTxHash = liveData?.payoutTxId || order?.to_tx_hash;
  const depositAddr = liveData?.payinAddress || order?.deposit_address;
  const recipientAddr = liveData?.payoutAddress || order?.recipient_address;
  const payinExtraId = liveData?.payinExtraId || order?.deposit_memo;
  const refundAddr = liveData?.refundAddress;
  const toAmount = liveData?.amountTo || liveData?.expectedAmountTo || order?.to_amount;

  // Parse status history
  let history = [];
  try { history = JSON.parse(order?.status_history || '[]'); } catch (_) {}

  // ChangeNOW public order URL (best-effort; shown whenever we have an order id)
  const cnOrderUrl = order?.provider_order_id
    ? `https://changenow.io/exchange?orderId=${encodeURIComponent(order.provider_order_id)}`
    : null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm px-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="glass rounded-2xl border border-border w-full max-w-lg max-h- overflow-y-auto"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-border sticky top-0 glass rounded-t-2xl z-10">
            <div className="min-w-0">
              <h2 className="font-space font-bold text-foreground">ChangeNOW Order</h2>
              <p className="text-xs text-muted-foreground font-mono mt-0.5 truncate">{order?.provider_order_id}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={syncStatus}
                disabled={syncing}
                className="w-8 h-8 rounded-lg bg-secondary border border-border flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              </button>
              <button onClick={onClose} className="w-8 h-8 rounded-lg bg-secondary border border-border flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="p-5 space-y-5">
            {/* Status */}
            <div className="flex items-center gap-3 flex-wrap">
              <span className={`text-xs px-3 py-1.5 rounded-lg font-semibold border ${STATUS_COLORS[order?.status] || 'text-muted-foreground bg-secondary border-border'}`}>
                {order?.status}
              </span>
              <span className="text-xs text-muted-foreground">{syncing ? 'Syncing live status...' : (liveData ? 'Live status synced' : 'Status from DB')}</span>
              {order?.sandbox && (
                <span className="text- px-2 py-0.5 rounded-md bg-yellow-400/10 text-yellow-400 border border-yellow-400/20">SANDBOX</span>
              )}
            </div>

            {/* Exchange Summary */}
            <div className="bg-secondary/40 rounded-xl p-4 border border-border">
              <div className="flex items-center justify-between">
                <div className="text-center">
                  <p className="text-xl font-space font-bold text-foreground">{order?.from_amount ?? '—'}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{order?.from_currency}</p>
                </div>
                <div className="text-primary text-sm font-bold">→</div>
                <div className="text-center">
                  <p className="text-xl font-space font-bold text-primary">{toAmount ?? '—'}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{order?.to_currency}</p>
                </div>
              </div>
              {liveData?.transactionSpeedForecast && (
                <p className="text- text-muted-foreground text-center mt-3">⏱ {liveData.transactionSpeedForecast}</p>
              )}
            </div>

            {/* Order details */}
            <div className="space-y-0 divide-y divide-border/50">
              <p className="text-xs font-semibold text-muted-foreground pb-1">Order Details</p>
              <Row label="Created" value={order?.created_date ? new Date(order.created_date).toLocaleString() : null} />
              <Row label="Updated" value={order?.updated_date ? new Date(order.updated_date).toLocaleString() : null} />
              <Row label="Last Synced" value={order?.last_synced ? new Date(order.last_synced).toLocaleString() : 'Never'} />
              {order?.expires_at && <Row label="Expires" value={new Date(order.expires_at).toLocaleString()} />}
              <Row label="User" value={order?.user_email || 'Anonymous'} />
              <Row label="Order Type" value={order?.order_type?.toUpperCase()} />
              {order?.exchange_rate && <Row label="Exchange Rate" value={order.exchange_rate} />}
              {order?.volume_usd != null && <Row label="Volume (USD)" value={`$${Number(order.volume_usd).toLocaleString('en-US', { maximumFractionDigits: 2 })}`} />}
              {order?.fee_usd != null && <Row label="Fee (USD)" value={`$${Number(order.fee_usd).toFixed(2)}`} />}
              {order?.profit_usd != null && <Row label="Profit (USD)" value={`$${Number(order.profit_usd).toFixed(2)}`} />}
              {order?.ref_source && <Row label="Ref Source" value={order.ref_source} />}
            </div>

            {/* Compliance Data */}
            {(order?.ip_address || order?.user_agent || order?.country) && (
              <div className="space-y-0 divide-y divide-border/50">
                <p className="text-xs font-semibold text-muted-foreground pb-1">Compliance & Geo Data</p>
                {order?.ip_address && <Row label="IP Address" value={order.ip_address} />}
                {order?.country && <Row label="Country" value={order.country} />}
                {order?.user_agent && <Row label="User Agent" value={order.user_agent} />}
              </div>
            )}

            {/* Status History */}
            {history.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground pb-2">Status History</p>
                <div className="space-y-1.5">
                  {history.slice().reverse().map((h, i) => (
                    <div key={i} className="flex items-center justify-between text-xs">
                      <span className={`px-2 py-0.5 rounded-md font-medium ${STATUS_COLORS[h.status] || 'text-muted-foreground bg-secondary'}`}>{h.status}</span>
                      <span className="text-muted-foreground">{h.timestamp ? new Date(h.timestamp).toLocaleString() : '—'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Addresses & TX hashes */}
            <div className="space-y-3">
              <p className="text-xs font-semibold text-muted-foreground">Addresses & Transactions</p>
              <CopyField label="Deposit Address (send to)" value={depositAddr} />
              {payinExtraId && <CopyField label="Deposit Memo / Extra ID" value={payinExtraId} />}
              <CopyField label="Recipient Address" value={recipientAddr} />
              {refundAddr && <CopyField label="Refund Address" value={refundAddr} />}
              {fromTxHash && <CopyField label="Incoming TX Hash" value={fromTxHash} />}
              {toTxHash && <CopyField label="Outgoing TX Hash" value={toTxHash} />}
            </div>

            {/* View on ChangeNOW */}
            {cnOrderUrl && (
              <a
                href={cnOrderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-primary/10 border border-primary/20 text-primary text-sm font-medium hover:bg-primary/20 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                View on ChangeNOW
              </a>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
