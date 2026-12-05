import { useState, useEffect } from 'react';
import { X, RefreshCw, ExternalLink, Copy, CheckCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase';
import { motion, AnimatePresence } from 'framer-motion';

const STATUS_COLORS = {
  NEW: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20',
  PENDING: 'text-blue-400 bg-blue-400/10 border-blue-400/20',
  EXCHANGE: 'text-purple-400 bg-purple-400/10 border-purple-400/20',
  WITHDRAW: 'text-cyan-400 bg-cyan-400/10 border-cyan-400/20',
  DONE: 'text-green-400 bg-green-400/10 border-green-400/20',
  EXPIRED: 'text-muted-foreground bg-secondary border-border',
  EMERGENCY: 'text-red-400 bg-red-400/10 border-red-400/20',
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

export default function OrderDetailModal({ order, onClose, onStatusUpdate }) {
  const [liveStatus, setLiveStatus] = useState(null);
  const [syncing, setSyncing] = useState(false);

  const syncStatus = async () => {
    if (!order?.order_id || !order?.token) return;
    setSyncing(true);
    try {
      const r = await fetch('/.netlify/functions/fixedfloat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'getOrder',
          params: { id: order.order_id, token: order.token }
        }),
      });
      const d = await r.json();
      if (d?.code === 0 && d?.data) {
        const newStatus = d.data.status?.order || order.status;
        setLiveStatus(d.data);
        if (newStatus !== order.status) {
          await supabase.from('SwapOrder').update({ status: newStatus }).eq('id', order.id);
          onStatusUpdate?.(order.id, newStatus);
        }
      }
    } catch {}
    setSyncing(false);
  };

  useEffect(() => {
    syncStatus();
  }, [order?.id]);

  const currentStatus = liveStatus?.status?.order || order?.status;

  const Row = ({ label, value }) => (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-border/50 last:border-0">
      <span className="text-xs text-muted-foreground shrink-0 w-32">{label}</span>
      <span className="text-xs text-foreground text-right break-all">{value || '—'}</span>
    </div>
  );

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
          <div className="flex items-center justify-between p-5 border-b border-border sticky top-0 glass rounded-t-2xl">
            <div>
              <h2 className="font-space font-bold text-foreground">Order Details</h2>
              <p className="text-xs text-muted-foreground font-mono mt-0.5">{order?.order_id}</p>
            </div>
            <div className="flex items-center gap-2">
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
            <div className="flex items-center gap-3">
              <span className={`text-xs px-3 py-1.5 rounded-lg font-semibold border ${STATUS_COLORS[currentStatus] || 'text-muted-foreground bg-secondary border-border'}`}>
                {currentStatus}
              </span>
              <span className="text-xs text-muted-foreground">{syncing ? 'Syncing live status...' : 'Status synced'}</span>
            </div>

            {/* Exchange Summary */}
            <div className="bg-secondary/40 rounded-xl p-4 border border-border">
              <div className="flex items-center justify-between">
                <div className="text-center">
                  <p className="text-xl font-space font-bold text-foreground">{order?.from_amount}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{order?.from_currency}</p>
                </div>
                <div className="text-primary text-sm font-bold">→</div>
                <div className="text-center">
                  <p className="text-xl font-space font-bold text-primary">{order?.to_amount}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{order?.to_currency}</p>
                </div>
              </div>
            </div>

            {/* Details */}
            <div className="space-y-0 divide-y divide-border/50">
              <Row label="Rate Type" value={order?.rate_type === 'float' ? '⚡ Floating' : '🔒 Fixed'} />
              <Row label="Created" value={order?.created_date ? new Date(order.created_date).toLocaleString() : null} />
              <Row label="Updated" value={order?.updated_date ? new Date(order.updated_date).toLocaleString() : null} />
              <Row label="Expires" value={order?.expires_at ? new Date(order.expires_at).toLocaleString() : null} />
              <Row label="Last Checked" value={order?.last_checked ? new Date(order.last_checked).toLocaleString() : 'Never'} />
              <Row label="User" value={order?.user_id || 'Anonymous'} />
              {order?.email && <Row label="Email" value={order.email} />}
            </div>

            {/* Compliance Data */}
            {(order?.ip_address || order?.user_agent || order?.language || order?.country) && (
              <div className="space-y-0 divide-y divide-border/50">
                <p className="text-xs font-semibold text-muted-foreground pb-2">Compliance & Geo Data</p>
                {order?.ip_address && <Row label="IP Address" value={order.ip_address} />}
                {order?.country && <Row label="Country" value={order.country} />}
                {order?.region && <Row label="Region" value={order.region} />}
                {order?.city && <Row label="City" value={order.city} />}
                {order?.language && <Row label="Language" value={order.language} />}
                {order?.user_agent && <Row label="User Agent" value={order.user_agent} />}
              </div>
            )}

            {/* Addresses */}
            <div className="space-y-3">
              <CopyField label="Deposit Address (send to)" value={order?.deposit_address} />
              <CopyField label="Recipient Address" value={order?.recipient_address} />
              {order?.from_tx_hash && <CopyField label="Incoming TX Hash" value={order.from_tx_hash} />}
              {order?.to_tx_hash && <CopyField label="Outgoing TX Hash" value={order.to_tx_hash} />}
            </div>

            {/* Track externally */}
            <a
              href={`https://ff.io/order/${order?.order_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-primary/10 border border-primary/20 text-primary text-sm font-medium hover:bg-primary/20 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              View on FixedFloat
            </a>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
