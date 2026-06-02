import { motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import LegalLayout from '@/components/legal/LegalLayout';

const sections = [
  {
    id: '1',
    title: '1. Introduction',
    content: `SwapX is committed to preventing money laundering, fraud, terrorist financing, and any other illegal use of our platform. We take our responsibility to uphold the integrity of the global financial system seriously and have implemented policies and procedures to detect and deter illicit activity.

By using SwapX, you acknowledge and agree to comply with all applicable anti-money laundering (AML) and counter-terrorist financing (CTF) laws and regulations in your jurisdiction.

This policy applies to all transactions facilitated through the SwapX platform, including cryptocurrency swaps, fiat-to-crypto purchases, and crypto-to-fiat sales.`,
  },
  {
    id: '2',
    title: '2. Non-Custodial Architecture',
    content: `SwapX operates as a strictly non-custodial technology interface and aggregation platform. At no point does SwapX hold, receive, store, or control any user funds or digital assets.

All transactions are processed through independent third-party providers: ChangeNOW executes crypto-to-crypto swaps, and TransFi executes fiat on-ramp (buy) and off-ramp (sell) services. SwapX acts solely as a routing interface and does not participate in or control the movement of funds.

Because SwapX is non-custodial, the primary AML and compliance obligations — including KYC verification, transaction screening, sanctions checking, and regulatory reporting — are carried out by the applicable Third-Party Provider. Each provider maintains its own independent AML and compliance infrastructure under their applicable regulatory framework.

SwapX applies its own layer of transaction monitoring, access controls, and risk management in addition to provider-level compliance measures.`,
  },
  {
    id: '3',
    title: '3. Prohibited Activities',
    content: `The use of SwapX for any of the following activities is strictly prohibited:

— Money laundering in any form, including placement, layering, or integration of illicit funds
— Fraud, theft, identity theft, or misrepresentation of any kind
— Terrorist financing or funding of any designated terrorist organisation or individual
— Processing of stolen, misappropriated, or otherwise illegally obtained funds
— Any activity that violates applicable local, national, or international law
— Violations of economic sanctions imposed by any government, regulatory body, or international authority — including OFAC (U.S. Treasury), the European Union, the United Nations, and equivalent bodies
— Conducting transactions on behalf of sanctioned individuals, entities, or jurisdictions
— Attempting to circumvent any compliance, screening, or monitoring measure implemented by SwapX or its Third-Party Providers

Users found engaging in any prohibited activity may be reported to the relevant authorities without prior notice.`,
  },
  {
    id: '4',
    title: '4. Transaction Monitoring',
    content: `SwapX implements technical and procedural controls to monitor transactions for signs of suspicious, high-risk, or non-compliant activity. Our monitoring may include:

— Analysis of transaction patterns, volumes, frequency, and source/destination wallet addresses
— Cross-referencing of wallet addresses against known risk databases, sanctions lists, and blockchain analytics tools
— Detection of transactions involving addresses associated with sanctioned individuals, illicit activity, or high-risk jurisdictions
— Geolocation-based access and routing controls
— Behavioral and anomaly detection on the Platform interface

SwapX reserves the right to flag, delay, or decline to facilitate any transaction that appears suspicious, involves high-risk indicators, or that may violate this policy or applicable law.`,
  },
  {
    id: '5',
    title: '5. Third-Party Provider Compliance and KYC',
    content: `All transactions facilitated through SwapX are executed by independent Third-Party Providers — ChangeNOW for crypto swaps and TransFi for fiat buy/sell services. These providers operate under their own regulatory frameworks and maintain independent AML and KYC compliance programs.

By using SwapX, you acknowledge and agree that:

— Third-Party Providers may independently require identity verification (KYC) or enhanced due diligence before processing or completing a transaction.
— KYC requirements may be triggered based on transaction size or value, assessed risk score, user jurisdiction or residency, applicable sanctions screening results, fraud detection signals, or the provider's own regulatory obligations.
— SwapX has no control over, visibility into, or responsibility for the compliance decisions, KYC requirements, or screening outcomes of Third-Party Providers.
— Transactions may be paused, delayed, refused, flagged for review, or reversed by a Third-Party Provider at any time for compliance-related reasons without prior notice to SwapX or the User.
— In some cases, a Third-Party Provider may require documentation or information directly from the User to complete a transaction. Users agree to cooperate with such requests.

SwapX is not responsible for any delays, losses, or consequences arising from a Third-Party Provider's independent compliance actions.`,
  },
  {
    id: '6',
    title: '6. Suspicious Activity and Platform Response',
    content: `SwapX reserves the right to take the following actions in response to suspected suspicious, fraudulent, high-risk, or non-compliant activity:

— Suspend or decline to facilitate a transaction at any stage
— Restrict or block access to the Platform for a User or IP range
— Request additional information or documentation from the User
— Report suspected money laundering, fraud, terrorist financing, or other illegal activity to relevant law enforcement or regulatory authorities, as required or permitted by applicable law

SwapX will cooperate fully with any lawful investigation, court order, regulatory inquiry, or law enforcement request relating to transactions conducted through the Platform.`,
  },
  {
    id: '7',
    title: '7. Sanctions Compliance',
    content: `SwapX maintains a zero-tolerance policy for transactions involving sanctioned individuals, entities, or jurisdictions. We screen transaction data against applicable sanctions lists, including those maintained by OFAC, the EU, the UN, and equivalent regulatory bodies.

Transactions involving sanctioned parties or originating from comprehensively sanctioned jurisdictions will be declined. SwapX reserves the right to update its sanctions screening procedures at any time in response to changes in applicable law or sanctions designations.

Users represent and warrant that they are not designated on any applicable sanctions list and are not transacting on behalf of any sanctioned party.`,
  },
  {
    id: '8',
    title: '8. User Responsibilities',
    content: `By using SwapX, you represent, warrant, and agree that:

— All funds you use on the Platform are legally obtained and are not derived from any criminal, fraudulent, or illegal activity
— You will comply with all applicable local, national, and international laws and regulations, including AML and CTF requirements
— You will provide accurate, truthful, and complete information when using the Platform
— You are not acting on behalf of, or for the benefit of, any sanctioned individual, entity, or jurisdiction
— You will cooperate with any identity verification, documentation, or compliance requests made by Third-Party Providers
— You will not attempt to circumvent any monitoring, screening, detection, or compliance measure implemented by SwapX or its Third-Party Providers

Failure to comply with these obligations may result in immediate suspension of access and referral to the appropriate authorities.`,
  },
  {
    id: '9',
    title: '9. Data Retention for Compliance',
    content: `For compliance and audit purposes, SwapX collects and retains certain technical data at the time of each transaction. This data may include:

— IP address of the User at the time of order creation
— User agent string (browser and device information)
— Browser language preference
— Approximate geographic location derived from IP address (country, region, city)
— Transaction metadata including currencies, amounts, wallet addresses, order IDs, and timestamps

This data is stored securely for a minimum period of five (5) years from the date of the transaction and may be disclosed to law enforcement, regulatory authorities, or legal counsel in the event of a lawful request or investigation.

For full information on how we handle your personal data, please review our Privacy Policy.`,
  },
  {
    id: '10',
    title: '10. Policy Updates',
    content: `SwapX reserves the right to update or amend this AML Policy at any time to reflect changes in applicable law, regulatory guidance, or our operational practices. Updates take effect immediately upon posting to the Platform.

We encourage all Users to review this policy periodically. Continued use of the Platform following an update constitutes acceptance of the revised policy.`,
  },
  {
    id: '11',
    title: '11. Contact Information',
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
      lastUpdated="June 2, 2026"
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