import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, CheckCircle2, RefreshCw, Calendar, User, Building2, Loader2 } from 'lucide-react';
import DojahKycWidget from '@/components/kyc/DojahKycWidget';
import VerificationTypeModal from '@/components/kyc/VerificationTypeModal';
import { useKycStatus } from '@/hooks/useKycStatus';
import { supabase } from '@/lib/supabase';

function formatDate(d) {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return String(d);
  }
}

export default function Verify() {
  const { verified, loading, record, refresh } = useKycStatus();
  const [reverify, setReverify] = useState(false);
  const [pendingType, setPendingType] = useState(null);
  const [selectOpen, setSelectOpen] = useState(false);

  // Tell Profile + Dropdown + Sidebar that user is verified.
  // They all check these 3 places: user_metadata.kyc_verified, user_metadata.verified, localStorage swapx_verified
  useEffect(() => {
    if (verified) {
      localStorage.setItem('swapx_verified', 'true');
      // Save to account too, so it stays Verified on another browser/device
      supabase.auth.updateUser({ data: { kyc_verified: true, verified: true } }).catch(() => {});
    }
  }, [verified]);

  const isBusiness = record?.verification_type === 'business';
  const typeLabel = isBusiness ? 'Business' : 'Personal';
  const TypeIcon = isBusiness ? Building2 : User;

  const openSelection = () => setSelectOpen(true);
  const handleSelectContinue = (type) => { setSelectOpen(false); setPendingType(type); };
  const handleSelectCancel = () => { setSelectOpen(false); setReverify(false); };
  const handleVerified = () => {
    // Set flag immediately when Dojah says verified, don't wait for refresh
    localStorage.setItem('swapx_verified', 'true');
    supabase.auth.updateUser({ data: { kyc_verified: true, verified: true } }).catch(() => {});
    refresh(); setReverify(false); setPendingType(null);
  };

  const showWidget = pendingType !== null;
  const showStatusCard = !loading && verified && !reverify && !showWidget;

  return (
    <main className="min-h-screen bg-background relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-accent/8 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-2xl mx-auto px-4 pt-24 pb-16">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl font-space font-bold mb-3">Identity Verification</h1>
          <p className="text-muted-foreground">Verify your identity to unlock higher transaction limits on SwapX.</p>
        </motion.div>

        {loading ? (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="glass rounded-3xl p-6 sm:p-8 border border-border shadow-2xl">
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Loader2 className="w-8 h-8 text-primary animate-spin mb-3" />
              <p className="text-sm text-muted-foreground">Checking verification status…</p>
            </div>
          </motion.div>
        ) : showStatusCard ? (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="glass rounded-3xl p-6 sm:p-8 border border-border shadow-2xl">
            <div className="flex flex-col items-center text-center mb-6">
              <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 16 }} className="w-16 h-16 rounded-full bg-emerald-500/15 flex items-center justify-center mb-4 ring-4 ring-emerald-500/10">
                <CheckCircle2 className="w-9 h-9 text-emerald-400" />
              </motion.div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-semibold border border-emerald-500/25 mb-2">Verified</span>
              <h2 className="text-xl font-space font-semibold text-foreground">Your identity is verified</h2>
              <p className="text-sm text-muted-foreground mt-1">You can buy and sell without re-verifying.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
              <div className="bg-secondary/40 rounded-xl p-4 border border-border">
                <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5" /> Verification Status</p>
                <p className="text-sm font-semibold text-emerald-400">Verified</p>
              </div>
              <div className="bg-secondary/40 rounded-xl p-4 border border-border">
                <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1.5"><TypeIcon className="w-3.5 h-3.5" /> Verification Type</p>
                <p className="text-sm font-semibold text-foreground">{typeLabel}</p>
              </div>
              <div className="bg-secondary/40 rounded-xl p-4 border border-border sm:col-span-2">
                <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Verification Date</p>
                <p className="text-sm font-semibold text-foreground">{formatDate(record?.created_date)}</p>
              </div>
            </div>

            <button onClick={openSelection} className="w-full inline-flex items-center justify-center gap-2 text-sm font-medium rounded-xl px-5 py-3 border border-border hover:border-primary/40 hover:bg-secondary/60 transition-colors text-foreground">
              <RefreshCw className="w-4 h-4" /> Re-verify
            </button>
          </motion.div>
        ) : showWidget ? (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="glass rounded-3xl p-6 sm:p-8 border border-border shadow-2xl">
            <DojahKycWidget verificationType={pendingType} onVerified={handleVerified} />
          </motion.div>
        ) : (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="glass rounded-3xl p-6 sm:p-8 border border-border shadow-2xl">
            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-2xl bg-primary/15 flex items-center justify-center mb-4">
                <ShieldCheck className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-xl font-space font-semibold text-foreground mb-2">Verify your identity</h2>
              <p className="text-sm text-muted-foreground mb-6 max-w-sm">To use Buy and Sell services, please verify your account. Choose between a Personal or Business verification to continue.</p>
              <button onClick={openSelection} className="inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground font-semibold rounded-xl px-6 py-3 hover:bg-primary/90 transition-colors w-full sm:w-auto">
                <ShieldCheck className="w-4 h-4" /> Start Verification
              </button>
            </div>
          </motion.div>
        )}

        <VerificationTypeModal open={selectOpen} onContinue={handleSelectContinue} onCancel={handleSelectCancel} />
      </div>
    </main>
  );
}
