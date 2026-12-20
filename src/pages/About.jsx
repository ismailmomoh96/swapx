import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, ThumbsUp, ShieldCheck, Timer } from 'lucide-react';
import CoinIcon from '@/components/us/CoinIcon';
import { detectUserCountry } from '@/lib/countryDetection';

const COINS = [
  ['BTC','Bitcoin'],['ETH','Ethereum'],['USDT','Tether'],['USDC','USD Coin'],
  ['SOL','Solana'],['BNB','BNB'],['XRP','XRP'],['ADA','Cardano'],
  ['DOGE','Dogecoin'],['TRX','Tron'],['TON','Toncoin'],['MATIC','Polygon'],
  ['LTC','Litecoin'],['BCH','Bitcoin Cash'],['XMR','Monero'],['XLM','Stellar'],
  ['VET','VeChain'],['SUI','Sui'],['SHIB','Shiba Inu'],['AVAX','Avalanche'],
  ['LINK','Chainlink'],['DOT','Polkadot'],['NEAR','Near Protocol'],['APT','Aptos'],
  ['ARB','Arbitrum'],['OP','Optimism'],['UNI','Uniswap'],['ATOM','Cosmos'],
  ['FIL','Filecoin'],['HBAR','Hedera'],['INJ','Injective'],['PEPE','Pepe'],
  ['KAS','Kaspa'],['RNDR','Render'],['STX','Stacks'],['ICP','Internet Computer'],
];

const ADVANTAGES = [
  { Icon: ThumbsUp, text: 'The maximum ease of making an exchange and the ability to choose a strategy will allow you to make a profitable exchange' },
  { Icon: ShieldCheck, text: 'We provide a secure exchange. You do not risk anything and you can immediately see the size of the commission' },
  { Icon: Timer, text: 'You can make automatic exchange with maximum speed on any devices' },
];

export default function About() {
  const [showFiat, setShowFiat] = useState(false);
  useEffect(() => {
    detectUserCountry().then((c) => setShowFiat(c === 'NG' || c === 'GH'));
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground overflow-hidden">
      <section className="max-w-6xl mx-auto px-5 pt-16 pb-24">
        <h1 className="text-5xl md:text-7xl font-space font-extrabold">About us</h1>
        <div className="flex gap-6 md:gap-10 mt-14 max-w-4xl">
          <div className="shrink-0 w-12 h-12 rounded-2xl bg-primary/15 flex items-center justify-center">
            <ArrowLeftRight className="w-7 h-7 text-primary" />
          </div>
          <p className="text-lg md:text-2xl leading-relaxed text-muted-foreground">
            Cryptocurrencies open new opportunities for achieving financial
            freedom. The bigger the user base, the greater the competitive
            advantages that emerging distributed ledger technologies
            provide. SwapX gives you the tools to make full use of your
            digital assets through an easy and accessible exchange platform.
            {showFiat && ' In Nigeria and Ghana, you can also buy and sell with NGN and GHS.'}
          </p>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-5 pb-24">
        <h2 className="text-4xl md:text-6xl font-space font-extrabold mb-10">Advantages</h2>
        <div className="grid md:grid-cols-3 gap-5">
          {ADVANTAGES.map(({ Icon, text }) => (
            <div key={text} className="rounded-2xl p-6 min-h- bg-gradient-to-b from-secondary to-primary/40 border border-border">
              <div className="w-11 h-11 rounded-full bg-primary flex items-center justify-center mb-5">
                <Icon className="w-6 h-6 text-primary-foreground" />
              </div>
              <p className="leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="px-5 pb-24 flex justify-center">
        <div className="relative w-full max-w-3xl aspect-square rounded-full bg-secondary/60 border border-border flex flex-col items-center justify-center text-center px-8 md:px-20">
          <span className="absolute top-[12%] left-[30%] text-primary">✦</span>
          <span className="absolute top-[20%] right-[22%] text-primary">✦</span>
          <span className="absolute bottom-[22%] left-[18%] text-primary">✦</span>
          <span className="absolute bottom-[16%] right-[30%] text-primary">✦</span>
          <div className="w-20 h-20 rounded-full bg-primary/15 border border-primary/40 flex items-center justify-center mb-6">
            <ArrowLeftRight className="w-10 h-10 text-primary" />
          </div>
          <h2 className="text-4xl md:text-6xl font-space font-extrabold">Mission</h2>
          <p className="text-base md:text-2xl leading-relaxed text-muted-foreground mt-6">
            We are long-term players with a vision and want to
            become your reliable and trusted partners in the world of
            digital assets. Our mission is to simplify the process of
            exchange through practical and scalable solutions that
            make the crypto economy work for you.
          </p>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-5 pb-24">
        <h2 className="text-3xl md:text-5xl font-space font-extrabold">Supported currencies</h2>
        <p className="text-muted-foreground mt-3">488+ assets across major networks, including:</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 mt-8">
          {COINS.map(([ticker, name]) => (
            <div key={ticker} className="bg-secondary/60 border border-border rounded-2xl p-5 flex flex-col items-center text-center gap-3">
              <CoinIcon ticker={ticker.toLowerCase()} legacyTicker={ticker.toLowerCase()} size={44} />
              <div className="text-sm font-semibold">{name}</div>
              <div className="text-xs text-muted-foreground">{ticker}</div>
            </div>
          ))}
        </div>
        <div className="text-center mt-12">
          <Link to="/" className="inline-block bg-[#0b2b3a] text-cyan-300 font-bold px-8 py-3 rounded-xl transition-all hover:bg-cyan-400 hover:text-black hover:shadow-[0_0_0_2px_#fff,0_0_24px_rgba(34,211,238,0.9)] active:bg-cyan-400 active:text-black">Start Swapping</Link>
        </div>
      </section>
    </div>
  );
}