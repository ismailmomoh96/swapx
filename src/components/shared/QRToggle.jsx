import { useState } from 'react';

export default function QRToggle({ address, amount, size = 140 }) {
  const [mode, setMode] = useState('amount'); // 'amount' | 'address'

  const qrValue = mode === 'amount'
    ? `${address}?amount=${amount}`
    : address;

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(qrValue)}&bgcolor=1a1b3a&color=00d4ff&margin=10`;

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

      {/* QR Image */}
      <div className="flex items-center justify-center p-3 bg-secondary rounded-xl border border-border w-full">
        <img src={qrUrl} alt="QR Code" className="w-32 h-32 rounded-lg" />
      </div>

      <p className="text-[11px] text-muted-foreground/60">
        {mode === 'amount' ? 'Scan with amount' : 'Scan for address only'}
      </p>
    </div>
  );
}