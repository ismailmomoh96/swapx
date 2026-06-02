import { motion } from 'framer-motion';
import { Shield } from 'lucide-react';
import LegalLayout from '@/components/legal/LegalLayout';

const sections = [
  {
    id: '1',
    title: '1. Introduction',
    content: `SwapX ("we", "us", "our") is committed to protecting the privacy of all Users of this Platform. This Privacy Policy describes how we collect, use, store, and share information when you access or use the SwapX Platform.

SwapX is a non-custodial aggregation platform that connects users with independent third-party providers — including ChangeNOW for crypto swap services and TransFi for fiat on-ramp and off-ramp services. This policy covers data collected and processed by SwapX directly. Third-party providers maintain their own independent privacy policies and data practices.

By using the Platform, you acknowledge that you have read and understood this Privacy Policy. If you do not agree with our practices, please discontinue use of the Platform.

This policy is intended to comply with applicable data protection laws, including the General Data Protection Regulation (GDPR) where applicable.`,
  },
  {
    id: '2',
    title: '2. Information We Collect',
    content: `We collect only the minimum information necessary to provide our services:

Email Address (Optional): If you choose to provide your email address during a transaction, we may use it to send transaction-related status updates. This is entirely voluntary.

Transaction Metadata: When you initiate a swap, buy, or sell transaction, we record metadata including currency pairs, transaction amounts, deposit and recipient wallet addresses, order IDs, transaction status, and timestamps. This data is necessary to facilitate, track, and support your transaction.

Device and Technical Information: We automatically collect technical information including your device type, browser type and version, operating system, IP address, and referring URL. This data is used for security monitoring, fraud prevention, geographic access analysis, and service improvement.

Usage Analytics: We collect anonymized data about how users interact with the Platform (e.g., pages visited, features used, session duration) to improve Platform performance and user experience.

Geolocation Data: We may derive approximate geographic location (country, region) from your IP address for the purposes of access control, provider routing, and compliance screening.

We do not directly collect names, government-issued identification, or payment card numbers. Where such information is required by a transaction (e.g., for fiat payments), it is collected and processed directly by the relevant Third-Party Provider (e.g., TransFi) under their own privacy policy.`,
  },
  {
    id: '3',
    title: '3. How We Use Your Information',
    content: `Information collected is used for the following purposes:

Transaction Processing: To facilitate, route, track, and record transactions and communicate their status to users.

Security and Fraud Prevention: To detect and prevent unauthorized access, suspicious activity, fraudulent transactions, abuse, and violations of our Terms of Service. This includes behavioral analysis, IP-based risk scoring, and transaction pattern monitoring.

Compliance Monitoring: To support our obligations under applicable AML, CTF, and sanctions laws, including detection of transactions involving sanctioned addresses or restricted jurisdictions.

Platform Improvement: To analyze usage patterns, diagnose technical issues, and enhance the reliability, performance, and functionality of the Platform.

Customer Support: To respond to inquiries, resolve disputes, and provide assistance related to your transactions.

Legal Compliance: To comply with applicable legal obligations, including regulatory requirements, court orders, and lawful requests from competent authorities.`,
  },
  {
    id: '4',
    title: '4. Legal Basis for Processing (GDPR)',
    content: `For users in the European Economic Area (EEA) or jurisdictions with similar data protection laws, we process your personal data on the following legal bases:

Consent: Where you voluntarily provide your email address, processing is based on your consent. You may withdraw consent at any time by contacting us.

Contract Performance: Processing of transaction metadata is necessary to fulfill the services you have requested through the Platform.

Legitimate Interests: We process device data, usage analytics, and security monitoring data based on our legitimate interest in maintaining Platform security, preventing fraud, and improving our services — provided such interests are not overridden by your fundamental rights.

Legal Obligation: We may process data where required by applicable law, regulation, court order, or governmental authority, including AML and sanctions compliance obligations.`,
  },
  {
    id: '5',
    title: '5. Data Sharing',
    content: `SwapX does not sell, rent, or trade your personal data to any third party.

We share limited transaction-related data with Third-Party Providers solely to the extent necessary to process your requested transaction. This includes:

— ChangeNOW: receives currency pair information, transaction amounts, and wallet addresses to execute crypto swap transactions.
— TransFi: receives wallet addresses, fiat amounts, currency preferences, and payment method details to process fiat purchase and sale transactions. TransFi independently collects and processes additional user data (including identity verification where required) under their own privacy policy.
— Compliance and Blockchain Analytics Partners: we may share wallet addresses and transaction data with blockchain analytics or compliance screening tools to support AML and sanctions screening.
— Regulatory and Law Enforcement Authorities: when required by law, valid legal process, or to comply with obligations under applicable AML, CTF, or sanctions laws.
— Technical Infrastructure Partners: service providers and infrastructure operators who process data on our behalf under appropriate data processing agreements.
— Successor Entities: in the event of a merger, acquisition, or sale of assets, subject to equivalent privacy commitments.

All third parties with whom we share data are required to maintain appropriate confidentiality and security standards.`,
  },
  {
    id: '6',
    title: '6. Cookies & Tracking Technologies',
    content: `The Platform uses cookies and similar technologies to enhance your experience and support core functionality.

Essential Cookies: Required for the Platform to function correctly, including session management and security.

Preference Cookies: Used to remember your settings, such as your selected language or theme, to provide a consistent experience across sessions.

Analytics Cookies: Used to collect anonymized data about Platform usage to improve performance and features.

You may disable non-essential cookies via your browser settings; however, this may affect the functionality of the Platform. By continuing to use the Platform, you consent to our use of cookies as described in this policy.`,
  },
  {
    id: '7',
    title: '7. Data Retention',
    content: `We retain personal data only for as long as necessary to fulfill the purposes described in this Privacy Policy, unless a longer retention period is required or permitted by law.

Transaction records, including wallet addresses, IP addresses, and transaction metadata, may be retained for up to five (5) years to comply with AML, CTF, and other regulatory requirements, to resolve disputes, and to enforce our agreements.

Security and fraud-monitoring logs may be retained for up to two (2) years.

Analytics and usage data is typically retained in anonymized or aggregated form for analytical purposes.

Upon request, we will delete or anonymize your personal data where we are not legally required to retain it, subject to technical feasibility and applicable obligations.`,
  },
  {
    id: '8',
    title: '8. Security Measures',
    content: `We implement reasonable and appropriate administrative, technical, and organizational safeguards designed to protect your information from unauthorized access, disclosure, alteration, or destruction.

These measures include encrypted data transmission (HTTPS/TLS), role-based access controls, secure storage, and regular review of our security practices.

However, no method of transmission over the Internet or method of electronic storage is 100% secure. We cannot guarantee the absolute security of your data and disclaim liability for breaches that are beyond our reasonable control.

You are responsible for maintaining the security of your own devices, wallets, and credentials.`,
  },
  {
    id: '9',
    title: '9. Your Rights',
    content: `Subject to applicable law, you may have the following rights with respect to your personal data:

Right of Access: You may request a copy of the personal data we hold about you.

Right to Rectification: You may request correction of inaccurate or incomplete data.

Right to Erasure: You may request deletion of your personal data, subject to legal retention obligations, including those arising from AML and regulatory requirements.

Right to Object: You may object to processing based on legitimate interests, including direct marketing.

Right to Restriction: You may request that we limit how we use your data in certain circumstances.

Right to Data Portability: You may request that your data be provided in a structured, machine-readable format.

To exercise any of these rights, please contact us at support@swapx.pro. We will respond to verifiable requests within a reasonable timeframe and in accordance with applicable law.`,
  },
  {
    id: '10',
    title: '10. Third-Party Services and Links',
    content: `The Platform integrates with and may link to independent third-party services, including ChangeNOW and TransFi. These services operate independently and are governed by their own privacy policies and terms of service.

SwapX is not responsible for the data collection, storage, or processing practices of any Third-Party Provider. We encourage you to review the privacy policies of ChangeNOW (changenow.io), TransFi (transfi.com), and any other third-party services you interact with in connection with your transactions.`,
  },
  {
    id: '11',
    title: '11. International Data Processing',
    content: `SwapX operates globally and your data may be processed in jurisdictions other than the one in which you reside. This includes jurisdictions in which our Third-Party Providers operate, which may have different data protection standards than your country of residence.

By using the Platform, you acknowledge and consent to the transfer and processing of your information in these jurisdictions. Where required by applicable law, we will implement appropriate transfer mechanisms — such as standard contractual clauses or equivalent safeguards — to ensure your data receives an adequate level of protection during international transfers.`,
  },
  {
    id: '12',
    title: '12. Changes to This Policy',
    content: `We reserve the right to update or modify this Privacy Policy at any time. Changes will take effect immediately upon posting to the Platform. The "Last Updated" date at the bottom of this page indicates the most recent revision.

We encourage you to review this page periodically. Your continued use of the Platform following any changes constitutes your acceptance of the revised Privacy Policy.

If you have any questions about this Privacy Policy or our data practices, please contact us at support@swapx.pro.`,
  },
];

export default function PrivacyPolicy() {
  return (
    <LegalLayout
      icon={<Shield className="w-6 h-6 text-primary" />}
      title="Privacy Policy"
      subtitle="Your privacy is important to us. This policy explains how we handle your data."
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