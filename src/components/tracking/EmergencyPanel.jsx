import { useState, useEffect } from 'react';
import { AlertTriangle, RefreshCw, Undo2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { motion } from 'framer-motion';

const AUTO_CONTINUE_SECONDS = 12;

export default function EmergencyPanel({ order, onResolved }) {
  const [choice, setChoice] = useState(null); // null | 'CONTINUE' | 'REFUND'
  const [refundAddress, setRefundAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState(AUTO_CONTINUE_SECONDS);

  // Auto-continue countdown
  useEffect(() => {
    if (choice) return;
    if (countdown <= 0) {
      handleResolve('CONTINUE');
      return;
    }
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown, choice]);

  const handleResolve = async (selectedChoice) => {
    if (loading) return;
    setChoice(selectedChoice);
    setLoading(true);
    setError('');

    try {
      const params = {
        id: order.order_id,
        token: order.token,
        choice: selectedChoice,
      };
      if (selectedChoice === 'REFUND' && refundAddress.trim()) {
        params.address = refundAddress.trim();
      }

      const res = await base44.functions.invoke('fixedfloat', {
        action: 'emergency',
        params,
      });

      if (res.data?.code === 0) {
        onResolved?.();
      } else {
        setError(res.data?.msg || 'Emergency action failed. Please try again.');
        setChoice(null);
      }
    } catch {
      setError('Request failed. Please try again.');
      setChoice(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-destructive/5 border border-destructive/30 rounded-2xl p-5 space-y-4"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-space font-semibold text-foreground">Emergency — Action Required</p>
          <p className="text-sm text-muted-foreground mt-0.5">
            A deposit issue was detected (overpayment or rate change). Choose how to proceed.
          </p>
        </div>
      </div>

      {error && (
        <p className="text-sm text-destructive bg-destructive/10 rounded-xl px-3 py-2">{error}</p>
      )}

      {/* Continue Option */}
      <div className="bg-secondary/50 rounded-xl p-4 border border-border space-y-2">
        <p className="text-sm font-medium text-foreground">Continue Swap</p>
        <p className="text-xs text-muted-foreground">Proceed with the received amount at the current rate. Recommended.</p>
        <Button
          onClick={() => handleResolve('CONTINUE')}
          disabled={loading}
          className="w-full h-10 text-sm"
        >
          {loading && choice === 'CONTINUE' ? (
            <Loader2 className="w-4 h-4 animate-spin mr-2" />
          ) : (
            <RefreshCw className="w-4 h-4 mr-2" />
          )}
          Continue Swap {!choice && countdown > 0 ? `(auto in ${countdown}s)` : ''}
        </Button>
      </div>

      {/* Refund Option */}
      <div className="bg-secondary/50 rounded-xl p-4 border border-border space-y-2">
        <p className="text-sm font-medium text-foreground">Request Refund</p>
        <p className="text-xs text-muted-foreground">Return funds to a {order.from_currency} address.</p>
        <input
          value={refundAddress}
          onChange={e => setRefundAddress(e.target.value)}
          placeholder={`Enter ${order.from_currency} refund address`}
          className="w-full bg-secondary border border-border rounded-xl px-3 py-2.5 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
        />
        <Button
          variant="outline"
          onClick={() => handleResolve('REFUND')}
          disabled={loading || !refundAddress.trim()}
          className="w-full h-10 text-sm"
        >
          {loading && choice === 'REFUND' ? (
            <Loader2 className="w-4 h-4 animate-spin mr-2" />
          ) : (
            <Undo2 className="w-4 h-4 mr-2" />
          )}
          Request Refund
        </Button>
      </div>
    </motion.div>
  );
}