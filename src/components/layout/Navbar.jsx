import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Zap, Menu, X, Sun, Moon, BarChart3, LogIn, LogOut, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/lib/AuthContext';
import { base44 } from '@/api/base44Client';
import LanguageSwitcher from './LanguageSwitcher';
import VerifiedBadge from '@/components/kyc/VerifiedBadge';

export default function Navbar({ theme, toggleTheme }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuth();

  const links = [
    { label: 'Swap', path: '/' },
    { label: 'Track', path: '/track' },
    { label: 'FAQ', path: '/faq' },
    ...(isAuthenticated ? [{ label: 'My Orders', path: '/my-orders' }, { label: 'Verify', path: '/verify' }] : []),
  ];

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass border-b border-border/50">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 group">
          <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center pulse-glow">
            <Zap className="w-4 h-4 text-primary" />
          </div>
          <span className="font-space font-700 text-lg gradient-text">SwapX</span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex items-center gap-1">
          {links.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                isActive(link.path)
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
              }`}
            >
              {link.label}
            </Link>
          ))}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1 sm:gap-2">
          {isAuthenticated && user?.role === 'admin' && (
            <Link to="/admin" className="hidden md:flex">
              <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground">
                <BarChart3 className="w-4 h-4" />
              </Button>
            </Link>
          )}
          <LanguageSwitcher />
          <Button variant="ghost" size="icon" onClick={toggleTheme} className="text-muted-foreground hover:text-foreground">
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </Button>
          {isAuthenticated && (
            <div className="hidden md:flex items-center">
              <VerifiedBadge />
            </div>
          )}
          {isAuthenticated ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => logout()}
              className="hidden md:flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </Button>
          ) : (
            <div className="hidden md:flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => base44.auth.redirectToLogin(window.location.href)}
                className="text-muted-foreground hover:text-foreground"
              >
                <LogIn className="w-4 h-4 mr-1.5" />
                Login
              </Button>
              <Button
                size="sm"
                onClick={() => base44.auth.redirectToLogin(window.location.href)}
                className="font-medium"
              >
                <UserPlus className="w-4 h-4 mr-1.5" />
                Sign Up
              </Button>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden text-muted-foreground"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-border/50 glass"
          >
            <div className="px-4 py-3 flex flex-col gap-1">
              {links.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={() => setMobileOpen(false)}
                  className={`px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                    isActive(link.path) ? 'bg-primary/10 text-primary' : 'text-foreground/70 hover:text-foreground hover:bg-secondary'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
              {isAuthenticated && user?.role === 'admin' && (
                <Link to="/admin" onClick={() => setMobileOpen(false)} className="px-4 py-3 rounded-lg text-sm text-foreground/70 hover:text-foreground hover:bg-secondary">
                  Admin
                </Link>
              )}
              <div className="border-t border-border mt-2 pt-2">
                {isAuthenticated && (
                  <div className="px-4 py-2">
                    <VerifiedBadge />
                  </div>
                )}
                {isAuthenticated ? (
                  <button
                    onClick={() => { setMobileOpen(false); logout(); }}
                    className="w-full text-left px-4 py-3 rounded-lg text-sm text-foreground/70 hover:text-foreground hover:bg-secondary flex items-center gap-2 transition-colors"
                  >
                    <LogOut className="w-4 h-4" /> Logout
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => { setMobileOpen(false); base44.auth.redirectToLogin(window.location.href); }}
                      className="w-full text-left px-4 py-3 rounded-lg text-sm text-foreground/70 hover:text-foreground hover:bg-secondary flex items-center gap-2 transition-colors"
                      >
                        <LogIn className="w-4 h-4" /> Login
                    </button>
                    <button
                      onClick={() => { setMobileOpen(false); base44.auth.redirectToLogin(window.location.href); }}
                      className="w-full text-left px-4 py-3 rounded-lg text-sm text-primary font-medium flex items-center gap-2"
                    >
                      <UserPlus className="w-4 h-4" /> Sign Up
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}