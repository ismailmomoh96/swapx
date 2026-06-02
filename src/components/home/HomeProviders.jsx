import { motion } from 'framer-motion';
import { ExternalLink, CheckCircle2, ShieldCheck, Zap, Globe, Clock, Lock } from 'lucide-react';

const TRUST_INDICATORS = [
  { icon: Lock,         label: 'SSL Secured' },
  { icon: ShieldCheck,  label: 'Non-Custodial' },
  { icon: Zap,          label: 'Real-Time Rates' },
  { icon: Globe,        label: 'Global Access' },
  { icon: Clock,        label: '24/7 Availability' },
];

function FixedFloatLogo({ size = 40 }) {
  return (
    <div style={{ width: size, height: size }} className="rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center flex-shrink-0 overflow-hidden">
      <svg viewBox="0 0 40 40" width={size * 0.65} height={size * 0.65} fill="none">
        <circle cx="20" cy="20" r="10" stroke="hsl(186 100% 50%)" strokeWidth="3" opacity="0.9" />
        <path d="M14 20h12M20 14v12" stroke="hsl(186 100% 50%)" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    </div>
  );
}

const PROVIDER = {
  id: 'fixedfloat',
  name: 'FixedFloat',
  badge: 'Crypto-to-Crypto',
  badgeColor: 'text-primary bg-primary/10 border-primary/25',
  tagline: 'Instant Crypto Swaps',
  desc: 'Swap between 100+ cryptocurrencies instantly with deep liquidity and competitive rates. Choose between floating and fixed exchange rates.',
  features: ['100+ supported assets', 'Float & fixed rate swaps', 'Best market rates', 'Deep liquidity access'],
  accentColor: 'hsl(186 100% 50%)',
  glowColor: 'rgba(0,255,255,0.10)',
  borderColor: 'border-primary/20',
  hoverBorderColor: 'hover:border-primary/50',
  Logo: FixedFloatLogo,
};

export default function HomeProviders() {
  return (
    <section className="py-20 px-4 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 w-80 h-80 bg-primary/5 rounded-full blur-3xl -translate-y-1/2 -translate-x-1/2" />
      </div>

      <div className="relative max-w-5xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-full px-4 py-1.5 mb-4">
            <ShieldCheck className="w-3.5 h-3.5 text-primary" />
            <span className="text-xs font-semibold text-primary tracking-wide uppercase">Infrastructure Partner</span>
          </div>
          <h2 className="text-3xl font-space font-bold text-foreground mb-4">
            Powered by Industry Leaders
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            SwapX routes all swap transactions through FixedFloat — a trusted, battle-tested crypto exchange provider delivering instant swaps, real-time rates, and reliable execution.
          </p>
        </motion.div>

        {/* Provider Card — centred single card */}
        <div className="flex justify-center mb-10">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            whileHover={{ y: -4, transition: { duration: 0.2 } }}
            className={`glass rounded-3xl p-6 border ${PROVIDER.borderColor} ${PROVIDER.hoverBorderColor} transition-all duration-300 cursor-default group relative overflow-hidden w-full max-w-lg`}
          >
            <div
              className="absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
              style={{ boxShadow: `inset 0 0 40px ${PROVIDER.glowColor}, 0 0 30px ${PROVIDER.glowColor}` }}
            />

            <div className="flex items-start gap-4 mb-5 relative z-10">
              <PROVIDER.Logo size={48} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <h3 className="font-space font-bold text-xl text-foreground">{PROVIDER.name}</h3>
                  <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold border ${PROVIDER.badgeColor}`}>{PROVIDER.badge}</span>
                </div>
                <p className="text-sm font-medium text-muted-foreground">{PROVIDER.tagline}</p>
              </div>
              <ExternalLink className="w-4 h-4 text-muted-foreground/40 group-hover:text-muted-foreground transition-colors flex-shrink-0 mt-1" />
            </div>

            <p className="text-sm text-muted-foreground mb-5 leading-relaxed relative z-10">{PROVIDER.desc}</p>

            <ul className="space-y-2 relative z-10">
              {PROVIDER.features.map(f => (
                <li key={f} className="flex items-center gap-2.5 text-sm text-foreground">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-primary" />
                  {f}
                </li>
              ))}
            </ul>
          </motion.div>
        </div>

        {/* Trust Indicators */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="glass rounded-2xl border border-border px-6 py-5 mb-6"
        >
          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
            {TRUST_INDICATORS.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2">
                <Icon className="w-4 h-4 text-primary flex-shrink-0" />
                <span className="text-sm font-medium text-foreground">{label}</span>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3 }}
          className="text-center text-xs text-muted-foreground/70 max-w-2xl mx-auto leading-relaxed"
        >
          SwapX provides a unified interface while leveraging FixedFloat for swap liquidity, rate discovery, and exchange execution.
        </motion.p>
      </div>
    </section>
  );
}