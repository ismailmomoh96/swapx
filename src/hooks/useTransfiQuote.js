import { useState, useEffect, useRef } from 'react';
import { transfiProvider } from '@/providers/transfi';

// CoinGecko symbol → ID map — only used for currencies Quidax doesn't cover (non-NGN/USD)
const COINGECKO_ID = {
  btc: 'bitcoin', eth: 'ethereum', usdt: 'tether', usdc: 'usd-coin',
  bnb: 'binancecoin', sol: 'solana', xrp: 'ripple', doge: 'dogecoin',
  ltc: 'litecoin', ada: 'cardano', trx: 'tron', ton: 'the-open-network',
  dot: 'polkadot', matic: 'matic-network', avax: 'avalanche-2',
  link: 'chainlink', uni: 'uniswap', atom: 'cosmos', xlm: 'stellar',
  bch: 'bitcoin-cash', etc: 'ethereum-classic', dash: 'dash',
  zec: 'zcash', near: 'near', algo: 'algorand', shib: 'shiba-inu',
};

const RAMP_FEE_PCT = 0.02; // 2% — typical on/off-ramp fee estimate

async function callQuidax(action, params = {}) {
  const res = await fetch('/.netlify/functions/quidax', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, params }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || `Quidax ${action} failed`);
  return json.data ?? json;
}

/**
 * Fetch a market rate via the Quidax exchange ticker (public, no auth).
 * Supports NGN and GHS pairs directly; USD via USDT/NGN bridge;
 * other currencies fall back to CoinGecko's public API.
 */
async function fetchQuidaxRate(cryptoSymbol, fiatCurrency) {
  const sym = cryptoSymbol.toLowerCase();
  const fiat = fiatCurrency.toLowerCase();

  // Direct Quidax pair for NGN / GHS
  if (fiat === 'ngn' || fiat === 'ghs') {
    try {
      const d = await callQuidax('getTicker', { pair: `${sym}${fiat}` });
      const t = d?.ticker || {};
      const rate = parseFloat(t.sell || t.last || 0);
      if (rate > 0) return rate;
    } catch {}
  }

  // USD and others: bridge crypto via NGN, convert through USDT/NGN
  try {
    const [cryptoRes, usdtRes] = await Promise.all([
      callQuidax('getTicker', { pair: `${sym}ngn` }),
      callQuidax('getTicker', { pair: 'usdtngn' }),
    ]);
    const cryptoNgn = parseFloat(cryptoRes?.ticker?.sell || cryptoRes?.ticker?.last || 0);
    const usdtNgn = parseFloat(usdtRes?.ticker?.sell || usdtRes?.ticker?.last || 0);

    if (cryptoNgn > 0 && usdtNgn > 0) {
      if (fiat === 'usd') return cryptoNgn / usdtNgn;
      // For non-USD fiats, get the USD rate then convert via CoinGecko
      if (COINGECKO_ID[sym]) {
        const usdRate = cryptoNgn / usdtNgn;
        const fxRes = await fetch(
          `https://api.coingecko.com/api/v3/simple/price?ids=${COINGECKO_ID[sym]}&vs_currencies=${fiat}`
        );
        const fxData = await fxRes.json().catch(() => ({}));
        const targetRate = fxData?.[COINGECKO_ID[sym]]?.[fiat];
        if (targetRate) return parseFloat(targetRate);
        return usdRate; // fallback to USD rate if conversion fails
      }
    }
  } catch {}

  return null;
}

/**
 * Debounced live quote hook for TransFi on-ramp (buy) / off-ramp (sell).
 *
 * Tries the TransFi Quote API first. While that API is unavailable,
 * falls back to the Quidax exchange ticker (bridged for non-NGN currencies)
 * so the calculator always shows live, responsive numbers.
 *
 * When TransFi API returns a valid rate, it takes over automatically —
 * no UI changes needed.
 *
 * Returns: { rate, cryptoAmount, fiatAmount, fee, loading, error }
 *
 * Buy:  pass `amount` as fiatAmount → returns cryptoAmount
 * Sell: pass `amount` as cryptoAmount → returns fiatAmount
 */
export function useTransfiQuote({ side, fiatCurrency, cryptoCurrency, cryptoNetwork, amount, country, paymentMethod, enabled = true }) {
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const reqId = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0 || !cryptoCurrency || !fiatCurrency) {
      setQuote(null);
      setError(null);
      setLoading(false);
      return;
    }

    const id = ++reqId.current;
    setLoading(true);
    setError(null);

    const timer = setTimeout(async () => {
      // 1. Try TransFi Quote API
      try {
        const fn = side === 'sell' ? transfiProvider.getSellQuote : transfiProvider.getBuyQuote;
        const params = side === 'sell'
          ? { fiatCurrency, cryptoCurrency, cryptoNetwork, cryptoAmount: numAmount, country, paymentMethod }
          : { fiatCurrency, fiatAmount: numAmount, cryptoCurrency, cryptoNetwork, country, paymentMethod };
        const res = await fn(params);

        if (id !== reqId.current) return; // stale

        // If TransFi returned a real rate or amount, use it
        if (res && (res.rate != null || res.cryptoAmount != null || res.fiatAmount != null)) {
          const fee = res.fee != null ? res.fee : numAmount * RAMP_FEE_PCT;
          setQuote({
            rate: res.rate,
            cryptoAmount: res.cryptoAmount,
            fiatAmount: res.fiatAmount,
            fee,
            source: 'transfi',
          });
          setLoading(false);
          return;
        }
      } catch {}

      // 2. Fallback: Quidax exchange ticker (frontend-only, no Quidax transactions)
      try {
        const marketRate = await fetchQuidaxRate(cryptoCurrency, fiatCurrency);
        if (id !== reqId.current) return;

        if (marketRate && marketRate > 0) {
          const fee = numAmount * RAMP_FEE_PCT;
          if (side === 'sell') {
            // Sell: user sends crypto, receives fiat
            const grossFiat = numAmount * marketRate;
            const netFiat = grossFiat - fee;
            setQuote({
              rate: marketRate,
              cryptoAmount: numAmount,
              fiatAmount: netFiat,
              fee,
              source: 'quidax',
            });
          } else {
            // Buy: user pays fiat, receives crypto (fee deducted from fiat)
            const netFiat = numAmount - fee;
            const cryptoAmount = netFiat / marketRate;
            setQuote({
              rate: marketRate,
              cryptoAmount,
              fiatAmount: numAmount,
              fee,
              source: 'quidax',
            });
          }
          setLoading(false);
          return;
        }
      } catch {}

      if (id !== reqId.current) return;
      setQuote(null);
      setError('Quote unavailable');
      setLoading(false);
    }, 500);

    return () => clearTimeout(timer);
  }, [side, fiatCurrency, cryptoCurrency, cryptoNetwork, amount, country, paymentMethod, enabled]);

  return { quote, loading, error };
}
