import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';

function fmtReceive(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return v ?? '—';
  if (Math.abs(n) >= 1) return n.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  return n.toLocaleString('en-US', { maximumFractionDigits: 8 });
}
// FAST ChangeNOW tab + Order Details modal like FF tab.
// Click any row -> popup like FF: Created / Updated / Expires / User / IP / Deposit / Recipient / View on ChangeNOW

const STATUS_COLORS = {
  PENDING: 'text-yellow-400 bg-yellow-400/10',
  NEW: 'text-yellow-400 bg-yellow-400/10',
  AWAITING_DEPOSIT: 'text-yellow-400 bg-yellow-400/10',
  EXCHANGE: 'text-purple-400 bg-purple-400/10',
  EXCHANGING: 'text-purple-400 bg-purple-400/10',
  WITHDRAW: 'text-cyan-400 bg-cyan-400/10',
  SENDING: 'text-cyan-400 bg-cyan-400/10',
  RECEIVED: 'text-blue-400 bg-blue-400/10',
  DONE: 'text-green-400 bg-green-400/10',
  COMPLETED: 'text-green-400 bg-green-400/10',
  EXPIRED: 'text-red-400 bg-red-400/10',
  FAILED: 'text-red-400 bg-red-400/10',
};

function getDisplayStatus(o) {
  const raw = String(o?.status || '').toUpperCase();
  if (raw === 'DONE' || raw === 'COMPLETED') return 'DONE';
  if (['EXPIRED', 'FAILED', 'EMERGENCY', 'REFUNDED'].includes(raw)) return 'EXPIRED';
  const active = ['NEW', 'PENDING', 'EXCHANGE', 'WITHDRAW', 'AWAITING_DEPOSIT', 'RECEIVED', 'EXCHANGING', 'SENDING'];
  if (!active.includes(raw)) return raw;
  if (o?.from_tx_hash || o?.to_tx_hash) return raw;
  let exp = null;
  if (o?.expires_at) { try { exp = new Date(o.expires_at).getTime(); } catch {} }
  if (!exp && o?.created_date) { try { exp = new Date(o.created_date).getTime() + 24 * 60 * 60 * 1000; } catch {} }
  if (exp && Date.now() > exp) return 'EXPIRED';
  return raw;
}

function isChangeNow(o) {
  const p = (o?.provider || '').toString().toLowerCase().trim();
  return p.includes('changenow') || p === 'cn';
}

function fmtDate(v) {
  if (!v) return '—';
  try { return new Date(v).toLocaleString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }); } catch { return '—'; }
}

function getDeposit(o) {
  return o?.deposit_address || o?.payin_address || o?.from_address || o?.deposit_wallet || o?.payin_wallet || o?.address_from || '';
}
function getRecipient(o) {
  return o?.recipient_address || o?.to_address || o?.payout_address || o?.to_wallet || o?.wallet_address || o?.address_to || '';
}
function getUser(o) {
  const e = o?.created_by || o?.user_id || '';
  if (!e || e === 'Anon') return 'Anonymous';
  return e;
}

export default function ChangeNowAdminTab() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [copied, setCopied] = useState('');

  const loadFromDbOnly = async () => {
    const { data } = await supabase.from('SwapOrder').select('*').order('created_date', { ascending: false }).limit(500);
    const cn = (data || []).filter(isChangeNow);
    setOrders(cn);
    setLoading(false);
  };

  useEffect(() => {
    loadFromDbOnly();
    const t = setInterval(() => { loadFromDbOnly(); }, 30000);
    return () => clearInterval(t);
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    setSyncMsg('');
    try {
      const r = await fetch('/.netlify/functions/syncOrderStatuses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const d = await r.json();
      setSyncMsg(d?.message ? `Sync: ${d.updated} updated, ${d.expired} expired (${d.checked} checked)` : 'Sync done');
    } catch { setSyncMsg('Sync failed - showing database status'); }
    setSyncing(false);
    loadFromDbOnly();
  };

  const filtered = useMemo(() => {
    if (!search) return orders;
    const q = search.toLowerCase();
    return orders.filter(o => {
      const hay = [o.order_id, o.created_by, o.user_id, o.ip_address, o.ip_country, o.from_currency, o.to_currency].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [orders, search]);

  const stats = {
    total: orders.length,
    completed: orders.filter(o => getDisplayStatus(o) === 'DONE').length,
    active: orders.filter(o => ['NEW', 'PENDING', 'EXCHANGE', 'WITHDRAW', 'AWAITING_DEPOSIT', 'RECEIVED', 'EXCHANGING', 'SENDING'].includes(getDisplayStatus(o))).length,
  };

  const copyText = async (txt, key) => {
    if (!txt) return;
    try { await navigator.clipboard.writeText(txt); setCopied(key); setTimeout(() => setCopied(''), 1500); } catch {}
  };

  const sel = selectedOrder;
  const selStatus = sel ? getDisplayStatus(sel) : '';

  return (
    <div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'TOTAL ORDERS', value: stats.total },
          { label: 'COMPLETED', value: stats.completed },
          { label: 'ACTIVE', value: stats.active },
          { label: 'VOLUME (USD)', value: '—' },
        ].map(s => (
          <div key={s.label} className="glass rounded-2xl p-5 border border-border">
            <p className="text-2xl font-space font-bold tracking-[-0.02em] leading-none tabular-nums text-foreground">{s.value}</p>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground mt-2.5">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="glass rounded-2xl border border-border p-4 mb-4">
        <div className="flex flex-wrap gap-3 items-center">
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by Order ID or email..."
            className="flex-1 min-w-48 bg-secondary border border-border rounded-xl px-4 py-2 text-sm tracking-[0.01em] outline-none focus:border-primary/50 text-foreground placeholder:text-muted-foreground"
          />
        </div>
        <p className="text-xs text-muted-foreground mt-2.5 tracking-[0.02em] leading-relaxed">
          Showing {filtered.length} of {orders.length} orders • Auto-refreshes every 30s • 24h rule applied
        </p>
        {syncMsg && <p className="text-xs text-green-400 mt-2 tracking-[0.02em]">{syncMsg}</p>}
      </div>

      <div className="glass rounded-2xl border border-border overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-muted-foreground text-sm">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground text-sm">No orders</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  {['ORDER ID', 'PAIR', 'SEND AMOUNT', 'RECEIVE', 'USER', 'IP', 'COUNTRY', 'STATUS', 'DATE'].map(h => (
                    <th key={h} className="text-left px-4 py-3.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-foreground whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map(o => (
                  <tr key={o.id} className="hover:bg-secondary/30 transition-colors cursor-pointer" onClick={() => setSelectedOrder(o)}>
                    <td className="px-4 py-3.5"><span className="text-xs font-mono tracking-[0.02em] text-primary">{o.order_id?.slice(0, 8)}...</span></td>
                    <td className="px-4 py-3.5 text-sm text-foreground whitespace-nowrap tabular-nums">{(o.from_currency || '').toLowerCase()} → {(o.to_currency || '').toLowerCase()}</td>
                    <td className="px-4 py-3.5 text-sm text-foreground whitespace-nowrap tabular-nums">{o.from_amount} {o.from_currency}</td>
                    <td className="px-4 py-3.5 text-sm text-cyan-400 whitespace-nowrap tabular-nums">≈{fmtReceive(o.to_amount)}</td>
                    <td className="px-4 py-3.5 text-[13px] text-muted-foreground max-w-40 truncate">{o.created_by || o.user_id || 'Anon'}</td>
                    <td className="px-4 py-3.5 text-xs font-mono text-muted-foreground whitespace-nowrap">{o.ip_address || '::1'}</td>
                    <td className="px-4 py-3.5 text-[13px] text-foreground whitespace-nowrap">{o.country || o.ip_country || '—'}</td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-block text-[11px] px-2.5 py-1 rounded-lg font-semibold uppercase tracking-[0.07em] leading-none whitespace-nowrap ${STATUS_COLORS[getDisplayStatus(o)] || 'text-muted-foreground bg-secondary'}`}>
                        {getDisplayStatus(o) === 'DONE' ? 'COMPLETED' : getDisplayStatus(o)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-[13px] text-muted-foreground whitespace-nowrap tabular-nums">{o.created_date ? new Date(o.created_date).toLocaleDateString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <button onClick={handleSync} disabled={syncing} className="text-xs text-primary mt-3 hover:underline">{syncing ? 'Syncing...' : 'Sync'}</button>

      {/* Order Details Modal - same as FF */}
      {sel && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/70 backdrop-blur-sm" onClick={() => setSelectedOrder(null)}>
          <div className="w-full max-w-md bg-[#0f1628] border border-border rounded-2xl overflow-hidden shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between px-5 pt-5 pb-4 border-b border-border">
              <div>
                <h2 className="text-base font-bold text-white leading-tight">Order Details</h2>
                <p className="text-xs text-muted-foreground mt-1 font-mono">{sel.order_id?.slice(0, 8)}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => loadFromDbOnly()} className="w-7 h-7 rounded-lg bg-secondary flex items-center justify-center text-muted-foreground hover:text-white">↻</button>
                <button onClick={() => setSelectedOrder(null)} className="w-7 h-7 rounded-lg bg-secondary flex items-center justify-center text-muted-foreground hover:text-white">✕</button>
              </div>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="flex items-center gap-2">
                <span className={`inline-block text-[11px] px-2.5 py-1 rounded-lg font-semibold uppercase tracking-[0.07em] leading-none ${STATUS_COLORS[selStatus] || 'text-muted-foreground bg-secondary'}`}>
                  {selStatus === 'DONE' ? 'COMPLETED' : selStatus}
                </span>
                <span className="text-xs text-muted-foreground">Status synced</span>
              </div>

              <div className="bg-secondary/40 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-lg font-bold text-white leading-none tabular-nums">{sel.from_amount}</p>
                  <p className="text-[11px] text-muted-foreground mt-1 uppercase">{sel.from_currency}</p>
                </div>
                <span className="text-cyan-400">→</span>
                <div className="text-right">
                  <p className="text-lg font-bold text-cyan-400 leading-none tabular-nums">{fmtReceive(sel.to_amount)}</p>
                  <p className="text-[11px] text-muted-foreground mt-1 uppercase">{sel.to_currency}</p>
                </div>
              </div>

              <div className="space-y-3 text-[13px]">
                <div className="flex justify-between"><span className="text-muted-foreground">Rate Type</span><span className="text-yellow-400 font-medium">⚡ Floating</span></div>
                <div className="flex justify-between border-t border-border/50 pt-3"><span className="text-muted-foreground">Created</span><span className="text-white tabular-nums">{fmtDate(sel.created_date)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Updated</span><span className="text-white tabular-nums">{fmtDate(sel.updated_at || sel.updated_date || sel.created_date)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Expires</span><span className="text-white tabular-nums">{fmtDate(sel.expires_at || (sel.created_date ? new Date(new Date(sel.created_date).getTime() + 24*60*60*1000).toISOString() : ''))}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Last Checked</span><span className="text-white">Never</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">User</span><span className="text-white truncate max-w-48">{getUser(sel)}</span></div>
              </div>

              <div>
                <p className="text-[13px] font-semibold text-white mb-3">Compliance & Geo Data</p>
                <div className="space-y-2 text-[13px]">
                  <div className="flex justify-between"><span className="text-muted-foreground">IP Address</span><span className="text-white font-mono">{sel.ip_address || '::1'}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Country</span><span className="text-white">{sel.country || sel.ip_country || '—'}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Location</span><span className="text-white">{[sel.ip_city, sel.ip_state, sel.ip_zip].filter(Boolean).join(', ') || '—'}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Email</span><span className="text-white truncate max-w-48">{sel.created_by || sel.user_id || '—'}</span></div>
                </div>
              </div>

              <div>
                <p className="text-[13px] text-muted-foreground mb-2">Deposit Address (send to)</p>
                <div className="flex items-center gap-2 bg-secondary/60 rounded-xl px-3 py-2.5">
                  <span className="flex-1 text-xs font-mono text-white truncate">{getDeposit(sel) || '—'}</span>
                  <button onClick={() => copyText(getDeposit(sel), 'dep')} className="text-muted-foreground hover:text-white text-sm">{copied === 'dep' ? '✓' : '⧉'}</button>
                </div>
              </div>

              <div>
                <p className="text-[13px] text-muted-foreground mb-2">Recipient Address</p>
                <div className="flex items-center gap-2 bg-secondary/60 rounded-xl px-3 py-2.5">
                  <span className="flex-1 text-xs font-mono text-white truncate">{getRecipient(sel) || '—'}</span>
                  <button onClick={() => copyText(getRecipient(sel), 'rec')} className="text-muted-foreground hover:text-white text-sm">{copied === 'rec' ? '✓' : '⧉'}</button>
                </div>
              </div>

              <a href={`https://changenow.io/exchange/txs/${sel.order_id}`} target="_blank" rel="noreferrer" className="block text-center w-full py-2.5 rounded-xl bg-cyan-400/10 border border-cyan-400/20 text-cyan-400 text-sm font-medium hover:bg-cyan-400/20 transition-colors">
                ↗ View on ChangeNOW
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
