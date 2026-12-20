import { useState, useEffect } from 'react';
import { ArrowLeftRight, TrendingUp, TrendingDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import FixedFloatSwapTab from './FixedFloatSwapTab';
import USBuyTab from '@/components/us/USBuyTab';
import USSellTab from '@/components/us/USSellTab';
import { detectUserCountry } from '@/lib/countryDetection';

const ALL_TABS = [
  { id: 'swap', label: 'Swap',  icon: ArrowLeftRight },
  { id: 'buy',  label: 'Buy',   icon: TrendingUp },
  { id: 'sell', label: 'Sell',  icon: TrendingDown },
];

export default function SwapWidget({ onOrderCreated, coins = [] }) {
  const [activeTab, setActiveTab] = useState('swap');
  const [country, setCountry] = useState(null); // null = still detecting, show Swap only until we know
  const [searchParams] = useSearchParams();
  const tabParam = (searchParams.get('tab') || '').toLowerCase();

  useEffect(() => {
    detectUserCountry().then(code => {
      setCountry((code || '').toUpperCase());
    }).catch(() => setCountry(''));
  }, []);

  // NG + GH ONLY see Buy / Sell / Swap with NGN / GHS.
  // Everyone else (US, GB, etc) sees Swap only - no Buy, no Sell, no NGN / GHS.
  const isNG_GH = country === 'NG' || country === 'GH';
  const visibleTabs = isNG_GH ? ALL_TABS : ALL_TABS.filter(t => t.id === 'swap');

  // Footer /?tab=buy and /?tab=sell links open the right tab, NG / GH only
  useEffect(() => {
    if (isNG_GH && (tabParam === 'buy' || tabParam === 'sell')) {
      setActiveTab(tabParam);
    }
    if (tabParam === 'swap' || searchParams.get('from')) setActiveTab('swap');
  }, [isNG_GH, tabParam]);

  // Footer Products / Popular links: scroll view back up to the widget
  useEffect(() => {
    if (!tabParam && !searchParams.get('from')) return;
    const t = setTimeout(() => {
      document.getElementById('swap-widget')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 150);
    return () => clearTimeout(t);
  }, [searchParams]);

  // If a non-NG/GH user somehow lands on Buy or Sell, push them back to Swap
  useEffect(() => {
    if (country !== null && !isNG_GH && activeTab !== 'swap') setActiveTab('swap');
  }, [country, isNG_GH, activeTab]);

  return (
    <div id="swap-widget" className="w-full scroll-mt-24">
      {/* Tab Switcher - NG/GH see 3 tabs, others see Swap only */}
      <div className="flex gap-1 mb-5 bg-secondary/60 rounded-2xl p-1 border border-border">
        {visibleTabs.map(({ id, label, icon: Icon }) => (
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
          {/* Buy / Sell ONLY render for NG / GH - they are NGN / GHS only */}
          {isNG_GH && activeTab === 'buy'  && <USBuyTab />}
          {isNG_GH && activeTab === 'sell' && <USSellTab />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
