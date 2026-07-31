import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { secrets } from 'base44:runtime';

/**
 * Dojah KYC integration.
 *
 * The API environment (sandbox vs live) is controlled ENTIRELY by the
 * `DOJAH_ENV` secret:
 *   - "sandbox"  -> https://sandbox.dojah.io  (development / testing)
 *   - "live"     -> https://api.dojah.io       (production)
 *
 * No code change is required to switch environments — just update the
 * secrets in dashboard -> Settings -> Environment Variables:
 *   DOJAH_APP_ID      Dojah application ID
 *   DOJAH_PUBLIC_KEY   Dojah public key  (exposed to the frontend widget)
 *   DOJAH_SECRET_KEY   Dojah private/secret key (server-side API calls)
 *   DOJAH_ENV          "sandbox" | "live"
 *
 * Before production launch, replace the sandbox credentials with the live
 * Dojah credentials and set DOJAH_ENV=live. The same code path then runs
 * against the live API.
 */

const SANDBOX_BASE = 'https://sandbox.dojah.io';
const LIVE_BASE = 'https://api.dojah.io';

// Dojah EasyOnboard widget — both the full verification URL and its widget_id.
const DOJAH_WIDGET_URL = 'https://identity.dojah.io?widget_id=6a6dcde1d243c1b0e767aa979';
const DOJAH_WIDGET_ID = '6a6dcde1d243c1b0e767aa979';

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
  const appId = secrets.get('DOJAH_APP_ID');
  const secret = secrets.get('DOJAH_SECRET_KEY');
  if (!appId || !secret) {
    throw {
      status: 503,
      message: 'Dojah credentials not configured. Set DOJAH_APP_ID, DOJAH_PUBLIC_KEY, DOJAH_SECRET_KEY and DOJAH_ENV in app settings.',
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
    // Returns the values the frontend Dojah widget needs to initialize in the
    // correct environment. Only public-safe data is returned.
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
          widgetUrl: DOJAH_WIDGET_URL,
          widgetId: DOJAH_WIDGET_ID,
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