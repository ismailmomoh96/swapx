import { base44 } from '@/api/base44Client';

/**
 * TransFi provider — hosted-widget on/off-ramp.
 *
 * Flow: fetch supported assets → create order (get widget URL) → redirect to widget →
 *       webhook updates status → poll order status.
 *
 * No standalone quote endpoint — pricing is handled by the hosted widget.
 * Supports global fiat currencies and multiple payment methods (Card, Bank Transfer, UPI, Pix, SEPA, ACH).
 */
export const transfiProvider = {
  id: 'transfi',
  label: 'TransFi',
  functionName: 'transfi',

  features: {
    liveQuote: false,
    bankSelection: false,
    hostedWidget: true,
    paymentMethods: true,
  },

  async fetchSupportedCryptos() {
    const res = await base44.functions.invoke('transfi', { action: 'getSupportedCryptos' });
    return res.data?.items || [];
  },

  async fetchSupportedFiats() {
    const res = await base44.functions.invoke('transfi', { action: 'getSupportedFiats' });
    return res.data?.items || [];
  },

  async fetchPaymentMethods(country) {
    const res = await base44.functions.invoke('transfi', { action: 'getSupportedPaymentMethods', country: country || null });
    return res.data?.items || [];
  },

  async initiateBuy(params) {
    const res = await base44.functions.invoke('transfi', {
      action: 'createOrder',
      params: {
        walletAddress: params.walletAddress,
        fiatAmount: params.fiatAmount,
        fiatCurrency: params.fiatCurrency,
        cryptoCurrency: params.token,
        cryptoNetwork: params.network,
        paymentType: params.paymentType || 'card',
        country: params.country,
      },
    });
    const d = res.data;
    return d?.paymentUrl
      ? { ok: true, reference: d.orderId, paymentUrl: d.paymentUrl, orderId: d.orderId, status: 'PENDING' }
      : { error: d?.error || 'Failed to create order' };
  },

  async initiateSell(params) {
    // TransFi hosted widget handles both buy and sell directions.
    const res = await base44.functions.invoke('transfi', {
      action: 'createOrder',
      params: {
        walletAddress: params.walletAddress,
        fiatAmount: params.fiatAmount,
        fiatCurrency: params.fiatCurrency,
        cryptoCurrency: params.token,
        cryptoNetwork: params.network,
        paymentType: params.paymentType || 'bank',
        country: params.country,
      },
    });
    const d = res.data;
    return d?.paymentUrl
      ? { ok: true, reference: d.orderId, paymentUrl: d.paymentUrl, orderId: d.orderId, status: 'PENDING' }
      : { error: d?.error || 'Failed to create order' };
  },

  async getBuyQuote(params) {
    const res = await base44.functions.invoke('transfi', {
      action: 'getBuyQuote',
      params: {
        fiatCurrency: params.fiatCurrency,
        fiatAmount: params.fiatAmount,
        cryptoCurrency: params.cryptoCurrency,
        cryptoNetwork: params.cryptoNetwork,
        country: params.country,
        paymentMethod: params.paymentMethod,
      },
    });
    return res.data || {};
  },

  async getSellQuote(params) {
    const res = await base44.functions.invoke('transfi', {
      action: 'getSellQuote',
      params: {
        fiatCurrency: params.fiatCurrency,
        cryptoCurrency: params.cryptoCurrency,
        cryptoNetwork: params.cryptoNetwork,
        cryptoAmount: params.cryptoAmount,
        country: params.country,
        paymentMethod: params.paymentMethod,
      },
    });
    return res.data || {};
  },

  async trackTransaction({ reference }) {
    const res = await base44.functions.invoke('transfi', { action: 'getOrderStatus', orderId: reference });
    const d = res.data;
    if (d?.id) {
      return { ok: true, reference: d.id, status: d.status, paymentUrl: d.paymentUrl, depositAddress: null };
    }
    return { error: d?.error || 'Failed to fetch status' };
  },
};