import { motion } from 'framer-motion';
import { ArrowRight, Globe } from 'lucide-react';
import { Link } from 'react-router-dom';

const SUPPORTED_COINS = ['BTC', 'ETH', 'SOL', 'XMR', 'LTC', 'USDT', 'BNB', 'DOGE'];

export default function HeroSection() {
  return (
    <section className="pt-32 pb-8 px-4 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-20 left-1/4 w-64 h-64 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute top-40 right-1/4 w-48 h-48 bg-accent/5 rounded-full blur-3xl" />
      </div>

      <div className="max-w-6xl mx-auto relative z-10">
        <div className="flex flex-col items-center text-center max-w-3xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-full px-4 py-1.5 text-xs font-medium text-primary mb-6"
          >
            <Globe className="w-3 h-3" />
            Instant cross-chain swaps — no account required
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl md:text-6xl font-space font-bold mb-4 leading-tight"
          >
            Swap Crypto
            <br />
            <span className="gradient-text">Instantly & Privately</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-base md:text-lg text-muted-foreground mb-5 max-w-xl"
          >
            Exchange any cryptocurrency at the best rates. No signup, no KYC, no hassle.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28 }}
            className="mb-8 max-w-sm mx-auto flex flex-col items-center gap-1"
          >
            <p className="text-sm font-semibold text-foreground/90 tracking-wide">
              Swap instantly without an account.
            </p>
            <p className="text-xs text-muted-foreground/70 leading-relaxed">
              Want to track orders?{' '}
              <Link
                to="/"
                onClick={() => { import('@/api/base44Client').then(m => m.base44.auth.redirectToLogin(window.location.href)); }}
                className="text-primary/80 hover:text-primary underline-offset-2 hover:underline transition-colors cursor-pointer"
              >
                Create an account
              </Link>{' '}
              to manage your history.
            </p>
          </motion.div>

          {/* Supported Coins */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="flex items-center gap-2 flex-wrap justify-center"
          >
            <span className="text-xs text-muted-foreground">Supports:</span>
            {SUPPORTED_COINS.map(coin => (
              <span key={coin} className="text-xs bg-secondary border border-border px-2 py-1 rounded-lg text-muted-foreground hover:text-foreground hover:border-primary/30 transition-colors">
                {coin}
              </span>
            ))}
            <span className="text-xs text-muted-foreground">+ 100 more</span>
          </motion.div>
        </div>
      </div>
    </section>
  );
}