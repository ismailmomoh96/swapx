import { useState, useEffect } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { transfiProvider } from '@/providers/transfi';
import { base44 } from '@/api/base44Client';
import CoinIcon from '@/components/us/CoinIcon';
import TransFiTransactionStatus from './TransFiTransactionStatus';

export default function TransFiSellTab({ initialAmount = '', initialFiat = '', initialCrypto = '', initialNetwork = '' }) {
  const [step, setStep] = useState(initialAmount ? 2 : 1);
  const [cryptos, setCryptos] = useState([]);
  const [fiats, setFiats] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [countries, setCountries] = useState([]);
  const [loadingConfig, setLoadingConfig] = useState(true);

  const [cryptoAmount, setCryptoAmount] = useState(initialAmount);
  const [fiatCurrency, setFiatCurrency] = useState(initialFiat || 'USD');
  const [cryptoSymbol, setCryptoSymbol] = useState(initialCrypto || 'USDT');
  const [cryptoNetwork, setCryptoNetwork] = useState(initialNetwork || 'ETH');
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
  const [country, setCountry] = useState('');

  const [wallet, setWallet] = useState('');
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [txn, setTxn] = useState(null);

  useEffect(() => {
    Promise.all([
      transfiProvider.fetchSupportedCryptos(),
      transfiProvider.fetchSupportedFiats(),
      transfiProvider.fetchPaymentMethods(),
      base44.functions.invoke('transfi', { action: 'getSupportedCountries' }).catch(() => ({ data: { items: [] } })),
    ]).then(([cs, fs, pms, countriesRes]) => {
      setCryptos(cs);
      setFiats(fs);
      setPaymentMethods(pms.filter(m => m.id !== 'CARD'));
      setCountries(countriesRes?.data?.items || []);
      if (cs.length > 0) {
        const match = cs.find(c => c.symbol === cryptoSymbol);
        if (!match) {
          setCryptoSymbol(cs[0].symbol);
          setCryptoNetwork(cs[0].networks?.[0] || '');
        } else if (!match.networks?.includes(cryptoNetwork)) {
          setCryptoNetwork(match.networks?.[0] || '');
        }
      }
      if (fs.length > 0 && !fs.find(f => f.code === fiatCurrency)) {
        setFiatCurrency(fs[0].code);
      }
    }).finally(() => setLoadingConfig(false));
  }, []);

  const selectedCrypto = cryptos.find(c => c.symbol === cryptoSymbol) || {};
  const selectedFiat = fiats.find(f => f.code === fiatCurrency) || {};
  const fiatSymbol = selectedFiat.symbol || '$';

  const handleContinue = () => {
    if (!cryptoAmount || parseFloat(cryptoAmount) <= 0) return setError('Enter a valid amount');
    if (!cryptoSymbol) return setError('Select a cryptocurrency');
    setError(''); setStep(2);
  };

  const handleCreate = async () => {
    if (!wallet.trim()) return setError('Wallet address required');
    if (!email.trim()) return setError('Email required');
    setError(''); setCreating(true);
    try {
      const result = await transfiProvider.initiateSell({
        country, fiatCurrency, token: cryptoSymbol, network: cryptoNetwork,
        fiatAmount: cryptoAmount, walletAddress: wallet,
        paymentType: 'bank',
        email: email.trim(), firstName: firstName.trim(), lastName: lastName.trim(),
      });
      if (result.error) return setError(result.error);
      setTxn(result); setStep(3);
    } catch (e) { setError(e.message || 'Something went wrong'); }
    finally { setCreating(false); }
  };

  const reset = () => { setStep(1); setTxn(null); setCryptoAmount(''); setWallet(''); setError(''); };

  if (step === 3 && txn) {
    return (
      <div className="space-y-4">
        <TransFiTransactionStatus reference={txn.reference} side="sell" initialData={txn} />
        <Button variant="outline" onClick={reset} className="w-full">New Transaction</Button>
      </div>
    );
  }

  if (step === 2) {
    return (
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
        <div className="bg-secondary/40 rounded-2xl p-3 sm:p-4 border border-border flex items-center justify-between gap-2">
          <div className="text-center flex flex-col items-center gap-1 min-w-0 flex-1">
            <CoinIcon legacyTicker={cryptoSymbol.toLowerCase()} ticker={cryptoSymbol.toLowerCase()} size={24} />
            <p className="text-base sm:text-xl font-space font-bold text-foreground truncate w-full">{cryptoAmount}</p>
            <p className="text-xs sm:text-sm text-muted-foreground">{cryptoSymbol} · {cryptoNetwork}</p>
          </div>
          <ArrowRight className="w-4 h-4 text-accent flex-shrink-0" />
          <div className="text-center flex flex-col items-center gap-1 min-w-0 flex-1">
            <span className="text-lg sm:text-xl font-space font-semibold text-muted-foreground/60">{fiatSymbol}</span>
            <p className="text-base sm:text-xl font-space font-bold text-accent truncate w-full">—</p>
            <p className="text-xs sm:text-sm text-muted-foreground">{fiatCurrency}</p>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Your {cryptoSymbol} Wallet Address *</label>
          <input value={wallet} onChange={e => setWallet(e.target.value)} placeholder={`${cryptoSymbol} address (${cryptoNetwork})`}
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground" />
        </div>
        {countries.length > 0 && (
          <div>
            <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Country</label>
            <select value={country} onChange={e => setCountry(e.target.value)}
              className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground">
              <option value="">Select country</option>
              {countries.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">First Name</label>
            <input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="John"
              className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground" />
          </div>
          <div>
            <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Last Name</label>
            <input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Doe"
              className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground" />
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-foreground/75 mb-1.5 block">Email *</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@email.com"
            className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground" />
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex gap-3">
          <Button variant="outline" onClick={() => setStep(1)} className="flex-1 h-11">Back</Button>
          <Button onClick={handleCreate} disabled={creating || !wallet || !email} className="flex-1 h-11 font-semibold bg-accent hover:bg-accent/90 text-white">
            {creating && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            {creating ? 'Creating…' : 'Continue to Payout'}
          </Button>
        </div>
      </motion.div>
    );
  }

  if (loadingConfig) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 text-accent animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="bg-secondary/40 rounded-2xl p-4 border border-border focus-within:border-primary/40 transition-colors">
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Send</p>
        <div className="flex items-center gap-2 min-w-0">
          <CoinIcon legacyTicker={cryptoSymbol.toLowerCase()} ticker={cryptoSymbol.toLowerCase()} size={24} />
          <input type="number" value={cryptoAmount} onChange={e => setCryptoAmount(e.target.value)} placeholder="0.00" step="any"
            className="flex-1 min-w-0 bg-transparent text-2xl font-space font-semibold outline-none text-foreground placeholder:text-muted-foreground/40 text-right" />
          <select value={cryptoSymbol} onChange={e => {
            const c = cryptos.find(x => x.symbol === e.target.value);
            setCryptoSymbol(e.target.value);
            if (c?.networks?.length) setCryptoNetwork(c.networks[0]);
          }} className="bg-secondary border border-border rounded-lg px-2 py-1 text-xs font-bold text-muted-foreground outline-none">
            {cryptos.map(c => <option key={c.symbol} value={c.symbol}>{c.symbol}</option>)}
          </select>
        </div>
        {selectedCrypto.networks?.length > 1 && (
          <div className="flex items-center gap-2 mt-2">
            <span className="text-[10px] text-muted-foreground">Network:</span>
            <select value={cryptoNetwork} onChange={e => setCryptoNetwork(e.target.value)}
              className="bg-secondary border border-border rounded-lg px-2 py-1 text-xs text-muted-foreground outline-none">
              {selectedCrypto.networks.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        )}
      </div>

      <div className="relative h-10" style={{ overflow: 'visible', zIndex: 10 }}>
        <div className="absolute left-0 top-1/2 -translate-y-1/2" style={{ zIndex: 11 }}>
          <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-secondary/60 border border-border">
            <span className="w-1.5 h-1.5 rounded-full bg-accent" />
            <span className="text-[10px] sm:text-xs font-medium text-foreground">TransFi</span>
          </div>
        </div>
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-xl bg-secondary border border-border flex items-center justify-center">
          <ArrowRight className="w-4 h-4 text-accent" />
        </div>
      </div>

      <div className="bg-secondary/40 rounded-2xl p-4 border border-border">
        <p className="text-xs font-semibold text-foreground/65 mb-1.5">You Receive</p>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xl sm:text-2xl font-space font-semibold text-muted-foreground/60 flex-shrink-0">{fiatSymbol}</span>
          <p className="flex-1 min-w-0 text-2xl font-space font-semibold text-muted-foreground/40">—</p>
          <select value={fiatCurrency} onChange={e => setFiatCurrency(e.target.value)}
            className="bg-secondary border border-border rounded-lg px-2 py-1 text-xs font-bold text-muted-foreground outline-none">
            {fiats.map(f => <option key={f.code} value={f.code}>{f.code}</option>)}
          </select>
        </div>
      </div>

      {paymentMethods.length > 0 && (
        <div>
          <label className="text-xs font-semibold text-foreground/65 mb-1.5 block">Payout Method</label>
          <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}
            className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary/50 transition-colors text-foreground">
            {paymentMethods.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
      )}

      <p className="text-xs text-muted-foreground/80 text-center">Rate determined at checkout · Powered by TransFi</p>
      {error && <p className="text-sm text-destructive text-center">{error}</p>}

      <Button onClick={handleContinue} disabled={!cryptoAmount} className="w-full h-12 text-base font-semibold bg-accent hover:bg-accent/90 text-white">
        Continue <ArrowRight className="ml-2 w-4 h-4" />
      </Button>

      <p className="text-center text-[10px] text-muted-foreground">Powered by TransFi</p>
    </div>
  );
}