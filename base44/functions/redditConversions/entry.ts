import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

/**
 * Reddit Conversions API (CAPI v3) — server-side event forwarding.
 *
 * Posts a single conversion event to:
 *   POST https://ads-api.reddit.com/api/v3/pixels/{pixel_id}/conversion_events
 *
 * The browser Reddit Pixel fires the same event with the SAME `conversion_id`
 * (see src/lib/redditTracking.js). Reddit uses that shared id to deduplicate
 * the browser and server channels so the event is never counted twice.
 *
 * Payload (from the client):
 *   pixel_id, tracking_type, custom_event_name?, conversion_id,
 *   value?, currency?, item_count?, products?, event_source_url?, test_id?
 */

const REDDIT_CAPI_URL = (pixelId) =>
  `https://ads-api.reddit.com/api/v3/pixels/${pixelId}/conversion_events`;

/** SHA-256 hex hash (normalize: trim + lowercase) for Reddit match keys. */
async function sha256Hex(value) {
  if (!value) return null;
  const normalized = String(value).trim().toLowerCase();
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function getClientIp(req) {
  const xff = req.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return req.headers.get('x-real-ip') || req.headers.get('cf-connecting-ip') || null;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const {
      pixel_id,
      tracking_type,
      custom_event_name,
      conversion_id,
      value,
      currency,
      item_count,
      products,
      event_source_url,
      test_id,
    } = body || {};

    if (!pixel_id || !tracking_type || !conversion_id) {
      return Response.json({ error: 'pixel_id, tracking_type and conversion_id are required' }, { status: 400 });
    }

    const accessToken = Deno.env.get('REDDIT_CAPI_ACCESS_TOKEN');
    if (!accessToken) {
      return Response.json({ error: 'Reddit CAPI access token not configured' }, { status: 500 });
    }

    // Authenticated user (best-effort — swaps can be anonymous).
    let user = null;
    try {
      user = await base44.auth.me();
    } catch {
      user = null;
    }

    const userBlock = {};
    if (user?.email) {
      const h = await sha256Hex(user.email);
      if (h) userBlock.email = h;
    }
    if (user?.id) {
      const h = await sha256Hex(user.id);
      if (h) userBlock.external_id = h;
    }
    const ip = getClientIp(req);
    if (ip) userBlock.ip_address = ip;
    const ua = req.headers.get('user-agent');
    if (ua) userBlock.user_agent = ua;

    const typeBlock = { tracking_type };
    if (custom_event_name) typeBlock.custom_event_name = custom_event_name;

    const metadataBlock = { conversion_id };
    if (value != null && !isNaN(Number(value))) metadataBlock.value = Number(value);
    if (currency) metadataBlock.currency = currency;
    if (item_count != null) metadataBlock.item_count = Number(item_count);
    if (Array.isArray(products) && products.length) metadataBlock.products = products;

    const event = {
      event_at: Date.now(),
      action_source: 'WEBSITE',
      event_source_url: event_source_url || null,
      type: typeBlock,
      metadata: metadataBlock,
    };
    if (Object.keys(userBlock).length) event.user = userBlock;

    const payload = { data: { events: [event] } };
    if (test_id) payload.data.test_id = test_id;

    const res = await fetch(REDDIT_CAPI_URL(pixel_id), {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const raw = await res.text();
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch { parsed = raw; }

    if (!res.ok) {
      return Response.json({ error: 'Reddit CAPI request failed', status: res.status, details: parsed }, { status: 502 });
    }

    return Response.json({ ok: true, conversion_id, reddit: parsed });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});