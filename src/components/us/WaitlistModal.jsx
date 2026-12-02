import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Mail, CheckCircle2, X, Loader2 } from 'lucide-react';

export default function WaitlistModal({ open, onClose, type = 'buy' }) {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const r = await fetch('/.netlify/functions/joinWaitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, type }),
      });
      const d = await r.json();
      setLoading(false);
      if (d?.alreadyExists) {
        setErrorMsg("You're already on the waitlist.");
        return;
      }
      if (d?.error) {
        setErrorMsg(d.error);
        return;
      }
      setSubmitted(true);
    } catch {
      setLoading(false);
      setErrorMsg('Something went wrong. Please try again.');
    }
  };

  const handleClose = () => { setEmail(''); setSubmitted(false); setErrorMsg(''); onClose(); };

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
                    onChange={e => { setEmail(e.target.value); setErrorMsg(''); }}
                    placeholder="Enter your email"
                    className="w-full h-10 rounded-xl bg-secondary border border-border px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent/50 transition-colors"
                  />
                  {errorMsg && <p className="text-xs text-destructive">{errorMsg}</p>}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-10 rounded-xl text-sm font-semibold transition-all duration-200 border flex items-center justify-center gap-2 disabled:opacity-60"
                    style={{ background: 'hsl(262 80% 65% / 0.18)', borderColor: 'hsl(262 80% 65% / 0.4)', color: 'hsl(262 80% 65%)' }}
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Notify Me'}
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
