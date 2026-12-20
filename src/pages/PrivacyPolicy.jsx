import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Shield } from 'lucide-react';
import LegalLayout from '@/components/legal/LegalLayout';
import { detectUserCountry } from '@/lib/countryDetection';

// Fiat wording is only shown to NG + GH users.
// Every other country is Swap only, so their Privacy Policy never mentions buy / sell.
const sections = [
  {
    id: '1',
    title: '1. Introduction',
    content: `SwapX ("we", "us", "our") is committed to protecting your privacy. This Privacy Policy explains what information we collect, how we use it, and the choices you have when you use SwapX.

SwapX is a non-custodial crypto exchange service. You can swap crypto without an account, and creating an account is optional if you want to keep your order history in one place.

By using SwapX, you acknowledge this Privacy Policy. If you do not agree with it, please stop using SwapX. This policy is intended to comply with applicable data protection laws, including the General Data Protection Regulation (GDPR) where it applies.`,
    contentFiat: `SwapX ("we", "us", "our") is committed to protecting your privacy. This Privacy Policy explains what information we collect, how we use it, and the choices you have when you use SwapX.

SwapX is a non-custodial crypto exchange service. You can swap, buy, and sell crypto without an account, and creating an account is optional if you want to keep your order history in one place.

By using SwapX, you acknowledge this Privacy Policy. If you do not agree with it, please stop using SwapX. This policy is intended to comply with applicable data protection laws, including the Nigeria Data Protection Act, the Ghana Data Protection Act, and the General Data Protection Regulation (GDPR) where they apply.`,
  },
  {
    id: '2',
    title: '2. Information We Collect',
    content: `We collect only the information needed to run SwapX safely:

Account information (optional): If you create an account, we store your email address and account settings. Your password is stored in encrypted form by our authentication system and is never visible to us.

Order information: When you start a swap, we record the coin pair, amounts, deposit and recipient wallet addresses, order ID, order status, and timestamps. If you provide an email address, we use it for order updates.

Verification information: If identity verification is requested for security or compliance, we process the information needed to complete that check and record your verification status.

Device and location information: We collect device type, browser, operating system, IP address, and approximate location derived from your IP address, such as country, region, and city. This is used for security, fraud prevention, service availability, and compliance checks.

Support information: If you contact support, we keep your message and the details needed to help you.

We never collect your private key or seed phrase, and SwapX will never ask for them.`,
    contentFiat: `We collect only the information needed to run SwapX safely:

Account information (optional): If you create an account, we store your email address and account settings. Your password is stored in encrypted form by our authentication system and is never visible to us.

Order information: When you start a swap, buy, or sell, we record the coins and local currency involved, amounts, wallet addresses, order ID, order status, and timestamps. If you provide an email address, we use it for order updates.

Bank and mobile money information: For a sell, we process the bank or mobile money details you enter, including account number and the account name shown for confirmation, so your payout reaches the right account. For a buy, we process your payment reference so we can match your payment to your order. We do not collect card numbers.

Verification information: If identity verification is requested for security or compliance, we process the information needed to complete that check and record your verification status.

Device and location information: We collect device type, browser, operating system, IP address, and approximate location derived from your IP address, such as country, region, and city. This is used for security, fraud prevention, service availability, and compliance checks.

Support information: If you contact support, we keep your message and the details needed to help you.

We never collect your private key or seed phrase, and SwapX will never ask for them.`,
  },
  {
    id: '3',
    title: '3. How We Use Your Information',
    content: `We use your information to:

• Process, track, and complete your orders and show live order status
• Send order updates and account emails where you have provided an email address
• Keep your account secure and show your order history and verification status
• Detect and prevent fraud, abuse, unauthorized access, and breaches of our Terms
• Meet anti-money laundering (AML), counter-terrorism financing (CTF), sanctions, and other legal obligations
• Respond to support requests and resolve order issues
• Understand how SwapX is used so we can fix problems and improve reliability
• Comply with lawful requests from competent authorities`,
    contentFiat: `We use your information to:

• Process, track, and complete your swaps, buys, and sells and show live order status
• Confirm bank and mobile money account names and send payouts to the right account
• Send order updates and account emails where you have provided an email address
• Keep your account secure and show your order history and verification status
• Detect and prevent fraud, abuse, unauthorized access, and breaches of our Terms
• Meet anti-money laundering (AML), counter-terrorism financing (CTF), sanctions, and other legal obligations
• Respond to support requests and resolve order issues
• Understand how SwapX is used so we can fix problems and improve reliability
• Comply with lawful requests from competent authorities`,
  },
  {
    id: '4',
    title: '4. Legal Basis for Processing',
    content: `Where data protection law requires a legal basis, we rely on:

Contract: Order and account information is processed to provide the service you requested.

Consent: Where you voluntarily provide an email address for updates, you may withdraw that consent at any time by contacting us.

Legitimate interests: Security monitoring, fraud prevention, and service improvement, balanced against your rights.

Legal obligation: Processing required by AML, sanctions, tax, or other applicable law, or by a lawful order from a competent authority.`,
  },
  {
    id: '5',
    title: '5. How Information Is Shared',
    content: `SwapX does not sell, rent, or trade your personal data.

Information is shared only where needed to run SwapX, for example with the hosting, database, authentication, and email infrastructure that keeps SwapX online and delivers order updates; identity verification and blockchain compliance tools that help us complete security and sanctions checks; and competent authorities where the law requires it.

Only the minimum information needed for each purpose is shared, and it must be protected with appropriate confidentiality and security standards. If SwapX is ever merged, acquired, or sold, your information may transfer to the new operator under equivalent privacy commitments.`,
    contentFiat: `SwapX does not sell, rent, or trade your personal data.

Information is shared only where needed to run SwapX, for example with the hosting, database, authentication, and email infrastructure that keeps SwapX online and delivers order updates; banking, mobile money, and payment infrastructure that confirms account names, matches buy payments, and sends sell payouts; identity verification and blockchain compliance tools that help us complete security and sanctions checks; and competent authorities where the law requires it.

Only the minimum information needed for each purpose is shared, and it must be protected with appropriate confidentiality and security standards. If SwapX is ever merged, acquired, or sold, your information may transfer to the new operator under equivalent privacy commitments.`,
  },
  {
    id: '6',
    title: '6. Cookies and Local Storage',
    content: `SwapX uses cookies and local storage to keep the site working and remember your choices.

Essential storage keeps you signed in, protects your session, and supports security checks. Preference storage remembers settings such as language and theme. We may also use privacy-respecting usage measurement to understand which pages are used and where errors occur.

You can block or clear cookies and local storage in your browser settings. Doing so may sign you out and reset your preferences, and some parts of SwapX may not work correctly.`,
  },
  {
    id: '7',
    title: '7. Data Retention',
    content: `We keep personal data only for as long as needed for the purposes in this policy, unless the law requires or permits longer.

Order records, including wallet addresses, IP addresses, and order details, may be kept for up to five (5) years for AML, sanctions, dispute, and legal reasons. Security and fraud-prevention logs may be kept for up to two (2) years. Account information is kept while your account is active.

Where we are not legally required to keep your data, you may ask us to delete or anonymize it, subject to technical feasibility.`,
    contentFiat: `We keep personal data only for as long as needed for the purposes in this policy, unless the law requires or permits longer.

Order records, including wallet addresses, bank and mobile money details, IP addresses, and order details, may be kept for up to five (5) years for AML, sanctions, dispute, and legal reasons. Security and fraud-prevention logs may be kept for up to two (2) years. Account information is kept while your account is active.

Where we are not legally required to keep your data, you may ask us to delete or anonymize it, subject to technical feasibility.`,
  },
  {
    id: '8',
    title: '8. Security',
    content: `We use reasonable administrative, technical, and organizational safeguards to protect your information, including encrypted transmission (HTTPS/TLS), access controls, and secure storage. Access to order and account data is limited to what is needed to operate and support SwapX.

No internet transmission or storage method is 100% secure, so we cannot guarantee absolute security. You are responsible for protecting your own devices, wallet, password, private key, and seed phrase.`,
  },
  {
    id: '9',
    title: '9. Your Rights',
    content: `Subject to applicable law, you may have the right to:

• Access a copy of the personal data we hold about you
• Correct inaccurate or incomplete data
• Ask for deletion of your data, subject to legal retention duties such as AML rules
• Object to processing based on legitimate interests
• Ask us to restrict how we use your data in certain circumstances
• Receive your data in a structured, machine-readable format

To exercise any of these rights, contact support@swapx.pro. We will respond to verifiable requests within a reasonable time and in line with applicable law.`,
  },
  {
    id: '10',
    title: '10. External Links',
    content: `SwapX may link to external websites, such as blockchain explorers that show your transaction on-chain. Those websites are operated independently and have their own privacy policies.

SwapX is not responsible for the privacy practices of external websites. Please review their policies before providing them with personal information.`,
  },
  {
    id: '11',
    title: '11. International Processing',
    content: `SwapX is available globally, and the infrastructure that runs SwapX may process data in countries other than your own. Those countries may have different data protection standards.

Where the law requires it, appropriate safeguards are used so your data receives an adequate level of protection during international processing.`,
  },
  {
    id: '12',
    title: '12. Changes to This Policy',
    content: `We may update this Privacy Policy at any time. Changes take effect when posted on SwapX, and the "Last Updated" date on this page shows the most recent revision.

Your continued use of SwapX after a change means you accept the updated policy. Questions about this policy or your data can be sent to support@swapx.pro.`,
  },
];

export default function PrivacyPolicy() {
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
      icon={<Shield className="w-6 h-6 text-primary" />}
      title="Privacy Policy"
      subtitle="Your privacy is important to us. This policy explains how we handle your data."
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
