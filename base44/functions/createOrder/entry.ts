// createOrder — creates a FixedFloat swap order (called once per user swap)
// Uses plain x-api-key header auth as specified by FixedFloat API v2

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { createHmac } from 'node:crypto';

const FF_API_KEY = Deno.env.get("FIXEDFLOAT_API_KEY");
const FF_API_SECRET = Deno.env.get("FIXEDFLOAT_API_SECRET");
const FF_BASE_URL = "https://ff.io/api/v2";

function sign(body) {
  return createHmac('sha256', FF_API_SECRET).update(body).digest('hex');
}

function getClientIP(req) {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}

async function getGeoData(ip) {
  if (!ip || ip === 'unknown') return {};
  try {
    const res = await fetch(`https://ipapi.co/${ip}/json/`, {
      headers: { 'User-Agent': 'SwapX/1.0' },
    });
    if (!res.ok) return {};
    const data = await res.json();
    return {
      country: data.country_name || null,
      region: data.region || null,
      city: data.city || null,
    };
  } catch {
    return {};
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    const body = await req.json();
    const { from, to, amount, address, email, userAgent, language, userId, refSource } = body;

    if (!from || !to || !amount || !address) {
      return Response.json({ error: 'Missing required fields: from, to, amount, address' }, { status: 400 });
    }

    const ffBody = JSON.stringify({
      fromCcy: from,
      toCcy: to,
      amount: parseFloat(amount),
      direction: 'from',
      type: 'float',
      toAddress: address,
      refcode: 'd8a7z5wb',
      afftax: 0.5,
    });

    console.log(`[createOrder] Creating FF order: ${from} → ${to}, amount=${amount}`);

    const ffRes = await fetch(`${FF_BASE_URL}/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=UTF-8',
        'X-API-KEY': FF_API_KEY,
        'X-API-SIGN': sign(ffBody),
      },
      body: ffBody,
    });

    const ffData = await ffRes.json();

    if (ffData?.code !== 0 || !ffData?.data) {
      console.error('[createOrder] FF error:', ffData?.code, ffData?.msg);
      return Response.json({ error: ffData?.msg || 'Order creation failed' }, { status: 502 });
    }

    const d = ffData.data;
    const ip_address = getClientIP(req);

    // Save order to DB in background (non-blocking)
    const saveRecord = async () => {
      const geo = await getGeoData(ip_address);
      const volumeUsd = parseFloat(d.from?.usd || 0);
      const orderRecord = {
        order_id: d.id,
        token: d.token,
        user_id: userId || null,
        from_currency: from,
        to_currency: to,
        from_amount: parseFloat(amount),
        to_amount: parseFloat(d.to?.amount || 0),
        rate_type: 'float',
        deposit_address: d.from?.address || null,
        recipient_address: address,
        status: 'NEW',
        expires_at: d.time?.expiration ? new Date(d.time.expiration * 1000).toISOString() : null,
        ip_address,
        country: geo.country || null,
        region: geo.region || null,
        city: geo.city || null,
        user_agent: userAgent || null,
        language: language || null,
        ref_source: refSource || 'direct',
        order_volume_usd: volumeUsd,
        profit_estimate: volumeUsd * 0.005,
      };
      if (email) orderRecord.email = email;
      await base44.asServiceRole.entities.SwapOrder.create(orderRecord);
      console.log(`[createOrder] Order saved to DB: ${d.id}`);
    };
    saveRecord().catch(err => console.error('[createOrder] DB save failed:', err.message));

    // Return only what frontend needs
    return Response.json({
      id: d.id,
      token: d.token,
      payinAddress: d.from?.address,
      expectedAmount: parseFloat(amount),
      receiveAmount: d.to?.amount,
      expiresAt: d.time?.expiration ? new Date(d.time.expiration * 1000).toISOString() : null,
      status: 'NEW',
    });

  } catch (err) {
    console.error('[createOrder] Unexpected error:', err.message);
    return Response.json({ error: err.message }, { status: 500 });
  }
});