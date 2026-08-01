import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import { useKycStatus } from '@/hooks/useKycStatus';

/**
 * Small green "Verified" pill shown in the authenticated user area (navbar /
 * profile) once the user has a successful KYC verification on record.
 * Renders nothing while the check is in flight or the user is unverified.
 */
export default function VerifiedBadge({ className = '' }) {
  const { verified, loading } = useKycStatus();
  return (
    <AnimatePresence>
      {!loading && verified && (
        <motion.span
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-semibold border border-emerald-500/25 whitespace-nowrap ${className}`}
        >
          <ShieldCheck className="w-3.5 h-3.5" /> Verified
        </motion.span>
      )}
    </AnimatePresence>
  );
}