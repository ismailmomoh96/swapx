/**
 * Quidax NGN Buy/Sell Backend
 * Actions: getTicker, getMarkets, createBuyOrder, createSellOrder,
 *          getOrderStatus, listMyOrders, adminListOrders, webhook
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { createHmac } from 'node:crypto';

const WEBHOOK_SECRET = (Deno.env.get('QUIDAX_WEBHOOK_SECRET') || '').trim();
// Production endpoints only (no sandbox)
const BASE_URL       = 'https://app.quidax.io/api/v1';      // Merchant/user operations
const EXCHANGE_URL   = 'https://openapi.quidax.io/exchange-open-api/api/v1'; // Public market data

// Always read keys fresh from env (never cached at module level)
function getApiKey()      { return (Deno.env.get('QUIDAX_API_KEY')     || '').trim(); }
function getSecretKey()   { return (Deno.env.get('QUIDAX_SECRET_KEY')  || '').trim(); }

// ── Helpers ───────────────────────────────────────────────────────────────────

// Extract bank/payment details from nested Quidax response (handles multiple formats)
function extractBankDetails(qData) {
  const d = qData?.data || qData;
  
  // Try multiple field path patterns
  const candidates = [
    d?.bank,
    d?.payment,
    d?.fiat_payment,
    d?.bank_details,
    d?.payment_details,
    d?.account_info,
    d?.deposit_account,
  ];
  
  for (const obj of candidates) {
    if (obj && typeof obj === 'object') {
      return {
        bankName:     obj?.bank_name || obj?.bank || obj?.name || null,
        accountNumber: obj?.account_number || obj?.number || obj?.account || null,
        accountName:   obj?.account_name || obj?.holder_name || obj?.account_holder || null,
        reference:     obj?.reference || obj?.ref || obj?.transaction_ref || null,
      };
    }
  }
  
  // Direct field extraction as fallback
  return {
    bankName:     d?.bank_name || d?.bank || null,
    accountNumber: d?.account_number || d?.account || null,
    accountName:   d?.account_name || d?.account_holder || null,
    reference:     d?.reference || d?.ref || null,
  };
}

// Extract crypto deposit details from nested Quidax response
function extractDepositDetails(qData) {
  const d = qData?.data || qData;
  
  // Try multiple field path patterns
  const candidates = [
    d?.deposit,
    d?.wallet,
    d?.crypto_deposit,
    d?.payment_deposit,
    d?.deposit_info,
    d?.wallet_info,
  ];
  
  for (const obj of candidates) {
    if (obj && typeof obj === 'object') {
      return {
        address: obj?.address || obj?.deposit_address || null,
        memo:    obj?.memo || obj?.tag || obj?.destination_tag || null,
        network: obj?.network || obj?.blockchain || null,
      };
    }
  }
  
  // Direct field extraction as fallback
  return {
    address: d?.deposit_address || d?.address || null,
    memo:    d?.deposit_memo || d?.memo || d?.tag || null,
    network: d?.network || d?.blockchain || null,
  };
}

function authHeaders() {
  // Try secret key first (for authenticated endpoints like /users/me/orders)
  // Fall back to API key if secret not available
  const key = getSecretKey() || getApiKey();
  return {
    'Authorization': `Bearer ${key}`,
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  };
}

async function quidaxGet(path, { auth = true } = {}) {
  const headers = auth ? authHeaders() : { 'Accept': 'application/json' };
  const res = await fetch(`${BASE_URL}${path}`, { headers });
  const text = await res.text();
  try { return { status: res.status, data: JSON.parse(text) }; }
  catch { return { status: res.status, data: { raw: text } }; }
}

async function quidaxPost(path, body) {
  const url = `${BASE_URL}${path}`;
  console.log(`[Quidax] POST ${url}`, JSON.stringify(body).substring(0, 300));
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  const text = await res.text();
  console.log(`[Quidax] POST response HTTP ${res.status}:`, text.substring(0, 300));
  try { return { status: res.status, data: JSON.parse(text) }; }
  catch { return { status: res.status, data: { raw: text } }; }
}

// Map Quidax order states → SwapX internal states
const BUY_STATUS_MAP = {
  pending:    'PENDING',
  processing: 'PROCESSING',
  done:       'DONE',
  completed:  'DONE',
  failed:     'FAILED',
  cancelled:  'FAILED',
  wait:       'PENDING',
};

const SELL_STATUS_MAP = {
  pending:    'AWAITING_DEPOSIT',
  wait:       'AWAITING_DEPOSIT',
  processing: 'PROCESSING_PAYOUT',
  done:       'DONE',
  completed:  'DONE',
  failed:     'FAILED',
  cancelled:  'FAILED',
};

function mapBuyStatus(s)  { return BUY_STATUS_MAP[(s||'').toLowerCase()]  || 'PENDING'; }
function mapSellStatus(s) { return SELL_STATUS_MAP[(s||'').toLowerCase()] || 'AWAITING_DEPOSIT'; }

// ── Main Handler ──────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const rawBody = await req.text();
    const body = JSON.parse(rawBody || '{}');
    const base44 = createClientFromRequest(req);

    // ── GET MARKETS / TICKERS (from EXCHANGE_URL) ────────────────────────────
    if (body.action === 'getMarkets') {
      const res = await fetch(`${EXCHANGE_URL}/markets/tickers`, {
        headers: { 'Accept': 'application/json' },
      });
      const data = await res.json().catch(() => ({}));
      if (res.status !== 200) return Response.json({ error: 'Failed to fetch markets', detail: data }, { status: 502 });
      return Response.json({ markets: data?.data || data });
    }

    if (body.action === 'getTicker') {
      const { pair } = body; // e.g. "btcngn" or "btcghs"
      if (!pair) return Response.json({ error: 'pair required' }, { status: 400 });

      // Public endpoint on EXCHANGE_URL — no auth needed for market tickers
      const res = await fetch(`${EXCHANGE_URL}/markets/tickers/${pair}`, {
        headers: { 'Accept': 'application/json' },
      });
      const data = await res.json().catch(() => ({}));
      console.log(`[Quidax] getTicker ${pair} → HTTP ${res.status}`, JSON.stringify(data).substring(0, 200));

      if (res.status === 200 && !data?.raw) {
        // Quidax returns nested structure: data.btcngn.ticker or data[pair].ticker
        let ticker = data?.data?.[pair]?.ticker || data?.[pair]?.ticker || data?.data?.ticker || data?.ticker || data?.data || data;
        
        // Validate ticker has actual prices (not all-zero / stale)
        const sellVal = parseFloat(ticker?.sell || ticker?.last || 0);
        if (sellVal > 0) {
          return Response.json({ ticker });
        }
        console.log(`[Quidax] ${pair} ticker has zero/invalid prices:`, JSON.stringify(ticker).substring(0, 300));
      }

      // GHS fallback: bridge via NGN pair + USDTGHS + USDTNGN rates
      if (pair.endsWith('ghs')) {
        const coinSymbol = pair.replace('ghs', '');
        console.log(`[Quidax] GHS direct pair failed, using NGN→GHS bridge for ${coinSymbol}`);
        try {
          const [r1, r2, r3] = await Promise.all([
            fetch(`${EXCHANGE_URL}/markets/tickers/${coinSymbol}ngn`, { headers: { 'Accept': 'application/json' } }),
            fetch(`${EXCHANGE_URL}/markets/tickers/usdtghs`,          { headers: { 'Accept': 'application/json' } }),
            fetch(`${EXCHANGE_URL}/markets/tickers/usdtngn`,          { headers: { 'Accept': 'application/json' } }),
          ]);
          const ngnData       = await r1.json().catch(() => ({}));
          const ghsUsdtData   = await r2.json().catch(() => ({}));
          const ngnUsdtData   = await r3.json().catch(() => ({}));
          const ngnTicker     = ngnData?.data?.ticker    || ngnData?.ticker;
          const ghsUsdtTicker = ghsUsdtData?.data?.ticker || ghsUsdtData?.ticker;
          const ngnUsdtTicker = ngnUsdtData?.data?.ticker || ngnUsdtData?.ticker;

          if (ngnTicker && ghsUsdtTicker && ngnUsdtTicker) {
            const usdtNgnRate = parseFloat(ngnUsdtTicker.sell || ngnUsdtTicker.last || 0);
            const usdtGhsRate = parseFloat(ghsUsdtTicker.sell || ghsUsdtTicker.last || 0);
            if (usdtNgnRate > 0 && usdtGhsRate > 0) {
              const factor = usdtGhsRate / usdtNgnRate;
              const syntheticTicker = {
                sell: (parseFloat(ngnTicker.sell  || ngnTicker.last || 0) * factor).toFixed(4),
                buy:  (parseFloat(ngnTicker.buy   || ngnTicker.last || 0) * factor).toFixed(4),
                last: (parseFloat(ngnTicker.last  || 0) * factor).toFixed(4),
                _synthetic: true,
              };
              console.log(`[Quidax] Synthetic GHS ticker for ${pair}:`, JSON.stringify(syntheticTicker));
              return Response.json({ ticker: syntheticTicker });
            }
          }
        } catch (e) {
          console.error(`[Quidax] GHS bridge failed:`, e.message);
        }
      }

      console.error(`[Quidax] getTicker failed for ${pair}:`, JSON.stringify(data));
      return Response.json({ error: 'Failed to fetch ticker', detail: data }, { status: 502 });
    }

    // ── CREATE BUY ORDER (NGN → Crypto) ──────────────────────────────────────
    if (body.action === 'createBuyOrder') {
      const user = await base44.auth.me().catch(() => null);
      const {
        cryptoCurrency,   // e.g. "BTC"
        fiatAmount,       // NGN amount
        walletAddress,
        network,
      } = body.params || {};

      if (!cryptoCurrency) return Response.json({ error: 'cryptoCurrency required' }, { status: 400 });
      if (!fiatAmount || parseFloat(fiatAmount) <= 0) return Response.json({ error: 'Invalid fiat amount' }, { status: 400 });
      if (!walletAddress) return Response.json({ error: 'walletAddress required' }, { status: 400 });

      const fiatCurrency = (body.params?.fiatCurrency || 'NGN').toUpperCase();
      const pair = `${cryptoCurrency.toLowerCase()}${fiatCurrency.toLowerCase()}`;

      // Fetch current ticker for rate display (public endpoint)
      let rate = null;
      try {
        const tickerRes = await quidaxGet(`/markets/tickers/${pair}`, { auth: false });
        const t = tickerRes.data?.data?.ticker || tickerRes.data?.ticker;
        rate = parseFloat(t?.sell || t?.last) || null;
        console.log(`[Quidax] Buy ticker ${pair} → rate=${rate}`);
      } catch (_) {}

      // Create order via Quidax API: POST /users/me/orders
      const orderPayload = {
        market:   pair,
        side:     'buy',
        volume:   String(fiatAmount),
        ord_type: 'market',
      };

      const res = await fetch(`${BASE_URL}/users/me/orders`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(orderPayload),
      });
      const qData = await res.json().catch(() => ({}));
      console.log(`[Quidax] createBuyOrder FULL RAW RESPONSE HTTP ${res.status}:`, JSON.stringify(qData, null, 2));
      const status = res.status;
      const qOrderId = qData?.data?.id || qData?.id || `qdx_buy_${Date.now()}`;
      const estimatedCrypto = rate ? (parseFloat(fiatAmount) / rate).toFixed(8) : null;

      // Extract bank details from response
      const bankDetails = extractBankDetails(qData);
      console.log('[Quidax] Extracted buy bank details:', JSON.stringify(bankDetails));

      // Save to DB
      let savedId = null;
      try {
        const saved = await base44.asServiceRole.entities.QuidaxOrder.create({
          order_type:      'buy',
          quidax_order_id: String(qOrderId),
          user_email:      user?.email || 'guest',
          fiat_amount:     parseFloat(fiatAmount),
          fiat_currency:   'NGN',
          crypto_currency: cryptoCurrency.toUpperCase(),
          crypto_network:  network || '',
          wallet_address:  walletAddress,
          bank_name:       bankDetails.bankName || '',
          account_number:  bankDetails.accountNumber || '',
          account_name:    bankDetails.accountName || '',
          exchange_rate:   rate,
          estimated_crypto: estimatedCrypto ? parseFloat(estimatedCrypto) : null,
          status:          status === 200 || status === 201 ? mapBuyStatus(qData?.data?.state || 'pending') : 'PENDING',
          raw_response:    JSON.stringify(qData),
          last_updated:    new Date().toISOString(),
        });
        savedId = saved.id;
      } catch (dbErr) {
        console.warn('[Quidax] DB save failed:', dbErr.message);
      }

      if (status !== 200 && status !== 201) {
        console.warn('[Quidax] Buy order API error:', status, JSON.stringify(qData));
      }

      return Response.json({
        orderId:         savedId,
        quidaxOrderId:   String(qOrderId),
        status:          'PENDING',
        exchangeRate:    rate,
        estimatedCrypto,
        fiatAmount:      parseFloat(fiatAmount),
        cryptoCurrency:  cryptoCurrency.toUpperCase(),
        bankName:        bankDetails.bankName || 'Awaiting merchant funding instructions from Quidax API',
        accountNumber:   bankDetails.accountNumber || '',
        accountName:     bankDetails.accountName || '',
        reference:       bankDetails.reference || '',
      });
    }

    // ── CREATE SELL ORDER (Crypto → NGN) ────────────────────────────────────
    if (body.action === 'createSellOrder') {
      const user = await base44.auth.me().catch(() => null);
      const {
        cryptoCurrency,
        cryptoAmount,
        network,
        bankName,
        accountNumber,
        accountName,
        bankCode,
      } = body.params || {};

      if (!cryptoCurrency) return Response.json({ error: 'cryptoCurrency required' }, { status: 400 });
      if (!cryptoAmount || parseFloat(cryptoAmount) <= 0) return Response.json({ error: 'Invalid crypto amount' }, { status: 400 });
      if (!accountNumber) return Response.json({ error: 'Bank account number required' }, { status: 400 });

      const fiatCurrency = (body.params?.fiatCurrency || 'NGN').toUpperCase();
      const pair = `${cryptoCurrency.toLowerCase()}${fiatCurrency.toLowerCase()}`;

      // Fetch current rate (public endpoint)
      let rate = null;
      let estimatedNgn = null;
      try {
        const tickerRes = await quidaxGet(`/markets/tickers/${pair}`, { auth: false });
        const t = tickerRes.data?.data?.ticker || tickerRes.data?.ticker;
        rate = parseFloat(t?.buy || t?.last) || null;
        if (rate) estimatedNgn = (parseFloat(cryptoAmount) * rate).toFixed(2);
        console.log(`[Quidax] Sell ticker ${pair} → rate=${rate}`);
      } catch (_) {}

      // Try to extract deposit address from order creation response first
      let depositAddress = null;
      let depositMemo = null;
      let depositNetwork = null;
      const coin = cryptoCurrency.toLowerCase();

      // Note: We'll check order response for deposit details AFTER creating the order

      // If not found, query wallet endpoints
      if (!depositAddress) {
        // Try 1: /users/me/wallets/{coin}/deposit_addresses
        try {
          const r1 = await quidaxGet(`/users/me/wallets/${coin}/deposit_addresses`);
          console.log(`[Quidax] wallet deposit_addresses (${coin}) HTTP ${r1.status}:`, JSON.stringify(r1.data, null, 2));
          const addr = r1.data?.data?.[0]?.address || r1.data?.data?.address || r1.data?.address || null;
          const memo = r1.data?.data?.[0]?.memo || r1.data?.data?.memo || r1.data?.memo || null;
          const network = r1.data?.data?.[0]?.network || r1.data?.data?.network || r1.data?.network || null;
          if (addr) { depositAddress = addr; depositMemo = memo; depositNetwork = network; }
        } catch (e) { console.warn('[Quidax] wallet deposit_addresses failed:', e.message); }
      }

      // Try 2: /users/me/wallets/{coin}
      if (!depositAddress) {
        try {
          const r2 = await quidaxGet(`/users/me/wallets/${coin}`);
          console.log(`[Quidax] wallet/${coin} HTTP ${r2.status}:`, JSON.stringify(r2.data, null, 2));
          depositAddress = r2.data?.data?.deposit_address || r2.data?.deposit_address || null;
          depositMemo    = r2.data?.data?.deposit_memo    || r2.data?.deposit_memo    || null;
          depositNetwork = r2.data?.data?.network         || r2.data?.network         || null;
        } catch (e) { console.warn('[Quidax] wallet info failed:', e.message); }
      }

      // Try 3: /users/me/deposit_addresses?currency={coin}
      if (!depositAddress) {
        try {
          const r3 = await quidaxGet(`/users/me/deposit_addresses?currency=${coin}`);
          console.log(`[Quidax] deposit_addresses?currency=${coin} HTTP ${r3.status}:`, JSON.stringify(r3.data, null, 2));
          const items = r3.data?.data || [];
          const item = Array.isArray(items) ? items[0] : items;
          depositAddress = item?.address || item?.deposit_address || null;
          depositMemo    = item?.memo || item?.deposit_memo || null;
          depositNetwork = item?.network || item?.blockchain || null;
        } catch (e) { console.warn('[Quidax] deposit_addresses query failed:', e.message); }
      }

      console.log(`[Quidax] Final deposit for ${coin}: address=${depositAddress || 'NOT FOUND'}, memo=${depositMemo || 'none'}, network=${depositNetwork || 'none'}`);

      // Create sell order: POST /users/me/orders
      const orderPayload = {
        market:   pair,
        side:     'sell',
        volume:   String(cryptoAmount),
        ord_type: 'market',
      };

      const res = await fetch(`${BASE_URL}/users/me/orders`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(orderPayload),
      });
      const qData = await res.json().catch(() => ({}));
      console.log(`[Quidax] createSellOrder FULL RAW RESPONSE HTTP ${res.status}:`, JSON.stringify(qData, null, 2));
      const status = res.status;
      const qOrderId = qData?.data?.id || qData?.id || `qdx_sell_${Date.now()}`;

      // Try to extract deposit address from order response itself
      if (status === 200 || status === 201) {
        const depositDetails = extractDepositDetails(qData);
        if (depositDetails.address) {
          depositAddress = depositDetails.address;
          depositMemo = depositDetails.memo;
          depositNetwork = depositDetails.network;
          console.log(`[Quidax] Deposit address found in sell order response: ${depositAddress}`);
        }
      }

      // Save to DB
      let savedId = null;
      try {
        const saved = await base44.asServiceRole.entities.QuidaxOrder.create({
          order_type:       'sell',
          quidax_order_id:  String(qOrderId),
          user_email:       user?.email || 'guest',
          fiat_amount:      estimatedNgn ? parseFloat(estimatedNgn) : 0,
          fiat_currency:    'NGN',
          crypto_currency:  cryptoCurrency.toUpperCase(),
          crypto_network:   network || '',
          crypto_amount:    parseFloat(cryptoAmount),
          deposit_address:  depositAddress || '',
          deposit_memo:     depositMemo || '',
          bank_name:        bankName || '',
          account_number:   accountNumber || '',
          account_name:     accountName || '',
          bank_code:        bankCode || '',
          exchange_rate:    rate,
          estimated_fiat:   estimatedNgn ? parseFloat(estimatedNgn) : null,
          status:           status === 200 || status === 201 ? mapSellStatus(qData?.data?.state || 'pending') : 'AWAITING_DEPOSIT',
          raw_response:     JSON.stringify(qData),
          last_updated:     new Date().toISOString(),
        });
        savedId = saved.id;
      } catch (dbErr) {
        console.warn('[Quidax] DB sell save failed:', dbErr.message);
      }

      return Response.json({
        orderId:         savedId,
        quidaxOrderId:   String(qOrderId),
        status:          'AWAITING_DEPOSIT',
        depositAddress:  depositAddress || 'Awaiting merchant deposit address from Quidax API',
        depositMemo:     depositMemo || '',
        depositNetwork:  depositNetwork || cryptoCurrency.toUpperCase(),
        exchangeRate:    rate,
        estimatedNgn,
        cryptoAmount:    parseFloat(cryptoAmount),
        cryptoCurrency:  cryptoCurrency.toUpperCase(),
      });
    }

    // ── GET BUY PAYMENT DETAILS (NGN virtual bank account) ──────────────────
    if (body.action === 'getBuyPaymentDetails') {
      // Fetch the user's dedicated NGN virtual bank account for fiat deposits
      // Tries multiple Quidax endpoints to find the virtual NUBAN account
      let paymentDetails = null;

      // Try 1: /users/me/wallets/ngn/deposit_addresses
      try {
        const r1 = await quidaxGet('/users/me/wallets/ngn/deposit_addresses');
        console.log('[Quidax:getBuyPaymentDetails] endpoint1 HTTP', r1.status, JSON.stringify(r1.data).substring(0, 500));
        const items = r1.data?.data;
        const item = Array.isArray(items) ? items[0] : items;
        if (item?.account_number || item?.address) {
          paymentDetails = {
            accountNumber: item.account_number || item.address,
            bankName:      item.bank_name || item.bank || 'Wema Bank',
            accountName:   item.account_name || item.name || 'Quidax/Your Name',
            reference:     item.reference || item.memo || item.tag || null,
            expiresAt:     item.expires_at || null,
          };
        }
      } catch (e) { console.warn('[Quidax:getBuyPaymentDetails] endpoint1 failed:', e.message); }

      // Try 2: /users/me/wallets/ngn
      if (!paymentDetails) {
        try {
          const r2 = await quidaxGet('/users/me/wallets/ngn');
          console.log('[Quidax:getBuyPaymentDetails] endpoint2 HTTP', r2.status, JSON.stringify(r2.data).substring(0, 500));
          const d = r2.data?.data || r2.data;
          if (d?.deposit_address || d?.account_number) {
            paymentDetails = {
              accountNumber: d.account_number || d.deposit_address,
              bankName:      d.bank_name || 'Wema Bank',
              accountName:   d.account_name || d.name || 'Quidax/Your Name',
              reference:     d.reference || d.memo || null,
              expiresAt:     d.expires_at || null,
            };
          }
        } catch (e) { console.warn('[Quidax:getBuyPaymentDetails] endpoint2 failed:', e.message); }
      }

      // Try 3: /users/me/deposit_addresses?currency=ngn
      if (!paymentDetails) {
        try {
          const r3 = await quidaxGet('/users/me/deposit_addresses?currency=ngn');
          console.log('[Quidax:getBuyPaymentDetails] endpoint3 HTTP', r3.status, JSON.stringify(r3.data).substring(0, 500));
          const items = r3.data?.data || [];
          const item = Array.isArray(items) ? items[0] : items;
          if (item?.account_number || item?.address) {
            paymentDetails = {
              accountNumber: item.account_number || item.address,
              bankName:      item.bank_name || item.bank || 'Wema Bank',
              accountName:   item.account_name || item.name || 'Quidax/Your Name',
              reference:     item.reference || item.memo || null,
              expiresAt:     item.expires_at || null,
            };
          }
        } catch (e) { console.warn('[Quidax:getBuyPaymentDetails] endpoint3 failed:', e.message); }
      }

      console.log('[Quidax:getBuyPaymentDetails] Result:', JSON.stringify(paymentDetails));

      if (!paymentDetails) {
        return Response.json({ error: 'Payment details not available', raw: true }, { status: 404 });
      }

      return Response.json({ paymentDetails });
    }

    // ── GET DEPOSIT ADDRESS (for sell modal) ────────────────────────────────
    if (body.action === 'getDepositAddress') {
      const { currency } = body;
      if (!currency) return Response.json({ error: 'currency required' }, { status: 400 });
      const coin = currency.toLowerCase();

      let depositAddress = null;
      let depositMemo = null;

      // Try 1: /users/me/wallets/{coin}/deposit_addresses
      try {
        const r1 = await quidaxGet(`/users/me/wallets/${coin}/deposit_addresses`);
        console.log(`[Quidax:getDepositAddress] endpoint1 (${coin}) HTTP ${r1.status}:`, JSON.stringify(r1.data).substring(0, 500));
        const addr = r1.data?.data?.[0]?.address || r1.data?.data?.address || r1.data?.address || null;
        const memo = r1.data?.data?.[0]?.memo || r1.data?.data?.memo || r1.data?.memo || null;
        if (addr) { depositAddress = addr; depositMemo = memo; }
      } catch (e) { console.warn('[Quidax:getDepositAddress] endpoint1 failed:', e.message); }

      // Try 2: /users/me/wallets/{coin}
      if (!depositAddress) {
        try {
          const r2 = await quidaxGet(`/users/me/wallets/${coin}`);
          console.log(`[Quidax:getDepositAddress] endpoint2 HTTP ${r2.status}:`, JSON.stringify(r2.data).substring(0, 500));
          depositAddress = r2.data?.data?.deposit_address || r2.data?.deposit_address || null;
          depositMemo    = r2.data?.data?.deposit_memo    || r2.data?.deposit_memo    || null;
        } catch (e) { console.warn('[Quidax:getDepositAddress] endpoint2 failed:', e.message); }
      }

      // Try 3: /users/me/deposit_addresses?currency={coin}
      if (!depositAddress) {
        try {
          const r3 = await quidaxGet(`/users/me/deposit_addresses?currency=${coin}`);
          console.log(`[Quidax:getDepositAddress] endpoint3 HTTP ${r3.status}:`, JSON.stringify(r3.data).substring(0, 500));
          const items = r3.data?.data || [];
          const item = Array.isArray(items) ? items[0] : items;
          depositAddress = item?.address || item?.deposit_address || null;
          depositMemo    = item?.memo || item?.deposit_memo || null;
        } catch (e) { console.warn('[Quidax:getDepositAddress] endpoint3 failed:', e.message); }
      }

      console.log(`[Quidax:getDepositAddress] Result for ${coin}: address=${depositAddress || 'NOT FOUND'}, memo=${depositMemo || 'none'}`);

      if (!depositAddress) {
        return Response.json({ error: 'Deposit address not available', currency: coin }, { status: 404 });
      }

      return Response.json({ depositAddress, depositMemo, currency: coin });
    }

    // ── GET ORDER STATUS ─────────────────────────────────────────────────────
    if (body.action === 'getOrderStatus') {
      const { orderId } = body;
      if (!orderId) return Response.json({ error: 'orderId required' }, { status: 400 });

      const orders = await base44.asServiceRole.entities.QuidaxOrder.filter({ id: orderId });
      if (!orders.length) return Response.json({ error: 'Order not found' }, { status: 404 });

      const order = orders[0];

      // Sync live status from Quidax if we have a real order ID
      if (order.quidax_order_id && !order.quidax_order_id.startsWith('qdx_')) {
        try {
          const { status: apiStatus, data } = await quidaxGet(`/orders/${order.quidax_order_id}`);
          if (apiStatus === 200) {
            const rawState = data?.data?.state || data?.state;
            const mapped = order.order_type === 'sell' ? mapSellStatus(rawState) : mapBuyStatus(rawState);
            if (mapped !== order.status) {
              await base44.asServiceRole.entities.QuidaxOrder.update(order.id, {
                status:       mapped,
                raw_response: JSON.stringify(data),
                last_updated: new Date().toISOString(),
              });
              order.status = mapped;
            }
          }
        } catch (e) {
          console.warn('[Quidax] Live status fetch failed:', e.message);
        }
      }

      return Response.json({ order });
    }

    // ── LIST MY ORDERS ───────────────────────────────────────────────────────
    if (body.action === 'listMyOrders') {
      const user = await base44.auth.me().catch(() => null);
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

      const filter = { user_email: user.email };
      if (body.orderType) filter.order_type = body.orderType;

      const orders = await base44.asServiceRole.entities.QuidaxOrder.filter(filter, '-created_date', 30);
      return Response.json({ orders });
    }

    // ── ADMIN: LIST ALL ORDERS ───────────────────────────────────────────────
    if (body.action === 'adminListOrders') {
      const user = await base44.auth.me().catch(() => null);
      if (user?.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

      const { filterStatus, filterEmail, orderType, limit = 100 } = body;
      const filter = {};
      if (filterStatus) filter.status = filterStatus;
      if (filterEmail)  filter.user_email = filterEmail;
      if (orderType)    filter.order_type = orderType;

      const orders = await base44.asServiceRole.entities.QuidaxOrder.filter(filter, '-created_date', limit);
      return Response.json({ orders });
    }

    // ── WEBHOOK ──────────────────────────────────────────────────────────────
    if (body.action === 'webhook') {
      // Verify webhook signature if secret is set
      const sig = req.headers?.get?.('x-quidax-signature') || body._sig || '';
      if (WEBHOOK_SECRET && sig) {
        const expected = createHmac('sha256', WEBHOOK_SECRET).update(rawBody).digest('hex');
        if (sig !== expected) {
          console.warn('[Quidax] Webhook signature mismatch');
          return Response.json({ error: 'Invalid signature' }, { status: 401 });
        }
      }

      const payload = body.payload || body;
      const { id: qOrderId, state, type } = payload;

      console.log('[Quidax] Webhook:', JSON.stringify(payload).substring(0, 300));

      if (!qOrderId) return Response.json({ received: true, note: 'no order id' });

      const isSell = type === 'sell' || payload.side === 'sell';
      const mappedStatus = isSell ? mapSellStatus(state) : mapBuyStatus(state);

      try {
        const existing = await base44.asServiceRole.entities.QuidaxOrder.filter({
          quidax_order_id: String(qOrderId),
        });
        if (existing.length > 0) {
          await base44.asServiceRole.entities.QuidaxOrder.update(existing[0].id, {
            status:          mappedStatus,
            webhook_payload: JSON.stringify(payload),
            last_updated:    new Date().toISOString(),
          });
          console.log('[Quidax] Webhook updated order', existing[0].id, '→', mappedStatus);
        }
      } catch (e) {
        console.error('[Quidax] Webhook DB error:', e.message);
      }

      return Response.json({ received: true });
    }

    // ── DEBUG AUTH ───────────────────────────────────────────────────────────
    if (body.action === 'debugAuth') {
      const ak = getApiKey();
      const sk = getSecretKey();

      // Test both keys
      const [r1, r2] = await Promise.all([
        fetch(`${BASE_URL}/users/me`, {
          headers: { 'Authorization': `Bearer ${ak}`, 'Accept': 'application/json' }
        }),
        fetch(`${BASE_URL}/users/me`, {
          headers: { 'Authorization': `Bearer ${sk}`, 'Accept': 'application/json' }
        }),
      ]);
      const t1 = await r1.text();
      const t2 = await r2.text();

      return Response.json({
        api_key: ak ? ak.substring(0, 6) + '...' + ak.slice(-4) : '(empty)',
        secret_key: sk ? sk.substring(0, 6) + '...' + sk.slice(-4) : '(empty)',
        base_url: BASE_URL,
        test_with_api_key: { status: r1.status, body: t1.substring(0, 300) },
        test_with_secret_key: { status: r2.status, body: t2.substring(0, 300) },
      });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });

  } catch (err) {
    console.error('[Quidax] Unhandled error:', err.message);
    return Response.json({ error: err.message }, { status: 500 });
  }
});