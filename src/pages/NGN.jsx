import { motion } from 'framer-motion';
import QuidaxActionPanel from '@/components/quidax/QuidaxActionPanel';

export default function NGN() {
  return (
    <main className="min-h-screen bg-background">
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-green-400/8 rounded-full blur-3xl" />
          <div className="absolute top-20 right-1/4 w-80 h-80 bg-accent/6 rounded-full blur-3xl" />
        </div>

        <div className="relative max-w-6xl mx-auto px-4 pt-10 pb-16">
          <div className="grid lg:grid-cols-2 gap-12 items-start">
            {/* Hero */}
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 pt-4">
              <div className="inline-flex items-center gap-2 bg-green-400/10 border border-green-400/20 rounded-full px-4 py-1.5">
                <span className="text-green-400 text-sm font-semibold">₦</span>
                <span className="text-sm font-medium text-green-400">Nigerian Naira On/Off Ramp</span>
              </div>

              <h1 className="text-4xl lg:text-5xl font-space font-bold text-foreground leading-tight">
                Buy & Sell Crypto
                <br />
                <span className="text-green-400">with NGN</span>
              </h1>

              <p className="text-lg text-muted-foreground leading-relaxed">
                Powered by Quidax — Nigeria's leading crypto exchange. Buy crypto with Naira or sell crypto directly to your Nigerian bank account.
              </p>

              <div className="grid grid-cols-2 gap-4">
                {[
                  { icon: '💰', title: 'Competitive Rates', desc: 'Live NGN market prices' },
                  { icon: '🏦', title: 'Bank Transfers', desc: 'Direct to Nigerian banks' },
                  { icon: '⚡', title: 'Fast Settlement', desc: 'Minutes, not days' },
                  { icon: '🔒', title: 'Secure', desc: 'Regulated exchange' },
                ].map(f => (
                  <div key={f.title} className="bg-secondary/50 border border-border rounded-xl p-3">
                    <p className="text-lg mb-1">{f.icon}</p>
                    <p className="text-xs font-semibold text-foreground">{f.title}</p>
                    <p className="text-[10px] text-muted-foreground">{f.desc}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                {['BTC', 'ETH', 'USDT', 'USDC', 'BNB', 'SOL', 'XRP', 'DOGE'].map(coin => (
                  <span key={coin} className="bg-secondary border border-border rounded-xl px-3 py-1 text-xs font-semibold text-muted-foreground">
                    {coin}/NGN
                  </span>
                ))}
              </div>
            </motion.div>

            {/* Panel */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="glass rounded-3xl p-6 border border-border shadow-2xl"
            >
              <QuidaxActionPanel />
            </motion.div>
          </div>
        </div>
      </section>
    </main>
  );
}