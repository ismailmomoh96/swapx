export default function ProviderSelector({ provider, setProvider, isUS }) {
  const ffDisabled = isUS === true;

  return (
    <div className="flex gap-1 bg-secondary/60 rounded-xl p-1 border border-border w-full">
      <button
        onClick={() => setProvider('changenow')}
        className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all ${
          provider === 'changenow'
            ? 'bg-card text-foreground shadow-sm border border-border'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        ChangeNOW
      </button>
      <button
        onClick={() => !ffDisabled && setProvider('fixedfloat')}
        disabled={ffDisabled}
        className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all ${
          provider === 'fixedfloat'
            ? 'bg-card text-foreground shadow-sm border border-border'
            : ffDisabled
            ? 'text-muted-foreground/40 cursor-not-allowed'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        {ffDisabled ? 'FixedFloat (Unavailable in US)' : 'FixedFloat'}
      </button>
    </div>
  );
}