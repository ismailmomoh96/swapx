import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const faqs = [
  {
    q: 'How does SwiftSwap work?',
    a: 'SwiftSwap connects your swap request to the best available liquidity providers. You specify what you want to send and receive, we give you a deposit address, and once your funds arrive, the swap executes automatically — no middlemen, no accounts.',
  },
  {
    q: 'Is there a minimum or maximum swap amount?',
    a: 'Yes, each currency pair has dynamic minimums and maximums that depend on current market conditions. These limits are shown in real-time on the swap form before you proceed.',
  },
  {
    q: "What's the difference between Floating and Fixed rate?",
    a: 'A Floating rate means the final amount may change slightly with market conditions between when you initiate the swap and when it executes. A Fixed rate locks in the amount you see — you\'re guaranteed to receive exactly what\'s shown, regardless of market movement.',
  },
  {
    q: 'How long does a swap take?',
    a: 'Most swaps complete within 3–10 minutes, depending on network congestion and confirmation times for the currencies involved. High-throughput chains like SOL or BNB tend to be faster than BTC or ETH.',
  },
  {
    q: 'Do I need an account or KYC?',
    a: 'Absolutely not. SwiftSwap requires zero registration, no email, no identity verification. Just enter your wallet address, send the funds, and receive your swap.',
  },
  {
    q: 'Is my transaction private?',
    a: 'SwiftSwap does not store personal data or associate swaps with identities. Transactions are logged only by order ID for tracking purposes. We do not share or sell any information.',
  },
  {
    q: 'What if I send the wrong amount?',
    a: 'If you send too little, the order may fail or be returned. If you send too much, some services will return the excess. We strongly recommend using a refund address when creating your order.',
  },
  {
    q: 'What happens if a swap fails?',
    a: "In the rare event of a failed swap, your funds will be returned to the refund address you provided. This is why providing a refund address is strongly encouraged. If you didn't provide one, contact support with your order ID.",
  },
];

export default function FAQSection() {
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
          <h2 className="text-2xl md:text-3xl font-space font-bold gradient-text mb-3">
            Frequently Asked Questions
          </h2>
          <p className="text-muted-foreground">Everything you need to know about SwiftSwap.</p>
        </motion.div>

        <div className="space-y-2">
          {faqs.map((faq, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
              className="glass rounded-2xl overflow-hidden border border-border hover:border-primary/30 transition-colors"
            >
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="w-full flex items-center justify-between px-5 py-4 text-left"
              >
                <span className="font-medium text-sm md:text-base text-foreground pr-4">{faq.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform duration-200 ${open === i ? 'rotate-180' : ''}`}
                />
              </button>
              <AnimatePresence>
                {open === i && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <p className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed">{faq.a}</p>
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