import { useState, useEffect, useRef } from 'react';
import { Search, RefreshCw, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { Link, useLocation } from 'react-router-dom';
import { supabase } from '@/lib/supabaseClient';
import { trackPurchase } from '@/lib/redditTracking';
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
  const [order, setOrder] = useState(null);
  const [coins, setCoins] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => {
    fetch('/.netlify/functions/fixedfloat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'getCurrencies', params: {} }),
    })
      .then(r => r.json())
      .then(d => {
        if (d?.data) setCoins(Array.isArray(d.data) ? d.data : Object.values(d.data));
      })
      .catch(() => {});
  }, []);

  const fetchOrder = async (id) => {
    if (!id) return;
    setLoading(true);
    setError('');

    // Look up token from local DB
    let tok = null;
    const { data: saved } = await supabase.from('SwapOrder').select('*').eq('order_id', id).limit(1);
    if (saved?.length > 0 && saved[0].token) {
      tok = saved[0].token;
    }

    if (!tok) {
      setError('Order not found. Make sure you entered the correct Order ID.');
      setLoading(false);
      return;
    }

    try {
      const r = await fetch('/.netlify/functions/fixedfloat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'getOrder',
          params: { id, token: tok }
        }),
      });
      const d = await r.json();
      if (d?.code === 0 && d?.data) {
        const apiOrder = d.data;
        const mappedStatus = STATUS_MAP[apiOrder.status] || apiOrder.status;

        // Update local DB record
        if (saved?.length > 0) {
          await supabase.from('SwapOrder').update({
            status: mappedStatus,
            from_tx_hash: apiOrder.from?.txid || '',
            to_tx_hash: apiOrder.to?.txid || '',
          }).eq('id', saved[0].id);
        }

        const dbRecord = saved?.[0] || {};
        setOrder({
          order_id: apiOrder.id || id,
          from_currency: dbRecord.from_currency || apiOrder.from?.currency,
          to_currency: dbRecord.to_currency || apiOrder.to?.currency,
          from_amount: dbRecord.from_amount ?? apiOrder.from?.amount,
          to_amount: dbRecord.to_amount ?? apiOrder.to?.amount,
          rate_type: dbRecord.rate_type || apiOrder.type,
          status: mappedStatus,
          from_tx_hash: apiOrder.from?.txid || dbRecord.from_tx_hash,
          to_tx_hash: apiOrder.to?.txid || dbRecord.to_tx_hash,
          deposit_address: dbRecord.deposit_address || apiOrder.from?.address,
          recipient_address: dbRecord.recipient_address || null,
          expires_at: dbRecord.expires_at || null,
          token: dbRecord.token || null,
        });
        setLastUpdated(new Date());
      } else {
        setError(d?.msg || 'Order not found');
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
      fetchOrder(params.get('id'));
    }
  }, []);

  // Auto-refresh for non-terminal orders
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (order && !['DONE', 'EXPIRED', 'EMERGENCY'].includes(order.status)) {
      timerRef.current = setInterval(() => fetchOrder(orderId), REFRESH_INTERVAL);
    }
    return () => clearInterval(timerRef.current);
  }, [order, orderId]);

  // Reddit Ads: fire Purchase once when a swap order reaches DONE.
  const purchaseFiredRef = useRef(new Set());
  useEffect(() => {
    if (order?.status === 'DONE' && order.order_id && !purchaseFiredRef.current.has(order.order_id)) {
      purchaseFiredRef.current.add(order.order_id);
      trackPurchase({ value: order.to_amount, currency: order.to_currency, itemCount: 1 });
    }
  }, [order]);

  const handleSearch = () => fetchOrder(orderId);

  return (
    <div className="min-h-screen pt-24 pb-16 px-4">
      <div className="max-w-xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6">
            <ArrowLeft className="w-4 h-4" />
            Back to Swap
          </Link>
          <h1 className="text-2xl sm:text-3xl font-space font-bold gradient-text">Track Order</h1>
          <p className="text-muted-foreground mt-1">Track your order instantly using your Order ID. No account required.</p>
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
                placeholder="Enter your Order ID"
                className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
                onKeyDown={e => e.key === 'Enter' && handleSearch()}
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
                <button onClick={() => fetchOrder(orderId)} className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors">
                  <RefreshCw className="w-3 h-3" /> Refresh
                </button>
              </div>
            )}
            <OrderStatus order={order} coins={coins} />
          </div>
        )}
      </div>
    </div>
  );
}
