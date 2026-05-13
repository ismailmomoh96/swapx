// Provider badge with color-coded styling
const PROVIDER_META = {
  changenow:  { label: 'ChangeNOW',  className: 'bg-cyan-400/10 text-cyan-400 border-cyan-400/20' },
  fixedfloat: { label: 'FixedFloat', className: 'bg-orange-400/10 text-orange-400 border-orange-400/20' },
  transfi:    { label: 'TransFi',    className: 'bg-blue-400/10 text-blue-400 border-blue-400/20' },
  quidax:     { label: 'Quidax',     className: 'bg-green-400/10 text-green-400 border-green-400/20' },
};

export default function ProviderBadge({ provider, size = 'sm' }) {
  const meta = PROVIDER_META[provider] || { label: provider || 'Unknown', className: 'bg-secondary text-muted-foreground border-border' };
  const textSize = size === 'xs' ? 'text-[10px]' : 'text-xs';
  return (
    <span className={`${textSize} font-semibold px-2 py-0.5 rounded-full border ${meta.className} whitespace-nowrap`}>
      {meta.label}
    </span>
  );
}