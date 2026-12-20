import { createClient } from '@supabase/supabase-js';

const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };

let supabase = null;
try {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  }
} catch (_) {}

function dojahHeaders() {
  return { 'AppId': process.env.DOJAH_APP_ID, 'Authorization': process.env.DOJAH_SECRET_KEY, 'Content-Type': 'application/json' };
}

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const { action, ...p } = JSON.parse(event.body || '{}');

    // ── config: what the Dojah widget needs to open ──
    if (action === 'config' || action === 'get-config' || action === 'getConfig') {
      const appId = (process.env.DOJAH_APP_ID || '').trim();
      const publicKey = (process.env.DOJAH_PUBLIC_KEY || process.env.DOJAH_P_KEY || process.env.DOJAH_PUBLISHABLE_KEY || '').trim();
      const widgetId = (process.env.DOJAH_WIDGET_ID || process.env.DOJAH_PERSONAL_WIDGET_ID || '').trim();
      const businessWidgetId = (process.env.DOJAH_BUSINESS_WIDGET_ID || '').trim();

      if (!appId) return { statusCode: 503, headers: HEADERS, body: JSON.stringify({ error: 'DOJAH_APP_ID not configured in .env' }) };
      if (!publicKey) return { statusCode: 503, headers: HEADERS, body: JSON.stringify({ error: 'DOJAH_PUBLIC_KEY not configured in .env - copy Public Key from Dojah dashboard' }) };
      if (!widgetId) return { statusCode: 503, headers: HEADERS, body: JSON.stringify({ error: 'DOJAH_WIDGET_ID not configured in .env - copy Personal Widget ID from Dojah dashboard' }) };

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ appId, publicKey, widgetId, businessWidgetId }) };
    }

    // ── save-result: called after Dojah says success. Best-effort, never block the flow. ──
    if (action === 'save-result') {
      if (supabase) {
        try {
          await supabase.from('KYC').insert([{
            type: p.verificationType || 'personal',
            status: p.status || 'success',
            reference: p.reference || null,
            dojah_reference: p.dojahReference || null,
            data: p.verifiedData || p.rawResponse || null,
          }]);
        } catch (e) { console.error('[Dojah] save-result persist failed:', e.message); }
      }
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ ok: true }) };
    }

    if (action === 'verifyBVN') {
      const headers = dojahHeaders();
      const r = await fetch(`https://api.dojah.io/api/v1/kyc/bvn?bvn=${p.bvn}`, { headers });
      const data = await r.json();
      if (data?.entity && supabase) await supabase.from('KYC').upsert([{ user_id: p.user_id, type: 'bvn', status: 'verified', data: data.entity }], { onConflict: 'user_id' });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    if (action === 'verifyNIN') {
      const headers = dojahHeaders();
      const r = await fetch(`https://api.dojah.io/api/v1/kyc/nin?nin=${p.nin}`, { headers });
      const data = await r.json();
      if (data?.entity && supabase) await supabase.from('KYC').upsert([{ user_id: p.user_id, type: 'nin', status: 'verified', data: data.entity }], { onConflict: 'user_id' });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown action' }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}