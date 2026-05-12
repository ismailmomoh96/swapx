import { motion } from 'framer-motion';
import { Shield, Zap, Globe } from 'lucide-react';

const badges = [
  { icon: Zap, label: 'Instant Swaps' },
  { icon: Shield, label: 'Non-Custodial' },
  { icon: Globe, label: 'Global Access' },
];

export default function USHero() {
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

      <h1 className="text-4xl lg:text-5xl font-space font-bold text-foreground leading-tight">
        Buy, Sell &{' '}
        <span className="gradient-text">Swap Crypto</span>
        {' '}Instantly
      </h1>

      <p className="text-lg text-muted-foreground leading-relaxed">
        Exchange 300+ cryptocurrencies at the best rates. No sign-up, no KYC, no limits. 
        Powered by ChangeNOW and Transfi for maximum liquidity.
      </p>

      <div className="flex flex-wrap gap-3">
        {badges.map(({ icon: Icon, label }) => (
          <div key={label} className="flex items-center gap-2 bg-secondary/60 border border-border rounded-xl px-3 py-2">
            <Icon className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-foreground">{label}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-4 pt-2">
        {[
          { value: '300+', label: 'Cryptocurrencies' },
          { value: '< 5 min', label: 'Avg. Swap Time' },
          { value: '0 fees', label: 'Hidden Charges' },
        ].map(({ value, label }) => (
          <div key={label} className="text-center">
            <p className="text-2xl font-space font-bold text-primary">{value}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
          </div>
        ))}
      </div>
    </motion.div>
  );
}