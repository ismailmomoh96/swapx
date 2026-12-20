import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, ShieldCheck, Zap, Globe, Clock, Lock } from 'lucide-react';
import { detectUserCountry } from '@/lib/countryDetection';

const TRUST_INDICATORS = [
  { icon: Lock,         label: 'SSL Secured' },
  { icon: ShieldCheck,  label: 'Non-Custodial' },
  { icon: Zap,          label: 'Real-Time Rates' },
  { icon: Globe,        label: 'Global Access' },
  { icon: Clock,        label: '24/7 Availability' },
];

// Swap card icon
function SwapLogo({ size = 40 }) {
  return (
    <div style={{ width: size, height: size }} className="rounded-2xl bg-[#01C26E]/15 border border-[#01C26E]/30 flex items-center justify-center flex-shrink-0 overflow-hidden">
      <svg viewBox="0 0 40 40" width={size * 0.65} height={size * 0.65} fill="none">
        <circle cx="12" cy="20" r="6" fill="#01C26E" opacity="0.9" />
        <circle cx="28" cy="20" r="6" fill="#01C26E" opacity="0.6" />
        <path d="M18 20 Q20 14 22 20" stroke="#01C26E" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <path d="M18 20 Q20 26 22 20" stroke="#01C26E" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      </svg>
    </div>
  );
}

// Fiat card icon
function FiatLogo({ size = 40 }) {
  return (
    <div style={{ width: size, height: size }} className="rounded-2xl bg-accent/15 border border-accent/30 flex items-center justify-center flex-shrink-0 overflow-hidden">
      <svg viewBox="0 0 40 40" width={size * 0.65} height={size * 0.65} fill="none">
        <rect x="6" y="13" width="28" height="5" rx="2.5" fill="hsl(262 80% 65%)" opacity="0.9" />
        <rect x="6" y="22" width="20" height="5" rx="2.5" fill="hsl(262 80% 65%)" opacity="0.55" />
        <circle cx="32" cy="24.5" r="3.5" fill="hsl(262 80% 65%)" opacity="0.85" />
      </svg>
    </div>
  );
}

// Tracking card icon
function TrackingLogo({ size = 40 }) {
  return (
    <div style={{ width: size, height: size }} className="rounded-2xl bg-accent/15 border border-accent/30 flex items-center justify-center flex-shrink-0 overflow-hidden">
      <svg viewBox="0 0 40 40" width={size * 0.65} height={size * 0.65} fill="none">
        <circle cx="17" cy="17" r="8" stroke="hsl(262 80% 65%)" strokeWidth="2.5" />
        <path d="M23 23 L30 30" stroke="hsl(262 80% 65%)" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="17" cy="17" r="2.5" fill="hsl(262 80% 65%)" />
      </svg>
    </div>
  );
}

const PROVIDERS = [
  {
    id: 'swap',
    name: 'Instant Crypto Swaps',
    badge: 'Crypto-to-Crypto',
    badgeColor: 'text-[#01C26E] bg-[#01C26E]/10 border-[#01C26E]/25',
    desc: 'Exchange one cryptocurrency for another in minutes, sent directly to your own wallet. No account needed and no deposits held, just a clear rate before you confirm.',
    features: ['488+ Supported Assets', 'Floating & Fixed Rates', 'Direct to Your Wallet', 'No Account Needed'],
    accentColor: '#01C26E',
    glowColor: 'rgba(1,194,110,0.12)',
    borderColor: 'border-[#01C26E]/20',
    hoverBorderColor: 'hover:border-[#01C26E]/50',
    ctaLabel: 'Start Swapping',
    ctaTab: 'swap',
    Logo: SwapLogo,
  },
  {
    id: 'fiat',
    name: 'Buy & Sell with Fiat',
    badge: 'NGN & GHS',
    badgeColor: 'text-accent bg-accent/10 border-accent/25',
    desc: 'Buy crypto with Naira or Cedis, or sell crypto and receive payment straight to your bank or mobile money. Clear rates and secure, verified payments every time.',
    features: ['Bank Transfer & Mobile Money', 'Fast Local Payouts', 'Clear Rates, No Hidden Fees', 'Secure Verified Payments'],
    accentColor: 'hsl(262 80% 65%)',
    glowColor: 'rgba(139,92,246,0.12)',
    borderColor: 'border-accent/20',
    hoverBorderColor: 'hover:border-accent/50',
    ctaLabel: 'Buy Crypto',
    ctaTab: 'buy',
    secondaryCtaLabel: 'Sell Crypto',
    secondaryCtaTab: 'sell',
    Logo: FiatLogo,
  },
  {
    id: 'tracking',
    name: 'Track Every Swap Live',
    badge: 'Live Status',
    badgeColor: 'text-accent bg-accent/10 border-accent/25',
    desc: 'Follow your order from deposit to completion in real time, with every stage updated live on your order page.',
    features: ['Real-Time Order Status', 'Track with Order ID Only', 'Email Status Updates', 'Order History with Account'],
    accentColor: 'hsl(262 80% 65%)',
    glowColor: 'rgba(139,92,246,0.12)',
    borderColor: 'border-accent/20',
    hoverBorderColor: 'hover:border-accent/50',
    ctaLabel: 'Track Order',
    href: '/track',
    Logo: TrackingLogo,
  },
];

export default function USProviders({ onSelectTab }) {
  const navigate = useNavigate();
  // Only NG + GH can Buy & Sell. Every other country is Swap only,
  // so they must not see the Buy & Sell card at all.
  // country = null while detecting: hide Buy & Sell until we know.
  const [country, setCountry] = useState(null);
  useEffect(() => {
    detectUserCountry()
      .then(code => setCountry((code || '').toUpperCase()))
      .catch(() => setCountry(''));
  }, []);
  const showFiat = country === 'NG' || country === 'GH';
  const visibleProviders = showFiat
    ? PROVIDERS.filter(p => p.id !== 'tracking')
    : PROVIDERS.filter(p => p.id !== 'fiat');

  return (
    <>
    <section className="py-12 sm:py-20 relative overflow-hidden">
      {/* Subtle background */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/4 w-80 h-80 bg-primary/5 rounded-full blur-3xl -translate-y-1/2" />
        <div className="absolute top-1/2 right-1/4 w-80 h-80 bg-accent/5 rounded-full blur-3xl -translate-y-1/2" />
      </div>

      <div className="relative max-w-5xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-full px-4 py-1.5 mb-4">
            <ShieldCheck className="w-3.5 h-3.5 text-primary" />
            <span className="text-xs font-semibold text-primary tracking-wide uppercase">Why SwapX</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-space font-bold text-foreground mb-4">
            {showFiat ? 'Swap, Buy and Sell in One Place' : 'Fast, Secure Crypto Swaps'}
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            {showFiat
              ? 'Real-time rates, direct wallet delivery, and fast local payments, all in one simple SwapX experience built around you.'
              : 'Real-time rates and direct wallet delivery in one simple SwapX experience, with no account needed to get started.'}
          </p>
        </motion.div>

        {/* Provider Cards */}
        <div className="grid md:grid-cols-2 gap-6 mb-10 items-stretch">
          {visibleProviders.map(({ id, name, badge, badgeColor, desc, features, accentColor, glowColor, borderColor, hoverBorderColor, ctaLabel, ctaTab, href, secondaryCtaLabel, secondaryCtaTab, Logo }, i) => (
            <motion.div
              key={id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              whileHover={{ y: -4, transition: { duration: 0.2 } }}
              className={`glass rounded-3xl p-6 border ${borderColor} ${hoverBorderColor} transition-all duration-300 cursor-pointer group relative overflow-hidden flex flex-col h-full`}
              style={{ '--glow': glowColor }}
              onClick={() => href ? navigate(href) : onSelectTab?.(ctaTab)}
            >
              {/* Glow on hover */}
              <div
                className="absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
                style={{ boxShadow: `inset 0 0 40px ${glowColor}, 0 0 30px ${glowColor}` }}
              />

              {/* Header row — same structure on both cards so titles and badges align */}
              <div className="flex items-start gap-4 mb-5 relative z-10">
                <Logo size={48} />
                <div className="flex-1 min-w-0">
                  <h3 className="font-space font-bold text-xl leading-tight text-foreground min-h-[28px] flex items-center">{name}</h3>
                  <span className={`inline-flex mt-2 text-[10px] px-2.5 py-0.5 rounded-full font-bold border ${badgeColor}`}>{badge}</span>
                </div>
              </div>

              {/* Description — flex-1 pushes features to the same level on both cards */}
              <p className="text-sm text-muted-foreground mb-5 leading-relaxed relative z-10 flex-1">{desc}</p>

              {id === 'tracking' && (
                <div className="relative z-10 bg-secondary/40 border border-border rounded-2xl px-4 py-3 mb-5">
                  <div className="flex items-start">
                    {['Deposit received', 'Exchange complete', 'Crypto sent'].map((stage, idx) => (
                      <div key={stage} className={`flex items-start ${idx < 2 ? 'flex-1' : ''}`}>
                        <div className="flex flex-col items-center gap-1.5 flex-shrink-0 w-16">
                          <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: accentColor }} />
                          <span className="text-[10px] leading-tight text-muted-foreground text-center">{stage}</span>
                        </div>
                        {idx < 2 && <div className="flex-1 h-px mt-[5px] mx-1" style={{ background: `${accentColor}55` }} />}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Features */}
              <ul className="space-y-2 mb-6 relative z-10">
                {features.map(f => (
                  <li key={f} className="flex items-center gap-2.5 text-sm text-foreground">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0" style={{ color: accentColor }} />
                    {f}
                  </li>
                ))}
              </ul>

              {/* CTAs — Buy & Sell are active, buttons go straight to those tabs */}
              <div className="relative z-10">
                {secondaryCtaLabel ? (
                  <div className="flex gap-2">
                    <button
                      onClick={e => { e.stopPropagation(); onSelectTab?.(ctaTab); }}
                      className="flex-1 h-10 rounded-xl text-sm font-semibold border transition-all duration-200 hover:opacity-90 px-2"
                      style={{ background: `${accentColor}18`, borderColor: `${accentColor}40`, color: accentColor }}
                    >
                      {ctaLabel}
                    </button>
                    <button
                      onClick={e => { e.stopPropagation(); onSelectTab?.(secondaryCtaTab); }}
                      className="flex-1 h-10 rounded-xl text-sm font-semibold bg-secondary border border-border text-foreground hover:border-border/80 transition-all duration-200 px-2"
                    >
                      {secondaryCtaLabel}
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={e => { e.stopPropagation(); href ? navigate(href) : onSelectTab?.(ctaTab); }}
                      className="flex-1 h-10 rounded-xl text-sm font-semibold transition-all duration-200 border"
                      style={{ background: `${accentColor}18`, borderColor: `${accentColor}40`, color: accentColor }}
                                  onMouseEnter={e => { e.currentTarget.style.background = 'hsl(186 100% 50%)'; e.currentTarget.style.color = '#04121a'; e.currentTarget.style.boxShadow = '0 0 0 2px #fff, 0 0 24px hsl(186 100% 50% / 0.9)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = `${accentColor}18`; e.currentTarget.style.color = accentColor; e.currentTarget.style.boxShadow = 'none'; }}
                    >
                      {ctaLabel}
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </div>

        {/* Trust Indicators */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="glass rounded-2xl border border-border px-4 sm:px-6 py-4 sm:py-5 mb-6"
        >
          <div className="flex flex-wrap items-center justify-center gap-x-5 sm:gap-x-8 gap-y-3 sm:gap-y-4">
            {TRUST_INDICATORS.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2">
                <Icon className="w-4 h-4 text-primary flex-shrink-0" />
                <span className="text-sm font-medium text-foreground">{label}</span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Footer note */}
        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3 }}
          className="text-center text-xs text-muted-foreground/70 max-w-2xl mx-auto leading-relaxed"
        >
          {showFiat
            ? 'From swap to payout, everything happens inside SwapX, with live order tracking from start to finish.'
            : 'Every swap happens inside SwapX, with live order tracking from start to finish.'}
        </motion.p>
      </div>
    </section>
    </>
  );
}
