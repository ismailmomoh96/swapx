import { useState, useEffect } from 'react';

// Normalise any ticker/legacyTicker/label to a clean base symbol for icon lookup.
// Handles: "bnbbsc"→"bnb", "usdttrc20"→"usdt", "BNB (BSC)"→"bnb", "AAVE eth"→"aave"
// Alias map — applied twice: once on full raw string, once after suffix stripping
const ALIASES = {
  // Full coin names
  dogecoin:         'doge',
  litecoin:         'ltc',
  tron:             'trx',
  solana:           'sol',
  bitcoincash:      'bch',
  ethclassic:       'etc',
  ethereumclassic:  'etc',
  monero:           'xmr',
  stellar:          'xlm',
  xlmstellar:       'xlm',
  arbitrum:         'arb',
  // Network-specific variants
  bnbopbnb:         'bnb',
  // Wrapped tokens (caught on full string OR after suffix strip)
  wbnb:             'bnb',
  wbtc:             'btc',
  weth:             'eth',
};

function baseSymbol(legacyTicker = '', ticker = '') {
  // Prefer ticker (already the base symbol in ChangeNOW data), fall back to legacyTicker
  let raw = (ticker || legacyTicker).toLowerCase().trim();

  // Step 1: Strip parenthesised suffixes e.g. "(BSC)", "(TRC20)", "(ERC20)", "(Polygon)"
  raw = raw.replace(/\s*\([^)]*\)/g, '').trim();

  // Step 2: Apply alias map (exact match on full raw string)
  if (ALIASES[raw]) return ALIASES[raw];

  // Strip trailing network/chain label words (space-separated)
  raw = raw.replace(/\s+(bsc|trc20|erc20|bep20|bep2|sol|solana|polygon|matic|avax|avalanche|arb|arbitrum|op|optimism|eth|ethereum|btc|bitcoin|ton|trx|tron|base|near|cronos|fantom|ftm)$/i, '').trim();

  // Strip concatenated network suffixes (legacyTicker style): "bnbbsc"→"bnb", "usdterc20"→"usdt"
  // Order matters — longer suffixes first
  const suffixes = [
    'trc20', 'erc20', 'bep20', 'bep2',
    'polygon', 'avax', 'bsc', 'arb', 'op20',
    // FixedFloat-specific suffixes
    'arbitrum', 'optimism', 'base', 'cronos', 'fantom',
    'ln',   // Lightning Network: BTCLN → BTC
    'eth',  // e.g. AAVEETH → AAVE
    'trx',  // e.g. USDTTRX → USDT
    'sol',  // e.g. USDCSOL → USDC
    'ton',
  ];
  for (const s of suffixes) {
    if (raw.endsWith(s) && raw.length > s.length) {
      raw = raw.slice(0, -s.length);
      break;
    }
  }

  // Strip "w" prefix for wrapped tokens: "wbtc"→"btc", "weth"→"eth", "wbnb"→"bnb"
  // but only if the unwrapped version is a known coin (handled by COINGECKO_ID lookup)

  // Step 5: Re-apply alias map after suffix stripping (catches e.g. wbnbbsc → wbnb → bnb)
  if (ALIASES[raw]) return ALIASES[raw];

  return raw || (ticker || legacyTicker).toLowerCase();
}

// Well-known CoinGecko image IDs — most reliable source
const COINGECKO_ID = {
  // Top tier
  btc:    { id: 1,     ext: 'bitcoin'              },
  eth:    { id: 279,   ext: 'ethereum'             },
  usdt:   { id: 325,   ext: 'tether'               },
  usdc:   { id: 6319,  ext: 'usd-coin'             },
  bnb:    { id: 825,   ext: 'binancecoin'          },
  sol:    { id: 4128,  ext: 'solana'               },
  xrp:    { id: 44,    ext: 'ripple'               },
  doge:   { id: 5,     ext: 'dogecoin'             },
  ada:    { id: 2010,  ext: 'cardano'              },
  trx:    { id: 1958,  ext: 'tron'                 },
  ton:    { id: 17980, ext: 'the-open-network'     },
  ltc:    { id: 2,     ext: 'litecoin'             },
  dot:    { id: 6636,  ext: 'polkadot'             },
  link:   { id: 877,   ext: 'chainlink'            },
  avax:   { id: 12559, ext: 'avalanche-2'          },
  matic:  { id: 3890,  ext: 'matic-network'        },
  pol:    { id: 3890,  ext: 'matic-network'        },
  xlm:    { id: 100,   ext: 'stellar'              },
  atom:   { id: 3794,  ext: 'cosmos'               },
  xmr:    { id: 69,    ext: 'monero'               },
  bch:    { id: 1831,  ext: 'bitcoin-cash'         },
  etc:    { id: 1321,  ext: 'ethereum-classic'     },
  dash:   { id: 131,   ext: 'dash'                 },
  zec:    { id: 1437,  ext: 'zcash'                },
  near:   { id: 10365, ext: 'near'                 },
  algo:   { id: 4030,  ext: 'algorand'             },
  shib:   { id: 11939, ext: 'shiba-inu'            },
  uni:    { id: 8893,  ext: 'uniswap'              },
  aave:   { id: 7278,  ext: 'aave'                 },
  ftm:    { id: 3513,  ext: 'fantom'               },
  cro:    { id: 3635,  ext: 'crypto-com-chain'     },
  vet:    { id: 3077,  ext: 'vechain'              },
  fil:    { id: 2280,  ext: 'filecoin'             },
  hbar:   { id: 4642,  ext: 'hedera-hashgraph'     },
  icp:    { id: 8916,  ext: 'internet-computer'    },
  apt:    { id: 26455, ext: 'aptos'                },
  arb:    { id: 11841, ext: 'arbitrum'             },
  op:     { id: 11840, ext: 'optimism'             },
  // DeFi / mid-cap
  mkr:    { id: 1900,  ext: 'maker'                },
  snx:    { id: 2586,  ext: 'havven'               },
  comp:   { id: 5692,  ext: 'compound-governance-token' },
  crv:    { id: 6538,  ext: 'curve-dao-token'      },
  sushi:  { id: 6758,  ext: 'sushi'                },
  yfi:    { id: 5864,  ext: 'yearn-finance'        },
  bal:    { id: 5728,  ext: 'balancer'             },
  '1inch':{ id: 8104,  ext: '1inch'                },
  grt:    { id: 6719,  ext: 'the-graph'            },
  ldo:    { id: 8000,  ext: 'lido-dao'             },
  rpl:    { id: 2943,  ext: 'rocket-pool'          },
  fxs:    { id: 6953,  ext: 'frax-share'           },
  frax:   { id: 6952,  ext: 'frax'                 },
  sand:   { id: 12129, ext: 'the-sandbox'          },
  mana:   { id: 1966,  ext: 'decentraland'         },
  axs:    { id: 6783,  ext: 'axie-infinity'        },
  enj:    { id: 1102,  ext: 'enjincoin'            },
  chz:    { id: 3893,  ext: 'chiliz'               },
  gala:   { id: 7080,  ext: 'gala'                 },
  imx:    { id: 10603, ext: 'immutable-x'          },
  lrc:    { id: 1763,  ext: 'loopring'             },
  // Layer 2 / infra
  matic:  { id: 3890,  ext: 'matic-network'        },
  strk:   { id: 22691, ext: 'starknet'             },
  zk:     { id: 24091, ext: 'zksync'               },
  // Stablecoins
  dai:    { id: 4943,  ext: 'dai'                  },
  busd:   { id: 4687,  ext: 'binance-usd'          },
  tusd:   { id: 2563,  ext: 'true-usd'             },
  usdp:   { id: 3330,  ext: 'paxos-standard'       },
  gusd:   { id: 3306,  ext: 'gemini-dollar'        },
  pyusd:  { id: 28830, ext: 'paypal-usd'           },
  // Other popular
  pepe:   { id: 29850, ext: 'pepe'                 },
  floki:  { id: 10804, ext: 'floki'                },
  bonk:   { id: 28600, ext: 'bonk'                 },
  wif:    { id: 33566, ext: 'dogwifcoin'           },
  sui:    { id: 26375, ext: 'sui'                  },
  sei:    { id: 28205, ext: 'sei-network'          },
  inj:    { id: 20947, ext: 'injective-protocol'   },
  fet:    { id: 3773,  ext: 'fetch-ai'             },
  grt:    { id: 6719,  ext: 'the-graph'            },
  rndr:   { id: 11636, ext: 'render-token'         },
  ocean:  { id: 3911,  ext: 'ocean-protocol'       },
  jasmy:  { id: 14858, ext: 'jasmycoin'            },
  rose:   { id: 7653,  ext: 'oasis-network'        },
  kava:   { id: 4846,  ext: 'kava'                 },
  one:    { id: 3945,  ext: 'harmony'              },
  egld:   { id: 6892,  ext: 'elrond-erd-2'         },
  theta:  { id: 2416,  ext: 'theta-token'          },
  tfuel:  { id: 3822,  ext: 'theta-fuel'           },
  xtz:    { id: 2011,  ext: 'tezos'                },
  eos:    { id: 1765,  ext: 'eos'                  },
  xem:    { id: 873,   ext: 'nem'                  },
  xdc:    { id: 2634,  ext: 'xdce-crowd-sale'      },
  qtum:   { id: 1684,  ext: 'qtum'                 },
  icx:    { id: 2099,  ext: 'icon'                 },
  ont:    { id: 2566,  ext: 'ontology'             },
  zil:    { id: 2549,  ext: 'zilliqa'              },
  waves:  { id: 1274,  ext: 'waves'                },
  bat:    { id: 1697,  ext: 'basic-attention-token'},
  zrx:    { id: 1896,  ext: '0x'                   },
  knc:    { id: 1982,  ext: 'kyber-network-crystal'},
  rep:    { id: 1104,  ext: 'augur'                },
  omg:    { id: 1808,  ext: 'omisego'              },
  storj:  { id: 1772,  ext: 'storj'                },
  sc:     { id: 1042,  ext: 'siacoin'              },
  dcr:    { id: 1168,  ext: 'decred'               },
  dgb:    { id: 109,   ext: 'digibyte'             },
  rvn:    { id: 2577,  ext: 'ravencoin'            },
  nano:   { id: 1567,  ext: 'nano'                 },
  btt:    { id: 16086, ext: 'bittorrent'           },
  hnt:    { id: 5765,  ext: 'helium'               },
  ar:     { id: 5632,  ext: 'arweave'              },
  stx:    { id: 4847,  ext: 'blockstack'           },
  cfx:    { id: 7334,  ext: 'conflux-token'        },
  neo:    { id: 1376,  ext: 'neo'                  },
  gas:    { id: 1518,  ext: 'gas'                  },
  celr:   { id: 4379,  ext: 'celer-network'        },
  ankr:   { id: 3783,  ext: 'ankr'                 },
  band:   { id: 4679,  ext: 'band-protocol'        },
  chr:    { id: 3698,  ext: 'chromaway'            },
  ctsi:   { id: 5444,  ext: 'cartesi'              },
  dent:   { id: 2603,  ext: 'dent'                 },
  elf:    { id: 2299,  ext: 'aelf'                 },
  fun:    { id: 1757,  ext: 'funfair'              },
  glm:    { id: 1455,  ext: 'golem'                },
  hot:    { id: 2682,  ext: 'holotoken'            },
  key:    { id: 2398,  ext: 'selfkey'              },
  mft:    { id: 2896,  ext: 'mainframe'            },
  nuls:   { id: 2092,  ext: 'nuls'                 },
  powr:   { id: 1789,  ext: 'power-ledger'         },
  req:    { id: 1704,  ext: 'request-network'      },
  salt:   { id: 1050,  ext: 'salt'                 },
  sky:    { id: 1408,  ext: 'skycoin'              },
  waxp:   { id: 2300,  ext: 'wax'                  },
  xvg:    { id: 693,   ext: 'verge'                },
  wbtc:   { id: 4249,  ext: 'wrapped-bitcoin'      },
  weth:   { id: 2396,  ext: 'weth'                 },
};

// TrustWallet asset addresses for EVM tokens (Ethereum mainnet contract addresses)
// Used to build TrustWallet assets CDN URL
const TRUSTWALLET_ADDR = {
  usdt:  '0xdAC17F958D2ee523a2206206994597C13D831ec7',
  usdc:  '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
  dai:   '0x6B175474E89094C44Da98b954EedeAC495271d0F',
  link:  '0x514910771AF9Ca656af840dff83E8264EcF986CA',
  uni:   '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984',
  aave:  '0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9',
  snx:   '0xC011a73ee8576Fb46F5E1c5751cA3B9Fe0af2a6F',
  comp:  '0xc00e94Cb662C3520282E6f5717214004A7f26888',
  crv:   '0xD533a949740bb3306d119CC777fa900bA034cd52',
  mkr:   '0x9f8F72aA9304c8B593d555F12eF6589cC3A579A2',
  sushi: '0x6B3595068778DD592e39A122f4f5a5cF09C90fE2',
  yfi:   '0x0bc529c00C6401aEF6D220BE8C6Ea1667F6Ad93e',
  bal:   '0xba100000625a3754423978a60c9317c58a424e3D',
  grt:   '0xc944E90C64B2c07662A292be6244BDf05Cda44a7',
  ldo:   '0x5A98FcBEA516Cf06857215779Fd812CA3beF1B32',
  shib:  '0x95aD61b0a150d79219dCF64E1E6Cc01f0B64C4cE',
  pepe:  '0x6982508145454Ce325dDbE47a25d4ec3d2311933',
  wbtc:  '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599',
  weth:  '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
};

// Fallback placeholder — a clean monogram circle
function Placeholder({ symbol, size }) {
  const letter = (symbol || '?')[0].toUpperCase();
  const palettes = [
    ['#F97316', '#431407'], // orange
    ['#3B82F6', '#1E3A5F'], // blue
    ['#A855F7', '#3B0764'], // purple
    ['#22C55E', '#052E16'], // green
    ['#EC4899', '#500724'], // pink
    ['#EAB308', '#422006'], // yellow
    ['#EF4444', '#450A0A'], // red
    ['#14B8A6', '#042F2E'], // teal
  ];
  const [fg, bg] = palettes[letter.charCodeAt(0) % palettes.length];
  return (
    <div
      style={{ width: size, height: size, fontSize: size * 0.42, background: bg, color: fg, flexShrink: 0 }}
      className="rounded-full flex items-center justify-center font-bold select-none"
    >
      {letter}
    </div>
  );
}

/**
 * Build the ordered list of URLs to try for a given coin.
 * Falls through each on error until one loads, then shows placeholder.
 */
function buildUrls(legacyTicker, ticker, logo, displayLogo) {
  const base = baseSymbol(legacyTicker, ticker);
  const lt = (legacyTicker || ticker || '').toLowerCase();
  const urls = [];

  // 0a. ChangeNOW native image — exact URL with hash suffix (e.g. btc_1_527dc9ec3c.svg)
  if (displayLogo && displayLogo.startsWith('http')) {
    urls.push(displayLogo);
  }

  // 0b. FixedFloat native logo — provider-supplied SVG
  if (logo && logo.startsWith('http')) {
    urls.push(logo);
  }

  // 1. CoinGecko — most reliable for top ~500 coins
  const cg = COINGECKO_ID[base];
  if (cg) {
    urls.push(`https://assets.coingecko.com/coins/images/${cg.id}/thumb/${cg.ext}.png`);
  }

  // 2. TrustWallet EVM assets (Ethereum mainnet, great for ERC-20 tokens)
  const twAddr = TRUSTWALLET_ADDR[base];
  if (twAddr) {
    urls.push(`https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/${twAddr}/logo.png`);
  }

  // 3. TrustWallet generic coin (works for native assets like BNB, SOL, etc.)
  urls.push(`https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/${base}/info/logo.png`);

  // 4. spothq cryptocurrency-icons (~700 coins)
  urls.push(`https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/32/icon/${base}.png`);

  // 5. cryptoicons.org
  urls.push(`https://cryptoicons.org/api/icon/${base}/32`);

  // 6. ChangeNOW content API (uses legacyTicker slug directly)
  urls.push(`https://content-api.changenow.io/uploads/${lt}_1_527dc9ec3c.svg`);

  return urls;
}

/**
 * CoinIcon — displays a coin logo with multi-source fallback and a monogram placeholder.
 *
 * Props:
 *   legacyTicker  e.g. "usdttrc20", "bnbbsc"
 *   ticker        e.g. "usdt", "bnb"
 *   size          number (pixels), default 20
 *   className     extra tailwind classes
 */
export default function CoinIcon({ legacyTicker, ticker, logo, displayLogo, size = 20, className = '' }) {
  const base = baseSymbol(legacyTicker, ticker);
  const symbol = base.toUpperCase();
  const urls = buildUrls(legacyTicker, ticker, logo, displayLogo);

  const [idx, setIdx] = useState(0);
  const [failed, setFailed] = useState(false);

  // Reset whenever the coin identity changes (use the resolved base symbol as key)
  useEffect(() => {
    setIdx(0);
    setFailed(false);
  }, [base]);

  const handleError = () => {
    const next = idx + 1;
    if (next < urls.length) {
      setIdx(next);
    } else {
      setFailed(true);
    }
  };

  if (failed) {
    return <Placeholder symbol={symbol} size={size} />;
  }

  return (
    <img
      key={base}
      src={urls[idx]}
      alt={symbol}
      width={size}
      height={size}
      onError={handleError}
      className={`rounded-full flex-shrink-0 object-cover ${className}`}
      style={{ width: size, height: size }}
    />
  );
}