import { useState, useEffect, useRef } from 'react';

export default function QRToggle({ address, amount, size = 140 }) {
  const [mode, setMode] = useState('amount');
  // Track loaded state per mode so switching doesn't re-show skeleton
  const [loadedModes, setLoadedModes] = useState({});
  const cachedUrls = useRef({});

  const getUrl = (m) => {
    if (cachedUrls.current[m]) return cachedUrls.current[m];
    const value = m === 'amount' ? `${address}?amount=${amount}` : address;
    const url = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(value)}&bgcolor=1a1b3a&color=00d4ff&margin=10`;
    cachedUrls.current[m] = url;
    return url;
  };

  // Pre-fetch both modes after first render so switching is instant
  useEffect(() => {
    if (!address) return;
    // Preload address-only QR in background
    const img = new Image();
    img.src = getUrl('address');
  }, [address, amount]);

  const qrUrl = getUrl(mode);

  return (
    <div className="flex flex-col items-center gap-2">
      {/* Toggle */}
      <div className="flex items-center bg-secondary rounded-lg p-1 gap-1 text-xs">
        <button
          onClick={() => setMode('amount')}
          className={`px-3 py-1.5 rounded-md font-medium transition-colors ${mode === 'amount' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
        >
          QR with amount
        </button>
        <button
          onClick={() => setMode('address')}
          className={`px-3 py-1.5 rounded-md font-medium transition-colors ${mode === 'address' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
        >
          Address only
        </button>
      </div>

      {/* QR Image with skeleton */}
      <div className="flex items-center justify-center p-3 bg-secondary rounded-xl border border-border w-full relative" style={{ minHeight: '9rem' }}>
        {!loadedModes[mode] && (
          <div className="absolute inset-3 rounded-lg bg-muted animate-pulse" />
        )}
        <img
          src={qrUrl}
          alt="QR Code"
          className={`w-32 h-32 rounded-lg transition-opacity duration-300 ${loadedModes[mode] ? 'opacity-100' : 'opacity-0'}`}
          onLoad={() => setLoadedModes(p => ({ ...p, [mode]: true }))}
          onError={() => setLoadedModes(p => ({ ...p, [mode]: true }))}
        />
      </div>

      <p className="text-[11px] text-muted-foreground/60">
        {mode === 'amount' ? 'Scan with amount' : 'Scan for address only'}
      </p>
    </div>
  );
}