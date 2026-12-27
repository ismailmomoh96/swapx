import { useState, useEffect, useMemo } from 'react';
import { BarChart3, RefreshCw, ArrowLeft, TrendingUp, Activity, AlertTriangle, CheckCircle2, Search, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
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
  EXPIRED: 'text-red-400 bg-red-400/10',
  EMERGENCY: 'text-red-400 bg-red-400/10',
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

function fmtReceive(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return v ?? '—';
  if (Math.abs(n) >= 1) return n.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  return n.toLocaleString('en-US', { maximumFractionDigits: 8 });
}
// --- Helpers for Country + Location + Email ---
function getCountry(o) {
  return o?.country || o?.ip_country || '—';
}
function getLocation(o) {
  const city = o?.ip_city || '';
  const state = o?.ip_state || '';
  const zip = o?.ip_zip || '';
  const cityState = [city, state].filter(Boolean).join(', ');
  if (!cityState && !zip) return '—';
  return zip ? (cityState ? `${cityState} ${zip}` : zip) : cityState;
}
function getEmail(o) {
  return o?.created_by || o?.user_id || 'Anon';
}

// --- LIVE DISPLAY STATUS + 24h shop rule (same as My Orders / Track) ---
// Admin shows raw DB status, but provider still says PENDING/waiting for expired orders.
// So we compute display status here: if still active, no deposit, and past expires_at OR older than 24h -> EXPIRED
// This is display-only, so Sync/Hard Sync overwriting DB back to PENDING will still show EXPIRED here.
function getDisplayStatus(o) {
  const raw = String(o?.status || '').toUpperCase();
  if (raw === 'DONE' || raw === 'COMPLETED') return 'DONE';
  if (['EXPIRED', 'FAILED', 'EMERGENCY', 'REFUNDED'].includes(raw)) return 'EXPIRED';
  const active = ['NEW', 'PENDING', 'EXCHANGE', 'WITHDRAW', 'AWAITING_DEPOSIT', 'RECEIVED', 'EXCHANGING', 'SENDING'];
  if (!active.includes(raw)) return raw;
  // Deposit seen -> not expired
  if (o?.from_tx_hash || o?.to_tx_hash) return raw;
  let exp = null;
  if (o?.expires_at) { try { exp = new Date(o.expires_at).getTime(); } catch {} }
  if (!exp && o?.created_date) { try { exp = new Date(o.created_date).getTime() + 24 * 60 * 60 * 1000; } catch {} }
  if (exp && Date.now() > exp) return 'EXPIRED';
  return raw;
}

// --- Provider separation ---
function isChangeNow(o) {
  const p = (o?.provider || '').toString().toLowerCase().trim();
  return p.includes('changenow') || p === 'cn';
}
function isFixedFloatSwap(o) {
  return !isChangeNow(o);
}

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
    const vol = (doneOrders || []).filter(isFixedFloatSwap).reduce((s, o) => s + (o.order_volume_usd || 0), 0);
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

  const swapOrders = useMemo(() => orders.filter(isFixedFloatSwap), [orders]);

  const pairs = useMemo(() => {
    const set = new Set(swapOrders.map(o => `${o.from_currency}/${o.to_currency}`));
    return Array.from(set).sort();
  }, [swapOrders]);

  const filtered = useMemo(() => {
    return swapOrders.filter(o => {
      if (search) {
        const q = search.toLowerCase();
        const hay = [
          o.order_id,
          o.ip_address,
          getEmail(o),
          getCountry(o),
          o.ip_country,
          o.ip_city,
          o.ip_state,
          o.ip_zip,
          o.from_currency,
          o.to_currency,
        ].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      // Use DISPLAY status for filter, so filtering by EXPIRED finds 24h-expired orders even if DB says PENDING
      if (filterStatus && getDisplayStatus(o) !== filterStatus) return false;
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
  }, [swapOrders, search, filterStatus, filterPair, filterDate]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => { setPage(1); }, [search, filterStatus, filterPair, filterDate]);

  const stats = {
    total: swapOrders.length,
    completed: swapOrders.filter(o => getDisplayStatus(o) === 'DONE').length,
    active: swapOrders.filter(o => ['NEW', 'PENDING', 'EXCHANGE', 'WITHDRAW', 'AWAITING_DEPOSIT', 'RECEIVED', 'EXCHANGING', 'SENDING'].includes(getDisplayStatus(o))).length,
    volume: completedVolume,
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen pt-24 flex items-center justify-center px-4 antialiased">
        <div className="text-center">
          <AlertTriangle className="w-12 h-12 text-yellow-400 mx-auto mb-4" />
          <h2 className="text-xl font-space font-bold tracking-[-0.02em] leading-tight text-foreground mb-2">Admin Access Required</h2>
          <p className="text-muted-foreground text-sm tracking-[0.01em] leading-relaxed mb-4">You need admin privileges to view this page.</p>
          <Link to="/"><Button variant="outline">Back to Swap</Button></Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 antialiased">
      <div className="max-w-7xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <Link to="/" className="inline-flex items-center gap-2 text-[13px] font-medium tracking-[0.02em] text-muted-foreground hover:text-foreground transition-colors mb-4">
            <ArrowLeft className="w-4 h-4" />Back to Swap
          </Link>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-[28px] sm:text-[32px] leading-[1.1] tracking-[-0.025em] font-space font-bold gradient-text">Admin Dashboard</h1>
              <p className="text-muted-foreground mt-1.5 text-[13px] sm:text-sm tracking-[0.01em] leading-relaxed">Monitor and manage all transactions</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setMaintenance(!maintenance)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium tracking-[0.02em] transition-colors border ${maintenance ? 'bg-yellow-400/10 border-yellow-400/30 text-yellow-400' : 'bg-secondary border-border text-muted-foreground'}`}
              >
                {maintenance ? '⚠ Maint. ON' : '✓ Maint. OFF'}
              </button>
              <Link to="/referrals">
                <Button variant="outline" size="sm" className="gap-2 tracking-[0.02em]">
                  <Users className="w-4 h-4" /><span className="hidden sm:inline">Referrals</span>
                </Button>
              </Link>
              <Button variant="outline" size="sm" onClick={handleSyncStatuses} disabled={syncing || hardSyncing} className="text-xs gap-2 tracking-[0.02em]">
                {syncing ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Activity className="w-3 h-3" />}
                <span className="hidden sm:inline">{syncing ? 'Syncing...' : 'Sync'}</span>
              </Button>
              <Button variant="outline" size="sm" onClick={handleHardSync} disabled={syncing || hardSyncing} className="text-xs gap-2 border-primary/30 text-primary hover:bg-primary/10 tracking-[0.02em]">
                {hardSyncing ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Activity className="w-3 h-3" />}
                <span className="hidden sm:inline">{hardSyncing ? 'Hard Syncing...' : 'Hard Sync'}</span>
              </Button>
              <Button variant="outline" size="sm" onClick={handleBackfill} disabled={backfilling} className="text-xs gap-2 tracking-[0.02em]">
                {backfilling ? <RefreshCw className="w-3 h-3 animate-spin" /> : <BarChart3 className="w-3 h-3" />}
                <span className="hidden sm:inline">{backfilling ? 'Backfilling...' : 'Fix Vol'}</span>
              </Button>
              <Button variant="outline" size="icon" onClick={loadOrders} disabled={loading}>
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </div>
        </motion.div>

        <div className="flex flex-wrap gap-2 mb-6">
          {[{ id: 'swaps', label: 'Swaps (FF)' }, { id: 'quidax', label: 'Quidax' }, { id: 'transfi', label: 'TransFi' }, { id: 'changenow', label: 'ChangeNOW' }, { id: 'waitlist', label: '📋 Waitlist' }].map(tab => (
            <button key={tab.id} onClick={() => setActiveSection(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-[13px] sm:text-sm font-semibold tracking-[0.02em] leading-none border transition-all ${activeSection === tab.id ? 'bg-primary/10 border-primary/40 text-primary' : 'bg-secondary border-border text-muted-foreground hover:text-foreground'}`}>
              {tab.label}
            </button>
          ))}
        </div>

        {backfillMsg && (
          <div className="mb-4 px-4 py-2 rounded-xl bg-green-400/10 border border-green-400/20 text-sm tracking-[0.01em] leading-relaxed text-green-400">
            {backfillMsg}
          </div>
        )}

        {activeSection === 'quidax' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <QuidaxAdminTab />
          </motion.div>
        )}

        {activeSection === 'transfi' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <TransfiAdminTab />
          </motion.div>
        )}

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
              <p className="text-2xl font-space font-bold tracking-[-0.02em] leading-none tabular-nums text-foreground">{stat.value}</p>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground mt-2.5">{stat.label}</p>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass rounded-2xl border border-border p-4 mb-4"
        >
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-48">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search Order ID, IP, Email, Country, City..."
                className="w-full bg-secondary border border-border rounded-xl pl-9 pr-4 py-2 text-sm tracking-[0.01em] leading-relaxed outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
              />
            </div>
            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm tracking-[0.01em] outline-none focus:border-primary/50 transition-colors text-foreground"
            >
              <option value="">All Statuses</option>
              {ALL_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select
              value={filterPair}
              onChange={e => setFilterPair(e.target.value)}
              className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm tracking-[0.01em] outline-none focus:border-primary/50 transition-colors text-foreground"
            >
              <option value="">All Pairs</option>
              {pairs.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
            <input
              type="date"
              value={filterDate}
              onChange={e => setFilterDate(e.target.value)}
              className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm tracking-[0.01em] tabular-nums outline-none focus:border-primary/50 transition-colors text-foreground"
            />
            {(search || filterStatus || filterPair || filterDate) && (
              <button
                onClick={() => { setSearch(''); setFilterStatus(''); setFilterPair(''); setFilterDate(''); }}
                className="text-xs tracking-[0.02em] text-muted-foreground hover:text-foreground transition-colors px-3 py-2 rounded-xl bg-secondary border border-border"
              >
                Clear
              </button>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-2.5 tracking-[0.02em] leading-relaxed">
            Showing {filtered.length} of {swapOrders.length} orders • FixedFloat only • Country from IP for Swap, from selection for Ramp
          </p>
        </motion.div>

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
            <div className="p-8 text-center text-muted-foreground text-sm tracking-[0.01em]">No orders match your filters</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    {['Order ID', 'Pair', 'Amount', 'Receive', 'Status', 'Country', 'Location', 'IP Address', 'Email', 'Date'].map(h => (
                     <th key={h} className="text-left px-4 py-3.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-foreground whitespace-nowrap">{h}</th>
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
                      <td className="px-4 py-3.5">
                        <span className="text-xs font-mono tracking-[0.02em] text-primary hover:underline">
                          {order.order_id?.slice(0, 8)}...
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-sm font-medium tracking-[0.01em] leading-none text-foreground whitespace-nowrap tabular-nums">
                        {order.from_currency} → {order.to_currency}
                      </td>
                      <td className="px-4 py-3.5 text-sm text-foreground whitespace-nowrap tracking-[0.01em] leading-none tabular-nums">{order.from_amount} {order.from_currency}</td>
                      <td className="px-4 py-3.5 text-sm text-cyan-400 whitespace-nowrap tracking-[0.01em] leading-none tabular-nums">≈{fmtReceive(order.to_amount)} {order.to_currency}</td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-block text-[11px] px-2.5 py-1 rounded-lg font-semibold uppercase tracking-[0.07em] leading-none whitespace-nowrap ${STATUS_COLORS[getDisplayStatus(order)] || 'text-muted-foreground bg-secondary'}`}>
                          {getDisplayStatus(order)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-[13px] text-foreground font-medium whitespace-nowrap tracking-[0.01em] leading-none">
                        {getCountry(order)}
                      </td>
                      <td className="px-4 py-3.5 text-[13px] text-muted-foreground whitespace-nowrap tracking-[0.01em] leading-none">
                        {getLocation(order)}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-mono tracking-[0.01em] text-muted-foreground whitespace-nowrap tabular-nums">
                        {order.ip_address || '—'}
                      </td>
                      <td className="px-4 py-3.5 text-[13px] text-muted-foreground max-w-40 truncate tracking-[0.01em] leading-none" title={getEmail(order)}>
                        {getEmail(order)}
                      </td>
                      <td className="px-4 py-3.5 text-[13px] text-muted-foreground whitespace-nowrap tracking-[0.01em] leading-none tabular-nums">
                        {order.created_date ? new Date(order.created_date).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border">
              <p className="text-xs text-muted-foreground tracking-[0.02em]">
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
      {selectedOrder && (
        <OrderDetailModal
          order={{ ...selectedOrder, status: getDisplayStatus(selectedOrder) }}
          onClose={() => setSelectedOrder(null)}
          onStatusUpdate={handleStatusUpdate}
        />
      )}
    </div>
  );
}
