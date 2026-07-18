import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, TrendingUp, TrendingDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import RampBuyTab from '@/components/ramp/RampBuyTab';
import RampSellTab from '@/components/ramp/RampSellTab';

const TABS = [
  { id: 'buy', label: 'Buy', icon: TrendingUp },
  { id: 'sell', label: 'Sell', icon: TrendingDown },
];

export default function QuidaxRamp() {
  const [tab, setTab] = useState('buy');

  return (
    <main className="min-h-screen bg-background">
      <section className="relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute top-20 right-1/4 w-80 h-80 bg-accent/8 rounded-full blur-3xl" />
        </div>

        <div className="relative max-w-2xl mx-auto px-4 pt-24 md:pt-28 pb-16">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6">
            <ArrowLeft className="w-4 h-4" /> Back to Swap
          </Link>

          {/* Same container as homepage Swap card */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="glass rounded-3xl p-4 sm:p-6 border border-border shadow-2xl w-full min-w-0"
          >
            {/* Tab switcher — matches USActionPanel */}
            <div className="flex gap-1 mb-6 bg-secondary/60 rounded-2xl p-1 border border-border">
              {TABS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-2 sm:px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 ${tab === id ? 'bg-card text-foreground shadow-sm border border-border' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0 ${tab === id ? 'text-primary' : ''}`} />
                  {label}
                </button>
              ))}
            </div>

            {/* Tab content — min-height prevents layout shift between Buy/Sell */}
            <div className="min-h-[460px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={tab}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.15 }}
                  style={{ overflow: 'visible' }}
                >
                  {tab === 'buy' ? <RampBuyTab /> : <RampSellTab />}
                </motion.div>
              </AnimatePresence>
            </div>

            <p className="text-center text-[10px] text-muted-foreground mt-4">Powered by Quidax Ramp</p>
          </motion.div>
        </div>
      </section>
    </main>
  );
}