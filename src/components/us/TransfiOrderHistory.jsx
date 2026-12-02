import { useState, useEffect } from 'react';
import { Clock, CheckCircle2, AlertCircle, Loader2, RefreshCw, ExternalLink } from 'lucide-react';

const STATUS_CONFIG = {
  PENDING:  { label: 'Pending',    color: 'text-yellow-400', bg: 'bg-yellow-400/10', Icon: Clock },
  EXCHANGE: { label: 'Processing', color: 'text-blue-400',   bg: 'bg-blue-400/10',   Icon: Loader2 },
  DONE:     { label: 'Completed',  color: 'text-green-400',  bg: 'bg-green-400/10',  Icon: CheckCircle2 },
  EXPIRED:  { label: 'Failed',     color: 'text-red-400',    bg: 'bg-red-400/10',    Icon: AlertCircle },
};

export default function TransfiOrderHistory({ onReopen }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch('/.netlify/functions/transfi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'listMyOrders' }),
      });
      const res = await r.json();
      setOrders(res.data?.orders || []);
    } catch (e) {
      console.warn('[TransfiHistory] Failed to load:', e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!orders.length) {
    return (
      <div className="text-center py-8 space-y-2">
        <p className="text-sm text-muted-foreground">No orders yet</p>
        <p className="text-xs text-muted-foreground/60">Your purchase history will appear here</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground font-medium">Recent Purchases</p>
        <button onClick={load} className="p-1 rounded hover:bg-secondary transition-colors">
          <RefreshCw className="w-3.5 h-3.5 text-muted-foreground" />
        </button>
      </div>

      {orders.map(order => {
        const cfg = STATUS_CONFIG[order.status] || STATUS_CONFIG.PENDING;
        const { Icon } = cfg;
        return (
          <div key={order.id} className="bg-secondary/40 border border-border rounded-xl p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${cfg.bg}`}>
                <Icon className={`w-4 h-4 ${cfg.color} ${order.status === 'EXCHANGE' ? 'animate-spin' : ''}`} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground">
                  {order.fiat_amount} {order.fiat_currency} → {order.crypto_currency}
                </p>
                <p className="text- text-muted-foreground truncate">
                  {order.wallet_address ? order.wallet_address.slice(0, 10) + '…' : '—'} · {new Date(order.created_date).toLocaleDateString()}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className={`text- font-semibold px-2 py-0.5 rounded-full ${cfg.bg} ${cfg.color}`}>
                {cfg.label}
              </span>
              {order.payment_url && (order.status === 'PENDING' || order.status === 'EXCHANGE') && (
                <button
                  onClick={() => onReopen?.(order)}
                  className="p-1 rounded hover:bg-primary/10 transition-colors"
                  title="Reopen payment"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-muted-foreground hover:text-primary" />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
