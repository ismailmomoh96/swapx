import { Link } from 'react-router-dom';
import { ShieldCheck, Lock, Globe, ArrowLeftRight, CreditCard, TrendingDown, Search } from 'lucide-react';

const TRUST_BADGES = [
  { icon: ShieldCheck, label: 'Non-Custodial' },
  { icon: Lock,        label: 'SSL Secured' },
  { icon: Globe,       label: 'Global Access' },
];

const PRODUCTS = [
  { label: 'Crypto Swaps (ChangeNOW)', icon: ArrowLeftRight, action: 'swap' },
  { label: 'Buy Crypto (TransFi)',     icon: CreditCard,     action: 'buy' },
  { label: 'Sell Crypto (TransFi)',    icon: TrendingDown,   action: 'sell' },
  { label: 'Track Orders',            icon: Search,         to: '/track' },
];

const RESOURCES = [
  { label: 'FAQ',                to: '/faq' },
  { label: 'Terms & Conditions', to: '/terms' },
  { label: 'Privacy Policy',     to: '/privacy' },
  { label: 'Contact Support',    href: 'mailto:support@swapx.com' },
];

export default function USFooter({ onSelectTab }) {
  return (
    <footer className="relative border-t border-border overflow-hidden">
      {/* Subtle top glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-80 h-24 bg-primary/5 rounded-full blur-3xl pointer-events-none" />

      {/* Main footer content */}
      <div className="relative max-w-6xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 lg:gap-16">

          {/* Column 1 — Brand */}
          <div className="space-y-5">
            {/* Logo */}
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-primary flex items-center justify-center flex-shrink-0">
                <ArrowLeftRight className="w-4 h-4 text-primary-foreground" />
              </div>
              <span className="font-space font-bold text-xl text-foreground">SwapX</span>
            </div>

            {/* Description */}
            <p className="text-sm text-muted-foreground leading-relaxed">
              SwapX provides secure crypto swaps, fiat on/off-ramp services, and global access to digital assets through trusted liquidity partners.
            </p>

            {/* Trust indicators */}
            <div className="space-y-2.5 pt-1">
              {[
                { icon: ShieldCheck, label: 'Non-Custodial' },
                { icon: Lock,        label: 'Secure Transactions' },
                { icon: Globe,       label: 'Real-Time Rates' },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-2.5">
                  <Icon className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                  <span className="text-sm text-muted-foreground">{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Column 2 — Products */}
          <div className="space-y-5">
            <h4 className="text-xs font-bold uppercase tracking-widest text-muted-foreground/60">Products</h4>
            <ul className="space-y-3">
              {PRODUCTS.map(({ label, icon: Icon, action, to }) => (
                <li key={label}>
                  {action ? (
                    <button
                      onClick={() => onSelectTab?.(action)}
                      className="flex items-center gap-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors group"
                    >
                      <Icon className="w-3.5 h-3.5 text-primary/60 group-hover:text-primary transition-colors flex-shrink-0" />
                      {label}
                    </button>
                  ) : (
                    <Link
                      to={to}
                      className="flex items-center gap-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors group"
                    >
                      <Icon className="w-3.5 h-3.5 text-primary/60 group-hover:text-primary transition-colors flex-shrink-0" />
                      {label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3 — Resources */}
          <div className="space-y-5">
            <h4 className="text-xs font-bold uppercase tracking-widest text-muted-foreground/60">Resources</h4>
            <ul className="space-y-3">
              {RESOURCES.map(({ label, to, href }) => (
                <li key={label}>
                  {href ? (
                    <a
                      href={href}
                      className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {label}
                    </a>
                  ) : (
                    <Link
                      to={to}
                      className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border">
        <div className="max-w-6xl mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Copyright + powered by */}
          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4 text-center sm:text-left">
            <span className="text-xs text-muted-foreground">© 2026 SwapX. All rights reserved.</span>
            <span className="hidden sm:block text-border">·</span>
            <span className="text-xs text-muted-foreground/60">Powered by trusted partners: ChangeNOW &amp; TransFi</span>
          </div>

          {/* Trust badges */}
          <div className="flex items-center gap-3">
            {TRUST_BADGES.map(({ icon: Icon, label }) => (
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