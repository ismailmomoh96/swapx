import { useState } from 'react';
import { motion } from 'framer-motion';
import USBuyTab from './USBuyTab';
import USSellTab from './USSellTab';
import RampBuyTab from '@/components/ramp/RampBuyTab';
import RampSellTab from '@/components/ramp/RampSellTab';
import { trackBuyCrypto, trackSellCrypto } from '@/lib/redditTracking';

/**
 * Multi-step Buy/Sell wizard that stays on the homepage.
 *
 * Step 1 ("entry"):  USBuyTab / USSellTab — amount entry + live quote
 * Step 2-3 ("flow"): RampBuyTab / RampSellTab — details entry + transaction status
 *
 * All collected data (amount, currency, coin, quote, provider) is preserved
 * across steps.  The URL never changes — no navigation to /quidax-ramp.
 *
 * Future provider support: when entryData.provider !== 'quidax', render the
 * corresponding provider's flow component instead of RampBuyTab/RampSellTab.
 */
export default function RampWizard({ side, initialProvider = null }) {
  const [wizardStep, setWizardStep] = useState('entry');
  const [entryData, setEntryData] = useState(null);

  const handleContinue = (data) => {
    setEntryData(data);
    setWizardStep('flow');
    // Reddit Ads: BuyCrypto / SellCrypto when a user initiates a fiat ramp transaction.
    if (isBuy) trackBuyCrypto(); else trackSellCrypto();
  };

  const handleBack = () => {
    setWizardStep('entry');
    setEntryData(null);
  };

  const isBuy = side === 'buy';

  const flowProps = {
    initialAmount: entryData?.amount,
    initialCoin: entryData?.coin,
    initialCurrency: entryData?.currency,
    initialQuote: entryData?.quote,
    autoAdvance: true,
    onBack: handleBack,
  };

  return (
    <motion.div
      key={wizardStep}
      initial={{ opacity: 0, x: wizardStep === 'entry' ? -20 : 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2 }}
    >
      {wizardStep === 'entry'
        ? (isBuy
            ? <USBuyTab onContinue={handleContinue} initialProvider={initialProvider} />
            : <USSellTab onContinue={handleContinue} initialProvider={initialProvider} />)
        : (isBuy
            ? <RampBuyTab {...flowProps} />
            : <RampSellTab {...flowProps} />)}
    </motion.div>
  );
}