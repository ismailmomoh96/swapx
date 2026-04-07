import { ShieldCheck, UserX, Zap, Lock } from 'lucide-react';
import { motion } from 'framer-motion';

const badges = [
  {
    icon: ShieldCheck,
    title: 'Non-Custodial',
    desc: 'We never hold your funds. Swaps execute directly on-chain.',
    color: 'text-primary',
    bg: 'bg-primary/10',
  },
  {
    icon: UserX,
    title: 'No Registration',
    desc: 'Swap instantly without an account. Create an account to track your orders and history.',
    color: 'text-accent',
    bg: 'bg-accent/10',
  },
  {
    icon: Zap,
    title: 'Lightning Fast',
    desc: 'Orders typically execute within 3–10 minutes.',
    color: 'text-yellow-400',
    bg: 'bg-yellow-400/10',
  },
  {
    icon: Lock,
    title: 'Private & Secure',
    desc: 'SwapX does not require registration. Limited technical data may be logged for security, compliance, and fraud prevention.',
    color: 'text-green-400',
    bg: 'bg-green-400/10',
  },
];

export default function TrustBadges() {
  return (
    <section className="py-16 px-4">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-10"
        >
          <h2 className="text-2xl md:text-3xl font-space font-bold gradient-text mb-3">
            Built for Trust
          </h2>
          <p className="text-muted-foreground">
            SwapX operates on principles of transparency and security.
          </p>
        </motion.div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {badges.map((badge, i) => (
            <motion.div
              key={badge.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="glass rounded-2xl p-5 flex flex-col items-center text-center gap-3 hover:border-primary/30 transition-all duration-300 group"
            >
              <div className={`w-10 h-10 rounded-xl ${badge.bg} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                <badge.icon className={`w-5 h-5 ${badge.color}`} />
              </div>
              <div>
                <p className="font-space font-semibold text-sm text-foreground">{badge.title}</p>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{badge.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}