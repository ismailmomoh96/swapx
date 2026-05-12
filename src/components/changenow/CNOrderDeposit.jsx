import { useState, useEffect, useRef } from 'react';
import { Copy, ExternalLink, CheckCircle2, QrCode, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { formatAmount } from '@/utils/format';
import { base44 } from '@/api/base44Client';
import CountdownTimer from '@/components/shared/CountdownTimer';

function QRCodeDisplay({ value }) {
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(value)}&bgcolor=1a1b3a&color=00d4ff&margin=10`;
  return (
    <div className="flex items-center justify-center p-3 bg-secondary rounded-xl border border-border">
      <img src={qrUrl} alt="QR Code" className="w-32 h-32 rounded-lg" />
    </div>
  );
}

// Map ChangeNOW statuses to internal ones
const CN_STATUS_MAP = {
  waiting: 'PENDING',
  confirming: 'PENDING',
  exchanging: 'EXCHANGE',
  sending: 'WITHDRAW',
  finished: 'DONE',
  failed: 'EMERGENCY',
  refunded: 'EMERGENCY',
  verifying: 'PENDING',
};

const POLL_REDIRECT_STATUSES = new Set(['exchanging', 'sending', 'finished']);

export default function CNOrderDeposit({ order, onReset }) {
  const [copied, setCopied] = useState('');
  const [liveStatus, setLiveStatus] = useState(null);
  const pollRef = useRef(null);

  const orderId = order?.order_id;
  const depositAddress = order?.deposit_address;
  const fromAmount = order?.from_amount;
  const fromCcy = order?.from_currency;
  const toCcy = order?.to_currency;
  const toAmount = order?.to_amount;
  const expiresAt = order?.expires_at ? new Date(order.expires_at).getTime() : null;

  useEffect(() => {
    if (!orderId) return;
    pollRef.current = setInterval(async () => {
      try {
        const res = await base44.functions.invoke('changenow', {
          action: 'getStatus',
          params: { id: orderId },
        });
        const cnStatus = res?.data?.data?.status;
        if (cnStatus) {
          setLiveStatus(cnStatus);
        }
      } catch {}
    }, 12000);
    return () => clearInterval(pollRef.current);
  }, [orderId]);

  const copy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(''), 2000);
  };

  const mappedStatus = CN_STATUS_MAP[liveStatus] || 'NEW';
  const isDone = liveStatus === 'finished';
  const isError = liveStatus === 'failed' || liveStatus === 'refunded';

  return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="space-y-4">
      {/* Status banner if live status known */}
      {liveStatus && (
        <div className={`rounded-2xl p-3 border text-center text-sm font-medium ${
          isDone ? 'bg-green-400/10 border-green-400/20 text-green-400'
          : isError ? 'bg-destructive/10 border-destructive/20 text-destructive'
          : 'bg-primary/5 border-primary/20 text-primary'
        }`}>
          {isDone ? '✅ Swap completed successfully!'
           : isError ? '⚠ Issue with this order — please contact support.'
           : `⏳ Status: ${liveStatus.charAt(0).toUpperCase() + liveStatus.slice(1)}...`}
        </div>
      )}

      {/* Header */}
      <div className="text-center space-y-1">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
          <QrCode className="w-6 h-6 text-primary" />
        </div>
        <h3 className="text-lg font-space font-bold text-foreground">Send Your Funds</h3>
        <p className="text-sm text-muted-foreground">
          Send <span className="text-primary font-semibold">{formatAmount(fromAmount)} {fromCcy}</span> to the address below
        </p>
        <p className="text-xs text-yellow-400 mt-1">⚡ Your swap will begin automatically after network confirmation.</p>
      </div>

      {/* QR Code */}
      {depositAddress && <QRCodeDisplay value={depositAddress} />}

      {/* Deposit Address */}
      <div className="bg-secondary/50 rounded-xl p-4 border border-border">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs text-muted-foreground font-medium">Send Address <span className="font-bold text-foreground">({fromCcy})</span></p>
          {expiresAt && <CountdownTimer expiresAt={expiresAt} />}
        </div>
        <div className="flex items-center gap-2">
          <p className="text-sm font-mono text-foreground break-all flex-1">{depositAddress}</p>
          <button onClick={() => copy(depositAddress, 'addr')} className="flex-shrink-0 p-2 rounded-lg hover:bg-primary/10 transition-colors">
            {copied === 'addr' ? <CheckCircle2 className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
          </button>
        </div>
      </div>

      {/* Amount Summary */}
      <div className="bg-secondary/50 rounded-xl p-4 border border-border">
        <p className="text-xs text-muted-foreground font-medium mb-2">Amount to Send</p>
        <div className="flex items-center justify-between">
          <p className="text-xl font-space font-bold text-foreground">
            {formatAmount(fromAmount)} <span className="text-primary">{fromCcy}</span>
          </p>
          <button onClick={() => copy(String(fromAmount), 'amt')} className="p-2 rounded-lg hover:bg-primary/10 transition-colors">
            {copied === 'amt' ? <CheckCircle2 className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
          </button>
        </div>
        <p className="text-xs text-yellow-400 mt-2">You will receive ≈{formatAmount(toAmount)} <span className="font-bold">{toCcy}</span></p>
      </div>

      {/* Order ID */}
      {orderId && (
        <div className="bg-secondary/30 rounded-xl p-3 border border-border flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Order ID</p>
            <p className="text-sm font-mono text-foreground">{orderId}</p>
          </div>
          <button onClick={() => copy(orderId, 'id')} className="p-1.5 rounded-lg hover:bg-primary/10 transition-colors">
            {copied === 'id' ? <CheckCircle2 className="w-3.5 h-3.5 text-primary" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
          </button>
        </div>
      )}

      {/* Receiving Address */}
      {order?.recipient_address && (
        <div className="bg-secondary/30 rounded-xl p-3 border border-border">
          <p className="text-xs text-muted-foreground mb-1.5">Receive Address <span className="font-bold text-foreground">({toCcy})</span></p>
          <div className="flex items-center gap-2">
            <p className="text-xs font-mono text-foreground break-all flex-1">{order.recipient_address}</p>
            <button onClick={() => copy(order.recipient_address, 'recv')} className="flex-shrink-0 p-1.5 rounded-lg hover:bg-primary/10 transition-colors">
              {copied === 'recv' ? <CheckCircle2 className="w-3.5 h-3.5 text-primary" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
            </button>
          </div>
        </div>
      )}

      <p className="text-xs text-center text-muted-foreground">
        ⚠ Send only {fromCcy} to this address. Sending other assets may result in permanent loss.
      </p>
    </motion.div>
  );
}