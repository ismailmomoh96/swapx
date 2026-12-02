import { useState, useEffect, useMemo } from 'react';
import { BarChart3, RefreshCw, ArrowLeft, TrendingUp, Activity, AlertTriangle, CheckCircle2, Search, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/lib/AuthContext';
import OrderDetailModal from '@/components/admin/OrderDetailModal';
import QuidaxAdminTab from '@/components/admin/QuidaxAdminTab';
import TransfiAdminTab from '@/components/admin/TransfiAdminTab';
import ChangeNowAdminTab from '@/components/admin/ChangeNowAdminTab';
import WaitlistAdminTab from '@/components/admin/WaitlistAdminTab';

const STATUS_COLORS = {
  NEW: 'text-yellow-400 bg-yellow-400/10',
  PENDING: 'text-blue-400 bg-blue-400/10',
  EXCHANGE: 'text-purple-400 bg-purple-400/10',
  WITHDRAW: 'text-cyan-400 bg-cyan-400/10',
  DONE: 'text-green-400 bg-green-400/10',
  EXPIRED: 'text-muted-foreground bg-secondary',
  EMERGENCY: 'text-red-400 bg-red-400/10',
  // Normalized statuses (from InternalOrder / swapxAdmin)
  AWAITING_DEPOSIT: 'text-yellow-400 bg-yellow-400/10',
  RECEIVED: 'text-blue-400 bg-blue-400/10',
  EXCHANGING: 'text-purple-400 bg-purple-400/10',
  SENDING: 'text-cyan-400 bg-cyan-400/10',
  FAILED: 'text-red-400 bg-red-400/10',
  REFUNDED: 'text-orange-400 bg-orange-400/10',
};

const ALL_STATUSES = ['NEW', 'PENDING', 'EXCHANGE', 'WITHDRAW', 'DONE', 'EXPIRED', 'EMERGENCY',
  'AWAITING_DEPOSIT', 'RECEIVED', 'EXCHANGING', 'SENDING', 'FAILED', 'REFUNDED'];
const PAGE_SIZE = 20;

export default function Admin() {
  const [activeSection, setActiveSection] = useState('swaps');

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [maintenance, setMaintenance] = useState(false);
  const [completedVolume, setCompletedVolume] = useState(0);
  const [backfilling, setBackfilling] = useState(false);
  const [backfillMsg, setBackfillMsg] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPair, setFilterPair] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [page, setPage] = useState(1);
  const { user } = useAuth();

  useEffect(() => { loadOrders(); }, []);

  const loadOrders = async () => {
    setLoading(true);
    const [{ data }, { data: doneOrders }] = await Promise.all([
      supabase.from('SwapOrder').select('*').order('created_date', { ascending: false }).limit(500),
      supabase.from('SwapOrder').select('*').eq('status', 'DONE').order('created_date', { ascending: false }).limit(10000),
    ]);
    setOrders(data || []);
    const vol = (doneOrders || []).reduce((s, o) => s + (o.order_volume_usd || 0), 0);
    setCompletedVolume(vol);
    setLoading(false);
  };

  const handleBackfill = async () => {
    setBackfilling(true);
    setBackfillMsg('');
    const r = await fetch('/.netlify/functions/backfillVolume', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const d = await r.json();
    setBackfillMsg(d?.message || 'Done');
    setBackfilling(false);
    loadOrders();
  };

  const [syncing, setSyncing] = useState(false);
  const [hardSyncing, setHardSyncing] = useState(false);

  const handleSyncStatuses = async () => {
    setSyncing(true);
    setBackfillMsg('');
    const r = await fetch('/.netlify/functions/syncOrderStatuses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const d = await r.json();
    setBackfillMsg(d?.message
      ? `Sync: ${d.updated} updated, ${d.expired} expired, ${d.failed} failed (${d.checked} checked)`
      : 'Sync done');
    setSyncing(false);
    loadOrders();
  };

  const handleHardSync = async () => {
    setHardSyncing(true);
    setBackfillMsg('');
    const r = await fetch('/.netlify/functions/syncOrderStatuses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hardSync: true }),
    });
    const d = await r.json();
    setBackfillMsg(d?.message
      ? `Hard Sync: ${d.updated} updated, ${d.expired} expired, ${d.failed} failed (${d.checked} checked)`
      : 'Hard Sync done');
    setHardSyncing(false);
    loadOrders();
  };

  const handleStatusUpdate = (id, newStatus) => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status: newStatus } : o));
  };

  // Unique currency pairs for filter
  const pairs = useMemo(() => {
    const set = new Set(orders.map(o => `${o.from_currency}/${o.to_currency}`));
    return Array.from(set).sort();
  }, [orders]);

  // Filtered + searched orders
  const filtered = useMemo(() => {
    return orders.filter(o => {
      if (search && !o.order_id?.toLowerCase().includes(search.toLowerCase())) return false;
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

  const stats = {
    total: orders.length,
    completed: orders.filter(o => o.status === 'DONE').length,
    active: orders.filter(o => ['NEW', 'PENDING', 'EXCHANGE', 'WITHDRAW'].includes(o.status)).length,
    volume: completedVolume,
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
      <div className="max-w-7xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4">
            <ArrowLeft className="w-4 h-4" />Back to Swap
          </Link>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-space font-bold gradient-text">Admin Dashboard</h1>
              <p className="text-muted-foreground mt-1">Monitor and manage all transactions</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setMaintenance(!maintenance)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-colors border ${maintenance ? 'bg-yellow-400/10 border-yellow-400/30 text-yellow-400' : 'bg-secondary border-border text-muted-foreground'}`}
              >
                {maintenance ? '⚠ Maint. ON' : '✓ Maint. OFF'}
              </button>
              <Link to="/referrals">
                <Button variant="outline" size="sm" className="gap-2">
                  <Users className="w-4 h-4" /><span className="hidden sm:inline">Referrals</span>
                </Button>
              </Link>
              <Button variant="outline" size="sm" onClick={handleSyncStatuses} disabled={syncing || hardSyncing} className="text-xs gap-2">
                {syncing ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Activity className="w-3 h-3" />}
                <span className="hidden sm:inline">{syncing ? 'Syncing...' : 'Sync'}</span>
              </Button>
              <Button variant="outline" size="sm" onClick={handleHardSync} disabled={syncing || hardSyncing} className="text-xs gap-2 border-primary/30 text-primary hover:bg-primary/10">
                {hardSyncing ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Activity className="w-3 h-3" />}
                <span className="hidden sm:inline">{hardSyncing ? 'Hard Syncing...' : 'Hard Sync'}</span>
              </Button>
              <Button variant="outline" size="sm" onClick={handleBackfill} disabled={backfilling} className="text-xs gap-2">
                {backfilling ? <RefreshCw className="w-3 h-3 animate-spin" /> : <BarChart3 className="w-3 h-3" />}
                <span className="hidden sm:inline">{backfilling ? 'Backfilling...' : 'Fix Vol'}</span>
              </Button>
              <Button variant="outline" size="icon" onClick={loadOrders} disabled={loading}>
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </div>
        </motion.div>

        {/* Section tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          {[{ id: 'swaps', label: 'Swaps (FF)' }, { id: 'quidax', label: 'Quidax' }, { id: 'transfi', label: 'TransFi' }, { id: 'changenow', label: 'ChangeNOW' }, { id: 'waitlist', label: '📋 Waitlist' }].map(tab => (
            <button key={tab.id} onClick={() => setActiveSection(tab.id)}
              className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all ${activeSection === tab.id ? 'bg-primary/10 border-primary/40 text-primary' : 'bg-secondary border-border text-muted-foreground hover:text-foreground'}`}>
              {tab.label}
            </button>
          ))}
        </div>

        {/* Backfill message */}
        {backfillMsg && (
          <div className="mb-4 px-4 py-2 rounded-xl bg-green-400/10 border border-green-400/20 text-sm text-green-400">
            {backfillMsg}
          </div>
        )}

        {/* Quidax Section */}
        {activeSection === 'quidax' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <QuidaxAdminTab />
          </motion.div>
        )}

        {/* TransFi Section */}
        {activeSection === 'transfi' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <TransfiAdminTab />
          </motion.div>
        )}

        {/* ChangeNOW Section */}
        {activeSection === 'changenow' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <ChangeNowAdminTab />
          </motion.div>
        )}

        {activeSection === 'waitlist' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <WaitlistAdminTab />
          </motion.div>
        )}

        {activeSection !== 'quidax' && activeSection !== 'transfi' && activeSection !== 'changenow' && activeSection !== 'waitlist' && <>
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Total Orders', value: stats.total, icon: Activity, color: 'text-primary' },
            { label: 'Completed', value: stats.completed, icon: CheckCircle2, color: 'text-green-400' },
            { label: 'Active', value: stats.active, icon: TrendingUp, color: 'text-blue-400' },
            { label: 'Volume (approx USD)', value: `$${stats.volume.toLocaleString('en-US', { maximumFractionDigits: 0 })}`, icon: BarChart3, color: 'text-accent' },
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

        {/* Search & Filters */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass rounded-2xl border border-border p-4 mb-4"
        >
          <div className="flex flex-wrap gap-3 items-center">
            {/* Search */}
            <div className="relative flex-1 min-w-48">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search by Order ID..."
                className="w-full bg-secondary border border-border rounded-xl pl-9 pr-4 py-2 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
              />
            </div>

            {/* Status filter */}
            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm outline-none focus:border-primary/50 transition-colors text-foreground"
            >
              <option value="">All Statuses</option>
              {ALL_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>

            {/* Pair filter */}
            <select
              value={filterPair}
              onChange={e => setFilterPair(e.target.value)}
              className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm outline-none focus:border-primary/50 transition-colors text-foreground"
            >
              <option value="">All Pairs</option>
              {pairs.map(p => <option key={p} value={p}>{p}</option>)}
            </select>

            {/* Date filter */}
            <input
              type="date"
              value={filterDate}
              onChange={e => setFilterDate(e.target.value)}
              className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm outline-none focus:border-primary/50 transition-colors text-foreground"
            />

            {(search || filterStatus || filterPair || filterDate) && (
              <button
                onClick={() => { setSearch(''); setFilterStatus(''); setFilterPair(''); setFilterDate(''); }}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors px-3 py-2 rounded-xl bg-secondary border border-border"
              >
                Clear
              </button>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Showing {filtered.length} of {orders.length} orders
          </p>
        </motion.div>

        {/* Orders Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass rounded-2xl border border-border overflow-hidden"
        >
          {loading ? (
            <div className="p-8 flex items-center justify-center">
              <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : paginated.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">No orders match your filters</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    {['Order ID', 'Pair', 'Amount', 'Status', 'IP Address', 'Language', 'User', 'Date'].map(h => (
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
                          {order.order_id?.slice(0, 8)}...
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-foreground">
                        {order.from_currency} → {order.to_currency}
                      </td>
                      <td className="px-4 py-3 text-sm text-foreground">{order.from_amount} {order.from_currency}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-1 rounded-lg font-medium ${STATUS_COLORS[order.status] || 'text-muted-foreground bg-secondary'}`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-muted-foreground">
                        {order.ip_address || '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {order.language || '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground max-w-28 truncate">
                        {order.user_id || 'Anon'}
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
              <p className="text-xs text-muted-foreground">
                Page {page} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                  Previous
                </Button>
                <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </motion.div>
        </>}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onStatusUpdate={handleStatusUpdate}
        />
      )}
    </div>
  );
}
