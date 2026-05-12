import { motion } from 'framer-motion';
import { ArrowLeftRight, CreditCard, Repeat } from 'lucide-react';

const PROVIDERS = [
  {
    name: 'ChangeNOW',
    tagline: 'Instant Crypto Swaps',
    desc: 'Swap between 300+ cryptocurrencies instantly. No registration, no KYC. Best rates aggregated from top exchanges.',
    icon: ArrowLeftRight,
    features: ['300+ trading pairs', 'No account needed', 'Best market rates', 'Float & fixed rates'],
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
    badge: 'Crypto-to-Crypto',
  },
  {
    name: 'Transfi',
    tagline: 'Buy & Sell with Fiat',
    desc: 'Buy crypto with your credit card, debit card, or bank transfer. Sell crypto and receive fiat directly to your account.',
    icon: CreditCard,
    features: ['Card & bank transfer', 'Buy & sell crypto', 'Global fiat support', 'Regulated & compliant'],
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
    badge: 'Fiat On/Off Ramp',
  },
];

export default function USProviders() {
  return (
    <section className="py-16 px-4 bg-secondary/10">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <h2 className="text-2xl font-space font-bold text-foreground mb-2">Powered by Industry Leaders</h2>
          <p className="text-muted-foreground">SwapX aggregates the best liquidity from trusted providers.</p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-6">
          {PROVIDERS.map(({ name, tagline, desc, icon: Icon, features, color, bg, border, badge }, i) => (
            <motion.div
              key={name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className={`glass rounded-3xl p-6 border ${border}`}
            >
              <div className="flex items-start gap-4 mb-4">
                <div className={`w-12 h-12 rounded-2xl ${bg} flex items-center justify-center flex-shrink-0`}>
                  <Icon className={`w-6 h-6 ${color}`} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-space font-bold text-lg text-foreground">{name}</h3>
                    <span className={`text-[10px] ${bg} ${color} px-2 py-0.5 rounded-full font-semibold border ${border}`}>{badge}</span>
                  </div>
                  <p className={`text-sm font-medium ${color}`}>{tagline}</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mb-4">{desc}</p>
              <ul className="space-y-1.5">
                {features.map(f => (
                  <li key={f} className="flex items-center gap-2 text-sm text-foreground">
                    <span className={`w-1.5 h-1.5 rounded-full ${color.replace('text-', 'bg-')}`} />
                    {f}
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}