import { useState, useEffect } from 'react';

// Normalise any ticker/legacyTicker/label to a clean base symbol for icon lookup.
// Handles: "bnbbsc"→"bnb", "usdttrc20"→"usdt", "BNB (BSC)"→"bnb", "USDT ERC20"→"usdt"
function baseSymbol(legacyTicker = '', ticker = '') {
  // Prefer ticker (already the base symbol in ChangeNOW data), fall back to legacyTicker
  let raw = (ticker || legacyTicker).toLowerCase().trim();

  // Strip parenthesised suffixes e.g. "(BSC)", "(TRC20)", "(ERC20)"
  raw = raw.replace(/\s*\([^)]*\)/g, '').trim();

  // Strip spaces then known network suffix words
  raw = raw.replace(/\s+(bsc|trc20|erc20|sol|polygon|avax|arb|op|eth|btc|ton|trx)$/i, '').trim();

  // Strip concatenated network suffixes (legacyTicker style): "bnbbsc" → "bnb"
  // Order matters — longer suffixes first
  const suffixes = ['trc20', 'erc20', 'bep20', 'bep2', 'polygon', 'avax', 'bsc', 'arb', 'op20'];
  for (const suffix of suffixes) {
    if (raw.endsWith(suffix) && raw.length > suffix.length) {
      raw = raw.slice(0, -suffix.length);
      break;
    }
  }

  return raw || (ticker || legacyTicker).toLowerCase();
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
  const base = baseSymbol(legacyTicker, ticker);
  const symbol = base.toUpperCase();

  // Build ordered fallback URL list
  const urls = (() => {
    const cg = COINGECKO_ID[base];
    const lt = (legacyTicker || ticker || '').toLowerCase();
    const list = [];
    if (cg) list.push(`https://assets.coingecko.com/coins/images/${cg.id}/thumb/${cg.ext}.png`);
    list.push(`https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/32/icon/${base}.png`);
    list.push(`https://content-api.changenow.io/uploads/${lt}_1_527dc9ec3c.svg`);
    return list;
  })();

  const [idx, setIdx] = useState(0);
  const [failed, setFailed] = useState(false);

  // Reset whenever the coin changes
  useEffect(() => {
    setIdx(0);
    setFailed(false);
  }, [urls[0]]);

  const handleError = () => {
    if (idx + 1 < urls.length) {
      setIdx(i => i + 1);
    } else {
      setFailed(true);
    }
  };

  if (failed) {
    return <Placeholder symbol={symbol} size={size} />;
  }

  return (
    <img
      key={urls[0]}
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