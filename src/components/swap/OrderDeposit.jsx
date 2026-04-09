import { useState, useEffect } from 'react';
import { Copy, ExternalLink, CheckCircle2, Clock, QrCode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import CoinLogo from './CoinLogo';

function QRCodeDisplay({ value, size = 140 }) {
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(value)}&bgcolor=1a1b3a&color=00d4ff&margin=10`;

  return (
    <div className="flex items-center justify-center p-3 bg-secondary rounded-xl border border-border">
      <img src={qrUrl} alt="QR Code" className="w-32 h-32 rounded-lg" />
    </div>
  );
}

function CountdownTimer({ expiresAt }) {
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    if (!expiresAt) return;

    const tick = () => {
      const diff = Math.max(0, expiresAt - Date.now());
      const m = Math.floor(diff / 60000);
      const s = Math.floor((diff % 60000) / 1000);

      setTimeLeft(
        diff === 0 ? 'Expired' : `${m}:${s.toString().padStart(2, '0')}`
      );
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  const isExpiring =
    timeLeft && timeLeft !== 'Expired' && parseInt(timeLeft) < 5;

  return (
    <div
      className={`flex items-center gap-1.5 text-sm font-medium ${
        isExpiring ? 'text-destructive' : 'text-yellow-400'
      }`}
    >
      <Clock className="w-4 h-4" />
      <span>{timeLeft || '—'}</span>
    </div>
  );
}

export default function OrderDeposit({ order, coins = [] }) {
  const [copied, setCopied] = useState('');

  const copy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(''), 2000);
  };

  const depositAddress = order?.from?.address;
  const depositAmount = order?.from?.amount;
  const fromCcy = order?.from?.currency;
  const toCcy = order?.to?.currency;
  const toAmount = order?.to?.amount;
  const orderId = order?.id;
  const token = order?.token;
  const expiresAt = order?.time?.expiration
    ? order.time.expiration * 1000
    : null;

  const findCoin = (currency) => {
    if (!currency) return null;

    const base = currency.split('_')[0].toLowerCase();

    return (
      (coins || []).find(
        (c) =>
          c.code?.toLowerCase() === currency.toLowerCase() ||
          c.code?.toLowerCase() === base ||
          c.ticker?.toLowerCase() === base ||
          c.symbol?.toLowerCase() === base
      ) || null
    );
  };

  const fromCoin = findCoin(fromCcy);
  const toCoin = findCoin(toCcy);

  const fromLogo =
    fromCoin?.image || fromCoin?.logo || fromCoin?.icon_url || null;
  const toLogo =
    toCoin?.image || toCoin?.logo || toCoin?.icon_url || null;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      className="space-y-4"
    >
      <div className="text-center space-y-1">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
          <QrCode className="w-6 h-6 text-primary" />
        </div>

        <h3 className="text-lg font-space font-bold text-foreground">
          Send Your Funds
        </h3>

        <p className="text-sm text-muted-foreground">
          Send at least{' '}
          <span className="text-primary font-semibold">
            {depositAmount} {fromCcy}
          </span>{' '}
          to the address below
        </p>

        <p className="text-xs text-muted-foreground/70 mt-1">
          Exact amount recommended for fastest processing.
        </p>
      </div>

      {depositAddress && <QRCodeDisplay value={depositAddress} />}

      <div className="bg-secondary/50 rounded-xl p-4 border border-border">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <CoinLogo code={(fromCcy || '').split('_')[0]} logo={fromLogo} size="sm" />
            <p className="text-xs text-muted-foreground font-medium">
              Send Address ({fromCcy})
            </p>
          </div>

          <CountdownTimer expiresAt={expiresAt} />
        </div>

        <div className="flex items-center gap-2">
          <p className="text-sm font-mono text-foreground break-all flex-1">
            {depositAddress}
          </p>

          <button
            onClick={() => copy(depositAddress, 'addr')}
            className="flex-shrink-0 p-2 rounded-lg hover:bg-primary/10 transition-colors"
          >
            {copied === 'addr' ? (
              <CheckCircle2 className="w-4 h-4 text-primary" />
            ) : (
              <Copy className="w-4 h-4 text-muted-foreground" />
            )}
          </button>
        </div>
      </div>

      <div className="bg-secondary/50 rounded-xl p-4 border border-border">
        <p className="text-xs text-muted-foreground font-medium mb-2">
          Minimum Amount to Send
        </p>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CoinLogo code={(fromCcy || '').split('_')[0]} logo={fromLogo} />
            <p className="text-xl font-space font-bold text-foreground">
              {depositAmount}{' '}
              <span className="text-primary">{fromCcy}</span>
            </p>
          </div>

          <button
            onClick={() => copy(String(depositAmount), 'amt')}
            className="p-2 rounded-lg hover:bg-primary/10 transition-colors"
          >
            {copied === 'amt' ? (
              <CheckCircle2 className="w-4 h-4 text-primary" />
            ) : (
              <Copy className="w-4 h-4 text-muted-foreground" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2 mt-1">
          <CoinLogo code={(toCcy || '').split('_')[0]} logo={toLogo} size="sm" />
          <p className="text-xs text-muted-foreground">
            You will receive ≈{toAmount} {toCcy}
          </p>
        </div>
      </div>

      {order?.to?.address && (
        <div className="bg-secondary/30 rounded-xl p-3 border border-border">
          <div className="flex items-center gap-1.5 mb-1.5">
            <CoinLogo code={(toCcy || '').split('_')[0]} logo={toLogo} size="sm" />
            <p className="text-xs text-muted-foreground">
              Receive Address ({toCcy})
            </p>
          </div>

          <div className="flex items-center gap-2">
            <p className="text-xs font-mono text-foreground break-all flex-1">
              {order.to.address}
            </p>

            <button
              onClick={() => copy(order.to.address, 'recv')}
              className="flex-shrink-0 p-1.5 rounded-lg hover:bg-primary/10 transition-colors"
            >
              {copied === 'recv' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-muted-foreground" />
              )}
            </button>
          </div>
        </div>
      )}

      {orderId && token && (
        <Link to={`/track?id=${orderId}&token=${token}`}>
          <Button variant="outline" className="w-full h-11">
            <ExternalLink className="w-4 h-4 mr-2" />
            Track Order Status
          </Button>
        </Link>
      )}

      <p className="text-xs text-center text-muted-foreground">
        ⚠ Send only {fromCcy} to this address. Sending other assets may result in permanent loss.
      </p>
    </motion.div>
  );
}