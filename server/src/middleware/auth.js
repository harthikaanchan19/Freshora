import { getSupabaseAdmin, getSupabaseAuth } from '../config/supabase.js';
import { AppError } from '../utils/errors.js';

/**
 * Verifies the Supabase Bearer JWT and checks that the user has an active
 * profile and an active role with `is_admin_panel_access = true` in `roles`.
 */
export async function requireAdmin(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      throw new AppError('Authentication required', 401);
    }

    const supabaseAuth = getSupabaseAuth();
    const { data: userData, error: authError } = await supabaseAuth.auth.getUser(token);

    if (authError || !userData?.user) {
      throw new AppError('Invalid or expired session token', 401);
    }

    const authUser = userData.user;
    const supabase = getSupabaseAdmin();

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, email, full_name, phone, avatar_url, is_active')
      .eq('id', authUser.id)
      .maybeSingle();

    if (profileError) {
      console.error('ADMIN PROFILE QUERY ERROR:', {
        message: profileError.message,
        code: profileError.code,
        details: profileError.details,
        hint: profileError.hint,
      });

      throw new AppError(
        `Failed to verify admin profile: [${profileError.code || 'DB_ERROR'}] ${profileError.message}`,
        500,
        {
          code: profileError.code,
          details: profileError.details,
          hint: profileError.hint,
        }
      );
    }
    if (!profile || !profile.is_active) {
      throw new AppError('Admin profile not found or inactive', 403);
    }

    const { data: userRoles, error: rolesError } = await supabase
      .from('user_roles')
      .select('id, is_active, roles:role_id (id, code, name, is_admin_panel_access)')
      .eq('user_id', profile.id)
      .eq('is_active', true);

    if (rolesError) {
      console.error('ADMIN ROLES QUERY ERROR:', {
        message: rolesError.message,
        code: rolesError.code,
        details: rolesError.details,
        hint: rolesError.hint,
      });

      throw new AppError(
        `Failed to verify admin roles: [${rolesError.code || 'DB_ERROR'}] ${rolesError.message}`,
        500,
        {
          code: rolesError.code,
          details: rolesError.details,
          hint: rolesError.hint,
        }
      );
    }

    const activeAdminRoles = (userRoles || [])
      .map((ur) => ur.roles)
      .filter((r) => r && r.is_admin_panel_access);

    if (activeAdminRoles.length === 0) {
      throw new AppError('Forbidden: administrator privileges required', 403);
    }

    req.admin = {
      id: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      roles: activeAdminRoles,
      roleCodes: activeAdminRoles.map((r) => r.code),
      isSuperAdmin: activeAdminRoles.some((r) => r.code === 'super_admin'),
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireSuperAdmin(req, res, next) {
  if (!req.admin?.isSuperAdmin) {
    return next(new AppError('Forbidden: Super Admin privileges required', 403));
  }
  next();
}
