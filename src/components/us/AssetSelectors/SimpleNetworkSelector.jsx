import { AlertCircle } from 'lucide-react';
import { getAssetNetworks } from '@/config/cryptoConfig';
import { useEffect } from 'react';

export default function SimpleNetworkSelector({
  value,
  onChange,
  asset,
  label = 'Blockchain Network',
}) {
  const networks = getAssetNetworks(asset);

  // Auto-select first network if current value is not in list
  useEffect(() => {
    if (networks.length > 0 && !networks.find(n => n.id === value)) {
      onChange(networks[0].id);
    }
  }, [asset, value, networks, onChange]);

  if (!networks || networks.length === 0) {
    return (
      <div className="bg-yellow-400/10 border border-yellow-400/30 rounded-lg p-3 flex items-start gap-2">
        <AlertCircle className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-xs text-yellow-400 font-semibold">No Networks Available</p>
          <p className="text-xs text-yellow-400/80 mt-0.5">Networks unavailable for {asset}</p>
        </div>
      </div>
    );
  }

  if (networks.length === 1) {
    const network = networks[0];
    return (
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{label}</label>
        <div className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm text-foreground">
          <p className="font-medium">{network.name}</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{label}</label>
      <div className="grid gap-2">
        {networks.map(network => (
          <button
            key={network.id}
            onClick={() => onChange(network.id)}
            className={`px-4 py-2.5 rounded-lg border text-xs font-medium transition-all text-left ${
              value === network.id
                ? 'bg-primary border-primary text-primary-foreground'
                : 'bg-secondary border-border hover:border-primary/50 text-foreground'
            }`}
          >
            <p className="font-semibold">{network.name}</p>
            <p className="text-[10px] opacity-75 mt-0.5">{network.symbol}</p>
          </button>
        ))}
      </div>
    </div>
  );
}