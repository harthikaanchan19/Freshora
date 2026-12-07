import { Router } from 'express';
import { env } from '../config/env.js';
import { getSupabaseAdmin } from '../config/supabase.js';

const router = Router();

const REQUIRED_SCHEMA_TABLES = [
  'profiles',
  'roles',
  'permissions',
  'role_permissions',
  'user_roles',
  'products',
  'product_variants',
  'product_media',
  'categories',
  'suppliers',
  'stock_movements',
  'customers',
  'orders',
  'order_items',
  'coupons',
  'business_settings',
  'brand_profile',
];

function classifySupabaseError(error) {
  const code = error?.code || '';
  const msg = (error?.message || '').toLowerCase();

  if (msg.includes('row-level security') || msg.includes('rls')) {
    return 'rls_rejection';
  }
  if (code === '42501' || msg.includes('permission denied')) {
    return 'permission_denied';
  }
  if (code === '42P01' || code === 'PGRST205' || msg.includes('does not exist') || msg.includes('schema cache')) {
    return 'missing_table';
  }
  if (msg.includes('invalid api key') || msg.includes('jwt') || msg.includes('unauthorized') || code === '401') {
    return 'invalid_credentials';
  }
  if (msg.includes('fetch failed') || msg.includes('enotfound') || msg.includes('econnrefused') || msg.includes('network')) {
    return 'network_failure';
  }
  return 'unknown';
}

router.get('/', async (_req, res) => {
  let clientInitialized = false;
  let dbStatus = 'not_configured';
  let dbMessage = env.isSupabaseConfigured
    ? 'Supabase configured'
    : `Missing or placeholder env vars: ${env.missingEnv.join(', ')}`;

  if (env.isSupabaseConfigured) {
    try {
      const supabase = getSupabaseAdmin();
      clientInitialized = Boolean(supabase);
      const { error } = await supabase.from('categories').select('id').limit(1);
      if (error) {
        dbStatus = classifySupabaseError(error);
        dbMessage = error.message;
        console.error('[Health Check] Supabase query failed:', {
          status: dbStatus,
          code: error.code || null,
          message: error.message,
        });
      } else {
        dbStatus = 'connected';
        dbMessage = 'Connected to Supabase PostgreSQL';
      }
    } catch (err) {
      dbStatus = classifySupabaseError(err);
      dbMessage = err.message;
      console.error('[Health Check] Supabase initialization/query error:', {
        status: dbStatus,
        message: err.message,
      });
    }
  } else {
    console.warn('[Health Check] Supabase not configured. Missing:', env.missingEnv.join(', '));
  }

  const dbConnected = dbStatus === 'connected';

  res.status(200).json({
    success: true,
    message: 'FRESHORA Backend is running',
    status: 'ok',
    service: 'freshora-admin-api',
    timestamp: new Date().toISOString(),
    backend: {
      available: true,
      status: 'ok',
    },
    supabaseClient: {
      configured: env.isSupabaseConfigured,
      initialized: clientInitialized,
      missingEnv: env.missingEnv,
    },
    database: {
      connected: dbConnected,
      status: dbStatus,
      message: dbMessage,
    },
    supabase: {
      configured: env.isSupabaseConfigured,
      status: dbStatus,
      message: dbMessage,
    },
  });
});

router.get('/database', async (_req, res) => {
  if (!env.isSupabaseConfigured) {
    return res.status(503).json({
      success: false,
      express: { status: 'ok', message: 'Express server is running' },
      database: {
        connected: false,
        status: 'not_configured',
        errorType: 'configuration',
        queryTarget: 'public.profiles (id, email)',
        error: `Missing or placeholder env vars: ${env.missingEnv.join(', ')}`,
      },
      timestamp: new Date().toISOString(),
    });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error: profilesError } = await supabase
      .from('profiles')
      .select('id, email')
      .limit(1);

    if (profilesError) {
      const errorType = classifySupabaseError(profilesError);
      return res.status(500).json({
        success: false,
        express: { status: 'ok', message: 'Express server is running' },
        database: {
          connected: false,
          status: 'failed',
          errorType,
          queryTarget: 'public.profiles (id, email)',
          code: profilesError.code || null,
          error: profilesError.message,
        },
        timestamp: new Date().toISOString(),
      });
    }

    const tableChecks = await Promise.all(
      REQUIRED_SCHEMA_TABLES.map(async (tableName) => {
        const { error } = await supabase.from(tableName).select('*').limit(1);
        return {
          table: tableName,
          ok: !error,
          errorType: error ? classifySupabaseError(error) : null,
          error: error ? `${error.code || ''} ${error.message}`.trim() : null,
        };
      })
    );

    const missingOrInaccessible = tableChecks.filter((t) => !t.ok);

    return res.json({
      success: missingOrInaccessible.length === 0,
      express: { status: 'ok', message: 'Express server is running' },
      database: {
        connected: true,
        status: 'connected',
        errorType: null,
        queryTarget: 'public.profiles (id, email)',
        sampleRowCount: (data || []).length,
        error: null,
      },
      schema: {
        checkedCount: REQUIRED_SCHEMA_TABLES.length,
        verifiedCount: REQUIRED_SCHEMA_TABLES.length - missingOrInaccessible.length,
        missingOrInaccessible,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      express: { status: 'ok', message: 'Express server is running' },
      database: {
        connected: false,
        status: 'failed',
        errorType: classifySupabaseError(err),
        queryTarget: 'public.profiles (id, email)',
        error: err.message,
      },
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
