/**
 * Quidax Ramp provider — inline on/off-ramp API.
 *
 * Flow: live quote → initiate transaction → poll status.
 * Countries: NG, GH  ·  Tokens: USDT, USDC
 */
async function callQuidaxRamp(action, params = {}) {
  const res = await fetch('/.netlify/functions/quidaxRamp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, params }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || `QuidaxRamp ${action} failed`);
  return json.data ?? json;
}

export const quidaxProvider = {
  id: 'quidax',
  label: 'Quidax Ramp',
  functionName: 'quidaxRamp',

  features: {
    liveQuote: true,
    bankSelection: true,
    hostedWidget: false,
    paymentMethods: false,
  },

  countries: [
    { code: 'NG', name: 'Nigeria', currency: 'ngn', flag: '🇳🇬' },
    { code: 'GH', name: 'Ghana', currency: 'ghs', flag: '🇬🇭' },
  ],

  stablecoins: [
    { code: 'usdt', name: 'Tether', symbol: 'USDT', networks: ['bep20', 'erc20', 'solana', 'trc20', 'celo'] },
    { code: 'usdc', name: 'USD Coin', symbol: 'USDC', networks: ['bep20', 'erc20', 'solana', 'trc20'] },
  ],

  async fetchBuyQuote({ currency, token, amount, network }) {
    try {
      const d = await callQuidaxRamp('buy-quote', { currency, token, fiatAmount: amount, network });
      const inner = d?.data ?? d;
      return inner?.to_amount ? inner : null;
    } catch {
      return null;
    }
  },

  async fetchSellQuote({ token, currency, amount, network }) {
    try {
      const d = await callQuidaxRamp('sell-quote', { token, currency, tokenAmount: amount, network });
      const inner = d?.data ?? d;
      return inner?.to_amount ? inner : null;
    } catch {
      return null;
    }
  },

  async fetchBanks({ country }) {
    try {
      const d = await callQuidaxRamp('banks', { country });
      return d?.data || d || [];
    } catch {
      return [];
    }
  },

  async initiateBuy(params) {
    try {
      const d = await callQuidaxRamp('initiate-buy', {
        country: params.country,
        fiatCurrency: params.fiatCurrency,
        cryptoCurrency: params.token,
        network: params.network,
        fiatAmount: parseFloat(params.fiatAmount),
        walletAddress: params.walletAddress.trim(),
        customer: { email: params.email, first_name: params.firstName, last_name: params.lastName },
      });
      return d?.ok ? d : { error: d?.error || 'Failed to create transaction' };
    } catch (e) {
      return { error: e.message || 'Failed to create transaction' };
    }
  },

  async initiateSell(params) {
    try {
      const d = await callQuidaxRamp('initiate-sell', {
        country: params.country,
        fiatCurrency: params.fiatCurrency,
        cryptoCurrency: params.token,
        network: params.network,
        cryptoAmount: parseFloat(params.cryptoAmount),
        bankCode: params.bankCode,
        accountNumber: params.accountNumber.trim(),
        bankName: params.bankName,
        customer: { email: params.email, first_name: params.firstName, last_name: params.lastName },
      });
      return d?.ok ? d : { error: d?.error || 'Failed to create transaction' };
    } catch (e) {
      return { error: e.message || 'Failed to create transaction' };
    }
  },

  async trackTransaction({ reference, side }) {
    try {
      const action = side === 'buy' ? 'track-on-ramp' : 'track-off-ramp';
      const d = await callQuidaxRamp(action, { reference });
      return d?.ok ? d : { error: d?.error || 'Failed to fetch status' };
    } catch (e) {
      return { error: e.message || 'Failed to fetch status' };
    }
  },
};
