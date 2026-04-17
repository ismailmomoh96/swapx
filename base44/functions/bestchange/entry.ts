// bestchange — serves XML rates for monitoring partners (e.g. KursOff, BestChange)
// NEVER calls any external API directly.
// Reads from globalThis.__bestchangeXml populated by liveRates background job.
// Falls back to static rates if cache is empty.

const XML_HEADERS = { 'Content-Type': 'application/xml; charset=UTF-8' };

const STATIC_FALLBACK_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rates>
  <item>
    <from>BTC</from>
    <to>USDT</to>
    <in>1</in>
    <out>65000</out>
    <amount>65000</amount>
    <min>0.001</min>
    <max>10</max>
  </item>
  <item>
    <from>ETH</from>
    <to>USDT</to>
    <in>1</in>
    <out>3200</out>
    <amount>3200</amount>
    <min>0.01</min>
    <max>100</max>
  </item>
</rates>`;

Deno.serve(() => {
  const xml = globalThis.__bestchangeXml ?? STATIC_FALLBACK_XML;
  const source = globalThis.__bestchangeXml ? 'live cache' : 'static fallback';
  console.log(`[bestchange] Serving XML (${xml.length} bytes) — ${source}`);
  return new Response(xml, { headers: XML_HEADERS });
});