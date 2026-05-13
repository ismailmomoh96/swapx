import { useState } from 'react';
import { BarChart3, RefreshCw, ArrowLeft, Activity, AlertTriangle, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import OrderDetailModal from '@/components/admin/OrderDetailModal';
import QuidaxAdminTab from '@/components/admin/QuidaxAdminTab';
import FixedFloatAdminTab from '@/components/admin/FixedFloatAdminTab';
import TransFiAdminTab from '@/components/admin/TransFiAdminTab';
import ChangeNowAdminTab from '@/components/admin/ChangeNowAdminTab';

const PROVIDER_TABS = [
  { id: 'fixedfloat', label: 'FixedFloat',  accent: 'text-cyan-400'   },
  { id: 'quidax',     label: 'Quidax',      accent: 'text-yellow-400' },
  { id: 'transfi',    label: 'TransFi',     accent: 'text-purple-400' },
  { id: 'changenow',  label: 'ChangeNOW',   accent: 'text-green-400'  },
];

export default function Admin() {
  const [activeTab, setActiveTab]     = useState('fixedfloat');
  const [maintenance, setMaintenance] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const { user } = useAuth();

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
      <div className="max-w-7xl mx-auto">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4">
            <ArrowLeft className="w-4 h-4" /> Back to Swap
          </Link>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-3xl font-space font-bold gradient-text">Admin Dashboard</h1>
              <p className="text-muted-foreground mt-1">Monitor and manage all transactions by provider</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMaintenance(!maintenance)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors border ${
                  maintenance
                    ? 'bg-yellow-400/10 border-yellow-400/30 text-yellow-400'
                    : 'bg-secondary border-border text-muted-foreground'
                }`}
              >
                {maintenance ? '⚠ Maintenance ON' : '✓ Maintenance OFF'}
              </button>
              <Link to="/referrals">
                <Button variant="outline" className="gap-2">
                  <Users className="w-4 h-4" /> Referrals
                </Button>
              </Link>
            </div>
          </div>
        </motion.div>

        {/* Provider Tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          {PROVIDER_TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-5 py-2.5 rounded-xl text-sm font-semibold border transition-all ${
                activeTab === tab.id
                  ? `bg-primary/10 border-primary/40 ${tab.accent}`
                  : 'bg-secondary border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <motion.div key={activeTab} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
          {activeTab === 'fixedfloat' && <FixedFloatAdminTab />}
          {activeTab === 'quidax'     && <QuidaxAdminTab />}
          {activeTab === 'transfi'    && <TransFiAdminTab />}
          {activeTab === 'changenow'  && <ChangeNowAdminTab />}
        </motion.div>

      </div>

      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onStatusUpdate={() => {}}
        />
      )}
    </div>
  );
}