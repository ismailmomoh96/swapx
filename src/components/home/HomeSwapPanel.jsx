import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeftRight } from 'lucide-react';
import SwapWidget from '@/components/swap/SwapWidget';
import OrderDeposit from '@/components/swap/OrderDeposit';

export default function HomeSwapPanel({ coins, isRestricted }) {
  const [createdOrder, setCreatedOrder] = useState(null);

  return (
    <div className="w-full">
      {/* Tab header — matches USActionPanel style but single tab */}
      <div className="flex gap-1 mb-6 bg-secondary/60 rounded-2xl p-1 border border-border">
        <div className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-semibold bg-card text-foreground shadow-sm border border-border">
          <ArrowLeftRight className="w-4 h-4 text-primary" />
          {createdOrder ? 'Send Deposit' : 'Swap Crypto'}
        </div>
      </div>

      {isRestricted ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto">
            <span className="text-2xl">🚫</span>
          </div>
          <p className="font-space font-bold text-foreground">Service Unavailable in Your Region</p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Due to liquidity provider restrictions, SwapX cannot process swaps from your location.
          </p>
          <p className="text-xs text-muted-foreground/60">You can still track existing orders and contact support.</p>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {createdOrder ? (
            <motion.div key="deposit" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.15 }}>
              <OrderDeposit order={createdOrder} coins={coins} />
              <button
                onClick={() => setCreatedOrder(null)}
                className="mt-4 w-full text-sm text-muted-foreground hover:text-foreground transition-colors py-2"
              >
                ← Start a new swap
              </button>
            </motion.div>
          ) : (
            <motion.div key="swap" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.15 }}>
              <SwapWidget coins={coins} onOrderCreated={(order) => setCreatedOrder(order)} />
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}