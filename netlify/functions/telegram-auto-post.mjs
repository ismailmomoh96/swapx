// SwapX Telegram auto-post
// 9am Nigeria = Market | 2pm = Promo pic (rotates promo1-30) | 7pm = Blog + matching pic
// Local test: /.netlify/functions/telegram-auto-post?type=market
//             /.netlify/functions/telegram-auto-post?type=promo
//             /.netlify/functions/telegram-auto-post?type=blog

export const config = { schedule: "0 8,13,18 * * *" }; // UTC = 9am, 2pm, 7pm Nigeria

const SITE = "https://swapx.pro";
const CHANNEL = "@Swapxofficialnews";

// promo image where this coin is first: BTC=promo1, ETH=promo2, etc.
const COIN_PIC = { BTC: 1, ETH: 2, SOL: 3, USDT: 4, TRX: 11, LTC: 13, XRP: 15, DOGE: 17, ADA: 19, BNB: 21 };

// Non-fiat blog posts only (worldwide channel, no NGN/GHS)
const BLOG = [
  ["bitcoin-btc", "Bitcoin (BTC). Features and Benefits", "Description and features of Bitcoin, the first and largest cryptocurrency.", "BTC"],
  ["ethereum-eth", "Ethereum (ETH). Features and Benefits", "Ethereum is a programmable blockchain. ETH powers apps, tokens, and smart contracts.", "ETH"],
  ["tether-usdt", "Tether (USDT). Features and Benefits", "USDT is a stablecoin designed to track the US dollar.", "USDT"],
  ["solana-sol", "Solana (SOL). Features and Benefits", "Solana is a fast, low-fee blockchain built for payments and apps.", "SOL"],
  ["xrp", "XRP. Features and Benefits", "XRP is built for fast and cheap cross-border transfers.", "XRP"],
  ["dogecoin-doge", "Dogecoin (DOGE). Features and Benefits", "Dogecoin grew into one of the most recognised cryptocurrencies in the world.", "DOGE"],
  ["cardano-ada", "Cardano (ADA). Features and Benefits", "Cardano focuses on security and peer-reviewed development.", "ADA"],
  ["tron-trx", "Tron (TRX). Features and Benefits", "Tron hosts a huge share of USDT transfers on the TRC20 network.", "TRX"],
  ["litecoin-ltc", "Litecoin (LTC). Features and Benefits", "Litecoin is a cryptocurrency you can swap on SwapX with no signup needed.", "LTC"],
  ["fixed-vs-floating-rate", "Fixed vs Floating Rate: Which Swap Should You Pick?", "One locks your amount, the other moves with the market. Here is how to choose before you send coins.", "USDT"],
  ["swap-crypto-without-signup", "How to Swap Crypto Without Signing Up", "Pick two coins, add your wallet address, send, and track. No account needed.", "BTC"],
  ["sent-crypto-wrong-network", "Sent Crypto to the Wrong Network? Do This First", "Wrong network does not always mean lost coins. Stop, save your transaction hash, and check these things in order.", "USDT"],
  ["usdt-networks-explained", "USDT Networks Explained: TRC20, ERC20, BEP20 and More", "Same USDT, different roads. The network changes the fee, the speed, and where your coins can land.", "USDT"],
  ["what-is-a-crypto-exchange-rate", "What Is an Exchange Rate and Why Does It Move?", "Rates move every second. Here is what the number on your swap screen really means.", "BTC"],
  ["why-crypto-prices-move", "Why Crypto Prices Move So Fast", "News, liquidity, and big orders. The three forces behind sudden green and red candles.", "ETH"],
  ["stablecoins-explained", "Stablecoins Explained: Why USDT Stays Near One Dollar", "Stablecoins are the dollars of crypto. Here is how the peg works.", "USDT"],
  ["track-your-swap-order", "How to Track Your SwapX Order With Just an ID", "No login needed. Your order ID shows pending, paid, completed, or expired in real time.", "SOL"],
  ["minimum-amount-explained", "Why Every Swap Has a Minimum Amount", "Sending below the minimum can lose your coins to network fees. Here is why minimums exist.", "BTC"],
  ["choose-receiving-wallet", "Choosing a Receiving Wallet for Your Swap", "Exchange wallet or your own wallet? The choice changes who controls your coins.", "ETH"],
];

const PROMOS = [
  "Swap BTC to USDT", "Swap ETH to USDT", "Swap SOL to USDT", "Swap USDT to BTC",
  "Swap USDT to ETH", "Swap USDT to SOL", "Swap BTC to ETH", "Swap ETH to BTC",
  "Swap SOL to ETH", "Swap ETH to SOL", "Swap TRX to USDT", "Swap USDT to TRX",
  "Swap LTC to USDT", "Swap USDT to LTC", "Swap XRP to USDT", "Swap USDT to XRP",
  "Swap DOGE to USDT", "Swap USDT to DOGE", "Swap ADA to USDT", "Swap USDT to ADA",
  "Swap BNB to USDT", "Swap USDT to BNB", "Swap BTC to SOL", "Swap SOL to BTC",
  "Swap DOGE to BTC", "Swap XRP to BTC", "Swap ADA to ETH", "Swap BNB to ETH",
  "Swap TRX to SOL", "Swap LTC to BTC",
];

function dayNumber() {
  return Math.floor(Date.now() / 86400000);
}

async function sendPhoto(token, file, caption) {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: CHANNEL,
      photo: `${SITE}/telegram/${file}`,
      caption,
      parse_mode: "HTML",
    }),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(JSON.stringify(data));
  return data;
}

async function marketCaption() {
  const ids = "bitcoin,ethereum,solana,tether,ripple,dogecoin";
  const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`);
  const p = await res.json();
  const line = (name, key) => {
    const v = p[key];
    if (!v) return "";
    const ch = v.usd_24h_change || 0;
    return `${ch >= 0 ? "🟢" : "🔴"} <b>${name}</b> $${Number(v.usd).toLocaleString("en-US", { maximumFractionDigits: 2 })} (${ch >= 0 ? "+" : ""}${ch.toFixed(2)}%)\n`;
  };
  return `📊 <b>Crypto Market Update</b>\n\n${line("BTC", "bitcoin")}${line("ETH", "ethereum")}${line("SOL", "solana")}${line("XRP", "ripple")}${line("DOGE", "dogecoin")}\nSwap instantly, no signup 👉 ${SITE}`;
}

export default async (req) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return new Response("Missing TELEGRAM_BOT_TOKEN", { status: 500 });

  const url = new URL(req.url);
  let type = url.searchParams.get("type");
  if (!type) {
    const hourUTC = new Date().getUTCHours();
    type = hourUTC < 11 ? "market" : hourUTC < 16 ? "promo" : "blog";
  }

  const day = dayNumber();
  let file, caption;
  if (type === "market") {
    file = `promo${((day + 7) % 30) + 1}.jpg`;
    caption = await marketCaption();
  } else if (type === "news" || (type === "blog" && new Date().getUTCDay() === 0)) {
    const week = Math.floor(day / 7);
    file = `news${(week % 12) + 1}.jpg`;
    const stories = Array.from({ length: 5 }, (_, k) => BLOG[(week * 5 + k) % BLOG.length]);
    caption = `🔥 <b>Crypto News of the Week</b>\n\nAnother week, another round of moves across the crypto market. Here's what to catch up on 👇\n\n${stories.map(([slug, title]) => `• <a href="${SITE}/blog/${slug}">${title}</a>`).join("\n")}\n\nSwap instantly, no signup 👉 ${SITE}`;
  } else if (type === "blog") {
    const [slug, title, excerpt, symbol] = BLOG[day % BLOG.length];
    file = `promo${COIN_PIC[symbol] || ((day % 30) + 1)}.jpg`;
    caption = `📚 <b>${title}</b>\n\n${excerpt}\n\nRead 👉 ${SITE}/blog/${slug}\nSwap 👉 ${SITE}`;
  } else {
    const i = day % 30;
    file = `promo${i + 1}.jpg`;
    caption = `⚡ <b>${PROMOS[i]}</b>\n\nFast. No signup needed. 488+ cryptocurrencies.\n\nSwap now 👉 ${SITE}`;
  }
  try {
    await sendPhoto(token, file, caption);
    return new Response(`Posted ${type} with ${file}`);
  } catch (e) {
    return new Response(`Failed: ${e.message}`, { status: 500 });
  }
};
