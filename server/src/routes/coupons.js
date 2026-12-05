import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';

const router = Router();
router.use(requireAdmin);

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseAdmin();
    const coupons = assertSupabaseOk(
      await supabase.from('coupons').select('*').order('created_at', { ascending: false }),
      'Failed to fetch coupons'
    );
    res.json({ coupons });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const {
      code,
      description,
      discount_type = 'percentage',
      discount_value,
      min_order_amount = 0,
      max_discount_cap,
      usage_limit,
      per_customer_limit,
      starts_at,
      ends_at,
      is_active = false,
    } = req.body;

    if (!code?.trim()) throw new AppError('Coupon code is required', 400);
    const val = Number(discount_value);
    if (!Number.isFinite(val) || val < 0 || (discount_type === 'percentage' && val > 100)) {
      throw new AppError('Invalid discount_value', 400);
    }

    const supabase = getSupabaseAdmin();
    const coupon = assertSupabaseOk(
      await supabase
        .from('coupons')
        .insert({
          code: code.trim().toUpperCase(),
          description: description || null,
          discount_type,
          discount_value: val,
          min_order_amount: Number(min_order_amount) || 0,
          max_discount_cap: max_discount_cap ? Number(max_discount_cap) : null,
          usage_limit: usage_limit ? Number(usage_limit) : null,
          per_customer_limit: per_customer_limit ? Number(per_customer_limit) : null,
          starts_at: starts_at || null,
          ends_at: ends_at || null,
          is_active: Boolean(is_active),
          created_by: req.admin.id,
        })
        .select()
        .single(),
      'Failed to create coupon'
    );

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'coupon.create',
      entityType: 'coupons',
      entityId: coupon.id,
      summary: `Created coupon ${coupon.code}`,
      afterData: coupon,
    });

    res.status(201).json({ coupon });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const {
      code,
      description,
      discount_type,
      discount_value,
      min_order_amount,
      max_discount_cap,
      usage_limit,
      per_customer_limit,
      starts_at,
      ends_at,
      is_active,
    } = req.body;

    if (!code?.trim()) throw new AppError('Coupon code is required', 400);

    const supabase = getSupabaseAdmin();
    const coupon = assertSupabaseOk(
      await supabase
        .from('coupons')
        .update({
          code: code.trim().toUpperCase(),
          description: description ?? null,
          discount_type,
          discount_value: Number(discount_value),
          min_order_amount: Number(min_order_amount) || 0,
          max_discount_cap: max_discount_cap ? Number(max_discount_cap) : null,
          usage_limit: usage_limit ? Number(usage_limit) : null,
          per_customer_limit: per_customer_limit ? Number(per_customer_limit) : null,
          starts_at: starts_at || null,
          ends_at: ends_at || null,
          is_active: Boolean(is_active),
        })
        .eq('id', id)
        .select()
        .single(),
      'Failed to update coupon'
    );

    res.json({ coupon });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    assertSupabaseOk(await supabase.from('coupons').delete().eq('id', req.params.id), 'Failed to delete coupon');
    res.json({ deleted: true });
  })
);

export default router;
