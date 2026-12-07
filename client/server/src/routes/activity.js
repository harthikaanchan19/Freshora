import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAdmin } from '../middleware/auth.js';
import { asyncHandler, assertSupabaseOk } from '../utils/errors.js';

const router = Router();
router.use(requireAdmin);

router.get(
  '/notifications',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseAdmin();
    const notifications = assertSupabaseOk(
      await supabase
        .from('admin_notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100),
      'Failed to fetch notifications'
    );
    res.json({ notifications });
  })
);

router.patch(
  '/notifications/:id/read',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const notification = assertSupabaseOk(
      await supabase
        .from('admin_notifications')
        .update({ is_read: true, read_by: req.admin.id, read_at: new Date().toISOString() })
        .eq('id', req.params.id)
        .select()
        .single(),
      'Failed to mark notification read'
    );
    res.json({ notification });
  })
);

router.patch(
  '/notifications/read-all',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    assertSupabaseOk(
      await supabase
        .from('admin_notifications')
        .update({ is_read: true, read_by: req.admin.id, read_at: new Date().toISOString() })
        .eq('is_read', false),
      'Failed to mark all notifications read'
    );
    res.json({ updated: true });
  })
);

router.get(
  '/audit-logs',
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 100, 300);
    const supabase = getSupabaseAdmin();
    const logs = assertSupabaseOk(
      await supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit),
      'Failed to fetch audit logs'
    );
    res.json({ logs });
  })
);

export default router;
