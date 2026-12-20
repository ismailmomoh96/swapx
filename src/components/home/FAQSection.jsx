import { useState, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { detectUserCountry } from '@/lib/countryDetection';

// fiatOnly questions are only shown to NG + GH users.
// Every other country is Swap only, so they never see buy / sell wording.
const faqs = [
  {
    q: 'What is SwapX?',
    a: 'SwapX is a fast, non-custodial crypto exchange. Swap one cryptocurrency for another in minutes, sent directly to your own wallet. We never hold your funds, and no account is needed to swap.',
    aFiat: 'SwapX is a fast, non-custodial crypto exchange. Swap crypto in minutes, buy crypto with Naira or Cedis, or sell crypto for fast payout to your bank or mobile money. Your crypto is sent directly to your own wallet, and we never hold your funds.',
  },
  {
    q: 'How do crypto swaps work?',
    a: 'Choose the crypto you want to send and the crypto you want to receive, enter the amount and your wallet address, then send your deposit to the address shown. SwapX completes the exchange and sends your new crypto directly to your wallet. You can follow every stage with your order ID.',
  },
  {
    q: 'How do I buy crypto with Naira or Cedis?',
    fiatOnly: true,
    a: 'Choose NGN or GHS and the crypto you want to buy, enter the amount and your wallet address, then pay by bank transfer or mobile money using the details shown. Once your payment is confirmed, your crypto is sent directly to your wallet.',
  },
  {
    q: 'How do I sell crypto for Naira or Cedis?',
    fiatOnly: true,
    a: 'Choose the crypto you want to sell, enter the amount and your bank or mobile money details, and check the account name shown before you confirm. Then send the crypto to the deposit address shown. Once your deposit is confirmed on the blockchain, your payout is sent straight to your account.',
  },
  {
    q: "What's the difference between Floating and Fixed rate?",
    a: 'Floating rate means the final amount can move slightly with the market while your swap completes.\n\nFixed rate, where offered in the swap box, locks your rate when you create the order. Send the exact amount within the time window shown and your swap is completed at that locked rate.',
  },
  {
    q: 'How long does a swap take?',
    a: 'Most swaps complete within a few minutes. Timing depends on how fast your deposit confirms on its blockchain and how busy the network is. Some networks take longer than others, and your order page shows each stage live.',
  },
  {
    q: 'Do I need an account or KYC?',
    a: 'No account is needed to swap crypto. For security and compliance, identity verification may be requested for some transactions, depending on the amount, destination, or risk checks. If verification is needed, SwapX will show you the steps before you continue.',
    aFiat: 'No account is needed to swap, buy, or sell. Creating an account is optional and lets you keep your order history in one place. For security and compliance, identity verification may be requested for some transactions, depending on the amount or risk checks. If it is needed, SwapX will show you the steps before you continue.',
  },
  {
    q: 'Where is SwapX available?',
    a: 'Crypto swaps are available in most countries, including the United States. Availability can vary by location, coin, network, sanctions rules, and compliance checks. SwapX will always tell you before you send any funds if a swap cannot be completed.',
    aFiat: 'Crypto swaps are available in most countries. Buying and selling with local currency is available in Nigeria with NGN and in Ghana with GHS, and you are in a supported region for all three.',
  },
  {
    q: 'Which cryptocurrencies can I swap?',
    a: 'SwapX supports hundreds of cryptocurrencies across major networks, including Bitcoin, Ethereum, USDT, USDC, and Solana. Start typing in the swap box to see if your coin is available, and always check the network before sending.',
  },
  {
    q: 'How do I track my order?',
    a: 'Open the Track page and enter your order ID. You will see your order move through each stage in real time, from deposit received to exchange complete and crypto sent. If you created an account, your orders are also saved under My Orders.',
    aFiat: 'Open the Track page and enter your order ID. You will see your order move through each stage in real time, from deposit or payment received to exchange complete and crypto or payout sent. If you created an account, your orders are also saved under My Orders.',
  },
  {
    q: 'Is my transaction private?',
    a: 'No account or personal profile is needed to swap. SwapX records the order details, wallet addresses, and technical information such as IP address needed to process your order, prevent fraud, and meet compliance duties. Blockchain transactions themselves are publicly visible on their networks.',
  },
  {
    q: 'What if I send the wrong asset or amount?',
    a: 'Blockchain payments cannot be reversed, so always check the coin, network, and amount before sending. Sending a different coin or using the wrong network may mean your funds cannot be recovered. If you sent a different amount of the correct coin, your order may be recalculated from the amount received, or paused for review. Contact SwapX support with your order ID and transaction hash and we will help you check what can be done.',
  },
  {
    q: 'Why was my transaction delayed, flagged, or rejected?',
    a: 'Most orders complete in minutes. An order may take longer if the blockchain network is busy, your deposit needs more confirmations, or extra security and compliance checks are needed. If your order is paused or cannot be completed, SwapX will update your order status. Contact support with your order ID if you need help.',
  },
  {
    q: 'What happens if a swap fails?',
    a: 'If a swap cannot be completed, SwapX will update your order status and, where a refund is possible, arrange for funds to be returned to the sending address. Network fees may apply, and some cases need manual review. Contact support with your order ID if your order shows as failed.',
  },
  {
    q: 'Is SwapX safe to use?',
    a: 'SwapX is non-custodial, which means your crypto is sent directly to your own wallet and we never hold your funds or your private keys. Every order has live tracking, and rates are shown clearly before you confirm. Always check your wallet address carefully, and never share your private key or seed phrase with anyone, including anyone claiming to be SwapX support.',
  },
  {
    q: 'What is the minimum swap amount?',
    a: 'Minimum amounts are different for each coin and network, and SwapX shows the minimum in the swap box before you continue. Minimums exist because blockchain network fees must be covered. Sending less than the minimum may delay your order or make it impossible to complete, so always follow the amount shown.',
  },
];

export default function FAQSection() {
  const [open, setOpen] = useState(null);

  // Only NG + GH can Buy & Sell. Hide fiat questions until we know the country.
  const [country, setCountry] = useState(null);
  useEffect(() => {
    detectUserCountry()
      .then(code => setCountry((code || '').toUpperCase()))
      .catch(() => setCountry(''));
  }, []);
  const showFiat = country === 'NG' || country === 'GH';
  const visibleFaqs = showFiat ? faqs : faqs.filter(f => !f.fiatOnly);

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
          {visibleFaqs.map((faq, i) => (
            <motion.div
              key={faq.q}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
              className="glass rounded-2xl overflow-hidden border border-border hover:border-primary/30 transition-colors"
            >
              <button
                onClick={() => setOpen(open === faq.q ? null : faq.q)}
                className="w-full flex items-center justify-between px-5 py-4 text-left"
              >
                <span className="font-medium text-sm md:text-base text-foreground pr-4">{faq.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform duration-200 ${open === faq.q ? 'rotate-180' : ''}`}
                />
              </button>
              <AnimatePresence>
                {open === faq.q && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <p className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                      {showFiat && faq.aFiat ? faq.aFiat : faq.a}
                    </p>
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
