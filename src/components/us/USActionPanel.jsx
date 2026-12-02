import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeftRight, TrendingUp, TrendingDown } from 'lucide-react';
import USSwapTab from './USSwapTab';
import RampWizard from './RampWizard';
import FixedFloatSwapTab from '@/components/swap/FixedFloatSwapTab';
import ProviderSelector from '@/components/swap/ProviderSelector';
import { detectUserCountry } from '@/lib/countryDetection';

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
      fetch('/.netlify/functions/fixedfloat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'getCurrencies', params: {} }),
      })
        .then(r => r.json())
        .then(d => {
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
            className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-2 sm:px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 ${
              activeTab === id
                ? 'bg-card text-foreground shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0 ${activeTab === id ? 'text-primary' : ''}`} />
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
            <div key={provider || 'none'} style={{ overflow: 'visible' }}>
              {(provider === 'fixedfloat')
                ? <FixedFloatSwapTab coins={ffCoins} provider={provider} setProvider={handleProviderChange} isUS={isUS} />
                : <USSwapTab coins={coins} coinsLoading={coinsLoading} provider={provider} setProvider={handleProviderChange} isUS={isUS} />
              }
            </div>
          )}
          {activeTab === 'buy' && <RampWizard side="buy" />}
          {activeTab === 'sell' && <RampWizard side="sell" />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
