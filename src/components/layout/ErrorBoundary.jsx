import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

/**
 * Global error toast listener for better error handling.
 * NOTE: Despite the name, this is not a React Error Boundary
 * (it does not catch render errors) — it listens for window
 * `error` / `unhandledrejection` events and shows toasts.
 */
export default function ErrorBoundary({ children }) {
  const [errors, setErrors] = useState([]);

  useEffect(() => {
    const handleError = (event) => {
      const error = event.error || event.message;
      console.error('[ErrorBoundary] Caught error:', error);

      const id = Date.now() + Math.random();
      setErrors(prev => [...prev, {
        id,
        message: error?.message || String(error),
        timestamp: new Date(),
      }]);

      // Auto-remove error after 8 seconds
      setTimeout(() => {
        setErrors(prev => prev.filter(e => e.id !== id));
      }, 8000);
    };

    const handleUnhandledRejection = (event) => {
      console.error('[ErrorBoundary] Unhandled rejection:', event.reason);

      const id = Date.now() + Math.random();
      setErrors(prev => [...prev, {
        id,
        message: event.reason?.message || String(event.reason),
        timestamp: new Date(),
      }]);

      setTimeout(() => {
        setErrors(prev => prev.filter(e => e.id !== id));
      }, 8000);
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);

  const removeError = (id) => {
    setErrors(prev => prev.filter(e => e.id !== id));
  };

  return (
    <>
      {children}

      {/* Error notifications */}
      <div className="fixed bottom-4 right-4 z-40 space-y-2 max-w-sm">
        {errors.map(error => (
          <div
            key={error.id}
            className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 flex items-start gap-2 animate-in fade-in slide-in-from-right-4"
          >
            <AlertTriangle className="w-4 h-4 text-destructive flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-xs text-destructive font-semibold">Error</p>
              <p className="text-xs text-destructive/80 break-words">{error.message}</p>
            </div>
            <button
              onClick={() => removeError(error.id)}
              className="flex-shrink-0 text-destructive/60 hover:text-destructive transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
