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
    const result = await supabase
      .from('categories')
      .select('*')
      .order('display_order', { ascending: true })
      .order('name', { ascending: true });

    res.json({ categories: assertSupabaseOk(result, 'Failed to fetch categories') });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { name, slug, parent_id, description, icon_name, display_order, is_active, seo_title, seo_description } = req.body;
    if (!name?.trim() || !slug?.trim()) {
      throw new AppError('Category name and slug are required', 400);
    }

    const supabase = getSupabaseAdmin();
    const result = await supabase
      .from('categories')
      .insert({
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        parent_id: parent_id || null,
        description: description || null,
        icon_name: icon_name || null,
        display_order: Number.isFinite(Number(display_order)) ? Number(display_order) : 0,
        is_active: is_active !== undefined ? Boolean(is_active) : true,
        seo_title: seo_title || null,
        seo_description: seo_description || null,
      })
      .select()
      .single();

    const category = assertSupabaseOk(result, 'Failed to create category');
    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'category.create',
      entityType: 'categories',
      entityId: category.id,
      summary: `Created category ${category.name}`,
      afterData: category,
    });

    res.status(201).json({ category });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { name, slug, parent_id, description, icon_name, display_order, is_active, seo_title, seo_description } = req.body;

    if (!name?.trim() || !slug?.trim()) {
      throw new AppError('Category name and slug are required', 400);
    }
    if (parent_id && parent_id === id) {
      throw new AppError('A category cannot be its own parent', 400);
    }

    const supabase = getSupabaseAdmin();
    const existingRes = await supabase.from('categories').select('*').eq('id', id).maybeSingle();
    const existing = assertSupabaseOk(existingRes, 'Failed to look up category');
    if (!existing) throw new AppError('Category not found', 404);

    const result = await supabase
      .from('categories')
      .update({
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        parent_id: parent_id || null,
        description: description ?? null,
        icon_name: icon_name ?? null,
        display_order: Number.isFinite(Number(display_order)) ? Number(display_order) : 0,
        is_active: is_active !== undefined ? Boolean(is_active) : existing.is_active,
        seo_title: seo_title ?? null,
        seo_description: seo_description ?? null,
      })
      .eq('id', id)
      .select()
      .single();

    const category = assertSupabaseOk(result, 'Failed to update category');
    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'category.update',
      entityType: 'categories',
      entityId: id,
      summary: `Updated category ${category.name}`,
      beforeData: existing,
      afterData: category,
    });

    res.json({ category });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const supabase = getSupabaseAdmin();

    const existingRes = await supabase.from('categories').select('*').eq('id', id).maybeSingle();
    const existing = assertSupabaseOk(existingRes, 'Failed to look up category');
    if (!existing) throw new AppError('Category not found', 404);

    const result = await supabase.from('categories').delete().eq('id', id);
    if (result.error) {
      throw new AppError(
        'Cannot delete category that is linked to products or subcategories. Deactivate it instead.',
        409
      );
    }

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'category.delete',
      entityType: 'categories',
      entityId: id,
      summary: `Deleted category ${existing.name}`,
      beforeData: existing,
    });

    res.json({ deleted: true });
  })
);

export default router;
