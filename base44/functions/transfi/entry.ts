// TransFi API proxy — user creation, order creation, webhooks
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const BASE_URL = (Deno.env.get('TRANSFI_BASE_URL') || 'https://sandbox-api.transfi.com/v3').trim().replace(/\/+$/, '');
const API_KEY = Deno.env.get('TRANSFI_API_KEY') || '';
const SECRET = Deno.env.get('TRANSFI_SECRET') || '';
const MID = Deno.env.get('TRANSFI_MID') || '';

function buildHeaders() {
  const credentials = btoa(`${API_KEY}:${SECRET}`);
  return {
    'Content-Type': 'application/json',
    'Authorization': `Basic ${credentials}`,
    'mid': MID,
  };
}

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const rawBody = await req.text();
    let body;
    try { body = JSON.parse(rawBody); } catch { body = {}; }

    const base44 = createClientFromRequest(req);

    console.log('[TransFi] action:', body.action, '| BASE_URL:', BASE_URL, '| API_KEY set:', !!API_KEY, '| SECRET set:', !!SECRET, '| MID set:', !!MID);

    // --- WEBHOOK ---
    if (body.action === 'webhook') {
      const { orderId, status } = body;
      console.log(`[TransFi] Webhook: order ${orderId} → ${status}`);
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

    // --- CREATE ORDER ---
    if (body.action === 'createOrder') {
      const { walletAddress, fiatAmount, fiatCurrency, cryptoCurrency, cryptoNetwork, paymentType } = body.params || {};

      if (!walletAddress) return Response.json({ error: 'Wallet address is required' }, { status: 400 });
      if (!cryptoCurrency) return Response.json({ error: 'Crypto currency is required' }, { status: 400 });
      if (!fiatAmount || isNaN(parseFloat(fiatAmount))) return Response.json({ error: 'Valid fiat amount is required' }, { status: 400 });

      const user = await base44.auth.me().catch(() => null);
      const userEmail = user?.email || 'guest@swapx.com';

      // Step 1: Create/get TransFi user
      let userId;
      const usersUrl = `${BASE_URL}/users`;
      console.log('[TransFi] POST', usersUrl);
      const userRes = await fetch(usersUrl, {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({ email: userEmail, firstName: 'SwapX', lastName: 'User', countryCode: 'US' }),
      });
      const rawUserText = await userRes.text();
      console.log('[TransFi] /users status:', userRes.status, '| body:', rawUserText.slice(0, 400));

      let userData;
      try { userData = JSON.parse(rawUserText); } catch {
        return Response.json({ error: `TransFi /users returned non-JSON (${userRes.status}): ${rawUserText.slice(0, 120)}` }, { status: 502 });
      }

      userId = userData.userId || userData.id || userData.data?.userId;
      if (!userId) {
        // User may already exist — some APIs return userId in error details
        userId = userData.error?.userId || userData.data?.userId;
      }
      if (!userId) {
        return Response.json({ error: `Could not get TransFi userId: ${JSON.stringify(userData).slice(0, 200)}` }, { status: 502 });
      }

      // Step 2: Create order
      const ordersUrl = `${BASE_URL}/orders`;
      const orderBody = {
        orderType: 'onramp',
        purposeCode: 'general_bills',
        userId,
        source: {
          type: 'fiat',
          currency: fiatCurrency || 'USD',
          amount: parseFloat(fiatAmount),
          paymentType: paymentType || 'card',
        },
        destination: {
          type: 'crypto',
          currency: cryptoCurrency,
          network: cryptoNetwork || 'ERC20',
          walletAddress,
        },
      };
      console.log('[TransFi] POST', ordersUrl, JSON.stringify(orderBody));
      const orderRes = await fetch(ordersUrl, {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify(orderBody),
      });
      const rawOrderText = await orderRes.text();
      console.log('[TransFi] /orders status:', orderRes.status, '| body:', rawOrderText.slice(0, 400));

      let orderData;
      try { orderData = JSON.parse(rawOrderText); } catch {
        return Response.json({ error: `TransFi /orders returned non-JSON (${orderRes.status}): ${rawOrderText.slice(0, 120)}` }, { status: 502 });
      }

      if (!orderRes.ok) {
        return Response.json({ error: orderData.message || orderData.error?.message || JSON.stringify(orderData) }, { status: 502 });
      }

      const orderId = orderData.orderId || orderData.id || orderData.data?.orderId;
      const paymentUrl = orderData.paymentUrl || orderData.checkoutUrl || orderData.redirectUrl
        || orderData.data?.paymentUrl || orderData.data?.redirectUrl || orderData.data?.checkoutUrl;

      // Persist order locally (non-fatal)
      try {
        await base44.asServiceRole.entities.TransfiOrder.create({
          transfi_order_id: orderId || 'unknown',
          user_email: userEmail,
          fiat_amount: parseFloat(fiatAmount),
          fiat_currency: fiatCurrency || 'USD',
          crypto_currency: cryptoCurrency,
          crypto_network: cryptoNetwork || 'ERC20',
          wallet_address: walletAddress,
          payment_type: paymentType || 'card',
          status: 'PENDING',
          payment_url: paymentUrl,
          raw_response: JSON.stringify(orderData),
        });
      } catch (e) {
        console.warn('[TransFi] Failed to save order locally:', e.message);
      }

      return Response.json({ orderId, paymentUrl });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });

  } catch (err) {
    console.error('[TransFi] Unhandled error:', err.message, err.stack);
    return Response.json({ error: err.message }, { status: 500 });
  }
});