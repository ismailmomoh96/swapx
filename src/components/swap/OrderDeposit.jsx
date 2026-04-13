import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { formatAmount } from '@/utils/format';
import { Copy, ExternalLink, CheckCircle2, Clock, QrCode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';

function CoinIcon({ coin, code }) {
  const [imgErr, setImgErr] = useState(false);
  const logo = coin?.logo || coin?.logoUrl || coin?.logo_url || coin?.image;
  if (logo && !imgErr) {
    return <img src={logo} alt={code} className="w-5 h-5 rounded-full flex-shrink-0" onError={() => setImgErr(true)} />;
  }
  return (
    <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center text-[10px] font-bold text-primary flex-shrink-0">
      {code?.slice(0, 1)}
    </div>
  );
}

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
      setTimeLeft(diff === 0 ? 'Expired' : `${m}:${s.toString().padStart(2, '0')}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  const isExpiring = timeLeft && timeLeft !== 'Expired' && parseInt(timeLeft) < 5;

  return (
    <div className={`flex items-center gap-1.5 text-sm font-medium ${isExpiring ? 'text-destructive' : 'text-yellow-400'}`}>
      <Clock className="w-4 h-4" />
      <span>{timeLeft || '—'}</span>
    </div>
  );
}

const ACTIVE_STATUSES = new Set(['NEW', 'PENDING']);
const REDIRECT_STATUSES = new Set(['EXCHANGE', 'WITHDRAW', 'DONE']);

export default function OrderDeposit({ order, coins = [] }) {
  const [copied, setCopied] = useState('');
  const navigate = useNavigate();
  const pollRef = useRef(null);

  useEffect(() => {
    const orderId = order?.id;
    const token = order?.token;
    if (!orderId || !token) return;

    // If already in a redirect-worthy status, navigate immediately
    if (REDIRECT_STATUSES.has(order?.status)) {
      navigate(`/track?id=${orderId}&token=${token}`);
      return;
    }

    // Poll every 10s while in NEW/PENDING
    pollRef.current = setInterval(async () => {
      try {
        const res = await base44.functions.invoke('fixedfloat', {
          action: 'getOrder',
          params: { id: orderId, token }
        });
        const status = res?.data?.data?.status;
        if (status && REDIRECT_STATUSES.has(status)) {
          clearInterval(pollRef.current);
          navigate(`/track?id=${orderId}&token=${token}`);
        }
      } catch {}
    }, 10000);

    return () => clearInterval(pollRef.current);
  }, [order?.id, order?.token]);


  const copy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(''), 2000);
  };

const depositAddress = order?.from?.address ?? order?.deposit_address;
const depositAmount = order?.from?.amount ?? order?.from_amount;
const fromCcy = order?.from?.currency ?? order?.from_currency;
const toCcy = order?.to?.currency ?? order?.to_currency;
const toAmount = order?.to?.amount ?? order?.to_amount;
const orderId = order?.id;
const token = order?.token;
const expiresAt = order?.time?.expiration ? order.time.expiration * 1000 : null;

  const findCoin = (currency) => {
    if (!currency || !coins?.length) return null;
    return coins.find(c => c.code?.toLowerCase() === currency.toLowerCase()) || null;
  };

  const fromCoin = findCoin(fromCcy);
  const toCoin = findCoin(toCcy);

  const fromName = fromCoin?.name || fromCcy;
  const toName = toCoin?.name || toCcy;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      className="space-y-4"
    >
      {/* Header */}
      <div className="text-center space-y-1">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
          <QrCode className="w-6 h-6 text-primary" />
        </div>
        <h3 className="text-lg font-space font-bold text-foreground">Send Your Funds</h3>
        <p className="text-sm text-muted-foreground">
          Send at least <span className="text-primary font-semibold">{formatAmount(depositAmount)} {fromCcy}</span> to the address below
        </p>
        <p className="text-xs text-orange-400 mt-1">Exact amount recommended for fastest processing.</p>
      </div>

      {/* QR Code */}
      {depositAddress && <QRCodeDisplay value={depositAddress} />}

      {/* Deposit Address */}
      <div className="bg-secondary/50 rounded-xl p-4 border border-border">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <CoinIcon coin={fromCoin} code={fromCcy} />
            <p className="text-xs text-muted-foreground font-medium">Send Address</p>
          </div>
          <CountdownTimer expiresAt={expiresAt} />
        </div>
        <div className="flex items-center gap-2">
          <p className="text-sm font-mono text-foreground break-all flex-1">{depositAddress}</p>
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

      {/* Amount */}
      <div className="bg-secondary/50 rounded-xl p-4 border border-border">
        <p className="text-xs text-muted-foreground font-medium mb-2">Minimum Amount to Send</p>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CoinIcon coin={fromCoin} code={fromCcy} />
            <p className="text-xl font-space font-bold text-foreground">
              {formatAmount(depositAmount)} <span className="text-primary">{fromCcy}</span>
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
        <div className="flex items-center gap-2 mt-2">
          <CoinIcon coin={toCoin} code={toCcy} />
          <p className="text-xs text-yellow-400">You will receive ≈{formatAmount(toAmount)} {toCcy}</p>
        </div>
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
      {(order?.to?.address ?? order?.recipient_address) && (
        <div className="bg-secondary/30 rounded-xl p-3 border border-border">
          <div className="flex items-center gap-1.5 mb-1.5">
            <CoinIcon coin={toCoin} code={toCcy} />
            <p className="text-xs text-muted-foreground">Receive Address</p>
          </div>
          <div className="flex items-center gap-2">
            <p className="text-xs font-mono text-foreground break-all flex-1">{order.to?.address ?? order.recipient_address}</p>
            <button onClick={() => copy(order.to?.address ?? order.recipient_address, 'recv')} className="flex-shrink-0 p-1.5 rounded-lg hover:bg-primary/10 transition-colors">
              {copied === 'recv' ? <CheckCircle2 className="w-3.5 h-3.5 text-primary" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
            </button>
          </div>
        </div>
      )}

      {/* Track Order */}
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