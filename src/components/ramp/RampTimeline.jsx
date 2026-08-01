import { CheckCircle2, Loader2 } from 'lucide-react';

/**
 * RampTimeline — a vertical, animated progress timeline.
 * Stages light up top-to-bottom with a smooth fill on the connectors.
 *
 * Props:
 *   stages       [{ key, label }]
 *   activeIndex  index of the currently-active stage (use stages.length for "all done")
 *   isTerminal   true once the flow reached a terminal state (completed/failed/expired)
 *   failed       true for failed/expired terminal states (prevents the "all green" look)
 */
export default function RampTimeline({ stages, activeIndex, isTerminal, failed = false }) {
  const total = stages.length;
  const allDone = isTerminal && !failed;

  return (
    <div className="relative">
      {stages.map((s, i) => {
        const done = allDone || i < activeIndex;
        const active = !isTerminal && i === activeIndex;
        const isLast = i === total - 1;

        return (
          <div key={s.key} className="flex gap-3">
            {/* Node + connector column */}
            <div className="flex flex-col items-center self-stretch">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 border-2 transition-all duration-500
                  ${done
                    ? 'bg-green-400/15 border-green-400/50 text-green-400'
                    : active
                      ? 'bg-primary/15 border-primary/60 text-primary pulse-glow'
                      : 'bg-secondary border-border text-muted-foreground'}`}
              >
                {done
                  ? <CheckCircle2 className="w-4 h-4" />
                  : active
                    ? <Loader2 className="w-4 h-4 animate-spin" />
                    : <span className="text-[10px] font-bold">{i + 1}</span>}
              </div>

              {!isLast && (
                <div className="w-0.5 flex-1 my-1 rounded-full bg-border relative overflow-hidden">
                  <div
                    className={`absolute inset-x-0 top-0 transition-all duration-700 ease-out ${
                      done ? 'h-full bg-green-400/50' : 'h-0'
                    }`}
                  />
                </div>
              )}
            </div>

            {/* Label */}
            <div className={`pt-1.5 ${isLast ? 'pb-0' : 'pb-5'}`}>
              <p
                className={`text-sm font-medium leading-tight ${
                  done || active ? 'text-foreground' : 'text-muted-foreground'
                }`}
              >
                {s.label}
              </p>
              {active && <p className="text-[11px] text-primary/80 mt-0.5">In progress…</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}