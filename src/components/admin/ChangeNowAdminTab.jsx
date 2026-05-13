import { useState, useEffect, useMemo } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { base44 } from '@/api/base44Client';

const STATUS_COLORS = {
  waiting:    'text-yellow-400 bg-yellow-400/10',
  confirming: 'text-blue-400 bg-blue-400/10',
  exchanging: 'text-purple-400 bg-purple-400/10',
  sending:    'text-cyan-400 bg-cyan-400/10',
  finished:   'text-green-400 bg-green-400/10',
  failed:     'text-red-400 bg-red-400/10',
  refunded:   'text-orange-400 bg-orange-400/10',
  expired:    'text-muted-foreground bg-secondary',
  DONE:       'text-green-400 bg-green-400/10',
  FAILED:     'text-red-400 bg-red-400/10',
  PENDING:    'text-yellow-400 bg-yellow-400/10',
};

export default function ChangeNowAdminTab() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await base44.functions.invoke('changenow', { action: 'adminListOrders', limit: 200 });
      setOrders(res.data?.orders || []);
    } catch (e) {
      console.error('ChangeNOW admin load error:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadOrders(); }, []);

  const filtered = useMemo(() => {
    return orders.filter(o => {
      if (search && !o.provider_order_id?.toLowerCase().includes(search.toLowerCase()) && !o.user_email?.toLowerCase().includes(search.toLowerCase())) return false;
      if (filterStatus && o.status !== filterStatus) return false;
      return true;
    });
  }, [orders, search, filterStatus]);

  const stats = useMemo(() => ({
    total: orders.length,
    done: orders.filter(o => ['DONE', 'finished'].includes(o.status)).length,
    active: orders.filter(o => !['DONE', 'FAILED', 'EXPIRED', 'finished', 'failed', 'expired', 'refunded'].includes(o.status)).length,
  }), [orders]);

  const statuses = [...new Set(orders.map(o => o.status))].filter(Boolean).sort();

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Orders', value: stats.total, color: 'text-primary' },
          { label: 'Completed', value: stats.done, color: 'text-green-400' },
          { label: 'Active', value: stats.active, color: 'text-blue-400' },
        ].map(s => (
          <div key={s.label} className="glass rounded-2xl p-4 border border-border">
            <p className={`text-2xl font-space font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="glass rounded-2xl border border-border p-4">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by Order ID or email..."
              className="w-full bg-secondary border border-border rounded-xl pl-9 pr-4 py-2 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
            />
          </div>
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
            className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm outline-none text-foreground">
            <option value="">All Statuses</option>
            {statuses.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <button onClick={loadOrders} disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-secondary border border-border text-sm text-muted-foreground hover:text-foreground transition-colors">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
        <p className="text-xs text-muted-foreground mt-2">Showing {filtered.length} of {orders.length} orders</p>
      </div>

      {/* Table */}
      <div className="glass rounded-2xl border border-border overflow-hidden">
        {loading ? (
          <div className="p-8 flex items-center justify-center">
            <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">No ChangeNOW orders found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  {['Order ID', 'From', 'To', 'Amount', 'User', 'Status', 'Date'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map(order => (
                  <tr key={order.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="px-4 py-3 text-xs font-mono text-primary">{(order.provider_order_id || order.id)?.slice(0, 12)}...</td>
                    <td className="px-4 py-3 text-sm font-medium text-foreground">{order.from_currency || '—'}</td>
                    <td className="px-4 py-3 text-sm font-medium text-foreground">{order.to_currency || '—'}</td>
                    <td className="px-4 py-3 text-sm text-foreground">{order.from_amount || '—'}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground max-w-32 truncate">{order.user_email || 'Anon'}</td>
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
      </div>
    </div>
  );
}