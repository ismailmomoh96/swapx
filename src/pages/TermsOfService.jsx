import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileText } from 'lucide-react';
import LegalLayout from '@/components/legal/LegalLayout';

const sections = [
  {
    id: '1',
    title: '1. Introduction',
    content: `Welcome to SwapX ("Platform", "we", "us", or "our"). By accessing or using this Platform, you ("User") agree to be bound by these Terms of Service ("Terms"). Please read them carefully before proceeding.

SwapX is a non-custodial technology aggregation platform that connects users with independent third-party providers for cryptocurrency swaps, fiat-to-crypto purchases, and crypto-to-fiat sales. The Platform does not constitute a financial institution, money services business, broker-dealer, investment advisor, or custodian of any kind. We do not provide financial advice, and nothing on this Platform should be construed as such.

If you do not agree to these Terms, you must immediately cease using the Platform.`,
  },
  {
    id: '2',
    title: '2. Definitions',
    content: `For the purposes of these Terms, the following definitions apply:

"Platform" refers to the SwapX website, interface, and all associated services operated by us.

"User" refers to any individual or entity who accesses or uses the Platform.

"Transaction" refers to any cryptocurrency swap, fiat purchase, or fiat sale request initiated through the Platform, including the submission of wallet addresses, payment details, and amounts.

"Third-Party Provider" refers to independent external services — including but not limited to ChangeNOW (crypto swap liquidity) and TransFi (fiat on-ramp and off-ramp) — that execute transactions on behalf of users.

"Digital Assets" refers to cryptocurrencies, tokens, and other blockchain-based assets supported by the Platform.

"Fiat Currency" refers to government-issued currencies (e.g., USD, EUR, GBP) used in buy or sell transactions facilitated via Third-Party Providers.`,
  },
  {
    id: '3',
    title: '3. Nature of Service',
    content: `SwapX operates solely as a non-custodial technology interface and aggregator. All transactions — including cryptocurrency swaps, fiat purchases, and fiat sales — are executed entirely by independent Third-Party Providers.

For crypto swaps, transactions are routed through ChangeNOW, which provides access to 1,288+ digital assets with deep liquidity aggregated from multiple exchanges. For fiat on-ramp and off-ramp services, transactions are processed by TransFi, which facilitates card payments, bank transfers, and local payment methods across supported jurisdictions.

The Platform does not execute trades, hold order books, custody funds, or act as a counterparty in any transaction. SwapX acts only as an interface layer and has no control over transaction execution, pricing, compliance decisions, timing, or outcome once a request has been submitted to a Third-Party Provider.

Exchange rates, processing times, minimum and maximum transaction limits, and compliance requirements are controlled entirely by the relevant Third-Party Provider and may vary without notice.

Users acknowledge that reliance on Third-Party Providers is an inherent part of the service and agree that SwapX cannot be held responsible for any actions, inactions, errors, compliance decisions, or omissions by such providers.`,
  },
  {
    id: '4',
    title: '4. Non-Custodial Disclaimer',
    content: `SwapX is a strictly non-custodial platform. At no point does the Platform receive, store, hold, control, or have access to any User funds or Digital Assets.

For crypto swaps, cryptocurrency is transmitted directly from the User to the Third-Party Provider's deposit address, and output funds are sent directly from the Third-Party Provider to the recipient wallet address specified by the User.

For fiat purchase transactions, payment is processed directly by TransFi and cryptocurrency is delivered to the wallet address provided by the User. For fiat sale transactions, cryptocurrency is sent by the User to a TransFi-controlled deposit address and fiat is disbursed by TransFi to the User's nominated bank account or payment method.

SwapX is not a party to the movement of any funds at any stage and assumes no responsibility or liability for any Digital Assets or Fiat Currency in transit.

Users are solely responsible for the security of their own wallets, private keys, and seed phrases. SwapX will never request access to your private keys or passwords.`,
  },
  {
    id: '5',
    title: '5. User Eligibility and Responsibilities',
    content: `By using the Platform, you represent, warrant, and agree to the following:

Eligibility: You confirm that you are at least 18 years of age, or of the age of majority in your jurisdiction, and have the full legal capacity to enter into these Terms.

Jurisdiction: You are responsible for determining whether the use of this Platform and any transaction type (swap, buy, or sell) is permitted in your jurisdiction. Service availability is determined by the applicable Third-Party Provider and may depend on local regulations, licensing requirements, sanctions obligations, and compliance screening. SwapX does not represent that all services are available in all locations.

Accuracy of Information: You are solely responsible for ensuring the accuracy of all wallet addresses, payment details, amounts, and other information entered during a transaction. SwapX cannot verify the accuracy of submitted addresses, and any funds sent to an incorrect or incompatible address may be permanently and irretrievably lost.

Irreversibility: Blockchain transactions are irreversible. Once a transaction has been submitted to a Third-Party Provider, it cannot be cancelled, reversed, or amended by SwapX. You accept full responsibility for all transactions you initiate.

Legal Compliance: You represent and warrant that your use of this Platform complies with all applicable laws and regulations in your jurisdiction, including but not limited to laws governing cryptocurrency transactions, capital controls, anti-money laundering (AML), and counter-terrorism financing (CTF). You are solely responsible for determining the legal status of such activities in your jurisdiction and for paying any applicable taxes.`,
  },
  {
    id: '6',
    title: '6. Fees, Pricing, and Execution',
    content: `Exchange rates displayed on the Platform are sourced in real time from Third-Party Providers and are subject to change without notice based on market conditions.

The Platform may incorporate a margin, spread, or service fee within the displayed exchange rate. Such fees are included in the quoted rates shown to users before a transaction is initiated. By proceeding with a transaction, you acknowledge and accept the displayed rate and any included fees.

For crypto swaps, market rates are provided by ChangeNOW and may reflect floating or indicative rates subject to liquidity conditions at the time of execution.

For fiat transactions, rates, fees, and payment processing terms are set by TransFi and may include payment processing fees, foreign exchange fees, or local transfer charges as disclosed during the transaction flow.

Neither SwapX nor its Third-Party Providers guarantee the accuracy, completeness, or timeliness of rate information. The final received amount may differ from the initial estimate due to market fluctuations, network fees, or provider execution conditions.`,
  },
  {
    id: '7',
    title: '7. Provider Compliance and KYC',
    content: `Third-Party Providers operate under their own regulatory frameworks and compliance programs. These providers may independently require identity verification (KYC), proof of source of funds, or other documentation before processing or completing a transaction.

KYC or enhanced due diligence requirements may be triggered based on transaction size, risk scoring, jurisdiction, applicable sanctions rules, fraud detection systems, or the provider's own regulatory obligations.

SwapX has no visibility into, control over, or responsibility for the compliance decisions made by Third-Party Providers. A transaction may be paused, delayed, refused, or reversed by a Third-Party Provider at any time for compliance-related reasons without prior notice to SwapX or the User.

Users agree to cooperate with any verification or documentation requests made by Third-Party Providers in order to complete a transaction.`,
  },
  {
    id: '8',
    title: '8. No Warranty',
    content: `THE PLATFORM IS PROVIDED ON AN "AS IS" AND "AS AVAILABLE" BASIS WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS, IMPLIED, STATUTORY, OR OTHERWISE.

To the fullest extent permitted by law, SwapX expressly disclaims all warranties, including but not limited to implied warranties of merchantability, fitness for a particular purpose, non-infringement, and uninterrupted or error-free service.

We make no representations or warranties regarding:
— The accuracy, reliability, or completeness of any information on the Platform;
— The availability or uptime of the Platform or any Third-Party Provider;
— The speed, accuracy, or success rate of any transaction;
— The decisions, actions, or compliance determinations of any Third-Party Provider;
— The suitability of any Digital Asset for any purpose.`,
  },
  {
    id: '9',
    title: '9. Limitation of Liability',
    content: `TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, SWAPX AND ITS OFFICERS, DIRECTORS, EMPLOYEES, AGENTS, AFFILIATES, SUCCESSORS, AND ASSIGNS SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, PUNITIVE, OR EXEMPLARY DAMAGES WHATSOEVER.

Without limiting the foregoing, SwapX expressly disclaims liability for:

— Loss of funds resulting from a User providing an incorrect, incompatible, or inactive wallet address or bank account;
— Delays, failures, or errors in blockchain network processing;
— Actions, inactions, errors, compliance holds, or insolvency of any Third-Party Provider including ChangeNOW and TransFi;
— Losses resulting from market volatility or rate fluctuations;
— Transactions paused, delayed, refused, or reversed by a Third-Party Provider for compliance or regulatory reasons;
— Unauthorized access to a User's account or wallet resulting from the User's own negligence;
— Technical failures, service interruptions, or cyberattacks beyond our reasonable control.

In jurisdictions where limitations of liability are not permitted, our liability shall be limited to the greatest extent permitted by law.`,
  },
  {
    id: '10',
    title: '10. Third-Party Services',
    content: `The Platform integrates with third-party APIs, infrastructure, and service providers to deliver its functionality. Current primary providers include:

ChangeNOW — providing crypto-to-crypto swap execution, liquidity aggregation, and rate discovery across 1,288+ digital assets.

TransFi — providing fiat on-ramp (buy) and off-ramp (sell) services, including card payments, bank transfers, and local payment method support in supported jurisdictions.

These services are operated independently and are subject to their own terms, conditions, privacy policies, and compliance requirements. SwapX makes no representations regarding the reliability, security, availability, or regulatory standing of any Third-Party Provider and is not responsible for any losses arising from outages, failures, policy changes, compliance actions, or misconduct by such providers.

By using the Platform, you acknowledge and accept the inherent risks associated with reliance on third-party services.`,
  },
  {
    id: '11',
    title: '11. Prohibited Use',
    content: `You agree not to use the Platform for any of the following prohibited purposes:

— Engaging in, facilitating, or promoting any illegal activity, including but not limited to fraud, money laundering, terrorist financing, or tax evasion;
— Circumventing applicable laws or regulations in any jurisdiction;
— Interfering with or disrupting the integrity or performance of the Platform;
— Attempting to gain unauthorized access to the Platform's systems or data;
— Conducting transactions on behalf of sanctioned individuals, entities, or jurisdictions designated by OFAC, the EU, the UN, or any other competent authority;
— Using automated bots, scrapers, or other non-human tools to interact with the Platform without prior written consent;
— Engaging in any activity that could harm the reputation, operations, or interests of SwapX or its providers.

Violation of these prohibitions may result in immediate suspension of access and may be reported to relevant authorities.`,
  },
  {
    id: '12',
    title: '12. Suspension or Termination',
    content: `SwapX reserves the right, at its sole discretion, to suspend, restrict, or permanently terminate any User's access to the Platform at any time, with or without notice, for any reason, including but not limited to:

— Suspected violation of these Terms;
— Suspicious or fraudulent activity;
— Compliance with a legal obligation or order from a competent authority;
— A request or action by a Third-Party Provider affecting the transaction;
— Protection of the Platform's integrity or other Users.

Such suspension or termination shall not give rise to any liability on the part of SwapX to the User.`,
  },
  {
    id: '13',
    title: '13. Indemnification',
    content: `You agree to defend, indemnify, and hold harmless SwapX, its affiliates, officers, directors, employees, contractors, agents, and service providers from and against any and all claims, damages, obligations, losses, liabilities, costs, and expenses (including reasonable legal fees) arising from:

— Your use of or access to the Platform;
— Your violation of these Terms;
— Your violation of any third-party right, including any intellectual property, privacy, or financial regulation;
— Any claims by a third party related to your transactions or conduct.

This indemnification obligation shall survive the termination or expiration of these Terms.`,
  },
  {
    id: '14',
    title: '14. Governing Law',
    content: `These Terms shall be governed by and construed in accordance with applicable international laws and regulations. To the extent that local law applies, the parties agree to submit to the exclusive jurisdiction of the competent courts in the applicable territory.

Nothing in these Terms shall prevent SwapX from seeking injunctive or other equitable relief in any jurisdiction as necessary to protect its interests.`,
  },
  {
    id: '15',
    title: '15. Service Availability by Jurisdiction',
    content: `Service availability on the Platform depends on the capabilities and compliance frameworks of the applicable Third-Party Provider. Not all transaction types (swap, buy, or sell) may be available in every jurisdiction.

Availability is subject to: the provider's supported countries and payment rails; applicable sanctions lists and restricted jurisdiction lists maintained by OFAC, the EU, the UN, and other regulatory authorities; local licensing or regulatory requirements; and provider-level risk and compliance screening.

Users are solely responsible for determining whether the use of this Platform is lawful in their jurisdiction. SwapX does not represent that services are universally available and makes no warranty of access in any specific location. Access to the Platform's interface does not imply that all transaction services are available in a User's jurisdiction.`,
  },
  {
    id: '16',
    title: '16. Updates to Terms',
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