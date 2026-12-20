import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FileText } from 'lucide-react';
import LegalLayout from '@/components/legal/LegalLayout';
import { detectUserCountry } from '@/lib/countryDetection';

// Fiat wording is only shown to NG + GH users.
// Every other country is Swap only, so their Terms never mention buy / sell.
const sections = [
  {
    id: '1',
    title: '1. Introduction',
    content: `Welcome to SwapX ("SwapX", "we", "us", or "our"). By accessing or using SwapX, you ("User") agree to be bound by these Terms of Service ("Terms"). Please read them carefully before proceeding.

SwapX is a non-custodial crypto exchange service. Through SwapX you can swap one cryptocurrency for another, sent directly to your own wallet. SwapX does not hold your funds, does not provide financial advice, and nothing on SwapX should be taken as financial, investment, tax, or legal advice.

If you do not agree to these Terms, you must immediately stop using SwapX.`,
    contentFiat: `Welcome to SwapX ("SwapX", "we", "us", or "our"). By accessing or using SwapX, you ("User") agree to be bound by these Terms of Service ("Terms"). Please read them carefully before proceeding.

SwapX is a non-custodial crypto exchange service. Through SwapX you can swap one cryptocurrency for another, buy crypto with Naira or Cedis, or sell crypto for payout to your bank or mobile money. Your crypto is sent directly to your own wallet, and SwapX does not hold your funds. SwapX does not provide financial advice, and nothing on SwapX should be taken as financial, investment, tax, or legal advice.

If you do not agree to these Terms, you must immediately stop using SwapX.`,
  },
  {
    id: '2',
    title: '2. Definitions',
    content: `For the purposes of these Terms:

"SwapX" means the SwapX website, interface, and all associated services operated by us.

"User" means any individual or entity who accesses or uses SwapX.

"Order" means any cryptocurrency swap request you start on SwapX, including the wallet addresses and amounts you enter.

"Digital Assets" means cryptocurrencies, tokens, and other blockchain-based assets supported on SwapX.`,
    contentFiat: `For the purposes of these Terms:

"SwapX" means the SwapX website, interface, and all associated services operated by us.

"User" means any individual or entity who accesses or uses SwapX.

"Order" means any cryptocurrency swap, buy, or sell request you start on SwapX, including the wallet addresses, payment details, and amounts you enter.

"Digital Assets" means cryptocurrencies, tokens, and other blockchain-based assets supported on SwapX.

"Local Currency" means Nigerian Naira (NGN) in Nigeria and Ghanaian Cedi (GHS) in Ghana, used when you buy or sell crypto on SwapX.`,
  },
  {
    id: '3',
    title: '3. The SwapX Service',
    content: `SwapX lets you exchange one cryptocurrency for another in minutes. You choose the crypto you send and the crypto you receive, enter your wallet address, and send your deposit to the address shown. SwapX completes the exchange and sends your new crypto directly to your wallet.

SwapX is non-custodial. We do not hold order books, custody funds, or control your wallet at any stage. Rates, limits, supported coins, and processing times can change with market and network conditions, and SwapX will always show the rate and minimum before you confirm.

An order can be paused, delayed, or refused where security, compliance, sanctions, or network conditions require it. SwapX will update your order status so you can follow what is happening.`,
    contentFiat: `SwapX lets you swap one cryptocurrency for another, buy crypto with Naira or Cedis, and sell crypto for payout to your bank or mobile money, all in one place.

For a swap, you send your deposit to the address shown and SwapX sends your new crypto directly to your wallet. For a buy, you pay by bank transfer or mobile money and your crypto is sent to your wallet once payment is confirmed. For a sell, you send crypto to the deposit address shown and your payout is sent to your account once your deposit is confirmed on the blockchain.

SwapX is non-custodial and does not control your wallet at any stage. Rates, limits, supported coins, and processing times can change with market and network conditions, and SwapX will always show the rate before you confirm. An order can be paused, delayed, or refused where security, compliance, sanctions, or network conditions require it, and SwapX will update your order status so you can follow what is happening.`,
  },
  {
    id: '4',
    title: '4. Non-Custodial Service',
    content: `SwapX is strictly non-custodial. At no point do we receive, store, hold, control, or have access to your funds, private keys, or seed phrase.

Your deposit is sent to the deposit address shown for your order, and your exchanged crypto is sent directly to the wallet address you provide. You are solely responsible for the security of your own wallet, private keys, and seed phrase. SwapX will never ask for your private key, seed phrase, or password.`,
    contentFiat: `SwapX is strictly non-custodial. At no point do we control your wallet, private keys, or seed phrase.

For swaps and sells, your crypto is sent to the deposit address shown for your order. For buys, your crypto is sent directly to the wallet address you provide once your payment is confirmed. For sells, your payout is sent to the bank or mobile money account you provide once your deposit is confirmed.

You are solely responsible for the security of your own wallet, private keys, and seed phrase. SwapX will never ask for your private key, seed phrase, or password.`,
  },
  {
    id: '5',
    title: '5. Eligibility and Your Responsibilities',
    content: `By using SwapX, you confirm and agree to the following:

Eligibility: You are at least 18 years of age, or of the age of majority in your jurisdiction, and have full legal capacity to agree to these Terms.

Jurisdiction: You are responsible for checking that using SwapX and swapping crypto is permitted where you live. Availability can vary by location, coin, and network.

Accuracy: You are solely responsible for the accuracy of every wallet address, network, and amount you enter. Funds sent to an incorrect or incompatible address may be permanently lost.

Irreversibility: Blockchain transactions are irreversible. Once you send your deposit, the transaction cannot be cancelled, reversed, or amended by SwapX.

Legal compliance: Your use of SwapX must comply with all applicable laws, including anti-money laundering (AML) and counter-terrorism financing (CTF) laws. You are responsible for your own taxes.`,
    contentFiat: `By using SwapX, you confirm and agree to the following:

Eligibility: You are at least 18 years of age, or of the age of majority in your jurisdiction, and have full legal capacity to agree to these Terms.

Jurisdiction: You are responsible for checking that using SwapX is permitted where you live. Buying and selling with local currency is available in Nigeria with NGN and in Ghana with GHS. Availability can also vary by coin, network, and payment method.

Accuracy: You are solely responsible for the accuracy of every wallet address, network, amount, and bank or mobile money detail you enter. Always check the account name shown before you confirm a sell. Funds sent to an incorrect or incompatible address or account may be permanently lost.

Irreversibility: Blockchain transactions are irreversible. Once you send your deposit, the transaction cannot be cancelled, reversed, or amended by SwapX.

Legal compliance: Your use of SwapX must comply with all applicable laws, including anti-money laundering (AML) and counter-terrorism financing (CTF) laws. You are responsible for your own taxes.`,
  },
  {
    id: '6',
    title: '6. Rates, Fees and Execution',
    content: `Rates on SwapX are live and can change at any time with market conditions. The rate shown before you confirm includes our service fee where one applies, so there are no hidden charges added after.

The final amount you receive can differ from an early estimate because of market movement between quote and execution, blockchain network fees, or the exact amount you deposit. Minimum and maximum amounts are shown in the swap box, and sending less than the minimum may delay your order or make it impossible to complete.

SwapX does not guarantee that any rate will remain available, or that every order can be completed. If an order cannot be completed, your order status will be updated.`,
    contentFiat: `Rates on SwapX are live and can change at any time with market conditions. The rate shown before you confirm includes our service fee where one applies, so there are no hidden charges added after.

For swaps and sells, the final amount can differ from an early estimate because of market movement between quote and execution, blockchain network fees, or the exact amount you deposit. For buys and sells, bank or mobile money charges outside SwapX, if any, are set by your own bank or mobile money service.

Minimum and maximum amounts are shown before you confirm. Sending less than the minimum may delay your order or make it impossible to complete. SwapX does not guarantee that any rate will remain available, or that every order can be completed. If an order cannot be completed, your order status will be updated.`,
  },
  {
    id: '7',
    title: '7. Verification and Compliance',
    content: `For security and compliance, SwapX may ask you to verify your identity, confirm the source of your funds, or provide other information before an order is completed.

Verification may be required based on order size, destination, risk checks, sanctions rules, or legal obligations. An order may be paused, delayed, or refused until verification is complete, or where verification cannot be completed.

You agree to provide accurate information when verification is requested. Providing false information may result in your order being refused and your access to SwapX being suspended.`,
    contentFiat: `For security and compliance, SwapX may ask you to verify your identity, confirm the source of your funds, or provide other information before an order is completed. This can apply to swaps, buys, and sells.

Verification may be required based on order size, destination, account details, risk checks, sanctions rules, or legal obligations. An order may be paused, delayed, or refused until verification is complete, or where verification cannot be completed.

You agree to provide accurate information when verification is requested. Providing false information may result in your order being refused and your access to SwapX being suspended.`,
  },
  {
    id: '8',
    title: '8. No Warranty',
    content: `SWAPX IS PROVIDED ON AN "AS IS" AND "AS AVAILABLE" BASIS WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS, IMPLIED, STATUTORY, OR OTHERWISE.

To the fullest extent permitted by law, SwapX disclaims all warranties, including implied warranties of merchantability, fitness for a particular purpose, non-infringement, and uninterrupted or error-free service.

We make no promise about:
• The accuracy or completeness of any information on SwapX
• Uninterrupted availability of SwapX
• The speed or success of any order, which can depend on blockchain network conditions
• The value or suitability of any Digital Asset`,
  },
  {
    id: '9',
    title: '9. Limitation of Liability',
    content: `TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, SWAPX AND ITS OFFICERS, DIRECTORS, EMPLOYEES, AGENTS, AND AFFILIATES SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, PUNITIVE, OR EXEMPLARY DAMAGES.

Without limiting the above, SwapX is not liable for:
• Loss of funds from an incorrect, incompatible, or inactive wallet address or network you provided
• Delays, failures, or errors in blockchain network processing
• Losses from market volatility or rate movement
• Orders paused, delayed, or refused for security or compliance reasons
• Unauthorized access to your account or wallet caused by your own negligence
• Technical failures or cyberattacks beyond our reasonable control

Where limits on liability are not permitted, our liability is limited to the greatest extent permitted by law.`,
    contentFiat: `TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, SWAPX AND ITS OFFICERS, DIRECTORS, EMPLOYEES, AGENTS, AND AFFILIATES SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, PUNITIVE, OR EXEMPLARY DAMAGES.

Without limiting the above, SwapX is not liable for:
• Loss of funds from an incorrect, incompatible, or inactive wallet address, network, bank account, or mobile money account you provided
• Delays, failures, or errors in blockchain network, bank, or mobile money processing
• Losses from market volatility or rate movement
• Orders paused, delayed, or refused for security or compliance reasons
• Unauthorized access to your account or wallet caused by your own negligence
• Technical failures or cyberattacks beyond our reasonable control

Where limits on liability are not permitted, our liability is limited to the greatest extent permitted by law.`,
  },
  {
    id: '10',
    title: '10. Service Infrastructure',
    content: `SwapX runs on blockchain networks and security and compliance infrastructure that keeps orders fast, tracked, and protected. Network congestion, maintenance, or outages outside SwapX can affect processing times and availability.

SwapX works to keep the service available and accurate, but does not guarantee uninterrupted access. Your order ID and live order tracking remain your record of every order from start to finish.`,
    contentFiat: `SwapX runs on blockchain networks, banking and mobile money rails, and security and compliance infrastructure that keeps orders fast, tracked, and protected. Payments and payouts are processed through regulated banking and payment infrastructure where required.

Network congestion, bank or mobile money delays, maintenance, or outages outside SwapX can affect processing times and availability. SwapX works to keep the service available and accurate, but does not guarantee uninterrupted access. Your order ID and live order tracking remain your record of every order from start to finish.`,
  },
  {
    id: '11',
    title: '11. Prohibited Use',
    content: `You agree not to use SwapX for any of the following:

• Any illegal activity, including fraud, money laundering, terrorist financing, or tax evasion
• Circumventing applicable laws or regulations in any jurisdiction
• Interfering with or disrupting the integrity or performance of SwapX
• Attempting to gain unauthorized access to SwapX systems or data
• Transacting for or with sanctioned individuals, entities, or jurisdictions designated by OFAC, the EU, the UN, or any other competent authority
• Using automated bots or scrapers to interact with SwapX without prior written consent
• Any activity that could harm the reputation, operations, or interests of SwapX

Breaking these rules may result in immediate suspension of access and may be reported to relevant authorities.`,
  },
  {
    id: '12',
    title: '12. Suspension or Termination',
    content: `SwapX may suspend, restrict, or permanently terminate your access at any time, with or without notice, including where:

• We suspect a breach of these Terms
• We detect suspicious or fraudulent activity
• We must comply with a legal obligation or an order from a competent authority
• It is needed to protect SwapX or other Users

Suspension or termination does not create any liability from SwapX to you.`,
  },
  {
    id: '13',
    title: '13. Indemnification',
    content: `You agree to defend, indemnify, and hold harmless SwapX, its affiliates, officers, directors, employees, contractors, and agents from and against any claims, damages, obligations, losses, liabilities, costs, and expenses (including reasonable legal fees) arising from:

• Your use of or access to SwapX
• Your breach of these Terms
• Your breach of the rights of any other person, including intellectual property or privacy rights
• Claims related to your orders or conduct

This obligation survives the end of these Terms.`,
  },
  {
    id: '14',
    title: '14. Governing Law',
    content: `These Terms are governed by and construed in accordance with applicable laws and regulations. Where local law applies, the parties agree to submit to the jurisdiction of the competent courts in the applicable territory.

Nothing in these Terms prevents SwapX from seeking injunctive or other equitable relief in any jurisdiction where necessary to protect its interests.`,
  },
  {
    id: '15',
    title: '15. Availability by Location',
    content: `Crypto swaps on SwapX are available in most countries. Availability can vary by location, coin, network, sanctions rules, and compliance checks, and SwapX will tell you before you send any funds if a swap cannot be completed.

You are responsible for checking that using SwapX is lawful where you live. Access to the SwapX website does not guarantee that every coin or network is available in your location.`,
    contentFiat: `Crypto swaps on SwapX are available in most countries. Buying and selling with local currency is available in Nigeria with NGN and in Ghana with GHS.

Availability can vary by location, coin, network, payment method, sanctions rules, and compliance checks. You are responsible for checking that using SwapX is lawful where you live, and access to the SwapX website does not guarantee that every service is available in every location.`,
  },
  {
    id: '16',
    title: '16. Updates to Terms',
    content: `SwapX may modify, update, or replace these Terms at any time. Changes take effect immediately when posted on SwapX, and the "Last Updated" date on this page will show the most recent revision.

Your continued use of SwapX after any change means you accept the updated Terms. If you do not agree to the updated Terms, you must stop using SwapX.`,
  },
];

export default function TermsOfService() {
  // Only NG + GH can Buy & Sell. Hide fiat wording until we know the country.
  const [country, setCountry] = useState(null);
  useEffect(() => {
    detectUserCountry()
      .then(code => setCountry((code || '').toUpperCase()))
      .catch(() => setCountry(''));
  }, []);
  const showFiat = country === 'NG' || country === 'GH';

  return (
    <LegalLayout
      icon={<FileText className="w-6 h-6 text-primary" />}
      title="Terms of Service"
      subtitle="Please read these terms carefully before using SwapX."
      lastUpdated="December 18, 2026"
    >
      {sections.map((section, i) => (
        <motion.div
          key={section.id}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.04 }}
          className="mb-8"
        >
          <h2 className="text-lg font-space font-semibold text-foreground mb-3 pb-2 border-b border-border">
            {section.title}
          </h2>
          <div className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
            {showFiat && section.contentFiat ? section.contentFiat : section.content}
          </div>
        </motion.div>
      ))}
    </LegalLayout>
  );
}
