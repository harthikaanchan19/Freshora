import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';
import { AppError } from '../utils/errors.js';

let supabaseAdmin = null;
let supabaseAuth = null;
let supabaseInitError = null;

if (env.isSupabaseConfigured) {
  try {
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
  } catch (err) {
    supabaseInitError = err.message;
    console.error('[Supabase Init Error]:', err.message);
  }
} else {
  console.warn('[Supabase Config Warning] Missing env vars:', env.missingEnv.join(', '));
}

export function getSupabaseAdmin() {
  if (!supabaseAdmin) {
    throw new AppError(
      supabaseInitError
        ? `Supabase Admin client failed to initialize: ${supabaseInitError}`
        : `Supabase Admin client is not configured (missing: ${env.missingEnv.join(', ') || 'unknown'}).`,
      503
    );
  }
  return supabaseAdmin;
}

export function getSupabaseAuth() {
  if (!supabaseAuth) {
    throw new AppError(
      supabaseInitError
        ? `Supabase Auth client failed to initialize: ${supabaseInitError}`
        : `Supabase Auth client is not configured (missing: ${env.missingEnv.join(', ') || 'unknown'}).`,
      503
    );
  }
  return supabaseAuth;
}