import { Loader2, BarChart3 } from 'lucide-react';

/**
 * Skeleton loader for cards
 */
export function CardSkeleton() {
  return (
    <div className="bg-secondary/40 border border-border rounded-xl p-4 animate-pulse">
      <div className="space-y-3">
        <div className="h-4 bg-muted rounded w-3/4"></div>
        <div className="h-3 bg-muted rounded w-1/2"></div>
        <div className="h-3 bg-muted rounded w-2/3"></div>
      </div>
    </div>
  );
}

/**
 * Skeleton loader for table
 */
export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="bg-secondary/40 border border-border rounded-lg p-3 animate-pulse">
          <div className="h-4 bg-muted rounded w-full"></div>
        </div>
      ))}
    </div>
  );
}

/**
 * Loading spinner with text
 */
export function LoadingSpinner({ message = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 gap-3">
      <Loader2 className="w-6 h-6 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

/**
 * Empty state
 */
export function EmptyState({ icon: Icon = BarChart3, title, description }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-3">
      <div className="w-12 h-12 rounded-full bg-secondary/60 flex items-center justify-center">
        <Icon className="w-6 h-6 text-muted-foreground" />
      </div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {description && <p className="text-xs text-muted-foreground text-center max-w-xs">{description}</p>}
    </div>
  );
}