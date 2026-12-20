import { motion } from 'framer-motion';
import CoinIcon from '@/components/us/CoinIcon';

const FEATURED = [
  { ticker: 'BTC',  name: 'Bitcoin' },
  { ticker: 'ETH',  name: 'Ethereum' },
  { ticker: 'SOL',  name: 'Solana' },
  { ticker: 'XRP',  name: 'XRP' },
  { ticker: 'LTC',  name: 'Litecoin' },
  { ticker: 'USDT', name: 'Tether' },
  { ticker: 'XMR',  name: 'Monero' },
  { ticker: 'DOGE', name: 'Dogecoin' },
];

function CoinPill({ ticker, name }) {
  return (
    <motion.div
      whileHover={{ scale: 1.05 }}
      className="flex items-center gap-2.5 bg-secondary/60 border border-border rounded-2xl px-4 py-3 cursor-default"
    >
      <CoinIcon ticker={ticker.toLowerCase()} legacyTicker={ticker.toLowerCase()} size={28} />
      <div>
        <p className="text-sm font-semibold text-foreground">{ticker}</p>
        <p className="text-xs text-muted-foreground">{name}</p>
      </div>
    </motion.div>
  );
}

export default function HomeSupportedCoins({ coins = [] }) {
  const total = Math.max(coins?.length || 0, 488);

  return (
    <section className="py-16 px-4">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-10"
        >
          <h2 className="text-2xl font-space font-bold text-foreground mb-2">
            Swap <span className="gradient-text">{total}+ Supported Assets</span>
          </h2>
          <p className="text-muted-foreground">All major coins and tokens supported across every major blockchain.</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3"
        >
          {FEATURED.map(coin => <CoinPill key={coin.ticker} {...coin} />)}
        </motion.div>
      </div>
    </section>
  );
}
