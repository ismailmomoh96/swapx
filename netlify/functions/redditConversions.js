const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const p = JSON.parse(event.body || '{}');
    const r = await fetch('https://ads-api.reddit.com/api/v2.0/conversions/events', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${process.env.REDDIT_CONVERSIONS_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        test_mode: process.env.REDDIT_TEST_MODE === 'true',
        events: [{ conversion_id: p.conversion_id || crypto.randomUUID(), event_name: p.event_name || 'Purchase', event_at: new Date().toISOString(), user: { email: p.email ? Buffer.from(p.email).toString('base64') : undefined }, metadata: { value: p.value || 0, currency: p.currency || 'USD' } }],
      }),
    });
    return { statusCode: 200, headers: HEADERS, body: JSON.stringify(await r.json()) };
  } catch (e) {
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: e.message }) };
  }
}
