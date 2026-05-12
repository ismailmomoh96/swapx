import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { base44 } from '@/api/base44Client';
import { getUserOrderHistory } from '@/lib/orderTracking';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TrendingUp, History, Settings, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import OrderHistoryList from '@/components/dashboard/OrderHistoryList';
import OrderStatsCard from '@/components/dashboard/OrderStatsCard';
import { LoadingSpinner, EmptyState } from '@/components/common/LoadingStates';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState({ total: 0, completed: 0, pending: 0, failed: 0 });

  useEffect(() => {
    loadOrderHistory();
  }, []);

  const loadOrderHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getUserOrderHistory(100);
      setOrders(data);

      // Calculate stats
      const stats = {
        total: data.length,
        completed: data.filter(o => o.status === 'DONE').length,
        pending: data.filter(o => o.status === 'PENDING' || o.status === 'EXCHANGE').length,
        failed: data.filter(o => o.status === 'EXPIRED').length,
      };
      setStats(stats);
    } catch (e) {
      console.error('[Dashboard] Failed to load orders:', e);
      setError(e.message || 'Failed to load order history');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-space font-bold text-foreground">Dashboard</h1>
            <p className="text-sm text-muted-foreground mt-1">Welcome back, {user?.full_name || 'User'}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={logout}>
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <OrderStatsCard
            label="Total Orders"
            value={stats.total}
            icon={TrendingUp}
            color="text-primary"
          />
          <OrderStatsCard
            label="Completed"
            value={stats.completed}
            icon={TrendingUp}
            color="text-green-400"
          />
          <OrderStatsCard
            label="Pending"
            value={stats.pending}
            icon={TrendingUp}
            color="text-yellow-400"
          />
          <OrderStatsCard
            label="Failed"
            value={stats.failed}
            icon={TrendingUp}
            color="text-destructive"
          />
        </div>

        {/* Order History Tabs */}
        <Card className="bg-card/50 border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="w-5 h-5" />
              Order History
            </CardTitle>
          </CardHeader>
          <CardContent>
            {error && (
              <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 text-sm text-destructive">
                {error}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={loadOrderHistory}
                  className="mt-2"
                >
                  Retry
                </Button>
              </div>
            )}

            {loading ? (
              <LoadingSpinner message="Loading your orders..." />
            ) : orders.length === 0 ? (
              <EmptyState
                title="No Orders Yet"
                description="Your completed orders will appear here"
              />
            ) : (
              <Tabs defaultValue="all" className="space-y-4">
                <TabsList>
                  <TabsTrigger value="all">All ({orders.length})</TabsTrigger>
                  <TabsTrigger value="completed">Completed ({stats.completed})</TabsTrigger>
                  <TabsTrigger value="pending">Pending ({stats.pending})</TabsTrigger>
                  <TabsTrigger value="failed">Failed ({stats.failed})</TabsTrigger>
                </TabsList>

                <TabsContent value="all">
                  <OrderHistoryList orders={orders} />
                </TabsContent>

                <TabsContent value="completed">
                  <OrderHistoryList orders={orders.filter(o => o.status === 'DONE')} />
                </TabsContent>

                <TabsContent value="pending">
                  <OrderHistoryList orders={orders.filter(o => o.status === 'PENDING' || o.status === 'EXCHANGE')} />
                </TabsContent>

                <TabsContent value="failed">
                  <OrderHistoryList orders={orders.filter(o => o.status === 'EXPIRED')} />
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}