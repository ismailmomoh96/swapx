import { useState } from 'react';
import { ArrowRight, RefreshCw, ExternalLink, ChevronDown, ChevronUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import StatusPill from './StatusPill';

const ORDER_TYPE_LABEL = {
  swap: 'Swap',
  buy:  'Buy',
  sell: 'Sell',
};

function fmt(n) {
  if (n == null || n === '') return null;
  const num = parseFloat(n);
  if (isNaN(num)) return null;
  return num < 0.0001 ? num.toExponential(4) : num.toLocaleString('en-US', { maximumFractionDigits: 8, minimumFractionDigits: 0 });
}

function fmtDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ' ' +
    date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

// Determine tracking link from the order (supports both SwapOrder and InternalOrder shapes)
function trackLink(order) {
  // FF legacy SwapOrder
  if (order.order_id && order.token) return `/track?id=${order.order_id}&token=${order.token}`;
  return null;
}

export default function OrderCard({ order, index = 0, onRefreshed }) {
  const [expanded, setExpanded] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [localStatus, setLocalStatus] = useState(order.status);

  const provider = order.provider || 'fixedfloat';
  const isInternal = !!order.provider; // InternalOrder has provider field
  const track = trackLink(order);

  // Terminal statuses don't need refresh
  const TERMINAL = ['DONE', 'FAILED', 'EXPIRED', 'REFUNDED', 'EMERGENCY'];
  const isTerminal = TERMINAL.includes(localStatus);

  const handleSync = async (e) => {
    e.stopPropagation();
    if (!isInternal || !order.id || isTerminal) return;
    setSyncing(true);
    try {
      const response = await fetch('/.netlify/functions/swapxCore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'syncOrderStatus', orderId: order.id }),
      });
      if (!response.ok) throw new Error(`syncOrderStatus failed: ${response.status}`);
      const res = await response.json();
      const newStatus = res.data?.status || res.status;
      if (newStatus) {
        setLocalStatus(newStatus);
        if (onRefreshed) onRefreshed(order.id, newStatus);
      }
    } catch (e) {
      console.error('Sync failed:', e);
    } finally {
      setSyncing(false);
    }
  };

  // Determine pair display
  const fromCcy = (order.from_currency || order.from_ticker || '').toUpperCase();
  const toCcy = (order.to_currency || order.to_ticker || '').toUpperCase();

  // Amounts
  const fromAmt = fmt(order.from_amount || order.fiat_amount);
  const toAmt = fmt(order.to_amount || order.estimated_crypto);
  const fiatAmt = order.fiat_amount ? fmt(order.fiat_amount) : null;
  const fiatCcy = (order.fiat_currency || '').toUpperCase();

  // Created date — Supabase uses created_at, Base44 used created_date
  const createdDate = order.created_date || order.created_at;

  // External order ID
  const externalId = order.provider_order_id || order.order_id || order.transfi_order_id || order.quidax_order_id || order.id;
  const externalIdStr = externalId != null ? String(externalId) : '';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      className="glass rounded-2xl border border-border overflow-hidden"
    >
      {/* Main row */}
      <div
        className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-4 cursor-pointer hover:bg-secondary/20 transition-colors"
        onClick={() => setExpanded(e => !e)}
      >
        {/* Left: type label + pair */}
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text- font-semibold px-2 py-0.5 rounded-full bg-secondary text-muted-foreground border border-border">
                {ORDER_TYPE_LABEL[order.order_type] || 'Swap'}
              </span>
              <span className="text- text-muted-foreground font-mono">
                #{externalIdStr.slice(-8)}
              </span>
            </div>
            <div className="flex items-center gap-1.5 font-space font-bold text-sm text-foreground">
              <span>{fromCcy || '—'}</span>
              <ArrowRight className="w-3 h-3 text-primary flex-shrink-0" />
              <span className="text-primary">{toCcy || '—'}</span>
            </div>
          </div>
        </div>

        {/* Center: amounts */}
        <div className="flex-1 min-w-0 hidden sm:block">
          {fromAmt && (
            <p className="text-sm text-foreground font-medium">
              {fromAmt} <span className="text-muted-foreground text-xs">{fiatAmt && fiatCcy ? fiatCcy : fromCcy}</span>
              {toAmt && (
                <span className="text-muted-foreground"> → <span className="text-foreground">{toAmt}</span> <span className="text-xs">{toCcy}</span></span>
              )}
            </p>
          )}
          <p className="text-xs text-muted-foreground mt-0.5">{fmtDate(createdDate)}</p>
        </div>

        {/* Right: status + actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0 flex-wrap justify-end">
          <StatusPill status={localStatus} />

          {!isTerminal && isInternal && (
            <button
              onClick={handleSync}
              disabled={syncing}
              className="p-1.5 rounded-lg hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
              title="Refresh status"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            </button>
          )}

          {track && (
            <Link
              to={track}
              onClick={e => e.stopPropagation()}
              className="text-xs text-primary font-medium hover:text-primary/80 transition-colors px-2 py-1 rounded-lg hover:bg-primary/10"
            >
              Track
            </Link>
          )}

          <button className="text-muted-foreground p-1">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile amounts */}
      <div className="sm:hidden px-4 pb-3 -mt-2">
        {fromAmt && (
          <p className="text-sm text-foreground">
            {fromAmt} {fiatAmt && fiatCcy ? fiatCcy : fromCcy}
            {toAmt ? <span className="text-muted-foreground"> → {toAmt} {toCcy}</span> : null}
          </p>
        )}
        <p className="text-xs text-muted-foreground mt-0.5">{fmtDate(createdDate)}</p>
      </div>

      {/* Expanded details */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="border-t border-border px-4 py-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-3 text-xs">
              <Detail label="Order ID" value={externalIdStr} mono />
              <Detail label="Status" value={<StatusPill status={localStatus} />} raw />
              <Detail label="Send" value={fromAmt ? `${fromAmt} ${fromCcy}` : null} />
              <Detail label="Receive" value={toAmt ? `${toAmt} ${toCcy}` : null} />
              {fiatAmt && <Detail label="Fiat Amount" value={`${fiatAmt} ${fiatCcy}`} />}
              {order.exchange_rate && <Detail label="Rate" value={`1 ${fromCcy} = ${fmt(order.exchange_rate)} ${toCcy}`} />}
              {order.deposit_address && <Detail label="Deposit Address" value={order.deposit_address} mono truncate />}
              {order.recipient_address && <Detail label="Recipient" value={order.recipient_address} mono truncate />}
              {order.payment_url && (
                <div className="col-span-2">
                  <p className="text-muted-foreground mb-1">Payment Link</p>
                  <a href={order.payment_url} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1 text-primary hover:underline">
                    Open <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
              <Detail label="Created" value={fmtDate(createdDate)} />
              {order.last_synced && <Detail label="Last Synced" value={fmtDate(order.last_synced)} />}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function Detail({ label, value, mono, truncate, raw }) {
  if (!value && value !== 0) return null;
  return (
    <div>
      <p className="text-muted-foreground mb-0.5">{label}</p>
      {raw ? value : (
        <p className={`font-medium text-foreground ${mono ? 'font-mono' : ''} ${truncate ? 'truncate' : 'break-all'}`}>
          {value}
        </p>
      )}
    </div>
  );
}
