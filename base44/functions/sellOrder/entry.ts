/**
 * TransFi Sell Order — crypto → fiat off-ramp
 * Actions: createSellOrder, getSellOrderStatus, listMySellOrders, adminListSellOrders, webhook
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { createHmac } from 'node:crypto';

const WIDGET_BASE = (Deno.env.get('TRANSFI_WIDGET_URL') || 'https://sandbox-buy.transfi.com').replace(/\s+/g, '').replace(/\/+$/, '');
const API_KEY     = (Deno.env.get('TRANSFI_API_KEY')    || '').replace(/\s+/g, '');
const SECRET      = (Deno.env.get('TRANSFI_SECRET')     || '').replace(/\s+/g, '');
const API_BASE    = (Deno.env.get('TRANSFI_BASE_URL')   || 'https://sandbox-api.transfi.com/v3').replace(/\s+/g, '').replace(/\/+$/, '');
const MID         = (Deno.env.get('TRANSFI_MID')        || '').replace(/\s+/g, '');

// ── Helpers ───────────────────────────────────────────────────────────────────

function basicAuthHeader() {
  return 'Basic ' + btoa(`${API_KEY}:${SECRET}`);
}

function buildSignedSellUrl(params) {
  const ordered = { apiKey: API_KEY, ...params };
  const qs = Object.entries(ordered)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  const signature = createHmac('sha256', SECRET).update(qs).digest('base64');
  // TransFi sell widget uses a different base path
  const sellBase = WIDGET_BASE.replace('sandbox-buy', 'sandbox-sell').replace('buy.transfi.com', 'sell.transfi.com');
  return `${sellBase}/?${qs}&signature=${encodeURIComponent(signature)}`;
}

async function transfiPost(path, body) {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': basicAuthHeader(),
      'mid': MID,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  try { return { status: res.status, data: JSON.parse(text) }; }
  catch { return { status: res.status, data: { raw: text } }; }
}

async function transfiGet(path) {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    headers: {
      'Authorization': basicAuthHeader(),
      'mid': MID,
      'Content-Type': 'application/json',
    },
  });
  const text = await res.text();
  try { return { status: res.status, data: JSON.parse(text) }; }
  catch { return { status: res.status, data: { raw: text } }; }
}

// Status map: TransFi → internal sell statuses
const SELL_STATUS_MAP = {
  PENDING:     'AWAITING_DEPOSIT',
  INITIATED:   'AWAITING_DEPOSIT',
  PROCESSING:  'CRYPTO_RECEIVED',
  EXCHANGE:    'PROCESSING_PAYOUT',
  COMPLETED:   'DONE',
  SUCCESS:     'DONE',
  FAILED:      'FAILED',
  CANCELLED:   'FAILED',
  EXPIRED:     'EXPIRED',
};

// ── Main Handler ──────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const body = await req.json().catch(() => ({}));
    const base44 = createClientFromRequest(req);

    // ── CREATE SELL ORDER ──────────────────────────────────────────────────
    if (body.action === 'createSellOrder') {
      const {
        cryptoCurrency,
        cryptoNetwork,
        cryptoAmount,
        fiatCurrency,
        payoutMethod,
        payoutDetails,
        country,
      } = body.params || {};

      if (!cryptoCurrency)  return Response.json({ error: 'Crypto currency is required' }, { status: 400 });
      if (!cryptoAmount || parseFloat(cryptoAmount) <= 0) return Response.json({ error: 'Invalid crypto amount' }, { status: 400 });
      if (!payoutMethod)    return Response.json({ error: 'Payout method is required' }, { status: 400 });

      const user = await base44.auth.me().catch(() => null);

      // Build signed sell widget URL
      const widgetParams = {
        cryptoTicker:   cryptoCurrency.toUpperCase(),
        fiatTicker:     (fiatCurrency || 'USD').toUpperCase(),
        cryptoAmount:   String(cryptoAmount),
        paymentCode:    payoutMethod,
      };
      if (cryptoNetwork)     widgetParams.cryptoNetwork = cryptoNetwork;
      if (user?.email)       widgetParams.email = user.email;
      if (country)           widgetParams.country = country;

      const paymentUrl = buildSignedSellUrl(widgetParams);

      // Also attempt to create via TransFi REST API for deposit address
      let depositAddress = null;
      let depositMemo = null;
      let transfiOrderId = `sell_intent_${Date.now()}`;

      try {
        const apiPayload = {
          cryptoCurrency: cryptoCurrency.toUpperCase(),
          network:        cryptoNetwork || cryptoCurrency.toUpperCase(),
          fiatCurrency:   (fiatCurrency || 'USD').toUpperCase(),
          cryptoAmount:   parseFloat(cryptoAmount),
          paymentCode:    payoutMethod,
          ...(user?.email && { email: user.email }),
          ...(country && { country }),
          ...((payoutDetails) && { payoutInfo: JSON.parse(payoutDetails) }),
        };

        const { status, data } = await transfiPost('/orders/sell', apiPayload);
        if (status === 200 || status === 201) {
          transfiOrderId = data?.orderId || data?.id || transfiOrderId;
          depositAddress = data?.depositAddress || data?.walletAddress || null;
          depositMemo    = data?.memo || data?.tag || null;
          console.log('[SellOrder] TransFi API order created:', transfiOrderId);
        } else {
          console.warn('[SellOrder] TransFi API returned', status, '— falling back to widget only');
        }
      } catch (apiErr) {
        console.warn('[SellOrder] TransFi API call failed:', apiErr.message);
      }

      // Persist sell order
      let savedOrderId = null;
      try {
        const saved = await base44.asServiceRole.entities.TransfiOrder.create({
          order_type:       'sell',
          transfi_order_id: transfiOrderId,
          user_email:       user?.email || 'guest',
          fiat_currency:    fiatCurrency || 'USD',
          fiat_amount:      0, // unknown until completion
          crypto_currency:  cryptoCurrency,
          crypto_network:   cryptoNetwork || '',
          crypto_amount:    parseFloat(cryptoAmount),
          wallet_address:   depositAddress || 'pending',
          deposit_address:  depositAddress || '',
          deposit_memo:     depositMemo || '',
          payout_method:    payoutMethod,
          payout_details:   payoutDetails || '',
          status:           'AWAITING_DEPOSIT',
          payment_url:      paymentUrl,
          last_updated:     new Date().toISOString(),
        });
        savedOrderId = saved.id;
        console.log('[SellOrder] Saved to DB:', savedOrderId);
      } catch (dbErr) {
        console.warn('[SellOrder] DB save failed:', dbErr.message);
      }

      return Response.json({
        orderId:        savedOrderId,
        transfiOrderId,
        depositAddress,
        depositMemo,
        paymentUrl,
        status:         'AWAITING_DEPOSIT',
      });
    }

    // ── GET SELL ORDER STATUS ──────────────────────────────────────────────
    if (body.action === 'getSellOrderStatus') {
      const { orderId } = body;
      if (!orderId) return Response.json({ error: 'orderId required' }, { status: 400 });

      const orders = await base44.asServiceRole.entities.TransfiOrder.filter({ id: orderId });
      if (!orders.length) return Response.json({ error: 'Order not found' }, { status: 404 });

      const order = orders[0];

      // Sync from TransFi if we have a real order ID
      if (order.transfi_order_id && !order.transfi_order_id.startsWith('sell_intent_')) {
        try {
          const { status, data } = await transfiGet(`/orders/${order.transfi_order_id}`);
          if (status === 200 && data?.status) {
            const mapped = SELL_STATUS_MAP[data.status?.toUpperCase()] || order.status;
            if (mapped !== order.status) {
              await base44.asServiceRole.entities.TransfiOrder.update(order.id, {
                status:       mapped,
                raw_response: JSON.stringify(data),
                last_updated: new Date().toISOString(),
              });
              order.status = mapped;
            }
          }
        } catch (e) {
          console.warn('[SellOrder] Live status fetch failed:', e.message);
        }
      }

      return Response.json({
        id:             order.id,
        transfiOrderId: order.transfi_order_id,
        orderType:      order.order_type,
        status:         order.status,
        cryptoCurrency: order.crypto_currency,
        cryptoNetwork:  order.crypto_network,
        cryptoAmount:   order.crypto_amount,
        fiatCurrency:   order.fiat_currency,
        fiatAmount:     order.fiat_amount,
        depositAddress: order.deposit_address,
        depositMemo:    order.deposit_memo,
        payoutMethod:   order.payout_method,
        paymentUrl:     order.payment_url,
        lastUpdated:    order.last_updated,
        createdAt:      order.created_date,
      });
    }

    // ── LIST MY SELL ORDERS ────────────────────────────────────────────────
    if (body.action === 'listMySellOrders') {
      const user = await base44.auth.me().catch(() => null);
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

      const orders = await base44.asServiceRole.entities.TransfiOrder.filter(
        { user_email: user.email, order_type: 'sell' },
        '-created_date',
        20
      );
      return Response.json({ orders });
    }

    // ── ADMIN: LIST ALL SELL ORDERS ────────────────────────────────────────
    if (body.action === 'adminListSellOrders') {
      const user = await base44.auth.me().catch(() => null);
      if (user?.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

      const { filterStatus, filterEmail, limit = 50 } = body;
      const filter = { order_type: 'sell' };
      if (filterStatus) filter.status = filterStatus;
      if (filterEmail)  filter.user_email = filterEmail;

      const orders = await base44.asServiceRole.entities.TransfiOrder.filter(filter, '-created_date', limit);
      return Response.json({ orders });
    }

    // ── WEBHOOK ────────────────────────────────────────────────────────────
    if (body.action === 'webhook') {
      const payload = body.payload || body;
      const { orderId, status, transactionId, type } = payload;

      console.log('[SellOrder] Webhook received:', JSON.stringify(payload).substring(0, 200));

      // Only handle sell webhooks
      if (type && type !== 'sell') {
        return Response.json({ received: true, note: 'not a sell order' });
      }

      if (!orderId && !transactionId) {
        return Response.json({ received: true, note: 'no orderId' });
      }

      const mappedStatus = SELL_STATUS_MAP[(status || '').toUpperCase()] || 'AWAITING_DEPOSIT';
      const lookupId = orderId || transactionId;

      try {
        const existing = await base44.asServiceRole.entities.TransfiOrder.filter({ transfi_order_id: lookupId });
        if (existing.length > 0) {
          await base44.asServiceRole.entities.TransfiOrder.update(existing[0].id, {
            status:          mappedStatus,
            webhook_payload: JSON.stringify(payload),
            ...(payload.fiatAmount && { fiat_amount: parseFloat(payload.fiatAmount) }),
            last_updated:    new Date().toISOString(),
          });
          console.log('[SellOrder] Webhook: updated order', existing[0].id, '→', mappedStatus);
        } else {
          await base44.asServiceRole.entities.TransfiOrder.create({
            order_type:       'sell',
            transfi_order_id: lookupId,
            user_email:       payload.email || 'webhook',
            fiat_amount:      parseFloat(payload.fiatAmount) || 0,
            fiat_currency:    payload.fiatCurrency || 'USD',
            crypto_currency:  payload.cryptoCurrency || '',
            crypto_network:   payload.network || '',
            crypto_amount:    parseFloat(payload.cryptoAmount) || 0,
            wallet_address:   'webhook',
            payout_method:    payload.paymentCode || '',
            status:           mappedStatus,
            webhook_payload:  JSON.stringify(payload),
            last_updated:     new Date().toISOString(),
          });
          console.log('[SellOrder] Webhook: created new sell order for', lookupId);
        }
      } catch (e) {
        console.error('[SellOrder] Webhook DB error:', e.message);
      }

      return Response.json({ received: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });

  } catch (err) {
    console.error('[SellOrder] Unhandled error:', err.message);
    return Response.json({ error: err.message }, { status: 500 });
  }
});