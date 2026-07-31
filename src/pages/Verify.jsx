import { motion } from 'framer-motion';
import DojahKycWidget from '@/components/kyc/DojahKycWidget';

export default function Verify() {
  return (
    <main className="min-h-screen bg-background">
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute top-20 right-1/4 w-80 h-80 bg-accent/8 rounded-full blur-3xl" />
        </div>

        <div className="relative max-w-md mx-auto px-4 pt-24 pb-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-6"
          >
            <h1 className="text-3xl font-space font-bold text-foreground">Identity Verification</h1>
            <p className="text-muted-foreground mt-2 text-sm">
              Verify your identity to unlock higher transaction limits and comply with regulations.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="glass rounded-3xl p-5 sm:p-6 border border-border shadow-2xl"
          >
            <DojahKycWidget
              verificationType={['bvn', 'nin', 'selfie']}
              onSuccess={() => {}}
              onError={() => {}}
            />
          </motion.div>
        </div>
      </section>
    </main>
  );
}