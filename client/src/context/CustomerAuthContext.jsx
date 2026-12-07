import { createContext, useContext, useEffect, useState } from 'react';
import { isSupabaseClientConfigured, supabase } from '../lib/supabase';
import { api } from '../lib/api';

const CustomerAuthContext = createContext(null);

export function CustomerAuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);

  async function fetchCustomerProfile(activeSession) {
    if (!activeSession?.access_token) {
      setCustomer(null);
      setLoading(false);
      return null;
    }
    try {
      const res = await api.get('/customer/profile', { token: activeSession.access_token });
      setCustomer(res?.customer || null);
      return res?.customer || null;
    } catch {
      setCustomer(null);
      return null;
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

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) {
        setSession(null);
        setCustomer(null);
        setLoading(false);
        return;
      }
      setSession(data.session);
      fetchCustomerProfile(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted || event === 'INITIAL_SESSION') return;
      if (event === 'SIGNED_OUT' || !nextSession) {
        setSession(null);
        setCustomer(null);
        setLoading(false);
        return;
      }
      setSession(nextSession);
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        if (event === 'SIGNED_IN') setLoading(true);
        fetchCustomerProfile(nextSession);
      }
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  async function signUp({ fullName, email, password }) {
    if (!supabase) throw new Error('Supabase is not configured');
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (error) throw error;
    return data;
  }

  async function signIn(email, password) {
    if (!supabase) throw new Error('Supabase is not configured');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (data?.session) {
      setSession(data.session);
      await fetchCustomerProfile(data.session);
    }
    return data;
  }

  async function signOut() {
    if (supabase) await supabase.auth.signOut({ scope: 'local' });
    setSession(null);
    setCustomer(null);
  }

  async function sendPasswordReset(email) {
    if (!supabase) throw new Error('Supabase is not configured');
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  }

  async function updatePassword(newPassword) {
    if (!supabase) throw new Error('Supabase is not configured');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  }

  return (
    <CustomerAuthContext.Provider
      value={{
        session,
        customer,
        loading,
        isAuthenticated: Boolean(customer),
        refreshProfile: () => fetchCustomerProfile(session),
        signUp,
        signIn,
        signOut,
        sendPasswordReset,
        updatePassword,
      }}
    >
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) throw new Error('useCustomerAuth must be used inside CustomerAuthProvider');
  return ctx;
}
