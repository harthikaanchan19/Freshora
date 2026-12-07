import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';
import { assertDeleteAllConfirmed, deleteAllFromTable } from '../utils/deleteAllHelper.js';

const router = Router();
router.use(requireAdmin);

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseAdmin();
    const promotions = assertSupabaseOk(
      await supabase
        .from('price_promotions')
        .select('*, products:product_id ( id, name ), product_variants:variant_id ( id, variant_label, sku )')
        .order('created_at', { ascending: false }),
      'Failed to fetch promotions'
    );
    res.json({ promotions });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const {
      name,
      description,
      product_id,
      variant_id,
      discount_type = 'percentage',
      discount_value,
      starts_at,
      ends_at,
      is_active = false,
    } = req.body;

    if (!name?.trim()) throw new AppError('Promotion name is required', 400);
    if (!['fixed', 'percentage'].includes(discount_type)) {
      throw new AppError('discount_type must be fixed or percentage', 400);
    }
    const val = Number(discount_value);
    if (!Number.isFinite(val) || val < 0 || (discount_type === 'percentage' && val > 100)) {
      throw new AppError('Invalid discount_value', 400);
    }

    const supabase = getSupabaseAdmin();
    const promotion = assertSupabaseOk(
      await supabase
        .from('price_promotions')
        .insert({
          name: name.trim(),
          description: description || null,
          product_id: product_id || null,
          variant_id: variant_id || null,
          discount_type,
          discount_value: val,
          starts_at: starts_at || null,
          ends_at: ends_at || null,
          is_active: Boolean(is_active),
          created_by: req.admin.id,
        })
        .select()
        .single(),
      'Failed to create promotion'
    );

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'promotion.create',
      entityType: 'price_promotions',
      entityId: promotion.id,
      summary: `Created promotion ${promotion.name}`,
      afterData: promotion,
    });

    res.status(201).json({ promotion });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { name, description, product_id, variant_id, discount_type, discount_value, starts_at, ends_at, is_active } =
      req.body;

    if (!name?.trim()) throw new AppError('Promotion name is required', 400);
    const val = Number(discount_value);
    if (!Number.isFinite(val) || val < 0 || (discount_type === 'percentage' && val > 100)) {
      throw new AppError('Invalid discount_value', 400);
    }

    const supabase = getSupabaseAdmin();
    const promotion = assertSupabaseOk(
      await supabase
        .from('price_promotions')
        .update({
          name: name.trim(),
          description: description ?? null,
          product_id: product_id || null,
          variant_id: variant_id || null,
          discount_type,
          discount_value: val,
          starts_at: starts_at || null,
          ends_at: ends_at || null,
          is_active: Boolean(is_active),
        })
        .eq('id', id)
        .select()
        .single(),
      'Failed to update promotion'
    );

    res.json({ promotion });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    assertSupabaseOk(await supabase.from('price_promotions').delete().eq('id', req.params.id), 'Failed to delete promotion');
    res.json({ deleted: true });
  })
);

router.delete(
  '/',
  asyncHandler(async (req, res) => {
    assertDeleteAllConfirmed(req);
    const supabase = getSupabaseAdmin();
    const deletedCount = await deleteAllFromTable(supabase, 'price_promotions');

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'promotions.delete_all',
      entityType: 'price_promotions',
      summary: `Deleted all ${deletedCount} promotion record(s)`,
    });

    res.json({ deletedCount, section: 'Pricing & Promotions' });
  })
);

export default router;
