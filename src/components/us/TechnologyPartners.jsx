import { Building2 } from 'lucide-react';

// Technology & liquidity partners shown as compact, scannable cards.
// Logo = clean monogram badge (no external assets to break); name + HQ only.
const PARTNERS = [
  { name: 'Quidax',    hq: 'Lagos, Nigeria',     flag: '🇳🇬', mono: 'Q', accent: 'text-emerald-400', ring: 'group-hover:border-emerald-400/40' },
  { name: 'ChangeNOW', hq: 'Mahé, Seychelles',   flag: '🇸🇨', mono: 'CN', accent: 'text-sky-400',     ring: 'group-hover:border-sky-400/40' },
  { name: 'FixedFloat', hq: 'Kutaisi, Georgia',  flag: '🇬🇪', mono: 'FF', accent: 'text-violet-400',  ring: 'group-hover:border-violet-400/40' },
  { name: 'TransFi',   hq: 'Tampa, Florida, USA', flag: '🇺🇸', mono: 'TF', accent: 'text-amber-400',   ring: 'group-hover:border-amber-400/40' },
];

export default function TechnologyPartners() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6">
      <div className="border-t border-border" />
      <div className="py-8 sm:py-10">
        <div className="flex items-center gap-2 mb-5">
          <Building2 className="w-3.5 h-3.5 text-primary/60 flex-shrink-0" />
          <h4 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
            Technology &amp; Liquidity Partners
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {PARTNERS.map((p) => (
            <div
              key={p.name}
              className={`group flex items-center gap-3 px-4 py-3 rounded-xl border border-border bg-secondary/30 hover:bg-secondary/60 hover:-translate-y-0.5 transition-all duration-200 ${p.ring}`}
            >
              <div className={`flex-shrink-0 w-9 h-9 rounded-lg bg-secondary border border-border flex items-center justify-center font-space font-bold text-sm ${p.accent}`}>
                {p.mono}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground leading-tight truncate">{p.name}</p>
                <p className="text-xs text-muted-foreground leading-tight truncate mt-0.5">
                  <span className="mr-1">{p.flag}</span>{p.hq}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}