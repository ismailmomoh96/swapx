import { useState } from 'react';
import { ArrowLeftRight, TrendingUp, TrendingDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import FixedFloatSwapTab from './FixedFloatSwapTab';
import USBuyTab from '@/components/us/USBuyTab';
import USSellTab from '@/components/us/USSellTab';

const TABS = [
  { id: 'swap', label: 'Swap',  icon: ArrowLeftRight },
  { id: 'buy',  label: 'Buy',   icon: TrendingUp },
  { id: 'sell', label: 'Sell',  icon: TrendingDown },
];

export default function SwapWidget({ onOrderCreated, coins = [] }) {
  const [activeTab, setActiveTab] = useState('swap');

  return (
    <div className="w-full">
      {/* Tab Switcher */}
      <div className="flex gap-1 mb-5 bg-secondary/60 rounded-2xl p-1 border border-border">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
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
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.15 }}
        >
          {activeTab === 'swap' && <FixedFloatSwapTab coins={coins} onOrderCreated={onOrderCreated} />}
          {activeTab === 'buy'  && <USBuyTab />}
          {activeTab === 'sell' && <USSellTab />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}