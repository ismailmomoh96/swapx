import { useState, useEffect } from 'react';
import { Clock, CheckCircle2, AlertCircle, RefreshCw, Loader2, ExternalLink } from 'lucide-react';

const STATUS_CONFIG = {
  PENDING:           { label: 'Pending',         color: 'text-yellow-400', bg: 'bg-yellow-400/10', icon: Clock },
  PROCESSING:        { label: 'Processing',       color: 'text-blue-400',   bg: 'bg-blue-400/10',  icon: RefreshCw },
  AWAITING_DEPOSIT:  { label: 'Awaiting Deposit', color: 'text-yellow-400', bg: 'bg-yellow-400/10', icon: Clock },
  PROCESSING_PAYOUT: { label: 'Processing',       color: 'text-blue-400',   bg: 'bg-blue-400/10',  icon: RefreshCw },
  DONE:              { label: 'Completed',         color: 'text-green-400',  bg: 'bg-green-400/10', icon: CheckCircle2 },
  FAILED:            { label: 'Failed',            color: 'text-destructive',bg: 'bg-destructive/10',icon: AlertCircle },
};

function formatNgn(n) {
  if (!n) return '—';
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n);
}

export default function QuidaxOrderHistory({ orderType, onReopen }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadOrders = async () => {
      try {
        const response = await fetch('/.netlify/functions/quidax', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'listMyOrders', orderType }),
        });
        if (!response.ok) throw new Error(`listMyOrders failed: ${response.status}`);
        const res = await response.json();
        setOrders(res.data?.orders || res.orders || []);
      } catch (_) {
        setOrders([]);
      } finally {
        setLoading(false);
      }
    };
    loadOrders();
  }, [orderType]);

  if (loading) return <div className="flex justify-center py-3"><Loader2 className="w-4 h-4 animate-spin text-muted-foreground" /></div>;
  if (!orders.length) return <p className="text-xs text-muted-foreground text-center py-2">No {orderType} orders yet.</p>;

  return (
    <div className="space-y-2">
      {orders.map(order => {
        const conf = STATUS_CONFIG[order.status] || STATUS_CONFIG.PENDING;
        const Icon = conf.icon;
        const isBuy = order.order_type === 'buy';
        return (
          <div key={order.id} className="bg-secondary border border-border rounded-xl p-3 flex items-center gap-3">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${conf.bg}`}>
              <Icon className={`w-4 h-4 ${conf.color}`} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-foreground">
                {isBuy
                  ? `${formatNgn(order.fiat_amount)} → ${order.crypto_currency}`
                  : `${order.crypto_amount} ${order.crypto_currency} → NGN`}
              </p>
              <p className={`text- font-medium ${conf.color}`}>{conf.label}</p>
            </div>
            {onReopen && (order.status === 'AWAITING_DEPOSIT' || order.status === 'PENDING') && (
              <button onClick={() => onReopen(order)} className="p-1.5 rounded-lg hover:bg-card transition-colors flex-shrink-0">
                <ExternalLink className="w-3.5 h-3.5 text-muted-foreground hover:text-primary" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
