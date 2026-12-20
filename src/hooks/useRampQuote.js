import { useState, useEffect, useRef, useCallback } from 'react';
import { parseRampAsset } from '@/config/rampConfig';
import { formatQuoteError } from '@/lib/quoteErrors';

const DEBOUNCE_MS = 800;
const REFRESH_MS = 30_000; // re-fetch the live quote before it can expire

// SwapX minimum for Quidax Buy & Sell: $5.
// Buy checks the fiat amount directly. Sell checks the fiat value of the
// quote, because the user enters a crypto amount.
const MIN_FIAT = { ngn: 8000, ghs: 65 };
const MIN_LABEL = { ngn: 'Minimum is $5 (₦8,000)', ghs: 'Minimum is $5 (₵65)' };
function minFiatFor(cur) { return MIN_FIAT[(cur || '').toLowerCase()] || 0; }
function minLabelFor(cur) { return MIN_LABEL[(cur || '').toLowerCase()] || 'Minimum is $5'; }
const USD_STABLES = ['usdt', 'usdc', 'usat', 'dai'];
function sellBelowMinimum(amt, tok, sd) { return sd === 'sell' && USD_STABLES.includes((tok || '').toLowerCase()) && parseFloat(amt) > 0 && parseFloat(amt) < 5; }

// SwapX maximums: Buy ₦5,000,000 (GHS same value), Sell $7,000.
// Sell checks fiat value of quote for non-stable coins like BTC/gold.
const MAX_BUY_FIAT = { ngn: 5000000, ghs: 40625 };
const MAX_BUY_LABEL = { ngn: 'Maximum buy is ₦5,000,000', ghs: 'Maximum buy is ₵40,625' };
const MAX_SELL_FIAT = { ngn: 11200000, ghs: 91000 };
function maxBuyFor(cur) { return MAX_BUY_FIAT[(cur || '').toLowerCase()] || 0; }
function maxBuyLabelFor(cur) { return MAX_BUY_LABEL[(cur || '').toLowerCase()] || 'Maximum buy exceeded'; }
function maxSellFiatFor(cur) { return MAX_SELL_FIAT[(cur || '').toLowerCase()] || 0; }
function sellAboveMaximum(amt, tok, sd) { return sd === 'sell' && USD_STABLES.includes((tok || '').toLowerCase()) && parseFloat(amt) > 7000; }

export function formatCrypto(n) {
  if (n == null || isNaN(n)) return '0.00';
  return parseFloat(n).toLocaleString('en-US', { maximumFractionDigits: 6 });
}

export function formatFiat(n) {
  if (n == null || isNaN(n)) return '0.00';
  return parseFloat(n).toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
}

/**
 * Single shared live-quote service for Buy AND Sell (homepage + in-flow tabs).
 *
 * Every quote comes straight from the Quidax Quote API — nothing is cached,
 * estimated, or derived from wallet balances or liquidity. The exchange rate
 * is taken from the API's rate field when present, otherwise computed directly
 * from the quote's own to_amount and the input amount.
 *
 * Re-fetches on every input change (amount, fiat currency, crypto asset,
 * network, side) and auto-refreshes periodically so a quote never goes stale.
 * On any API failure the previous quote is cleared and the provider's actual
 * error is surfaced — never a fallback/estimated price.
 */
export function useRampQuote({ amount, currency, coin, side, initialQuote = null }) {
  const { token, network } = parseRampAsset(coin);
  const net = network || 'bep20';

  // Seed from an optional initial quote (e.g. carried over from the homepage).
  const initRecv = initialQuote?.to_amount != null ? parseFloat(initialQuote.to_amount) : null;
  const initFee = initialQuote?.fee != null ? parseFloat(initialQuote.fee) : null;
  const initAmt = parseFloat(amount);
  const initRate = initialQuote?.rate != null ? parseFloat(initialQuote.rate)
    : initialQuote?.price != null ? parseFloat(initialQuote.price)
    : (initRecv != null && initRecv > 0 && initAmt > 0)
      ? (side === 'buy' ? initAmt / initRecv : initRecv / initAmt)
      : null;

  const [quote, setQuote] = useState(initialQuote || null);
  const [receiveAmount, setReceiveAmount] = useState(initRecv);
  const [fee, setFee] = useState(initFee);
  const [rate, setRate] = useState(initRate);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [belowMinimum, setBelowMinimum] = useState(false);
  const [aboveMaximum, setAboveMaximum] = useState(false);
  const reqIdRef = useRef(0);

  const applyQuote = useCallback((d, amt, sd) => {
    const recv = parseFloat(d.to_amount);
    const f = d.fee != null ? parseFloat(d.fee)
      : d.blockchain_fee != null ? parseFloat(d.blockchain_fee)
      : d.network_fee != null ? parseFloat(d.network_fee) : null;
    // Prefer the rate Quidax returns; otherwise derive it directly from the
    // quote's to_amount and the input amount — never from balances/liquidity.
    let r = d.rate != null ? parseFloat(d.rate)
      : d.price != null ? parseFloat(d.price)
      : d.exchange_rate != null ? parseFloat(d.exchange_rate)
      : d.unit_price != null ? parseFloat(d.unit_price) : null;
    if (r == null && recv > 0 && amt > 0) {
      r = sd === 'buy' ? amt / recv : recv / amt;
    }
    setQuote(d); setReceiveAmount(recv); setFee(f); setRate(r); setError(''); setBelowMinimum(false); setAboveMaximum(false);
  }, []);

  const clearQuote = useCallback(() => {
    setQuote(null); setReceiveAmount(null); setFee(null); setRate(null);
  }, []);

  const fetchQuote = useCallback(async (amt, cur, tok, netw, sd, attempt = 0) => {
    // Buy minimum: check fiat before calling Quidax, so users never see a
    // liquidity/rate error for an amount below $5.
    if (sd === 'buy' && parseFloat(amt) < minFiatFor(cur)) {
      ++reqIdRef.current;
      clearQuote(); setLoading(false);
      setBelowMinimum(true); setAboveMaximum(false); setError(minLabelFor(cur));
      return;
    }
    if (sd === 'buy' && maxBuyFor(cur) && parseFloat(amt) > maxBuyFor(cur)) {
      ++reqIdRef.current;
      clearQuote(); setLoading(false);
      setBelowMinimum(true); setAboveMaximum(true); setError(maxBuyLabelFor(cur));
      return;
    }
    if (sellAboveMaximum(amt, tok, sd)) {
      ++reqIdRef.current;
      clearQuote(); setLoading(false);
      setBelowMinimum(true); setAboveMaximum(true); setError('Maximum sell is $7,000');
      return;
    }
    const reqId = ++reqIdRef.current;
    setLoading(true); setError(''); setBelowMinimum(false); setAboveMaximum(false);
    let retrying = false;
    try {
      const action = sd === 'buy' ? 'buy-quote' : 'sell-quote';
      const params = sd === 'buy'
        ? { currency: cur, token: tok, fiatAmount: amt, network: netw }
        : { token: tok, currency: cur, tokenAmount: amt, network: netw };
      const res = await fetch('/.netlify/functions/quidaxRamp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, params }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || `QuidaxRamp ${action} failed`);
      if (reqId !== reqIdRef.current) return; // ignore stale in-flight responses
      const payload = json.data ?? json;
      const d = payload?.data ?? payload;
      // Dev-only: log the raw Quidax quote so rate/fee/amount/network can be
      // compared against the UI. (The backend also logs the full HTTP response.)
      if (import.meta.env.MODE !== 'production') {
        console.log('[useRampQuote] raw Quidax quote', { side: sd, params, raw: payload });
      }
      if (d?.to_amount) {
        // Sell minimum: user entered crypto, so check the fiat value.
        if (sd === 'sell' && maxSellFiatFor(cur) && parseFloat(d.to_amount) > maxSellFiatFor(cur)) {
          clearQuote(); setBelowMinimum(true); setAboveMaximum(true); setError('Maximum sell is $7,000');
        } else if (sd === 'sell' && parseFloat(d.to_amount) < minFiatFor(cur)) {
          clearQuote(); setBelowMinimum(true); setAboveMaximum(false); setError(minLabelFor(cur));
        } else {
          applyQuote(d, parseFloat(amt), sd);
        }
      }
      else { clearQuote(); setError(formatQuoteError({ response: { data: payload } })); }
    } catch (e) {
      if (reqId !== reqIdRef.current) return;
      // One silent retry: a single slow/failed Quidax response should not
      // flash an error when the next try would succeed.
      if (attempt < 1) { retrying = true; setTimeout(() => fetchQuote(amt, cur, tok, netw, sd, attempt + 1), 1500); return; }
      // API failed — never fall back to a cached/previous price.
      clearQuote();
      setError(formatQuoteError(e));
    } finally {
      if (reqId === reqIdRef.current && !retrying) setLoading(false);
    }
  }, [applyQuote, clearQuote]);

  // Re-fetch on every relevant input change (amount, currency, asset, network, side).
  useEffect(() => {
    if (!amount || parseFloat(amount) <= 0) { clearQuote(); setLoading(false); setError(''); setBelowMinimum(false); setAboveMaximum(false); return; }
    // Instant Buy minimum, before debounce, so low-liquidity never flashes.
    if (sellBelowMinimum(amount, token, side)) {
      clearQuote(); setLoading(false); setBelowMinimum(true); setAboveMaximum(false); setError(minLabelFor(currency)); return;
    }
    if (sellAboveMaximum(amount, token, side)) {
      clearQuote(); setLoading(false); setBelowMinimum(true); setAboveMaximum(true); setError('Maximum sell is $7,000'); return;
    }
    if (side === 'buy' && parseFloat(amount) < minFiatFor(currency)) {
      clearQuote(); setLoading(false); setBelowMinimum(true); setAboveMaximum(false); setError(minLabelFor(currency)); return;
    }
    if (side === 'buy' && maxBuyFor(currency) && parseFloat(amount) > maxBuyFor(currency)) {
      clearQuote(); setLoading(false); setBelowMinimum(true); setAboveMaximum(true); setError(maxBuyLabelFor(currency)); return;
    }
    const t = setTimeout(() => fetchQuote(amount, currency, token, net, side), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [amount, currency, token, net, side, fetchQuote, clearQuote]);

  // Keep the quote live — re-fetch periodically so it never goes stale while
  // displayed (handles quote expiry automatically, including across tab idle).
  useEffect(() => {
    if (!amount || parseFloat(amount) <= 0) return;
    const id = setInterval(() => fetchQuote(amount, currency, token, net, side), REFRESH_MS);
    return () => clearInterval(id);
  }, [amount, currency, token, net, side, fetchQuote]);

  // No valid live quote for the current amount/network — never let the user
  // proceed on a stale or estimated price. Below-minimum is not low liquidity.
  const sellBelowMin = sellBelowMinimum(amount, token, side);
  const buyBelowMinimum = side === 'buy' && !!amount && parseFloat(amount) > 0 && parseFloat(amount) < minFiatFor(currency);
  const sellAboveMax = sellAboveMaximum(amount, token, side);
  const buyAboveMaximum = side === 'buy' && !!amount && maxBuyFor(currency) && parseFloat(amount) > maxBuyFor(currency);
  const lowLiquidity = !belowMinimum && !aboveMaximum && !buyAboveMaximum && !sellAboveMax && !buyBelowMinimum && !sellBelowMin && !loading && !!amount && parseFloat(amount) > 0 && (!receiveAmount || !!error);

  return { quote, receiveAmount, fee, rate, loading, error, lowLiquidity, belowMinimum, aboveMaximum, token, network: net };
}