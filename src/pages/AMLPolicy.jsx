import { motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import LegalLayout from '@/components/legal/LegalLayout';

const sections = [
  {
    id: '1',
    title: '1. Introduction',
    content: `SwapX ("Platform", "we", "us", "our") is committed to operating with integrity and in accordance with internationally recognized standards for anti-money laundering (AML) and counter-terrorism financing (CTF).

This Anti-Money Laundering Policy ("AML Policy") outlines the measures adopted by SwapX to prevent the Platform from being used as a vehicle for financial crime, money laundering, terrorist financing, or any other illegal activity.

By using this Platform, you agree to comply with this AML Policy in addition to our Terms of Service and Privacy Policy. If you do not agree, you must discontinue use of the Platform immediately.`,
  },
  {
    id: '2',
    title: '2. Non-Custodial Notice',
    content: `SwapX is a strictly non-custodial technology interface. The Platform does not receive, hold, store, control, or transmit any user funds or digital assets at any point during a transaction.

All cryptocurrency transactions are executed entirely by independent third-party liquidity providers. Funds flow directly from the user's wallet to the third-party provider and then to the recipient address specified by the user. SwapX has no access to or control over user funds at any stage.

As a non-custodial interface, SwapX does not function as a financial institution, money services business, or exchange operator. Nonetheless, we take our responsibility to prevent financial crime seriously and maintain this AML Policy as a matter of principle and good practice.`,
  },
  {
    id: '3',
    title: '3. Prohibited Activities',
    content: `The Platform must not be used, directly or indirectly, for any of the following prohibited activities:

— Money laundering, layering, or integration of illicit funds in any form;
— Financing of terrorism, extremist organizations, or sanctioned entities;
— Transactions on behalf of individuals, entities, or jurisdictions subject to international sanctions (including OFAC, EU, UN, and other regulatory bodies);
— Tax evasion, fraud, or financial misrepresentation;
— Structuring transactions to avoid detection or reporting thresholds;
— Processing funds derived from illegal activities, including but not limited to drug trafficking, human trafficking, cybercrime, or fraud;
— Use of the Platform by minors, incapacitated individuals, or unauthorized representatives.

Any suspected violation may result in immediate termination of access and reporting to relevant authorities.`,
  },
  {
    id: '4',
    title: '4. Transaction Monitoring',
    content: `While SwapX does not custody funds, we implement reasonable monitoring measures to identify and respond to suspicious transaction patterns.

These measures include:

Risk Indicators: We may analyze transaction metadata, including currency pairs, amounts, wallet addresses, and geographic indicators to identify anomalous or high-risk activity.

IP and Geolocation Logging: For compliance purposes, we log IP addresses and associated geolocation data at the time of order creation. This information is retained in accordance with our Privacy Policy.

Flagging and Review: Transactions or usage patterns that exhibit red flags — such as unusually high volumes, rapid sequential orders, or patterns consistent with layering — may be flagged for internal review.

We reserve the right to decline, delay, or suspend service for any transaction that raises compliance concerns, without obligation to provide a reason to the user.`,
  },
  {
    id: '5',
    title: '5. Third-Party Liquidity Providers',
    content: `All swap transactions facilitated through SwapX are executed by third-party exchange providers. These providers operate independently and maintain their own AML, KYC, and compliance frameworks.

SwapX selects liquidity providers that operate under recognized compliance standards. However, SwapX does not control and cannot guarantee the compliance practices of any third-party provider.

Users are advised that third-party providers may independently apply their own AML checks, including identity verification or transaction blocking, in accordance with their own policies and applicable law. SwapX shall not be liable for any service refusal, fund freezing, or delays resulting from a third-party provider's compliance actions.`,
  },
  {
    id: '6',
    title: '6. Suspicious Activity Handling',
    content: `If SwapX identifies or receives credible information regarding suspicious activity on the Platform, we may take one or more of the following actions:

— Temporarily or permanently suspend the relevant user's access to the Platform;
— Preserve and retain relevant transaction records and metadata;
— Report the activity to relevant financial intelligence units, law enforcement agencies, or regulatory authorities as required by applicable law;
— Cooperate fully with competent authorities in any investigation.

SwapX reserves the right to take these actions at its sole discretion, without prior notice to the user, and without liability for any resulting disruption to service.`,
  },
  {
    id: '7',
    title: '7. User Responsibilities',
    content: `By using SwapX, you represent, warrant, and agree that:

— You are the rightful owner of the funds used in any transaction, or are otherwise legally authorized to transact with those funds;
— You are not a designated person under any applicable sanctions list, and you are not transacting on behalf of any sanctioned individual or entity;
— All funds used through the Platform are derived from legitimate, lawful sources;
— You will not use the Platform in any manner that violates applicable AML, CTF, or financial crime laws in your jurisdiction;
— You accept full legal responsibility for the source and legitimacy of all funds involved in your transactions.

False representations or omissions may constitute criminal offenses under applicable law.`,
  },
  {
    id: '8',
    title: '8. Data Retention',
    content: `SwapX retains transaction metadata, IP address logs, geolocation records, and related compliance data for a minimum of five (5) years from the date of the transaction, or longer where required by applicable law or regulatory obligation.

This data is retained solely for the purposes of compliance, fraud prevention, dispute resolution, and cooperation with lawful investigations.

All data is handled in accordance with our Privacy Policy and applicable data protection regulations.`,
  },
  {
    id: '9',
    title: '9. Compliance Cooperation',
    content: `SwapX is committed to cooperating fully with competent regulatory authorities, law enforcement agencies, and financial intelligence units in connection with any lawful investigation into suspected financial crime.

Upon receipt of a valid legal order, subpoena, or official request from a competent authority, SwapX will provide all available transaction records, metadata, and related information in our possession as required by law.

Users should be aware that their transaction data may be disclosed to authorities where legally required, regardless of any expectation of privacy.`,
  },
  {
    id: '10',
    title: '10. Contact Information',
    content: `If you have questions about this AML Policy, wish to report suspected misuse of the Platform, or need to contact our compliance team for any reason, please reach out to us at:

Email: support@swapx.pro

We will make reasonable efforts to respond to all compliance-related inquiries promptly and in accordance with applicable legal obligations.

This AML Policy may be updated from time to time to reflect changes in applicable law, regulatory guidance, or Platform operations. Continued use of the Platform constitutes acceptance of the current policy.`,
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