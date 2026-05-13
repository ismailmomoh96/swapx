/**
 * ProviderAdminTab — reusable isolated provider admin tab.
 * Pass a `provider` name and it shows orders, analytics, health, sync — scoped to that provider only.
 */
import { useState, useEffect, useMemo } from 'react';
import { RefreshCw, Search, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';

const STATUS_STYLES = {
  AWAITING_DEPOSIT: 'text-yellow-400 bg-yellow-400/10',
  RECEIVED:         'text-blue-400 bg-blue-400/10',
  EXCHANGING:       'text-purple-400 bg-purple-400/10',
  SENDING:          'text-cyan-400 bg-cyan-400/10',
  DONE:             'text-green-400 bg-green-400/10',
  FAILED:           'text-red-400 bg-red-400/10',
  EXPIRED:          'text-muted-foreground bg-secondary',
  REFUNDED:         'text-orange-400 bg-orange-400/10',
  PENDING:          'text-blue-400 bg-blue-400/10',
};

const ALL_STATUSES = Object.keys(STATUS_STYLES);
const PAGE_SIZE = 25;

function StatCard({ label, value, color = 'text-foreground' }) {
  return (
    <div className="glass rounded-xl p-3 border border-border text-center">
      <p className={`text-xl font-bold font-space ${color}`}>{value}</p>
      <p className="text-[10px] text-muted-foreground mt-0.5">{label}</p>
    </div>
  );
}

export default function ProviderAdminTab({ provider, accentColor = 'text-primary', orderTypeOptions = ['swap', 'buy', 'sell'] }) {
  const [orders, setOrders]       = useState([]);
  const [health, setHealth]       = useState(null);
  const [loading, setLoading]     = useState(true);
  const [syncing, setSyncing]     = useState(false);
  const [syncMsg, setSyncMsg]     = useState('');
  const [search, setSearch]       = useState('');
  const [filterType, setFilterType]     = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [page, setPage]           = useState(1);

  const load = async () => {
    setLoading(true);
    setSyncMsg('');
    try {
      const [ordersRes, healthRes] = await Promise.all([
        base44.functions.invoke('swapxAdmin', { action: 'listOrders', provider, limit: 200 }),
        base44.functions.invoke('swapxAdmin', { action: 'getProviderHealth' }),
      ]);
      setOrders(ordersRes.data?.orders || []);
      const ph = healthRes.data?.provider_health || {};
      setHealth(ph[provider] || null);
    } catch (e) {
      console.error(`[${provider}] load failed:`, e);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [provider]);

  const handleSync = async () => {
    setSyncing(true);
    setSyncMsg('');
    try {
      const res = await base44.functions.invoke('swapxAdmin', { action: 'bulkSyncOrders', provider });
      const d = res.data;
      setSyncMsg(`Synced ${d.synced} — ${d.updated} updated, ${d.failed} failed`);
      await load();
    } catch (_) { setSyncMsg('Sync failed'); }
    setSyncing(false);
  };

  const filtered = useMemo(() => {
    return orders.filter(o => {
      if (filterType   && o.order_type !== filterType)  return false;
      if (filterStatus && o.status !== filterStatus)    return false;
      if (search) {
        const q = search.toLowerCase();
        if (!o.provider_order_id?.toLowerCase().includes(q)
          && !o.user_email?.toLowerCase().includes(q)
          && !o.from_currency?.toLowerCase().includes(q)
          && !o.to_currency?.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [orders, filterType, filterStatus, search]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  useEffect(() => setPage(1), [search, filterType, filterStatus]);

  const stats = useMemo(() => ({
    total:    orders.length,
    done:     orders.filter(o => o.status === 'DONE').length,
    failed:   orders.filter(o => ['FAILED', 'EXPIRED'].includes(o.status)).length,
    active:   orders.filter(o => !['DONE', 'FAILED', 'EXPIRED', 'REFUNDED'].includes(o.status)).length,
    volume:   orders.filter(o => o.status === 'DONE').reduce((s, o) => s + (o.volume_usd || 0), 0),
  }), [orders]);

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard label="Total Orders" value={stats.total} />
        <StatCard label="Completed"    value={stats.done}   color="text-green-400" />
        <StatCard label="Active"       value={stats.active} color="text-blue-400" />
        <StatCard label="Failed"       value={stats.failed} color="text-red-400" />
        <StatCard label="Volume USD"   value={`$${stats.volume.toLocaleString(undefined, { maximumFractionDigits: 0 })}`} color={accentColor} />
      </div>

      {/* Health */}
      {health && (
        <div className="glass rounded-xl p-4 border border-border flex flex-wrap gap-6 items-center">
          <p className={`text-xs font-bold uppercase tracking-wide ${accentColor}`}>{provider} Health</p>
          <div className="flex gap-4 text-xs">
            <span className="text-green-400 font-semibold">{health.done} completed</span>
            <span className="text-red-400 font-semibold">{health.failed} failed</span>
            <span className="text-blue-400 font-semibold">{health.pending} active</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {stats.total > 0 && (
              <span className="text-xs text-muted-foreground">
                {Math.round((stats.done / stats.total) * 100)}% success rate
              </span>
            )}
            <span className={`text-xs px-2 py-0.5 rounded-full font-semibold border ${
              stats.failed === 0 ? 'text-green-400 bg-green-400/10 border-green-400/20'
              : stats.failed < 3 ? 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20'
              : 'text-red-400 bg-red-400/10 border-red-400/20'
            }`}>
              {stats.failed === 0 ? 'Healthy' : stats.failed < 3 ? 'Warning' : 'Degraded'}
            </span>
          </div>
        </div>
      )}

      {/* Filters + Sync */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search order ID, email, currency..."
            className="w-full bg-secondary border border-border rounded-xl pl-9 pr-4 py-2 text-sm outline-none focus:border-primary/50 text-foreground placeholder:text-muted-foreground"
          />
        </div>

        {orderTypeOptions.length > 1 && (
          <select value={filterType} onChange={e => setFilterType(e.target.value)}
            className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm text-foreground outline-none">
            <option value="">All Types</option>
            {orderTypeOptions.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        )}

        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm text-foreground outline-none">
          <option value="">All Statuses</option>
          {ALL_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>

        {(search || filterType || filterStatus) && (
          <button onClick={() => { setSearch(''); setFilterType(''); setFilterStatus(''); }}
            className="text-xs text-muted-foreground hover:text-foreground px-3 py-2 rounded-xl bg-secondary border border-border">
            Clear
          </button>
        )}

        <div className="flex gap-2 ml-auto">
          <Button variant="outline" size="sm" onClick={handleSync} disabled={syncing} className="gap-1.5 text-xs">
            {syncing ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
            {syncing ? 'Syncing…' : 'Sync Orders'}
          </Button>
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {syncMsg && (
        <div className="px-4 py-2 rounded-xl bg-primary/10 border border-primary/20 text-sm text-primary">
          {syncMsg}
        </div>
      )}

      <p className="text-xs text-muted-foreground">Showing {filtered.length} of {orders.length} orders</p>

      {/* Table */}
      <div className="glass rounded-2xl border border-border overflow-hidden">
        {loading ? (
          <div className="p-8 flex justify-center"><RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" /></div>
        ) : paginated.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground text-sm">No {provider} orders found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  {['Order ID', 'Type', 'Pair', 'From', 'To', 'Status', 'Env', 'User', 'Synced'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paginated.map(order => (
                  <tr key={order.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="px-4 py-3">
                      <span className="text-xs font-mono text-primary">
                        {order.provider_order_id ? order.provider_order_id.slice(0, 12) + '…' : order.id?.slice(0, 8) + '…'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-medium text-foreground capitalize">{order.order_type}</span>
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-foreground whitespace-nowrap">
                      {order.from_currency} → {order.to_currency}
                    </td>
                    <td className="px-4 py-3 text-xs text-foreground whitespace-nowrap">
                      {order.from_amount} {order.from_currency}
                    </td>
                    <td className="px-4 py-3 text-xs text-foreground whitespace-nowrap">
                      {order.to_amount > 0 ? `${order.to_amount} ${order.to_currency}` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-lg font-medium ${STATUS_STYLES[order.status] || 'text-muted-foreground bg-secondary'}`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium ${order.sandbox ? 'text-yellow-400' : 'text-green-400'}`}>
                        {order.sandbox ? 'Sandbox' : 'Live'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground max-w-28 truncate">
                      {order.user_email || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                      {order.last_synced
                        ? new Date(order.last_synced).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <p className="text-xs text-muted-foreground">Page {page} of {totalPages}</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Prev</Button>
              <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>Next</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}