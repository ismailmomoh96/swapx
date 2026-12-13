import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import { useState, useEffect, useRef } from 'react';
import { trackPageVisit } from '@/lib/redditTracking';
import Navbar from '@/components/layout/Navbar';
import ErrorBoundary from '@/components/layout/ErrorBoundary';
import MobileNav from '@/components/layout/MobileNav';
import Home from '@/pages/Home';
import TrackOrder from '@/pages/TrackOrder';
import FAQ from '@/pages/FAQ';
import Admin from '@/pages/Admin';
import MyOrders from '@/pages/MyOrders';
import TermsOfService from '@/pages/TermsOfService';
import PrivacyPolicy from '@/pages/PrivacyPolicy';
import AMLPolicy from '@/pages/AMLPolicy';
import Referrals from '@/pages/Referrals';
import US from '@/pages/US';
import Dashboard from '@/pages/Dashboard';
import QuidaxRamp from '@/pages/QuidaxRamp';
import TransFiRamp from '@/pages/TransFiRamp';
import Verify from '@/pages/Verify';
import Login from '@/pages/Login';
import Signup from '@/pages/Signup';
import ProtectedRoute from '@/components/ProtectedRoute';

// Fires a Reddit PageVisit event on every client-side route change (SPA navigation).
// The initial page-load PageVisit is fired by the pixel snippet in index.html,
// so the first render is skipped to avoid a duplicate event.
function RedditPageVisitTracker() {
  const location = useLocation();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    trackPageVisit();
  }, [location.pathname]);
  return null;
}

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();
  const [theme, setTheme] = useState('dark');

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const ref = urlParams.get('ref');
    if (ref && !localStorage.getItem('swapx_ref')) {
      localStorage.setItem('swapx_ref', ref);
    }
    if (!localStorage.getItem('swapx_ref')) {
      localStorage.setItem('swapx_ref', 'direct');
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
  }, [theme]);

  const toggleTheme = () => setTheme(t => t === 'dark' ? 'light' : 'dark');

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-border border-t-primary rounded-full animate-spin"></div>
      </div>
    );
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      navigateToLogin();
      return null;
    }
  }

  return (
    <>
      <Navbar theme={theme} toggleTheme={toggleTheme} />
      <RedditPageVisitTracker />
      <Routes>
        <Route path="/" element={<US />} />
        <Route path="/home" element={<Home />} />
        <Route path="/Home" element={<Navigate to="/home" replace />} />
        <Route path="/track" element={<TrackOrder />} />
        <Route path="/faq" element={<FAQ />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/my-orders" element={<MyOrders />} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/quidax-ramp" element={<QuidaxRamp />} />
        <Route path="/transfi-ramp" element={<TransFiRamp />} />
        <Route path="/verify" element={<ProtectedRoute><Verify /></ProtectedRoute>} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/aml" element={<AMLPolicy />} />
        <Route path="/referrals" element={<Referrals />} />
        <Route path="/us" element={<US />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/register" element={<Navigate to="/signup" replace />} />
        <Route path="/sign-up" element={<Navigate to="/signup" replace />} />
        <Route path="/signin" element={<Navigate to="/login" replace />} />
        <Route path="*" element={<PageNotFound />} />
      </Routes>
    </>
  );
};

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <QueryClientProvider client={queryClientInstance}>
          <Router>
            <AuthenticatedApp />
            <MobileNav />
          </Router>
          <Toaster />
        </QueryClientProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
