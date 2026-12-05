import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

let supabaseAdmin = null;
let supabaseAuth = null;

if (env.isSupabaseConfigured) {
  // Admin client: backend database operations
  supabaseAdmin = createClient(
    env.supabaseUrl,
    env.supabaseSecretKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );

  // Auth client: validate user access tokens
  supabaseAuth = createClient(
    env.supabaseUrl,
    env.supabasePublishableKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}

export function getSupabaseAdmin() {
  if (!supabaseAdmin) {
    throw new Error('Supabase Admin client is not configured.');
  }
  return supabaseAdmin;
}

export function getSupabaseAuth() {
  if (!supabaseAuth) {
    throw new Error('Supabase Auth client is not configured.');
  }
  return supabaseAuth;
}