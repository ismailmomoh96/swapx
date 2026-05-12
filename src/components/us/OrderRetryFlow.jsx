import { useState } from 'react';
import { AlertCircle, RotateCw, Clock, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getCoinLogo } from '@/config/coinLogos';

const RETRY_STATES = {
  INITIAL: 'initial',
  RETRYING: 'retrying',
  SUCCESS: 'success',
  FAILED: 'failed',
};

export default function OrderRetryFlow({ order, onRetry, onClose }) {
  const [state, setState] = useState(RETRY_STATES.INITIAL);
  const [error, setError] = useState(null);

  const handleRetry = async () => {
    setState(RETRY_STATES.RETRYING);
    setError(null);

    try {
      await onRetry(order);
      setState(RETRY_STATES.SUCCESS);
    } catch (e) {
      setError(e.message);
      setState(RETRY_STATES.FAILED);
    }
  };

  const coinLogo = getCoinLogo(order.crypto_currency);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <div
              className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
              style={{ backgroundColor: coinLogo.color, color: 'white' }}
            >
              {coinLogo.emoji}
            </div>
            Retry Order
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {state === RETRY_STATES.INITIAL && (
            <>
              <div className="bg-yellow-400/10 border border-yellow-400/30 rounded-lg p-3 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-yellow-400 font-semibold">Payment Pending</p>
                  <p className="text-xs text-yellow-400/80 mt-1">
                    This order is still waiting for payment. Click below to complete it.
                  </p>
                </div>
              </div>

              <div className="bg-secondary/40 rounded-lg p-3 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Amount</span>
                  <span className="text-foreground font-semibold">{order.fiat_amount} {order.fiat_currency}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Receiving</span>
                  <span className="text-foreground font-semibold">{order.crypto_currency}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Order ID</span>
                  <span className="text-foreground font-mono text-[10px]">{order.id?.slice(0, 8)}...</span>
                </div>
              </div>

              <div className="flex gap-2">
                <Button variant="outline" onClick={onClose} className="flex-1">
                  Cancel
                </Button>
                <Button onClick={handleRetry} className="flex-1 glow-cyan">
                  <RotateCw className="w-4 h-4 mr-2" />
                  Retry Payment
                </Button>
              </div>
            </>
          )}

          {state === RETRY_STATES.RETRYING && (
            <div className="flex flex-col items-center justify-center py-6 gap-3">
              <div className="relative w-10 h-10">
                <div className="absolute inset-0 rounded-full border-2 border-primary/20"></div>
                <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-primary animate-spin"></div>
              </div>
              <p className="text-sm text-muted-foreground">Opening payment...</p>
            </div>
          )}

          {state === RETRY_STATES.SUCCESS && (
            <>
              <div className="flex flex-col items-center justify-center py-4 gap-2">
                <div className="w-12 h-12 rounded-full bg-green-400/10 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-green-400" />
                </div>
                <p className="text-sm font-semibold text-foreground">Payment Reopened</p>
                <p className="text-xs text-muted-foreground text-center">
                  Your payment link is ready. Complete your payment to proceed.
                </p>
              </div>
              <Button onClick={onClose} className="w-full">
                Done
              </Button>
            </>
          )}

          {state === RETRY_STATES.FAILED && (
            <>
              <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-destructive font-semibold">Retry Failed</p>
                  <p className="text-xs text-destructive/80 mt-1">{error}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={onClose} className="flex-1">
                  Cancel
                </Button>
                <Button onClick={handleRetry} className="flex-1">
                  <RotateCw className="w-4 h-4 mr-2" />
                  Try Again
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}