import { CheckCircle2, Clock, ArrowRight, Loader2, AlertTriangle, ExternalLink, Copy, CheckCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import { useState } from 'react';

const STEPS = [
  { key: 'NEW', label: 'Order Created', desc: 'Waiting for your deposit' },
  { key: 'PENDING', label: 'Awaiting Deposit', desc: 'We are watching for your transaction' },
  { key: 'EXCHANGE', label: 'Exchanging', desc: 'Swapping your funds at best rate' },
  { key: 'WITHDRAW', label: 'Sending', desc: 'Sending to your destination wallet' },
  { key: 'DONE', label: 'Completed', desc: 'Swap successfully completed!' },
];

const STATUS_ORDER = { NEW: 0, PENDING: 1, EXCHANGE: 2, WITHDRAW: 3, DONE: 4 };

function TxHash({ hash, network }) {
  const [copied, setCopied] = useState(false);
  if (!hash) return null;

  const explorerUrls = {
    BTC: `https://mempool.space/tx/${hash}`,
    ETH: `https://etherscan.io/tx/${hash}`,
    SOL: `https://solscan.io/tx/${hash}`,
    DEFAULT: `#`,
  };
  const url = explorerUrls[network] || explorerUrls.DEFAULT;

  const copy = () => {
    navigator.clipboard.writeText(hash);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex items-center gap-2 bg-secondary/50 rounded-lg px-3 py-2">
      <p className="font-mono text-xs text-muted-foreground flex-1 truncate">{hash}</p>
      <button onClick={copy} className="flex-shrink-0">
        {copied ? <CheckCheck className="w-3.5 h-3.5 text-primary" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
      </button>
      {url !== '#' && (
        <a href={url} target="_blank" rel="noopener noreferrer">
          <ExternalLink className="w-3.5 h-3.5 text-muted-foreground hover:text-primary transition-colors" />
        </a>
      )}
    </div>
  );
}

export default function OrderStatus({ order }) {
  if (!order) return null;

  const status = order.status;
  const currentStep = STATUS_ORDER[status] ?? 0;
  const isComplete = status === 'DONE';
  const isError = status === 'EXPIRED' || status === 'EMERGENCY';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      {/* Status Header */}
      <div className={`rounded-2xl p-5 border ${isComplete ? 'bg-green-400/5 border-green-400/20' : isError ? 'bg-destructive/5 border-destructive/20' : 'bg-primary/5 border-primary/20'}`}>
        <div className="flex items-center gap-3">
          {isComplete ? (
            <CheckCircle2 className="w-8 h-8 text-green-400" />
          ) : isError ? (
            <AlertTriangle className="w-8 h-8 text-destructive" />
          ) : (
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          )}
          <div>
            <p className="font-space font-bold text-lg text-foreground">
              {isComplete ? 'Swap Complete!' : isError ? 'Order Issue' : 'In Progress...'}
            </p>
            <p className="text-sm text-muted-foreground">
              {isError ? 'Your funds are safe. Please contact support with your Order ID.' : isComplete ? 'Your funds have been sent to your wallet.' : 'Auto-refreshing every 15 seconds'}
            </p>
          </div>
        </div>
      </div>

      {/* Progress Steps */}
      {!isError && (
        <div className="space-y-1">
          {STEPS.map((step, i) => {
            const done = i < currentStep;
            const active = i === currentStep;
            return (
              <div key={step.key} className={`flex items-center gap-4 p-3 rounded-xl transition-colors ${active ? 'bg-primary/10' : ''}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${done ? 'bg-primary/20' : active ? 'bg-primary/20' : 'bg-secondary'}`}>
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-primary" />
                  ) : active ? (
                    <Loader2 className="w-4 h-4 text-primary animate-spin" />
                  ) : (
                    <div className="w-2 h-2 rounded-full bg-muted-foreground/40" />
                  )}
                </div>
                <div className="flex-1">
                  <p className={`text-sm font-medium ${done || active ? 'text-foreground' : 'text-muted-foreground'}`}>{step.label}</p>
                  <p className="text-xs text-muted-foreground">{step.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TX Hashes */}
      {(order.from_tx_hash || order.to_tx_hash) && (
        <div className="space-y-3">
          {order.from_tx_hash && (
            <div>
              <p className="text-xs text-muted-foreground mb-1 font-medium">Incoming Transaction</p>
              <TxHash hash={order.from_tx_hash} network={order.from_currency} />
            </div>
          )}
          {order.to_tx_hash && (
            <div>
              <p className="text-xs text-muted-foreground mb-1 font-medium">Outgoing Transaction</p>
              <TxHash hash={order.to_tx_hash} network={order.to_currency} />
            </div>
          )}
        </div>
      )}

      {/* Order Summary */}
      <div className="glass rounded-2xl p-4 border border-border">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-muted-foreground mb-0.5">Sending</p>
            <p className="font-semibold text-foreground">{order.from_amount} {order.from_currency}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-0.5">Receiving</p>
            <p className="font-semibold text-primary">{order.to_amount} {order.to_currency}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-0.5">Rate Type</p>
            <p className="font-semibold text-foreground capitalize">{order.rate_type}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-0.5">Order ID</p>
            <p className="font-mono text-xs text-foreground">{order.order_id}</p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}