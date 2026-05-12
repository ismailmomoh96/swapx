import { motion } from 'framer-motion';
import { ShieldCheck, Zap, Lock, Globe, Star, Clock } from 'lucide-react';

const ITEMS = [
  { icon: ShieldCheck, label: 'Non-Custodial', desc: 'You control your keys' },
  { icon: Zap, label: 'Instant Swaps', desc: 'Avg. under 5 minutes' },
  { icon: Lock, label: 'No KYC', desc: 'No account required' },
  { icon: Globe, label: '300+ Coins', desc: 'All major blockchains' },
  { icon: Star, label: 'Best Rates', desc: 'Aggregated liquidity' },
  { icon: Clock, label: '24/7 Live', desc: 'Always available' },
];

export default function USTrustBar() {
  return (
    <section className="py-12 px-4 border-y border-border bg-secondary/20">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6"
        >
          {ITEMS.map(({ icon: Icon, label, desc }) => (
            <div key={label} className="flex flex-col items-center text-center gap-2">
              <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center">
                <Icon className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">{label}</p>
                <p className="text-xs text-muted-foreground">{desc}</p>
              </div>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}