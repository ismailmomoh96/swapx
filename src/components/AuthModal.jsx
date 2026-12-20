import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, LogIn, UserPlus } from 'lucide-react';
import { supabase } from '@/lib/supabase';

// Login / Sign Up popup: page behind is blurred, form card stays sharp.
// mode: 'login' | 'signup'. onSwitch(mode) swaps between the two.
export default function AuthModal({ mode, onClose, onSwitch }) {
  const isSignup = mode === 'signup';
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  // Clear passwords/messages when swapping Login <-> Sign Up
  useEffect(() => {
    setError(''); setSuccess('');
    setPassword(''); setConfirmPassword('');
    setShowPassword(false); setShowConfirmPassword(false);
    setAcceptedTerms(false);
  }, [mode]);

  // Esc closes, background does not scroll while popup is open
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');

    if (!isSignup) {
      setLoading(true);
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      setLoading(false);
      if (error) { setError(error.message); return; }
      onClose(); // stay on the page the user was on
      return;
    }

    if (!acceptedTerms) {
      setError('Please tick the box to agree to the Terms of Service, AML Policy and Privacy Policy.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please type the same password in both fields.');
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim(), terms_accepted: true } },
    });
    setLoading(false);
    if (error) { setError(error.message); return; }

    try {
      if (data?.user?.id) {
        await supabase.from('User').insert([{
          id: data.user.id,
          email: email.trim(),
          full_name: fullName.trim(),
        }]);
      }
    } catch (_) {}

    if (!data?.session) {
      setSuccess('Account created! Check your email to confirm, then log in.');
      return;
    }
    onClose();
  };

  const inputClass = 'mt-1.5 h-11 w-full rounded-xl border border-border bg-background/60 px-3.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20';

  return (
    <div
      className="fixed inset-0 z-40 flex items-start sm:items-center justify-center overflow-y-auto bg-black/60 backdrop-blur-md px-4 pt-20 pb-6"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18 }}
        className="relative w-full max-w-md rounded-2xl border border-border bg-card/95 p-6 sm:p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-primary/15 p-2.5 text-primary">
            {isSignup ? <UserPlus className="w-5 h-5" /> : <LogIn className="w-5 h-5" />}
          </div>
          <div>
            <h1 className="font-space text-xl font-bold leading-tight">{isSignup ? 'Sign Up' : 'Log In'}</h1>
            <p className="text-sm text-muted-foreground">{isSignup ? 'Create your SwapX account' : 'Welcome back to SwapX'}</p>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm px-3 py-2">{error}</div>
        )}
        {success && (
          <div className="mt-4 rounded-lg bg-green-500/10 border border-green-500/30 text-green-400 text-sm px-3 py-2">{success}</div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {isSignup && (
            <div>
              <label className="text-sm font-medium">Full Name</label>
              <input
                type="text" required autoComplete="name"
                value={fullName} onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name" className={inputClass}
              />
            </div>
          )}
          <div>
            <label className="text-sm font-medium">Email</label>
            <input
              type="email" required autoComplete="email"
              value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com" className={inputClass}
            />
          </div>
          <div>
            <label className="text-sm font-medium">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'} required minLength={isSignup ? 6 : undefined}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder={isSignup ? 'At least 6 characters' : 'Your password'}
                className={`${inputClass} pr-16`}
              />
              <button
                type="button" onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-medium text-primary px-2 py-1"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          {isSignup && (
            <div>
              <label className="text-sm font-medium">Confirm Password</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'} required minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Type the same password again"
                  className={`${inputClass} pr-16`}
                />
                <button
                  type="button" onClick={() => setShowConfirmPassword((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-medium text-primary px-2 py-1"
                >
                  {showConfirmPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {confirmPassword && password !== confirmPassword && (
                <p className="text-xs text-red-400 mt-1">Passwords do not match.</p>
              )}
            </div>
          )}
          {isSignup && (
            <label className="flex items-start gap-2.5 text-sm text-muted-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary cursor-pointer"
              />
              <span>
                I agree to the{' '}
                <a href="/terms" target="_blank" rel="noreferrer" className="text-primary font-medium hover:underline">Terms of Service</a>
                {', '}
                <a href="/aml" target="_blank" rel="noreferrer" className="text-primary font-medium hover:underline">AML Policy</a>
                {' '}and{' '}
                <a href="/privacy" target="_blank" rel="noreferrer" className="text-primary font-medium hover:underline">Privacy Policy</a>
              </span>
            </label>
          )}
          <button
            type="submit" disabled={loading}
            className="h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {loading ? (isSignup ? 'Creating account...' : 'Logging in...') : (isSignup ? 'Sign Up' : 'Log In')}
          </button>
        </form>

        <p className="text-sm text-center mt-5 text-muted-foreground">
          {isSignup ? 'Already have an account? ' : "Don't have an account? "}
          <button
            type="button"
            onClick={() => onSwitch(isSignup ? 'login' : 'signup')}
            className="text-primary font-medium hover:underline"
          >
            {isSignup ? 'Log In' : 'Sign Up'}
          </button>
        </p>
      </motion.div>
    </div>
  );
}