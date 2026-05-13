import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TrendingUp, TrendingDown } from 'lucide-react';
import QuidaxBuyTab from './QuidaxBuyTab';
import QuidaxSellTab from './QuidaxSellTab';

const TABS = [
  { id: 'buy',  label: 'Buy NGN→Crypto',  icon: TrendingUp },
  { id: 'sell', label: 'Sell Crypto→NGN', icon: TrendingDown },
];

export default function QuidaxActionPanel() {
  const [activeTab, setActiveTab] = useState('buy');

  return (
    <div className="w-full">
      {/* Header */}
      <div className="flex items-center gap-2 mb-4">
        <div className="w-7 h-7 rounded-lg bg-green-400/15 flex items-center justify-center">
          <span className="text-xs font-bold text-green-400">₦</span>
        </div>
        <div>
          <p className="text-sm font-bold text-foreground">Quidax</p>
          <p className="text-[10px] text-muted-foreground">NGN On/Off Ramp</p>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex gap-1 mb-5 bg-secondary/60 rounded-2xl p-1 border border-border">
        {TABS.map(({ id, label, icon: TabIcon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition-all duration-200 ${
              activeTab === id
                ? 'bg-card text-foreground shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <TabIcon className={`w-3.5 h-3.5 ${activeTab === id ? (id === 'buy' ? 'text-green-400' : 'text-accent') : ''}`} />
            <span className="hidden sm:inline">{label}</span>
            <span className="sm:hidden">{id === 'buy' ? 'Buy' : 'Sell'}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.15 }}
        >
          {activeTab === 'buy'  && <QuidaxBuyTab />}
          {activeTab === 'sell' && <QuidaxSellTab />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}