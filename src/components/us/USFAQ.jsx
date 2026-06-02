import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';

const FAQS = [
  {
    q: 'What is SwapX?',
    a: 'SwapX is a non-custodial cryptocurrency aggregation platform. We connect you with trusted third-party providers to swap crypto assets, buy crypto with fiat, or sell crypto for fiat — all without ever holding your funds. No account required for crypto swaps.',
  },
  {
    q: 'How do crypto swaps work?',
    a: 'Select the asset you want to send and the asset you want to receive, enter the amount and your destination wallet address, then send your deposit to the provided address. ChangeNOW executes the exchange and sends the converted funds directly to your wallet. SwapX never touches your funds at any point.',
  },
  {
    q: 'How do fiat purchases (buy crypto) work?',
    a: 'Select your fiat currency and the crypto asset you want to buy, enter your wallet address and payment details, and complete checkout. TransFi processes your payment and delivers the purchased crypto directly to your wallet. Supported payment methods and availability vary by country.',
  },
  {
    q: 'How do fiat sales (sell crypto) work?',
    a: 'Select the crypto you want to sell and your preferred fiat payout method, provide your bank or payment details, then send the specified crypto amount to the deposit address provided by TransFi. Once confirmed, your fiat payout is sent to your nominated account. Processing times vary by payment rail and jurisdiction.',
  },
  {
    q: 'Do I need an account or KYC to use SwapX?',
    a: 'No account is required for crypto-to-crypto swaps. However, Third-Party Providers — ChangeNOW and TransFi — may independently require identity verification (KYC) depending on transaction size, your jurisdiction, risk scoring, or their own regulatory obligations. If KYC is required, the provider will prompt you directly.',
  },
  {
    q: 'Are U.S. users supported?',
    a: 'Service availability depends on the Third-Party Provider handling your transaction and their supported jurisdictions. ChangeNOW and TransFi each maintain their own regional availability based on local regulations, licensing, and compliance requirements. SwapX does not impose a blanket restriction on U.S. users — however, if a provider does not support your jurisdiction for a specific transaction type, that service will not be available to you.',
  },
  {
    q: 'Which providers power SwapX?',
    a: 'Crypto-to-crypto swaps are powered by ChangeNOW, providing access to 1,288+ digital assets with deep liquidity aggregated from top exchanges. Fiat buy and sell services are powered by TransFi, which supports card payments, bank transfers, and local payment methods across many countries globally.',
  },
  {
    q: 'How do I track my order?',
    a: 'Visit the Track page and enter your order ID. You can also track your order status in real time directly from the swap confirmation screen. For ChangeNOW swaps, tracking updates are provided as your transaction progresses through deposit confirmation, exchange, and payout stages.',
  },
  {
    q: 'What happens if I send the wrong asset or amount?',
    a: 'Blockchain transactions are irreversible. Sending an unsupported asset or the wrong amount to a deposit address may result in permanent loss of funds. Always double-check the deposit asset, network, and amount before sending. If you sent the wrong amount, the provider may recalculate the payout or issue a refund — contact the provider\'s support team immediately with your order ID.',
  },
  {
    q: 'Why was my transaction delayed, flagged, or rejected?',
    a: 'Transactions may be paused, delayed, or rejected by a Third-Party Provider for compliance-related reasons, including sanctions screening, risk scoring, jurisdiction-based restrictions, fraud detection, or KYC requirements. SwapX has no control over provider compliance decisions. If your transaction is affected, check your email (if provided) or contact support with your order ID.',
  },
  {
    q: 'Is SwapX safe to use?',
    a: 'Yes. SwapX is strictly non-custodial — we never hold, store, or control your funds at any point. All transactions are executed directly by regulated and established third-party providers. Always verify wallet addresses before sending, and never share your private keys or seed phrase with anyone.',
  },
  {
    q: 'What is the minimum swap amount?',
    a: 'Minimums vary by currency pair and are shown in the swap widget before you proceed. They are set by the liquidity provider based on network fees and liquidity conditions. Sending below the minimum may cause a transaction to fail or be returned.',
  },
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