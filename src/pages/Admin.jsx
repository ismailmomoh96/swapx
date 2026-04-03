import { useState, useEffect } from 'react';
import { BarChart3, RefreshCw, ArrowLeft, TrendingUp, Activity, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';

const STATUS_COLORS = {
  NEW: 'text-yellow-400 bg-yellow-400/10',
  PENDING: 'text-blue-400 bg-blue-400/10',
  EXCHANGE: 'text-purple-400 bg-purple-400/10',
  WITHDRAW: 'text-cyan-400 bg-cyan-400/10',
  DONE: 'text-green-400 bg-green-400/10',
  EXPIRED: 'text-muted-foreground bg-secondary',
  EMERGENCY: 'text-red-400 bg-red-400/10',
};

export default function Admin() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [maintenance, setMaintenance] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(u => setUser(u)).catch(() => {});
    loadOrders();
  }, []);

  const loadOrders = async () => {
    setLoading(true);
    const data = await base44.entities.SwapOrder.list('-created_date', 50);
    setOrders(data || []);
    setLoading(false);
  };

  const stats = {
    total: orders.length,
    completed: orders.filter(o => o.status === 'DONE').length,
    active: orders.filter(o => ['NEW', 'PENDING', 'EXCHANGE', 'WITHDRAW'].includes(o.status)).length,
    volume: orders.filter(o => o.status === 'DONE').reduce((s, o) => s + (o.from_amount || 0), 0),
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen pt-24 flex items-center justify-center px-4">
        <div className="text-center">
          <AlertTriangle className="w-12 h-12 text-yellow-400 mx-auto mb-4" />
          <h2 className="text-xl font-space font-bold text-foreground mb-2">Admin Access Required</h2>
          <p className="text-muted-foreground mb-4">You need admin privileges to view this page.</p>
          <Link to="/"><Button variant="outline">Back to Swap</Button></Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-16 px-4">
      <div className="max-w-6xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4">
            <ArrowLeft className="w-4 h-4" />Back to Swap
          </Link>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-space font-bold gradient-text">Admin Dashboard</h1>
              <p className="text-muted-foreground mt-1">Monitor transactions and system status</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMaintenance(!maintenance)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors border ${maintenance ? 'bg-yellow-400/10 border-yellow-400/30 text-yellow-400' : 'bg-secondary border-border text-muted-foreground'}`}
              >
                {maintenance ? '⚠ Maintenance ON' : '✓ Maintenance OFF'}
              </button>
              <Button variant="outline" size="icon" onClick={loadOrders} disabled={loading}>
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </div>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Total Orders', value: stats.total, icon: Activity, color: 'text-primary' },
            { label: 'Completed', value: stats.completed, icon: CheckCircle2, color: 'text-green-400' },
            { label: 'Active', value: stats.active, icon: TrendingUp, color: 'text-blue-400' },
            { label: 'Volume (approx)', value: `${stats.volume.toFixed(4)}`, icon: BarChart3, color: 'text-accent' },
          ].map(stat => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass rounded-2xl p-5 border border-border"
            >
              <stat.icon className={`w-5 h-5 ${stat.color} mb-3`} />
              <p className="text-2xl font-space font-bold text-foreground">{stat.value}</p>
              <p className="text-xs text-muted-foreground mt-1">{stat.label}</p>
            </motion.div>
          ))}
        </div>

        {/* Orders Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass rounded-2xl border border-border overflow-hidden"
        >
          <div className="p-5 border-b border-border">
            <h2 className="font-space font-semibold text-foreground">Transaction Log</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{orders.length} total orders</p>
          </div>

          {loading ? (
            <div className="p-8 flex items-center justify-center">
              <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : orders.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">No orders yet</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    {['Order ID', 'Pair', 'Amount', 'Rate', 'Status', 'Date'].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {orders.map(order => (
                    <tr key={order.id} className="hover:bg-secondary/30 transition-colors">
                      <td className="px-4 py-3 text-xs font-mono text-muted-foreground">{order.order_id?.slice(0,8)}...</td>
                      <td className="px-4 py-3 text-sm font-medium text-foreground">
                        {order.from_currency} → {order.to_currency}
                      </td>
                      <td className="px-4 py-3 text-sm text-foreground">{order.from_amount} {order.from_currency}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground capitalize">{order.rate_type}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-1 rounded-lg font-medium ${STATUS_COLORS[order.status] || 'text-muted-foreground bg-secondary'}`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {order.created_date ? new Date(order.created_date).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}