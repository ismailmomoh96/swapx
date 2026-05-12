import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';
import SwapWidget from '@/components/swap/SwapWidget';
import OrderDeposit from '@/components/swap/OrderDeposit';
import CNSwapWidget from '@/components/changenow/CNSwapWidget';
import CNOrderDeposit from '@/components/changenow/CNOrderDeposit';
import ProviderTabs from '@/components/swap/ProviderTabs';
import HeroSection from '@/components/home/HeroSection';
import TrustBadges from '@/components/home/TrustBadges';
import FAQSection from '@/components/home/FAQSection';

const BLOCKED_COUNTRIES = new Set(['US', 'KP', 'IR', 'SY', 'CU']);
const BLOCKED_REGIONS = ['crimea'];

export default function Home() {
  const [provider, setProvider] = useState('fixedfloat');
  const [createdOrder, setCreatedOrder] = useState(null);
  const [cnCreatedOrder, setCnCreatedOrder] = useState(null);
  const [coins, setCoins] = useState([]);
  const [cnCoins, setCnCoins] = useState([]);
  const [isRestricted, setIsRestricted] = useState(false);

  useEffect(() => {
    fetch('https://ipapi.co/json/')
      .then(r => r.json())
      .then(data => {
        const country = data.country_code || '';
        const region = (data.region || '').toLowerCase();
        if (
          BLOCKED_COUNTRIES.has(country) ||
          BLOCKED_REGIONS.some(r => region.includes(r))
        ) {
          setIsRestricted(true);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    base44.functions.invoke('fixedfloat', { action: 'getCurrencies', params: {} })
      .then(res => {
        const d = res.data;
        if (d?.data) {
          setCoins(Array.isArray(d.data) ? d.data : Object.values(d.data));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    base44.functions.invoke('changenow', { action: 'getCurrencies', params: {} })
      .then(res => {
        const d = res.data;
        if (Array.isArray(d?.data)) {
          setCnCoins(d.data);
        }
      })
      .catch(() => {});
  }, []);

  const handleProviderChange = (p) => {
    setProvider(p);
    // Reset orders when switching providers so widget is clean
    setCreatedOrder(null);
    setCnCreatedOrder(null);
  };

  return (
    <div className="min-h-screen">
      <HeroSection />

      {/* Main Swap Panel */}
      <section className="px-4 pb-8">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            {/* Swap Card */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="glass gradient-border rounded-3xl p-6 shadow-2xl"
            >
              {/* Header */}
              <div className="mb-5">
                {(() => {
                  const isFF = provider === 'fixedfloat';
                  const hasCNOrder = provider === 'changenow' && cnCreatedOrder;
                  const hasFFOrder = provider === 'fixedfloat' && createdOrder;
                  const hasOrder = hasFFOrder || hasCNOrder;
                  return (
                    <>
                      <h2 className="text-xl font-space font-bold text-foreground">
                        {hasOrder ? 'Send Your Deposit' : 'Start a Swap'}
                      </h2>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        {hasOrder
                          ? 'Send funds to the address below to complete your swap'
                          : 'Enter amount and select currencies to get started'}
                      </p>
                    </>
                  );
                })()}
              </div>

              {isRestricted ? (
                <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto">
                    <span className="text-2xl">🚫</span>
                  </div>
                  <p className="font-space font-bold text-foreground">Service Unavailable in Your Region</p>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Due to liquidity provider restrictions, SwapX cannot process swaps from your location.
                  </p>
                  <p className="text-xs text-muted-foreground/60">You can still track existing orders and contact support.</p>
                </div>
              ) : (
                <>
                  {/* Provider tabs — only show when no active order */}
                  {!createdOrder && !cnCreatedOrder && (
                    <ProviderTabs active={provider} onChange={handleProviderChange} />
                  )}

                  <AnimatePresence mode="wait">
                    {provider === 'fixedfloat' && (
                      <motion.div key="ff" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        {createdOrder ? (
                          <>
                            <OrderDeposit order={createdOrder} />
                            <button
                              onClick={() => setCreatedOrder(null)}
                              className="mt-4 w-full text-sm text-muted-foreground hover:text-foreground transition-colors py-2"
                            >
                              ← Start a new swap
                            </button>
                          </>
                        ) : (
                          <>
                            <SwapWidget coins={coins} onOrderCreated={(order) => setCreatedOrder(order)} />
                            <p className="text-[10px] text-muted-foreground/40 text-center mt-3">Powered by FixedFloat</p>
                          </>
                        )}
                      </motion.div>
                    )}

                    {provider === 'changenow' && (
                      <motion.div key="cn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        {cnCreatedOrder ? (
                          <>
                            <CNOrderDeposit order={cnCreatedOrder} onReset={() => setCnCreatedOrder(null)} />
                            <button
                              onClick={() => setCnCreatedOrder(null)}
                              className="mt-4 w-full text-sm text-muted-foreground hover:text-foreground transition-colors py-2"
                            >
                              ← Start a new swap
                            </button>
                          </>
                        ) : (
                          <>
                            <CNSwapWidget coins={cnCoins} onOrderCreated={(order) => setCnCreatedOrder(order)} />
                            <p className="text-[10px] text-muted-foreground/40 text-center mt-3">Powered by ChangeNOW</p>
                          </>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}
            </motion.div>

            {/* Info Panel */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="space-y-4"
            >
              {/* How It Works */}
              <div className="glass rounded-2xl p-5 border border-border">
                <h3 className="font-space font-semibold text-foreground mb-4 text-sm uppercase tracking-wider text-muted-foreground">
                  How It Works
                </h3>
                <div className="space-y-4">
                  {[
                    { n: '01', title: 'Select Currencies', desc: 'Choose what you want to swap from and to.' },
                    { n: '02', title: 'Enter Amount', desc: 'See live rates and choose floating or fixed.' },
                    { n: '03', title: 'Provide Address', desc: 'Enter the wallet address where you want to receive.' },
                    { n: '04', title: 'Send & Done', desc: 'Deposit your coins and we handle the rest.' },
                  ].map(step => (
                    <div key={step.n} className="flex items-start gap-3">
                      <span className="text-xs font-space font-bold text-primary bg-primary/10 rounded-lg px-2 py-1 flex-shrink-0">{step.n}</span>
                      <div>
                        <p className="text-sm font-medium text-foreground">{step.title}</p>
                        <p className="text-xs text-muted-foreground">{step.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {[
                  { label: 'Currencies', value: '100+' },
                  { label: 'Avg. Time', value: '~5 min' },
                  { label: 'Optional', value: 'Account' },
                ].map(stat => (
                  <div key={stat.label} className="glass rounded-xl px-2 py-4 sm:p-4 border border-border text-center flex flex-col items-center justify-center">
                    <p className="text-lg sm:text-xl font-space font-bold gradient-text leading-tight">{stat.value}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 leading-tight">{stat.label}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <TrustBadges />
      <FAQSection />

      {/* Footer */}
      <footer className="border-t border-border py-8 px-4 text-center space-y-2">
        <p className="text-xs text-muted-foreground">
          © 2025 SwapX. Non-custodial crypto exchange.
        </p>
        <p className="text-xs text-muted-foreground/50">
          Swap instantly without an account. Create an account to track your orders and history.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 pt-1">
          <a href="/terms" className="text-xs text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap">Terms of Service</a>
          <span className="text-border text-xs">·</span>
          <a href="/privacy" className="text-xs text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap">Privacy Policy</a>
          <span className="text-border text-xs">·</span>
          <a href="/aml" className="text-xs text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap">AML Policy</a>
          <span className="text-border text-xs hidden sm:inline">·</span>
          <a href="mailto:support@swapx.pro" className="text-xs text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap w-full sm:w-auto text-center">support@swapx.pro</a>
        </div>
        <div className="pt-4 border-t border-border mt-2">
          <p className="text-xs text-muted-foreground mb-3">Monitoring partners</p>
          <div className="flex items-center justify-center gap-4 flex-wrap">
            <a
              href="https://kursoff.biz/exchangers/swapx"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border hover:border-primary/40 hover:bg-secondary/50 transition-all"
            >
              <img src="https://kursoff.biz/public/uploads/images/logo_part_kursoff.png" alt="KursOff" className="h-5 w-auto" />
              <span className="text-xs text-muted-foreground hover:text-foreground transition-colors">KursOff</span>
            </a>
            <a
              href="http://www.okchanger.com/?a=70531"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center px-3 py-2 rounded-lg border border-border hover:border-primary/40 hover:bg-secondary/50 transition-all group"
            >
              <img
                src="http://www.okchanger.com/images/banners/90x32.png"
                alt="OKChanger"
                className="h-5 w-auto opacity-80 transition-all duration-300 group-hover:opacity-100 group-hover:scale-105"
              />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}