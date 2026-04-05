import { Shield, Zap, TrendingUp, RefreshCw, Star } from 'lucide-react';
import { motion } from 'framer-motion';

const TRUST_BADGES = [
  { icon: Star, label: 'Best Rate' },
  { icon: Shield, label: 'Secure' },
  { icon: Zap, label: 'Fast Execution' },
];

function formatAmount(amount, precision = 8) {
  if (!amount) return null;
  const num = parseFloat(amount);
  if (isNaN(num)) return null;
  // Remove trailing zeros but keep meaningful decimals
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: precision,
  });
}

function getFloatRange(amount) {
  const num = parseFloat(amount);
  if (isNaN(num)) return null;
  // ±0.5% range for floating display
  const low = num * 0.995;
  const high = num * 1.005;
  return { low, high };
}

export default function RateInfo({ rate, loading, fromCcy, toCcy, rateType }) {
  const toAmount = rate?.to?.amount;
  const toAmountFormatted = formatAmount(toAmount, rate?.to?.precision || 8);
  const floatRange = rateType === 'float' && toAmount ? getFloatRange(toAmount) : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="mt-4 rounded-2xl border border-border overflow-hidden"
      style={{ background: 'hsl(var(--card) / 0.6)' }}
    >
      {/* Top section — "You will receive" */}
      <div className="px-5 pt-5 pb-4">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
          You will receive
        </p>

        {loading ? (
          <div className="flex items-center gap-3 h-12">
            <RefreshCw className="w-5 h-5 text-muted-foreground animate-spin" />
            <span className="text-sm text-muted-foreground">Calculating best rate…</span>
          </div>
        ) : toAmountFormatted ? (
          <>
            {rateType === 'fixed' ? (
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-4xl font-space font-bold leading-none" style={{ color: '#F59E0B' }}>
                  {toAmountFormatted}
                </span>
                <span className="text-lg font-semibold" style={{ color: '#F59E0B' }}>{toCcy}</span>
              </div>
            ) : floatRange ? (
              <div className="flex flex-col gap-1">
                <p className="text-xs text-muted-foreground">Estimated range</p>
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="text-xs" style={{ color: '#F59E0B' }}>
                    {formatAmount(floatRange.low, rate?.to?.precision || 6)}
                    <span className="mx-1.5">–</span>
                    {formatAmount(floatRange.high, rate?.to?.precision || 6)}
                  </span>
                  <span className="text-xs" style={{ color: '#F59E0B' }}>{toCcy}</span>
                </div>
              </div>
            ) : (
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-space font-bold text-foreground leading-none">
                  {toAmountFormatted}
                </span>
                <span className="text-lg font-semibold text-muted-foreground">{toCcy}</span>
              </div>
            )}

            <p className="text-xs mt-2" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Amount may update slightly while your transaction confirms
            </p>
          </>
        ) : (
          <div className="h-12 flex items-center">
            <span className="text-3xl font-space font-bold text-muted-foreground/30">—</span>
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="mx-5 border-t border-border" />

      {/* Rate type info row */}
      <div className="px-5 py-3 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          {rateType === 'fixed' ? (
            <>
              <span className="text-xs font-semibold text-foreground">Guaranteed amount</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-medium">
                Includes all fees
              </span>
            </>
          ) : (
            <>
              <span className="text-xs font-semibold text-foreground">Best market rate</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                Lower fee
              </span>
            </>
          )}
        </div>
        <span className="text-xs text-muted-foreground">All fees included in rate</span>
      </div>

      {/* Divider */}
      <div className="mx-5 border-t border-border" />

      {/* Trust badges */}
      <div className="px-5 py-3 flex items-center gap-3 flex-wrap">
        {TRUST_BADGES.map(({ icon: Icon, label }) => (
          <div key={label} className="flex items-center gap-1.5">
            <Icon className="w-3 h-3 text-primary" />
            <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
          </div>
        ))}
        {rate?.from?.rate && (
          <div className="ml-auto flex items-center gap-1.5">
            <TrendingUp className="w-3 h-3 text-muted-foreground" />
            <span className="text-[11px] text-muted-foreground font-mono">
              1 {fromCcy} ≈ {parseFloat(rate.from.rate).toFixed(6)} {toCcy}
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
}