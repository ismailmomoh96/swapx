
const coin = (slug, name, sym, hue, blurb, use) => ({
  slug, title: `${name} (${sym}). Features and Benefits`, category: "About cryptocurrencies",
  fiat: false, date: "2026-12-19", readTime: "4 min read", symbol: sym, hue,
  tags: ["Cryptocurrencies", sym, name],
  excerpt: `Description and features of ${name}. ${blurb}`,
  sections: [
    { h: `What is ${name}?`, p: [blurb, use] },
    { h: `Swapping ${sym} on SwapX`, p: [`You can swap ${sym} for hundreds of other coins on SwapX without signing up. Pick ${sym}, choose what you want to receive, paste your wallet address, and check the network before you confirm.`, `Always send at least the minimum amount shown and send before your order timer ends. Save your order ID so you can track it on the Track page.`] },
    { h: "Before you send", p: ["Match the coin, the network, and the address. Sending on the wrong network is the most common way people lose access to coins.", "Start with a small test amount if it is your first time using a new wallet."] },
  ],
});

const guide = (slug, title, category, excerpt, tags, symbol, hue, sections, fiat=false) => ({
  slug, title, category, fiat, date: "2026-12-19", readTime: "4 min read", symbol, hue, tags, excerpt, sections,
});
const S = (h, ...p) => ({ h, p });

export const blogPosts = [
  coin("bitcoin-btc","Bitcoin","BTC",35,"Bitcoin is the first and largest cryptocurrency, created as digital money that no single company or government controls.","People use BTC as a long-term store of value and for payments where they want final settlement without a bank."),
  coin("ethereum-eth","Ethereum","ETH",260,"Ethereum is a programmable blockchain. ETH pays for transactions and powers apps, tokens, and smart contracts.","Most stablecoins and DeFi apps live on Ethereum or on networks connected to it."),
  coin("tether-usdt","Tether","USDT",160,"USDT is a stablecoin designed to track the US dollar, so 1 USDT aims to stay near 1 dollar.","Traders use USDT to move value fast and to park funds without going back to a bank account."),
  coin("solana-sol","Solana","SOL",280,"Solana is a fast, low-fee blockchain built for payments, apps, and high-volume trading.","Its speed makes SOL popular for small transfers where Ethereum fees would be too high."),
  coin("xrp","XRP","XRP",210,"XRP is the native coin of the XRP Ledger, built for fast and cheap cross-border transfers.","Banks and payment companies test XRP for moving money between countries in seconds."),
  coin("dogecoin-doge","Dogecoin","DOGE",45,"Dogecoin started as a joke coin and grew into one of the most recognised cryptocurrencies in the world.","DOGE is cheap to send and widely accepted for tips and small payments."),
  coin("cardano-ada","Cardano","ADA",220,"Cardano is a research-driven blockchain that focuses on security and peer-reviewed development.","ADA is used for staking, governance, and paying transaction fees on Cardano."),
  coin("avalanche-avax","Avalanche","AVAX",0,"Avalanche is a fast blockchain platform where developers can launch their own custom chains.","AVAX pays fees and secures the network through staking."),
  coin("chainlink-link","Chainlink","LINK",225,"Chainlink connects blockchains to real-world data like prices, weather, and sports results.","LINK pays the node operators who bring that data on-chain."),
  coin("toncoin-ton","Toncoin","TON",200,"TON is the blockchain linked to Telegram, designed to bring crypto payments to messaging users.","TON is used for payments, apps, and usernames inside the Telegram ecosystem."),
  coin("tron-trx","Tron","TRX",350,"Tron is a blockchain best known for hosting a huge share of USDT transfers on the TRC20 network.","TRX pays the energy and bandwidth costs for Tron transactions."),
  coin("monero-xmr","Monero","XMR",25,"Monero is a privacy coin. Sender, receiver, and amount are hidden by default.","People who value financial privacy use XMR instead of transparent coins like Bitcoin."),

  guide("fixed-vs-floating-rate","Fixed vs Floating Rate: Which Swap Should You Pick?","Guides","One locks your amount, the other moves with the market. Here is how to choose before you send coins.",["Guides","Rates"],"⇄",190,[
    S("What a floating rate means","With a floating rate, the amount you receive is calculated when your deposit arrives. Market up, you can receive more. Market down, you receive less.","Floating usually has the lower fee."),
    S("What a fixed rate means","With a fixed rate, the amount shown before you confirm is locked for that order, as long as you send the correct amount in time.","Fixed costs a little more, but you know exactly what lands in your wallet."),
    S("Which one on SwapX?","SwapX v0.88 shows fixed rates. SwapX v1.88 shows fixed and floating, so you can compare both.","Pick fixed for exact payments. Pick floating when the lowest fee matters most."),
  ]),
  guide("swap-crypto-without-signup","How to Swap Crypto Without Signing Up","Exchange tutorials","Pick two coins, add your wallet address, send, and track. No account needed to swap on SwapX.",["Tutorial","Swap"],"⚡",190,[
    S("The steps","Choose the coin you send and the coin you want. Enter the amount and check the rate, minimum, and network.","Paste your receiving address, confirm, then send the exact deposit amount before the timer ends."),
    S("Track your order","Save your order ID and follow the status on the Track page with just that ID.","An account is optional. It only keeps a record of your swaps, buys, and sells."),
  ]),
  guide("sent-crypto-wrong-network","Sent Crypto to the Wrong Network? Do This First","Guides","Wrong network does not always mean lost coins. Stop, save your transaction hash, and check these things in order.",["Safety","Guides"],"⚠",15,[
    S("Stop sending more","Do not send a second amount until you understand what happened. Save the transaction hash, coin, network, and receiving address."),
    S("Check if the address is yours","If you sent to your own wallet, add that network in your wallet and check there.","If you sent to an exchange or another person, only they can recover it. Contact their support with the hash."),
    S("Before your next swap","Match coin, network, and address. USDT TRC20 is not USDT ERC20 or BEP20."),
  ]),
  guide("usdt-networks-explained","USDT Networks Explained: TRC20, ERC20, BEP20 and More","Guides","Same USDT, different roads. The network changes the fee, the speed, and where your coins can land.",["USDT","Guides"],"₮",160,[
    S("Why USDT has many networks","USDT exists on several blockchains. Each is a separate road with its own fees and addresses."),
    S("The common ones","TRC20 on Tron is popular for low fees. ERC20 on Ethereum can cost more when busy. BEP20 on BNB Smart Chain is usually cheap and fast."),
    S("How to choose","Send on the exact network the receiver expects. Never guess from the address alone."),
  ]),
  guide("how-cross-chain-swaps-work","How Modern Cross-Chain Swaps Work","Guides","How coins move between different blockchains without you opening accounts on five exchanges.",["Guides","Cross-chain"],"⛓",230,[
    S("The problem","Bitcoin cannot natively move on Ethereum, and Solana coins cannot land in a Tron wallet. Every chain speaks its own language."),
    S("How a swap solves it","You deposit on one chain, the swap is matched and settled, and the coin you wanted is paid out on its own chain to your wallet.","You never hand over your wallet keys. You only send the deposit for that one order."),
    S("What to check","Rate, minimum, network, and receiving address. Those four decide whether a swap is smooth."),
  ]),
  guide("crypto-wallet-safety","Crypto Wallet Safety: Rules That Prevent Most Losses","Guides","Most crypto losses are not hacks. They are wrong addresses, fake sites, and shared seed phrases.",["Safety","Wallet"],"🛡",265,[
    S("Never share your seed phrase","No support team, including SwapX, will ever ask for it. Anyone asking is stealing."),
    S("Check the site and address","Bookmark swapx.pro. Before sending, compare the first and last characters of the deposit address."),
    S("Test small first","New wallet or new network? Send a small amount first, confirm it lands, then send the rest."),
  ]),
  guide("what-is-a-crypto-exchange-rate","What Is an Exchange Rate and Why Does It Move?","News","Rates move every second. Here is what the number on your swap screen really means.",["News","Rates"],"◈",45,[
    S("A rate is a snapshot","The rate shown is the market price at that moment, minus the swap fee. By the time your deposit confirms, the market may have moved."),
    S("Fixed vs floating again","Fixed locks the snapshot. Floating uses the price when your deposit lands."),
  ]),
  guide("why-crypto-prices-move","Why Crypto Prices Move So Fast","News","News, liquidity, and big orders. The three forces behind sudden green and red candles.",["News","Market"],"↗",140,[
    S("Supply and demand","More buyers than sellers pushes price up. Panic selling pushes it down, fast."),
    S("Liquidity","Coins with deep liquidity move smoothly. Thin coins can jump on one big order."),
    S("What it means for swaps","Check your rate right before confirming, and use fixed rate when the exact amount matters."),
  ]),
  guide("stablecoins-explained","Stablecoins Explained: Why USDT Stays Near One Dollar","News","Stablecoins are the dollars of crypto. Here is how the peg works and where it can break.",["News","USDT"],"＄",160,[
    S("Backed by reserves","Issuers hold dollars and dollar assets behind the coins, so each coin can be redeemed near one dollar."),
    S("Why people use them","Fast dollar transfers, trading pairs, and parking funds without a bank."),
  ]),
  guide("track-your-swap-order","How to Track Your SwapX Order With Just an ID","Exchange tutorials","No login needed. Your order ID shows pending, paid, completed, or expired in real time.",["Tutorial","Track"],"◎",190,[
    S("Where to track","Open the Track page and paste your order ID."),
    S("What the statuses mean","Pending means waiting for your deposit. Paid or completed means done. Expired means the timer ended before the deposit arrived, so start a new order instead of sending to the old address."),
  ]),
  guide("minimum-amount-explained","Why Every Swap Has a Minimum Amount","Exchange tutorials","Sending below the minimum can lose your coins to network fees. Here is why minimums exist.",["Tutorial","Fees"],"≥",35,[
    S("Fees eat small swaps","Every swap pays network fees on two chains. Below a certain amount, fees would swallow the whole swap."),
    S("What to do","Always send at least the minimum shown for your pair, and send the exact amount for fixed-rate orders."),
  ]),
  guide("choose-receiving-wallet","Choosing a Receiving Wallet for Your Swap","Exchange tutorials","Exchange wallet or your own wallet? The choice changes who controls your coins.",["Tutorial","Wallet"],"▣",280,[
    S("Your own wallet","You control the keys. Best for holding, but you must back up your seed phrase."),
    S("Exchange wallet","Convenient for trading, but the exchange controls the coins and may require a memo or tag for some coins."),
  ]),

  guide("buy-usdt-with-naira","How to Buy USDT With Naira in Nigeria","Buy & Sell","Pay by bank transfer and receive USDT in your wallet. What to check before you pay.",["NGN","Buy","USDT"],"₦",150,[
    S("Before you start","Decide which USDT network your wallet uses, for example TRC20. Have your receiving address ready."),
    S("Paying by transfer","Transfer the exact amount to the account details on your order. Do not pay after expiry and do not pay a different amount."),
    S("After payment","Keep your order ID and track the status until USDT lands in your wallet."),
  ], true),
  guide("sell-crypto-nigeria","Selling Crypto for Naira: Step by Step","Buy & Sell","Sell USDT and other coins and receive naira to your bank account safely.",["NGN","Sell"],"₦",150,[
    S("Check your bank details","Confirm the account name shown matches yours before you continue."),
    S("Send the crypto","Send the exact amount on the correct network before the timer ends."),
    S("Track until paid","Follow your order ID until the naira payout completes."),
  ], true),
  guide("sell-crypto-ghana-mobile-money","Selling Crypto for Ghana Cedis: Bank and Mobile Money","Buy & Sell","Sell USDT and other coins and receive cedis to your bank or mobile money.",["GHS","Sell"],"₵",45,[
    S("Check your payout details","Confirm the account name shown matches yours. A wrong number can pay someone else."),
    S("Send the crypto","Send the exact amount on the correct network before the timer ends."),
    S("Track until paid","Use your order ID until the money lands."),
  ], true),
  guide("buy-crypto-ghana-cedis","How to Buy Crypto With Ghana Cedis","Buy & Sell","Pay with mobile money or bank and receive crypto in your wallet.",["GHS","Buy"],"₵",45,[
    S("Before you start","Have your receiving wallet address and network ready."),
    S("Paying","Pay the exact cedi amount shown on your order before it expires."),
    S("After payment","Track with your order ID until your crypto arrives."),
  ], true),
];

blogPosts.forEach(p => {
  if (p.slug.includes("naira") || p.slug.includes("nigeria")) p.fiatCountry = "NG";
  if (p.slug.includes("ghana") || p.slug.includes("cedis")) p.fiatCountry = "GH";
});

// More coins: 12 per page, like the big exchanges. Add a row = new card + article.
const MORE_COINS = [
  ["Litecoin","LTC"],["Bitcoin Cash","BCH"],["Stellar","XLM"],["Polygon","MATIC"],["Uniswap","UNI"],
  ["NEAR Protocol","NEAR"],["Internet Computer","ICP"],["Ethereum Classic","ETC"],["Filecoin","FIL"],["Cosmos","ATOM"],
  ["Arbitrum","ARB"],["Optimism","OP"],["Injective","INJ"],["Sui","SUI"],["Aptos","APT"],
  ["Hedera","HBAR"],["Kaspa","KAS"],["Pepe","PEPE"],["Shiba Inu","SHIB"],["Aave","AAVE"],
  ["Maker","MKR"],["The Graph","GRT"],["Algorand","ALGO"],["VeChain","VET"],["Fantom","FTM"],
  ["Sandbox","SAND"],["Decentraland","MANA"],["Axie Infinity","AXS"],["Theta","THETA"],["EOS","EOS"],
  ["Tezos","XTZ"],["Flow","FLOW"],["Klaytn","KLAY"],["Zcash","ZEC"],["Dash","DASH"],
  ["Neo","NEO"],["IOTA","IOTA"],["Waves","WAVES"],["Zilliqa","ZIL"],["Ontology","ONT"],
  ["Basic Attention Token","BAT"],["0x","ZRX"],["Enjin","ENJ"],["Chiliz","CHZ"],["Curve","CRV"],
  ["Synthetix","SNX"],["Compound","COMP"],["Yearn","YFI"],["SushiSwap","SUSHI"],["1inch","1INCH"],
  ["Render","RNDR"],["Fetch.ai","FET"],["SingularityNET","AGIX"],["Ocean Protocol","OCEAN"],["Stacks","STX"],
  ["Immutable","IMX"],["Sei","SEI"],["Celestia","TIA"],["Worldcoin","WLD"],["Blur","BLUR"],
];
MORE_COINS.forEach(([name, sym], i) => {
  blogPosts.splice(12 + i, 0, coin(
    `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${sym.toLowerCase()}`, name, sym, (i * 47) % 360,
    `${name} (${sym}) is a cryptocurrency you can swap on SwapX for hundreds of other coins, with no signup needed.`,
    `This guide covers what ${name} is used for, how its network works, and what to check before sending ${sym}.`
  ));
});

// Exchange tutorial pair pages, auto-generated like the big exchangers.
const coinsOnly = blogPosts.filter((p) => p.category === "About cryptocurrencies");
const nameOf = (p) => p.title.replace(/ \(.*$/, "");
const pairPost = (from, to) => ({
  slug: `exchange-${from.symbol.toLowerCase()}-to-${to.symbol.toLowerCase()}`,
  title: `Exchange ${nameOf(from)} to ${nameOf(to)}`,
  category: "Exchange tutorials",
  fiat: false,
  date: "2026-12-19",
  readTime: "3 min read",
  symbol: from.symbol,
  pair: [from.symbol, to.symbol],
  hue: from.hue,
  tags: [from.symbol, nameOf(from), "Exchange", nameOf(to), to.symbol],
  excerpt: `Exchange ${nameOf(from)} to ${nameOf(to)} instantly, without registration. Full automation, maximum speed and the best exchange rates.`,
  sections: [
    { h: `How to exchange ${from.symbol} to ${to.symbol}`, p: [
      `Choose ${from.symbol} as the coin you send and ${to.symbol} as the coin you receive on SwapX. Enter the amount, paste your ${to.symbol} wallet address, and confirm the rate.`,
      `Send your ${from.symbol} to the deposit address shown before the timer ends. Your ${to.symbol} is sent automatically once your deposit confirms.`] },
    { h: "Before you send", p: [
      `Check the network for both coins. Sending ${from.symbol} on the wrong network, or giving a ${to.symbol} address on the wrong network, can lose your coins.`,
      "Send at least the minimum amount shown, and save your order ID so you can track the exchange on the Track page."] },
    { h: "No signup needed", p: [
      "You can complete this exchange without creating an account. Signing up is optional and only helps you keep a record of your orders."] },
  ],
});
const hubs = coinsOnly.filter((p) => ["BTC", "ETH", "USDT"].includes(p.symbol));
const seenPairs = new Set();
coinsOnly.forEach((c) => {
  hubs.forEach((h) => {
    if (c.symbol === h.symbol) return;
    [pairPost(c, h), pairPost(h, c)].forEach((p) => {
      if (seenPairs.has(p.slug)) return;
      seenPairs.add(p.slug);
      blogPosts.push(p);
    });
  });
});
