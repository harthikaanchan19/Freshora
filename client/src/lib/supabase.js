import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const isPlaceholder = (val) =>
  !val || val.includes('YOUR_PROJECT_ID') || val.includes('PASTE_YOUR_');

export const isSupabaseClientConfigured =
  !isPlaceholder(supabaseUrl) && !isPlaceholder(supabasePublishableKey);

export const supabase = isSupabaseClientConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;
