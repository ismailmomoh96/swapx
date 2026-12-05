import { useState, useEffect, useMemo } from 'react';
import { RefreshCw, Search, Activity, BarChart3, CheckCircle2, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import ChangeNowOrderDetailModal from '@/components/admin/ChangeNowOrderDetailModal';

const STATUS_COLORS = {
  AWAITING_DEPOSIT: 'text-yellow-400 bg-yellow-400/10',
  RECEIVED:         'text-blue-400 bg-blue-400/10',
  EXCHANGING:       'text-purple-400 bg-purple-400/10',
  SENDING:          'text-cyan-400 bg-cyan-400/10',
  DONE:             'text-green-400 bg-green-400/10',
  FAILED:           'text-red-400 bg-red-400/10',
  REFUNDED:         'text-orange-400 bg-orange-400/10',
  EXPIRED:          'text-muted-foreground bg-secondary',
  PENDING:          'text-yellow-400 bg-yellow-400/10',
};

const ALL_STATUSES = ['AWAITING_DEPOSIT', 'RECEIVED', 'EXCHANGING', 'SENDING', 'DONE', 'FAILED', 'REFUNDED', 'EXPIRED', 'PENDING'];
const PAGE_SIZE = 20;

export default function ChangeNowAdminTab() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [hardSyncing, setHardSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPair, setFilterPair] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const r = await fetch('/.netlify/functions/changenow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'adminListOrders', params: { limit: 500 } }),
      });
      const d = await r.json();
      setOrders(d?.orders || []);
    } catch (e) {
      console.error('ChangeNOW admin load error:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async (hardSync = false) => {
    const setter = hardSync ? setHardSyncing : setSyncing;
    setter(true);
    setSyncMsg('');
    try {
      const r = await fetch('/.netlify/functions/changenow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'syncStatuses', params: { hardSync } }),
      });
      const d = await r.json();
      const label = hardSync ? 'Hard Sync' : 'Sync';
      setSyncMsg(d
        ? `${label}: ${d.updated} updated, ${d.failed} failed (${d.checked} checked)`
        : `${label} done`);
      await loadOrders();
    } catch (e) {
      setSyncMsg(`Sync failed: ${e.message}`);
    } finally {
      setter(false);
    }
  };

  useEffect(() => {
    loadOrders();
    const interval = setInterval(loadOrders, 30000);
    return () => clearInterval(interval);
  }, []);

  // Unique currency pairs for filter
  const pairs = useMemo(() => {
    const set = new Set(orders.map(o => `${o.from_currency}/${o.to_currency}`));
    return Array.from(set).sort();
  }, [orders]);

  // Filtered + searched orders
  const filtered = useMemo(() => {
    return orders.filter(o => {
      if (search) {
        const q = search.toLowerCase();
        if (!o.provider_order_id?.toLowerCase().includes(q) && !o.user_email?.toLowerCase().includes(q)) return false;
      }
      if (filterStatus && o.status !== filterStatus) return false;
      if (filterPair) {
        const [fc, tc] = filterPair.split('/');
        if (o.from_currency !== fc || o.to_currency !== tc) return false;
      }
      if (filterDate) {
        const orderDate = o.created_date ? new Date(o.created_date).toISOString().slice(0, 10) : '';
        if (orderDate !== filterDate) return false;
      }
      return true;
    });
  }, [orders, search, filterStatus, filterPair, filterDate]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Reset page on filter change
  useEffect(() => { setPage(1); }, [search, filterStatus, filterPair, filterDate]);

  const stats = useMemo(() => ({
    total: orders.length,
    done: orders.filter(o => o.status === 'DONE').length,
    active: orders.filter(o => ['AWAITING_DEPOSIT', 'RECEIVED', 'EXCHANGING', 'SENDING', 'PENDING'].includes(o.status)).length,
    volume: orders.filter(o => o.status === 'DONE').reduce((s, o) => s + (o.volume_usd || 0), 0),
  }), [orders]);

  const handleStatusUpdate = (id, newStatus) => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status: newStatus } : o));
  };

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Orders', value: stats.total, icon: BarChart3, color: 'text-primary' },
          { label: 'Completed', value: stats.done, icon: CheckCircle2, color: 'text-green-400' },
          { label: 'Active', value: stats.active, icon: TrendingUp, color: 'text-blue-400' },
          { label: 'Volume (USD)', value: stats.volume > 0 ? `$${stats.volume.toLocaleString('en-US', { maximumFractionDigits: 0 })}` : '—', icon: BarChart3, color: 'text-accent' },
        ].map(s => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="glass rounded-2xl p-4 border border-border">
            <s.icon className={`w-5 h-5 ${s.color} mb-3`} />
            <p className="text-2xl font-space font-bold text-foreground">{s.value}</p>
            <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Sync message */}
      {syncMsg && (
        <div className="px-4 py-2 rounded-xl bg-green-400/10 border border-green-400/20 text-sm text-green-400">
          {syncMsg}
        </div>
      )}

      {/* Filters */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="glass rounded-2xl border border-border p-4">
        <div className="flex flex-wrap gap-3 items-center">
          {/* Search */}
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by Order ID or email..."
              className="w-full bg-secondary border border-border rounded-xl pl-9 pr-4 py-2 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
            />
          </div>

          {/* Status filter */}
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
            className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm outline-none focus:border-primary/50 transition-colors text-foreground">
            <option value="">All Statuses</option>
            {ALL_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          {/* Pair filter */}
          <select value={filterPair} onChange={e => setFilterPair(e.target.value)}
            className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm outline-none focus:border-primary/50 transition-colors text-foreground">
            <option value="">All Pairs</option>
            {pairs.map(p => <option key={p} value={p}>{p}</option>)}
          </select>

          {/* Date filter */}
          <input type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)}
            className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm outline-none focus:border-primary/50 transition-colors text-foreground" />

          {(search || filterStatus || filterPair || filterDate) && (
            <button
              onClick={() => { setSearch(''); setFilterStatus(''); setFilterPair(''); setFilterDate(''); }}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors px-3 py-2 rounded-xl bg-secondary border border-border"
            >
              Clear
            </button>
          )}

          <div className="flex items-center gap-2 ml-auto">
            <Button variant="outline" size="sm" onClick={() => handleSync(false)} disabled={syncing || hardSyncing} className="text-xs gap-2">
              {syncing ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Activity className="w-3 h-3" />}
              <span className="hidden sm:inline">{syncing ? 'Syncing...' : 'Sync'}</span>
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleSync(true)} disabled={syncing || hardSyncing} className="text-xs gap-2 border-primary/30 text-primary hover:bg-primary/10">
              {hardSyncing ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Activity className="w-3 h-3" />}
              <span className="hidden sm:inline">{hardSyncing ? 'Hard Syncing...' : 'Hard Sync'}</span>
            </Button>
            <Button variant="outline" size="icon" onClick={loadOrders} disabled={loading}>
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Showing {filtered.length} of {orders.length} orders · Auto-refreshes every 30s
        </p>
      </motion.div>

      {/* Table */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
        className="glass rounded-2xl border border-border overflow-hidden">
        {loading ? (
          <div className="p-8 flex items-center justify-center">
            <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : paginated.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            {orders.length === 0 ? 'No ChangeNOW orders yet — orders appear here after the first swap.' : 'No orders match your filters'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  {['Order ID', 'Pair', 'Send Amount', 'Receive', 'User', 'IP', 'Country', 'Status', 'Date'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paginated.map(order => (
                  <tr
                    key={order.id}
                    className="hover:bg-secondary/30 transition-colors cursor-pointer"
                    onClick={() => setSelectedOrder(order)}
                  >
                    <td className="px-4 py-3">
                      <span className="text-xs font-mono text-primary hover:underline">
                        {order.provider_order_id?.slice(0, 12)}...
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-foreground">
                      {order.from_currency} → {order.to_currency}
                    </td>
                    <td className="px-4 py-3 text-sm text-foreground">{order.from_amount ?? '—'} {order.from_currency}</td>
                    <td className="px-4 py-3 text-sm text-primary">{order.to_amount ? `≈${order.to_amount}` : '—'}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground max-w-32 truncate">{order.user_email || 'Anon'}</td>
                    <td className="px-4 py-3 text-xs font-mono text-muted-foreground">{order.ip_address || '—'}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{order.country || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-lg font-medium ${STATUS_COLORS[order.status] || 'text-muted-foreground bg-secondary'}`}>
                        {order.status || '—'}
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

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <p className="text-xs text-muted-foreground">Page {page} of {totalPages}</p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
              <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>Next</Button>
            </div>
          </div>
        )}
      </motion.div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <ChangeNowOrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onStatusUpdate={handleStatusUpdate}
        />
      )}
    </div>
  );
}
