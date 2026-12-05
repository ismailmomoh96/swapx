import { useState, useEffect, useMemo } from 'react';
import { Search, Download, RefreshCw, Mail, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase';

const TYPE_COLORS = {
  buy:  'text-green-400 bg-green-400/10',
  sell: 'text-blue-400 bg-blue-400/10',
  both: 'text-accent bg-accent/10',
};

export default function WaitlistAdminTab() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('WaitlistEntry')
        .select('*')
        .order('created_date', { ascending: false })
        .limit(1000);
      setEntries(data || []);
    } catch (e) {
      console.error('Waitlist load error:', e);
      setEntries([]);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => entries.filter(e => {
    if (search && !e.email?.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterType && e.type !== filterType) return false;
    return true;
  }), [entries, search, filterType]);

  const exportCSV = () => {
    const header = ['Email', 'Source', 'Date Joined', 'Status'];
    const rows = filtered.map(e => [
      e.email,
      e.type || 'buy',
      e.created_date ? new Date(e.created_date).toISOString().slice(0, 10) : '',
      'Waitlisted',
    ]);
    const csv = [header, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `waitlist_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stats = {
    total: entries.length,
    buy:  entries.filter(e => e.type === 'buy' || !e.type).length,
    sell: entries.filter(e => e.type === 'sell').length,
    both: entries.filter(e => e.type === 'both').length,
  };

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Signups', value: stats.total, color: 'text-primary' },
          { label: 'Buy Waitlist', value: stats.buy, color: 'text-green-400' },
          { label: 'Sell Waitlist', value: stats.sell, color: 'text-blue-400' },
          { label: 'Both', value: stats.both, color: 'text-accent' },
        ].map(s => (
          <div key={s.label} className="glass rounded-2xl p-5 border border-border">
            <Users className={`w-5 h-5 ${s.color} mb-3`} />
            <p className={`text-2xl font-space font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="glass rounded-2xl border border-border p-4">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by email..."
              className="w-full bg-secondary border border-border rounded-xl pl-9 pr-4 py-2 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
            />
          </div>
          <select
            value={filterType}
            onChange={e => setFilterType(e.target.value)}
            className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm outline-none focus:border-primary/50 text-foreground"
          >
            <option value="">All Sources</option>
            <option value="buy">Buy</option>
            <option value="sell">Sell</option>
            <option value="both">Both</option>
          </select>
          <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-2">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={exportCSV} disabled={filtered.length === 0} className="gap-2">
            <Download className="w-3.5 h-3.5" />
            Export CSV ({filtered.length})
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Showing {filtered.length} of {entries.length} entries
        </p>
      </div>

      {/* Table */}
      <div className="glass rounded-2xl border border-border overflow-hidden">
        {loading ? (
          <div className="p-8 flex items-center justify-center">
            <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">No waitlist entries found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  {['Email', 'Source', 'Date Joined', 'Status'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map(e => (
                  <tr key={e.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                        <span className="text-sm text-foreground">{e.email}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-lg font-medium capitalize ${TYPE_COLORS[e.type] || TYPE_COLORS.buy}`}>
                        {e.type || 'buy'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {e.created_date ? new Date(e.created_date).toLocaleString() : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs px-2 py-1 rounded-lg font-medium text-yellow-400 bg-yellow-400/10">
                        Waitlisted
                      </span>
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
