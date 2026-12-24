import { useState, useEffect, useRef, useCallback } from 'react';
import { parseRampAsset } from '@/config/rampConfig';
import { formatQuoteError } from '@/lib/quoteErrors';

const DEBOUNCE_MS = 350;
const REFRESH_MS = 30_000;
const MIN_FIAT = { ngn: 8000, ghs: 65 };
const MIN_LABEL = { ngn: 'Minimum is $5 (₦8,000)', ghs: 'Minimum is $5 (₵65)' };
function minFiatFor(cur) { return MIN_FIAT[(cur || '').toLowerCase()] || 0; }
function minLabelFor(cur) { return MIN_LABEL[(cur || '').toLowerCase()] || 'Minimum is $5'; }
const USD_STABLES = ['usdt', 'usdc', 'usat', 'dai'];
function sellBelowMinimum(amt, tok, sd) { return sd === 'sell' && USD_STABLES.includes((tok || '').toLowerCase()) && parseFloat(amt) > 0 && parseFloat(amt) < 5; }
const MAX_BUY_FIAT = { ngn: 5000000, ghs: 3000 };
const MAX_BUY_LABEL = { ngn: 'Maximum buy is 3,300 USDT per transaction.', ghs: 'Maximum buy is ₵3,000 per transaction.' };
const MAX_SELL_FIAT = { ngn: 11200000, ghs: 91000 };
const MAX_SELL_LABEL = { ngn: 'Maximum sell is 7,000 USDT per transaction.', ghs: 'Maximum sell is 7,000 USDT per transaction.' };
function maxBuyFor(cur) { return MAX_BUY_FIAT[(cur || '').toLowerCase()] || 0; }
function maxBuyLabelFor(cur) { return MAX_BUY_LABEL[(cur || '').toLowerCase()] || 'Maximum buy is 3,300 USDT per transaction.'; }
function maxSellFiatFor(cur) { return MAX_SELL_FIAT[(cur || '').toLowerCase()] || 0; }
function maxSellLabelFor(cur) { return MAX_SELL_LABEL[(cur || '').toLowerCase()] || 'Maximum sell is 7,000 USDT per transaction.'; }
function sellAboveMaximum(amt, tok, sd) { return sd === 'sell' && USD_STABLES.includes((tok || '').toLowerCase()) && parseFloat(amt) > 7000; }

export function formatCrypto(n) {
  if (n == null || isNaN(n)) return '0.00';
  const v = parseFloat(n);
  return v.toLocaleString('en-US', { maximumFractionDigits: v >= 1 ? 3 : 6 });
}
export function formatFiat(n) {
  if (n == null || isNaN(n)) return '0.00';
  return parseFloat(n).toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
}

export function useRampQuote({ amount, currency, coin, side, initialQuote = null }) {
  const { token, network } = parseRampAsset(coin);
  const net = network || 'bep20';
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
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [belowMinimum, setBelowMinimum] = useState(false);
  const [aboveMaximum, setAboveMaximum] = useState(false);
  const reqIdRef = useRef(0);
  const lastRateRef = useRef(null);

  const applyQuote = useCallback((d, amt, sd, tok, cur) => {
    const recv = parseFloat(d.to_amount);
    const f = d.fee != null ? parseFloat(d.fee)
      : d.blockchain_fee != null ? parseFloat(d.blockchain_fee)
      : d.network_fee != null ? parseFloat(d.network_fee) : null;
    let r = d.rate != null ? parseFloat(d.rate)
      : d.price != null ? parseFloat(d.price)
      : d.exchange_rate != null ? parseFloat(d.exchange_rate)
      : d.unit_price != null ? parseFloat(d.unit_price) : null;
    if (r == null && recv > 0 && amt > 0) r = sd === 'buy' ? amt / recv : recv / amt;
    if (r > 0) lastRateRef.current = { rate: r, token: (tok || '').toLowerCase(), currency: (cur || '').toLowerCase(), side: sd };
    setQuote(d); setReceiveAmount(recv); setFee(f); setRate(r); setError(''); setBelowMinimum(false); setAboveMaximum(false);
  }, []);

  const clearQuote = useCallback(() => {
    setQuote(null); setReceiveAmount(null); setFee(null); setRate(null);
  }, []);

  const fetchQuote = useCallback(async (amt, cur, tok, netw, sd, attempt = 0) => {
    if (sd === 'buy' && parseFloat(amt) < minFiatFor(cur)) {
      ++reqIdRef.current; clearQuote(); setLoading(false); setPending(false);
      setBelowMinimum(true); setAboveMaximum(false); setError(minLabelFor(cur)); return;
    }
    if (sd === 'buy' && maxBuyFor(cur) && parseFloat(amt) > maxBuyFor(cur)) {
      ++reqIdRef.current; clearQuote(); setLoading(false); setPending(false);
      setBelowMinimum(true); setAboveMaximum(true); setError(maxBuyLabelFor(cur)); return;
    }
    if (sellAboveMaximum(amt, tok, sd)) {
      ++reqIdRef.current; clearQuote(); setLoading(false); setPending(false);
      setBelowMinimum(true); setAboveMaximum(true); setError(maxSellLabelFor(cur)); return;
    }
    const reqId = ++reqIdRef.current;
    setLoading(true); setPending(true); setError(''); setBelowMinimum(false); setAboveMaximum(false);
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
      if (!res.ok) {
        const err = new Error(json?.error || `QuidaxRamp ${action} failed`);
        err.response = { status: res.status, data: json };
        throw err;
      }
      if (reqId !== reqIdRef.current) return;
      const payload = json.data ?? json;
      const d = payload?.data ?? payload;
      if (import.meta.env.MODE !== 'production') {
        console.log('[useRampQuote] raw Quidax quote', { side: sd, params, raw: payload });
      }
      if (d?.to_amount) {
        if (sd === 'sell' && maxSellFiatFor(cur) && parseFloat(d.to_amount) > maxSellFiatFor(cur)) {
          clearQuote(); setBelowMinimum(true); setAboveMaximum(true); setError(maxSellLabelFor(cur));
        } else if (sd === 'sell' && parseFloat(d.to_amount) < minFiatFor(cur)) {
          clearQuote(); setBelowMinimum(true); setAboveMaximum(false); setError(minLabelFor(cur));
        } else {
          applyQuote(d, parseFloat(amt), sd, tok, cur);
        }
            } else { clearQuote(); setError(formatQuoteError({ response: { data: payload } }, { token: tok, currency: cur, side: sd })); }
    } catch (e) {
      if (reqId !== reqIdRef.current) return;
      if (attempt < 1) { retrying = true; setTimeout(() => fetchQuote(amt, cur, tok, netw, sd, attempt + 1), 1500); return; }
            clearQuote(); setError(formatQuoteError(e, { token: tok, currency: cur, side: sd }));
    } finally {
      if (reqId === reqIdRef.current && !retrying) { setLoading(false); setPending(false); }
    }
  }, [applyQuote, clearQuote]);

  useEffect(() => {
    if (!amount || parseFloat(amount) <= 0) { clearQuote(); setLoading(false); setPending(false); setError(''); setBelowMinimum(false); setAboveMaximum(false); return; }
    if (sellBelowMinimum(amount, token, side)) {
      clearQuote(); setLoading(false); setPending(false); setBelowMinimum(true); setAboveMaximum(false); setError(minLabelFor(currency)); return;
    }
    if (sellAboveMaximum(amount, token, side)) {
      clearQuote(); setLoading(false); setPending(false); setBelowMinimum(true); setAboveMaximum(true); setError(maxSellLabelFor(currency)); return;
    }
    if (side === 'buy' && parseFloat(amount) < minFiatFor(currency)) {
      clearQuote(); setLoading(false); setPending(false); setBelowMinimum(true); setAboveMaximum(false); setError(minLabelFor(currency)); return;
    }
    if (side === 'buy' && maxBuyFor(currency) && parseFloat(amount) > maxBuyFor(currency)) {
      clearQuote(); setLoading(false); setPending(false); setBelowMinimum(true); setAboveMaximum(true); setError(maxBuyLabelFor(currency)); return;
    }
    const last = lastRateRef.current;
    if (side === 'sell' && last && last.side === 'sell'
      && last.token === (token || '').toLowerCase()
      && last.currency === (currency || '').toLowerCase()
      && maxSellFiatFor(currency)
      && parseFloat(amount) * last.rate > maxSellFiatFor(currency)) {
      ++reqIdRef.current;
      clearQuote(); setLoading(false); setPending(false);
      setBelowMinimum(true); setAboveMaximum(true); setError(maxSellLabelFor(currency)); return;
    }
    setPending(true); setError('');
    const t = setTimeout(() => fetchQuote(amount, currency, token, net, side), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [amount, currency, token, net, side, fetchQuote, clearQuote]);

  useEffect(() => {
    if (!amount || parseFloat(amount) <= 0) return;
    const id = setInterval(() => fetchQuote(amount, currency, token, net, side), REFRESH_MS);
    return () => clearInterval(id);
  }, [amount, currency, token, net, side, fetchQuote]);

  const sellBelowMin = sellBelowMinimum(amount, token, side);
  const buyBelowMinimum = side === 'buy' && !!amount && parseFloat(amount) > 0 && parseFloat(amount) < minFiatFor(currency);
  const sellAboveMax = sellAboveMaximum(amount, token, side);
  const buyAboveMaximum = side === 'buy' && !!amount && maxBuyFor(currency) && parseFloat(amount) > maxBuyFor(currency);
  const lowLiquidity = !pending && !belowMinimum && !aboveMaximum && !buyAboveMaximum && !sellAboveMax && !buyBelowMinimum && !sellBelowMin && !loading && !!amount && parseFloat(amount) > 0 && !receiveAmount && !error; !pending && !belowMinimum && !aboveMaximum && !buyAboveMaximum && !sellAboveMax && !buyBelowMinimum && !sellBelowMin && !loading && !!amount && parseFloat(amount) > 0 && (!receiveAmount || !!error);

  return { quote, receiveAmount, fee, rate, loading: loading || pending, error, lowLiquidity, belowMinimum, aboveMaximum, token, network: net };
}