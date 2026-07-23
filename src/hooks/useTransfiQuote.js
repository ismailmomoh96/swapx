import { useState, useEffect, useRef } from 'react';
import { transfiProvider } from '@/providers/transfi';

/**
 * Debounced live quote hook for TransFi on-ramp (buy) / off-ramp (sell).
 *
 * Calls the backend getBuyQuote / getSellQuote action and returns:
 *   { rate, cryptoAmount, fiatAmount, fee, loading, error }
 *
 * For buy: pass `fiatAmount` → returns `cryptoAmount` (estimated crypto to receive)
 * For sell: pass `cryptoAmount` → returns `fiatAmount` (estimated fiat to receive)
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
      try {
        const fn = side === 'sell' ? transfiProvider.getSellQuote : transfiProvider.getBuyQuote;
        const params = side === 'sell'
          ? { fiatCurrency, cryptoCurrency, cryptoNetwork, cryptoAmount: numAmount, country, paymentMethod }
          : { fiatCurrency, fiatAmount: numAmount, cryptoCurrency, cryptoNetwork, country, paymentMethod };
        const res = await fn(params);
        if (id !== reqId.current) return; // stale
        setQuote(res);
        setLoading(false);
      } catch (e) {
        if (id !== reqId.current) return;
        setError(e.message || 'Quote unavailable');
        setQuote(null);
        setLoading(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [side, fiatCurrency, cryptoCurrency, cryptoNetwork, amount, country, paymentMethod, enabled]);

  return { quote, loading, error };
}