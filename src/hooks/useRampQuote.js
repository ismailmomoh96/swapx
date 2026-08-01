import { useState, useEffect, useRef, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { parseRampAsset } from '@/config/rampConfig';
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
 * @returns {{ receiveAmount:number|null, fee:number|null, rate:number|null, loading:boolean, error:string, lowLiquidity:boolean, token:string }}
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
      // Dev-only: log the raw Quidax quote so rate/fee/amount/network can be
      // compared against the UI. (The backend also logs the full HTTP response.)
      if (import.meta.env.MODE !== 'production') {
        console.log('[useRampQuote] raw Quidax quote', { side: sd, params, raw: res.data });
      }
      if (d?.to_amount) {
        const recv = parseFloat(d.to_amount);
        const f = d.fee != null ? parseFloat(d.fee)
          : d.blockchain_fee != null ? parseFloat(d.blockchain_fee)
          : d.network_fee != null ? parseFloat(d.network_fee) : null;
        // Use the rate Quidax returns — never locally estimate one.
        const r = d.rate != null ? parseFloat(d.rate)
          : d.price != null ? parseFloat(d.price)
          : d.exchange_rate != null ? parseFloat(d.exchange_rate)
          : d.unit_price != null ? parseFloat(d.unit_price) : null;
        cache.set(key, { receiveAmount: recv, fee: f, rate: r, ts: Date.now() });
        setReceiveAmount(recv);
        setFee(f);
        setRate(r);
        setError('');
      } else {
        // No valid quote — clear everything. Never keep a stale/cached price.
        setReceiveAmount(null);
        setFee(null);
        setRate(null);
        setError(formatQuoteError({ response: { data: res.data } }));
      }
    } catch (e) {
      if (reqId !== reqIdRef.current) return;
      // API failed — never fall back to a cached/previous price.
      setReceiveAmount(null);
      setFee(null);
      setRate(null);
      setError(formatQuoteError(e));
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
    const t = setTimeout(() => fetchQuote(amount, currency, token, net, side), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [amount, currency, token, net, side, fetchQuote]);

  // `rate` comes straight from the Quidax API response (when provided).
  // We never locally estimate or calculate an exchange rate.
  const lowLiquidity = !loading && !!amount && parseFloat(amount) > 0 && (!receiveAmount || !!error);

  return { receiveAmount, fee, rate, loading, error, lowLiquidity, token };
}