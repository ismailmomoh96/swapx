import { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, RefreshCw, DollarSign, TrendingUp, Users, BarChart3, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/lib/AuthContext';

const DEFAULT_COMMISSION = 30;

function getCommission(ref) {
  const stored = localStorage.getItem(`swapx_commission_${ref}`);
  return stored !== null ? parseFloat(stored) : DEFAULT_COMMISSION;
}

function setCommission(ref, val) {
  localStorage.setItem(`swapx_commission_${ref}`, val);
}

export default function Referrals() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [commissions, setCommissions] = useState({});
  const { user } = useAuth();

  useEffect(() => { loadOrders(); }, []);

  const handleCommissionChange = (ref, val) => {
    const num = parseFloat(val);
    if (isNaN(num)) return;
    setCommission(ref, num);
    setCommissions(prev => ({ ...prev, [ref]: num }));
  };

  const loadOrders = async () => {
    setLoading(true);
    const { data } = await supabase.from('SwapOrder').select('*').order('created_date', { ascending: false }).limit(1000);
    setOrders(data || []);
    setLoading(false);
  };

  const referralGroups = useMemo(() => {
    const groups = {};
    for (const order of orders) {
      const src = order.ref_source || 'direct';
      if (!groups[src]) groups[src] = { ref_source: src, orders: 0, volume_usd: 0, profit: 0 };
      groups[src].orders += 1;
      groups[src].volume_usd += order.order_volume_usd || 0;
      groups[src].profit += order.profit_estimate || 0;
    }
    return Object.values(groups).sort((a, b) => b.volume_usd - a.volume_usd);
  }, [orders, commissions]);

  const totals = useMemo(() => ({
    orders: referralGroups.reduce((s, g) => s + g.orders, 0),
    volume: referralGroups.reduce((s, g) => s + g.volume_usd, 0),
    profit: referralGroups.reduce((s, g) => s + g.profit, 0),
    commission: referralGroups.reduce((s, g) => {
      const pct = commissions[g.ref_source] ?? getCommission(g.ref_source);
      return s + g.profit * pct / 100;
    }, 0),
  }), [referralGroups, commissions]);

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
      <div className="max-w-5xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <Link to="/admin" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4">
            <ArrowLeft className="w-4 h-4" />Back to Admin
          </Link>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-3xl font-space font-bold gradient-text">Referrals Dashboard</h1>
              <p className="text-muted-foreground mt-1">Default commission: {DEFAULT_COMMISSION}% — customize per referral source below</p>
            </div>
            <Button variant="outline" size="icon" onClick={loadOrders} disabled={loading}>
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </motion.div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Total Orders', value: totals.orders, icon: Users, color: 'text-primary', fmt: v => v },
            { label: 'Total Volume (USD)', value: totals.volume, icon: BarChart3, color: 'text-blue-400', fmt: v => `$${v.toFixed(2)}` },
            { label: 'Total Profit Est.', value: totals.profit, icon: TrendingUp, color: 'text-green-400', fmt: v => `$${v.toFixed(2)}` },
            { label: 'Commission Owed', value: totals.commission, icon: DollarSign, color: 'text-yellow-400', fmt: v => `$${v.toFixed(2)}` },
          ].map(stat => (
            <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-2xl p-5 border border-border">
              <stat.icon className={`w-5 h-5 ${stat.color} mb-3`} />
              <p className="text-2xl font-space font-bold text-foreground">{stat.fmt(stat.value)}</p>
              <p className="text-xs text-muted-foreground mt-1">{stat.label}</p>
            </motion.div>
          ))}
        </div>

        {/* Referral Table */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="glass rounded-2xl border border-border overflow-hidden">
          {loading ? (
            <div className="p-8 flex items-center justify-center">
              <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : referralGroups.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">No orders with referral data yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    {['Ref Source', 'Total Orders', 'Volume (USD)', 'Profit Est.', 'Commission %', 'Commission Owed'].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {referralGroups.map(g => (
                    <tr key={g.ref_source} className="hover:bg-secondary/30 transition-colors">
                      <td className="px-4 py-3">
                        <span className={`text-sm font-medium font-mono ${g.ref_source === 'direct' ? 'text-muted-foreground' : 'text-primary'}`}>
                          {g.ref_source}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-foreground">{g.orders}</td>
                      <td className="px-4 py-3 text-sm text-foreground">${g.volume_usd.toFixed(2)}</td>
                      <td className="px-4 py-3 text-sm text-green-400">${g.profit.toFixed(2)}</td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          defaultValue={commissions[g.ref_source] ?? getCommission(g.ref_source)}
                          onBlur={e => handleCommissionChange(g.ref_source, e.target.value)}
                          className="w-16 bg-secondary border border-border rounded-lg px-2 py-1 text-sm text-foreground outline-none focus:border-primary/50 transition-colors"
                        />
                        <span className="text-xs text-muted-foreground ml-1">%</span>
                      </td>
                      <td className="px-4 py-3 text-sm text-yellow-400 font-medium">${(g.profit * (commissions[g.ref_source] ?? getCommission(g.ref_source)) / 100).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>

        <p className="text-xs text-muted-foreground text-center mt-4">
          Payouts are manual. Commission rates are saved per referral source in your browser.
        </p>
      </div>
    </div>
  );
}
