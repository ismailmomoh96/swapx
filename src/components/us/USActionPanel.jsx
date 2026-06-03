import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeftRight, TrendingUp, TrendingDown } from 'lucide-react';
import USSwapTab from './USSwapTab';
import USBuyTab from './USBuyTab';
import USSellTab from './USSellTab';
import FixedFloatSwapTab from '@/components/swap/FixedFloatSwapTab';
import ProviderSelector from '@/components/swap/ProviderSelector';
import { detectUserCountry } from '@/lib/countryDetection';
import { base44 } from '@/api/base44Client';

const TABS = [
  { id: 'swap', label: 'Swap', icon: ArrowLeftRight },
  { id: 'buy', label: 'Buy', icon: TrendingUp },
  { id: 'sell', label: 'Sell', icon: TrendingDown },
];

export default function USActionPanel({ coins, coinsLoading, activeTab: externalTab, setActiveTab: setExternalTab }) {
  const [internalTab, setInternalTab] = useState('swap');
  const activeTab = externalTab ?? internalTab;
  const setActiveTab = setExternalTab ?? setInternalTab;

  const [provider, setProvider] = useState(null);
  const [isUS, setIsUS] = useState(null);
  const [ffCoins, setFfCoins] = useState([]);

  useEffect(() => {
    detectUserCountry().then(code => setIsUS(code === 'US'));
  }, []);

  // Load FixedFloat coins when FF is selected
  useEffect(() => {
    if (provider === 'fixedfloat' && ffCoins.length === 0) {
      base44.functions.invoke('fixedfloat', { action: 'getCurrencies', params: {} })
        .then(res => {
          const d = res.data;
          if (d?.data) setFfCoins(Array.isArray(d.data) ? d.data : Object.values(d.data));
        })
        .catch(() => {});
    }
  }, [provider]);

  const handleProviderChange = (p) => {
    setProvider(p);
    // Reset is handled by key prop on tab content
  };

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
          style={{ overflow: 'visible' }}
        >
          {activeTab === 'swap' && (
            <div key={provider} style={{ overflow: 'visible' }}>
              {!provider && (
                <div className="flex flex-col items-center justify-center gap-4 py-10">
                  <ProviderSelector provider={provider} setProvider={handleProviderChange} isUS={isUS} />
                  <p className="text-xs text-muted-foreground">Select a provider to start swapping</p>
                </div>
              )}
              {provider === 'changenow' && (
                <USSwapTab coins={coins} coinsLoading={coinsLoading} provider={provider} setProvider={handleProviderChange} isUS={isUS} />
              )}
              {provider === 'fixedfloat' && (
                <FixedFloatSwapTab coins={ffCoins} provider={provider} setProvider={handleProviderChange} isUS={isUS} />
              )}
            </div>
          )}
          {activeTab === 'buy' && <USBuyTab />}
          {activeTab === 'sell' && <USSellTab />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}