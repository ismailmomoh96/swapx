import Profile from '@/pages/Profile';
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
import HomeFooter from '@/components/home/HomeFooter';
import Home from '@/pages/Home';
import TrackOrder from '@/pages/TrackOrder';
import FAQ from '@/pages/FAQ';
import Blog from '@/pages/Blog';
import BlogPost from '@/pages/BlogPost';
import About from '@/pages/About';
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

function RedditPageVisitTracker() {
  const location = useLocation();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    trackPageVisit();
  }, [location.pathname]);
  return null;
}

function PageSeoUpdater() {
  const location = useLocation();
  useEffect(() => {
    const pages = {
      '/': ['SwapX - Instant Crypto Exchange | No Account Required', 'Swap Bitcoin, Ethereum, Solana and 100+ cryptocurrencies instantly. No account needed. Fast, private, non-custodial exchanges with fixed and floating rates.'],
      '/faq': ['FAQ - SwapX Instant Crypto Exchange', 'Answers about SwapX: how instant non-custodial crypto swaps work, fixed and floating rates, fees, limits and order tracking. No account required.'],
      '/about': ['About SwapX - Non-Custodial Crypto Exchange', 'SwapX is a non-custodial instant crypto exchange. Swap 100+ cryptocurrencies with no account required, fast and private.'],
      '/terms': ['Terms of Service - SwapX', 'SwapX terms of service for instant non-custodial cryptocurrency exchanges.'],
      '/privacy': ['Privacy Policy - SwapX', 'SwapX privacy policy. How we handle data for instant non-custodial crypto swaps with no account required.'],
      '/aml': ['AML Policy - SwapX', 'SwapX anti-money laundering policy for instant cryptocurrency exchanges.'],
      '/blog': ['Blog - SwapX Crypto Guides and News', 'Crypto guides, exchange tutorials and news from SwapX, the non-custodial instant crypto exchange.'],
      '/track': ['Track Your Swap - SwapX', 'Track your SwapX crypto exchange order status in real time using your order ID.'],
      '/referrals': ['Referrals - SwapX', 'Invite friends to SwapX, the non-custodial instant crypto exchange with no account required.'],
      '/login': ['Login - SwapX', 'Login to your SwapX account to track your crypto swaps, buys and sells.'],
      '/signup': ['Sign Up - SwapX', 'Create a free SwapX account to track your crypto swaps, buys and sells. Swapping works without an account too.'],
    };
    const path = location.pathname.replace(/\/$/, '') || '/';
    const isBlogPost = path.startsWith('/blog/');
    const page = pages[path] || (isBlogPost ? ['Blog - SwapX Crypto Guides and News', 'Crypto guides, exchange tutorials and news from SwapX, the non-custodial instant crypto exchange.'] : null);
    if (page) {
      document.title = page[0];
      const desc = document.querySelector('meta[name="description"]');
      if (desc) desc.setAttribute('content', page[1]);
      const ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute('content', page[0]);
      const ogDesc = document.querySelector('meta[property="og:description"]');
      if (ogDesc) ogDesc.setAttribute('content', page[1]);
      const ogUrl = document.querySelector('meta[property="og:url"]');
      if (ogUrl) ogUrl.setAttribute('content', 'https://swapx.pro' + (path === '/' ? '' : path));
    }
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = 'https://swapx.pro' + (path === '/' ? '' : path);
    const robots = document.querySelector('meta[name="robots"]');
    if (robots) {
      const noindex = ['/track', '/admin', '/my-orders', '/profile', '/verify', '/dashboard', '/login', '/signup'].includes(path);
      robots.setAttribute('content', noindex ? 'noindex, follow' : 'index, follow');
    }
  }, [location.pathname]);
  return null;
}

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();
  const [theme, setTheme] = useState('dark');
  const location = useLocation();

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

  const hideFooter = ['/', '/us', '/admin'].includes(location.pathname);

  return (
    <>
      <Navbar theme={theme} toggleTheme={toggleTheme} />
      <RedditPageVisitTracker />
      <PageSeoUpdater />
      <Routes>
        <Route path="/" element={<US />} />
        <Route path="/home" element={<Navigate to="/" replace />} />
        <Route path="/Home" element={<Navigate to="/" replace />} />
        <Route path="/track" element={<TrackOrder />} />
        <Route path="/faq" element={<FAQ />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="/blog/:slug" element={<BlogPost />} />
        <Route path="/about" element={<About />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/my-orders" element={<MyOrders />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/quidax-ramp" element={<QuidaxRamp />} />
        <Route path="/transfi-ramp" element={<TransFiRamp />} />
        <Route path="/verify" element={<ProtectedRoute><Verify /></ProtectedRoute>} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/aml" element={<AMLPolicy />} />
        <Route path="/referrals" element={<Referrals />} />
        <Route path="/us" element={<Navigate to="/" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/register" element={<Navigate to="/signup" replace />} />
        <Route path="/sign-up" element={<Navigate to="/signup" replace />} />
        <Route path="/signin" element={<Navigate to="/login" replace />} />
        <Route path="*" element={<PageNotFound />} />
      </Routes>
      {!hideFooter && <HomeFooter />}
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