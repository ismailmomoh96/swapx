/**
 * Responsive container for consistent spacing across pages
 */
export function PageContainer({ children, className = '' }) {
  return (
    <div className={`w-full bg-background ${className}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {children}
      </div>
    </div>
  );
}

/**
 * Responsive grid for cards
 */
export function ResponsiveGrid({ children, cols = 2 }) {
  const colClass = {
    1: 'grid-cols-1',
    2: 'sm:grid-cols-2',
    3: 'sm:grid-cols-2 lg:grid-cols-3',
    4: 'sm:grid-cols-2 lg:grid-cols-4',
  }[cols] || 'grid-cols-1';

  return (
    <div className={`grid gap-4 grid-cols-1 ${colClass}`}>
      {children}
    </div>
  );
}