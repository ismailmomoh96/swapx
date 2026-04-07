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

— Money laundering in any form, including layering, placement, or integration of illicit funds
— Fraud, theft, or misrepresentation of any kind
— Terrorist financing or funding of any designated terrorist organisation
— Processing of stolen, misappropriated, or otherwise illegally obtained funds
— Any activity that violates applicable local, national, or international law
— Violations of economic sanctions imposed by any government, regulatory body, or international authority (including OFAC, EU, UN)
— Transactions on behalf of sanctioned individuals, entities, or jurisdictions

Users found engaging in any prohibited activity may be reported to the relevant authorities without prior notice.`,
  },
  {
    id: '4',
    title: '4. Transaction Monitoring',
    content: `SwapX may monitor transactions facilitated through the platform for signs of suspicious or unusual activity. This monitoring may include, but is not limited to:

— Analysis of transaction patterns, volumes, and frequency
— Cross-referencing of wallet addresses with known risk databases and blockchain analytics tools
— Detection of transactions involving sanctioned addresses or high-risk jurisdictions

SwapX reserves the right to flag, delay, or decline to facilitate any transaction that appears suspicious or that may violate this policy.`,
  },
  {
    id: '5',
    title: '5. Third-Party Compliance',
    content: `All swap transactions facilitated through SwapX are executed by external third-party liquidity providers. These providers operate independently and maintain their own AML and KYC (Know Your Customer) compliance programs.

By using SwapX, you acknowledge that:

— Third-party providers may enforce their own AML and KYC requirements
— A provider may request identity verification or additional information before processing a transaction
— SwapX has no control over the compliance decisions or policies of third-party providers
— Transactions may be delayed, refused, or reversed by a third-party provider for compliance reasons

SwapX is not responsible for any consequences arising from a third-party provider's compliance actions.`,
  },
  {
    id: '6',
    title: '6. Suspicious Activity',
    content: `SwapX reserves the right to take the following actions in response to suspected suspicious, fraudulent, or non-compliant activity:

— Suspend or cancel a transaction at any stage
— Block or restrict access to the platform
— Request additional information or documentation from the user
— Report suspected money laundering, fraud, or other illegal activity to relevant law enforcement or regulatory authorities, as required by applicable law

SwapX will cooperate fully with any lawful investigation, court order, or regulatory inquiry relating to transactions conducted through the platform.`,
  },
  {
    id: '7',
    title: '7. User Responsibility',
    content: `By using SwapX, you represent, warrant, and agree that:

— All funds you use on the platform are legally obtained and are not derived from any illegal activity
— You will comply with all applicable local, national, and international laws and regulations, including AML and CTF requirements
— You will provide accurate, truthful, and complete information when using the platform
— You are not acting on behalf of a sanctioned individual, entity, or jurisdiction
— You will not attempt to circumvent any monitoring, detection, or compliance measures implemented by SwapX or its third-party providers

Failure to comply with these obligations may result in immediate suspension of access and referral to the appropriate authorities.`,
  },
  {
    id: '8',
    title: '8. Data Retention',
    content: `For compliance and audit purposes, SwapX collects and retains certain technical data at the time of each transaction. This data may include:

— IP address of the user at the time of order creation
— User agent string (browser and device information)
— Browser language preference
— Approximate geographic location derived from IP address (country, region, city)
— Transaction metadata (currencies, amounts, timestamps)

This data is stored securely for a minimum period of one (1) year from the date of the transaction and may be disclosed to law enforcement, regulatory authorities, or legal counsel in the event of a lawful request or investigation. For more information on how we handle your personal data, please review our Privacy Policy.`,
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