import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import LegalLayout from '@/components/legal/LegalLayout';
import { detectUserCountry } from '@/lib/countryDetection';

// Fiat wording is only shown to NG + GH users.
// Every other country is Swap only, so their AML Policy never mentions buy / sell.
const sections = [
  {
    id: '1',
    title: '1. Introduction',
    content: `SwapX is committed to preventing money laundering, fraud, terrorist financing, and any other illegal use of SwapX. We work to detect and deter illicit activity and to keep crypto exchange safe and trusted.

By using SwapX, you agree to comply with all applicable anti-money laundering (AML) and counter-terrorist financing (CTF) laws and regulations where you live.

This policy applies to every cryptocurrency swap made through SwapX.`,
    contentFiat: `SwapX is committed to preventing money laundering, fraud, terrorist financing, and any other illegal use of SwapX. We work to detect and deter illicit activity and to keep crypto exchange safe and trusted.

By using SwapX, you agree to comply with all applicable anti-money laundering (AML) and counter-terrorist financing (CTF) laws and regulations where you live.

This policy applies to every cryptocurrency swap, buy, and sell made through SwapX.`,
  },
  {
    id: '2',
    title: '2. Non-Custodial by Design',
    content: `SwapX is non-custodial. We never control your wallet, private keys, or seed phrase, and your exchanged crypto is sent directly to the wallet address you provide.

Non-custodial does not mean unchecked. SwapX monitors orders, screens wallet addresses, applies location and risk controls, and may request identity verification before an order is completed. Every order is tracked by order ID from start to finish.`,
    contentFiat: `SwapX is non-custodial. We never control your wallet, private keys, or seed phrase, and your crypto is sent directly to the wallet address you provide.

Non-custodial does not mean unchecked. SwapX monitors orders, screens wallet addresses, confirms bank and mobile money account names, applies location and risk controls, and may request identity verification before an order is completed. Payments and payouts are processed through regulated banking and payment infrastructure where required, and every order is tracked by order ID from start to finish.`,
  },
  {
    id: '3',
    title: '3. Prohibited Activities',
    content: `Using SwapX for any of the following is strictly prohibited:

• Money laundering in any form, including placement, layering, or integration of illicit funds
• Fraud, theft, identity theft, or misrepresentation of any kind
• Terrorist financing or funding of any designated terrorist organisation or individual
• Moving stolen, misappropriated, or otherwise illegally obtained funds
• Any activity that breaks applicable local, national, or international law
• Breaking economic sanctions imposed by OFAC, the European Union, the United Nations, or equivalent authorities
• Transacting for or with sanctioned individuals, entities, or jurisdictions
• Trying to circumvent any compliance, screening, or monitoring measure on SwapX

Users found engaging in prohibited activity may be reported to the relevant authorities without prior notice.`,
  },
  {
    id: '4',
    title: '4. Transaction Monitoring',
    content: `SwapX monitors orders for signs of suspicious, high-risk, or non-compliant activity. Monitoring may include:

• Order patterns, volumes, frequency, and source and destination wallet addresses
• Screening wallet addresses against sanctions lists and blockchain risk data
• Detecting addresses linked to sanctioned parties, illicit activity, or high-risk jurisdictions
• Location-based access controls using approximate IP location
• Device, browser, and behaviour signals that suggest fraud or abuse

SwapX may flag, delay, or decline any order that appears suspicious, carries high-risk indicators, or may break this policy or applicable law.`,
    contentFiat: `SwapX monitors orders for signs of suspicious, high-risk, or non-compliant activity. Monitoring may include:

• Order patterns, volumes, frequency, and source and destination wallet addresses
• Screening wallet addresses against sanctions lists and blockchain risk data
• Bank and mobile money account details, account name checks, and payment references
• Detecting addresses or accounts linked to sanctioned parties, illicit activity, or high-risk jurisdictions
• Location-based access controls using approximate IP location
• Device, browser, and behaviour signals that suggest fraud or abuse

SwapX may flag, delay, or decline any order that appears suspicious, carries high-risk indicators, or may break this policy or applicable law.`,
  },
  {
    id: '5',
    title: '5. Verification and KYC',
    content: `For security and compliance, SwapX may require identity verification (KYC) or enhanced checks before an order is completed.

Verification may be triggered by order size or value, risk signals, your location, sanctions screening results, fraud signals, or legal obligations. You may be asked to confirm your identity or the source of your funds.

An order may be paused, delayed, or refused until verification is complete, or where verification cannot be completed. You agree to provide accurate information when verification is requested.`,
    contentFiat: `For security and compliance, SwapX may require identity verification (KYC) or enhanced checks before a swap, buy, or sell is completed.

Verification may be triggered by order size or value, risk signals, your location, account details, sanctions screening results, fraud signals, or legal obligations. You may be asked to confirm your identity or the source of your funds.

An order may be paused, delayed, or refused until verification is complete, or where verification cannot be completed. You agree to provide accurate information when verification is requested.`,
  },
  {
    id: '6',
    title: '6. Suspicious Activity and Our Response',
    content: `Where SwapX suspects suspicious, fraudulent, high-risk, or non-compliant activity, we may:

• Pause, delay, or decline an order at any stage
• Restrict or block access for a user, account, wallet address, or IP range
• Request additional information or documentation
• Report suspected money laundering, fraud, terrorist financing, or other illegal activity to relevant authorities, as required or permitted by law

SwapX will cooperate with lawful investigations, court orders, regulatory inquiries, and law enforcement requests relating to orders made through SwapX.`,
  },
  {
    id: '7',
    title: '7. Sanctions Compliance',
    content: `SwapX has zero tolerance for orders involving sanctioned individuals, entities, or jurisdictions. Order data is screened against applicable sanctions lists, including those maintained by OFAC, the EU, the UN, and equivalent authorities.

Orders involving sanctioned parties or comprehensively sanctioned jurisdictions will be declined. Screening procedures may be updated at any time as sanctions designations and laws change.

By using SwapX, you confirm that you are not on any applicable sanctions list and are not transacting for any sanctioned party.`,
  },
  {
    id: '8',
    title: '8. Your Responsibilities',
    content: `By using SwapX, you confirm and agree that:

• All funds you use are legally obtained and are not derived from criminal, fraudulent, or illegal activity
• You will comply with all applicable laws, including AML and CTF requirements
• Information you provide is accurate, truthful, and complete
• You are not acting for or for the benefit of any sanctioned individual, entity, or jurisdiction
• You will cooperate with identity verification and compliance requests from SwapX
• You will not try to circumvent monitoring, screening, or compliance measures on SwapX

Failure to meet these obligations may result in immediate suspension of access and referral to the appropriate authorities.`,
    contentFiat: `By using SwapX, you confirm and agree that:

• All funds you use are legally obtained and are not derived from criminal, fraudulent, or illegal activity
• You will comply with all applicable laws, including AML and CTF requirements
• Information you provide, including bank and mobile money details, is accurate, truthful, and complete
• You will only use bank and mobile money accounts you are authorised to use
• You are not acting for or for the benefit of any sanctioned individual, entity, or jurisdiction
• You will cooperate with identity verification and compliance requests from SwapX
• You will not try to circumvent monitoring, screening, or compliance measures on SwapX

Failure to meet these obligations may result in immediate suspension of access and referral to the appropriate authorities.`,
  },
  {
    id: '9',
    title: '9. Data Retention for Compliance',
    content: `For compliance and audit purposes, SwapX records technical and order data at the time of each order, which may include:

• IP address at the time of order creation
• Browser and device information and language preference
• Approximate location derived from IP address, such as country, region, and city
• Order details including coins, amounts, wallet addresses, order IDs, status, and timestamps
• Verification status where identity verification was completed

This data is stored securely for up to five (5) years from the order date and may be disclosed to law enforcement, regulatory authorities, or legal counsel where lawfully requested. See our Privacy Policy for how personal data is handled.`,
    contentFiat: `For compliance and audit purposes, SwapX records technical and order data at the time of each order, which may include:

• IP address at the time of order creation
• Browser and device information and language preference
• Approximate location derived from IP address, such as country, region, and city
• Order details including coins, local currency, amounts, wallet addresses, order IDs, status, and timestamps
• Bank and mobile money details, account names, and payment references for buys and sells
• Verification status where identity verification was completed

This data is stored securely for up to five (5) years from the order date and may be disclosed to law enforcement, regulatory authorities, or legal counsel where lawfully requested. See our Privacy Policy for how personal data is handled.`,
  },
  {
    id: '10',
    title: '10. Policy Updates',
    content: `SwapX may update this AML Policy at any time to reflect changes in law, regulatory guidance, or our practices. Updates take effect immediately when posted on SwapX.

Please review this policy periodically. Continued use of SwapX after an update means you accept the revised policy.`,
  },
  {
    id: '11',
    title: '11. Contact',
    content: `Questions about this AML Policy, or reports of suspicious activity, can be sent to:

Email: support@swapx.pro

We take all reports seriously and handle them confidentially.`,
  },
];

export default function AMLPolicy() {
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
      icon={<ShieldCheck className="w-6 h-6 text-primary" />}
      title="Anti-Money Laundering (AML) Policy"
      subtitle="SwapX is committed to preventing financial crime. This policy outlines our AML framework and your responsibilities as a user."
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
