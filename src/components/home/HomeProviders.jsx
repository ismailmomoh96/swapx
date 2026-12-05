import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ExternalLink, CheckCircle2, ShieldCheck, Zap, Globe, Clock, Lock, X, Mail } from 'lucide-react';

const TRUST_INDICATORS = [
  { icon: Lock,         label: 'SSL Secured' },
  { icon: ShieldCheck,  label: 'Non-Custodial' },
  { icon: Zap,          label: 'Real-Time Rates' },
  { icon: Globe,        label: 'Global Access' },
  { icon: Clock,        label: '24/7 Availability' },
];

function FixedFloatLogo({ size = 40 }) {
  return (
    <div style={{ width: size, height: size }} className="rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center flex-shrink-0 overflow-hidden"[STRIPPED 21 bytes]"0 0 40 40" width={size * 0.65} height={size * 0.65} fill="none">
        <circle cx="20" cy="20" r="10" stroke="hsl(186 100% 50%)" strokeWidth="3" opacity="0.9" />
        <path d="M14 20h12M20 14v12" stroke="hsl(186 100% 50%)" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function TransFiLogo({ size = 40 }) {
  return (
    <div style={{ width: size, height: size }} className="rounded-2xl bg-accent/15 border border-accent/30 flex items-center justify-center flex-shrink-0 overflow-hidden"[STRIPPED 21 bytes]"0 0 40 40" width={size * 0.65} height={size * 0.65} fill="none">
        <rect x="6" y="13" width="28" height="5" rx="2.5" fill="hsl(262 80% 65%)" opacity="0.9" />
        <rect x="6" y="22" width="20" height="5" rx="2.5" fill="hsl(262 80% 65%)" opacity="0.55" />
        <circle cx="32" cy="24.5" r="3.5" fill="hsl(262 80% 65%)" opacity="0.85" />
      </svg>
    </div>
  );
}

const PROVIDERS = [
  {
    id: 'fixedfloat',
    name: 'FixedFloat',
    badge: 'Crypto-to-Crypto',
    badgeColor: 'text-primary bg-primary/10 border-primary/25',
    tagline: 'Instant Crypto Swaps',
    desc: 'Swap between 100+ cryptocurrencies instantly with deep liquidity and competitive rates. Choose between floating and fixed exchange rates.',
    features: ['188+ supported assets', 'Float & fixed rate swaps', 'Best market rates', 'Deep liquidity access'],
    accentColor: 'hsl(186 100% 50%)',
    glowColor: 'rgba(0,255,255,0.10)',
    borderColor: 'border-primary/20',
    hoverBorderColor: 'hover:border-primary/50',
    Logo: FixedFloatLogo,
    comingSoon: false,
  },
  {
    id: 'transfi',
    name: 'TransFi',
    badge: 'Fiat On/Off Ramp',
    badgeColor: 'text-accent bg-accent/10 border-accent/25',
    tagline: 'Buy & Sell with Fiat',
    desc: 'Buy and sell cryptocurrency with trusted global payment infrastructure and compliance-first processing.',
    features: ['Buy crypto with fiat', 'Sell crypto to fiat', 'Global payment coverage', 'Secure & compliant processing'],
    accentColor: 'hsl(262 80% 65%)',
    glowColor: 'rgba(139,92,246,0.10)',
    borderColor: 'border-accent/20',
    hoverBorderColor: 'hover:border-accent/50',
    Logo: TransFiLogo,
    comingSoon: true,
    ctaLabel: 'Buy Crypto',
    secondaryCtaLabel: 'Sell Crypto',
    comingSoonNote: 'Fiat buy/sell services are launching soon. Join the waitlist to be notified when available.',
  },
];

function WaitlistModal({ open, onClose, type }) {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) return;

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/.netlify/functions/joinWaitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          type,
          source: 'home-providers',
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data?.error || 'Could not join the waitlist. Please try again.');
      }

      setSubmitted(true);
    } catch (err) {
      setError(err.message || 'Could not join the waitlist. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setEmail('');
    setSubmitted(false);
    setLoading(false);
    setError('');
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={handleClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.2 }}
            className="glass rounded-3xl border border-accent/30 p-6 w-full max-w-sm relative"
            onClick={e => e.stopPropagation()}
          >
            <button onClick={handleClose} className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors">
              <X className="w-5 h-5" />
            </button>

            {submitted ? (
              <div className="text-center py-4">
                <div className="w-12 h-12 rounded-full bg-accent/15 border border-accent/30 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-6 h-6 text-accent" />
                </div>
                <h3 className="font-space font-bold text-lg text-foreground mb-2">You're on the list!</h3>
                <p className="text-sm text-muted-foreground">We'll notify you at <span className="text-foreground font-medium">{email}</span> when fiat {type} launches.</p>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-2xl bg-accent/15 border border-accent/30 flex items-center justify-center">
                    <Mail className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <h3 className="font-space font-bold text-lg text-foreground">Join the Waitlist</h3>
                    <p className="text-xs text-muted-foreground">Fiat {type} — launching soon</p>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
                  Be the first to know when fiat {type} services go live on SwapX.
                </p>
                <form onSubmit={handleSubmit} className="space-y-3">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="w-full h-10 rounded-xl bg-secondary border border-border px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent/50 transition-colors"
                  />
                  {error && (
                    <p className="text-xs text-red-400 leading-relaxed">{error}</p>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-10 rounded-xl text-sm font-semibold transition-all duration-200 border disabled:opacity-60 disabled:cursor-not-allowed"
                    style={{ background: 'hsl(262 80% 65% / 0.18)', borderColor: 'hsl(262 80% 65% / 0.4)', color: 'hsl(262 80% 65%)' }}
                  >
                    {loading ? 'Joining...' : 'Notify Me'}
                  </button>
                </form>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function HomeProviders() {
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [waitlistType, setWaitlistType] = useState('buy');

  const openWaitlist = (type) => { setWaitlistType(type); setWaitlistOpen(true); };

  return (
    <>
    <section className="py-20 px-4 relative overflow-hidden">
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
            <span className="text-xs font-semibold text-primary tracking-wide uppercase">Infrastructure Partners</span>
          </div>
          <h2 className="text-3xl font-space font-bold text-foreground mb-4">
            Powered by Industry Leaders
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            SwapX intelligently routes transactions through trusted liquidity and payment partners to provide the best rates, fast execution, and compliant fiat access.
          </p>
        </motion.div>

        {/* Provider Cards */}
        <div className="grid md:grid-cols-2 gap-6 mb-10">
          {PROVIDERS.map((provider, i) => (
            <motion.div
              key={provider.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              whileHover={{ y: -4, transition: { duration: 0.2 } }}
              className={`glass rounded-3xl p-6 border ${provider.borderColor} ${provider.hoverBorderColor} transition-all duration-300 cursor-default group relative overflow-hidden flex flex-col`}
            >
              <div
                className="absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
                style={{ boxShadow: `inset 0 0 40px ${provider.glowColor}, 0 0 30px ${provider.glowColor}` }}
              />

              <div className="flex items-start gap-4 mb-5 relative z-10">
                <provider.Logo size={48} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <h3 className="font-space font-bold text-xl text-foreground">{provider.name}</h3>
                    <span className={`text- px-2.5 py-0.5 rounded-full font-bold border ${provider.badgeColor}`}>{provider.badge}</span>
                  </div>
                  <p className="text-sm font-medium text-muted-foreground">{provider.tagline}</p>
                </div>
                {!provider.comingSoon && (
                  <ExternalLink className="w-4 h-4 text-muted-foreground/40 group-hover:text-muted-foreground transition-colors flex-shrink-0 mt-1" />
                )}
              </div>

              <p className="text-sm text-muted-foreground mb-5 leading-relaxed relative z-10">{provider.desc}</p>

              <ul className="space-y-2 mb-6 relative z-10 flex-1">
                {provider.features.map(f => (
                  <li key={f} className="flex items-center gap-2.5 text-sm text-foreground">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0" style={{ color: provider.accentColor }} />
                    {f}
                  </li>
                ))}
              </ul>

              {provider.comingSoon && (
                <div className="relative z-10">
                  <div className="flex gap-2 mb-3">
                    <button
                      onClick={() => openWaitlist('buy')}
                      className="flex-1 h-10 rounded-xl text-sm font-semibold border transition-all duration-200 hover:opacity-90"
                      style={{ background: `${provider.accentColor}18`, borderColor: `${provider.accentColor}40`, color: provider.accentColor }}
                    >
                      {provider.ctaLabel} → Join Waitlist
                    </button>
                    <button
                      onClick={() => openWaitlist('sell')}
                      className="flex-1 h-10 rounded-xl text-sm font-semibold bg-secondary border border-border text-muted-foreground hover:text-foreground hover:border-border/80 transition-all duration-200"
                    >
                      {provider.secondaryCtaLabel} → Join Waitlist
                    </button>
                  </div>
                  <p className="text- text-muted-foreground/70 leading-relaxed text-center">{provider.comingSoonNote}</p>
                </div>
              )}
            </motion.div>
          ))}
        </div>

        {/* Trust Indicators */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="glass rounded-2xl border border-border px-6 py-5 mb-6"
        >
          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
            {TRUST_INDICATORS.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2">
                <Icon className="w-4 h-4 text-primary flex-shrink-0" />
                <span className="text-sm font-medium text-foreground">{label}</span>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3 }}
          className="text-center text-xs text-muted-foreground/70 max-w-2xl mx-auto leading-relaxed"
        >
          SwapX provides a unified interface while leveraging industry-leading partners for liquidity, exchange execution, and fiat payment processing.
        </motion.p>
      </div>
    </section>
    <WaitlistModal open={waitlistOpen} onClose={() => setWaitlistOpen(false)} type={waitlistType} />
    </>
  );
}
