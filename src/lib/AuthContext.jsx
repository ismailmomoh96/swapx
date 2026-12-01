import React, { createContext, useState, useContext, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { applyRedditAdvancedMatching, trackSignUp } from '@/lib/redditTracking';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [appPublicSettings, setAppPublicSettings] = useState(null);

  useEffect(() => {
    checkAppState();

    // Listen for login / logout while app is open
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        checkUserAuth();
      } else {
        setUser(null);
        setIsAuthenticated(false);
        setIsLoadingAuth(false);
      }
    });
    return () => listener?.subscription?.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkAppState = async () => {
    try {
      setIsLoadingPublicSettings(true);
      setAuthError(null);

      // Supabase has no Base44 "/api/apps/public" office.
      // App is public, settings are empty.
      setAppPublicSettings({ id: 'swapx', public_settings: {} });
      setIsLoadingPublicSettings(false);

      await checkUserAuth();
    } catch (error) {
      console.error('Unexpected error:', error);
      setAuthError({
        type: 'unknown',
        message: error.message || 'An unexpected error occurred',
      });
      setIsLoadingPublicSettings(false);
      setIsLoadingAuth(false);
    }
  };

  const checkUserAuth = async () => {
    try {
      setIsLoadingAuth(true);
      const { data } = await supabase.auth.getUser();
      if (!data?.user) {
        setUser(null);
        setIsAuthenticated(false);
        setIsLoadingAuth(false);
        return;
      }

      // Try to load extra profile from our "User" table (full_name etc.)
      let profile = null;
      try {
        const { data: row } = await supabase
          .from('User')
          .select('*')
          .eq('id', data.user.id)
          .single();
        profile = row;
      } catch {
        // No profile row yet - that's okay, use auth user only
      }

      const currentUser = {
        id: data.user.id,
        email: data.user.email,
        full_name: profile?.full_name || data.user.user_metadata?.full_name || '',
        ...profile,
        id: data.user.id,
        email: data.user.email,
        created_date: profile?.created_date || profile?.created_at || data.user.created_at,
      };

      setUser(currentUser);
      setIsAuthenticated(true);
      setIsLoadingAuth(false);

      // Reddit Ads: enable advanced matching + fire SignUp for newly registered users.
      applyRedditAdvancedMatching(currentUser);
      try {
        if (currentUser?.created_date) {
          const createdMs = new Date(currentUser.created_date).getTime();
          if (Date.now() - createdMs < 5 * 60 * 1000 && !sessionStorage.getItem('rdt_signup_fired')) {
            sessionStorage.setItem('rdt_signup_fired', '1');
            trackSignUp();
          }
        }
      } catch { /* tracking is best-effort */ }
    } catch (error) {
      console.error('User auth check failed:', error);
      setIsLoadingAuth(false);
      setIsAuthenticated(false);
      if (error.status === 401 || error.status === 403) {
        setAuthError({
          type: 'auth_required',
          message: 'Authentication required',
        });
      }
    }
  };

  const logout = async (shouldRedirect = true) => {
    await supabase.auth.signOut();
    setUser(null);
    setIsAuthenticated(false);
    if (shouldRedirect) {
      window.location.href = '/';
    }
  };

  const navigateToLogin = () => {
    // Supabase has no Base44 login page - go to our own login page
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isLoadingAuth,
        isLoadingPublicSettings,
        authError,
        appPublicSettings,
        logout,
        navigateToLogin,
        checkAppState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
