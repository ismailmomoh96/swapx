/**
  * InternalOrdersTab — unified admin view over all providers via InternalOrder entity
 */
import { useState, useEffect, useMemo } from 'react';
import { RefreshCw, Search, CheckCircle2, AlertCircle, Clock, ArrowRightLeft, Loader2, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';

const PROVIDERS = ['fixedfloat', 'changenow', 'transfi', 'quidax'];
const ORDER_TYPES = ['swap', 'buy', 'sell'];

const STATUS_STYLES = {
  AWAITING_DEPOSIT: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20',
  RECEIVED:         'text-blue-400   bg-blue-400/10   border-blue-400/20',
  EXCHANGING:       'text-purple-400 bg-purple-400/10 border-purple-400/20',
  SENDING:          'text-cyan-400   bg-cyan-400/10   border-cyan-400/20',
  DONE:             'text-green-400  bg-green-400/10  border-green-400/20',
  FAILED:           'text-red-400    bg-red-400/10    border-red-400/20',
  EXPIRED:          'text-muted-foreground bg-secondary border-border',
  REFUNDED:         'text-orange-400 bg-orange-400/10 border-orange-400/20',
  PENDING:          'text-blue-400   bg-blue-400/10   border-blue-400/20',
};

const PROVIDER_COLORS = {
  fixedfloat: 'text-cyan-400',
  changenow:  'text-green-400',
  transfi:    'text-purple-400',
  quidax:     'text-yellow-400',
};

function StatCard({ label, value, sub, color = 'text-foreground' }) {
  return (
    <div className="glass rounded-2xl p-4 border border-border">
      <p className={`text-2xl font-space font-bold ${color}`}>{value}</p>
      <p className="text-xs text-muted-foreground mt-1">{label}</p>
      {sub && <p className="text-xs text-muted-foreground/60 mt-0.5">{sub}</p>}
    </div>
  );
}

function ProviderBadge({ provider }) {
  return (
    <span className={`text-xs font-semibold capitalize ${PROVIDER_COLORS[provider] || 'text-foreground'}`}>
      {provider}
    </span>
  );
}

export default function InternalOrdersTab() {
  const [orders, setOrders] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [search, setSearch] = useState('');
  const [filterProvider, setFilterProvider] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 25;

  const load = async () => {
    setLoading(true);
    setSyncMsg('');
    try {
      const [ordersRes, analyticsRes] = await Promise.all([
        fetch('/.netlify/functions/swapxAdmin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'listOrders', params: { limit: 200 } }),
        }).then(r => r.json()),
        fetch('/.netlify/functions/swapxAdmin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'getAnalytics', params: {} }),
        }).then(r => r.json()),
      ]);
      setOrders(ordersRes?.orders || []);
      setAnalytics(analyticsRes?.analytics || null);
    } catch (e) {
      console.error('Failed to load:', e);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleBulkSync = async (provider = '') => {
    setSyncing(true);
    setSyncMsg('');
    try {
      const r = await fetch('/.netlify/functions/swapxAdmin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'bulkSyncOrders', params: provider ? { provider } : {} }),
      });
      const d = await r.json();
      setSyncMsg(`Synced ${d.synced} orders — ${d.updated} updated, ${d.failed} failed`);
      await load();
    } catch (_) { setSyncMsg('Sync failed'); }
    setSyncing(false);
  };

  const filtered = useMemo(() => {
    return orders.filter(o => {
      if (filterProvider && o.provider !== filterProvider) return false;
      if (filterType     && o.order_type !== filterType)   return false;
      if (filterStatus   && o.status !== filterStatus)     return false;
      if (search) {
        const q = search.toLowerCase();
        if (!o.provider_order_id?.toLowerCase().includes(q)
          && !o.user_email?.toLowerCase().includes(q)
          && !o.from_currency?.toLowerCase().includes(q)
          && !o.to_currency?.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [orders, filterProvider, filterType, filterStatus, search]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  useEffect(() => { setPage(1); }, [search, filterProvider, filterType, filterStatus]);

  return (
    <div className="space-y-6">
      {/* Analytics summary */}
      {analytics && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          <StatCard label="Total Orders" value={analytics.total_orders} />
          <StatCard label="Volume USD" value={`$${analytics.total_volume_usd?.toLocaleString()}`} color="text-primary" />
          <StatCard label="Last 24h" value={analytics.last_24h} />
          <StatCard label="Last 7d" value={analytics.last_7d} />
          <StatCard label="Completed" value={analytics.by_status?.DONE || 0} color="text-green-400" />
          <StatCard label="Failed" value={(analytics.by_status?.FAILED || 0) + (analytics.by_status?.EXPIRED || 0)} color="text-red-400" />
        </div>
      )}

      {/* Provider health */}
      {analytics?.provider_health && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(analytics.provider_health).map(([prov, ph]) => (
            <div key={prov} className="glass rounded-xl p-3 border border-border">
              <p className={`text-xs font-bold uppercase mb-2 ${PROVIDER_COLORS[prov] || 'text-foreground'}`}>{prov}</p>
              <div className="flex gap-3 text-xs">
                <span className="text-green-400">{ph.done} done</span>
                <span className="text-red-400">{ph.failed} failed</span>
                <span className="text-muted-foreground">{ph.pending} active</span>
              </div>
              <p className="text-xs text-muted-foreground/60 mt-1">${(ph.volume_usd || 0).toLocaleString()} vol</p>
            </div>
          ))}
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search order ID, email, currency..."
            className="w-full bg-secondary border border-border rounded-xl pl-9 pr-4 py-2 text-sm outline-none focus:border-primary/50 text-foreground placeholder:text-muted-foreground"
          />
        </div>

        <select value={filterProvider} onChange={e => setFilterProvider(e.target.value)}
          className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm text-foreground outline-none">
          <option value="">All Providers</option>
          {PROVIDERS.map(p => <option key={p} value={p}>{p}</option>)}
        </select>

        <select value={filterType} onChange={e => setFilterType(e.target.value)}
          className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm text-foreground outline-none">
          <option value="">All Types</option>
          {ORDER_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
        </select>

        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm text-foreground outline-none">
          <option value="">All Statuses</option>
          {Object.keys(STATUS_STYLES).map(s => <option key={s} value={s}>{s}</option>)}
        </select>

        {(search || filterProvider || filterType || filterStatus) && (
          <button onClick={() => { setSearch(''); setFilterProvider(''); setFilterType(''); setFilterStatus(''); }}
            className="text-xs text-muted-foreground hover:text-foreground px-3 py-2 rounded-xl bg-secondary border border-border">
            Clear
          </button>
        )}

        <div className="flex gap-2 ml-auto">
          <Button variant="outline" size="sm" onClick={() => handleBulkSync(filterProvider)} disabled={syncing} className="gap-1.5 text-xs">
            {syncing ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
            {syncing ? 'Syncing…' : `Sync ${filterProvider || 'All'}`}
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
          <div className="p-8 text-center text-muted-foreground text-sm">No orders match your filters</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  {['Provider', 'Type', 'Pair', 'Amount', 'Status', 'User', 'Env', 'Last Synced'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paginated.map(order => (
                  <tr key={order.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="px-4 py-3">
                      <div>
                        <ProviderBadge provider={order.provider} />
                        <p className="text- font-mono text-muted-foreground/60 mt-0.5 max-w-20 truncate">
                          {order.provider_order_id || '—'}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-medium text-foreground capitalize">{order.order_type}</span>
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-foreground whitespace-nowrap">
                      {order.from_currency} → {order.to_currency}
                    </td>
                    <td className="px-4 py-3 text-sm text-foreground whitespace-nowrap">
                      {order.from_amount} {order.from_currency}
                      {order.to_amount > 0 && (
                        <p className="text- text-muted-foreground">{order.to_amount} {order.to_currency}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-lg font-medium border ${STATUS_STYLES[order.status] || 'text-muted-foreground bg-secondary border-border'}`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground max-w-32 truncate">
                      {order.user_email || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium ${order.sandbox ? 'text-yellow-400' : 'text-green-400'}`}>
                        {order.sandbox ? 'Sandbox' : 'Live'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                      {order.last_synced ? new Date(order.last_synced).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : '—'}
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
