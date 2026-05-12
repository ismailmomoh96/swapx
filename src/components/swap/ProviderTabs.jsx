// Provider tab switcher — sits above the swap widget
export default function ProviderTabs({ active, onChange }) {
  const providers = [
    { id: 'fixedfloat', label: 'FixedFloat' },
    { id: 'changenow', label: 'ChangeNOW' },
  ];

  return (
    <div className="flex gap-1 mb-5 bg-secondary/60 rounded-2xl p-1 border border-border">
      {providers.map(({ id, label }) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          className={`flex-1 py-2.5 px-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
            active === id
              ? 'bg-card text-foreground shadow-sm border border-border'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}