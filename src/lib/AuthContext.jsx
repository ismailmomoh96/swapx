import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from './supabase';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authError, setAuthError] = useState(null);

  const navigateToLogin = useCallback(() => {
    window.location.href = '/login';
  }, []);

  const navigateToSignup = useCallback(() => {
    window.location.href = '/signup';
  }, []);

  const makeUser = (sessionUser) => {
    if (!sessionUser) return null;
    return {
      ...sessionUser,
      email: sessionUser.email,
      role: sessionUser.user_metadata?.role || sessionUser.app_metadata?.role || 'user',
    };
  };

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!mounted) return;
      setUser(makeUser(session?.user));
      setIsLoadingAuth(false);
    };
    init();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'SIGNED_OUT') {
        setUser(null);
        setIsLoadingAuth(false);
        return;
      }
      if (session?.user) {
        setUser(makeUser(session.user));
      } else if (event !== 'INITIAL_SESSION') {
        setUser(null);
      }
      setIsLoadingAuth(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  const signIn = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error };
    setUser(makeUser(data.user));
    return { data };
  };

  // Provide BOTH names - old App.jsx/Navbar names + new names
  // So App.jsx, Navbar, Login, Dashboard all see the same user
  const value = {
    // What App.jsx asks for:
    isLoadingAuth,
    isLoadingPublicSettings: false,
    authError,
    navigateToLogin,
    navigateToSignup,
    // What Navbar / other pages ask for:
    user,
    profile: user,
    loading: isLoadingAuth,
    isAuthenticated: !!user,
    isLoggedIn: !!user,
    signOut,
    logout: signOut,
    signIn,
    login: signIn,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
