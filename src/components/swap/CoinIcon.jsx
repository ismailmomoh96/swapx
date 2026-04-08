import { Coins } from 'lucide-react';
import { useState } from 'react';

export default function CoinIcon({ currency, size = 18 }) {
  const [err, setErr] = useState(false);
  const src = `https://ff.io/img/coins/${currency?.toLowerCase()}.svg`;

  if (!currency || err) {
    return <Coins style={{ width: size, height: size }} className="text-muted-foreground flex-shrink-0" />;
  }

  return (
    <img
      src={src}
      alt={currency}
      style={{ width: size, height: size }}
      className="rounded-full flex-shrink-0"
      onError={() => setErr(true)}
    />
  );
}