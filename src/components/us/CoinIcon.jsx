import { useState, useEffect } from 'react';

// Normalise a legacyTicker/ticker to its base coin symbol for icon lookup.
// e.g. "usdttrc20" → "usdt", "usdterc20" → "usdt", "bnbbsc" → "bnb"
function baseSymbol(legacyTicker = '', ticker = '') {
  const raw = (ticker || legacyTicker).toLowerCase();
  // Strip known network suffixes to get the base token symbol
  return raw
    .replace(/trc20$/, '')
    .replace(/erc20$/, '')
    .replace(/bsc$/, '')
    .replace(/sol$/,  (raw === 'sol' ? 'sol' : '')) // keep 'sol' intact
    .replace(/polygon$/, '')
    .replace(/avax$/, '')
    .replace(/arb$/, '')
    .replace(/op$/, '')
    || raw;
}

// Icon source priority list for a given coin
function iconUrls(legacyTicker, ticker) {
  const base = baseSymbol(legacyTicker, ticker);
  const lt = (legacyTicker || ticker || '').toLowerCase();
  return [
    // 1. CoinGecko — most reliable, largest coverage
    `https://assets.coingecko.com/coins/images/1/thumb/${base}.png`,
    // 2. ChangeNOW content API (uses legacyTicker slug)
    `https://content-api.changenow.io/uploads/${lt}_1_527dc9ec3c.svg`,
    // 3. Coinicons CDN
    `https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/32/icon/${base}.png`,
    // 4. CryptoIcons fallback
    `https://cryptoicons.org/api/icon/${base}/32`,
  ];
}

// Well-known CoinGecko image IDs for accurate lookups
const COINGECKO_ID = {
  btc:   { id: 1,    ext: 'bitcoin'           },
  eth:   { id: 279,  ext: 'ethereum'           },
  usdt:  { id: 325,  ext: 'tether'             },
  usdc:  { id: 6319, ext: 'usd-coin'           },
  bnb:   { id: 825,  ext: 'binancecoin'        },
  sol:   { id: 4128, ext: 'solana'             },
  xrp:   { id: 44,   ext: 'ripple'             },
  doge:  { id: 5,    ext: 'dogecoin'           },
  ada:   { id: 2010, ext: 'cardano'            },
  trx:   { id: 1958, ext: 'tron'               },
  ton:   { id: 17980,ext: 'the-open-network'   },
  ltc:   { id: 2,    ext: 'litecoin'           },
  dot:   { id: 6636, ext: 'polkadot'           },
  link:  { id: 877,  ext: 'chainlink'          },
  avax:  { id: 12559,ext: 'avalanche-2'        },
  matic: { id: 3890, ext: 'matic-network'      },
  xlm:   { id: 100,  ext: 'stellar'            },
  atom:  { id: 3794, ext: 'cosmos'             },
  xmr:   { id: 69,   ext: 'monero'             },
  bch:   { id: 1831, ext: 'bitcoin-cash'       },
  etc:   { id: 1321, ext: 'ethereum-classic'   },
  dash:  { id: 131,  ext: 'dash'               },
  zec:   { id: 1437, ext: 'zcash'              },
  near:  { id: 10365,ext: 'near'               },
  algo:  { id: 4030, ext: 'algorand'           },
  shib:  { id: 11939,ext: 'shiba-inu'          },
  uni:   { id: 8893, ext: 'uniswap'            },
  aave:  { id: 7278, ext: 'aave'               },
  ftm:   { id: 3513, ext: 'fantom'             },
  cro:   { id: 3635, ext: 'crypto-com-chain'   },
  vet:   { id: 3077, ext: 'vechain'            },
  fil:   { id: 2280, ext: 'filecoin'           },
  hbar:  { id: 4642, ext: 'hedera-hashgraph'   },
  icp:   { id: 8916, ext: 'internet-computer'  },
  apt:   { id: 26455,ext: 'aptos'              },
  arb:   { id: 11841,ext: 'arbitrum'           },
  op:    { id: 11840,ext: 'optimism'           },
};

function bestIconUrl(legacyTicker, ticker) {
  const base = baseSymbol(legacyTicker, ticker);
  const cg = COINGECKO_ID[base];
  if (cg) {
    return `https://assets.coingecko.com/coins/images/${cg.id}/thumb/${cg.ext}.png`;
  }
  // Fallback to spothq icons repo (covers ~700 coins)
  return `https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/32/icon/${base}.png`;
}

// Fallback placeholder — a clean monogram circle
function Placeholder({ symbol, size }) {
  const letter = (symbol || '?')[0].toUpperCase();
  const colors = [
    'bg-orange-500/20 text-orange-400',
    'bg-blue-500/20 text-blue-400',
    'bg-purple-500/20 text-purple-400',
    'bg-green-500/20 text-green-400',
    'bg-pink-500/20 text-pink-400',
    'bg-yellow-500/20 text-yellow-400',
    'bg-red-500/20 text-red-400',
    'bg-teal-500/20 text-teal-400',
  ];
  const idx = letter.charCodeAt(0) % colors.length;
  return (
    <div
      style={{ width: size, height: size, fontSize: size * 0.45 }}
      className={`rounded-full flex items-center justify-center font-bold flex-shrink-0 ${colors[idx]}`}
    >
      {letter}
    </div>
  );
}

/**
 * CoinIcon — displays a coin logo with multi-source fallback and a monogram placeholder.
 *
 * Props:
 *   legacyTicker  e.g. "usdttrc20"
 *   ticker        e.g. "usdt"
 *   size          number (pixels), default 20
 *   className     extra tailwind classes
 */
export default function CoinIcon({ legacyTicker, ticker, size = 20, className = '' }) {
  const symbol = (ticker || legacyTicker || '').toUpperCase();
  const primary = bestIconUrl(legacyTicker, ticker);
  const fallback = `https://content-api.changenow.io/uploads/${(legacyTicker || ticker || '').toLowerCase()}_1_527dc9ec3c.svg`;

  const [src, setSrc] = useState(primary);
  const [triedFallback, setTriedFallback] = useState(false);
  const [failed, setFailed] = useState(false);

  // Reset all state whenever the coin changes
  useEffect(() => {
    setSrc(primary);
    setTriedFallback(false);
    setFailed(false);
  }, [primary]);

  const handleError = () => {
    if (!triedFallback) {
      setTriedFallback(true);
      setSrc(fallback);
    } else {
      setFailed(true);
    }
  };

  if (failed) {
    return <Placeholder symbol={symbol} size={size} />;
  }

  return (
    <img
      key={primary}
      src={src}
      alt={symbol}
      width={size}
      height={size}
      onError={handleError}
      className={`rounded-full flex-shrink-0 object-cover ${className}`}
      style={{ width: size, height: size }}
    />
  );
}