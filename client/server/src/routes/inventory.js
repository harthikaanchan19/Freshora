import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { createAdminNotification, recordAuditLog } from '../utils/audit.js';

const router = Router();
router.use(requireAdmin);

const ALLOWED_REASONS = [
  'initial_stock',
  'restock',
  'manual_adjustment',
  'damaged_expired',
  'order_reserved',
  'order_cancelled',
  'return_restocked',
];

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseAdmin();
    const variants = assertSupabaseOk(
      await supabase
        .from('product_variants')
        .select('*, products:product_id ( id, name, slug, status )')
        .order('stock_quantity', { ascending: true }),
      'Failed to fetch inventory'
    );
    res.json({ inventory: variants });
  })
);

router.get(
  '/movements',
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const supabase = getSupabaseAdmin();
    const movements = assertSupabaseOk(
      await supabase
        .from('stock_movements')
        .select(
          '*, product_variants:variant_id ( id, sku, variant_label, products:product_id ( name ) ), profiles:performed_by ( email, full_name )'
        )
        .order('created_at', { ascending: false })
        .limit(limit),
      'Failed to fetch stock movements'
    );
    res.json({ movements });
  })
);

router.post(
  '/adjust',
  asyncHandler(async (req, res) => {
    const { variant_id, quantity_delta, reason = 'manual_adjustment', notes } = req.body;
    const delta = Number(quantity_delta);

    if (!variant_id) throw new AppError('variant_id is required', 400);
    if (!Number.isInteger(delta) || delta === 0) {
      throw new AppError('quantity_delta must be a non-zero integer', 400);
    }
    if (!ALLOWED_REASONS.includes(reason)) {
      throw new AppError(`Invalid reason. Allowed: ${ALLOWED_REASONS.join(', ')}`, 400);
    }

    const supabase = getSupabaseAdmin();
    const movement = assertSupabaseOk(
      await supabase.rpc('record_stock_movement', {
        p_variant_id: variant_id,
        p_quantity_delta: delta,
        p_reason: reason,
        p_performed_by: req.admin.id,
        p_reference_type: 'manual_adjustment',
        p_notes: notes || null,
      }),
      'Failed to adjust stock'
    );

    const variantRes = await supabase
      .from('product_variants')
      .select('id, sku, variant_label, stock_quantity, reorder_threshold, products:product_id ( name )')
      .eq('id', variant_id)
      .single();
    const variant = assertSupabaseOk(variantRes);

    if (variant.stock_quantity === 0) {
      await createAdminNotification({
        title: 'Out of Stock Alert',
        message: `${variant.products?.name || 'Product'} (${variant.variant_label} / ${variant.sku}) is now out of stock.`,
        severity: 'alert',
        entityType: 'product_variants',
        entityId: variant.id,
      });
    } else if (variant.stock_quantity <= variant.reorder_threshold) {
      await createAdminNotification({
        title: 'Low Stock Alert',
        message: `${variant.products?.name || 'Product'} (${variant.variant_label}) has ${variant.stock_quantity} units left (threshold: ${variant.reorder_threshold}).`,
        severity: 'warning',
        entityType: 'product_variants',
        entityId: variant.id,
      });
    }

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'inventory.adjust',
      entityType: 'stock_movements',
      entityId: movement.id,
      summary: `Adjusted ${variant.sku} by ${delta > 0 ? `+${delta}` : delta} (${reason})`,
      afterData: movement,
    });

    res.status(201).json({ movement, variant });
  })
);

export default router;
