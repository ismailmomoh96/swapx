const FEEDS = [
  ["Cointelegraph", "https://cointelegraph.com/rss"],
  ["CoinDesk", "https://www.coindesk.com/arc/outboundfeeds/rss/"],
  ["Decrypt", "https://decrypt.co/feed"],
];

const clean = (s = "") =>
  s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]*>/g, "")
   .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
   .replace(/\s+/g, " ").trim();

const pick = (block, tag) => {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  return m ? clean(m[1]) : "";
};

export const handler = async () => {
  const items = [];
  await Promise.all(FEEDS.map(async ([source, url]) => {
    try {
      const r = await fetch(url, { headers: { "user-agent": "SwapX/1.0" } });
      const xml = await r.text();
      const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
      blocks.slice(0, 15).forEach((b) => {
        const img = (b.match(/<media:content[^>]+url="([^"]+)"/i) ||
                     b.match(/<enclosure[^>]+url="([^"]+)"/i) || [])[1] || "";
        items.push({
          title: pick(b, "title"),
          link: pick(b, "link"),
          excerpt: pick(b, "description").slice(0, 180),
          date: pick(b, "pubDate"),
          source,
          image: img,
        });
      });
    } catch (e) { /* one feed down, others still work */ }
  }));
  items.sort((a, b) => new Date(b.date) - new Date(a.date));
  return {
    statusCode: 200,
    headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=900",
    },
    body: JSON.stringify(items.slice(0, 36)),
  };
};