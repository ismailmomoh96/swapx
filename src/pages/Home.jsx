import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import HomeHero from '@/components/home/HomeHero';
import HomeSwapPanel from '@/components/home/HomeSwapPanel';
import HomeTrustBar from '@/components/home/HomeTrustBar';
import HomeSupportedCoins from '@/components/home/HomeSupportedCoins';
import HomeProviders from '@/components/home/HomeProviders';
import FAQSection from '@/components/home/FAQSection';
import HomeFooter from '@/components/home/HomeFooter';

const BLOCKED_COUNTRIES = new Set(['KP', 'IR', 'SY', 'CU']);
const BLOCKED_REGIONS = ['crimea'];

export default function Home() {
  const [coins, setCoins] = useState([]);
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
    fetch('/.netlify/functions/fixedfloat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'getCurrencies', params: {} }),
    })
      .then(r => r.json())
      .then(d => {
        if (d?.data) {
          setCoins(Array.isArray(d.data) ? d.data : Object.values(d.data));
        }
      })
      .catch(() => {});
  }, []);

  return (
    <main className="min-h-screen bg-background">
      {/* Hero + Swap Panel */}
      <section className="relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute top-20 right-1/4 w-80 h-80 bg-accent/8 rounded-full blur-3xl" />
        </div>

        <div className="relative max-w-6xl mx-auto px-4 pt-10 pb-16">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <HomeHero />
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="glass rounded-3xl p-6 border border-border shadow-2xl"
            >
              <HomeSwapPanel coins={coins} isRestricted={isRestricted} />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Trust Bar */}
      <HomeTrustBar />

      {/* Supported Coins */}
      <HomeSupportedCoins coins={coins} />

      {/* Provider */}
      <HomeProviders />

      {/* FAQ */}
      <FAQSection />

      {/* Footer */}
      <HomeFooter />
    </main>
  );
}
