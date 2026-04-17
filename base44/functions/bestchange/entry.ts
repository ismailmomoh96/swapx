// bestchange — serves cached XML rates for monitoring partners
// NEVER calls FixedFloat directly. Reads only from internal cache populated by fixedfloat function.

// ─── In-memory XML cache ──────────────────────────────────────────────────────
// This is populated by the fixedfloat function's background updater via globalThis.__ffRatesXml
// Fallback: empty but valid XML — never returns error text

const XML_HEADERS = { 'Content-Type': 'application/xml; charset=UTF-8' };
const EMPTY_XML = '<?xml version="1.0" encoding="UTF-8"?><rates></rates>';

Deno.serve(() => {
  // Read from shared global cache written by fixedfloat function (same isolate)
  const xml = globalThis.__bestchangeXml ?? EMPTY_XML;
  console.log(`[bestchange] Serving XML (${xml.length} bytes) from cache`);
  return new Response(xml, { headers: XML_HEADERS });
});