import { Clock, TrendingUp, Zap, RefreshCw } from 'lucide-react';
import { motion } from 'framer-motion';

export default function RateInfo({ primaryRate, fallbackRate, loading, fromCcy, toCcy, ffType, usingFallback }) {
  const activeRate = usingFallback ? fallbackRate : primaryRate;

  if (!activeRate && !loading) return null;

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      className="mt-3"
    >
      {loading ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <RefreshCw className="w-3 h-3 animate-spin" />
          <span>Fetching rates from both providers...</span>
        </div>
      ) : activeRate ? (
        <div className="bg-secondary/50 rounded-xl p-3 space-y-2">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <TrendingUp className="w-3 h-3 text-primary" />
              <span className="text-muted-foreground">You receive:</span>
              <span className="text-foreground font-medium">
                ~{parseFloat(activeRate.toAmount).toFixed(6)} {toCcy}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="w-3 h-3 text-accent" />
              <span className="text-muted-foreground">~3–10 min</span>
            </div>
            {activeRate.minAmount > 0 && (
              <div className="flex items-center gap-1.5 col-span-2">
                <Zap className="w-3 h-3 text-yellow-400" />
                <span className="text-muted-foreground">Min:</span>
                <span className="text-foreground font-medium">{activeRate.minAmount} {fromCcy}</span>
                {activeRate.maxAmount && (
                  <>
                    <span className="text-muted-foreground ml-2">Max:</span>
                    <span className="text-foreground font-medium">{activeRate.maxAmount} {fromCcy}</span>
                  </>
                )}
              </div>
            )}
          </div>
          {!usingFallback && ffType === 'float' && (
            <p className="text-xs text-yellow-400/80">⚡ Floating rate — final amount may vary slightly</p>
          )}
          {!usingFallback && ffType === 'fixed' && (
            <p className="text-xs text-primary/80">🔒 Fixed rate — guaranteed output amount</p>
          )}
        </div>
      ) : null}
    </motion.div>
  );
}