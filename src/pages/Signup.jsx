import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/AuthContext';

export default function Signup() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) {
    navigate('/', { replace: true });
    return null;
  }

  const handleSignup = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim() } },
    });
    setLoading(false);

    if (error) {
      setError(error.message);
      return;
    }

    // Save profile row for AuthContext to load (best-effort, don't block signup if RLS blocks it)
    try {
      if (data?.user?.id) {
        await supabase.from('User').insert([{
          id: data.user.id,
          email: email.trim(),
          full_name: fullName.trim(),
        }]);
      }
    } catch (_) {}

    // If Supabase needs email confirmation, there will be no session yet
    if (!data?.session) {
      setSuccess('Account created! Check your email to confirm, then log in.');
      return;
    }
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h- flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-center">Sign Up</h1>
        <p className="text-sm text-muted-foreground text-center mt-2">Create your SwapX account</p>

        {error && (
          <div className="mt-4 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm px-3 py-2">
            {error}
          </div>
        )}
        {success && (
          <div className="mt-4 rounded-lg bg-green-500/10 border border-green-500/30 text-green-400 text-sm px-3 py-2">
            {success}
          </div>
        )}

        <form onSubmit={handleSignup} className="mt-6 space-y-4">
          <div>
            <label className="text-sm font-medium">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {loading ? 'Creating account...' : 'Sign Up'}
          </button>
        </form>

        <p className="text-sm text-center mt-5 text-muted-foreground">
          Already have an account?{' '}
          <Link to="/login" className="text-primary font-medium">Log In</Link>
        </p>
        <p className="text-sm text-center mt-2">
          <Link to="/" className="text-muted-foreground">← Back to Swap</Link>
        </p>
      </div>
    </div>
  );
}
