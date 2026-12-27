import WebSocket from 'ws';
if (!globalThis.WebSocket) globalThis.WebSocket = WebSocket;
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = (supabaseUrl && supabaseKey)
  ? createClient(supabaseUrl, supabaseKey)
  : null;

const API = 'https://ff.io/api/v2';
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };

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


function sign(body) {
  const secret = process.env.FIXEDFLOAT_API_SECRET || '';
  return crypto.createHmac('sha256', secret)
    .update(JSON.stringify(body)).digest('hex');
}

async function ff(path, body) {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: {
      'X-API-KEY': process.env.FIXEDFLOAT_API_KEY,
      'X-API-SIGN': sign(body),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  return res.json();
}

function coinLabel(code, network) {
  const base = String(code || '').toUpperCase();
  const net = String(network || '').toUpperCase();
  if (!['USDT','USDC','DAI'].includes(base) || !net) return base;
  const suffix = net === 'ETH' ? 'ERC20' : net === 'TRX' ? 'TRC20' : net;
  return base.endsWith(suffix) ? base : base + suffix;
}

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const raw = JSON.parse(event.body || '{}');
    // Accept flat OR nested { params: {...} }
    const p = { ...raw, ...(raw.params && typeof raw.params === 'object' ? raw.params : {}) };

    const from = p.fromCcy || p.from || p.from_currency || p.fromCurrency;
    const to = p.toCcy || p.to || p.to_currency || p.toCurrency;
    const amount = p.amount ?? p.fromQty ?? p.fromAmount;
    const address = p.toAddress || p.address || p.recipient_address || p.recipientAddress || p.payout_address || p.to_address;
    const email = p.email || null;
    const type = p.type || p.rateType || 'float';
    const provider = (p.provider || 'fixedfloat').toString().toLowerCase();

    if (!from || !to || !amount) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Missing from / to / amount' }) };
    }
    if (!address) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Recipient address is required' }) };
    }

    if (provider !== 'fixedfloat' && provider !== 'ff') {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown provider: ' + provider }) };
    }

    const data = await ff('/create', {
      fromCcy: from,
      toCcy: to,
      amount: String(amount),
      direction: 'from',
      type: type,
      toAddress: address,
      ...(process.env.FIXEDFLOAT_REFCODE ? { refcode: process.env.FIXEDFLOAT_REFCODE } : {}),
      ...(process.env.FIXEDFLOAT_REFCODE ? { afftax: type === 'fixed' ? 0.4 : 0.25 } : {}),
      ...(p.tag || p.extraId ? { tag: String(p.tag || p.extraId) } : {}),
    });

    if (!data || data.code !== 0) {
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ error: data?.msg || 'FixedFloat order failed' }) };
    }

    const order = data.data;

    // DO NOT call FixedFloat /setEmail here.
    // That makes FixedFloat send a FixedFloat-branded email.
    // We save the email in SwapX so SwapX can notify with SwapX branding.
    // For now users track via SwapX Track page with the Order ID.

    // Save to Supabase SwapOrder — MUST use the exact column names
    // that TrackOrder reads: order_id, token, from_currency, to_currency,
    // from_amount, to_amount, rate_type, status, deposit_address,
    // recipient_address, expires_at.
    // Old code used reference / provider_order_id / from_asset / payout_address
    // which do NOT exist in SwapOrder, so the insert always failed silently
    // and the table stayed empty. It also never saved token, which Track needs.
    if (supabase && order?.id) {
      try {
        // FixedFloat expiration can be seconds (number) — convert to ISO for timestamptz
        let expiresAt = order.time?.expiration || null;
        if (typeof expiresAt === 'number') {
          const ms = expiresAt < 10000000000 ? expiresAt * 1000 : expiresAt;
          expiresAt = new Date(ms).toISOString();
        }
        const ipFields = await buildIpFields(event, p);
        const { error: dbError } = await supabase.from('SwapOrder').insert([{
          order_id: order.id,
          token: order.token || null,
          from_currency: coinLabel(order.from?.currency || from, order.from?.network || p.fromNetwork),
          to_currency: coinLabel(order.to?.currency || to, order.to?.network || p.toNetwork),
          from_amount: order.from?.amount ?? amount,
          to_amount: order.to?.amount || null,
          rate_type: type,
          status: 'PENDING',
          deposit_address: order.from?.address || null,
          recipient_address: address,
          expires_at: expiresAt,
          created_by: email || null,
          ...ipFields,
        }]);
        if (dbError) {
          // Don't fail the order, but LOG it so we can see it in Netlify logs
          console.error('[createOrder] SwapOrder insert failed:', dbError.message, dbError.details);
        }
      } catch (dbErr) {
        console.error('[createOrder] SwapOrder insert threw:', dbErr?.message || dbErr);
      }
    }

    return {
      statusCode: 200,
      headers: HEADERS,
      body: JSON.stringify({
        id: order.id,
        token: order.token,
        payinAddress: order.from?.address,
        payinTag: order.from?.tag || null,
        expectedAmount: order.from?.amount,
        receiveAmount: order.to?.amount,
        expiresAt: order.time?.expiration || null,
        from: from,
        to: to,
      }),
    };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
