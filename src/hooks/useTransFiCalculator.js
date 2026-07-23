import { useState, useEffect } from 'react';
import { useTransfiCryptos, useTransfiFiats, useTransfiCountries } from '@/lib/useTransfiAssets';

/**
 * Loads TransFi supported assets (cryptos, fiats, countries) from the TransFi API
 * and manages the selected fiat/crypto/network state.
 *
 * Uses module-level cached hooks so multiple components share the same fetch.
 */
export function useTransFiCalculator() {
  const { cryptos, loading: cryptosLoading } = useTransfiCryptos();
  const { fiats, loading: fiatsLoading } = useTransfiFiats();
  const { countries, loading: countriesLoading } = useTransfiCountries();

  const [fiatCurrency, setFiatCurrency] = useState('USD');
  const [cryptoSymbol, setCryptoSymbol] = useState('USDT');
  const [cryptoNetwork, setCryptoNetwork] = useState('ETH');

  // Set defaults when data loads
  useEffect(() => {
    if (cryptos.length > 0 && !cryptos.find(c => c.symbol === cryptoSymbol)) {
      setCryptoSymbol(cryptos[0].symbol);
      setCryptoNetwork(cryptos[0].networks?.[0] || '');
    }
  }, [cryptos]);

  useEffect(() => {
    if (fiats.length > 0 && !fiats.find(f => f.code === fiatCurrency)) {
      setFiatCurrency(fiats[0].code);
    }
  }, [fiats]);

  const selectedCrypto = cryptos.find(c => c.symbol === cryptoSymbol);
  const loading = cryptosLoading || fiatsLoading || countriesLoading;

  return {
    cryptos, fiats, countries,
    fiatCurrency, setFiatCurrency,
    cryptoSymbol, setCryptoSymbol,
    cryptoNetwork, setCryptoNetwork,
    selectedCrypto,
    loading,
  };
}