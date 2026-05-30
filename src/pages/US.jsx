import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import USHero from '@/components/us/USHero';
import USActionPanel from '@/components/us/USActionPanel';
import USTrustBar from '@/components/us/USTrustBar';
import USSupportedCoins from '@/components/us/USSupportedCoins';
import USProviders from '@/components/us/USProviders';
import USFAQ from '@/components/us/USFAQ';

export default function US() {
  const [coins, setCoins] = useState([]);
  const [coinsLoading, setCoinsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('swap');

  useEffect(() => {
    console.log('[ChangeNOW] Fetching available currencies');
    base44.functions.invoke('changenow', { action: 'getCurrencies' })
      .then(res => {
        if (Array.isArray(res.data)) setCoins(res.data);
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

          <div className="relative max-w-6xl mx-auto px-4 pt-10 pb-16">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <USHero />
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="glass rounded-3xl p-6 border border-border shadow-2xl"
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

        {/* Footer CTA */}
        <section className="py-16 px-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="max-w-2xl mx-auto space-y-4"
          >
            <h2 className="text-3xl font-space font-bold gradient-text">Ready to swap crypto?</h2>
            <p className="text-muted-foreground">Join thousands of users trading crypto instantly with SwapX.</p>
            <button
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex items-center gap-2 bg-primary text-primary-foreground font-semibold px-8 py-3 rounded-2xl hover:bg-primary/90 transition-all glow-cyan"
            >
              Get Started Now
            </button>
          </motion.div>
        </section>
      </main>
    </>
  );
}