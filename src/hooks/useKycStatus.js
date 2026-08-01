import { useState, useCallback, useEffect } from 'react';
import { base44 } from '@/api/base44Client';

/**
 * Checks whether the currently authenticated user has a successful KYC
 * verification on record (KycVerification entity, status === 'success').
 *
 * Used by the Buy/Sell flows to decide whether to skip the KYC gate.
 * `refresh()` returns the latest boolean so callers can await it inline.
 */
export function useKycStatus() {
  const [verified, setVerified] = useState(false);
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);

  const check = useCallback(async () => {
    setLoading(true);
    try {
      const me = await base44.auth.me().catch(() => null);
      if (!me?.email) { setVerified(false); setRecord(null); return false; }
      const records = await base44.entities.KycVerification.filter(
        { user_email: me.email, status: 'success' },
        '-created_date',
        1
      );
      const rec = Array.isArray(records) && records.length > 0 ? records[0] : null;
      setVerified(!!rec);
      setRecord(rec);
      return !!rec;
    } catch (e) {
      console.error('[KYC] status check failed:', e);
      setVerified(false); setRecord(null);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { check(); }, [check]);

  // `record` exposes the latest successful verification (type, date) so the
  // Verify page and badges can surface details sourced from the database —
  // not just a boolean held in the browser session.
  return { verified, loading, record, refresh: check };
}