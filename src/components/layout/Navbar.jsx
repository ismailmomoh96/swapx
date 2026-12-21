import { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Zap, Menu, X, Sun, Moon, BarChart3, LogIn, LogOut, UserPlus, User, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/lib/AuthContext';
import LanguageSwitcher from './LanguageSwitcher';
import VerifiedBadge from '@/components/kyc/VerifiedBadge';

export default function Navbar({ theme, toggleTheme }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);
  const location = useLocation();
  const { user, isAuthenticated, logout, navigateToLogin, navigateToSignup } = useAuth();

  useEffect(() => {
    const close = (e) => { if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  // Verify REMOVED from top bar - now only inside profile dropdown
  // Top bar: Swap | Track | FAQ | Blog | About. My Orders lives ONLY in profile dropdown.
  const links = [
    { label: 'Swap', path: '/' },
    { label: 'Track', path: '/track' },
    { label: 'FAQ', path: '/faq' },
    { label: 'Blog', path: '/blog' },
    { label: 'About', path: '/about' },
  ];

  const isActive = (path) => location.pathname === path;
  const name = user?.email ? user.email.split('@')[0] : 'Profile';
  const initial = name.charAt(0).toUpperCase();
  // KYC ONLY - email confirmed does NOT mean Verified.
  const verified = user?.user_metadata?.kyc_verified === true || user?.user_metadata?.verified === true || localStorage.getItem('swapx_verified') === 'true';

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
              <Button variant="ghost" size="icon" className="text-foreground font-medium hover:text-foreground">
                <BarChart3 className="w-4 h-4" />
              </Button>
            </Link>
          )}
          <LanguageSwitcher />
          <Button variant="ghost" size="icon" onClick={toggleTheme} className="text-foreground font-medium hover:text-foreground">
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </Button>

          {/* Profile Dropdown - replaces old Logout button */}
          {isAuthenticated ? (
            <div ref={profileRef} className="hidden md:block relative">
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-2 px-2 py-1.5 rounded-full hover:bg-secondary transition-all"
              >
                <span className="w-7 h-7 rounded-full bg-primary text-primary-foreground font-bold flex items-center justify-center text-sm">{initial}</span>
                <span className="text-sm font-medium max-w-[100px] truncate">{name}</span>
                <ChevronDown className="w-3 h-3 text-muted-foreground" />
              </button>
              {profileOpen && (
                <div className="absolute right-0 top-11 w-64 bg-background border border-border rounded-xl shadow-xl overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-border">
                    <p className="text-sm font-medium truncate">{user.email}</p>
                    <div className="mt-1"><VerifiedBadge /></div>
                  </div>
                  <Link to="/profile" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-secondary"><User className="w-4 h-4" /> Profile</Link>
                  <Link to="/my-orders" onClick={() => setProfileOpen(false)} className="block px-4 py-2.5 text-sm hover:bg-secondary">📦 My Orders</Link>
                  <Link to="/verify" onClick={() => setProfileOpen(false)} className="block px-4 py-2.5 text-sm hover:bg-secondary">{verified ? "✅ Verified" : "🔒 Verify"}</Link>
                  <Link to="/profile?change=password" onClick={() => setProfileOpen(false)} className="block px-4 py-2.5 text-sm hover:bg-secondary">🔑 Change Password</Link>
                  <button onClick={() => { setProfileOpen(false); logout(); }} className="w-full text-left px-4 py-2.5 text-sm text-red-400 hover:bg-secondary border-t border-border flex items-center gap-2"><LogOut className="w-4 h-4" /> Logout</button>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigateToLogin()}
                style={{ color: theme === 'dark' ? '#ffffff' : '#000000', opacity: 1 }}
                className="font-semibold"
              >
                <LogIn className="w-4 h-4 mr-1.5" />
                Login
              </Button>
              <Button 
                size="sm"
                onClick={() => navigateToSignup()}
                style={{ color: theme === 'dark' ? '#ffffff' : '#000000', backgroundColor: 'transparent', boxShadow: 'none', opacity: 1 }} className="font-semibold hover:bg-secondary"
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
                <Link to="/admin" onClick={() => setMobileOpen(false)} className="px-4 py-3 rounded-lg text-sm text-foreground font-medium hover:text-foreground hover:bg-secondary">
                  Admin
                </Link>
              )}
              <div className="border-t border-border mt-2 pt-2">
                {isAuthenticated && (
                  <>
                    <div className="px-4 py-2">
                      <VerifiedBadge />
                    </div>
                    <Link to="/profile" onClick={() => setMobileOpen(false)} className="block px-4 py-3 rounded-lg text-sm text-foreground font-medium hover:text-foreground hover:bg-secondary">👤 Profile</Link>
                    <Link to="/my-orders" onClick={() => setMobileOpen(false)} className="block px-4 py-3 rounded-lg text-sm text-foreground font-medium hover:text-foreground hover:bg-secondary">📦 My Orders</Link>
                    <Link to="/verify" onClick={() => setMobileOpen(false)} className="block px-4 py-3 rounded-lg text-sm text-foreground font-medium hover:text-foreground hover:bg-secondary">{verified ? "✅ Verified" : "🔒 Verify"}</Link>
                    <Link to="/profile?change=password" onClick={() => setMobileOpen(false)} className="block px-4 py-3 rounded-lg text-sm text-foreground font-medium hover:text-foreground hover:bg-secondary">🔑 Change Password</Link>
                  </>
                )}
                {isAuthenticated ? (
                  <button
                    onClick={() => { setMobileOpen(false); logout(); }}
                    className="w-full text-left px-4 py-3 rounded-lg text-sm text-foreground font-medium hover:text-foreground hover:bg-secondary flex items-center gap-2 transition-colors"
                  >
                    <LogOut className="w-4 h-4" /> Logout
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => { setMobileOpen(false); navigateToLogin(); }}
                      className="w-full text-left px-4 py-3 rounded-lg text-sm text-foreground font-medium hover:text-foreground hover:bg-secondary flex items-center gap-2 transition-colors"
                      >
                        <LogIn className="w-4 h-4" /> Login
                    </button>
                    <button
                      onClick={() => { setMobileOpen(false); navigateToSignup(); }}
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
