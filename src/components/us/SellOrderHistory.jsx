import { useState, useEffect } from 'react';
import { Clock, CheckCircle2, AlertCircle, RefreshCw, ArrowDownToLine, ExternalLink } from 'lucide-react';
import { Loader2 } from 'lucide-react';

const STATUS_CONFIG = {
  AWAITING_DEPOSIT:  { label: 'Awaiting Deposit', color: 'text-yellow-400', bg: 'bg-yellow-400/10', icon: Clock },
  CRYPTO_RECEIVED:   { label: 'Crypto Received',  color: 'text-blue-400',   bg: 'bg-blue-400/10',  icon: RefreshCw },
  PROCESSING_PAYOUT: { label: 'Processing',        color: 'text-primary',    bg: 'bg-primary/10',   icon: RefreshCw },
  EXCHANGE:          { label: 'Converting',         color: 'text-primary',    bg: 'bg-primary/10',   icon: RefreshCw },
  DONE:              { label: 'Completed',          color: 'text-green-400',  bg: 'bg-green-400/10', icon: CheckCircle2 },
  FAILED:            { label: 'Failed',             color: 'text-destructive',bg: 'bg-destructive/10',icon: AlertCircle },
  EXPIRED:           { label: 'Expired',            color: 'text-muted-foreground', bg: 'bg-secondary', icon: AlertCircle },
};

export default function SellOrderHistory({ onReopen }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/.netlify/functions/sellOrder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'listMySellOrders' }),
    })
      .then(r => r.json())
      .then(res => setOrders(res.data?.orders || []))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center py-4">
      <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
    </div>
  );

  if (!orders.length) return (
    <p className="text-xs text-muted-foreground text-center py-3">No sell orders yet.</p>
  );

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">Sell History</p>
      {orders.map(order => {
        const conf = STATUS_CONFIG[order.status] || STATUS_CONFIG.AWAITING_DEPOSIT;
        const Icon = conf.icon;
        const canReopen = order.payment_url && (order.status === 'AWAITING_DEPOSIT' || order.status === 'CRYPTO_RECEIVED');
        return (
          <div key={order.id} className="bg-secondary border border-border rounded-xl p-3 flex items-center gap-3">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${conf.bg}`}>
              <Icon className={`w-4 h-4 ${conf.color}`} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-foreground">
                {order.crypto_amount} {order.crypto_currency} → {order.fiat_currency}
              </p>
              <p className={`text- font-medium ${conf.color}`}>{conf.label}</p>
            </div>
            {canReopen && (
              <button
                onClick={() => onReopen(order)}
                className="p-1.5 rounded-lg hover:bg-card transition-colors flex-shrink-0"
                title="View order"
              >
                <ExternalLink className="w-3.5 h-3.5 text-muted-foreground hover:text-primary" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
