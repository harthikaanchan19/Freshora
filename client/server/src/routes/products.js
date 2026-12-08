import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';

const router = Router();
router.use(requireAdmin);

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new AppError('Only JPEG, PNG, and WebP images are allowed', 400));
    }
    cb(null, true);
  },
});

const PRODUCT_SELECT = `
  *,
  product_categories ( category_id, is_primary, categories:category_id ( id, name, slug ) ),
  product_variants ( * ),
  product_media ( * ),
  product_ingredients ( ingredient_id, percentage_or_note, display_order, ingredients:ingredient_id ( id, name, allergen_flag ) )
`;

function withPublicMediaUrls(supabase, product) {
  if (!product) return product;
  const media = (product.product_media || [])
    .slice()
    .sort((a, b) => a.display_order - b.display_order)
    .map((m) => {
      const { data } = supabase.storage.from(m.bucket_name || 'product-media').getPublicUrl(m.object_path);
      return { ...m, public_url: data?.publicUrl || null };
    });
  const variants = (product.product_variants || [])
    .slice()
    .sort((a, b) => a.display_order - b.display_order);
  return { ...product, product_media: media, product_variants: variants };
}

function sanitizeSearchTerm(raw) {
  return String(raw)
    .trim()
    .replace(/[,()]/g, ' ')
    .replace(/[%_\\]/g, (ch) => `\\${ch}`)
    .trim();
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { status, search, limit } = req.query;
    const supabase = getSupabaseAdmin();

    let query = supabase.from('products').select(PRODUCT_SELECT).order('created_at', { ascending: false });
    if (status && ['draft', 'active', 'archived'].includes(status)) {
      query = query.eq('status', status);
    }

    if (search && String(search).trim()) {
      const safeTerm = sanitizeSearchTerm(search);
      if (safeTerm) {
        const pattern = `%${safeTerm}%`;

        // Also match products by category name or variant SKU
        const [catMatchRes, variantMatchRes] = await Promise.all([
          supabase.from('categories').select('id').ilike('name', pattern).limit(20),
          supabase.from('product_variants').select('product_id').ilike('sku', pattern).limit(50),
        ]);

        const matchedIds = new Set(
          (variantMatchRes.data || []).map((v) => v.product_id).filter(Boolean)
        );

        const catIds = (catMatchRes.data || []).map((c) => c.id);
        if (catIds.length > 0) {
          const pcRes = await supabase
            .from('product_categories')
            .select('product_id')
            .in('category_id', catIds)
            .limit(100);
          (pcRes.data || []).forEach((pc) => {
            if (pc.product_id) matchedIds.add(pc.product_id);
          });
        }

        const orClauses = [
          `name.ilike.${pattern}`,
          `slug.ilike.${pattern}`,
          `sku.ilike.${pattern}`,
          `short_description.ilike.${pattern}`,
          `full_description.ilike.${pattern}`,
        ];
        if (matchedIds.size > 0) {
          orClauses.push(`id.in.(${Array.from(matchedIds).join(',')})`);
        }

        query = query.or(orClauses.join(','));
      }
    }

    if (limit !== undefined) {
      const limitNum = Math.min(50, Math.max(1, Number(limit) || 10));
      query = query.limit(limitNum);
    }

    const products = assertSupabaseOk(await query, 'Failed to fetch products');
    res.json({ products: products.map((p) => withPublicMediaUrls(supabase, p)) });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const resProduct = await supabase.from('products').select(PRODUCT_SELECT).eq('id', req.params.id).maybeSingle();
    const product = assertSupabaseOk(resProduct, 'Failed to fetch product');
    if (!product) throw new AppError('Product not found', 404);
    res.json({ product: withPublicMediaUrls(supabase, product) });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const {
      name,
      slug,
      sku,
      short_description,
      full_description,
      flavour_color_hex,
      status = 'draft',
      is_featured = false,
      is_bestseller = false,
      storage_instructions,
      shelf_life_info,
      freshness_info,
      nutrition_info,
      allergen_info,
      primary_supplier_id,
      seo_title,
      seo_description,
      hsn_code,
      gst_rate_percent,
      is_tax_inclusive,
      season_start_date,
      season_end_date,
      category_ids = [],
      ingredients = [],
    } = req.body;

    if (!name?.trim() || !slug?.trim()) {
      throw new AppError('Product name and slug are required', 400);
    }

    const cleanSeasonStart = season_start_date ? String(season_start_date).trim() : null;
    const cleanSeasonEnd = season_end_date ? String(season_end_date).trim() : null;
    if (cleanSeasonStart && cleanSeasonEnd && cleanSeasonEnd < cleanSeasonStart) {
      throw new AppError('Season End Date cannot be earlier than Season Start Date', 400);
    }

    const supabase = getSupabaseAdmin();
    const insertRes = await supabase
      .from('products')
      .insert({
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        sku: sku?.trim() || null,
        short_description: short_description || null,
        full_description: full_description || null,
        flavour_color_hex: flavour_color_hex || null,
        status,
        is_featured: Boolean(is_featured),
        is_bestseller: Boolean(is_bestseller),
        storage_instructions: storage_instructions || null,
        shelf_life_info: shelf_life_info || null,
        freshness_info: freshness_info || null,
        nutrition_info: nutrition_info || null,
        allergen_info: allergen_info || null,
        primary_supplier_id: primary_supplier_id || null,
        seo_title: seo_title || null,
        seo_description: seo_description || null,
        ...(hsn_code !== undefined ? { hsn_code: hsn_code?.trim() || null } : {}),
        ...(gst_rate_percent !== undefined && gst_rate_percent !== '' ? { gst_rate_percent: Number(gst_rate_percent) } : {}),
        ...(is_tax_inclusive !== undefined && is_tax_inclusive !== null ? { is_tax_inclusive: Boolean(is_tax_inclusive) } : {}),
        season_start_date: cleanSeasonStart,
        season_end_date: cleanSeasonEnd,
        created_by: req.admin.id,
        updated_by: req.admin.id,
      })
      .select()
      .single();

    const product = assertSupabaseOk(insertRes, 'Failed to create product');

    if (Array.isArray(category_ids) && category_ids.length > 0) {
      const rows = category_ids.map((catId, idx) => ({
        product_id: product.id,
        category_id: catId,
        is_primary: idx === 0,
      }));
      assertSupabaseOk(await supabase.from('product_categories').insert(rows), 'Failed to link categories');
    }

    if (Array.isArray(ingredients) && ingredients.length > 0) {
      const ingRows = ingredients.map((item, idx) => ({
        product_id: product.id,
        ingredient_id: item.ingredient_id,
        percentage_or_note: item.percentage_or_note || null,
        display_order: idx,
      }));
      assertSupabaseOk(await supabase.from('product_ingredients').insert(ingRows), 'Failed to link ingredients');
    }

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'product.create',
      entityType: 'products',
      entityId: product.id,
      summary: `Created product ${product.name}`,
      afterData: product,
    });

    const fullRes = await supabase.from('products').select(PRODUCT_SELECT).eq('id', product.id).single();
    res.status(201).json({ product: withPublicMediaUrls(supabase, assertSupabaseOk(fullRes)) });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const supabase = getSupabaseAdmin();
    const existingRes = await supabase.from('products').select('*').eq('id', id).maybeSingle();
    const existing = assertSupabaseOk(existingRes, 'Failed to look up product');
    if (!existing) throw new AppError('Product not found', 404);

    const {
      name,
      slug,
      sku,
      short_description,
      full_description,
      flavour_color_hex,
      status,
      is_featured,
      is_bestseller,
      storage_instructions,
      shelf_life_info,
      freshness_info,
      nutrition_info,
      allergen_info,
      primary_supplier_id,
      seo_title,
      seo_description,
      category_ids,
      ingredients,
    } = req.body;

    if (!name?.trim() || !slug?.trim()) {
      throw new AppError('Product name and slug are required', 400);
    }

    const cleanSeasonStart =
      req.body.season_start_date !== undefined
        ? req.body.season_start_date
          ? String(req.body.season_start_date).trim()
          : null
        : existing.season_start_date;
    const cleanSeasonEnd =
      req.body.season_end_date !== undefined
        ? req.body.season_end_date
          ? String(req.body.season_end_date).trim()
          : null
        : existing.season_end_date;

    if (cleanSeasonStart && cleanSeasonEnd && cleanSeasonEnd < cleanSeasonStart) {
      throw new AppError('Season End Date cannot be earlier than Season Start Date', 400);
    }

    const nextStatus = status || existing.status;
    const archivedAt = nextStatus === 'archived' ? existing.archived_at || new Date().toISOString() : null;

    const updated = assertSupabaseOk(
      await supabase
        .from('products')
        .update({
          name: name.trim(),
          slug: slug.trim().toLowerCase(),
          sku: sku?.trim() || null,
          short_description: short_description ?? null,
          full_description: full_description ?? null,
          flavour_color_hex: flavour_color_hex ?? null,
          status: nextStatus,
          is_featured: is_featured !== undefined ? Boolean(is_featured) : existing.is_featured,
          is_bestseller: is_bestseller !== undefined ? Boolean(is_bestseller) : existing.is_bestseller,
          storage_instructions: storage_instructions ?? null,
          shelf_life_info: shelf_life_info ?? null,
          freshness_info: freshness_info ?? null,
          nutrition_info: nutrition_info ?? null,
          allergen_info: allergen_info ?? null,
          primary_supplier_id: primary_supplier_id || null,
          seo_title: seo_title ?? null,
          seo_description: seo_description ?? null,
          ...(req.body.hsn_code !== undefined ? { hsn_code: req.body.hsn_code?.trim() || null } : {}),
          ...(req.body.gst_rate_percent !== undefined
            ? {
                gst_rate_percent:
                  req.body.gst_rate_percent === '' || req.body.gst_rate_percent === null
                    ? null
                    : Number(req.body.gst_rate_percent),
              }
            : {}),
          ...(req.body.is_tax_inclusive !== undefined
            ? {
                is_tax_inclusive:
                  req.body.is_tax_inclusive === null ? null : Boolean(req.body.is_tax_inclusive),
              }
            : {}),
          season_start_date: cleanSeasonStart,
          season_end_date: cleanSeasonEnd,
          archived_at: archivedAt,
          updated_by: req.admin.id,
        })
        .eq('id', id)
        .select()
        .single(),
      'Failed to update product'
    );

    if (Array.isArray(category_ids)) {
      await supabase.from('product_categories').delete().eq('product_id', id);
      if (category_ids.length > 0) {
        const rows = category_ids.map((catId, idx) => ({
          product_id: id,
          category_id: catId,
          is_primary: idx === 0,
        }));
        assertSupabaseOk(await supabase.from('product_categories').insert(rows), 'Failed to update categories');
      }
    }

    if (Array.isArray(ingredients)) {
      await supabase.from('product_ingredients').delete().eq('product_id', id);
      if (ingredients.length > 0) {
        const ingRows = ingredients.map((item, idx) => ({
          product_id: id,
          ingredient_id: item.ingredient_id,
          percentage_or_note: item.percentage_or_note || null,
          display_order: idx,
        }));
        assertSupabaseOk(await supabase.from('product_ingredients').insert(ingRows), 'Failed to update ingredients');
      }
    }

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'product.update',
      entityType: 'products',
      entityId: id,
      summary: `Updated product ${updated.name}`,
      beforeData: existing,
      afterData: updated,
    });

    const fullRes = await supabase.from('products').select(PRODUCT_SELECT).eq('id', id).single();
    res.json({ product: withPublicMediaUrls(supabase, assertSupabaseOk(fullRes)) });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const supabase = getSupabaseAdmin();

    const { data: existing } = await supabase
      .from('products')
      .select('id, name')
      .eq('id', id)
      .maybeSingle();

    if (!existing) throw new AppError('Product not found', 404);

    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) {
      if (error.code === '23503') {
        throw new AppError(
          'Cannot delete this product because it is referenced by existing orders. Archive it instead to hide it from the storefront.',
          409
        );
      }
      throw new AppError(error.message || 'Failed to delete product', 400);
    }

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'product.delete',
      entityType: 'products',
      entityId: id,
      summary: `Deleted product ${existing.name}`,
    });

    res.json({ deleted: true });
  })
);

router.patch(
  '/:id/archive',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { restore = false } = req.body;
    const supabase = getSupabaseAdmin();

    const updated = assertSupabaseOk(
      await supabase
        .from('products')
        .update({
          status: restore ? 'draft' : 'archived',
          archived_at: restore ? null : new Date().toISOString(),
          updated_by: req.admin.id,
        })
        .eq('id', id)
        .select()
        .single(),
      'Failed to update archive status'
    );

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: restore ? 'product.restore' : 'product.archive',
      entityType: 'products',
      entityId: id,
      summary: `${restore ? 'Restored' : 'Archived'} product ${updated.name}`,
    });

    res.json({ product: updated });
  })
);

// --- Variants ---
router.post(
  '/:id/variants',
  asyncHandler(async (req, res) => {
    const { id: productId } = req.params;
    const {
      variant_label,
      volume_ml,
      pack_quantity = 1,
      sku,
      selling_price,
      mrp,
      stock_quantity = 0,
      reorder_threshold = 0,
      is_default = false,
      is_active = true,
      display_order = 0,
    } = req.body;

    if (!variant_label?.trim() || !sku?.trim()) {
      throw new AppError('Variant label and SKU are required', 400);
    }
    if (Number(selling_price) < 0 || (mrp !== null && mrp !== undefined && mrp !== '' && Number(mrp) < Number(selling_price))) {
      throw new AppError('Selling price must be non-negative and cannot exceed MRP', 400);
    }

    const supabase = getSupabaseAdmin();
    if (is_default) {
      await supabase.from('product_variants').update({ is_default: false }).eq('product_id', productId);
    }

    const variant = assertSupabaseOk(
      await supabase
        .from('product_variants')
        .insert({
          product_id: productId,
          variant_label: variant_label.trim(),
          volume_ml: volume_ml ? Number(volume_ml) : null,
          pack_quantity: Number(pack_quantity) || 1,
          sku: sku.trim(),
          selling_price: Number(selling_price),
          mrp: mrp !== null && mrp !== undefined && mrp !== '' ? Number(mrp) : null,
          stock_quantity: 0, // Initial stock recorded via ledger below if > 0
          reorder_threshold: Number(reorder_threshold) || 0,
          is_default: Boolean(is_default),
          is_active: Boolean(is_active),
          display_order: Number(display_order) || 0,
        })
        .select()
        .single(),
      'Failed to create variant'
    );

    const initialQty = Number(stock_quantity) || 0;
    if (initialQty > 0) {
      assertSupabaseOk(
        await supabase.rpc('record_stock_movement', {
          p_variant_id: variant.id,
          p_quantity_delta: initialQty,
          p_reason: 'initial_stock',
          p_performed_by: req.admin.id,
          p_notes: 'Initial stock on variant creation',
        }),
        'Failed to record initial stock movement'
      );
      variant.stock_quantity = initialQty;
    }

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'variant.create',
      entityType: 'product_variants',
      entityId: variant.id,
      summary: `Created variant ${variant.variant_label} (${variant.sku})`,
      afterData: variant,
    });

    res.status(201).json({ variant });
  })
);

router.put(
  '/:productId/variants/:variantId',
  asyncHandler(async (req, res) => {
    const { productId, variantId } = req.params;
    const {
      variant_label,
      volume_ml,
      pack_quantity,
      sku,
      selling_price,
      mrp,
      reorder_threshold,
      is_default,
      is_active,
      display_order,
    } = req.body;

    if (!variant_label?.trim() || !sku?.trim()) {
      throw new AppError('Variant label and SKU are required', 400);
    }
    if (Number(selling_price) < 0 || (mrp !== null && mrp !== undefined && mrp !== '' && Number(mrp) < Number(selling_price))) {
      throw new AppError('Selling price must be non-negative and cannot exceed MRP', 400);
    }

    const supabase = getSupabaseAdmin();
    if (is_default) {
      await supabase.from('product_variants').update({ is_default: false }).eq('product_id', productId);
    }

    const variant = assertSupabaseOk(
      await supabase
        .from('product_variants')
        .update({
          variant_label: variant_label.trim(),
          volume_ml: volume_ml ? Number(volume_ml) : null,
          pack_quantity: Number(pack_quantity) || 1,
          sku: sku.trim(),
          selling_price: Number(selling_price),
          mrp: mrp !== null && mrp !== undefined && mrp !== '' ? Number(mrp) : null,
          reorder_threshold: Number(reorder_threshold) || 0,
          is_default: Boolean(is_default),
          is_active: is_active !== undefined ? Boolean(is_active) : true,
          display_order: Number(display_order) || 0,
        })
        .eq('id', variantId)
        .eq('product_id', productId)
        .select()
        .single(),
      'Failed to update variant'
    );

    res.json({ variant });
  })
);

router.delete(
  '/:productId/variants/:variantId',
  asyncHandler(async (req, res) => {
    const { productId, variantId } = req.params;
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from('product_variants')
      .delete()
      .eq('id', variantId)
      .eq('product_id', productId);

    if (error) {
      throw new AppError(
        'Cannot delete variant with existing stock movements or order history. Deactivate it instead.',
        409
      );
    }
    res.json({ deleted: true });
  })
);

// --- Product Media (Supabase Storage: product-media) ---
router.post(
  '/:id/media',
  upload.single('image'),
  asyncHandler(async (req, res) => {
    const { id: productId } = req.params;
    if (!req.file) throw new AppError('Image file is required', 400);

    const supabase = getSupabaseAdmin();
    const ext = path.extname(req.file.originalname || '.jpg').toLowerCase() || '.jpg';
    const objectPath = `products/${productId}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;

    const uploadRes = await supabase.storage.from('product-media').upload(objectPath, req.file.buffer, {
      contentType: req.file.mimetype,
      upsert: false,
    });
    if (uploadRes.error) {
      throw new AppError(`Storage upload failed: ${uploadRes.error.message}`, 500);
    }

    const isPrimary = req.body.is_primary === 'true' || req.body.is_primary === true;
    if (isPrimary) {
      await supabase.from('product_media').update({ is_primary: false }).eq('product_id', productId);
    }

    const media = assertSupabaseOk(
      await supabase
        .from('product_media')
        .insert({
          product_id: productId,
          bucket_name: 'product-media',
          object_path: objectPath,
          alt_text: req.body.alt_text || null,
          mime_type: req.file.mimetype,
          file_size_bytes: req.file.size,
          display_order: Number(req.body.display_order) || 0,
          is_primary: isPrimary,
        })
        .select()
        .single(),
      'Failed to save product media record'
    );

    const { data: pub } = supabase.storage.from('product-media').getPublicUrl(objectPath);
    res.status(201).json({ media: { ...media, public_url: pub?.publicUrl || null } });
  })
);

router.patch(
  '/:productId/media/:mediaId',
  asyncHandler(async (req, res) => {
    const { productId, mediaId } = req.params;
    const { alt_text, display_order, is_primary } = req.body;
    const supabase = getSupabaseAdmin();

    if (is_primary) {
      await supabase.from('product_media').update({ is_primary: false }).eq('product_id', productId);
    }

    const media = assertSupabaseOk(
      await supabase
        .from('product_media')
        .update({
          ...(alt_text !== undefined ? { alt_text } : {}),
          ...(display_order !== undefined ? { display_order: Number(display_order) } : {}),
          ...(is_primary !== undefined ? { is_primary: Boolean(is_primary) } : {}),
        })
        .eq('id', mediaId)
        .eq('product_id', productId)
        .select()
        .single(),
      'Failed to update media'
    );

    res.json({ media });
  })
);

router.delete(
  '/:productId/media/:mediaId',
  asyncHandler(async (req, res) => {
    const { productId, mediaId } = req.params;
    const supabase = getSupabaseAdmin();

    const existing = assertSupabaseOk(
      await supabase.from('product_media').select('*').eq('id', mediaId).eq('product_id', productId).maybeSingle(),
      'Failed to look up media'
    );
    if (!existing) throw new AppError('Media record not found', 404);

    await supabase.storage.from(existing.bucket_name || 'product-media').remove([existing.object_path]);
    assertSupabaseOk(await supabase.from('product_media').delete().eq('id', mediaId), 'Failed to delete media');

    res.json({ deleted: true });
  })
);

export default router;
