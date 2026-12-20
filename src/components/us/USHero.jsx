import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Shield, Zap, Globe, Banknote } from 'lucide-react';
import { detectUserCountry } from '@/lib/countryDetection';

export default function USHero() {
  // Only NG + GH can Buy & Sell. Every other country is Swap only,
  // so they must not see Buy / Sell wording in the headline.
  // country = null while detecting: show the Swap version until we know.
  const [country, setCountry] = useState(null);
  useEffect(() => {
    detectUserCountry()
      .then(code => setCountry((code || '').toUpperCase()))
      .catch(() => setCountry(''));
  }, []);
  const showFiat = country === 'NG' || country === 'GH';

  const badges = [
    { icon: Zap, label: 'Instant Swaps' },
    { icon: Shield, label: 'Non-Custodial' },
    showFiat
      ? { icon: Banknote, label: 'Fast Payouts' }
      : { icon: Globe, label: 'Global Access' },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, x: -30 }}
      animate={{ opacity: 1, x: 0 }}
      className="space-y-6"
    >
      <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-full px-4 py-1.5">
        <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
        <span className="text-sm text-primary font-medium">Live rates • No account needed</span>
      </div>

      <h1 className="text-3xl sm:text-4xl lg:text-5xl font-space font-bold text-foreground leading-tight">
        {showFiat ? (
          <>
            Buy, Sell &{' '}
            <span className="gradient-text">Swap Crypto</span>
            {' '}Instantly
          </>
        ) : (
          <>
            <span className="gradient-text">Swap Crypto</span>
            {' '}Instantly
          </>
        )}
      </h1>

      <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
        {showFiat
          ? 'Exchange 488+ cryptocurrencies in minutes, buy with Naira or Cedis, or sell for fast payout to your bank or mobile money. No sign-up required.'
          : 'Exchange 488+ cryptocurrencies in minutes with clear, competitive rates, sent directly to your own wallet. No sign-up required.'}
      </p>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {badges.map(({ icon: Icon, label }) => (
          <div key={label} className="flex items-center justify-center gap-1.5 sm:gap-2 bg-secondary/60 border border-border rounded-xl px-2 sm:px-3 py-2">
            <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary flex-shrink-0" />
            <span className="text-xs sm:text-sm font-medium text-foreground leading-tight">{label}</span>
          </div>
        ))}
        {[
          { value: '488+', label: 'Cryptocurrencies' },
          { value: '< 5 min', label: 'Avg. Swap Time' },
          { value: '0', label: 'Hidden Fees' },
        ].map(({ value, label }) => (
          <div key={label} className="text-center pt-1">
            <p className="text-xl sm:text-2xl font-space font-bold text-primary">{value}</p>
            <p className="text-xs text-muted-foreground mt-0.5 leading-tight">{label}</p>
          </div>
        ))}
      </div>
    </motion.div>
  );
}
