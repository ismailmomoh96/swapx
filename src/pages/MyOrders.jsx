import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, RefreshCw, Clock, Activity, CheckCircle2, AlertTriangle, ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';

// LIVE -> SIMPLE: PENDING / EXPIRED / COMPLETED for ALL types
function toDisplay(raw) {
  const s = String(raw || '').toLowerCase();
  if (['done','finished','completed','complete','success','settled'].includes(s)) return 'COMPLETED';
  if (['expired','failed','refunded','emergency','cancelled','canceled'].includes(s)) return 'EXPIRED';
  return 'PENDING'; // waiting, confirming, exchanging, sending, processing, deposit_detected, etc all = PENDING
}
function applyExpiry(display, expires_at, fromTx, created_date) { // Shop rule: no expires_at = created + 24h
  if (display !== 'PENDING' || fromTx) return display;
  const expiry = expires_at ? new Date(expires_at).getTime() : (created_date ? new Date(created_date).getTime() + 24*60*60*1000 : 0);
  return expiry && Date.now() > expiry ? 'EXPIRED' : display;
}

async function fetchLiveForOrder(o) {
  try {
    // 1) Quidax Ramp Buy / Sell - LIVE via Quidax
    if (o.kind === 'ramp') {
      const isBuy = String(o.side || '').toLowerCase() === 'buy';
      const r = await fetch('/.netlify/functions/quidaxRamp', {
        method: 'POST', signal: AbortSignal.timeout(8000), headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: isBuy ? 'track-on-ramp' : 'track-off-ramp', merchantReference: o.order_id, reference: o.order_id }),
      });
      const d = await r.json();
      if (d?.ok) return toDisplay(d.status || d.rampStatus);
      return toDisplay(o.status);
    }
    // 2) FixedFloat Swap - has token - LIVE via FixedFloat
    if (o.token) {
      const r = await fetch('/.netlify/functions/fixedfloat', {
        method: 'POST', signal: AbortSignal.timeout(8000), headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'getOrder', params: { id: o.order_id, token: o.token } }),
      });
      const d = await r.json();
      if (d?.code === 0 && d?.data) {
        const live = toDisplay(d.data.status);
        return applyExpiry(live, o.expires_at, d.data.from?.txid, o.created_date);
      }
      return applyExpiry(toDisplay(o.status), o.expires_at, o.from_tx_hash, o.created_date);
    }
    // 3) ChangeNOW Swap - no token - LIVE via ChangeNOW
    const r = await fetch('/.netlify/functions/changenow', {
      method: 'POST', signal: AbortSignal.timeout(8000), headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'status', id: o.order_id }),
    });
    const d = await r.json();
    const cn = d?.data || d;
    if (cn && (cn.status || cn.id)) {
      const live = toDisplay(cn.status);
      return applyExpiry(live, o.expires_at, cn.payinHash || cn.payin_hash, o.created_date);
    }
    return applyExpiry(toDisplay(o.status), o.expires_at, o.from_tx_hash, o.created_date);
  } catch {
    return applyExpiry(toDisplay(o.status), o.expires_at, o.from_tx_hash, o.created_date);
  }
}

export default function MyOrders() {
  const { user, isAuthenticated, isLoadingAuth } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expanded, setExpanded] = useState({});
  const timerRef = useRef(null);

  const loadOrders = async (live = true) => {
    if (!user?.email) { setLoading(false); return; }
    if (orders.length === 0) setLoading(true);
    if (live) setRefreshing(true);
    try {
      // 1) Saved orders from Supabase only - this is the fast part
      const email = user.email;
      const [swaps, ramps] = await Promise.all([
        supabase.from('SwapOrder').select('id, order_id, token, provider, from_currency, to_currency, from_amount, to_amount, status, deposit_address, recipient_address, expires_at, from_tx_hash, created_date, created_by').eq('created_by', email).order('created_date', { ascending: false }).limit(100),
        supabase.from('QuidaxRampOrder').select('id, merchant_reference, side, status, ramp_status, fiat_currency, crypto_currency, fiat_amount, crypto_amount, created_date, customer_email').eq('customer_email', email).order('created_date', { ascending: false }).limit(100),
      ]);
      let list = [];
      (swaps.data || []).forEach(o => list.push({
        id: o.id, kind: 'swap', order_id: o.order_id, token: o.token, provider: o.provider,
        from_currency: o.from_currency, to_currency: o.to_currency,
        from_amount: o.from_amount, to_amount: o.to_amount,
        status: toDisplay(o.status), rawStatus: o.status,
        expires_at: o.expires_at, from_tx_hash: o.from_tx_hash, created_date: o.created_date,
      }));
      (ramps.data || []).forEach(o => {
        const isBuy = String(o.side || '').toLowerCase() === 'buy';
        list.push({
          id: 'ramp-' + o.id, kind: 'ramp', side: o.side, order_id: o.merchant_reference,
          from_currency: isBuy ? o.fiat_currency : o.crypto_currency,
          to_currency: isBuy ? o.crypto_currency : o.fiat_currency,
          from_amount: isBuy ? o.fiat_amount : o.crypto_amount,
          to_amount: isBuy ? o.crypto_amount : o.fiat_amount,
          status: toDisplay(o.status || o.ramp_status), rawStatus: o.status || o.ramp_status,
          created_date: o.created_date,
        });
      });
      list.sort((a,b) => new Date(b.created_date || 0) - new Date(a.created_date || 0));
      // Old PENDING past expiry = EXPIRED instantly, no provider call needed
      list = list.map(o => ({ ...o, status: applyExpiry(o.status, o.expires_at, o.from_tx_hash, o.created_date) }));
      // 2) SHOW PAGE NOW - do not wait for ChangeNOW/FixedFloat/Quidax
      setOrders(list);
      setLoading(false);
      // 3) Live-check PENDING in background, update screen when answers come
      if (live && list.some(o => o.status === 'PENDING')) {
        const updated = await Promise.all(list.map(async (o) => {
          if (o.status !== 'PENDING') return o;
          const liveStatus = await fetchLiveForOrder(o);
          if (liveStatus === o.status) return o;
          // Save fresh status back, without blocking the screen
          if (o.kind === 'swap') supabase.from('SwapOrder').update({ status: liveStatus }).eq('id', o.id).then(() => {}, () => {});
          if (o.kind === 'ramp') supabase.from('QuidaxRampOrder').update({ status: liveStatus.toLowerCase() }).eq('merchant_reference', o.order_id).then(() => {}, () => {});
          return { ...o, status: liveStatus };
        }));
        setOrders(updated);
      }
      // Refresh icon spins while background live-check is running
      // Statuses still update live, page just opens first
      //
    } catch (e) { console.error('MyOrders load error:', e); }
    finally { setLoading(false); setRefreshing(false); }
  };
  useEffect(() => { if (!isLoadingAuth && isAuthenticated) loadOrders(true); }, [isLoadingAuth, isAuthenticated, user?.email]);
  // Auto-refresh PENDING only, every 30s
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    const hasPending = orders.some(o => o.status === 'PENDING');
    if (hasPending) timerRef.current = setInterval(() => loadOrders(true), 30000);
    return () => clearInterval(timerRef.current);
  }, [orders]);

  const stats = {
    total: orders.length,
    completed: orders.filter(o => o.status === 'COMPLETED').length,
    active: orders.filter(o => o.status === 'PENDING').length,
    failed: orders.filter(o => o.status === 'EXPIRED').length,
  };
  const statusColor = (s) => {
    if (s === 'COMPLETED') return 'bg-green-500/10 border-green-500/30 text-green-400';
    if (s === 'EXPIRED') return 'bg-red-500/10 border-red-500/30 text-red-400';
    return 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400';
  };

  if (isLoadingAuth) return <div className="min-h-screen pt-24 text-center text-muted-foreground">Loading...</div>;
  if (!isAuthenticated) return <div className="min-h-screen pt-24 text-center"><p className="text-muted-foreground">Please login to see your orders.</p><Link to="/login" className="text-primary">Login</Link></div>;

  return (
    <div className="min-h-screen pt-24 pb-16 px-4">
      <div className="max-w-3xl mx-auto">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6"><ArrowLeft className="w-4 h-4" /> Back to Swap</Link>
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-2xl sm:text-3xl font-space font-bold gradient-text">My Orders</h1>
          <button onClick={() => loadOrders(true)} className="p-2 rounded-lg bg-secondary border border-border"><RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} /></button>
        </div>
        <p className="text-muted-foreground mt-1 mb-6">Your complete SwapX transaction history.</p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <div className="glass rounded-xl p-4 border border-border"><div className="flex items-center gap-2"><Activity className="w-4 h-4 text-primary" /><span className="text-xl font-bold">{stats.total}</span></div><p className="text-xs text-muted-foreground mt-1">Total</p></div>
          <div className="glass rounded-xl p-4 border border-border"><div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-400" /><span className="text-xl font-bold">{stats.completed}</span></div><p className="text-xs text-muted-foreground mt-1">Completed</p></div>
          <div className="glass rounded-xl p-4 border border-border"><div className="flex items-center gap-2"><Clock className="w-4 h-4 text-yellow-400" /><span className="text-xl font-bold">{stats.active}</span></div><p className="text-xs text-muted-foreground mt-1">Active</p></div>
          <div className="glass rounded-xl p-4 border border-border"><div className="flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-red-400" /><span className="text-xl font-bold">{stats.failed}</span></div><p className="text-xs text-muted-foreground mt-1">Expired</p></div>
        </div>

        {loading ? <p className="text-center text-muted-foreground">Loading orders...</p> : orders.length === 0 ? <p className="text-center text-muted-foreground">No orders yet.</p> : (
          <div className="space-y-3">
            {orders.map((o) => (
              <div key={o.id} className="glass rounded-2xl p-4 border border-border">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <span className="text-xs font-semibold px-2 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">{o.kind === 'ramp' ? (String(o.side||'').toLowerCase()==='buy' ? 'Buy' : 'Sell') : 'Swap'}</span>
                    <span className="text-xs text-muted-foreground ml-2">#{String(o.order_id||'').slice(0,10)}</span>
                    <p className="text-sm font-bold mt-1">{String(o.from_currency||'').toUpperCase()} → {String(o.to_currency||'').toUpperCase()}</p>
                    <p className="text-xs text-muted-foreground">{o.from_amount} → {o.to_amount}</p>
                    <p className="text-xs text-muted-foreground">{o.created_date ? new Date(o.created_date).toLocaleString() : ''}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${statusColor(o.status)}`}>{o.status}</span>
                    <Link to={`/track?id=${o.order_id}`} className="text-xs text-primary">Track</Link>
                    <button onClick={() => setExpanded(p => ({...p, [o.id]: !p[o.id]}))}><ChevronDown className={`w-4 h-4 transition ${expanded[o.id] ? 'rotate-180' : ''}`} /></button>
                  </div>
                </div>
                {expanded[o.id] && (
                  <div className="mt-3 text-xs space-y-1 border-t border-border pt-3">
                    <p><span className="text-muted-foreground">Order ID: </span><span className="font-mono break-all">{o.order_id}</span></p>
                    {o.provider && <p><span className="text-muted-foreground">Provider: </span>{o.provider}</p>}
                    {o.expires_at && <p><span className="text-muted-foreground">Expires: </span>{new Date(o.expires_at).toLocaleString()}</p>}
                    <p className="text-muted-foreground">Status is live from the network — PENDING means waiting, COMPLETED means done, EXPIRED means time passed with no deposit.</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        <p className="text-center text-xs text-muted-foreground mt-8">Showing {orders.length} of {orders.length} orders</p>
      </div>
    </div>
  );
}
