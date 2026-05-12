// TransFi Ramp — generate a signed widget URL for buy/sell
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { createHmac } from 'node:crypto';

const WIDGET_BASE = (Deno.env.get('TRANSFI_WIDGET_URL') || 'https://sandbox-buy.transfi.com').replace(/\s+/g, '').replace(/\/+$/, '');
const API_KEY = Deno.env.get('TRANSFI_API_KEY') || '';
const SECRET = Deno.env.get('TRANSFI_SECRET') || '';

function buildSignedUrl(params) {
  // Build query string (apiKey always first, signature always last)
  const ordered = { apiKey: API_KEY, ...params };
  const qs = Object.entries(ordered)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

  // HMAC-SHA256 of the query string using SECRET
  const signature = createHmac('sha256', SECRET).update(qs).digest('base64');
  const signedQs = `${qs}&signature=${encodeURIComponent(signature)}`;
  return `${WIDGET_BASE}/?${signedQs}`;
}

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const body = await req.json().catch(() => ({}));
    const base44 = createClientFromRequest(req);

    console.error('[TransFi] action:', body.action, '| WIDGET_BASE:', WIDGET_BASE, '| API_KEY set:', !!API_KEY, '| SECRET set:', !!SECRET);

    // --- GENERATE BUY URL ---
    if (body.action === 'createOrder') {
      const { walletAddress, fiatAmount, fiatCurrency, cryptoCurrency, cryptoNetwork, paymentType, partnerContext } = body.params || {};

      if (!walletAddress) return Response.json({ error: 'Wallet address is required' }, { status: 400 });
      if (!cryptoCurrency) return Response.json({ error: 'Crypto currency is required' }, { status: 400 });

      const user = await base44.auth.me().catch(() => null);

      const params = {};
      if (cryptoCurrency) params.cryptoTicker = cryptoCurrency.toUpperCase();
      if (cryptoNetwork) params.cryptoNetwork = cryptoNetwork;
      if (fiatCurrency) params.fiatTicker = fiatCurrency.toUpperCase();
      if (fiatAmount) params.fiatAmount = String(fiatAmount);
      if (walletAddress) params.walletAddress = walletAddress;
      if (paymentType === 'bank') params.paymentCode = `${(fiatCurrency || 'USD').toUpperCase()}_BANK_TRANSFER`;
      if (user?.email) params.email = user.email;
      if (partnerContext) params.partnerContext = partnerContext;

      const paymentUrl = buildSignedUrl(params);
      console.error('[TransFi] generated URL:', paymentUrl.substring(0, 120) + '...');

      // Save order intent locally (non-fatal)
      try {
        await base44.asServiceRole.entities.TransfiOrder.create({
          transfi_order_id: `intent_${Date.now()}`,
          user_email: user?.email || 'guest',
          fiat_amount: parseFloat(fiatAmount) || 0,
          fiat_currency: fiatCurrency || 'USD',
          crypto_currency: cryptoCurrency,
          crypto_network: cryptoNetwork || '',
          wallet_address: walletAddress,
          payment_type: paymentType || 'card',
          status: 'PENDING',
          payment_url: paymentUrl,
        });
      } catch (e) {
        console.warn('[TransFi] Failed to save order intent:', e.message);
      }

      return Response.json({ paymentUrl });
    }

    // --- WEBHOOK (status updates from TransFi) ---
    if (body.action === 'webhook') {
      const { orderId, status } = body;
      console.error(`[TransFi] Webhook: order ${orderId} → ${status}`);
      const statusMap = { COMPLETED: 'DONE', PENDING: 'PENDING', PROCESSING: 'EXCHANGE', FAILED: 'EXPIRED', CANCELLED: 'EXPIRED' };
      const mappedStatus = statusMap[status?.toUpperCase()] || 'PENDING';
      try {
        const orders = await base44.asServiceRole.entities.TransfiOrder.filter({ transfi_order_id: orderId });
        if (orders.length > 0) {
          await base44.asServiceRole.entities.TransfiOrder.update(orders[0].id, {
            status: mappedStatus,
            webhook_payload: JSON.stringify(body),
            last_updated: new Date().toISOString(),
          });
        }
      } catch (e) {
        console.error('[TransFi] Webhook DB error:', e.message);
      }
      return Response.json({ received: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });

  } catch (err) {
    console.error('[TransFi] Unhandled error:', err.message, err.stack);
    return Response.json({ error: err.message }, { status: 500 });
  }
});