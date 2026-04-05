import { Shield, Zap, Star, TrendingUp, RefreshCw } from 'lucide-react';
import { motion } from 'framer-motion';

function formatAmount(amount, precision = 8) {
  if (!amount) return null;
  const num = parseFloat(amount);
  if (isNaN(num)) return null;
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: precision,
  });
}

function getFloatRange(amount) {
  const num = parseFloat(amount);
  if (isNaN(num)) return null;
  return { low: num * 0.995, high: num * 1.005 };
}

export default function RateInfo({ rate, loading, fromCcy, toCcy, rateType }) {
  const toAmount = rate?.to?.amount;
  const precision = rate?.to?.precision || 8;
  const toAmountFormatted = formatAmount(toAmount, precision);
  const floatRange = rateType === 'float' && toAmount ? getFloatRange(toAmount) : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="mt-4 rounded-2xl border border-border overflow-hidden"
      style={{ background: 'hsl(var(--card) / 0.6)' }}
    >
      <div className="px-5 pt-5 pb-5 space-y-4">

        {/* A. Title */}
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          You will receive
        </p>

        {/* B. Main Amount */}
        {loading ? (
          <div className="flex items-center gap-3 h-10">
            <RefreshCw className="w-4 h-4 text-muted-foreground animate-spin" />
            <span className="text-sm text-muted-foreground">Calculating best rate…</span>
          </div>
        ) : toAmountFormatted ? (
          <>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-4xl font-space font-bold text-foreground leading-none">
                {toAmountFormatted}
              </span>
              <span className="text-lg font-semibold text-muted-foreground">{toCcy}</span>
            </div>

            {/* C. Estimated Range (float only) */}
            {floatRange && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground/70">Estimated range</p>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-sm text-foreground/60">
                    {formatAmount(floatRange.low, precision < 8 ? precision : 6)}
                    <span className="mx-1.5 text-muted-foreground/50">–</span>
                    {formatAmount(floatRange.high, precision < 8 ? precision : 6)}
                  </span>
                  <span className="text-xs text-muted-foreground/50">{toCcy}</span>
                </div>
                {/* Clarity note */}
                <p className="text-xs text-muted-foreground/60 leading-relaxed">
                  Amount may update slightly while your transaction confirms
                </p>
              </div>
            )}

            {/* Fixed rate clarity note */}
            {rateType === 'fixed' && (
              <p className="text-xs text-muted-foreground/60 leading-relaxed">
                This amount is guaranteed — it won't change after your order is created.
              </p>
            )}

            {/* Divider */}
            <div className="border-t border-border/60" />

            {/* D. Market Info + Fee Transparency */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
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
              <p className="text-[11px] text-muted-foreground/60">All fees included in rate</p>
            </div>

            {/* Divider */}
            <div className="border-t border-border/60" />

            {/* Trust Indicators + Exchange Rate */}
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-3">
                {[
                  { icon: Star, label: 'Best Rate' },
                  { icon: Shield, label: 'Secure' },
                  { icon: Zap, label: 'Fast' },
                ].map(({ icon: Icon, label }) => (
                  <div key={label} className="flex items-center gap-1">
                    <Icon className="w-3 h-3 text-muted-foreground/50" />
                    <span className="text-[11px] text-muted-foreground/60">{label}</span>
                  </div>
                ))}
              </div>

              {/* Exchange Rate */}
              {rate?.from?.rate && (
                <div className="flex items-center gap-1">
                  <TrendingUp className="w-3 h-3 text-muted-foreground/50" />
                  <span className="text-[11px] text-foreground/50 font-mono">
                    1 {fromCcy} ≈ {parseFloat(rate.from.rate).toFixed(6)} {toCcy}
                  </span>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="h-10 flex items-center">
            <span className="text-3xl font-space font-bold text-muted-foreground/30">—</span>
          </div>
        )}
      </div>
    </motion.div>
  );
}