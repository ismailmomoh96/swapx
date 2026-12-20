import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, Search, ShoppingCart, TrendingDown, Zap } from 'lucide-react';
import { detectUserCountry } from '@/lib/countryDetection';

const scrollTop = () => setTimeout(() => window.scrollTo({ top: 0, behavior: 'instant' }), 50);

const TRUST_SIGNALS = [
  { label: 'Non-Custodial' },
  { label: 'Secure Transactions' },
  { label: 'Real-Time Rates' },
  { label: 'Anti-Money Laundering' },
  { label: 'Exchange Monitoring' },
];

const RESOURCES = [
  { label: 'About',            to: '/about' },
  { label: 'FAQ',              to: '/faq' },
  { label: 'Terms of Service', to: '/terms' },
  { label: 'Privacy Policy',   to: '/privacy' },
  { label: 'AML Policy',       to: '/aml' },
  { label: 'Contact Support',  href: 'mailto:support@swapx.pro' },
];

const POPULAR = [
  { label: 'Blog', to: '/blog' },
  { label: 'XMR to BTC', to: '/?tab=swap&from=XMR&to=BTC' },
  { label: 'BTC to XMR', to: '/?tab=swap&from=BTC&to=XMR' },
  { label: 'ETH to XMR', to: '/?tab=swap&from=ETH&to=XMR' },
  { label: 'ETH to BTC', to: '/?tab=swap&from=ETH&to=BTC' },
  { label: 'USDT(TRX) to USDT(ETH)', to: '/?tab=swap&from=usdttrc20&to=usdterc20' },
  { label: 'USDT(ETH) to USDT(TRX)', to: '/?tab=swap&from=usdterc20&to=usdttrc20' },
];


export default function HomeFooter() {
  // Only NG + GH can Buy & Sell. Everyone else sees Swap products only,
  // including while the country is still loading.
  const [country, setCountry] = useState(null);
  useEffect(() => {
    detectUserCountry()
      .then(code => setCountry((code || '').toUpperCase()))
      .catch(() => setCountry(''));
  }, []);
  const showFiat = country === 'NG' || country === 'GH';

  const products = [
    { label: 'Crypto Swaps', icon: ArrowLeftRight, to: '/?tab=swap#swap-widget' },
    ...(showFiat ? [
      { label: 'Buy Crypto',  icon: ShoppingCart, to: '/?tab=buy#swap-widget' },
      { label: 'Sell Crypto', icon: TrendingDown, to: '/?tab=sell#swap-widget' },
    ] : []),
    { label: 'Track Orders', icon: Search, to: '/track' },
  ];

  return (
    <footer className="relative border-t border-border overflow-hidden">
      {/* Top accent line */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-32 bg-primary/5 rounded-full blur-3xl pointer-events-none" />

      <div className="relative max-w-6xl mx-auto px-6 pt-16 pb-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">

          {/* Column 1 — Brand */}
          <div className="space-y-5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center pulse-glow flex-shrink-0">
                <Zap className="w-4 h-4 text-primary" />
              </div>
              <span className="font-space font-bold text-xl gradient-text">SwapX</span>
            </div>

            <p className="text-sm text-muted-foreground leading-relaxed">
              {showFiat
                ? 'SwapX lets you swap crypto in minutes, buy crypto with Naira or Cedis, and sell crypto for fast bank or mobile money payout, all sent directly to your own wallet or account.'
                : 'SwapX provides instant, non-custodial crypto swaps with live rates, live order tracking, and your crypto sent directly to your own wallet.'}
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

          {/* Column 2 — Products + Listed On */}
          <div className="space-y-5">
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Products</h4>
            <ul className="space-y-3">
              {products.map(({ label, icon: Icon, to }) => (
                <li key={label}>
                  <Link
                    to={to}
                    onClick={() => { if (!to.includes('tab=')) scrollTop(); }}
                    className="flex items-center gap-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors group"
                  >
                    <Icon className="w-3.5 h-3.5 text-primary/50 group-hover:text-primary transition-colors flex-shrink-0" />
                    <span>{label}</span>
                  </Link>
                </li>
              ))}
            </ul>

            {/* Listed On */}
            <div className="pt-4 border-t border-border space-y-3">
              <h4 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Listed On</h4>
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
                    <Link to={to} onClick={() => { if (!to.includes('tab=')) scrollTop(); }} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                      {label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4 — Popular */}
          <div className="space-y-5">
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Popular</h4>
            <ul className="space-y-3">
              {POPULAR.map(({ label, to }) => (
                <li key={label}>
                  <Link to={to} onClick={() => { if (!to.includes('tab=')) scrollTop(); }} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="max-w-6xl mx-auto px-6">
        <div className="border-t border-border" />
      </div>
      <div className="max-w-6xl mx-auto px-6 py-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-0">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">© 2026 SwapX. All rights reserved.</span>
            <span className="text-xs text-muted-foreground/70">Qman Intercontinental Trading Company LLC</span>
          </div>
          <span className="text-xs text-muted-foreground/70">Non-custodial • Live rates • 24/7</span>
        </div>
      </div>
    </footer>
  );
}
