import { createContext, useContext, useEffect, useState } from 'react';
import { isSupabaseClientConfigured, supabase } from '../lib/supabase';
import { api } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  async function verifyAdminSession(nextSession) {
    const isAdminRoute =
      typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
    if (!isAdminRoute) {
      setAdmin(null);
      setLoading(false);
      return;
    }

    if (!nextSession?.access_token) {
      setAdmin(null);
      setLoading(false);
      return;
    }

    try {
      setAuthError('');
      const data = await api.get('/auth/me', { token: nextSession.access_token });
      if (!data || typeof data !== 'object' || !data.admin) {
        throw new Error(
          'Unable to verify admin profile: the server returned an unexpected response.'
        );
      }
      setAdmin(data.admin);
    } catch (err) {
      setAdmin(null);
      setAuthError(err?.message || 'Not authorized for Admin Panel access');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!isSupabaseClientConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data, error }) => {
      if (!mounted) return;
      if (error) {
        // Clear stale/invalid refresh token locally to prevent repeated 400 refresh errors
        await supabase.auth.signOut({ scope: 'local' });
        setSession(null);
        setAdmin(null);
        setLoading(false);
        return;
      }
      setSession(data.session);
      await verifyAdminSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (!mounted || event === 'INITIAL_SESSION') return;

      if (event === 'SIGNED_OUT' || !nextSession) {
        setSession(null);
        setAdmin(null);
        setLoading(false);
        return;
      }

      setSession(nextSession);
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        setLoading(true);
        await verifyAdminSession(nextSession);
      }
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  async function signIn(email, password) {
    if (!supabase) {
      throw new Error(
        'Supabase client is not configured. Add real VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY values in client/.env.'
      );
    }
    setAuthError('');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }

  async function signOut() {
    if (supabase) {
      await supabase.auth.signOut({ scope: 'local' });
    }
    setSession(null);
    setAdmin(null);
    setAuthError('');
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        admin,
        loading,
        authError,
        isConfigured: isSupabaseClientConfigured,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
