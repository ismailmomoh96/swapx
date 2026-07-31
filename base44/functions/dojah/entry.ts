import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { secrets } from 'base44:runtime';

/**
 * Dojah KYC integration — rebuilt to the latest Dojah Web Widget docs.
 *
 * The widget_id is NOT hardcoded. It is read at runtime from the
 * `DOJAH_WIDGET_ID` secret, which must hold the widget_id of your LIVE
 * EasyOnboard workflow (created at https://app.dojah.io/easy-onboard) and
 * must belong to DOJAH_APP_ID.
 *
 * Environment (sandbox vs live) is controlled by the `DOJAH_ENV` secret:
 *   - "sandbox"  -> https://sandbox.dojah.io
 *   - "live"      -> https://api.dojah.io       (production)
 *
 * Secrets (dashboard -> Settings -> Environment Variables):
 *   DOJAH_APP_ID       Dojah application ID
 *   DOJAH_PUBLIC_KEY    Live public key beginning with prod_pk_  (frontend widget)
 *   DOJAH_SECRET_KEY    Live secret key (server-side API calls)
 *   DOJAH_WIDGET_ID     widget_id from the LIVE EasyOnboard workflow
 *   DOJAH_ENV           "live" | "sandbox"
 */

const SANDBOX_BASE = 'https://sandbox.dojah.io';
const LIVE_BASE = 'https://api.dojah.io';

function getEnv(): 'sandbox' | 'live' {
  const v = String(secrets.get('DOJAH_ENV') || 'sandbox').toLowerCase();
  return v === 'live' ? 'live' : 'sandbox';
}

function getBaseUrl(): string {
  return getEnv() === 'live' ? LIVE_BASE : SANDBOX_BASE;
}

function authHeaders(): Record<string, string> {
  return {
    'AppId': secrets.get('DOJAH_APP_ID') || '',
    'Authorization': secrets.get('DOJAH_SECRET_KEY') || '',
    'Content-Type': 'application/json',
  };
}

function requireCreds() {
  const missing: string[] = [];
  if (!secrets.get('DOJAH_APP_ID')) missing.push('DOJAH_APP_ID');
  if (!secrets.get('DOJAH_SECRET_KEY')) missing.push('DOJAH_SECRET_KEY');
  if (!secrets.get('DOJAH_WIDGET_ID')) missing.push('DOJAH_WIDGET_ID');
  if (missing.length) {
    throw {
      status: 503,
      message: `Dojah not fully configured. Missing secrets: ${missing.join(', ')}. Set them in dashboard -> Settings -> Environment Variables. DOJAH_WIDGET_ID must be the LIVE EasyOnboard workflow widget_id for App ID ${secrets.get('DOJAH_APP_ID') || '<unset>'}.`,
    };
  }
  if (getEnv() !== 'live') {
    throw {
      status: 503,
      message: 'Dojah is not in live mode. Set DOJAH_ENV=live for production.',
    };
  }
  const pk = String(secrets.get('DOJAH_PUBLIC_KEY') || '');
  if (!pk.startsWith('prod_pk_')) {
    throw {
      status: 503,
      message: 'DOJAH_PUBLIC_KEY is not a production key. It must begin with "prod_pk_". Replace the sandbox test_pk_ value.',
    };
  }
}

async function dojahGet(path: string, query?: Record<string, string | number>): Promise<any> {
  const url = new URL(getBaseUrl() + path);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    }
  }
  const res = await fetch(url.toString(), { method: 'GET', headers: authHeaders() });
  const text = await res.text();
  let body: any;
  try { body = JSON.parse(text); } catch { body = { raw: text }; }
  if (!res.ok) {
    throw {
      status: res.status,
      message: body?.message || body?.error || `Dojah request failed (${res.status})`,
      detail: body,
    };
  }
  return body;
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const payload: any = await req.json().catch(() => ({}));
    const action = payload.action;

    // ── config ───────────────────────────────────────────────────────────────
    // Returns the values the frontend Dojah widget needs to initialize.
    // widget_id is sourced from the DOJAH_WIDGET_ID secret (LIVE workflow),
    // never hardcoded. Only public-safe data is returned.
    if (action === 'config') {
      const user = await base44.auth.me();
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
      requireCreds();
      return Response.json({
        status: 'ok',
        data: {
          appId: secrets.get('DOJAH_APP_ID'),
          publicKey: secrets.get('DOJAH_PUBLIC_KEY'),
          environment: getEnv(),
          email: user.email,
          widgetId: secrets.get('DOJAH_WIDGET_ID'),
        },
      });
    }

    // ── verify-bvn ───────────────────────────────────────────────────────────
    if (action === 'verify-bvn') {
      const user = await base44.auth.me();
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
      requireCreds();
      const bvn = String(payload.bvn || '').replace(/\D+/g, '');
      if (!/^\d{11}$/.test(bvn)) {
        return Response.json({ error: 'BVN must be exactly 11 digits' }, { status: 400 });
      }
      const result = await dojahGet('/api/v1/kyc/bvn/full', { bvn });
      const entity = result?.entity || result?.data?.entity || {};
      const ok = !!(entity.first_name || entity.firstName);
      const created = await base44.asServiceRole.entities.KycVerification.create({
        user_email: user.email,
        provider: 'dojah',
        verification_type: 'bvn',
        reference: `dojah-bvn-${Date.now()}`,
        dojah_reference: String(entity.bvn || bvn),
        status: ok ? 'success' : 'failed',
        verified_data: JSON.stringify(entity),
        raw_response: JSON.stringify(result),
        environment: getEnv(),
      });
      return Response.json({
        status: ok ? 'ok' : 'failed',
        environment: getEnv(),
        verification_id: created.id,
        data: entity,
      }, { status: ok ? 200 : 422 });
    }

    // ── verify-nin ───────────────────────────────────────────────────────────
    if (action === 'verify-nin') {
      const user = await base44.auth.me();
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
      requireCreds();
      const nin = String(payload.nin || '').replace(/\D+/g, '');
      if (!/^\d{11}$/.test(nin)) {
        return Response.json({ error: 'NIN must be exactly 11 digits' }, { status: 400 });
      }
      const result = await dojahGet('/api/v1/kyc/nin', { nin });
      const entity = result?.entity || result?.data?.entity || {};
      const ok = !!(entity.firstname || entity.first_name || entity.firstnamep || entity?.data?.firstname);
      const created = await base44.asServiceRole.entities.KycVerification.create({
        user_email: user.email,
        provider: 'dojah',
        verification_type: 'nin',
        reference: `dojah-nin-${Date.now()}`,
        dojah_reference: String(entity.nin || nin),
        status: ok ? 'success' : 'failed',
        verified_data: JSON.stringify(entity),
        raw_response: JSON.stringify(result),
        environment: getEnv(),
      });
      return Response.json({
        status: ok ? 'ok' : 'failed',
        environment: getEnv(),
        verification_id: created.id,
        data: entity,
      }, { status: ok ? 200 : 422 });
    }

    // ── save-result ──────────────────────────────────────────────────────────
    // Persists a widget verification result reported by the frontend.
    if (action === 'save-result') {
      const user = await base44.auth.me();
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
      requireCreds();
      const created = await base44.asServiceRole.entities.KycVerification.create({
        user_email: user.email,
        provider: 'dojah',
        verification_type: payload.verificationType || 'widget',
        reference: payload.reference || `dojah-${Date.now()}`,
        dojah_reference: payload.dojahReference || '',
        status: payload.status || 'pending',
        verified_data: JSON.stringify(payload.verifiedData || {}),
        raw_response: JSON.stringify(payload.rawResponse || {}),
        environment: getEnv(),
      });
      return Response.json({ status: 'ok', data: { id: created.id } });
    }

    return Response.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (error: any) {
    const status = error?.status || 500;
    return Response.json(
      { error: error?.message || 'Dojah integration error', detail: error?.detail || null },
      { status }
    );
  }
}