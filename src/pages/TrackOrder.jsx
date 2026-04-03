import { useState, useEffect, useRef } from 'react';
import { Search, RefreshCw, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { Link, useLocation } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import OrderStatus from '@/components/tracking/OrderStatus';

const REFRESH_INTERVAL = 15000;

const STATUS_MAP = {
  'NO_DEPOSITS': 'PENDING',
  'WAITING': 'PENDING',
  'PENDING': 'PENDING',
  'EXCHANGE': 'EXCHANGE',
  'WITHDRAW': 'WITHDRAW',
  'DONE': 'DONE',
  'EXPIRED': 'EXPIRED',
  'EMERGENCY': 'EMERGENCY',
};

export default function TrackOrder() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);

  const [orderId, setOrderId] = useState(params.get('id') || '');
  const [token, setToken] = useState(params.get('token') || '');
  const [provider, setProvider] = useState(params.get('provider') || 'fixedfloat');
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const timerRef = useRef(null);

  const fetchOrder = async (id, tok, prov) => {
    if (!id) return;
    const resolvedProvider = prov || provider;
    setLoading(true);
    setError('');
    try {
      let orderNormalized = null;

      if (resolvedProvider === 'changenow') {
        const res = await base44.functions.invoke('changenow', {
          action: 'getOrder',
          params: { id }
        });
        const d = res.data;
        if (d?.id) {
          const mappedStatus = STATUS_MAP[d.status?.toUpperCase()] || d.status?.toUpperCase() || 'PENDING';
          orderNormalized = {
            order_id: d.id,
            from_currency: d.fromCurrency?.toUpperCase(),
            to_currency: d.toCurrency?.toUpperCase(),
            from_amount: d.fromAmount,
            to_amount: d.toAmount,
            rate_type: 'float',
            status: mappedStatus,
            from_tx_hash: d.payinHash,
            to_tx_hash: d.payoutHash,
            deposit_address: d.payinAddress,
            provider: 'changenow',
          };
        } else {
          setError('Order not found');
        }
      } else {
        const res = await base44.functions.invoke('fixedfloat', {
          action: 'getOrder',
          params: { id, token: tok }
        });
        const d = res.data;
        if (d?.code === 0 && d?.data) {
          const apiOrder = d.data;
          const mappedStatus = STATUS_MAP[apiOrder.status] || apiOrder.status;
          orderNormalized = {
            order_id: apiOrder.id,
            from_currency: apiOrder.from?.currency,
            to_currency: apiOrder.to?.currency,
            from_amount: apiOrder.from?.amount,
            to_amount: apiOrder.to?.amount,
            rate_type: apiOrder.type,
            status: mappedStatus,
            from_tx_hash: apiOrder.from?.txid,
            to_tx_hash: apiOrder.to?.txid,
            deposit_address: apiOrder.from?.address,
            provider: 'fixedfloat',
          };
        } else {
          setError(d?.msg || 'Order not found');
        }
      }

      if (orderNormalized) {
        // Update local DB record
        const orders = await base44.entities.SwapOrder.filter({ order_id: id });
        if (orders?.length > 0) {
          await base44.entities.SwapOrder.update(orders[0].id, {
            status: orderNormalized.status,
            from_tx_hash: orderNormalized.from_tx_hash || '',
            to_tx_hash: orderNormalized.to_tx_hash || '',
          });
        }
        setOrder(orderNormalized);
        setLastUpdated(new Date());
      }
    } catch {
      setError('Failed to fetch order status');
    } finally {
      setLoading(false);
    }
  };

  // Auto-load from URL params
  useEffect(() => {
    if (params.get('id')) {
      fetchOrder(params.get('id'), params.get('token'), params.get('provider') || 'fixedfloat');
    }
  }, []);

  // Auto-refresh for non-terminal orders
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (order && !['DONE', 'EXPIRED', 'EMERGENCY'].includes(order.status)) {
      timerRef.current = setInterval(() => fetchOrder(orderId, token, provider), REFRESH_INTERVAL);
    }
    return () => clearInterval(timerRef.current);
  }, [order, orderId, token]);

  const handleSearch = () => fetchOrder(orderId, token, provider);

  return (
    <div className="min-h-screen pt-24 pb-16 px-4">
      <div className="max-w-xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6">
            <ArrowLeft className="w-4 h-4" />
            Back to Swap
          </Link>
          <h1 className="text-3xl font-space font-bold gradient-text">Track Order</h1>
          <p className="text-muted-foreground mt-1">Enter your Order ID and Token to check status</p>
        </motion.div>

        {/* Search Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass rounded-2xl p-5 border border-border mb-6"
        >
          <div className="space-y-3">
            <div>
              <label className="text-xs text-muted-foreground font-medium mb-1.5 block">Order ID</label>
              <input
                value={orderId}
                onChange={e => setOrderId(e.target.value)}
                placeholder="e.g. ABC123"
                className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground font-medium mb-1.5 block">Order Token <span className="text-muted-foreground/50">(FixedFloat only)</span></label>
              <input
                value={token}
                onChange={e => setToken(e.target.value)}
                placeholder="Your order token (if applicable)"
                className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
              />
            </div>
            <Button onClick={handleSearch} disabled={loading || !orderId} className="w-full h-11">
              {loading ? <RefreshCw className="w-4 h-4 animate-spin mr-2" /> : <Search className="w-4 h-4 mr-2" />}
              {loading ? 'Searching...' : 'Check Status'}
            </Button>
          </div>
        </motion.div>

        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-destructive/10 border border-destructive/20 rounded-xl p-4 mb-6 text-sm text-destructive text-center">
            {error}
          </motion.div>
        )}

        {/* Order Status */}
        {order && (
          <div>
            {lastUpdated && (
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs text-muted-foreground">
                  Last updated: {lastUpdated.toLocaleTimeString()}
                </p>
                <button onClick={() => fetchOrder(orderId, token)} className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors">
                  <RefreshCw className="w-3 h-3" /> Refresh
                </button>
              </div>
            )}
            <OrderStatus order={order} />
          </div>
        )}
      </div>
    </div>
  );
}