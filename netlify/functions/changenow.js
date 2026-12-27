import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = (supabaseUrl && supabaseKey)
  ? createClient(supabaseUrl, supabaseKey)
  : null;

const API = 'https://api.changenow.io/v2';
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };
const headers = { 'x-changenow-api-key': process.env.CHANGENOW_API_KEY, 'Content-Type': 'application/json' };

// --- Order email via Resend (same template as send-order-email.js) ---
async function sendChangeNowOrderEmail({ to, orderId, fromCurrency, toCurrency, fromAmount, toAmount, payAddress }) {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey || !to || !orderId) return;
    const from = (process.env.EMAIL_FROM?.includes("<") ? process.env.EMAIL_FROM : `SwapX <${process.env.EMAIL_FROM || "orders@swapx.pro"}>`);
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; color: #ffffff; padding: 24px; border-radius: 12px;">
        <h2 style="margin: 0 0 8px 0;">SwapX</h2>
        <p style="color: #94a3b8; margin: 0 0 20px 0;">Your order update</p>
        <p><strong>Order ID:</strong> ${orderId}</p>
        <p><strong>Type:</strong> SWAP</p>
        <p><strong>Status:</strong> PENDING</p>
        <p><strong>You send:</strong> ${fromAmount || "-"} ${(fromCurrency || "").toUpperCase()}</p>
        <p><strong>You receive:</strong> ${toAmount || "-"} ${(toCurrency || "").toUpperCase()}</p>
        ${payAddress ? `<p><strong>Pay to:</strong><br/><span style="word-break: break-all;">${payAddress}</span></p>` : ""}
        <p style="margin-top: 20px;">Track your order here: <a href="https://swapx.pro/track" style="color: #38bdf8;">swapx.pro/track</a><br/>Enter your Order ID: <strong>${orderId}</strong></p>
        <p style="color: #94a3b8; font-size: 12px; margin-top: 24px;">If you did not create this order, ignore this email.<br/>Support: support@swapx.pro</p>
      </div>
    `;
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject: `SwapX Order ${orderId} - SWAP PENDING`, html }),
    });
  } catch (e) {
    console.log("ChangeNOW email failed:", e.message);
  }
}

// --- IP for Admin: where the user actually was ---
function getClientIp(event) {
  const h = event.headers || {};
  const xff = h['x-forwarded-for'] || h['x-nf-client-connection-ip'] || h['client-ip'] || h['x-real-ip'] || '';
  return String(xff).split(',')[0].trim() || null;
}
async function lookupIpGeo(ip) {
  if (!ip || ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.')) return {};
  try {
    const r = await fetch(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,regionName,city,zip`);
    const d = await r.json();
    if (d?.status === 'success') return { ip_country: d.country || null, ip_state: d.regionName || null, ip_city: d.city || null, ip_zip: d.zip || null };
  } catch {}
  try {
    const r = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/json/`);
    if (!r.ok) return {};
    const d = await r.json();
    if (d?.error) return {};
    return { ip_country: d.country_name || d.country || null, ip_state: d.region || null, ip_city: d.city || null, ip_zip: d.postal || null };
  } catch { return {}; }
}
async function buildIpFields(event, body) {
  const clientIp = getClientIp(event);
  const bodyIp = body?.ip_address || body?.ip || null;
  const isLocalIp = !clientIp || clientIp === '::1' || clientIp === '127.0.0.1';
  let publicIp = isLocalIp ? bodyIp : clientIp;
  if (isLocalIp && !publicIp) {
    try { const r = await fetch('https://api.ipify.org?format=json'); const d = await r.json(); publicIp = d?.ip || null; } catch {}
  }
  const geo = await lookupIpGeo(publicIp);
  return {
    ip_address: publicIp || body?.ip_address || body?.ip || clientIp || null,
    ip_country: body?.ip_country || geo.ip_country || null,
    ip_state: body?.ip_state || geo.ip_state || null,
    ip_city: body?.ip_city || geo.ip_city || null,
    ip_zip: body?.ip_zip || body?.ip_zip_code || geo.ip_zip || null,
    country: body?.country || geo.ip_country || null,
  };
}

// ChangeNOW needs lowercase: BTC -> btc, SOL -> sol
const norm = (c) => String(c || '').toLowerCase().trim();
function coinLabel(code, network) {
  const base = String(code || '').toUpperCase();
  const net = String(network || '').toUpperCase();
  if (!['USDT','USDC','DAI'].includes(base) || !net) return base;
  const suffix = net === 'ETH' ? 'ERC20' : net === 'TRX' ? 'TRC20' : net;
  return base.endsWith(suffix) ? base : base + suffix;
}

// Accept every param style the frontend might send:
// { from, to, amount } OR { fromCcy, toCcy, amount } OR { params: { ... } } OR { fromCurrency, toCurrency, fromAmount }
function getParams(p) {
  const src = p?.params || p || {};
  const fromRaw = src.from || src.fromCurrency || src.fromCcy || src.from_asset || src.fromAsset;
  const toRaw = src.to || src.toCurrency || src.toCcy || src.to_asset || src.toAsset;
  const amountRaw = src.amount ?? src.fromAmount ?? src.from_amount ?? src.fromAmountValue;
  let flow = src.flow === 'fixed' ? 'fixed-rate' : (src.flow || 'standard');
  // Map FixedFloat style type: fixed / float -> ChangeNOW flow: fixed / standard
  if (src.type === 'fixed') flow = 'fixed-rate';
  if (src.type === 'float') flow = 'standard';
  if (src.rateType === 'fixed') flow = 'fixed-rate';
  if (src.rateType === 'float') flow = 'standard';
  return {
    from: norm(fromRaw),
    to: norm(toRaw),
    amount: amountRaw,
    flow,
    address: src.address || src.payoutAddress || src.toAddress || '',
    extraId: src.extraId || src.extra_id || '',
    refundAddress: src.refundAddress || src.refund_address || '',
    email: src.email || src.contactEmail || src.userEmail || src.user_email || src.userId || src.user_id || '',
    id: src.id || src.orderId || src.exchangeId || src.provider_order_id || '',
    fromNetwork: norm(src.fromNetwork || src.from_network || src.fromNet || ''),
    toNetwork: norm(src.toNetwork || src.to_network || src.toNet || ''),
    rateId: src.rateId || src.rate_id || '',
  };
}

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const body = JSON.parse(event.body || '{}');
    const action = body.action;
    const p = getParams(body);
    // Fallback: frontend may send logged-in email as userId / userEmail at top level
    if (!p.email) {
      p.email = body?.userId || body?.userEmail || body?.user_email || body?.params?.userId || body?.params?.userEmail || body?.params?.user_email || '';
    }

    if (action === 'currencies') {
      const r = await fetch(`${API}/exchange/currencies?active=true`, { headers });
      const data = await r.json();
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    // estimate / getRate / getPrice / rate / price all do the same thing
    if (['estimate', 'getRate', 'getPrice', 'rate', 'price', 'getEstimate'].includes(action)) {
      if (!p.from || !p.to || !p.amount) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Missing from/to/amount' }) };
      }
      const qs = new URLSearchParams({
        fromCurrency: p.from,
        toCurrency: p.to,
        fromAmount: String(p.amount),
        flow: p.flow,
      });
      if (p.fromNetwork) qs.set('fromNetwork', p.fromNetwork);
      if (p.toNetwork) qs.set('toNetwork', p.toNetwork);
      const r = await fetch(`${API}/exchange/estimated-amount?${qs.toString()}`, { headers });
      const data = await r.json();

      if (data?.error || data?.message) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: data.error || data.message, message: data.message || data.error, raw: data }) };
      }

      const toAmount = data?.toAmount ?? data?.estimatedAmount ?? data?.to?.amount ?? null;
      return {
        statusCode: 200,
        headers: HEADERS,
        body: JSON.stringify({
          ...data,
          toAmount,
          estimatedAmount: toAmount,
          fromAmount: p.amount,
          fromCurrency: p.from,
          toCurrency: p.to,
          flow: p.flow,
          data: {
            from: { amount: p.amount, currency: p.from, code: p.from },
            to: { amount: toAmount, currency: p.to, code: p.to },
          },
        }),
      };
    }

    // min / max limits
    if (['range', 'minAmount', 'getMinAmount', 'limits', 'getLimits', 'getRange', 'minMax'].includes(action)) {
      const qs = new URLSearchParams({
        fromCurrency: p.from,
        toCurrency: p.to,
        flow: p.flow,
      });
      if (p.fromNetwork) qs.set('fromNetwork', p.fromNetwork);
      if (p.toNetwork) qs.set('toNetwork', p.toNetwork);
      const r = await fetch(`${API}/exchange/range?${qs.toString()}`, { headers });
      const data = await r.json();
      const min = data?.minAmount ?? data?.min ?? null;
      const max = data?.maxAmount ?? data?.max ?? null;
      return {
        statusCode: 200,
        headers: HEADERS,
        body: JSON.stringify({ ...data, min, max, minAmount: min, maxAmount: max, data: { from: { min, max }, to: { min, max } } }),
      };
    }

    // FIX: frontend sends 'createTransaction', old code only knew 'create'
    // Accept create, createTransaction, createOrder — all do the same thing
    if (['create', 'createTransaction', 'createOrder'].includes(action)) {
      if (!p.from || !p.to || !p.amount) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Missing from/to/amount' }) };
      }
      if (!p.address) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Recipient address is required' }) };
      }
      const payload = {
        fromCurrency: p.from,
        toCurrency: p.to,
        fromAmount: p.amount,
        address: p.address,
        extraId: p.extraId || '',
        refundAddress: p.refundAddress || '',
        contactEmail: p.email || '',
        flow: p.flow || 'standard',
        ...(p.flow === 'fixed-rate' && p.rateId ? { rateId: p.rateId } : {}),
      };
      if (p.fromNetwork) payload.fromNetwork = p.fromNetwork;
      if (p.toNetwork) payload.toNetwork = p.toNetwork;

      const r = await fetch(`${API}/exchange`, {
        method: 'POST', headers,
        body: JSON.stringify(payload),
      });
      const data = await r.json();

      // ChangeNOW returned an error — pass it through so frontend can show it
      if (data?.error || data?.message) {
        return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ error: data.error || data.message, message: data.message || data.error, raw: data }) };
      }

      if (data?.id) {
        // Save to SwapOrder with the EXACT columns TrackOrder reads.
        try {
          if (supabase) {
            const payinAddress = data.payinAddress || data.address || data.payin_address || null;
            const ipFields = await buildIpFields(event, body);
            const { error: dbError } = await supabase.from('SwapOrder').insert([{
              order_id: String(data.id),
              provider: 'ChangeNOW',
              token: null,
              from_currency: coinLabel(p.from, data.fromNetwork || p.fromNetwork),
              to_currency: coinLabel(p.to, data.toNetwork || p.toNetwork),
              from_amount: data.fromAmount ?? p.amount,
              to_amount: data.toAmount ?? data.to?.amount ?? null,
              rate_type: p.flow === 'fixed-rate' ? 'fixed' : 'float',
              status: 'PENDING',
              deposit_address: payinAddress,
              recipient_address: p.address,
              expires_at: null,
              created_by: p.email || null,
              ...ipFields,
            }]);
            if (dbError) {
              console.error('[changenow] SwapOrder insert failed:', dbError.message, dbError.details);
            }
          }
        } catch (dbErr) {
          console.error('[changenow] SwapOrder insert threw:', dbErr?.message || dbErr);
        }
        // Email: ChangeNOW order created - never blocks order
        if (p.email) {
          await sendChangeNowOrderEmail({
            to: p.email,
            orderId: String(data.id),
            fromCurrency: coinLabel(p.from, data.fromNetwork || p.fromNetwork),
            toCurrency: coinLabel(p.to, data.toNetwork || p.toNetwork),
            fromAmount: data.fromAmount ?? p.amount,
            toAmount: data.toAmount ?? null,
            payAddress: data.payinAddress || data.address || data.payin_address || null,
          });
        }
      }
      // Normalise so USSwapTab always finds what it needs:
      // id, payinAddress, fromAmount, toAmount
      return {
        statusCode: 200,
        headers: HEADERS,
        body: JSON.stringify({
          ...data,
          id: data.id,
          payinAddress: data.payinAddress || data.address || data.payin_address || null,
          payoutAddress: data.payoutAddress || data.payout_address || p.address,
          fromAmount: data.fromAmount ?? p.amount,
          toAmount: data.toAmount ?? data.to?.amount ?? null,
          fromCurrency: data.fromCurrency || p.from,
          toCurrency: data.toCurrency || p.to,
        }),
      };
    }

    if (action === 'status') {
      const r = await fetch(`${API}/exchange/by-id?id=${p.id}`, { headers });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(await r.json()) };
    }

    // --- ADMIN: list ChangeNOW orders from SwapOrder ---
    // This is what ChangeNowAdminTab.jsx calls. It was missing before,
    // so the tab always got "Unknown action" and showed 0 orders.
    if (action === 'adminListOrders') {
      if (!supabase) {
        return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ orders: [] }) };
      }
      const limit = Number(body?.params?.limit || 500) || 500;
      const { data: rows, error } = await supabase
        .from('SwapOrder')
        .select('*')
        .eq('provider', 'ChangeNOW')
        .order('created_date', { ascending: false })
        .limit(limit);
      if (error) {
        console.error('[changenow] adminListOrders failed:', error.message);
        return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ orders: [] }) };
      }
      const orders = (rows || []).map((o) => ({
        id: o.order_id,
        provider_order_id: o.order_id,
        from_currency: o.from_currency,
        to_currency: o.to_currency,
        from_amount: o.from_amount,
        to_amount: o.to_amount,
        user_email: o.created_by || null,
        ip_address: o.ip_address || null,
        country: o.country || o.ip_country || null,
        status: String(o.status || 'PENDING').toUpperCase(),
        created_date: o.created_date || null,
        volume_usd: 0,
      }));
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ orders }) };
    }

    // --- ADMIN: sync statuses from ChangeNOW API back into SwapOrder ---
    if (action === 'syncStatuses') {
      if (!supabase) {
        return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ updated: 0, failed: 0, checked: 0 }) };
      }
      const hardSync = Boolean(body?.params?.hardSync);
      const { data: rows } = await supabase
        .from('SwapOrder')
        .select('order_id,status')
        .eq('provider', 'ChangeNOW')
        .order('created_date', { ascending: false })
        .limit(100);
      let updated = 0, failed = 0, checked = 0;
      for (const row of (rows || [])) {
        // Skip already-finished ones unless Hard Sync is pressed
        if (!hardSync && ['DONE', 'FAILED', 'REFUNDED', 'EXPIRED'].includes(String(row.status || '').toUpperCase())) continue;
        checked += 1;
        try {
          const r = await fetch(`${API}/exchange/by-id?id=${row.order_id}`, { headers });
          const d = await r.json();
          const newStatus = d?.status ? String(d.status).toUpperCase() : null;
          if (newStatus && newStatus !== String(row.status || '').toUpperCase()) {
            const { error } = await supabase.from('SwapOrder').update({ status: newStatus }).eq('order_id', row.order_id);
            if (error) failed += 1; else updated += 1;
          }
        } catch { failed += 1; }
      }
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ updated, failed, checked }) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown action: ' + action }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
