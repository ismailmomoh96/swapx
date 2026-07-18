import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Zap, Shield, Clock, TrendingUp, TrendingDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import RampBuyTab from '@/components/ramp/RampBuyTab';
import RampSellTab from '@/components/ramp/RampSellTab';

const TABS = [
  { id: 'buy', label: 'Buy', icon: TrendingUp },
  { id: 'sell', label: 'Sell', icon: TrendingDown },
];

export default function QuidaxRamp() {
  const urlParams = new URLSearchParams(window.location.search);
  const initialTab = urlParams.get('tab') === 'sell' ? 'sell' : 'buy';
  const initialAmount = urlParams.get('amount');
  const initialCoin = urlParams.get('coin');
  const [tab, setTab] = useState(initialTab);

  return (
    <main className="min-h-screen bg-background">
      <section className="relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute top-20 right-1/4 w-80 h-80 bg-accent/8 rounded-full blur-3xl" />
        </div>

        <div className="relative max-w-2xl mx-auto px-4 pt-24 md:pt-28 pb-16">
          {/* Back link */}
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6">
            <ArrowLeft className="w-4 h-4" /> Back to Swap
          </Link>

          {/* Heading */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold mb-3">
              <Zap className="w-3.5 h-3.5" /> Quidax Ramp
            </div>
            <h1 className="text-3xl sm:text-4xl font-space font-bold gradient-text mb-2">Buy & Sell Stablecoins</h1>
            <p className="text-sm text-muted-foreground">Instant on/off-ramp with local bank transfer · Nigeria & Ghana</p>
          </motion.div>

          {/* Widget */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="glass rounded-3xl p-4 sm:p-6 border border-border shadow-2xl"
          >
            {/* Tabs */}
            <div className="flex gap-1 mb-4 bg-secondary/60 rounded-2xl p-1 border border-border">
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

            {/* Tab content */}
            {tab === 'buy'
              ? <RampBuyTab initialAmount={initialAmount} initialCoin={initialCoin} autoAdvance={!!initialAmount} />
              : <RampSellTab initialAmount={initialAmount} initialCoin={initialCoin} autoAdvance={!!initialAmount} />}
          </motion.div>

          {/* Trust badges */}
          <div className="flex items-center justify-center gap-4 mt-6 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><Shield className="w-3.5 h-3.5 text-primary" /> Bank-grade security</span>
            <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-accent" /> Instant settlement</span>
          </div>
        </div>
      </section>
    </main>
  );
}