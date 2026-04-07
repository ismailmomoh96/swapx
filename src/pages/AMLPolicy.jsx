import { motion } from 'framer-motion';
import { Shield } from 'lucide-react';
import LegalLayout from '@/components/legal/LegalLayout';

const sections = [
  {
    title: '1. Introduction',
    content: `SwapX is committed to preventing money laundering, fraud, and any illegal use of our platform. We take our responsibilities seriously and cooperate fully with applicable laws and regulations to ensure our service is not exploited for illicit purposes.`,
  },
  {
    title: '2. Non-Custodial Notice',
    content: `SwapX is a non-custodial exchange platform. We do not hold, store, or control user funds at any point. All swaps are processed via third-party liquidity providers who independently handle the transfer of assets. SwapX acts solely as an interface connecting users to these providers.`,
  },
  {
    title: '3. Prohibited Activities',
    content: `Users are strictly prohibited from using SwapX for any of the following:`,
    list: [
      'Money laundering or layering of illicit funds',
      'Fraud, scams, or deceptive financial activity',
      'Terrorist financing or funding of criminal organizations',
      'Processing funds derived from theft, hacking, or unauthorized access',
      'Any activity that violates applicable local, national, or international laws',
      'Violations of sanctions programs imposed by any government or regulatory authority',
    ],
  },
  {
    title: '4. Transaction Monitoring',
    content: `SwapX may monitor transaction patterns and activity on the platform to identify suspicious or unusual behavior. Transactions that appear inconsistent with normal usage, involve high-risk addresses, or raise red flags may be flagged for review. We reserve the right to restrict access pending investigation.`,
  },
  {
    title: '5. Third-Party Compliance',
    content: `All swaps on SwapX are processed through external liquidity providers. These providers operate independently and may enforce their own AML and KYC (Know Your Customer) policies. By using SwapX, you acknowledge that third-party providers may independently review, delay, or decline transactions in accordance with their own compliance obligations. SwapX is not responsible for third-party compliance decisions.`,
  },
  {
    title: '6. Suspicious Activity',
    content: `SwapX reserves the right to take the following actions in response to suspected policy violations or suspicious activity:`,
    list: [
      'Suspend or cancel pending transactions',
      'Block or restrict access to the platform',
      'Request additional information or documentation from users',
      'Report suspicious activity to relevant authorities if legally required to do so',
    ],
  },
  {
    title: '7. User Responsibility',
    content: `By using SwapX, you confirm and agree that you will:`,
    list: [
      'Only use funds that were legally obtained',
      'Comply with all applicable laws and regulations in your jurisdiction',
      'Provide accurate and truthful information when required',
    ],
  },
  {
    title: '8. Data Retention',
    content: `For compliance and audit purposes, SwapX retains certain technical data associated with each transaction. This includes:`,
    list: [
      'IP address at the time of order creation',
      'Browser user agent string',
      'Browser language setting',
    ],
    footnote: 'This data is stored securely and used solely for compliance, fraud prevention, and legal reporting obligations. Please refer to our Privacy Policy for full details.',
  },
  {
    title: '9. Contact',
    content: `If you have any questions about this AML Policy or wish to report suspicious activity, please contact our compliance team:`,
    contact: 'support@swapx.pro',
  },
];

export default function AMLPolicy() {
  return (
    <LegalLayout>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-3xl mx-auto px-4 py-12"
      >
        {/* Header */}
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
            <Shield className="w-5 h-5 text-primary" />
          </div>
          <p className="text-xs font-medium text-primary uppercase tracking-widest">Legal</p>
        </div>
        <h1 className="text-3xl md:text-4xl font-space font-bold text-foreground mb-2">
          Anti-Money Laundering (AML) Policy
        </h1>
        <p className="text-sm text-muted-foreground mb-10">Last updated: April 2025</p>

        {/* Sections */}
        <div className="space-y-8">
          {sections.map((section) => (
            <div key={section.title} className="border-b border-border pb-8 last:border-0">
              <h2 className="text-lg font-space font-semibold text-foreground mb-3">
                {section.title}
              </h2>
              {section.content && (
                <p className="text-sm text-muted-foreground leading-relaxed mb-3">
                  {section.content}
                </p>
              )}
              {section.list && (
                <ul className="space-y-2 mb-3">
                  {section.list.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              )}
              {section.footnote && (
                <p className="text-xs text-muted-foreground/70 italic leading-relaxed">
                  {section.footnote}
                </p>
              )}
              {section.contact && (
                <a
                  href={`mailto:${section.contact}`}
                  className="text-sm text-primary hover:underline font-medium"
                >
                  {section.contact}
                </a>
              )}
            </div>
          ))}
        </div>
      </motion.div>
    </LegalLayout>
  );
}