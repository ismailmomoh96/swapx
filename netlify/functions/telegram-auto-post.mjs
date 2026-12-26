// SwapX Telegram auto-post FINAL
// 9am Market | 2pm Promo | 5pm Blog | 7pm Real News daily, Sunday = Weekly News
// Test: /.netlify/functions/telegram-auto-post?type=news
export const config = { schedule: "0 8,13,16,18 * * *" };
const SITE = "https://swapx.pro";
const CHANNEL = "@Swapxofficialnews";
const COIN_PIC = { BTC:1, ETH:2, SOL:3, USDT:4, TRX:11, LTC:13, XRP:15, DOGE:17, ADA:19, BNB:21 };
const BLOG = [
["bitcoin-btc","Bitcoin (BTC). Features and Benefits","Description and features of Bitcoin, the first and largest cryptocurrency.","BTC"],
["ethereum-eth","Ethereum (ETH). Features and Benefits","Ethereum is a programmable blockchain. ETH powers apps, tokens, and smart contracts.","ETH"],
["tether-usdt","Tether (USDT). Features and Benefits","USDT is a stablecoin designed to track the US dollar.","USDT"],
["solana-sol","Solana (SOL). Features and Benefits","Solana is a fast, low-fee blockchain built for payments and apps.","SOL"],
["xrp","XRP. Features and Benefits","XRP is built for fast and cheap cross-border transfers.","XRP"],
["dogecoin-doge","Dogecoin (DOGE). Features and Benefits","Dogecoin grew into one of the most recognised cryptocurrencies in the world.","DOGE"],
["cardano-ada","Cardano (ADA). Features and Benefits","Cardano focuses on security and peer-reviewed development.","ADA"],
["tron-trx","Tron (TRX). Features and Benefits","Tron hosts a huge share of USDT transfers on the TRC20 network.","TRX"],
["litecoin-ltc","Litecoin (LTC). Features and Benefits","Litecoin is a cryptocurrency you can swap on SwapX with no signup needed.","LTC"],
["fixed-vs-floating-rate","Fixed vs Floating Rate: Which Swap Should You Pick?","One locks your amount, the other moves with the market.","USDT"],
["swap-crypto-without-signup","How to Swap Crypto Without Signing Up","Pick two coins, add your wallet address, send, and track. No account needed.","BTC"],
["sent-crypto-wrong-network","Sent Crypto to the Wrong Network? Do This First","Wrong network does not always mean lost coins. Stop and save your transaction hash.","USDT"],
["usdt-networks-explained","USDT Networks Explained: TRC20, ERC20, BEP20 and More","Same USDT, different roads. The network changes fee, speed, and where coins land.","USDT"],
["what-is-a-crypto-exchange-rate","What Is an Exchange Rate and Why Does It Move?","Rates move every second. Here is what the number on your swap screen means.","BTC"],
["why-crypto-prices-move","Why Crypto Prices Move So Fast","News, liquidity, and big orders behind sudden green and red candles.","ETH"],
["stablecoins-explained","Stablecoins Explained: Why USDT Stays Near One Dollar","Stablecoins are the dollars of crypto. Here is how the peg works.","USDT"],
["track-your-swap-order","How to Track Your SwapX Order With Just an ID","No login needed. Your order ID shows pending, paid, completed, or expired.","SOL"],
["minimum-amount-explained","Why Every Swap Has a Minimum Amount","Sending below the minimum can lose your coins to network fees.","BTC"],
["choose-receiving-wallet","Choosing a Receiving Wallet for Your Swap","Exchange wallet or your own wallet? The choice changes who controls your coins.","ETH"]];
const PROMOS = ["Swap BTC to USDT","Swap ETH to USDT","Swap SOL to USDT","Swap USDT to BTC","Swap USDT to ETH","Swap USDT to SOL","Swap BTC to ETH","Swap ETH to BTC","Swap SOL to ETH","Swap ETH to SOL","Swap TRX to USDT","Swap USDT to TRX","Swap LTC to USDT","Swap USDT to LTC","Swap XRP to USDT","Swap USDT to XRP","Swap DOGE to USDT","Swap USDT to DOGE","Swap ADA to USDT","Swap USDT to ADA","Swap BNB to USDT","Swap USDT to BNB","Swap BTC to SOL","Swap SOL to BTC","Swap DOGE to BTC","Swap XRP to BTC","Swap ADA to ETH","Swap BNB to ETH","Swap TRX to SOL","Swap LTC to BTC"];
const esc = t => t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const clean = t => t.replace(/<!\[CDATA\[|\]\]>/g,"").replace(/&amp;/g,"&").replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"').trim();
async function realNews(limit=3){
  const feeds=["https://cointelegraph.com/rss","https://www.coindesk.com/arc/outboundfeeds/rss/"];
  const items=[];
  for(const feed of feeds){
    try{
      const xml=await (await fetch(feed,{headers:{"User-Agent":"SwapXBot/1.0"}})).text();
      for(const m of xml.matchAll(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>[\s\S]*?<link>([\s\S]*?)<\/link>/g)){
        const title=clean(m[1]), link=clean(m[2]);
        if(title && link && !items.some(i=>i.title===title)) items.push({title,link});
        if(items.length>=limit) return items;
      }
    }catch{}
  }
  return items;
}
async function sendPhoto(token,file,caption){
  const res=await fetch(`https://api.telegram.org/bot${token}/sendPhoto`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:CHANNEL,photo:`${SITE}/telegram/${file}`,caption,parse_mode:"HTML"})});
  const data=await res.json();
  if(!data.ok) throw new Error(JSON.stringify(data));
  return data;
}
async function marketCaption(){
  try{
    const p=await (await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,ripple,dogecoin&vs_currencies=usd&include_24hr_change=true")).json();
    const line=(name,key)=>{const v=p[key]; if(!v) return ""; const ch=v.usd_24h_change||0; return `${ch>=0?"🟢":"🔴"} <b>${name}</b> $${Number(v.usd).toLocaleString("en-US",{maximumFractionDigits:2})} (${ch>=0?"+":""}${ch.toFixed(2)}%)\n`;};
    const lines=`${line("BTC","bitcoin")}${line("ETH","ethereum")}${line("SOL","solana")}${line("XRP","ripple")}${line("DOGE","dogecoin")}`;
    if(lines.trim()) return `📊 <b>Crypto Market Update</b>\n\n${lines}\nSwap instantly, no signup 👉 ${SITE}`;
  }catch{}
  return `📊 <b>Crypto Market Update</b>\n\nBTC, ETH, SOL, XRP and DOGE are moving. Check live rates and swap instantly, no signup 👉 ${SITE}`;
}
export default async (req)=>{
  const token=process.env.TELEGRAM_BOT_TOKEN;
  if(!token) return new Response("Missing TELEGRAM_BOT_TOKEN",{status:500});
  let type=new URL(req.url).searchParams.get("type");
  if(!type){const h=new Date().getUTCHours(); type=h<11?"market":h<15?"promo":h<17?"blog":"news";}
  const day=Math.floor(Date.now()/86400000);
  let file,caption;
  if(type==="market"){
    file=`promo${((day+7)%30)+1}.jpg`; caption=await marketCaption();
  }else if(type==="news"){
    const sunday=new Date().getUTCDay()===0;
    file=`${sunday?"news":"today"}${(day%12)+1}.jpg`;
    const headlines=await realNews(sunday?5:3);
    const stories=Array.from({length:2},(_,k)=>BLOG[(day*2+k)%BLOG.length]);
    const newsLines=headlines.length?headlines.map(h=>`• <a href="${h.link}">${esc(h.title)}</a>`).join("\n"):stories.map(([slug,title])=>`• <a href="${SITE}/blog/${slug}">${title}</a>`).join("\n");
    caption=`🔥 <b>${sunday?"Crypto News of the Week":"Crypto News Today"}</b>\n\n${sunday?"Another week, another round of moves across the crypto market. Here's what happened":"Top stories moving the crypto market today"} 👇\n\n${newsLines}\n\n📚 <b>From the SwapX blog</b>\n${stories.map(([slug,title])=>`• <a href="${SITE}/blog/${slug}">${title}</a>`).join("\n")}\n\nSwap instantly, no signup 👉 ${SITE}`;
  }else if(type==="blog"){
    const [slug,title,excerpt,symbol]=BLOG[day%BLOG.length];
    file=`promo${COIN_PIC[symbol]||((day%30)+1)}.jpg`;
    caption=`📚 <b>${title}</b>\n\n${excerpt}\n\nRead 👉 ${SITE}/blog/${slug}\nSwap 👉 ${SITE}`;
  }else{
    const i=day%30; file=`promo${i+1}.jpg`;
    caption=`⚡ <b>${PROMOS[i]}</b>\n\nFast. No signup needed. 488+ cryptocurrencies.\n\nSwap now 👉 ${SITE}`;
  }
  try{await sendPhoto(token,file,caption); return new Response(`Posted ${type} with ${file}`);}
  catch(e){return new Response(`Failed: ${e.message}`,{status:500});}
};
