import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const faqs = [
  {
    q: 'How does SwapX work?',
    a: 'SwapX lets you instantly exchange one cryptocurrency for another. Select the coins, enter your payout address, and send your deposit. Once your transaction is confirmed, SwapX processes the swap and sends the converted funds directly to your destination wallet.',
  },
  {
    q: 'Is there a minimum or maximum swap amount?',
    a: 'Yes. Each swap has a minimum amount based on network fees, liquidity, and processing costs. Sending below the minimum may cause the swap to fail. Maximum amounts depend on available liquidity and may vary by pair.',
  },
  {
    q: "What's the difference between Floating and Fixed rate?",
    a: 'Floating rate means the final amount may change slightly based on market price movements during the swap.\n\nFixed rate is locked when you create the order. As long as you send the requested amount within the time window, the swap is executed at that rate.',
  },
  {
    q: 'How long does a swap take?',
    a: 'Most swaps complete within 3-10 minutes, depending on blockchain confirmations, network congestion, and liquidity provider processing time. Some networks may take longer.',
    },
  {
    q: 'Do I need an account or KYC?',
    a: 'No. SwapX is non-custodial and does not require registration. You only provide the destination wallet address. KYC may be required in rare cases if a transaction is flagged by liquidity providers.',
  },
  {
    q: 'Is my transaction private?',
    a: 'SwapX does not require personal information. Only wallet addresses are used to process swaps. Transactions are still publicly visible on their respective blockchains.',
  },
  {
    q: 'What if I send the wrong amount?',
    a: 'If you send a different amount than expected, the swap will be recalculated based on the received amount. This may change the final payout.',
  },
  {
    q: 'Do you support all countries?',
    a: 'SwapX is available in most regions worldwide. However, due to liquidity provider restrictions and regulatory requirements, the service is not available in certain jurisdictions.\n\nThis currently includes:\n• United States\n• Sanctioned or restricted countries\n\nIf you are located in a restricted region, the swap interface will be disabled. You can still access the website, track existing orders, and contact support.\n\nWe continuously review availability and may expand supported regions in the future.',
  },
  {
    q: 'What happens if a swap fails?',
    a: 'If a swap cannot be completed, SwapX will attempt to return funds to the originating transaction address when possible. In some cases, the transaction may require manual processing.',
  },
];

export default function FAQSection() {
  const [open, setOpen] = useState(null);

  return (
    <section className="py-12 sm:py-16">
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
          <p className="text-muted-foreground">Everything you need to know about SwapX.</p>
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