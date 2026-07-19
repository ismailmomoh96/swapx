import { useState, useEffect, useRef, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { parseRampAsset, isBelowMin, minErrorMessage } from '@/config/rampConfig';
import { formatQuoteError } from '@/lib/quoteErrors';

const CACHE_TTL = 30_000; // 30 seconds
const DEBOUNCE_MS = 400;

const cache = new Map();

export function formatCrypto(n) {
  if (n == null || isNaN(n)) return '0.00';
  return parseFloat(n).toLocaleString('en-US', { maximumFractionDigits: 6 });
}

export function formatFiat(n) {
  if (n == null || isNaN(n)) return '0.00';
  return parseFloat(n).toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
}

/**
 * Live quote hook for the homepage Buy/Sell tabs.
 *
 * @param {object}  opts
 * @param {string}  opts.amount   — user-entered amount (fiat for buy, crypto for sell)
 * @param {string}  opts.currency — 'ngn' | 'ghs'
 * @param {string}  opts.coin     — legacyTicker e.g. 'usdtbep20'
 * @param {'buy'|'sell'} opts.side
 *
 * @returns {{ receiveAmount:number|null, fee:number|null, rate:number|null, loading:boolean, error:string, token:string }}
 */
export function useRampQuote({ amount, currency, coin, side }) {
  const [receiveAmount, setReceiveAmount] = useState(null);
  const [fee, setFee] = useState(null);
  const [rate, setRate] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const reqIdRef = useRef(0);

  const { token, network } = parseRampAsset(coin);
  const net = network || 'bep20';

  const fetchQuote = useCallback(async (amt, cur, tok, netw, sd) => {
    const key = `${sd}:${amt}:${cur}:${tok}:${netw}`;

    // Return cached result if fresh
    const cached = cache.get(key);
    if (cached && Date.now() - cached.ts < CACHE_TTL) {
      setReceiveAmount(cached.receiveAmount);
      setFee(cached.fee);
      setRate(cached.rate);
      setLoading(false);
      setError('');
      return;
    }

    const reqId = ++reqIdRef.current;
    setLoading(true);
    setError('');

    try {
      const action = sd === 'buy' ? 'buy-quote' : 'sell-quote';
      const params = sd === 'buy'
        ? { action, currency: cur, token: tok, fiatAmount: amt, network: netw }
        : { action, token: tok, currency: cur, tokenAmount: amt, network: netw };

      const res = await base44.functions.invoke('quidaxRamp', params);

      // Ignore stale responses from slower in-flight requests
      if (reqId !== reqIdRef.current) return;

      const d = res.data?.data;
      if (d?.to_amount) {
        const recv = parseFloat(d.to_amount);
        const f = d.fee != null ? parseFloat(d.fee) : null;
        // Use the backend's swapx_rate directly — it's the exact rate used for the quote calculation.
        const r = d.swapx_rate != null ? parseFloat(d.swapx_rate) : null;
        cache.set(key, { receiveAmount: recv, fee: f, rate: r, ts: Date.now() });
        setReceiveAmount(recv);
        setFee(f);
        setRate(r);
        setError('');
      } else {
        setError(formatQuoteError({ response: { status: res.status, data: res.data } }));
        // Keep the previous quote displayed if available — only update the error message
      }
    } catch (e) {
      if (reqId !== reqIdRef.current) return;
      setError(formatQuoteError(e));
      // Keep the previous quote displayed if available — only update the error message
    } finally {
      if (reqId === reqIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!amount || parseFloat(amount) <= 0) {
      setReceiveAmount(null);
      setFee(null);
      setRate(null);
      setLoading(false);
      setError('');
      return;
    }
    // Client-side minimum check — prevents API call for below-minimum amounts,
    // which avoids the 400 error that would otherwise trigger the max-limit message.
    if (isBelowMin(side, amount, currency)) {
      setReceiveAmount(null);
      setFee(null);
      setRate(null);
      setLoading(false);
      setError(minErrorMessage(side));
      return;
    }
    const t = setTimeout(() => fetchQuote(amount, currency, token, net, side), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [amount, currency, token, net, side, fetchQuote]);

  return { receiveAmount, fee, loading, error, rate, token };
}