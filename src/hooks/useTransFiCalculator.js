import { useState, useEffect } from 'react';
import { transfiProvider } from '@/providers/transfi';
import { useTransfiCryptos, useTransfiFiats, useTransfiCountries } from '@/lib/useTransfiAssets';

/**
 * Loads TransFi supported assets (cryptos, fiats, countries, payment methods)
 * from the TransFi API and manages the selected fiat/crypto/network/payment state.
 *
 * @param {'buy'|'sell'} side — filters payment methods (CARD excluded for sell)
 */
export function useTransFiCalculator(side = 'buy') {
  const { cryptos, loading: cryptosLoading } = useTransfiCryptos();
  const { fiats, loading: fiatsLoading } = useTransfiFiats();
  const { countries, loading: countriesLoading } = useTransfiCountries();

  const [paymentMethods, setPaymentMethods] = useState([]);
  const [fiatCurrency, setFiatCurrency] = useState('USD');
  const [cryptoSymbol, setCryptoSymbol] = useState('USDT');
  const [cryptoNetwork, setCryptoNetwork] = useState('ETH');
  const [paymentMethod, setPaymentMethod] = useState(side === 'sell' ? 'BANK_TRANSFER' : 'CARD');

  useEffect(() => {
    transfiProvider.fetchPaymentMethods().then(pms => {
      const filtered = side === 'sell' ? pms.filter(m => m.id !== 'CARD') : pms;
      setPaymentMethods(filtered);
      if (filtered.length > 0) setPaymentMethod(filtered[0].id);
    }).catch(() => {});
  }, [side]);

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
    paymentMethods, paymentMethod, setPaymentMethod,
    loading,
  };
}