/**
 * TransFi provider — hosted-widget on/off-ramp.
 *
 * Flow: fetch supported assets → create order (get widget URL) → redirect to widget →
 *       webhook updates status → poll order status.
 *
 * No standalone quote endpoint — pricing is handled by the hosted widget.
 * Supports global fiat currencies and multiple payment methods (Card, Bank Transfer, UPI, Pix, SEPA, ACH).
 */
async function callTransfi(action, params = {}) {
  const res = await fetch('/.netlify/functions/transfi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, params }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || `TransFi ${action} failed`);
  return json.data ?? json;
}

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
    try {
      const d = await callTransfi('getSupportedCryptos');
      return d?.items || [];
    } catch {
      return [];
    }
  },

  async fetchSupportedFiats() {
    try {
      const d = await callTransfi('getSupportedFiats');
      return d?.items || [];
    } catch {
      return [];
    }
  },

  async fetchPaymentMethods(country) {
    try {
      const d = await callTransfi('getSupportedPaymentMethods', { country: country || null });
      return d?.items || [];
    } catch {
      return [];
    }
  },

  async initiateBuy(params) {
    try {
      const d = await callTransfi('createOrder', {
        walletAddress: params.walletAddress,
        fiatAmount: params.fiatAmount,
        fiatCurrency: params.fiatCurrency,
        cryptoCurrency: params.token,
        cryptoNetwork: params.network,
        paymentType: params.paymentType || 'card',
        country: params.country,
      });
      return d?.paymentUrl
        ? { ok: true, reference: d.orderId, paymentUrl: d.paymentUrl, orderId: d.orderId, status: 'PENDING' }
        : { error: d?.error || 'Failed to create order' };
    } catch (e) {
      return { error: e.message || 'Failed to create order' };
    }
  },

  async initiateSell(params) {
    // TransFi hosted widget handles both buy and sell directions.
    try {
      const d = await callTransfi('createOrder', {
        walletAddress: params.walletAddress,
        fiatAmount: params.fiatAmount,
        fiatCurrency: params.fiatCurrency,
        cryptoCurrency: params.token,
        cryptoNetwork: params.network,
        paymentType: params.paymentType || 'bank',
        country: params.country,
      });
      return d?.paymentUrl
        ? { ok: true, reference: d.orderId, paymentUrl: d.paymentUrl, orderId: d.orderId, status: 'PENDING' }
        : { error: d?.error || 'Failed to create order' };
    } catch (e) {
      return { error: e.message || 'Failed to create order' };
    }
  },

  async getBuyQuote(params) {
    try {
      const d = await callTransfi('getBuyQuote', {
        fiatCurrency: params.fiatCurrency,
        fiatAmount: params.fiatAmount,
        cryptoCurrency: params.cryptoCurrency,
        cryptoNetwork: params.cryptoNetwork,
        country: params.country,
        paymentMethod: params.paymentMethod,
      });
      return d || {};
    } catch {
      return {};
    }
  },

  async getSellQuote(params) {
    try {
      const d = await callTransfi('getSellQuote', {
        fiatCurrency: params.fiatCurrency,
        cryptoCurrency: params.cryptoCurrency,
        cryptoNetwork: params.cryptoNetwork,
        cryptoAmount: params.cryptoAmount,
        country: params.country,
        paymentMethod: params.paymentMethod,
      });
      return d || {};
    } catch {
      return {};
    }
  },

  async trackTransaction({ reference }) {
    try {
      const d = await callTransfi('getOrderStatus', { orderId: reference });
      if (d?.id) {
        return { ok: true, reference: d.id, status: d.status, paymentUrl: d.paymentUrl, depositAddress: null };
      }
      return { error: d?.error || 'Failed to fetch status' };
    } catch (e) {
      return { error: e.message || 'Failed to fetch status' };
    }
  },
};
