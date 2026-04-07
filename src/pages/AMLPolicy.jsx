import { motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import LegalLayout from '@/components/legal/LegalLayout';

const sections = [
  {
    id: '1',
    title: '1. Introduction',
    content: `SwapX is committed to preventing money laundering, fraud, terrorist financing, and any other illegal use of our platform. We take our responsibility to maintain the integrity of the financial system seriously and have implemented policies and procedures to detect and deter illicit activity.

By using SwapX, you acknowledge and agree to comply with all applicable anti-money laundering (AML) and counter-terrorist financing (CTF) laws and regulations in your jurisdiction.`,
  },
  {
    id: '2',
    title: '2. Non-Custodial Notice',
    content: `SwapX operates as a strictly non-custodial technology interface. At no point does SwapX hold, receive, store, or control any user funds or digital assets.

All cryptocurrency swaps are processed through independent third-party liquidity providers. SwapX acts solely as a routing interface and does not participate in the movement of funds. Users transact directly with third-party providers who maintain their own AML and compliance infrastructure.`,
  },
  {
    id: '3',
    title: '3. Prohibited Activities',
    content: `The use of SwapX for any of the following activities is strictly prohibited:

— Money laundering in any form
— Fraud, theft, or misrepresentation
— Terrorist financing
— Processing of stolen or illegally obtained funds
— Violations of applicable law
— Sanctions violations (OFAC, EU, UN, etc.)
— Transactions on behalf of sanctioned individuals or jurisdictions

Users found engaging in prohibited activity may be reported to relevant authorities.`,
  },
  {
    id: '4',
    title: '4. Transaction Monitoring',
    content: `SwapX may monitor transactions for suspicious or unusual activity, including:

— Transaction patterns and frequency
— Wallet address risk checks
— High-risk jurisdiction detection

SwapX reserves the right to delay, decline, or suspend suspicious transactions.`,
  },
  {
    id: '5',
    title: '5. Third-Party Compliance',
    content: `All swap transactions are executed by third-party liquidity providers. These providers maintain their own AML and KYC requirements.

SwapX does not control third-party compliance decisions. Transactions may be delayed, rejected, or frozen by providers based on their policies.`,
  },
  {
    id: '6',
    title: '6. Suspicious Activity',
    content: `SwapX reserves the right to:

— Suspend or cancel transactions
— Restrict platform access
— Request additional information
— Report suspicious activity to authorities

SwapX will cooperate with lawful investigations.`,
  },
  {
    id: '7',
    title: '7. User Responsibility',
    content: `By using SwapX you confirm:

— Funds are legally obtained
— You are not sanctioned
— You comply with AML laws
— You provide accurate information
— You are not bypassing compliance controls`,
  },
  {
    id: '8',
    title: '8. Data Retention',
    content: `SwapX collects and retains certain technical data including:

— IP address
— User agent
— Browser language
— Approximate geolocation (country, region, city)
— Transaction metadata

This data is stored securely and retained for a minimum period of one (1) year from the date of the transaction for compliance and fraud prevention purposes.

Data may be disclosed to competent authorities upon lawful request.`,
  },
  {
    id: '9',
    title: '9. Contact Information',
    content: `If you have questions, concerns, or wish to report suspicious activity related to this AML Policy, please contact us:

Email: support@swapx.pro

We take all reports seriously and will respond in a timely and confidential manner.`,
  },
];

export default function AMLPolicy() {
  return (
    <LegalLayout
      icon={<ShieldCheck className="w-6 h-6 text-primary" />}
      title="Anti-Money Laundering (AML) Policy"
      subtitle="SwapX is committed to preventing financial crime. This policy outlines our AML framework and your responsibilities as a user."
      lastUpdated="April 7, 2025"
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
            {section.content}
          </div>
        </motion.div>
      ))}
    </LegalLayout>
  );
}