import { useState, useEffect, useMemo } from 'react';
import { RefreshCw, Search, TrendingUp, TrendingDown, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';

const STATUS_COLORS = {
  PENDING:           'text-yellow-400 bg-yellow-400/10',
  PROCESSING:        'text-blue-400 bg-blue-400/10',
  AWAITING_DEPOSIT:  'text-yellow-400 bg-yellow-400/10',
  PROCESSING_PAYOUT: 'text-blue-400 bg-blue-400/10',
  DONE:              'text-green-400 bg-green-400/10',
  FAILED:            'text-red-400 bg-red-400/10',
};

function formatNgn(n) {
  if (!n) return '—';
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n);
}

// --- Helpers for Country + Location + Email (Ramp) ---
// Ramp: country = NG / GH the user picked. ip_* = where the user actually was.
// Row may come as user_email (from quidax adminListOrders) or customer_email (raw QuidaxRampOrder)
function getEmail(o) {
  return o?.user_email || o?.customer_email || o?.email || 'guest';
}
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

export default function QuidaxAdminTab() {
  const [orders, setOrders]       = useState([]);
  const [loading, setLoading]     = useState(true);
  const [orderType, setOrderType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [search, setSearch]       = useState('');

  const loadOrders = async () => {
    setLoading(true);
    try {
      const r = await fetch('/.netlify/functions/quidax', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'adminListOrders',
          params: {
            orderType: orderType || undefined,
            filterStatus: filterStatus || undefined,
            limit: 200,
          },
        }),
      });
      const d = await r.json();
      setOrders(d?.orders || []);
    } catch (_) {}
    setLoading(false);
  };

  useEffect(() => { loadOrders(); }, [orderType, filterStatus]);

  const filtered = useMemo(() => {
    if (!search) return orders;
    const q = search.toLowerCase();
    return orders.filter(o => {
      const hay = [
        getEmail(o),
        o.crypto_currency,
        o.quidax_order_id,
        o.account_number,
        o.ip_address,
        getCountry(o),
        o.ip_country,
        o.ip_city,
        o.ip_state,
        o.ip_zip,
        o.bank_name,
      ].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [orders, search]);

  const stats = useMemo(() => ({
    total:     orders.length,
    buy:       orders.filter(o => o.order_type === 'buy').length,
    sell:      orders.filter(o => o.order_type === 'sell').length,
    done:      orders.filter(o => o.status === 'DONE').length,
    failed:    orders.filter(o => o.status === 'FAILED').length,
    volumeNgn: orders.filter(o => o.status === 'DONE').reduce((s, o) => s + (o.fiat_amount || 0), 0),
  }), [orders]);

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total',   value: stats.total,               color: 'text-primary' },
          { label: 'Buy',     value: stats.buy,                 color: 'text-green-400' },
          { label: 'Sell',    value: stats.sell,                color: 'text-accent' },
          { label: 'Done',    value: stats.done,                color: 'text-green-400' },
          { label: 'Failed',  value: stats.failed,              color: 'text-red-400' },
          { label: 'NGN Vol', value: formatNgn(stats.volumeNgn), color: 'text-yellow-400' },
        ].map(s => (
          <div key={s.label} className="glass rounded-xl p-3 border border-border text-center">
            <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
            <p className="text- text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-40">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search email, coin, order ID, IP, country, city..."
            className="w-full bg-secondary border border-border rounded-xl pl-9 pr-4 py-2 text-sm outline-none focus:border-primary/50 text-foreground placeholder:text-muted-foreground" />
        </div>
        <select value={orderType} onChange={e => setOrderType(e.target.value)}
          className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm outline-none text-foreground">
          <option value="">All Types</option>
          <option value="buy">Buy</option>
          <option value="sell">Sell</option>
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm outline-none text-foreground">
          <option value="">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="AWAITING_DEPOSIT">Awaiting Deposit</option>
          <option value="PROCESSING">Processing</option>
          <option value="PROCESSING_PAYOUT">Processing Payout</option>
          <option value="DONE">Done</option>
          <option value="FAILED">Failed</option>
        </select>
        <Button variant="outline" size="sm" onClick={loadOrders} disabled={loading} className="gap-1.5">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">Showing {filtered.length} of {orders.length} orders • Country = NG/GH picked by user, Location/IP = where user actually was</p>

      {/* Table */}
      <div className="glass rounded-2xl border border-border overflow-hidden">
        {loading ? (
          <div className="p-8 flex items-center justify-center">
            <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground text-sm">No Quidax orders found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  {['Type', 'Email', 'Crypto', 'Amount', 'NGN', 'Bank', 'Country', 'Location', 'IP Address', 'Status', 'Date'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map(order => (
                  <tr key={order.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-lg font-medium flex items-center gap-1 w-fit whitespace-nowrap ${
                        order.order_type === 'buy' ? 'text-green-400 bg-green-400/10' : 'text-accent bg-accent/10'
                      }`}>
                        {order.order_type === 'buy' ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                        {order.order_type?.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground max-w-32 truncate" title={getEmail(order)}>{getEmail(order)}</td>
                    <td className="px-4 py-3 text-sm font-semibold text-foreground whitespace-nowrap">{order.crypto_currency}</td>
                    <td className="px-4 py-3 text-xs text-foreground whitespace-nowrap">
                      {order.order_type === 'sell'
                        ? `${order.crypto_amount || '—'} ${order.crypto_currency}`
                        : `${formatNgn(order.fiat_amount)}`}
                    </td>
                    <td className="px-4 py-3 text-xs text-foreground whitespace-nowrap">
                      {order.order_type === 'buy'
                        ? `${order.estimated_crypto || '—'} ${order.crypto_currency}`
                        : formatNgn(order.estimated_fiat)}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground max-w-24 truncate">
                      {order.bank_name || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-foreground font-medium whitespace-nowrap">
                      {getCountry(order)}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                      {getLocation(order)}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-muted-foreground whitespace-nowrap">
                      {order.ip_address || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-lg font-medium whitespace-nowrap ${STATUS_COLORS[order.status] || 'text-muted-foreground bg-secondary'}`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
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
