import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import USHero from '@/components/us/USHero';
import USActionPanel from '@/components/us/USActionPanel';
import USTrustBar from '@/components/us/USTrustBar';
import USSupportedCoins from '@/components/us/USSupportedCoins';
import USProviders from '@/components/us/USProviders';
import USFAQ from '@/components/us/USFAQ';
import USFooter from '@/components/us/USFooter';

export default function US() {
  const [coins, setCoins] = useState([]);
  const [coinsLoading, setCoinsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('swap');

  useEffect(() => {
    console.log('[ChangeNOW] Fetching available currencies');
    fetch('/.netlify/functions/changenow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'getCurrencies', params: {} }),
    })
      .then(r => r.json())
      .then(d => {
        if (Array.isArray(d)) setCoins(d);
      })
      .catch(() => {})
      .finally(() => setCoinsLoading(false));
  }, []);

  return (
    <>

      <main className="min-h-screen bg-background">
        {/* Hero + Action Panel */}
        <section className="relative overflow-hidden">
          {/* Background glow */}
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
            <div className="absolute top-20 right-1/4 w-80 h-80 bg-accent/8 rounded-full blur-3xl" />
          </div>

          <div className="relative max-w-6xl mx-auto px-4 pt-20 md:pt-10 pb-16">
            <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
              <USHero />
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="glass rounded-3xl p-4 sm:p-6 border border-border shadow-2xl w-full min-w-0"
              >
                <USActionPanel coins={coins} coinsLoading={coinsLoading} activeTab={activeTab} setActiveTab={setActiveTab} />
              </motion.div>
            </div>
          </div>
        </section>

        {/* Trust Bar */}
        <USTrustBar />

        {/* Supported Coins */}
        <USSupportedCoins coins={coins} />

        {/* Providers */}
        <USProviders onSelectTab={(tab) => { setActiveTab(tab); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />

        {/* FAQ */}
        <USFAQ />

        {/* Footer */}
        <USFooter onSelectTab={(tab) => { setActiveTab(tab); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
      </main>
    </>
  );
}
