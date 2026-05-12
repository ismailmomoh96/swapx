import { motion } from 'framer-motion';

const FEATURED = [
  { ticker: 'BTC', name: 'Bitcoin', color: '#F7931A' },
  { ticker: 'ETH', name: 'Ethereum', color: '#627EEA' },
  { ticker: 'SOL', name: 'Solana', color: '#9945FF' },
  { ticker: 'XRP', name: 'XRP', color: '#00AAE4' },
  { ticker: 'DOGE', name: 'Dogecoin', color: '#C2A633' },
  { ticker: 'ADA', name: 'Cardano', color: '#0033AD' },
  { ticker: 'LTC', name: 'Litecoin', color: '#A6A9AA' },
  { ticker: 'TRX', name: 'TRON', color: '#EF0027' },
];

function CoinPill({ ticker, name, color }) {
  const logo = `https://changenow.io/images/sprite/currencies/${ticker.toLowerCase()}.svg`;
  return (
    <motion.div
      whileHover={{ scale: 1.05 }}
      className="flex items-center gap-2.5 bg-secondary/60 border border-border rounded-2xl px-4 py-3 cursor-default"
    >
      <img src={logo} alt={name} className="w-7 h-7 rounded-full" onError={e => { e.target.style.display = 'none'; }} />
      <div>
        <p className="text-sm font-semibold text-foreground">{ticker}</p>
        <p className="text-[11px] text-muted-foreground">{name}</p>
      </div>
    </motion.div>
  );
}

export default function USSupportedCoins({ coins }) {
  const total = coins.length || 300;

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
            Trade <span className="gradient-text">{total}+ Cryptocurrencies</span>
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