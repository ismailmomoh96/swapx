import { Link, useLocation } from 'react-router-dom';
import { Zap, TrendingUp, History, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/lib/AuthContext';

const NAV_ITEMS = [
  { path: '/', label: 'Swap', icon: Zap },
  { path: '/us', label: 'Buy', icon: TrendingUp },
  { path: '/my-orders', label: 'Orders', icon: History },
];

export default function MobileNav() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { user } = useAuth();

  const isActive = (path) => location.pathname === path;

  return (
    <>
      {/* Mobile bottom nav */}
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="flex items-center justify-around">
          {NAV_ITEMS.map(({ path, label, icon: Icon }) => (
            <Link
              key={path}
              to={path}
              className={`flex-1 flex flex-col items-center justify-center py-3 text-xs font-medium transition-colors min-w-0 ${
                isActive(path)
                  ? 'text-primary border-t-2 border-primary'
                  : 'text-foreground/55 hover:text-foreground'
              }`}
            >
              <Icon className="w-5 h-5 mb-1 flex-shrink-0" />
              <span className="truncate">{label}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Add bottom padding to main content */}
      <div className="h-16 lg:hidden"></div>
    </>
  );
}