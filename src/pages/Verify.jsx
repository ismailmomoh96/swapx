import { motion } from 'framer-motion';
import DojahKycWidget from '@/components/kyc/DojahKycWidget';

export default function Verify() {
  return (
    <main className="min-h-screen bg-background relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-accent/8 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-2xl mx-auto px-4 pt-24 pb-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <h1 className="text-3xl sm:text-4xl font-space font-bold mb-3">Identity Verification</h1>
          <p className="text-muted-foreground">
            Verify your identity to unlock higher transaction limits on SwapX.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass rounded-3xl p-6 sm:p-8 border border-border shadow-2xl"
        >
          <DojahKycWidget />
        </motion.div>
      </div>
    </main>
  );
}