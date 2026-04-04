import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, RefreshCw, ArrowRight, Clock } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';

const STATUS_COLORS = {
  NEW: 'text-yellow-400 bg-yellow-400/10',
  PENDING: 'text-blue-400 bg-blue-400/10',
  EXCHANGE: 'text-purple-400 bg-purple-400/10',
  WITHDRAW: 'text-cyan-400 bg-cyan-400/10',
  DONE: 'text-green-400 bg-green-400/10',
  EXPIRED: 'text-muted-foreground bg-secondary',
  EMERGENCY: 'text-red-400 bg-red-400/10',
};

export default function MyOrders() {
  const { user, isAuthenticated, isLoadingAuth } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoadingAuth && !isAuthenticated) {
      base44.auth.redirectToLogin(window.location.href);
      return;
    }
    if (user) loadOrders();
  }, [user, isAuthenticated, isLoadingAuth]);

  const loadOrders = async () => {
    setLoading(true);
    const data = await base44.entities.SwapOrder.filter({ user_id: user.email }, '-created_date', 50);
    setOrders(data || []);
    setLoading(false);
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
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6">
            <ArrowLeft className="w-4 h-4" />
            Back to Swap
          </Link>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-space font-bold gradient-text">My Orders</h1>
              <p className="text-muted-foreground mt-1">Your complete swap transaction history.</p>
            </div>
            <Button variant="outline" size="icon" onClick={loadOrders} disabled={loading}>
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </motion.div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : orders.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-2xl border border-border p-12 text-center"
          >
            <Clock className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-40" />
            <h3 className="font-space font-semibold text-foreground mb-2">No orders yet</h3>
            <p className="text-sm text-muted-foreground mb-6">Your swaps will appear here once you create them while logged in.</p>
            <Link to="/"><Button>Start a Swap</Button></Link>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="glass rounded-2xl border border-border overflow-hidden"
          >
            <div className="p-5 border-b border-border">
              <p className="text-sm text-muted-foreground">{orders.length} order{orders.length !== 1 ? 's' : ''} found</p>
            </div>
            <div className="divide-y divide-border">
              {orders.map((order, i) => (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.04 }}
                  className="flex items-center justify-between px-5 py-4 hover:bg-secondary/30 transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="flex items-center gap-2 font-space font-semibold text-foreground text-sm flex-shrink-0">
                      <span>{order.from_currency}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-primary" />
                      <span className="text-primary">{order.to_currency}</span>
                    </div>
                    <div className="hidden sm:block text-sm text-muted-foreground">
                      {order.from_amount} {order.from_currency}
                      {order.to_amount ? <span className="text-foreground/60"> → {order.to_amount} {order.to_currency}</span> : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0 ml-3">
                    <span className={`text-xs px-2.5 py-1 rounded-lg font-medium ${STATUS_COLORS[order.status] || 'text-muted-foreground bg-secondary'}`}>
                      {order.status}
                    </span>
                    <span className="text-xs text-muted-foreground hidden md:block">
                      {order.created_date ? new Date(order.created_date).toLocaleDateString() : '—'}
                    </span>
                    {order.order_id && order.token && (
                      <Link
                        to={`/track?id=${order.order_id}&token=${order.token}`}
                        className="text-xs text-primary hover:text-primary/80 transition-colors font-medium"
                      >
                        Track →
                      </Link>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}