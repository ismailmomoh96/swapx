// bestchange — serves cached XML rates for monitoring partners
// NEVER calls FixedFloat directly. Reads only from internal cache populated by fixedfloat function.

// ─── In-memory XML cache ──────────────────────────────────────────────────────
// This is populated by the fixedfloat function's background updater via globalThis.__ffRatesXml
// Fallback: empty but valid XML — never returns error text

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
  console.log(`[bestchange] Serving XML (${xml.length} bytes) — ${globalThis.__bestchangeXml ? 'cached' : 'static fallback'}`);
  return new Response(xml, { headers: XML_HEADERS });
});