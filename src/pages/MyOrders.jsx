import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, RefreshCw, Clock, Activity, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import OrderCard from '@/components/orders/OrderCard';

const PROVIDERS = [
  { id: 'all',        label: 'All' },
  { id: 'changenow',  label: 'ChangeNOW' },
  { id: 'transfi',    label: 'TransFi' },
  { id: 'fixedfloat', label: 'FixedFloat' },
  { id: 'quidax',     label: 'Quidax' },
];

export default function MyOrders() {
  const { user, isAuthenticated, isLoadingAuth } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterProvider, setFilterProvider] = useState('all');

  useEffect(() => {
    if (!isLoadingAuth && !isAuthenticated) {
      base44.auth.redirectToLogin(window.location.href);
      return;
    }
    if (user) loadOrders();
  }, [user, isAuthenticated, isLoadingAuth]);

  const loadOrders = async () => {
    setLoading(true);
    try {
      // Load InternalOrders (all providers: changenow, transfi, quidax, fixedfloat)
      const [internalRes, legacyRes] = await Promise.all([
        base44.functions.invoke('swapxCore', { action: 'listMyOrders', limit: 100 }),
        // Legacy SwapOrders (FixedFloat orders created before InternalOrder era)
        base44.entities.SwapOrder.filter({ user_id: user.email }, '-created_date', 50),
      ]);

      const internalOrders = (internalRes.data?.orders || []).map(o => ({ ...o, _source: 'internal' }));
      const legacyIds = new Set(internalOrders.filter(o => o.provider === 'fixedfloat').map(o => o.provider_order_id));

      // Include legacy SwapOrders that aren't already in InternalOrder
      const legacyOrders = (legacyRes || [])
        .filter(o => !legacyIds.has(o.order_id))
        .map(o => ({
          ...o,
          provider: 'fixedfloat',
          provider_order_id: o.order_id,
          provider_token: o.token,
          from_currency: o.from_currency,
          to_currency: o.to_currency,
          from_amount: o.from_amount,
          to_amount: o.to_amount,
          _source: 'legacy',
        }));

      // Merge and sort by created_date desc
      const merged = [...internalOrders, ...legacyOrders].sort(
        (a, b) => new Date(b.created_date) - new Date(a.created_date)
      );
      setOrders(merged);
    } catch (e) {
      console.error('MyOrders load error:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshed = (id, newStatus) => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status: newStatus } : o));
  };

  const filtered = useMemo(() => {
    if (filterProvider === 'all') return orders;
    return orders.filter(o => o.provider === filterProvider);
  }, [orders, filterProvider]);

  // Stats
  const stats = useMemo(() => ({
    total: orders.length,
    completed: orders.filter(o => ['DONE', 'DONE'].includes(o.status)).length,
    active: orders.filter(o => ['AWAITING_DEPOSIT', 'RECEIVED', 'EXCHANGING', 'SENDING', 'PENDING', 'NEW', 'EXCHANGE', 'WITHDRAW'].includes(o.status)).length,
    failed: orders.filter(o => ['FAILED', 'EXPIRED', 'EMERGENCY'].includes(o.status)).length,
  }), [orders]);

  if (isLoadingAuth) {
    return (
      <div className="min-h-screen pt-24 flex items-center justify-center">
        <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-16 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6">
            <ArrowLeft className="w-4 h-4" />
            Back to Swap
          </Link>
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-space font-bold gradient-text">My Orders</h1>
              <p className="text-muted-foreground mt-1 text-sm">Your complete transaction history across all providers.</p>
            </div>
            <Button variant="outline" size="icon" onClick={loadOrders} disabled={loading}>
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </motion.div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <RefreshCw className="w-7 h-7 animate-spin text-muted-foreground" />
          </div>
        ) : orders.length === 0 ? (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="glass rounded-2xl border border-border p-14 text-center">
            <Clock className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-40" />
            <h3 className="font-space font-semibold text-foreground mb-2">No orders yet</h3>
            <p className="text-sm text-muted-foreground mb-6">Your swaps will appear here once you create them while logged in.</p>
            <Link to="/"><Button>Start a Swap</Button></Link>
          </motion.div>
        ) : (
          <>
            {/* Stats bar */}
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
              className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              {[
                { icon: Activity,      label: 'Total',     value: stats.total,     color: 'text-primary' },
                { icon: CheckCircle2,  label: 'Completed', value: stats.completed, color: 'text-green-400' },
                { icon: RefreshCw,     label: 'Active',    value: stats.active,    color: 'text-blue-400' },
                { icon: AlertTriangle, label: 'Failed',    value: stats.failed,    color: 'text-red-400' },
              ].map(s => (
                <div key={s.label} className="glass rounded-xl border border-border p-3 flex items-center gap-3">
                  <s.icon className={`w-4 h-4 ${s.color} flex-shrink-0`} />
                  <div>
                    <p className={`text-lg font-space font-bold ${s.color}`}>{s.value}</p>
                    <p className="text-[10px] text-muted-foreground">{s.label}</p>
                  </div>
                </div>
              ))}
            </motion.div>

            {/* Provider filter pills */}
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}
              className="flex gap-2 flex-wrap mb-5">
              {PROVIDERS.map(p => {
                const count = p.id === 'all' ? orders.length : orders.filter(o => o.provider === p.id).length;
                if (p.id !== 'all' && count === 0) return null;
                return (
                  <button key={p.id} onClick={() => setFilterProvider(p.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                      filterProvider === p.id
                        ? 'bg-primary/10 border-primary/40 text-primary'
                        : 'bg-secondary border-border text-muted-foreground hover:text-foreground hover:border-border/80'
                    }`}>
                    {p.label}
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${filterProvider === p.id ? 'bg-primary/20' : 'bg-muted text-muted-foreground'}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </motion.div>

            {/* Order cards */}
            <div className="space-y-3">
              {filtered.length === 0 ? (
                <div className="glass rounded-2xl border border-border p-10 text-center text-muted-foreground text-sm">
                  No orders from this provider.
                </div>
              ) : (
                filtered.map((order, i) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    index={i}
                    onRefreshed={handleRefreshed}
                  />
                ))
              )}
            </div>

            <p className="text-center text-xs text-muted-foreground mt-8">
              Showing {filtered.length} of {orders.length} orders
            </p>
          </>
        )}
      </div>
    </div>
  );
}