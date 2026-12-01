import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '@/lib/supabase';

function maskAddress(addr) {
  if (!addr || addr.length < 10) return addr;
  return addr.slice(0, 6) + '...' + addr.slice(-4);
}

const STATUS_COLORS = {
  NEW: 'text-yellow-400',
  PENDING: 'text-blue-400',
  EXCHANGE: 'text-purple-400',
  WITHDRAW: 'text-cyan-400',
  DONE: 'text-green-400',
  EXPIRED: 'text-muted-foreground',
  EMERGENCY: 'text-red-400',
};

export default function RecentSwaps() {
  const [orders, setOrders] = useState([]);

  useEffect(() => {
    const load = async () => {
      const { data, error } = await supabase
        .from('SwapOrder')
        .select('id, from_currency, to_currency, deposit_address, from_amount, status')
        .order('created_at', { ascending: false })
        .limit(8);
      if (!error && data) setOrders(data);
    };
    load();
  }, []);

  if (orders.length === 0) return null;

  return (
    <section className="py-10 px-4">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mb-6"
        >
          <h2 className="text-xl font-space font-bold text-foreground mb-1">Recent Swaps</h2>
          <p className="text-xs text-muted-foreground">Live anonymized transaction feed</p>
        </motion.div>

        <div className="glass rounded-2xl border border-border overflow-hidden">
          <div className="divide-y divide-border">
            <AnimatePresence>
              {orders.map((order, i) => (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-center justify-between px-4 py-3 hover:bg-secondary/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-semibold text-foreground">{order.from_currency}</span>
                      <ArrowRight className="w-3 h-3 text-muted-foreground" />
                      <span className="font-semibold text-primary">{order.to_currency}</span>
                    </div>
                    <span className="text-xs text-muted-foreground hidden sm:block">
                      {maskAddress(order.deposit_address)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground hidden md:block">
                      {order.from_amount} {order.from_currency}
                    </span>
                    <span className={`text-xs font-medium ${STATUS_COLORS[order.status] || 'text-muted-foreground'}`}>
                      {order.status}
                    </span>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
