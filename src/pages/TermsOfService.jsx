import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileText } from 'lucide-react';
import LegalLayout from '@/components/legal/LegalLayout';

const sections = [
  {
    id: '1',
    title: '1. Introduction',
    content: `Welcome to SwapX ("Platform", "we", "us", or "our"). By accessing or using this Platform, you ("User") agree to be bound by these Terms of Service ("Terms"). Please read them carefully before proceeding.

SwapX is a technology interface that facilitates cryptocurrency swap requests by connecting users with third-party liquidity providers. The Platform does not constitute a financial institution, money services business, broker-dealer, investment advisor, or custodian of any kind. We do not provide financial advice, and nothing on this Platform should be construed as such.

If you do not agree to these Terms, you must immediately cease using the Platform.`,
  },
  {
    id: '2',
    title: '2. Definitions',
    content: `For the purposes of these Terms, the following definitions apply:

"Platform" refers to the SwapX website, interface, and all associated services operated by us.

"User" refers to any individual or entity who accesses or uses the Platform.

"Transaction" refers to any cryptocurrency exchange or swap request initiated through the Platform, including the submission of wallet addresses and amounts.

"Third-Party Provider" refers to external cryptocurrency exchange services (such as FixedFloat) that execute swap transactions on behalf of users.

"Digital Assets" refers to cryptocurrencies, tokens, and other blockchain-based assets supported by the Platform.`,
  },
  {
    id: '3',
    title: '3. Nature of Service',
    content: `SwapX operates solely as a technology interface and aggregator. All cryptocurrency swap transactions displayed or facilitated through this Platform are executed entirely by independent Third-Party Providers.

The Platform does not execute trades, hold order books, or act as a counterparty in any transaction. When you initiate a swap, your request is routed to an external provider whose systems perform the actual exchange. SwapX acts only as an intermediary interface and has no control over transaction execution, pricing, timing, or outcome once a request has been submitted to a Third-Party Provider.

Users acknowledge that the use of Third-Party Providers is an inherent part of the service and agree that SwapX cannot be held responsible for any actions, inactions, errors, or omissions by such providers.`,
  },
  {
    id: '4',
    title: '4. Non-Custodial Disclaimer',
    content: `SwapX is a strictly non-custodial platform. At no point does the Platform receive, store, hold, control, or have access to any User funds or Digital Assets.

Cryptocurrency funds are transmitted directly from the User to the Third-Party Provider's deposit address, and output funds are sent directly from the Third-Party Provider to the recipient wallet address specified by the User. SwapX is not a party to the movement of funds and assumes no responsibility or liability for any Digital Assets at any stage of the transaction.

Users are solely responsible for the security of their own wallets, private keys, and seed phrases. SwapX will never request access to your private keys or passwords.`,
  },
  {
    id: '5',
    title: '5. User Responsibilities',
    content: `By using the Platform, you agree to the following:

Accuracy of Information: You are solely responsible for ensuring the accuracy of all wallet addresses, amounts, and other information entered during a transaction. SwapX cannot verify the accuracy of submitted addresses, and any funds sent to an incorrect or incompatible address may be permanently and irretrievably lost.

Irreversibility: Blockchain transactions are irreversible. Once a transaction has been submitted to a Third-Party Provider, it cannot be cancelled, reversed, or amended by SwapX. You accept full responsibility for all transactions you initiate.

Legal Compliance: You represent and warrant that your use of this Platform complies with all applicable laws and regulations in your jurisdiction, including but not limited to laws governing cryptocurrency transactions, capital controls, anti-money laundering (AML), and counter-terrorism financing (CTF). You are solely responsible for determining the legal status of cryptocurrency activities in your jurisdiction and for paying any applicable taxes.

Age Requirement: You confirm that you are at least 18 years of age, or of the age of majority in your jurisdiction, and have the legal capacity to enter into these Terms.`,
  },
  {
    id: '6',
    title: '6. Fees and Pricing',
    content: `Exchange rates displayed on the Platform are sourced from Third-Party Providers and are subject to change without notice based on market conditions.

The Platform may incorporate a margin, spread, or service fee within the displayed exchange rate. Such fees are included in the quoted rates shown to users before a transaction is initiated. By proceeding with a transaction, you acknowledge and accept the displayed rate and any included fees.

Neither SwapX nor its Third-Party Providers guarantee the accuracy, completeness, or timeliness of rate information. Floating rate transactions are subject to market fluctuations, and the final received amount may differ from the initial estimate. Fixed rate transactions lock in the rate at the time of order creation but remain subject to the Third-Party Provider's terms and conditions.`,
  },
  {
    id: '7',
    title: '7. No Warranty',
    content: `THE PLATFORM IS PROVIDED ON AN "AS IS" AND "AS AVAILABLE" BASIS WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS, IMPLIED, STATUTORY, OR OTHERWISE.

To the fullest extent permitted by law, SwapX expressly disclaims all warranties, including but not limited to implied warranties of merchantability, fitness for a particular purpose, non-infringement, and uninterrupted or error-free service.

We make no representations or warranties regarding:
— The accuracy, reliability, or completeness of any information on the Platform;
— The availability or uptime of the Platform or any Third-Party Provider;
— The speed, accuracy, or success rate of any transaction;
— The suitability of any Digital Asset for any purpose.`,
  },
  {
    id: '8',
    title: '8. Limitation of Liability',
    content: `TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, SWAPX AND ITS OFFICERS, DIRECTORS, EMPLOYEES, AGENTS, AFFILIATES, SUCCESSORS, AND ASSIGNS SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, PUNITIVE, OR EXEMPLARY DAMAGES WHATSOEVER.

Without limiting the foregoing, SwapX expressly disclaims liability for:

— Loss of funds resulting from a User providing an incorrect, incompatible, or inactive wallet address;
— Delays, failures, or errors in blockchain network processing;
— Actions, inactions, errors, or insolvency of any Third-Party Provider;
— Losses resulting from market volatility or rate fluctuations;
— Unauthorized access to a User's account or wallet resulting from the User's own negligence;
— Technical failures, service interruptions, or cyberattacks beyond our reasonable control.

In jurisdictions where limitations of liability are not permitted, our liability shall be limited to the greatest extent permitted by law.`,
  },
  {
    id: '9',
    title: '9. Third-Party Services',
    content: `The Platform relies on third-party APIs, infrastructure, and exchange services to function. These services are operated independently and are subject to their own terms, conditions, and privacy policies.

SwapX makes no representations regarding the reliability, security, or performance of any Third-Party Provider, and is not responsible for any losses arising from outages, failures, policy changes, or misconduct by such providers.

By using the Platform, you acknowledge and accept the inherent risks associated with reliance on third-party services.`,
  },
  {
    id: '10',
    title: '10. Prohibited Use',
    content: `You agree not to use the Platform for any of the following prohibited purposes:

— Engaging in, facilitating, or promoting any illegal activity, including but not limited to fraud, money laundering, terrorist financing, or tax evasion;
— Circumventing applicable laws or regulations in any jurisdiction;
— Interfering with or disrupting the integrity or performance of the Platform;
— Attempting to gain unauthorized access to the Platform's systems or data;
— Conducting transactions on behalf of sanctioned individuals, entities, or jurisdictions;
— Using automated bots, scrapers, or other non-human tools to interact with the Platform without prior written consent;
— Engaging in any activity that could harm the reputation, operations, or interests of SwapX.

Violation of these prohibitions may result in immediate suspension of access and may be reported to relevant authorities.`,
  },
  {
    id: '11',
    title: '11. Suspension or Termination',
    content: `SwapX reserves the right, at its sole discretion, to suspend, restrict, or permanently terminate any User's access to the Platform at any time, with or without notice, for any reason, including but not limited to:

— Suspected violation of these Terms;
— Suspicious or fraudulent activity;
— Compliance with a legal obligation or order from a competent authority;
— Protection of the Platform's integrity or other Users.

Such suspension or termination shall not give rise to any liability on the part of SwapX to the User.`,
  },
  {
    id: '12',
    title: '12. Indemnification',
    content: `You agree to defend, indemnify, and hold harmless SwapX, its affiliates, officers, directors, employees, contractors, agents, and service providers from and against any and all claims, damages, obligations, losses, liabilities, costs, and expenses (including reasonable legal fees) arising from:

— Your use of or access to the Platform;
— Your violation of these Terms;
— Your violation of any third-party right, including any intellectual property, privacy, or financial regulation;
— Any claims by a third party related to your transactions or conduct.

This indemnification obligation shall survive the termination or expiration of these Terms.`,
  },
  {
    id: '13',
    title: '13. Governing Law',
    content: `These Terms shall be governed by and construed in accordance with applicable international laws and regulations. To the extent that local law applies, the parties agree to submit to the exclusive jurisdiction of the competent courts in the applicable territory.

Nothing in these Terms shall prevent SwapX from seeking injunctive or other equitable relief in any jurisdiction as necessary to protect its interests.`,
  },
  {
    id: '14',
    title: '14. Restricted Jurisdictions',
    content: `SwapX services are not available in certain jurisdictions due to liquidity provider restrictions and regulatory considerations. This includes, but may not be limited to, the United States and other sanctioned regions.

Users from restricted jurisdictions may access the website but will not be able to initiate swaps.`,
  },
  {
    id: '15',
    title: '15. Updates to Terms',
    content: `SwapX reserves the right to modify, update, or replace these Terms at any time without prior notice. Changes become effective immediately upon posting to the Platform. The "Last Updated" date at the bottom of this page will reflect the most recent revision.

Your continued use of the Platform after any such changes constitutes your acceptance of the revised Terms. We encourage you to review these Terms periodically. If you do not agree to the updated Terms, you must immediately discontinue use of the Platform.`,
  },
];

export default function TermsOfService() {
  return (
    <LegalLayout
      icon={<FileText className="w-6 h-6 text-primary" />}
      title="Terms of Service"
      subtitle="Please read these terms carefully before using SwapX."
      lastUpdated="April 4, 2025"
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