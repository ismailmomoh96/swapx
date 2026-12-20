import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { detectUserCountry } from '@/lib/countryDetection';

// fiatOnly questions are only shown to NG + GH users.
// Every other country is Swap only, so they never see buy / sell wording.
const FAQS = [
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
    q: 'Do I need an account or KYC to use SwapX?',
    a: 'No account is needed to swap crypto. For security and compliance, identity verification may be requested for some transactions, depending on the amount, destination, or risk checks. If verification is needed, SwapX will show you the steps before you continue.',
    aFiat: 'No account is needed to swap, buy, or sell. Creating an account is optional and lets you keep your order history in one place. For security and compliance, identity verification may be requested for some transactions, depending on the amount or risk checks. If it is needed, SwapX will show you the steps before you continue.',
  },
  {
    q: 'Where is SwapX available?',
    a: 'Crypto swaps are available in most countries. Availability can vary by location and by the crypto pair you choose, and SwapX will always tell you before you send any funds if a swap cannot be completed.',
    aFiat: 'Crypto swaps are available in most countries. Buying and selling with local currency is available in Nigeria with NGN and in Ghana with GHS, and you are in a supported region for all three.',
  },
  {
    q: 'Which cryptocurrencies can I swap?',
    a: 'SwapX supports hundreds of cryptocurrencies across major networks, including Bitcoin, Ethereum, USDT, USDC, and Solana. Start typing in the swap box to see if your coin is available, and always check the network before sending.',
  },
  {
    q: 'How do I track my order?',
    a: 'Open the Track page and enter your order ID. You will see your order move through each stage in real time, from deposit received to exchange complete and payout sent. If you created an account, your orders are also saved under My Orders.',
  },
  {
    q: 'What happens if I send the wrong asset or amount?',
    a: 'Blockchain payments cannot be reversed, so always check the coin, network, and amount before sending. Sending a different coin or using the wrong network may mean your funds cannot be recovered. If you sent a different amount of the correct coin, contact SwapX support immediately with your order ID and transaction hash, and we will help you check what can be done.',
  },
  {
    q: 'Why was my transaction delayed, flagged, or rejected?',
    a: 'Most orders complete in minutes. An order may take longer if the blockchain network is busy, your deposit needs more confirmations, or extra security and compliance checks are needed. If your order is paused or cannot be completed, SwapX will update your order status. Contact support with your order ID if you need help.',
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

export default function USFAQ() {
  const [open, setOpen] = useState(null);

  // Only NG + GH can Buy & Sell. Hide fiat questions until we know the country.
  const [country, setCountry] = useState(null);
  useEffect(() => {
    detectUserCountry()
      .then(code => setCountry((code || '').toUpperCase()))
      .catch(() => setCountry(''));
  }, []);
  const showFiat = country === 'NG' || country === 'GH';
  const visibleFaqs = showFiat ? FAQS : FAQS.filter(f => !f.fiatOnly);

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
          {visibleFaqs.map((faq, i) => (
            <motion.div
              key={faq.q}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
              className="glass rounded-2xl border border-border overflow-hidden"
            >
              <button
                onClick={() => setOpen(open === faq.q ? null : faq.q)}
                className="w-full flex items-center justify-between p-4 text-left gap-4 hover:bg-secondary/30 transition-colors"
              >
                <span className="font-medium text-sm text-foreground">{faq.q}</span>
                <ChevronDown className={`w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform duration-200 ${open === faq.q ? 'rotate-180' : ''}`} />
              </button>
              <AnimatePresence>
                {open === faq.q && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <p className="px-4 pb-4 text-sm text-muted-foreground leading-relaxed">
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
