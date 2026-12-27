import { useState, useEffect, useRef } from 'react';
import { Search, RefreshCw, ArrowLeft, Copy, Check, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { Link, useLocation } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { trackPurchase } from '@/lib/redditTracking';
import OrderStatus from '@/components/tracking/OrderStatus';

const REFRESH_INTERVAL = 20000; // 20 seconds - live network polling

// LIVE NETWORK -> SIMPLE DISPLAY STATUS for ALL types: PENDING / EXPIRED / COMPLETED
// FixedFloat live statuses -> display
const STATUS_MAP = {
  'NO_DEPOSITS': 'PENDING',
  'WAITING': 'PENDING',
  'PENDING': 'PENDING',
  'CONFIRMATION': 'PENDING',
  'EXCHANGE': 'PENDING',
  'EXCHANGING': 'PENDING',
  'WITHDRAW': 'PENDING',
  'SENDING': 'PENDING',
  'DONE': 'COMPLETED',
  'COMPLETED': 'COMPLETED',
  'EXPIRED': 'EXPIRED',
  'EMERGENCY': 'EMERGENCY',
  'FAILED': 'EXPIRED',
};

// Quidax Ramp Buy / Sell live statuses -> display
const RAMP_STATUS_MAP = {
  'initiated': 'PENDING',
  'pending_payment': 'PENDING',
  'pending': 'PENDING',
  'processing': 'PENDING',
  'awaiting_deposit': 'PENDING',
  'deposit_detected': 'PENDING',
  'confirming': 'PENDING',
  'confirm': 'PENDING',
  'sending': 'PENDING',
  'completed': 'COMPLETED',
  'complete': 'COMPLETED',
  'success': 'COMPLETED',
  'settled': 'COMPLETED',
  'done': 'COMPLETED',
  'failed': 'EXPIRED',
  'expired': 'EXPIRED',
  'cancelled': 'EXPIRED',
  'canceled': 'EXPIRED',
};

// ChangeNOW live statuses -> display
const CHANGENOW_STATUS_MAP = {
  'waiting': 'PENDING',
  'confirming': 'PENDING',
  'confirm': 'PENDING',
  'exchanging': 'PENDING',
  'exchange': 'PENDING',
  'sending': 'PENDING',
  'finished': 'COMPLETED',
  'done': 'COMPLETED',
  'completed': 'COMPLETED',
  'failed': 'EXPIRED',
  'refunded': 'EXPIRED',
  'expired': 'EXPIRED',
};

const TERMINAL_STATUSES = ['COMPLETED', 'EXPIRED', 'EMERGENCY'];

// If time passed expires_at and still PENDING with no deposit tx, it is EXPIRED
// Shop rule: if no expires_at (old ChangeNOW / old FixedFloat), older than 24h with no deposit = EXPIRED
function applyExpiryCheck(displayStatus, expires_at, fromTxHash, created_date) {
  if (displayStatus !== 'PENDING') return displayStatus;
  if (fromTxHash) return displayStatus; // deposit was seen, not expired
  let expiryTime = null;
  if (expires_at) { try { expiryTime = new Date(expires_at).getTime(); } catch {} }
  if (!expiryTime && created_date) { try { expiryTime = new Date(created_date).getTime() + 24*60*60*1000; } catch {} }
  if (expiryTime && Date.now() > expiryTime) return 'EXPIRED';
  return displayStatus;
}

function toDisplayStatus(raw, map) {
  const key = String(raw || '').toLowerCase();
  // try exact map, then upper map, then fallback
  if (map[key]) return map[key];
  const up = String(raw || '').toUpperCase();
  if (map[up]) return map[up];
  if (['COMPLETED','DONE','FINISHED','SUCCESS','SETTLED'].includes(up)) return 'COMPLETED';
  if (['EXPIRED','FAILED','REFUNDED','CANCELLED','CANCELED'].includes(up)) return 'EXPIRED';
  return 'PENDING';
}

export default function TrackOrder() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);

  const [orderId, setOrderId] = useState(params.get('id') || '');
  const [order, setOrder] = useState(null);
  const [orderKind, setOrderKind] = useState(null); // 'swap' | 'ramp' | 'quidax'
  const [coins, setCoins] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [copied, setCopied] = useState('');
  const [refundAddress, setRefundAddress] = useState('');
  const [showRefund, setShowRefund] = useState(false);
  const [emergencyLoading, setEmergencyLoading] = useState(false);
  const [emergencyMsg, setEmergencyMsg] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    fetch('/.netlify/functions/fixedfloat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'getCurrencies', params: {} }),
    })
      .then(r => r.json())
      .then(d => {
        if (d?.data) setCoins(Array.isArray(d.data) ? d.data : Object.values(d.data));
      })
      .catch(() => {});
  }, []);

  const copyText = async (label, text) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(''), 2000);
    } catch {}
  };

  const fetchOrder = async (id) => {
    const cleanId = (id || '').trim();
    if (!cleanId) return;
    setLoading(true);
    setError('');
    setOrder(null);
    setOrderKind(null);

    try {
      // ---- 1) Try FixedFloat / ChangeNOW SwapOrder first ----
      const { data: saved } = await supabase.from('SwapOrder').select('id, order_id, token, from_currency, to_currency, from_amount, to_amount, rate_type, status, deposit_address, recipient_address, expires_at, from_tx_hash, to_tx_hash, created_date').eq('order_id', cleanId).limit(1);
      if (saved?.length > 0) {
        const dbRecord = saved[0];
        const tok = dbRecord.token;

        // --- 1a) FixedFloat: has a token ---
        // If live call fails (expired token / order gone / function error), NEVER throw - fall through to DB below
        if (tok) {
          try {
            const r = await fetch('/.netlify/functions/fixedfloat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'getOrder', params: { id: cleanId, token: tok } }),
            });
            let d = null;
            try { d = await r.json(); } catch { d = null; }
            if (d?.code === 0 && d?.data) {
              const apiOrder = d.data;
              let mappedStatus = toDisplayStatus(apiOrder.status, STATUS_MAP);
              mappedStatus = applyExpiryCheck(mappedStatus, dbRecord.expires_at, apiOrder.from?.txid, dbRecord.created_date);
              try {
                await supabase.from('SwapOrder').update({
                  status: mappedStatus,
                  from_tx_hash: apiOrder.from?.txid || '',
                  to_tx_hash: apiOrder.to?.txid || '',
                }).eq('id', dbRecord.id);
              } catch {}


            setOrder({
              order_id: apiOrder.id || cleanId,
              from_currency: dbRecord.from_currency || apiOrder.from?.currency,
              to_currency: apiOrder.to?.currency || dbRecord.to_currency,
              network: apiOrder.to?.network || null,
              tx_hash: apiOrder.to?.txid || apiOrder.from?.txid || dbRecord.to_tx_hash || dbRecord.from_tx_hash || null,
              from_amount: dbRecord.from_amount ?? apiOrder.from?.amount,
              to_amount: dbRecord.to_amount ?? apiOrder.to?.amount,
              rate_type: dbRecord.rate_type || apiOrder.type,
              status: mappedStatus,
              from_tx_hash: apiOrder.from?.txid || dbRecord.from_tx_hash,
              to_tx_hash: apiOrder.to?.txid || dbRecord.to_tx_hash,
              deposit_address: dbRecord.deposit_address || apiOrder.from?.address,
              recipient_address: dbRecord.recipient_address || null,
              expires_at: dbRecord.expires_at || null,
              token: dbRecord.token || null,
              raw_status: apiOrder.status,
              emergency: apiOrder.emergency || null,
            });
              setOrderKind('swap');
              setLastUpdated(new Date());
              setLoading(false);
              return;
            }
          } catch {}
          // FixedFloat said not found / live failed — fall through to show DB record below
        } else {
          // --- 1b) ChangeNOW: no token, check via ChangeNOW status endpoint ---
          try {
            const r = await fetch('/.netlify/functions/changenow', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'status', id: cleanId }),
            });
            const d = await r.json();
            // ChangeNOW returns the exchange directly, or wrapped
            const cn = d?.data || d;
            if (cn && (cn.status || cn.id)) {
              const rawStatus = String(cn.status || '');
              let mappedStatus = toDisplayStatus(rawStatus, CHANGENOW_STATUS_MAP);
              mappedStatus = applyExpiryCheck(mappedStatus, dbRecord.expires_at, cn.payinHash || cn.payin_hash, dbRecord.created_date);
              try {
                await supabase.from('SwapOrder').update({
                  status: mappedStatus,
                  from_tx_hash: cn.payinHash || cn.payin_hash || '',
                  to_tx_hash: cn.payoutHash || cn.payout_hash || '',
                }).eq('id', dbRecord.id);
              } catch {}

              setOrder({
                order_id: String(cn.id || cleanId),
                from_currency: String(dbRecord.from_currency || cn.fromCurrency || '').toUpperCase(),
                to_currency: String(cn.toCurrency || dbRecord.to_currency || '').toUpperCase() + (cn.toNetwork && !String(cn.toCurrency||'').toUpperCase().endsWith(String(cn.toNetwork).toUpperCase()) ? String(cn.toNetwork).toUpperCase().replace('TRX','TRC20').replace(/^ETH$/,'ERC20') : ''),
                network: cn.toNetwork || null,
                tx_hash: cn.payoutHash || cn.payout_hash || cn.payinHash || cn.payin_hash || dbRecord.to_tx_hash || dbRecord.from_tx_hash || null,
                from_amount: dbRecord.from_amount ?? cn.fromAmount,
                to_amount: dbRecord.to_amount ?? cn.toAmount,
                rate_type: dbRecord.rate_type,
                status: mappedStatus,
                from_tx_hash: cn.payinHash || cn.payin_hash || dbRecord.from_tx_hash,
                to_tx_hash: cn.payoutHash || cn.payout_hash || dbRecord.to_tx_hash,
                deposit_address: dbRecord.deposit_address || cn.payinAddress || cn.payin_address,
                recipient_address: dbRecord.recipient_address || cn.payoutAddress || null,
                expires_at: dbRecord.expires_at || null,
                token: null,
              });
              setOrderKind('swap');
              setLastUpdated(new Date());
              setLoading(false);
              return;
            }
          } catch {}
          // ChangeNOW check failed — fall through to show DB record below
        }

        // Fallback: show what we have in DB even if provider check failed
        setOrder({
          order_id: dbRecord.order_id || cleanId,
          from_currency: dbRecord.from_currency,
          to_currency: dbRecord.to_currency,
          from_amount: dbRecord.from_amount,
          to_amount: dbRecord.to_amount,
          rate_type: dbRecord.rate_type,
          status: applyExpiryCheck(toDisplayStatus(dbRecord.status || 'PENDING', STATUS_MAP), dbRecord.expires_at, dbRecord.from_tx_hash, dbRecord.created_date),
          from_tx_hash: dbRecord.from_tx_hash,
          to_tx_hash: dbRecord.to_tx_hash,
          deposit_address: dbRecord.deposit_address,
          recipient_address: dbRecord.recipient_address || null,
          expires_at: dbRecord.expires_at || null,
          token: dbRecord.token || null,
        });
        setOrderKind('swap');
        setLastUpdated(new Date());
        setLoading(false);
        return;
      }

      // ---- 2) Try Quidax Ramp Buy / Sell — LIVE via Quidax Ramp API ----
      const { data: ramp } = await supabase.from('QuidaxRampOrder').select('id, merchant_reference, side, status, ramp_status, fiat_currency, crypto_currency, fiat_amount, crypto_amount, network, wallet_address, deposit_address, payment_url, payment_method, bank_name, bank_code, account_number, account_name, tx_hash, created_date').eq('merchant_reference', cleanId).limit(1);
      if (ramp?.length > 0) {
        const rec = ramp[0];
        const isBuy = (rec.side || '').toLowerCase() === 'buy';
        // LIVE NETWORK: ask Quidax Ramp for fresh status, do not trust only the DB row
        let liveRaw = rec.status || rec.ramp_status || 'initiated';
        let liveTx = rec.tx_hash || null;
        let liveDeposit = rec.deposit_address || null;
        let livePaymentUrl = rec.payment_url || null;
        try {
          const liveRes = await fetch('/.netlify/functions/quidaxRamp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: isBuy ? 'track-on-ramp' : 'track-off-ramp', merchantReference: cleanId, reference: cleanId }),
          });
          const liveData = await liveRes.json();
          if (liveData?.ok) {
            liveRaw = liveData.status || liveData.rampStatus || liveRaw;
            if (liveData.txHash) liveTx = liveData.txHash;
            if (liveData.depositAddress) liveDeposit = liveData.depositAddress;
            if (liveData.paymentUrl) livePaymentUrl = liveData.paymentUrl;
          }
        } catch {}
        // If live call failed, fall back to DB row - still show PENDING / EXPIRED / COMPLETED
        const mapped = toDisplayStatus(liveRaw, RAMP_STATUS_MAP);
        setOrder({
          order_id: rec.merchant_reference || cleanId,
          kind: 'ramp',
          side: rec.side,
          status: mapped,
          raw_status: rec.status || rec.ramp_status,
          from_currency: isBuy ? (rec.fiat_currency || 'NGN') : (rec.crypto_currency || 'USDT'),
          to_currency: isBuy ? (rec.crypto_currency || 'USDT') : (rec.fiat_currency || 'NGN'),
          from_amount: isBuy ? rec.fiat_amount : rec.crypto_amount,
          to_amount: isBuy ? rec.crypto_amount : rec.fiat_amount,
          fiat_amount: rec.fiat_amount,
          crypto_amount: rec.crypto_amount,
          fiat_currency: rec.fiat_currency,
          crypto_currency: rec.crypto_currency,
          network: rec.network,
          wallet_address: rec.wallet_address,
          deposit_address: liveDeposit,
          payment_url: livePaymentUrl,
          payment_method: rec.payment_method,
          bank_name: rec.bank_name,
          bank_code: rec.bank_code,
          account_number: rec.account_number,
          // IP + Country + Email are NEVER put in Track state — Admin only
          tx_hash: liveTx,
          to_tx_hash: liveTx,
          created_date: rec.created_date,
        });
        setOrderKind('ramp');
        setLastUpdated(new Date());
        setLoading(false);
        return;
      }

      // ---- 3) Try old QuidaxOrder — quidax_order_id is the Order ID ----
      const { data: qOrder } = await supabase.from('QuidaxOrder').select('id, quidax_order_id, order_type, status, fiat_currency, crypto_currency, fiat_amount, crypto_amount, estimated_crypto, estimated_fiat, crypto_network, wallet_address, deposit_address, deposit_memo, bank_name, account_number, account_name, bank_code, exchange_rate, created_date').eq('quidax_order_id', cleanId).limit(1);
      if (qOrder?.length > 0) {
        const rec = qOrder[0];
        const isBuy = (rec.order_type || '').toLowerCase() === 'buy';
        setOrder({
          order_id: rec.quidax_order_id || cleanId,
          kind: 'quidax',
          side: rec.order_type,
          status: toDisplayStatus(rec.status || 'PENDING', RAMP_STATUS_MAP),
          from_currency: isBuy ? (rec.fiat_currency || 'NGN') : (rec.crypto_currency || 'USDT'),
          to_currency: isBuy ? (rec.crypto_currency || 'USDT') : (rec.fiat_currency || 'NGN'),
          from_amount: isBuy ? rec.fiat_amount : rec.crypto_amount,
          to_amount: isBuy ? (rec.estimated_crypto ?? rec.crypto_amount) : (rec.estimated_fiat ?? rec.fiat_amount),
          fiat_amount: rec.fiat_amount,
          crypto_amount: rec.crypto_amount,
          fiat_currency: rec.fiat_currency,
          crypto_currency: rec.crypto_currency,
          network: rec.crypto_network,
          wallet_address: rec.wallet_address,
          deposit_address: rec.deposit_address,
          deposit_memo: rec.deposit_memo,
          bank_name: rec.bank_name,
          account_number: rec.account_number,
          account_name: rec.account_name,
          bank_code: rec.bank_code,
          exchange_rate: rec.exchange_rate,
          created_date: rec.created_date,
        });
        setOrderKind('quidax');
        setLastUpdated(new Date());
        setLoading(false);
        return;
      }

      // ---- Nothing found in any table ----
      setError('Order not found. Make sure you entered the correct Track ID.');
    } catch {
      // Outer safety net: live network threw - try one last DB-only show, never blank Failed
      try {
        const { data: fb } = await supabase.from('SwapOrder').select('id, order_id, token, from_currency, to_currency, from_amount, to_amount, rate_type, status, deposit_address, recipient_address, expires_at, from_tx_hash, to_tx_hash, created_date').eq('order_id', cleanId).limit(1);
        if (fb?.length > 0) {
          const r0 = fb[0];
          setOrder({
            order_id: r0.order_id || cleanId,
            from_currency: r0.from_currency,
            to_currency: r0.to_currency,
            from_amount: r0.from_amount,
            to_amount: r0.to_amount,
            rate_type: r0.rate_type,
            status: applyExpiryCheck(toDisplayStatus(r0.status || 'PENDING', STATUS_MAP), r0.expires_at, r0.from_tx_hash, r0.created_date),
            from_tx_hash: r0.from_tx_hash,
            to_tx_hash: r0.to_tx_hash,
            deposit_address: r0.deposit_address,
            recipient_address: r0.recipient_address || null,
            expires_at: r0.expires_at || null,
            token: r0.token || null,
          });
          setOrderKind('swap');
          setLastUpdated(new Date());
          setError('');
          return;
        }
      } catch {}
      setError('Could not reach live network. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Auto-load from URL params
  useEffect(() => {
    if (params.get('id')) {
      fetchOrder(params.get('id'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-refresh for non-terminal orders
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (order && !TERMINAL_STATUSES.includes(order.status)) {
      timerRef.current = setInterval(() => fetchOrder(orderId), REFRESH_INTERVAL);
    }
    return () => clearInterval(timerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order, orderId]);

  // Reddit Ads: fire Purchase once when a swap order reaches COMPLETED.
  const purchaseFiredRef = useRef(new Set());
  useEffect(() => {
    if (order?.status === 'COMPLETED' && order.order_id && orderKind === 'swap' && !purchaseFiredRef.current.has(order.order_id)) {
      purchaseFiredRef.current.add(order.order_id);
      trackPurchase({ value: order.to_amount, currency: order.to_currency, itemCount: 1 });
    }
  }, [order, orderKind]);


  const submitEmergency = async (choice) => {
    if (!order?.order_id || !order?.token) { setEmergencyMsg('Missing order token. Contact support.'); return; }
    if (choice === 'REFUND' && !refundAddress.trim()) { setEmergencyMsg('Enter your refund address first.'); return; }
    if (!window.confirm(choice === 'EXCHANGE' ? 'Continue exchange at the new market rate?' : 'Refund to this address minus network fee?')) return;
    setEmergencyLoading(true); setEmergencyMsg('');
    try {
      const r = await fetch('/.netlify/functions/fixedfloat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'emergency', params: { id: order.order_id, token: order.token, choice, address: refundAddress.trim() } }),
      });
      const d = await r.json();
      if (d?.code === 0) { setEmergencyMsg('Done. Refreshing status...'); setTimeout(() => fetchOrder(order.order_id), 1500); }
      else setEmergencyMsg(d?.msg || d?.error || 'Failed. Try again or contact support.');
    } catch { setEmergencyMsg('Network error. Try again.'); }
    finally { setEmergencyLoading(false); }
  };

  const handleSearch = () => fetchOrder(orderId);

  const statusColor = (s) => {
    if (s === 'COMPLETED') return 'bg-green-500/10 border-green-500/30 text-green-400';
    if (s === 'EXPIRED') return 'bg-red-500/10 border-red-500/30 text-red-400';
    if (s === 'EMERGENCY') return 'bg-orange-500/10 border-orange-500/30 text-orange-400';
    return 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400';
  };

  return (
    <div className="min-h-screen pt-24 pb-16 px-4">
      <div className="max-w-xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6">
            <ArrowLeft className="w-4 h-4" />
            Back to Swap
          </Link>
          <h1 className="text-2xl sm:text-3xl font-space font-bold gradient-text">Track Order</h1>
          <p className="text-muted-foreground mt-1">Track your order instantly using your Track ID. No account required.</p>
        </motion.div>

        {/* Search Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass rounded-2xl p-5 border border-border mb-6"
        >
          <div className="space-y-3">
            <div>
              <label className="text-xs text-muted-foreground font-medium mb-1.5 block">Track ID</label>
              <input
                value={orderId}
                onChange={e => setOrderId(e.target.value)}
                placeholder="Enter your Track ID"
                className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
                onKeyDown={e => e.key === 'Enter' && handleSearch()}
              />
            </div>
            <Button onClick={handleSearch} disabled={loading || !orderId} className="w-full h-11">
              {loading ? <RefreshCw className="w-4 h-4 animate-spin mr-2" /> : <Search className="w-4 h-4 mr-2" />}
              {loading ? 'Searching...' : 'Check Status'}
            </Button>
          </div>
        </motion.div>

        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-destructive/10 border border-destructive/20 rounded-xl p-4 mb-6 text-sm text-destructive text-center">
            {error}
          </motion.div>
        )}

        {/* Order Status */}
        {order && (
          <div>
            {lastUpdated && (
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs text-muted-foreground">
                  Last updated: {lastUpdated.toLocaleTimeString()}
                </p>
                <button onClick={() => fetchOrder(orderId)} className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors">
                  <RefreshCw className="w-3 h-3" /> Refresh
                </button>
              </div>
            )}

            {orderKind === 'swap' ? (
              <><OrderStatus order={order} coins={coins} />
            {orderKind === 'swap' && order.status === 'EMERGENCY' && (
              <div className="glass rounded-2xl p-5 border border-orange-500/30 mt-4 space-y-3">
                <p className="font-semibold text-orange-400">Action required</p>
                <p className="text-sm text-muted-foreground">Your deposit arrived late, or the amount was different from the order. Choose one:</p>
                <Button onClick={() => submitEmergency('EXCHANGE')} disabled={emergencyLoading} className="w-full h-11">Continue Exchange at New Rate</Button>
                {!showRefund ? (
                  <Button onClick={() => setShowRefund(true)} disabled={emergencyLoading} variant="outline" className="w-full h-11">Refund My Crypto</Button>
                ) : (
                  <div className="space-y-2">
                    <input value={refundAddress} onChange={e => setRefundAddress(e.target.value)} placeholder={`Your ${String(order.from_currency || '').toUpperCase()} refund address`} className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary/50 text-foreground placeholder:text-muted-foreground" />
                    <Button onClick={() => submitEmergency('REFUND')} disabled={emergencyLoading || !refundAddress.trim()} variant="outline" className="w-full h-11">Confirm Refund (minus network fee)</Button>
                  </div>
                )}
                {emergencyMsg && <p className="text-sm text-center">{emergencyMsg}</p>}
              </div>
            )}
              </>
            ) : (
              <div className="glass rounded-2xl p-5 border border-border space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-sm font-semibold">
                    SwapX v1.08 — {order.side === 'buy' ? 'Buy' : 'Sell'}
                  </span>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${statusColor(order.status)}`}>
                    {order.status}
                    {order.raw_status && order.raw_status.toLowerCase() !== order.status.toLowerCase() ? ` (${order.raw_status})` : ''}
                  </span>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground">Track ID</p>
                  <div className="flex items-center gap-2 mt-1">
                    <p className="text-sm font-mono break-all flex-1">{order.order_id}</p>
                    <button onClick={() => copyText('id', order.order_id)} className="text-xs text-primary flex items-center gap-1 shrink-0">
                      {copied === 'id' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copied === 'id' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-secondary/50 p-3">
                    <p className="text-xs text-muted-foreground">You {order.side === 'buy' ? 'Pay' : 'Send'}</p>
                    <p className="text-base font-bold mt-1">{order.from_amount} {String(order.from_currency || '').toUpperCase()}</p>
                  </div>
                  <div className="rounded-xl bg-secondary/50 p-3">
                    <p className="text-xs text-muted-foreground">You {order.side === 'buy' ? 'Receive' : 'Receive'}</p>
                    <p className="text-base font-bold mt-1">{order.to_amount} {String(order.to_currency || '').toUpperCase()}</p>
                  </div>
                </div>

                {order.network && (
                  <p className="text-sm"><span className="text-muted-foreground">Network: </span>{String(order.network).toUpperCase()}</p>
                )}
                {order.exchange_rate && (
                  <p className="text-sm"><span className="text-muted-foreground">Rate: </span>{order.exchange_rate}</p>
                )}

                {order.side === 'sell' && order.deposit_address && (
                  <div className="rounded-xl border border-border p-3">
                    <p className="text-xs font-medium text-muted-foreground">Send your crypto to this deposit address</p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <p className="text-sm font-mono break-all flex-1">{order.deposit_address}</p>
                      <button onClick={() => copyText('deposit', order.deposit_address)} className="text-xs text-primary flex items-center gap-1 shrink-0">
                        {copied === 'deposit' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copied === 'deposit' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    {order.deposit_memo && <p className="text-xs mt-1"><span className="text-muted-foreground">Memo: </span>{order.deposit_memo}</p>}
                  </div>
                )}

                {order.side === 'buy' && order.wallet_address && (
                  <p className="text-sm break-all"><span className="text-muted-foreground">Your wallet: </span><span className="font-mono">{order.wallet_address}</span></p>
                )}
                {order.payment_url && !TERMINAL_STATUSES.includes(order.status) && (
                  <a href={order.payment_url} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 w-full rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground">
                    Continue Payment <ExternalLink className="w-4 h-4" />
                  </a>
                )}

                {order.side === 'sell' && (order.bank_name || order.account_number) && (
                  <div className="rounded-xl bg-secondary/50 p-3 text-sm space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">Payout bank</p>
                    {order.bank_name && <p>{order.bank_name}</p>}
                    {order.account_number && <p className="font-mono">{order.account_number}</p>}
                    {order.account_name && <p>{order.account_name}</p>}
                  </div>
                )}

                {order.tx_hash && (
                  <div className="flex items-center gap-2">
                    <p className="text-sm break-all"><span className="text-muted-foreground">Tx Hash: </span><span className="font-mono">{order.tx_hash}</span></p>
                    <button onClick={() => copyText('tx', order.tx_hash)} className="text-xs text-primary flex items-center gap-1 shrink-0">
                      {copied === 'tx' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copied === 'tx' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
