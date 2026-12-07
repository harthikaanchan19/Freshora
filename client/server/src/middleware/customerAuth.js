import { getSupabaseAdmin, getSupabaseAuth } from '../config/supabase.js';
import { AppError } from '../utils/errors.js';

async function resolveCustomerFromToken(token) {
  const supabaseAuth = getSupabaseAuth();
  const { data: userData, error: authError } = await supabaseAuth.auth.getUser(token);
  if (authError || !userData?.user) {
    throw new AppError('Invalid or expired session token', 401);
  }

  const authUser = userData.user;
  const supabase = getSupabaseAdmin();

  let { data: customer, error: custErr } = await supabase
    .from('customers')
    .select('id, auth_user_id, full_name, email, phone, account_status, created_at')
    .eq('auth_user_id', authUser.id)
    .maybeSingle();

  if (custErr) {
    throw new AppError('Failed to verify customer profile', 500);
  }

  if (!customer) {
    const fullName =
      authUser.user_metadata?.full_name ||
      authUser.email?.split('@')[0] ||
      'FRESHORA Customer';

    const { data: created, error: createErr } = await supabase
      .from('customers')
      .upsert(
        {
          auth_user_id: authUser.id,
          full_name: fullName,
          email: authUser.email || null,
          phone: authUser.phone || authUser.user_metadata?.phone || null,
          account_status: 'active',
        },
        { onConflict: 'auth_user_id' }
      )
      .select('id, auth_user_id, full_name, email, phone, account_status, created_at')
      .single();

    if (createErr) {
      // Handle concurrent first-login race gracefully by re-selecting
      const { data: raced } = await supabase
        .from('customers')
        .select('id, auth_user_id, full_name, email, phone, account_status, created_at')
        .eq('auth_user_id', authUser.id)
        .maybeSingle();

      if (raced) {
        customer = raced;
      } else {
        console.error('[CustomerAuth] Failed to initialize customer profile:', {
          code: createErr.code || null,
          message: createErr.message,
        });
        throw new AppError('Failed to initialize customer profile', 500);
      }
    } else {
      customer = created;
    }
  }

  if (customer.account_status !== 'active') {
    throw new AppError('Your customer account is inactive or blocked', 403);
  }

  return customer;
}

export async function requireCustomer(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) {
      throw new AppError('Please sign in to continue', 401);
    }
    req.customer = await resolveCustomerFromToken(token);
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalCustomer(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (token) {
      req.customer = await resolveCustomerFromToken(token).catch(() => null);
    } else {
      req.customer = null;
    }
    next();
  } catch {
    req.customer = null;
    next();
  }
}
