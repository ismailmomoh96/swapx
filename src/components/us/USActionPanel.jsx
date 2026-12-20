import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeftRight, TrendingUp, TrendingDown } from 'lucide-react';
import USSwapTab from './USSwapTab';
import RampWizard from './RampWizard';
import FixedFloatSwapTab from '@/components/swap/FixedFloatSwapTab';
import ProviderSelector from '@/components/swap/ProviderSelector';
import { detectUserCountry } from '@/lib/countryDetection';
import { useSearchParams } from 'react-router-dom';

// Swap provider availability by IP country
// SwapX v0.88 = ChangeNOW, SwapX v1.88 = FixedFloat
const FF_BLOCKED = ['US', 'GE', 'IN']; // v1.88 not allowed
const CN_BLOCKED = ['GB', 'RU', 'IN']; // v0.88 not allowed (US defaults to v0.88)

function defaultProviderForCountry(c) {
  if (c === 'US' || c === 'GE') return 'changenow'; // v0.88
  if (c === 'IN') return null; // both providers blocked
  return 'fixedfloat'; // v1.88 default for every other country
}

const ALL_TABS = [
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
  const [country, setCountry] = useState(null); // null = still detecting, show Swap only until we know
  const [ffCoins, setFfCoins] = useState([]);
  const providerTouchedRef = useRef(false);
  const [searchParams] = useSearchParams();

  // Footer Products / Popular links: open exact tab, scroll view up to widget
  useEffect(() => {
    const tab = (searchParams.get('tab') || '').toLowerCase();
    if (tab === 'swap' || tab === 'buy' || tab === 'sell') setActiveTab(tab);
    if (searchParams.get('from')) setActiveTab('swap');
    if (!tab && !searchParams.get('from')) return;
    const timers = [100, 500, 1000].map((ms) => setTimeout(() => {
      document.getElementById('swap-widget')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, ms));
    return () => timers.forEach(clearTimeout);
  }, [searchParams]);

  useEffect(() => {
    detectUserCountry().then(code => {
      const c = (code || '').toUpperCase();
      setCountry(c);
      setIsUS(c === 'US');
      // Auto-choose the available provider for this IP country.
      // Do not override a manual pick, unless that pick is blocked here.
      setProvider(prev => {
        const def = defaultProviderForCountry(c);
        if (!providerTouchedRef.current) return def;
        // Manual pick always wins, even in GB / US
        return prev;
        return prev;
      });
    }).catch(() => {
      setCountry('');
      if (!providerTouchedRef.current) setProvider('fixedfloat'); // v1.88 default
    });
  }, []);

  // NG + GH ONLY see Buy / Sell / Swap with NGN / GHS.
  // Everyone else (US, GB, etc) sees Swap only - no Buy, no Sell, no NGN / GHS.
  const isNG_GH = country === 'NG' || country === 'GH';
  const visibleTabs = isNG_GH ? ALL_TABS : ALL_TABS.filter(t => t.id === 'swap');

  // If a non-NG/GH user somehow lands on Buy or Sell, push them back to Swap
  useEffect(() => {
    if (country !== null && !isNG_GH && activeTab !== 'swap') setActiveTab('swap');
  }, [country, isNG_GH, activeTab, setActiveTab]);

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
    providerTouchedRef.current = true;
    setProvider(p);
    // Reset is handled by key prop on tab content
  };

  return (
    <div id="swap-widget" className="w-full scroll-mt-24">
      {/* Tab Switcher - NG/GH see 3 tabs, others see Swap only */}
      <div className="flex gap-1 mb-6 bg-secondary/60 rounded-2xl p-1 border border-border">
        {visibleTabs.map(({ id, label, icon: Icon }) => (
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
          {activeTab === 'swap' && country === 'IN' && (
            <div className="text-center text-sm text-muted-foreground py-10 px-4">
              Swap is not available in your country.
            </div>
          )}
          {activeTab === 'swap' && country !== 'IN' && (
            <div key={provider || 'none'} style={{ overflow: 'visible' }}>
              {(provider === 'fixedfloat')
                ? <FixedFloatSwapTab coins={ffCoins} provider={provider} setProvider={handleProviderChange} isUS={isUS} />
                : <USSwapTab coins={coins} coinsLoading={coinsLoading} provider={provider} setProvider={handleProviderChange} isUS={isUS} />
              }
            </div>
          )}
          {/* Buy / Sell ONLY render for NG / GH - RampWizard is NGN / GHS only */}
          {isNG_GH && activeTab === 'buy' && <RampWizard side="buy" />}
          {isNG_GH && activeTab === 'sell' && <RampWizard side="sell" />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
