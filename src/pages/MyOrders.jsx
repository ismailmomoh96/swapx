import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, RefreshCw, Clock, Activity, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import OrderCard from '@/components/orders/OrderCard';

export default function MyOrders() {
  const { user, isAuthenticated, isLoadingAuth, navigateToLogin } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoadingAuth && !isAuthenticated) {
      // FIXED: Old Base44 had base44.auth.redirectToLogin()
      // New Supabase uses navigateToLogin() from AuthContext
      navigateToLogin();
      return;
    }
    if (user) loadOrders();
  }, [user, isAuthenticated, isLoadingAuth, navigateToLogin]);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const r = await fetch('/.netlify/functions/swapxCore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'listMyOrders', limit: 100 }),
      });
      const d = await r.json();
      setOrders(d?.orders || []);
    } catch (e) {
      console.error('MyOrders load error:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshed = (id, newStatus) => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status: newStatus } : o));
  };

  const filtered = orders;

  // Stats
  const stats = {
    total: orders.length,
    completed: orders.filter(o => o.status === 'DONE').length,
    active: orders.filter(o => ['AWAITING_DEPOSIT', 'RECEIVED', 'EXCHANGING', 'SENDING', 'PENDING', 'NEW', 'EXCHANGE', 'WITHDRAW'].includes(o.status)).length,
    failed: orders.filter(o => ['FAILED', 'EXPIRED', 'EMERGENCY'].includes(o.status)).length,
  };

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
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-space font-bold gradient-text">My Orders</h1>
              <p className="text-muted-foreground mt-1 text-sm">Your complete SwapX transaction history.</p>
            </div>
            <Button variant="outline" size="icon" onClick={loadOrders} disabled={loading} className="flex-shrink-0">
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
                    <p className="text- text-muted-foreground">{s.label}</p>
                  </div>
                </div>
              ))}
            </motion.div>

            {/* Order cards */}
            <div className="space-y-3">
              {filtered.map((order, i) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  index={i}
                  onRefreshed={handleRefreshed}
                />
              ))}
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
