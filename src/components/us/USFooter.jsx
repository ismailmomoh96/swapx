import { Link } from 'react-router-dom';
import { ArrowLeftRight, ShoppingCart, TrendingDown, Search, Zap } from 'lucide-react';
import TechnologyPartners from './TechnologyPartners';

const TRUST_SIGNALS = [
  { label: 'Non-Custodial' },
  { label: 'Secure Transactions' },
  { label: 'Real-Time Rates' },
  { label: 'Anti-Money Laundering' },
  { label: 'Exchange Monitoring' },
];

const PRODUCTS = [
  { label: 'Crypto Swaps', icon: ArrowLeftRight, to: '/us',          comingSoon: false },
  { label: 'Buy Crypto',   icon: ShoppingCart,   to: '/us?tab=buy',  comingSoon: true  },
  { label: 'Sell Crypto',  icon: TrendingDown,   to: '/us?tab=sell', comingSoon: true  },
  { label: 'Track Orders', icon: Search,         to: '/track',       comingSoon: false },
];

const RESOURCES = [
  { label: 'FAQ',              to: '/faq' },
  { label: 'Terms of Service', to: '/terms' },
  { label: 'Privacy Policy',   to: '/privacy' },
  { label: 'AML Policy',       to: '/aml' },
  { label: 'Contact Support',  href: 'mailto:support@swapx.pro' },
];

export default function USFooter() {
  return (
    <footer className="relative border-t border-border overflow-hidden">
      {/* Top accent line */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-32 bg-primary/5 rounded-full blur-3xl pointer-events-none" />

      {/* ── Main 3-column grid ───────────────────────────────── */}
      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-8 sm:pb-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10 lg:gap-12">

          {/* Column 1 — Brand */}
          <div className="space-y-5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center pulse-glow flex-shrink-0">
                <Zap className="w-4 h-4 text-primary" />
              </div>
              <span className="font-space font-bold text-xl gradient-text">SwapX</span>
            </div>

            <p className="text-sm text-muted-foreground leading-relaxed">
              SwapX provides secure crypto swaps, fiat on/off-ramp services, and global access to digital assets through trusted liquidity and payment partners.
            </p>

            <ul className="space-y-2 pt-1">
              {TRUST_SIGNALS.map(({ label }) => (
                <li key={label} className="flex items-center gap-2">
                  <div className="w-1 h-1 rounded-full bg-primary flex-shrink-0" />
                  <span className="text-sm text-muted-foreground">{label}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 2 — Products + Monitoring Partners */}
          <div className="space-y-5">
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Products</h4>
            <ul className="space-y-3">
              {PRODUCTS.map(({ label, icon: Icon, to, comingSoon }) => (
                <li key={label}>
                  <Link
                    to={to}
                    className="flex items-center gap-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors group"
                  >
                    <Icon className="w-3.5 h-3.5 text-primary/50 group-hover:text-primary transition-colors flex-shrink-0" />
                    <span>{label}</span>
                    {comingSoon && (
                      <span className="text-[10px] font-medium text-muted-foreground/70 ml-0.5">(Coming Soon)</span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>

            {/* Monitoring Partners */}
            <div className="pt-4 border-t border-border space-y-3">
              <h4 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Monitoring Partners</h4>
              <div className="flex flex-col gap-2.5">
                <a
                  href="https://kursoff.biz/exchangers/swapx"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-secondary/30 hover:border-primary/40 hover:bg-secondary/60 transition-all w-fit"
                >
                  <img src="https://kursoff.biz/public/uploads/images/logo_part_kursoff.png" alt="KursOff" className="h-4 w-auto" />
                </a>
                <a
                  href="http://www.okchanger.com/?a=70531"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center px-3 py-2 rounded-lg border border-border bg-secondary/30 hover:border-primary/40 hover:bg-secondary/60 transition-all w-fit group"
                >
                  <img
                    src="http://www.okchanger.com/images/banners/90x32.png"
                    alt="OKChanger"
                    className="h-4 w-auto opacity-70 group-hover:opacity-100 transition-opacity"
                  />
                </a>
              </div>
            </div>
          </div>

          {/* Column 3 — Resources */}
          <div className="space-y-5">
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Resources</h4>
            <ul className="space-y-3">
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
        </div>
      </div>

      {/* ── Technology & Liquidity Partners ─────────────────── */}
      <TechnologyPartners />

      {/* ── Bottom Bar ───────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-6">
        <div className="border-t border-border" />
      </div>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">© 2026 SwapX. All rights reserved.</span>
            <span className="text-xs text-muted-foreground/70">Qman Intercontinental Trading Company LLC</span>
          </div>
          <span className="text-xs text-muted-foreground/70 sm:text-right">Powered by trusted liquidity and monitoring partners.</span>
        </div>
      </div>
    </footer>
  );
}