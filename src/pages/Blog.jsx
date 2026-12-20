import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { blogPosts } from "@/data/blogPosts";

export function useFiatCountry() {
  const [country, setCountry] = useState("");
  useEffect(() => {
    sessionStorage.removeItem("swapx_country");
    fetch("https://ipapi.co/json/")
      .then((r) => r.json())
      .then((d) => setCountry(d.country_code || ""))
      .catch(() => setCountry(""));
  }, []);
  return country;
}

// NG and GH see both NGN + GHS posts. Other countries see no fiat posts.
export const fiatVisible = (post, country) =>
  !post.fiat || ["NG", "GH"].includes(country);

const URLS = {
  TON: "https://cryptologos.cc/logos/toncoin-ton-logo.png",
  "1INCH": "https://cryptologos.cc/logos/1inch-1inch-logo.png",
};
const DIRECT = {
  TON: 11419, NEAR: 6535, ARB: 11841, OP: 11840, INJ: 7226, SUI: 20947,
  APT: 21794, HBAR: 4642, KAS: 20396, PEPE: 24478, SHIB: 5994, FTM: 3513,
  AXS: 6783, FLOW: 4558, KLAY: 4256, IOTA: 1720, RNDR: 5690, FET: 3773,
  AGIX: 2424, OCEAN: 3911, IMX: 10603, SEI: 23149, TIA: 22861, WLD: 13502,
  BLUR: 23121, "1INCH": 8104,
};

export function logoFor(sym) {
  if (URLS[sym]) return URLS[sym];
  if (DIRECT[sym]) return `https://s2.coinmarketcap.com/static/img/coins/128x128/${DIRECT[sym]}.png`;
  return `https://cdn.jsdelivr.net/npm/cryptocurrency-icons@0.18.1/128/color/${sym.toLowerCase()}.png`;
}

export function Cover({ post, tall }) {
  const isCoin = post.symbol && /^[A-Z0-9]{2,6}$/.test(post.symbol);
  const logo = !isCoin
    ? null
    : URLS[post.symbol]
      ? URLS[post.symbol]
      : DIRECT[post.symbol]
      ? `https://s2.coinmarketcap.com/static/img/coins/128x128/${DIRECT[post.symbol]}.png`
      : `https://cdn.jsdelivr.net/npm/cryptocurrency-icons@0.18.1/128/color/${post.symbol.toLowerCase()}.png`;
  if (post.pair) {
    return (
      <div className={`relative overflow-hidden bg-gradient-to-br from-slate-100 via-sky-100 to-blue-200 ${tall ? "h-64" : "h-44"}`}>
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-blue-400/40 to-transparent" />
        <div className="absolute inset-0 flex items-center justify-center gap-4">
          <img src={logoFor(post.pair[0])} alt={post.pair[0]} className="h-16 w-16 rounded-full"
            onError={(e) => { e.currentTarget.style.display = "none"; }} />
          <span className="text-3xl text-sky-600">→</span>
          <img src={logoFor(post.pair[1])} alt={post.pair[1]} className="h-16 w-16 rounded-full"
            onError={(e) => { e.currentTarget.style.display = "none"; }} />
        </div>
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {(post.tags || []).map((t) => (
            <span key={t} className="rounded bg-sky-500 px-2 py-0.5 text-[11px] font-medium text-white">{t}</span>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div
      className={`relative overflow-hidden ${tall ? "h-64" : "h-44"}`}
      style={{
        background: `radial-gradient(circle at 50% 60%, hsl(${post.hue} 90% 45% / .55), hsl(${post.hue} 80% 12%) 65%, #070b18)`,
      }}
    >
      <div
        className="absolute left-1/2 top-1/2 h-36 w-36 -translate-x-1/2 -translate-y-1/2 rotate-12 border-2"
        style={{
          borderColor: `hsl(${post.hue} 100% 65% / .8)`,
          boxShadow: `0 0 24px hsl(${post.hue} 100% 60% / .6)`,
        }}
      />
      <div
        className="absolute left-1/2 top-1/2 h-36 w-36 -translate-x-1/2 -translate-y-1/2 -rotate-6 border"
        style={{ borderColor: `hsl(${post.hue} 100% 70% / .45)` }}
      />
      <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/50 to-transparent" />
      {logo ? (
        <img
          src={logo}
          alt={post.symbol}
          className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ filter: `drop-shadow(0 0 18px hsl(${post.hue} 100% 65%))` }}
          onError={(e) => { e.currentTarget.style.display = "none"; }}
        />
      ) : (
        <span
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-7xl font-bold"
          style={{
            color: `hsl(${post.hue} 100% 78%)`,
            textShadow: `0 0 26px hsl(${post.hue} 100% 60%)`,
          }}
        >
          {post.symbol}
        </span>
      )}
      <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
        {(post.tags || [post.category]).map((t) => (
          <span key={t} className="rounded bg-sky-500 px-2 py-0.5 text-[11px] font-medium text-white">
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

const TABS = ["Recent", "Guides", "News", "About cryptocurrencies", "Exchange tutorials", "Buy & Sell"];

export default function Blog() {
  const country = useFiatCountry();
  const showFiat = ["NG", "GH"].includes(country);
  const [tab, setTab] = useState("Recent");
  const [shown, setShown] = useState(12);
  const [news, setNews] = useState([]);
  useEffect(() => {
    fetch("/.netlify/functions/news")
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setNews(d))
      .catch(() => {});
  }, []);
  const visible = blogPosts.filter((p) => fiatVisible(p, country));
  const tabs = TABS.filter((t) => t !== "Buy & Sell" || showFiat);
  const list =
    tab === "Recent"
      ? visible.filter((p) => p.category !== "Exchange tutorials")
      : visible.filter((p) => p.category === tab);
  return (
    <main className="mx-auto max-w-6xl px-4 pb-10 pt-28">
      <h1 className="text-6xl font-bold tracking-tight">Blog</h1>
      <div className="mt-8 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => { setTab(t); setShown(12); }}
            className={`rounded px-4 py-2 text-sm transition hover:text-cyan-300 ${tab === t ? "border border-sky-500 text-sky-400" : "border border-transparent"}`}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "News" && news.length > 0 ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {news.slice(0, shown).map((n) => (
            <a key={n.link} href={n.link} target="_blank" rel="noreferrer"
              className="group overflow-hidden rounded-xl bg-card border border-border shadow-sm transition hover:ring-1 hover:ring-cyan-400">
              {n.image ? (
                <img src={n.image} alt="" className="h-44 w-full object-cover" />
              ) : (
                <div className="flex h-44 items-center justify-center bg-gradient-to-br from-cyan-500/30 to-blue-900 text-6xl font-bold text-cyan-300">₿</div>
              )}
              <div className="p-5">
                <span className="rounded bg-sky-500 px-2 py-0.5 text-[11px] font-medium text-white">{n.source}</span>
                <h2 className="mt-3 text-lg font-semibold leading-snug text-card-foreground group-hover:text-primary">{n.title}</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{n.excerpt}</p>
                <p className="mt-5 text-sm text-muted-foreground/70">
                  {new Date(n.date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                </p>
              </div>
            </a>
          ))}
        </div>
      ) : (
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {list.slice(0, shown).map((p) => (
          <Link
            key={`${tab}-${p.slug}`}
            to={`/blog/${p.slug}`}
            className="group overflow-hidden rounded-xl bg-card border border-border shadow-sm transition hover:ring-1 hover:ring-cyan-400"
          >
            <Cover post={p} />
            <div className="p-5">
              <h2 className="text-lg font-semibold leading-snug text-card-foreground group-hover:text-primary">{p.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{p.excerpt}</p>
              <p className="mt-5 text-sm text-muted-foreground/70">
                {new Date(p.date + "T00:00:00").toLocaleDateString("en-US", {
                  month: "long", day: "numeric", year: "numeric",
                })}
              </p>
            </div>
          </Link>
        ))}
      </div>
      )}
      {(tab === "News" ? news.length : list.length) > shown && (
        <div className="mt-10 text-center">
          <button
            onClick={() => setShown((s) => s + 12)}
            className="rounded-full border border-sky-500 px-6 py-2.5 text-sky-400 transition hover:bg-cyan-400 hover:text-black active:bg-cyan-400 active:text-black"
          >
            Show more
          </button>
        </div>
      )}
    </main>
  );
}
