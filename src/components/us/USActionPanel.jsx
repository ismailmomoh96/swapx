import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeftRight, TrendingUp, TrendingDown } from 'lucide-react';
import USSwapTab from './USSwapTab';
import USBuyTab from './USBuyTab';
import USSellTab from './USSellTab';

const TABS = [
  { id: 'swap', label: 'Swap', icon: ArrowLeftRight },
  { id: 'buy', label: 'Buy', icon: TrendingUp },
  { id: 'sell', label: 'Sell', icon: TrendingDown },
];

export default function USActionPanel({ coins, coinsLoading, activeTab: externalTab, setActiveTab: setExternalTab }) {
  const [internalTab, setInternalTab] = useState('swap');
  const activeTab = externalTab ?? internalTab;
  const setActiveTab = setExternalTab ?? setInternalTab;

  return (
    <div className="w-full">
      {/* Tab Switcher */}
      <div className="flex gap-1 mb-6 bg-secondary/60 rounded-2xl p-1 border border-border">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
              activeTab === id
                ? 'bg-card text-foreground shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon className={`w-4 h-4 ${activeTab === id ? 'text-primary' : ''}`} />
            {label}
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
          {activeTab === 'swap' && <USSwapTab coins={coins} coinsLoading={coinsLoading} />}
          {activeTab === 'buy' && <USBuyTab />}
          {activeTab === 'sell' && <USSellTab />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}