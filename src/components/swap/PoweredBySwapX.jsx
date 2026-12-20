import { Zap } from 'lucide-react';

export default function PoweredBySwapX() {
  return (
    <div className="flex items-center justify-center pt-1 select-none">
      <div className="flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5">
        <span className="flex h-4 w-4 items-center justify-center rounded-md bg-primary/15">
          <Zap className="h-2.5 w-2.5 text-primary" fill="currentColor" />
        </span>
        <span className="text-xs leading-none text-muted-foreground">
          Powered by{' '}
          <span className="font-space text-sm font-bold tracking-tight text-primary">
            SwapX
          </span>
        </span>
      </div>
    </div>
  );
}