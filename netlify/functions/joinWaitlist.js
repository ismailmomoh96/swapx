import { createClient } from '@supabase/supabase-js';
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const p = JSON.parse(event.body || '{}');
    if (!p.email) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Email required' }) };

    const { data, error } = await supabase.from('Waitlist').insert([{
      email: p.email.toLowerCase().trim(), name: p.name || null, source: p.source || 'website', status: 'pending',
    }]).select().single();

    if (error && error.code === '23505') return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true, message: 'Already on waitlist' }) };
    if (error) throw error;
    return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true, entry: data }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
