import { base44 } from '@/api/base44Client';

/**
 * Quidax Ramp provider — inline on/off-ramp API.
 *
 * Flow: live quote → initiate transaction → poll status.
 * Countries: NG, GH  ·  Tokens: USDT, USDC
 */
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
    const res = await base44.functions.invoke('quidaxRamp', {
      action: 'buy-quote', currency, token, fiatAmount: amount, network,
    });
    return res.data?.data?.to_amount ? res.data.data : null;
  },

  async fetchSellQuote({ token, currency, amount, network }) {
    const res = await base44.functions.invoke('quidaxRamp', {
      action: 'sell-quote', token, currency, tokenAmount: amount, network,
    });
    return res.data?.data?.to_amount ? res.data.data : null;
  },

  async fetchBanks({ country }) {
    const res = await base44.functions.invoke('quidaxRamp', { action: 'banks', country });
    return res.data?.data || [];
  },

  async initiateBuy(params) {
    const res = await base44.functions.invoke('quidaxRamp', {
      action: 'initiate-buy',
      country: params.country,
      fiatCurrency: params.fiatCurrency,
      cryptoCurrency: params.token,
      network: params.network,
      fiatAmount: parseFloat(params.fiatAmount),
      walletAddress: params.walletAddress.trim(),
      customer: { email: params.email, first_name: params.firstName, last_name: params.lastName },
    });
    const d = res.data;
    return d?.ok ? d : { error: d?.error || 'Failed to create transaction' };
  },

  async initiateSell(params) {
    const res = await base44.functions.invoke('quidaxRamp', {
      action: 'initiate-sell',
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
    const d = res.data;
    return d?.ok ? d : { error: d?.error || 'Failed to create transaction' };
  },

  async trackTransaction({ reference, side }) {
    const action = side === 'buy' ? 'track-on-ramp' : 'track-off-ramp';
    const res = await base44.functions.invoke('quidaxRamp', { action, reference });
    const d = res.data;
    return d?.ok ? d : { error: d?.error || 'Failed to fetch status' };
  },
};