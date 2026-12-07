import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';

const router = Router();
router.use(requireAdmin);

// --- Brand Profile (Single-Brand: FRESHORA) ---
router.get(
  '/brand',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseAdmin();
    const brand = assertSupabaseOk(
      await supabase.from('brand_profile').select('*').limit(1).maybeSingle(),
      'Failed to fetch brand profile'
    );
    res.json({ brand });
  })
);

router.put(
  '/brand',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const existing = assertSupabaseOk(await supabase.from('brand_profile').select('*').limit(1).maybeSingle());

    const payload = {
      brand_name: req.body.brand_name?.trim() || 'FRESHORA',
      tagline: req.body.tagline ?? null,
      description: req.body.description ?? null,
      support_email: req.body.support_email ?? null,
      support_phone: req.body.support_phone ?? null,
      address_line1: req.body.address_line1 ?? null,
      address_line2: req.body.address_line2 ?? null,
      city: req.body.city ?? null,
      state: req.body.state ?? null,
      country: req.body.country ?? 'India',
      postal_code: req.body.postal_code ?? null,
      website_url: req.body.website_url ?? null,
      instagram_url: req.body.instagram_url ?? null,
      facebook_url: req.body.facebook_url ?? null,
    };

    const query = existing
      ? supabase.from('brand_profile').update(payload).eq('id', existing.id).select().single()
      : supabase.from('brand_profile').insert(payload).select().single();

    const brand = assertSupabaseOk(await query, 'Failed to save brand profile');
    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'brand_profile.update',
      entityType: 'brand_profile',
      entityId: brand.id,
      summary: 'Updated FRESHORA brand profile',
    });

    res.json({ brand });
  })
);

// --- Homepage Banners ---
router.get(
  '/banners',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseAdmin();
    const banners = assertSupabaseOk(
      await supabase.from('homepage_banners').select('*').order('display_order', { ascending: true }),
      'Failed to fetch banners'
    );
    res.json({ banners });
  })
);

router.post(
  '/banners',
  asyncHandler(async (req, res) => {
    const {
      title,
      subtitle,
      cta_label,
      cta_url,
      desktop_image_path,
      mobile_image_path,
      display_order = 0,
      starts_at,
      ends_at,
      is_active = false,
    } = req.body;

    if (!title?.trim()) throw new AppError('Banner title is required', 400);

    const supabase = getSupabaseAdmin();
    const banner = assertSupabaseOk(
      await supabase
        .from('homepage_banners')
        .insert({
          title: title.trim(),
          subtitle: subtitle || null,
          cta_label: cta_label || null,
          cta_url: cta_url || null,
          desktop_image_bucket: desktop_image_path ? 'product-media' : null,
          desktop_image_path: desktop_image_path || null,
          mobile_image_bucket: mobile_image_path ? 'product-media' : null,
          mobile_image_path: mobile_image_path || null,
          display_order: Number(display_order) || 0,
          starts_at: starts_at || null,
          ends_at: ends_at || null,
          is_active: Boolean(is_active),
          created_by: req.admin.id,
        })
        .select()
        .single(),
      'Failed to create banner'
    );

    res.status(201).json({ banner });
  })
);

router.put(
  '/banners/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const {
      title,
      subtitle,
      cta_label,
      cta_url,
      desktop_image_path,
      mobile_image_path,
      display_order,
      starts_at,
      ends_at,
      is_active,
    } = req.body;

    if (!title?.trim()) throw new AppError('Banner title is required', 400);

    const supabase = getSupabaseAdmin();
    const banner = assertSupabaseOk(
      await supabase
        .from('homepage_banners')
        .update({
          title: title.trim(),
          subtitle: subtitle ?? null,
          cta_label: cta_label ?? null,
          cta_url: cta_url ?? null,
          desktop_image_bucket: desktop_image_path ? 'product-media' : null,
          desktop_image_path: desktop_image_path ?? null,
          mobile_image_bucket: mobile_image_path ? 'product-media' : null,
          mobile_image_path: mobile_image_path ?? null,
          display_order: Number(display_order) || 0,
          starts_at: starts_at || null,
          ends_at: ends_at || null,
          is_active: Boolean(is_active),
        })
        .eq('id', id)
        .select()
        .single(),
      'Failed to update banner'
    );

    res.json({ banner });
  })
);

router.delete(
  '/banners/:id',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    assertSupabaseOk(await supabase.from('homepage_banners').delete().eq('id', req.params.id), 'Failed to delete banner');
    res.json({ deleted: true });
  })
);

export default router;
