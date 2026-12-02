import { useState, useCallback, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';

/**
 * Checks whether the currently authenticated user has a successful KYC
 * verification on record (KycVerification table, status === 'success').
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
      const { data: { user } } = await supabase.auth.getUser();
      const email = user?.email;
      if (!email) { setVerified(false); setRecord(null); return false; }

      const { data, error } = await supabase
        .from('KycVerification')
        .select('*')
        .eq('user_email', email)
        .eq('status', 'success')
        .order('created_date', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;

      const rec = data || null;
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
