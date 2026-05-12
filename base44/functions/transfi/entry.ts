// TransFi API proxy — handles user creation, order creation, and webhooks
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { createHmac } from 'node:crypto';

const BASE_URL = Deno.env.get('TRANSFI_BASE_URL') || 'https://sandbox-api.transfi.com/v3';
const API_KEY = Deno.env.get('TRANSFI_API_KEY');
const SECRET = Deno.env.get('TRANSFI_SECRET');
const MID = Deno.env.get('TRANSFI_MID');

// Build HMAC-signed headers for TransFi API
function buildHeaders(body = '') {
  const timestamp = Date.now().toString();
  const payload = timestamp + JSON.stringify(body);
  const signature = createHmac('sha256', SECRET).update(payload).digest('hex');
  return {
    'Content-Type': 'application/json',
    'x-api-key': API_KEY,
    'x-mid': MID,
    'x-timestamp': timestamp,
    'x-signature': signature,
  };
}

// Create or retrieve a TransFi user
async function createTransfiUser({ email, firstName, lastName, phone, countryCode }) {
  const body = { email, firstName, lastName, phone, countryCode: countryCode || 'US' };
  const res = await fetch(`${BASE_URL}/users`, {
    method: 'POST',
    headers: buildHeaders(body),
    body: JSON.stringify(body),
  });
  const data = await res.json();
  console.log('[TransFi] createUser response:', JSON.stringify(data));
  if (!res.ok && data.code !== 'USER_ALREADY_EXISTS') {
    throw new Error(data.message || `TransFi user creation failed (${res.status})`);
  }
  return data;
}

// Create a TransFi onramp order
async function createTransfiOrder({ transfiUserId, fiatAmount, fiatCurrency, cryptoCurrency, cryptoNetwork, walletAddress, paymentType }) {
  if (!walletAddress) throw new Error('Wallet address is required');
  if (!paymentType) throw new Error('Payment type is required');

  const body = {
    orderType: 'onramp',
    purposeCode: 'general_bills',
    userId: transfiUserId,
    source: {
      type: 'fiat',
      currency: fiatCurrency || 'USD',
      amount: parseFloat(fiatAmount),
      paymentType: paymentType || 'card',
    },
    destination: {
      type: 'crypto',
      currency: cryptoCurrency,
      network: cryptoNetwork,
      walletAddress,
    },
  };

  const res = await fetch(`${BASE_URL}/orders`, {
    method: 'POST',
    headers: buildHeaders(body),
    body: JSON.stringify(body),
  });
  const data = await res.json();
  console.log('[TransFi] createOrder response:', JSON.stringify(data));
  if (!res.ok) {
    throw new Error(data.message || `TransFi order creation failed (${res.status})`);
  }
  return data;
}

// Verify TransFi webhook signature
function verifyWebhookSignature(rawBody, signature, timestamp) {
  const expected = createHmac('sha256', SECRET).update(timestamp + rawBody).digest('hex');
  return expected === signature;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  const rawBody = await req.text();
  let body;
  try { body = JSON.parse(rawBody); } catch { body = {}; }

  const base44 = createClientFromRequest(req);

    // --- WEBHOOK ---
    if (body.action === 'webhook') {
      const sig = req.headers.get('x-signature');
      const ts = req.headers.get('x-timestamp');
      if (sig && ts && !verifyWebhookSignature(rawBody, sig, ts)) {
        console.warn('[TransFi] Webhook signature mismatch');
        return Response.json({ error: 'Invalid signature' }, { status: 401 });
      }

      const { orderId, status, data: webhookData } = body;
      console.log(`[TransFi] Webhook: order ${orderId} → ${status}`);

      // Map TransFi status to our status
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
        console.error('[TransFi] Webhook DB update error:', e.message);
      }

      return Response.json({ received: true });
    }

    // --- AUTHENTICATED ACTIONS ---
    const user = await base44.auth.me().catch(() => null);

    // --- CREATE USER + ORDER ---
    if (body.action === 'createOrder') {
      const { email, firstName, lastName, walletAddress, fiatAmount, fiatCurrency, cryptoCurrency, cryptoNetwork, paymentType } = body.params || {};

      if (!walletAddress) return Response.json({ error: 'Wallet address is required' }, { status: 400 });
      if (!cryptoCurrency) return Response.json({ error: 'Crypto currency is required' }, { status: 400 });
      if (!fiatAmount || isNaN(parseFloat(fiatAmount))) return Response.json({ error: 'Valid fiat amount is required' }, { status: 400 });

      // 1. Create/find TransFi user
      let transfiUserId;
      const userEmail = email || user?.email || 'guest@swapx.com';
      try {
        const tfUser = await createTransfiUser({
          email: userEmail,
          firstName: firstName || 'SwapX',
          lastName: lastName || 'User',
          countryCode: 'US',
        });
        transfiUserId = tfUser.userId || tfUser.id || tfUser.data?.userId;
        if (!transfiUserId) throw new Error('No userId returned from TransFi');
      } catch (e) {
        console.error('[TransFi] User creation error:', e.message);
        return Response.json({ error: `User creation failed: ${e.message}` }, { status: 502 });
      }

      // 2. Create TransFi order
      let orderData;
      try {
        orderData = await createTransfiOrder({
          transfiUserId,
          fiatAmount,
          fiatCurrency: fiatCurrency || 'USD',
          cryptoCurrency,
          cryptoNetwork: cryptoNetwork || 'ERC20',
          walletAddress,
          paymentType: paymentType || 'card',
        });
      } catch (e) {
        console.error('[TransFi] Order creation error:', e.message);
        return Response.json({ error: e.message }, { status: 502 });
      }

      const orderId = orderData.orderId || orderData.id || orderData.data?.orderId;
      const paymentUrl = orderData.paymentUrl || orderData.checkoutUrl || orderData.data?.paymentUrl;

      // 3. Persist order locally
      try {
        await base44.asServiceRole.entities.TransfiOrder.create({
          transfi_order_id: orderId,
          transfi_user_id: transfiUserId,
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
        // Non-fatal — still return payment URL
      }

      return Response.json({ orderId, paymentUrl, transfiUserId });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
});