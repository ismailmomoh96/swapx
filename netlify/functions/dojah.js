import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };
const headers = { 'AppId': process.env.DOJAH_APP_ID, 'Authorization': process.env.DOJAH_SECRET_KEY, 'Content-Type': 'application/json' };

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const { action, ...p } = JSON.parse(event.body || '{}');

    if (action === 'verifyBVN') {
      const r = await fetch(`https://api.dojah.io/api/v1/kyc/bvn?bvn=${p.bvn}`, { headers });
      const data = await r.json();
      if (data?.entity) await supabase.from('KYC').upsert([{ user_id: p.user_id, type: 'bvn', status: 'verified', data: data.entity }], { onConflict: 'user_id' });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    if (action === 'verifyNIN') {
      const r = await fetch(`https://api.dojah.io/api/v1/kyc/nin?nin=${p.nin}`, { headers });
      const data = await r.json();
      if (data?.entity) await supabase.from('KYC').upsert([{ user_id: p.user_id, type: 'nin', status: 'verified', data: data.entity }], { onConflict: 'user_id' });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown action' }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
