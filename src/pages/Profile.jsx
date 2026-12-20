import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { supabase } from '@/lib/supabase';

export default function Profile() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [editEmail, setEditEmail] = useState(false);
  const [editPass, setEditPass] = useState(false);
  const [newEmail, setNewEmail] = useState(user?.email || '');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [msg, setMsg] = useState('');
  const [notify, setNotify] = useState(localStorage.getItem('swapx_notify') !== 'false');

  useEffect(() => { if (location.search.includes('change=password')) setEditPass(true); }, [location.search]);

  // KYC ONLY - Verified = passed ID check on /verify. Email confirmed does NOT mean Verified.
  const verified = user?.user_metadata?.kyc_verified === true || user?.user_metadata?.verified === true || localStorage.getItem('swapx_verified') === 'true';

  if (!user) return <div className="p-8 text-center text-muted-foreground">Please <Link to="/login" className="text-primary">login</Link> to view profile.</div>;

  const saveEmail = async () => {
    setMsg('');
    const { error } = await supabase.auth.updateUser({ email: newEmail });
    if (error) setMsg(error.message);
    else { setMsg('Check your new email to confirm.'); setEditEmail(false); }
  };

  const savePass = async () => {
    setMsg('');
    if (newPass.length < 6) return setMsg('Password must be 6+ characters.');
    if (newPass !== confirmPass) return setMsg('Passwords do not match.');
    const { error } = await supabase.auth.updateUser({ password: newPass });
    if (error) setMsg(error.message);
    else { setMsg('Password updated.'); setEditPass(false); setNewPass(''); setConfirmPass(''); }
  };

  const toggleNotify = () => {
    const v = !notify; setNotify(v); localStorage.setItem('swapx_notify', String(v));
  };

  return (
    <div className="max-w-6xl mx-auto px-4 pt-24 pb-6 flex flex-col md:flex-row gap-8 text-foreground">
      {/* LEFT SIDEBAR */}
      <div className="w-full md:w-60 shrink-0">
        <div className="space-y-1 md:border-r md:border-border md:pr-6">
          <Link to="/profile" className="block px-3 py-2.5 rounded-lg bg-primary/10 text-primary text-sm font-medium">👤 Personal data</Link>
          <Link to="/my-orders" className="block px-3 py-2.5 rounded-lg hover:bg-secondary text-sm text-muted-foreground hover:text-foreground">📦 Orders history</Link>
          <Link to="/verify" className="block px-3 py-2.5 rounded-lg hover:bg-secondary text-sm text-muted-foreground hover:text-foreground">{verified ? "✅ Verified" : "🔒 Verify"}</Link>
          <button onClick={() => setEditPass(true)} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-secondary text-sm text-muted-foreground hover:text-foreground">🔑 Change Password</button>
          <button onClick={async () => { await signOut(); navigate('/'); }} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-secondary text-sm text-red-500">🚪 Sign out</button>
        </div>
      </div>

      {/* RIGHT - same place as FixedFloat */}
      <div className="flex-1 min-w-0">
        <h1 className="text-[26px] leading-tight font-bold text-foreground mb-4">Account info</h1>

        {/* CARD - dividers go edge to edge, every row uses same grid */}
        <div className="bg-card text-card-foreground border border-border rounded-xl overflow-hidden">
          {/* Row 0: Dates - 2 equal columns, same baseline */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 px-6 py-4 border-b border-border">
            <p className="text-xs text-muted-foreground leading-5"><span className="text-foreground/70">Registration date:</span> {user.created_at ? new Date(user.created_at).toLocaleString() : '-'}</p>
            <p className="text-xs text-muted-foreground leading-5"><span className="text-foreground/70">Last visit:</span> {user.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString() : '-'}</p>
          </div>

          {/* Row 1: Status - EXACTLY like screenshot when NOT verified, green only when verified */}
          <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-2 px-6 py-4 border-b border-border">
            <p className="text-sm text-muted-foreground">Status</p>
            {verified ? (
              <div className="flex items-center gap-2">
                <span className="text-xs px-2 py-1 rounded-full bg-green-500/20 text-green-600 dark:text-green-400">✓ Verified</span>
                {/* NO Verify Now link when verified */}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs px-2 py-1 rounded-full bg-yellow-500/20 text-yellow-600 dark:text-yellow-400">Not Verified</span>
                <Link to="/verify" className="text-xs text-primary underline">Verify Now →</Link>
              </div>
            )}
          </div>

          {/* Row 2: Email - label | value | button - same 160px label column */}
          <div className="px-6 py-4 border-b border-border">
            {!editEmail ? (
              <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr_auto] items-center gap-2">
                <p className="text-sm text-muted-foreground">Email</p>
                <p className="text-sm leading-5 break-all">{user.email}</p>
                <button onClick={() => setEditEmail(true)} className="bg-primary text-primary-foreground text-sm px-5 py-1.5 rounded-md justify-self-start sm:justify-self-end w-[72px] text-center">Edit</button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-2">
                <p className="text-sm text-muted-foreground">Email</p>
                <div className="flex gap-2 flex-wrap">
                  <input value={newEmail} onChange={e => setNewEmail(e.target.value)} className="flex-1 min-w-[180px] bg-background border border-border rounded px-3 py-1.5 text-sm" />
                  <button onClick={saveEmail} className="bg-primary text-primary-foreground text-sm px-4 rounded">Save</button>
                  <button onClick={() => setEditEmail(false)} className="text-sm text-muted-foreground">Cancel</button>
                </div>
              </div>
            )}
          </div>

          {/* Row 3: Password - same grid, same button width */}
          <div className="px-6 py-4 border-b border-border">
            <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr_auto] items-center gap-2">
              <p className="text-sm text-muted-foreground">Password</p>
              <p className="text-sm leading-5">********</p>
              {!editPass && <button onClick={() => setEditPass(true)} className="bg-primary text-primary-foreground text-sm px-5 py-1.5 rounded-md justify-self-start sm:justify-self-end w-[72px] text-center">Edit</button>}
            </div>
            {editPass && (
              <div className="mt-3 sm:pl-[160px] space-y-2">
                <div className="flex gap-2">
                  <input type={showPass ? 'text' : 'password'} placeholder="New password" value={newPass} onChange={e => setNewPass(e.target.value)} className="flex-1 bg-background border border-border rounded px-3 py-2 text-sm" />
                  <button onClick={() => setShowPass(!showPass)} className="text-sm px-3 border border-border rounded">{showPass ? 'Hide' : 'Show'}</button>
                </div>
                <input type={showPass ? 'text' : 'password'} placeholder="Confirm new password" value={confirmPass} onChange={e => setConfirmPass(e.target.value)} className="w-full bg-background border border-border rounded px-3 py-2 text-sm" />
                <div className="flex gap-2">
                  <button onClick={savePass} className="bg-primary text-primary-foreground text-sm px-4 py-1.5 rounded">Save Password</button>
                  <button onClick={() => setEditPass(false)} className="text-sm text-muted-foreground">Cancel</button>
                </div>
              </div>
            )}
          </div>

          {/* Row 4: Notifications - same grid, orange note lines up under checkbox text */}
          <div className="px-6 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] items-start gap-2">
              <p className="text-sm text-muted-foreground pt-0.5">Notifications</p>
              <div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={notify} onChange={toggleNotify} className="accent-primary w-4 h-4 shrink-0" />
                  <span className="text-sm leading-5 font-medium">Receive email notifications about order status changes</span>
                </label>
                <p className="text-xs text-orange-500 mt-1.5 leading-5 pl-6">If this option is disabled, you will not receive emails when creating an order and changing the status of an order containing detailed information about the entered data.</p>
              </div>
            </div>
          </div>

          {msg && <p className="text-sm text-yellow-600 dark:text-yellow-400 px-6 pb-4">{msg}</p>}
        </div>
      </div>
    </div>
  );
}
