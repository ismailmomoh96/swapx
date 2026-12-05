import { createClient } from '@supabase/supabase-js';
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const token = (event.headers.authorization || '').replace('Bearer ', '');
    if (!token) return { statusCode: 401, headers: HEADERS, body: JSON.stringify({ error: 'Unauthorized' }) };
    const { data: { user }, error: authErr } = await supabase.auth.getUser(token);
    if (authErr || !user) return { statusCode: 401, headers: HEADERS, body: JSON.stringify({ error: 'Unauthorized' }) };

    const { data: admin } = await supabase.from('AdminUsers').select('id').eq('user_id', user.id).single();
    if (!admin) return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Not an admin' }) };

    const { action, ...p } = JSON.parse(event.body || '{}');

    if (action === 'listOrders') {
      const { data } = await supabase.from('SwapOrder').select('*').order('created_at', { ascending: false }).limit(p.limit || 50);
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }
    if (action === 'updateOrder') {
      const { data, error } = await supabase.from('SwapOrder').update({ status: p.status, updated_at: new Date().toISOString() }).eq('id', p.id).select().single();
      if (error) throw error;
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }
    if (action === 'listWaitlist') {
      const { data } = await supabase.from('Waitlist').select('*').order('created_at', { ascending: false }).limit(100);
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }
    if (action === 'stats') {
      const { count } = await supabase.from('SwapOrder').select('*', { count: 'exact', head: true });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ totalOrders: count }) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Unknown action' }) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
