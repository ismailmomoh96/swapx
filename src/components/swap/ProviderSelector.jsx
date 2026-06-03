export default function ProviderSelector({ provider, setProvider, isUS }) {
  const ffDisabled = isUS === true;

  return (
    <div className="flex-1">
      <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide mb-1">Provider</p>
      <div className="relative">
        <select
          value={provider}
          onChange={e => setProvider(e.target.value)}
          className="w-full bg-secondary/60 border border-border rounded-xl px-3 py-2 text-sm font-semibold text-foreground outline-none appearance-none cursor-pointer hover:border-primary/40 transition-colors pr-8"
        >
          <option value="changenow">ChangeNOW</option>
          <option value="fixedfloat" disabled={ffDisabled}>
            {ffDisabled ? 'FixedFloat (Unavailable in US)' : 'FixedFloat'}
          </option>
        </select>
        <svg className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>
    </div>
  );
}