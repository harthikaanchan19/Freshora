import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';

const router = Router();
router.use(requireAdmin);

// --- Business Settings ---
router.get(
  '/business',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseAdmin();
    const settings = assertSupabaseOk(
      await supabase.from('business_settings').select('*').limit(1).maybeSingle(),
      'Failed to fetch business settings'
    );
    res.json({ settings });
  })
);

router.put(
  '/business',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const existing = assertSupabaseOk(await supabase.from('business_settings').select('*').limit(1).maybeSingle());

    const payload = {
      store_display_name: req.body.store_display_name?.trim() || 'FRESHORA',
      currency_code: req.body.currency_code?.trim() || 'INR',
      timezone: req.body.timezone?.trim() || 'Asia/Kolkata',
      announcement_text: req.body.announcement_text ?? null,
      announcement_is_active: Boolean(req.body.announcement_is_active),
      invoice_prefix: req.body.invoice_prefix ?? null,
      invoice_legal_name: req.body.invoice_legal_name ?? null,
      invoice_address: req.body.invoice_address ?? null,
      invoice_footer_note: req.body.invoice_footer_note ?? null,
      updated_by: req.admin.id,
    };

    const query = existing
      ? supabase.from('business_settings').update(payload).eq('id', existing.id).select().single()
      : supabase.from('business_settings').insert(payload).select().single();

    const settings = assertSupabaseOk(await query, 'Failed to save business settings');
    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'business_settings.update',
      entityType: 'business_settings',
      entityId: settings.id,
      summary: 'Updated business settings',
    });

    res.json({ settings });
  })
);

// --- Shipping Settings & Serviceable Zones ---
router.get(
  '/shipping',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseAdmin();
    const [shippingRes, zonesRes] = await Promise.all([
      supabase.from('shipping_settings').select('*').limit(1).maybeSingle(),
      supabase.from('serviceable_zones').select('*').order('area_name', { ascending: true }),
    ]);

    res.json({
      shipping: assertSupabaseOk(shippingRes, 'Failed to fetch shipping settings'),
      zones: assertSupabaseOk(zonesRes, 'Failed to fetch serviceable zones'),
    });
  })
);

router.put(
  '/shipping',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const existing = assertSupabaseOk(await supabase.from('shipping_settings').select('*').limit(1).maybeSingle());

    const payload = {
      is_home_delivery_enabled: Boolean(req.body.is_home_delivery_enabled),
      is_store_pickup_enabled: Boolean(req.body.is_store_pickup_enabled),
      default_delivery_charge:
        req.body.default_delivery_charge === '' || req.body.default_delivery_charge === null
          ? null
          : Number(req.body.default_delivery_charge),
      free_delivery_threshold:
        req.body.free_delivery_threshold === '' || req.body.free_delivery_threshold === null
          ? null
          : Number(req.body.free_delivery_threshold),
      delivery_time_slots: Array.isArray(req.body.delivery_time_slots) ? req.body.delivery_time_slots : [],
      delivery_notes: req.body.delivery_notes ?? null,
      is_configured: Boolean(req.body.is_configured),
      updated_by: req.admin.id,
    };

    const query = existing
      ? supabase.from('shipping_settings').update(payload).eq('id', existing.id).select().single()
      : supabase.from('shipping_settings').insert(payload).select().single();

    const shipping = assertSupabaseOk(await query, 'Failed to save shipping settings');
    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'shipping_settings.update',
      entityType: 'shipping_settings',
      entityId: shipping.id,
      summary: 'Updated shipping configuration',
    });

    res.json({ shipping });
  })
);

router.post(
  '/shipping/zones',
  asyncHandler(async (req, res) => {
    const { area_name, postal_code, city = 'Udupi', state = 'Karnataka', delivery_charge_override, is_active = false, notes } =
      req.body;
    if (!area_name?.trim() || !postal_code?.trim()) {
      throw new AppError('Area name and postal code are required', 400);
    }

    const supabase = getSupabaseAdmin();
    const zone = assertSupabaseOk(
      await supabase
        .from('serviceable_zones')
        .insert({
          area_name: area_name.trim(),
          postal_code: postal_code.trim(),
          city: city.trim(),
          state: state.trim(),
          delivery_charge_override:
            delivery_charge_override === '' || delivery_charge_override === null || delivery_charge_override === undefined
              ? null
              : Number(delivery_charge_override),
          is_active: Boolean(is_active),
          notes: notes || null,
        })
        .select()
        .single(),
      'Failed to add serviceable zone'
    );

    res.status(201).json({ zone });
  })
);

router.delete(
  '/shipping/zones/:id',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    assertSupabaseOk(await supabase.from('serviceable_zones').delete().eq('id', req.params.id), 'Failed to delete zone');
    res.json({ deleted: true });
  })
);

export default router;
