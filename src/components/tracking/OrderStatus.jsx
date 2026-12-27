import { CheckCircle2, Clock, ArrowRight, Loader2, AlertTriangle, ExternalLink, Copy, CheckCheck } from 'lucide-react';
import { formatAmount } from '@/utils/format';
import { motion } from 'framer-motion';
import { useState } from 'react';
import CountdownTimer from '@/components/shared/CountdownTimer';
import CoinIcon from '@/components/us/CoinIcon';

function QRCodeDisplay({ value, size = 130 }) {
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(value)}&bgcolor=1a1b3a&color=00d4ff&margin=10`;
  return (
    <div className="flex items-center justify-center p-3 bg-secondary rounded-xl border border-border">
      <img src={qrUrl} alt="QR Code" className="w-32 h-32 rounded-lg" />
    </div>
  );
}

function CopyRow({ label, value }) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  const copy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="bg-secondary/50 rounded-xl p-3 border border-border">
      <p className="text-xs text-muted-foreground font-medium mb-1.5">{label}</p>
      <div className="flex items-center gap-2">
        <p className="text-xs font-mono text-foreground break-all flex-1">{value}</p>
        <button onClick={copy} className="flex-shrink-0 p-1.5 rounded-lg hover:bg-primary/10 transition-colors">
          {copied ? <CheckCheck className="w-3.5 h-3.5 text-primary" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
        </button>
      </div>
    </div>
  );
}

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

  const net = String(network || '').toUpperCase();
  const url =
    net.includes('BSC') || net.includes('BEP20') ? `https://bscscan.com/tx/${hash}` :
    net.includes('TRC20') || net === 'TRX' ? `https://tronscan.org/#/transaction/${hash}` :
    net.includes('ERC20') || net === 'ETH' ? `https://etherscan.io/tx/${hash}` :
    net === 'BTC' ? `https://mempool.space/tx/${hash}` :
    net === 'SOL' ? `https://solscan.io/tx/${hash}` :
    net === 'LTC' ? `https://blockchair.com/litecoin/transaction/${hash}` :
    net === 'DOGE' ? `https://blockchair.com/dogecoin/transaction/${hash}` :
    net === 'XRP' ? `https://xrpscan.com/tx/${hash}` : '#';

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
        <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-primary flex-shrink-0">
          Explorer <ExternalLink className="w-3.5 h-3.5" />
        </a>
      )}
    </div>
  );
}

export default function OrderStatus({ order, coins = [] }) {
  if (!order) return null;
  const fromCoin = coins.find(c => c.code === order.from_currency);
  const toCoin = coins.find(c => c.code === order.to_currency);

  const status = order.status === 'COMPLETED' ? 'DONE' : order.status;
  const currentStep = STATUS_ORDER[status] ?? 0;
  const expiresAt = order?.expires_at ? new Date(order.expires_at).getTime() : null;
  const isComplete = status === 'DONE';
  const isExpired = status === 'EXPIRED';
  const isEmergency = status === 'EMERGENCY';
  const isError = isExpired || isEmergency;
  const isAwaiting = status === 'PENDING' || status === 'NEW';
  const isProcessing = status === 'EXCHANGE' || status === 'WITHDRAW';
  const networkLabel = order.network || String(order.to_currency || '').match(/(BSC|TRC20|ERC20|BEP20)$/)?.[1] || order.to_currency;
  const rawTo = String(order.to_currency || '').toUpperCase();
  const netSuffix = String(order.network || '').toUpperCase() === 'ETH' ? 'ERC20' : String(order.network || '').toUpperCase() === 'TRX' ? 'TRC20' : String(order.network || '').toUpperCase();
  const toLabel = ['USDT','USDC','DAI'].includes(rawTo) && netSuffix && !rawTo.endsWith(netSuffix) ? rawTo + netSuffix : rawTo;

  const statusConfig = {
    title: isComplete ? 'Completed'
      : isExpired ? 'Order Expired'
      : isEmergency ? 'Action Required'
      : isAwaiting ? 'Awaiting Deposit'
      : isProcessing ? 'Processing'
      : 'In Progress...',
    desc: isComplete ? 'Your swap has been successfully completed.'
      : isExpired ? 'This order has expired. Please create a new swap.'
      : isEmergency ? 'There is an issue with this order. Please contact support.'
      : isAwaiting ? "We're waiting for your transaction to be sent."
      : isProcessing ? 'Your swap is currently being processed.'
      : 'Auto-refreshing every 15 seconds',
    bgClass: isComplete ? 'bg-green-400/5 border-green-400/20'
      : isExpired ? 'bg-secondary border-border'
      : isEmergency ? 'bg-destructive/5 border-destructive/20'
      : isAwaiting ? 'bg-blue-400/5 border-blue-400/20'
      : isProcessing ? 'bg-yellow-400/5 border-yellow-400/20'
      : 'bg-primary/5 border-primary/20',
    icon: isComplete ? <CheckCircle2 className="w-8 h-8 text-green-400" />
      : isExpired ? <Clock className="w-8 h-8 text-muted-foreground" />
      : isEmergency ? <AlertTriangle className="w-8 h-8 text-destructive" />
      : isAwaiting ? <Clock className="w-8 h-8 text-blue-400" />
      : isProcessing ? <Loader2 className="w-8 h-8 text-yellow-400 animate-spin" />
      : <Loader2 className="w-8 h-8 text-primary animate-spin" />,
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      {/* Status Header */}
      <div className={`rounded-2xl p-5 border ${statusConfig.bgClass}`}>
        <div className="flex items-center gap-3">
          {statusConfig.icon}
          <div className="flex-1">
            <p className="font-space font-bold text-lg text-foreground">
              {statusConfig.title}
            </p>
            <p className="text-sm text-muted-foreground">
              {statusConfig.desc}
            </p>
            {isAwaiting && expiresAt && (
              <div className="mt-2">
                <CountdownTimer expiresAt={expiresAt} />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Progress Steps */}
      {!isError && (
        <div className="space-y-1">
          {STEPS.map((step, i) => {
            const done = isComplete || i < currentStep;
            const active = !isComplete && i === currentStep;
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
              <TxHash hash={order.to_tx_hash} network={toLabel} />
            </div>
          )}
        </div>
      )}

      {/* Deposit Details — show while awaiting or processing */}
      {order.deposit_address && !isError && !isComplete && (
        <div className="space-y-3">
          <QRCodeDisplay value={order.deposit_address} />
          <CopyRow label={`Deposit Address (${order.from_currency})`} value={order.deposit_address} />
          {order.recipient_address && (
            <CopyRow label={`Receiving Address (${toLabel})`} value={order.recipient_address} />
          )}
          <div className="bg-secondary/40 rounded-xl p-4 border border-border space-y-1">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Send at least</p>
              <p className="text-sm font-space font-bold text-foreground">{formatAmount(order.from_amount)} <span className="text-primary">{order.from_currency}</span></p>
            </div>
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">You will receive</p>
              <p className="text-sm font-space font-bold text-foreground">{formatAmount(order.to_amount)} <span className="text-primary">{toLabel}</span></p>
            </div>
            <p className="text-[11px] text-yellow-400 pt-1">⚡ Your swap will begin automatically after network confirmation.</p>
          </div>
        </div>
      )}

      {/* Order Summary */}
      <div className="glass rounded-2xl p-4 border border-border">
        <div className="grid grid-cols-1 xs:grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-muted-foreground mb-0.5">Sending</p>
            <div className="flex items-center gap-1.5">
              <CoinIcon legacyTicker={order.from_currency?.toLowerCase()} ticker={order.from_currency} logo={fromCoin?.logo} size={18} />
              <p className="font-semibold text-foreground">{formatAmount(order.from_amount)} {order.from_currency}</p>
            </div>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-0.5">Receiving</p>
            <div className="flex items-center gap-1.5">
              <CoinIcon legacyTicker={order.to_currency?.toLowerCase()} ticker={order.to_currency} logo={toCoin?.logo} size={18} />
              <p className="font-semibold text-primary">{formatAmount(order.to_amount)} {toLabel}</p>
            </div>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-0.5">Network</p>
            <p className="font-semibold text-foreground">{networkLabel}</p>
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
