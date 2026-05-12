import { useState } from 'react';
import { STATUS_CONFIG } from '@/lib/orderTracking';
import { ExternalLink, Copy, CheckCheck } from 'lucide-react';
import { getCoinLogo } from '@/config/coinLogos';

export default function OrderHistoryList({ orders }) {
  const [copiedId, setCopiedId] = useState(null);

  const copyToClipboard = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (orders.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-sm text-muted-foreground">No orders in this category</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {orders.map(order => {
        const cfg = STATUS_CONFIG[order.status] || STATUS_CONFIG.PENDING;
        const coinLogo = getCoinLogo(order.crypto_currency);

        return (
          <div
            key={order.id}
            className="bg-secondary/40 border border-border rounded-lg p-4 hover:border-primary/30 transition-all"
          >
            <div className="flex items-start justify-between gap-4">
              {/* Left side - Coin icon & amounts */}
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0"
                  style={{ backgroundColor: coinLogo.color, color: 'white' }}
                >
                  {coinLogo.emoji}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">
                    {order.fiat_amount} {order.fiat_currency} → {order.crypto_currency}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(order.created_date).toLocaleDateString()} · {new Date(order.created_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>

              {/* Middle - Order ID & Status */}
              <div className="flex-1 min-w-0 hidden sm:block">
                <p className="text-xs font-mono text-muted-foreground truncate">
                  {order.id?.slice(0, 12)}...
                  <button
                    onClick={() => copyToClipboard(order.id, order.id)}
                    className="ml-1 inline-block hover:text-primary transition-colors"
                    title="Copy order ID"
                  >
                    {copiedId === order.id ? (
                      <CheckCheck className="w-3 h-3 inline text-primary" />
                    ) : (
                      <Copy className="w-3 h-3 inline text-muted-foreground" />
                    )}
                  </button>
                </p>
                <div className={`text-[10px] font-semibold px-2 py-1 rounded-full w-fit mt-1 ${cfg.bg} ${cfg.color}`}>
                  {cfg.label}
                </div>
              </div>

              {/* Right side - Status badge & actions */}
              <div className="flex items-center gap-2 flex-shrink-0">
                <div className={`text-[10px] font-semibold px-2 py-1 rounded-full ${cfg.bg} ${cfg.color}`}>
                  {cfg.label}
                </div>
                {order.payment_url && (order.status === 'PENDING' || order.status === 'EXCHANGE') && (
                  <a
                    href={order.payment_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded hover:bg-primary/10 transition-colors"
                    title="Reopen payment"
                  >
                    <ExternalLink className="w-4 h-4 text-muted-foreground hover:text-primary" />
                  </a>
                )}
              </div>
            </div>

            {/* Mobile status */}
            <div className="sm:hidden mt-2 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{order.id?.slice(0, 8)}...</span>
              <button
                onClick={() => copyToClipboard(order.id, order.id)}
                className="hover:text-primary transition-colors"
              >
                {copiedId === order.id ? (
                  <CheckCheck className="w-3 h-3 text-primary" />
                ) : (
                  <Copy className="w-3 h-3 text-muted-foreground" />
                )}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}