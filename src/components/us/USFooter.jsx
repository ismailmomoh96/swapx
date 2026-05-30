import { Link } from 'react-router-dom';
import { ShieldCheck, Lock, Globe, ArrowLeftRight, CreditCard, TrendingDown, Search, FileText, Eye, AlertCircle } from 'lucide-react';

const TRUST_SIGNALS = [
  { icon: ShieldCheck, label: 'Non-Custodial' },
  { icon: Lock,        label: 'Secure Transactions' },
  { icon: Globe,       label: 'Real-Time Rates' },
];

const PRODUCTS = [
  { label: 'Crypto Swaps',  icon: ArrowLeftRight, action: 'swap' },
  { label: 'Buy Crypto',    icon: CreditCard,     action: 'buy' },
  { label: 'Sell Crypto',   icon: TrendingDown,   action: 'sell' },
  { label: 'Track Orders',  icon: Search,         to: '/track' },
];

const RESOURCES = [
  { label: 'FAQ',              to: '/faq' },
  { label: 'Terms of Service', to: '/terms' },
  { label: 'Privacy Policy',   to: '/privacy' },
  { label: 'AML Policy',       to: '/aml' },
  { label: 'Contact Support',  href: 'mailto:support@swapx.pro' },
];

const SECURITY_ITEMS = [
  { icon: ShieldCheck, label: 'Non-Custodial',        desc: 'You control your keys' },
  { icon: FileText,    label: 'AML Policy',            desc: 'Anti-money laundering' },
  { icon: Eye,         label: 'Exchange Monitoring',   desc: 'Listed on monitors' },
  { icon: Lock,        label: 'Secure Transactions',   desc: 'Encrypted & protected' },
];

const BOTTOM_BADGES = [
  { icon: ShieldCheck, label: 'Non-Custodial' },
  { icon: FileText,    label: 'AML Policy' },
  { icon: Globe,       label: 'Global Access' },
];

export default function USFooter({ onSelectTab }) {
  return (
    <footer className="relative border-t border-border overflow-hidden">
      {/* Top accent line */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-32 bg-primary/5 rounded-full blur-3xl pointer-events-none" />

      {/* ── Main 4-column grid ───────────────────────────────── */}
      <div className="relative max-w-7xl mx-auto px-6 pt-16 pb-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-8">

          {/* Column 1 — Brand */}
          <div className="space-y-5 sm:col-span-2 lg:col-span-1">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center flex-shrink-0">
                <ArrowLeftRight className="w-4.5 h-4.5 text-primary-foreground" />
              </div>
              <span className="font-space font-bold text-2xl text-foreground">SwapX</span>
            </div>

            <p className="text-sm text-muted-foreground leading-relaxed max-w-xs">
              SwapX provides secure crypto swaps, fiat on/off-ramp services, and global access to digital assets through trusted liquidity and payment partners.
            </p>

            <div className="space-y-3 pt-1">
              {TRUST_SIGNALS.map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-2.5">
                  <Icon className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                  <span className="text-sm text-muted-foreground">{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Column 2 — Products */}
          <div className="space-y-5">
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground/50">Products</h4>
            <ul className="space-y-3.5">
              {PRODUCTS.map(({ label, icon: Icon, action, to }) => (
                <li key={label}>
                  {action ? (
                    <button
                      onClick={() => onSelectTab?.(action)}
                      className="flex items-center gap-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors group w-full text-left"
                    >
                      <Icon className="w-3.5 h-3.5 text-primary/50 group-hover:text-primary transition-colors flex-shrink-0" />
                      {label}
                    </button>
                  ) : (
                    <Link
                      to={to}
                      className="flex items-center gap-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors group"
                    >
                      <Icon className="w-3.5 h-3.5 text-primary/50 group-hover:text-primary transition-colors flex-shrink-0" />
                      {label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3 — Resources */}
          <div className="space-y-5">
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground/50">Resources</h4>
            <ul className="space-y-3.5">
              {RESOURCES.map(({ label, to, href }) => (
                <li key={label}>
                  {href ? (
                    <a href={href} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                      {label}
                    </a>
                  ) : (
                    <Link to={to} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                      {label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4 — Security & Trust */}
          <div className="space-y-5">
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground/50">Security & Trust</h4>
            <div className="space-y-3">
              {SECURITY_ITEMS.map(({ icon: Icon, label, desc }) => (
                <div key={label} className="flex items-start gap-3 p-3 rounded-xl bg-secondary/40 border border-border">
                  <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Icon className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground leading-tight">{label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Monitoring Partners ───────────────────────────────── */}
      <div className="border-t border-border">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground/50 mb-5 text-center">
            Monitoring Partners
          </p>
          <div className="flex items-center justify-center gap-4 flex-wrap">
            <a
              href="https://kursoff.biz/exchangers/swapx"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-secondary/30 hover:border-primary/40 hover:bg-secondary/60 transition-all"
            >
              <img src="https://kursoff.biz/public/uploads/images/logo_part_kursoff.png" alt="KursOff" className="h-5 w-auto" />
              <span className="text-xs font-medium text-muted-foreground">KursOff</span>
            </a>
            <a
              href="http://www.okchanger.com/?a=70531"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center px-4 py-2.5 rounded-xl border border-border bg-secondary/30 hover:border-primary/40 hover:bg-secondary/60 transition-all group"
            >
              <img
                src="http://www.okchanger.com/images/banners/90x32.png"
                alt="OKChanger"
                className="h-5 w-auto opacity-70 group-hover:opacity-100 transition-opacity"
              />
            </a>
          </div>
        </div>
      </div>

      {/* ── Bottom Bar ───────────────────────────────────────── */}
      <div className="border-t border-border">
        <div className="max-w-7xl mx-auto px-6 py-5 flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Left — copyright */}
          <span className="text-xs text-muted-foreground order-2 md:order-1">
            © 2026 SwapX. All rights reserved.
          </span>

          {/* Center — powered by */}
          <span className="text-xs text-muted-foreground/50 text-center order-1 md:order-2">
            Powered by trusted liquidity, payment, and monitoring partners.
          </span>

          {/* Right — trust badges */}
          <div className="flex items-center gap-2 flex-wrap justify-center order-3">
            {BOTTOM_BADGES.map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center gap-1.5 bg-secondary/60 border border-border rounded-full px-3 py-1"
              >
                <Icon className="w-3 h-3 text-primary flex-shrink-0" />
                <span className="text-[10px] font-semibold text-muted-foreground whitespace-nowrap">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}