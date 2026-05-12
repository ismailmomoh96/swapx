import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';

const FAQS = [
  { q: 'Do I need to create an account to swap crypto?', a: 'No. SwapX is fully non-custodial. You only need a wallet address — no sign-up or KYC required for crypto swaps.' },
  { q: 'How long does a swap take?', a: 'Most swaps complete in under 5 minutes. Speed depends on network congestion and the blockchains involved.' },
  { q: 'What is the difference between floating and fixed rates?', a: 'Floating rates change with market conditions and usually offer lower fees. Fixed rates lock in the exchange rate at the time of order, guaranteeing your final amount.' },
  { q: 'Which providers power SwapX?', a: 'Crypto swaps are powered by ChangeNOW (300+ coins). Buying and selling with fiat is powered by Transfi, which supports card and bank transfers globally.' },
  { q: 'Is SwapX safe to use?', a: 'Yes. SwapX is non-custodial — we never hold your funds. Orders are processed directly through our trusted providers. Always verify wallet addresses before sending.' },
  { q: 'What is the minimum swap amount?', a: 'Minimums vary by currency pair and are displayed in the swap widget. Typically, minimums are very low to support small transactions.' },
];

export default function USFAQ() {
  const [open, setOpen] = useState(null);

  return (
    <section className="py-16 px-4">
      <div className="max-w-3xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-10"
        >
          <h2 className="text-2xl font-space font-bold text-foreground mb-2">Frequently Asked Questions</h2>
          <p className="text-muted-foreground">Everything you need to know about SwapX.</p>
        </motion.div>

        <div className="space-y-3">
          {FAQS.map((faq, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
              className="glass rounded-2xl border border-border overflow-hidden"
            >
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="w-full flex items-center justify-between p-4 text-left gap-4 hover:bg-secondary/30 transition-colors"
              >
                <span className="font-medium text-sm text-foreground">{faq.q}</span>
                <ChevronDown className={`w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform duration-200 ${open === i ? 'rotate-180' : ''}`} />
              </button>
              <AnimatePresence>
                {open === i && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <p className="px-4 pb-4 text-sm text-muted-foreground leading-relaxed">{faq.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}