import crypto from 'crypto';
import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { optionalCustomer } from '../middleware/customerAuth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';

const router = Router();

const STORE_PRODUCT_SELECT = `
  id, name, slug, sku, short_description, full_description, flavour_color_hex,
  status, is_featured, is_bestseller, storage_instructions, shelf_life_info,
  freshness_info, nutrition_info, allergen_info, seo_title, seo_description,
  season_start_date, season_end_date, created_at,
  product_categories ( category_id, is_primary, categories:category_id ( id, name, slug ) ),
  product_variants ( id, variant_label, volume_ml, pack_quantity, sku, selling_price, mrp, stock_quantity, is_default, is_active, display_order ),
  product_media ( id, bucket_name, object_path, alt_text, display_order, is_primary ),
  product_ingredients ( ingredient_id, percentage_or_note, display_order, ingredients:ingredient_id ( id, name, description, allergen_flag, allergen_note ) )
`;

function formatStoreProduct(supabase, product) {
  if (!product) return null;
  const media = (product.product_media || [])
    .slice()
    .sort((a, b) => a.display_order - b.display_order)
    .map((m) => {
      const { data } = supabase.storage
        .from(m.bucket_name || 'product-media')
        .getPublicUrl(m.object_path);
      return { ...m, public_url: data?.publicUrl || null };
    });

  const variants = (product.product_variants || [])
    .filter((v) => v.is_active)
    .slice()
    .sort((a, b) => a.display_order - b.display_order);

  return {
    ...product,
    product_media: media,
    product_variants: variants,
  };
}

async function attachReviewSummaries(supabase, productsList = []) {
  if (!Array.isArray(productsList) || productsList.length === 0) return productsList;
  const ids = Array.from(new Set(productsList.map((p) => p.id).filter(Boolean)));
  if (ids.length === 0) return productsList;

  const { data: revRows, error } = await supabase
    .from('product_reviews')
    .select('product_id, rating')
    .in('product_id', ids)
    .eq('moderation_status', 'approved');

  if (error || !Array.isArray(revRows)) return productsList;

  const stats = {};
  for (const r of revRows) {
    if (!stats[r.product_id]) stats[r.product_id] = { sum: 0, count: 0 };
    stats[r.product_id].sum += Number(r.rating || 0);
    stats[r.product_id].count += 1;
  }

  return productsList.map((p) => {
    const s = stats[p.id];
    return {
      ...p,
      review_count: s ? s.count : 0,
      average_rating: s && s.count > 0 ? Number((s.sum / s.count).toFixed(1)) : null,
    };
  });
}

export function hasAvailableStock(product) {
  return (product?.product_variants || []).some(
    (v) => v && v.is_active !== false && Number(v.stock_quantity) > 0
  );
}

function sanitizeSearchTerm(raw) {
  return String(raw)
    .trim()
    .replace(/[,()]/g, ' ')
    .replace(/[%_\\]/g, (ch) => `\\${ch}`)
    .trim();
}

router.get(
  '/home',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const nowIso = new Date().toISOString();
    const localDate = resolveLocalDate(req.query.local_date);

    const [bannersRes, categoriesRes, productsRes, brandRes, bizRes] = await Promise.all([
      supabase
        .from('homepage_banners')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true }),
      supabase
        .from('categories')
        .select('id, parent_id, name, slug, description, image_bucket, image_object_path, icon_name, display_order')
        .eq('is_active', true)
        .order('display_order', { ascending: true })
        .order('name', { ascending: true }),
      supabase
        .from('products')
        .select(STORE_PRODUCT_SELECT)
        .eq('status', 'active')
        .order('created_at', { ascending: false }),
      supabase
        .from('brand_profile')
        .select('brand_name, tagline, description, support_email, support_phone, city, state, country, website_url, instagram_url, facebook_url')
        .limit(1)
        .maybeSingle(),
      supabase
        .from('business_settings')
        .select('store_display_name, currency_code, announcement_text, announcement_is_active')
        .limit(1)
        .maybeSingle(),
    ]);

    const rawBanners = (bannersRes.data || []).filter((b) => {
      if (b.starts_at && b.starts_at > nowIso) return false;
      if (b.ends_at && b.ends_at < nowIso) return false;
      return true;
    });

    const banners = rawBanners.map((b) => ({
      ...b,
      desktop_image_url: b.desktop_image_path
        ? supabase.storage.from(b.desktop_image_bucket || 'product-media').getPublicUrl(b.desktop_image_path).data?.publicUrl
        : null,
      mobile_image_url: b.mobile_image_path
        ? supabase.storage.from(b.mobile_image_bucket || 'product-media').getPublicUrl(b.mobile_image_path).data?.publicUrl
        : null,
    }));

    const categories = (categoriesRes.data || []).map((c) => ({
      ...c,
      image_url: c.image_object_path
        ? supabase.storage.from(c.image_bucket || 'product-media').getPublicUrl(c.image_object_path).data?.publicUrl
        : null,
    }));

    const inStockActive = (productsRes.data || [])
      .map((p) => formatStoreProduct(supabase, p))
      .filter((p) => hasAvailableStock(p) && isWithinSeasonalWindow(p, localDate));

    const activeProducts = await attachReviewSummaries(supabase, inStockActive);
    const bestsellers = activeProducts.filter((p) => p.is_bestseller).slice(0, 8);
    const featured = activeProducts.filter((p) => p.is_featured).slice(0, 8);

    res.json({
      banners,
      categories,
      bestsellers: bestsellers.length > 0 ? bestsellers : activeProducts.slice(0, 8),
      featured,
      brand: brandRes.data || null,
      business: bizRes.data || null,
    });
  })
);

router.get(
  '/categories',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const localDate = resolveLocalDate(req.query.local_date);
    const [catRes, pcRes] = await Promise.all([
      supabase
        .from('categories')
        .select('id, parent_id, name, slug, description, image_bucket, image_object_path, icon_name, display_order')
        .eq('is_active', true)
        .order('display_order', { ascending: true })
        .order('name', { ascending: true }),
      supabase
        .from('product_categories')
        .select(
          'category_id, product_id, products:product_id ( id, status, season_start_date, season_end_date, product_variants ( id, stock_quantity, is_active ) )'
        ),
    ]);

    const categoryProductIds = {};
    (pcRes.data || []).forEach((row) => {
      const prod = row.products;
      if (
        prod?.status === 'active' &&
        hasAvailableStock(prod) &&
        isWithinSeasonalWindow(prod, localDate)
      ) {
        if (!categoryProductIds[row.category_id]) categoryProductIds[row.category_id] = new Set();
        categoryProductIds[row.category_id].add(row.product_id || prod.id);
      }
    });

    const categories = (assertSupabaseOk(catRes, 'Failed to fetch categories') || []).map((c) => ({
      ...c,
      product_count: categoryProductIds[c.id]?.size || 0,
      image_url: c.image_object_path
        ? supabase.storage.from(c.image_bucket || 'product-media').getPublicUrl(c.image_object_path).data?.publicUrl
        : null,
    }));

    res.json({ categories });
  })
);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function resolveLocalDate(rawDate) {
  const str = String(rawDate || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  return new Date().toISOString().slice(0, 10);
}

export function isWithinSeasonalWindow(product, localDate) {
  if (product.season_start_date && localDate < product.season_start_date) {
    return false;
  }
  if (product.season_end_date && localDate > product.season_end_date) {
    return false;
  }
  return true;
}

router.get(
  '/seasonal',
  asyncHandler(async (req, res) => {
    const localDate = resolveLocalDate(req.query.local_date);
    const supabase = getSupabaseAdmin();

    const { data: seasonalCat } = await supabase
      .from('categories')
      .select('id')
      .eq('slug', 'seasonal-juice')
      .eq('is_active', true)
      .maybeSingle();

    if (!seasonalCat) {
      return res.json({ seasonalProducts: [], localDate });
    }

    const { data: pcRows } = await supabase
      .from('product_categories')
      .select('product_id')
      .eq('category_id', seasonalCat.id);

    const productIds = Array.from(new Set((pcRows || []).map((r) => r.product_id)));
    if (productIds.length === 0) {
      return res.json({ seasonalProducts: [], localDate });
    }

    const { data: rawProducts, error } = await supabase
      .from('products')
      .select(STORE_PRODUCT_SELECT)
      .in('id', productIds)
      .eq('status', 'active')
      .order('created_at', { ascending: false });

    if (error) {
      throw new AppError(error.message || 'Failed to fetch seasonal juices', 500);
    }

    const formatted = (rawProducts || [])
      .map((p) => formatStoreProduct(supabase, p))
      .filter((p) => hasAvailableStock(p) && isWithinSeasonalWindow(p, localDate));

    const seasonalProducts = await attachReviewSummaries(supabase, formatted);
    res.json({ seasonalProducts, localDate });
  })
);

router.get(
  '/products',
  asyncHandler(async (req, res) => {
    const {
      search,
      category,
      min_price,
      max_price,
      in_stock,
      sort = 'newest',
      page = 1,
      limit = 12,
      local_date,
    } = req.query;
    const localDate = resolveLocalDate(local_date);

    const supabase = getSupabaseAdmin();
    let query = supabase.from('products').select(STORE_PRODUCT_SELECT).eq('status', 'active');

    let categoryFilterProductIds = null;
    if (category && String(category).trim()) {
      const catInput = String(category).trim();
      const catQuery = supabase
        .from('categories')
        .select('id')
        .eq('is_active', true);

      const { data: cat, error: catError } = UUID_REGEX.test(catInput)
        ? await catQuery.eq('id', catInput).maybeSingle()
        : await catQuery.eq('slug', catInput.toLowerCase()).maybeSingle();

      if (catError) {
        throw new AppError(catError.message || 'Failed to resolve category', 400);
      }

      if (!cat) {
        return res.json({ products: [], total: 0, page: 1, limit: Number(limit) || 12 });
      }

      const { data: childCats } = await supabase
        .from('categories')
        .select('id')
        .eq('parent_id', cat.id)
        .eq('is_active', true);

      const targetCatIds = [cat.id, ...(childCats || []).map((c) => c.id)];
      const { data: pcRows } = await supabase
        .from('product_categories')
        .select('product_id')
        .in('category_id', targetCatIds);

      categoryFilterProductIds = [...new Set((pcRows || []).map((r) => r.product_id))];
      if (categoryFilterProductIds.length === 0) {
        return res.json({ products: [], total: 0, page: 1, limit: Number(limit) || 12 });
      }
      query = query.in('id', categoryFilterProductIds);
    }

    if (search && String(search).trim()) {
      const safeTerm = sanitizeSearchTerm(search);
      if (safeTerm) {
        const pattern = `%${safeTerm}%`;
        const [catMatchRes, variantMatchRes] = await Promise.all([
          supabase.from('categories').select('id').ilike('name', pattern).eq('is_active', true).limit(20),
          supabase.from('product_variants').select('product_id').ilike('sku', pattern).eq('is_active', true).limit(50),
        ]);

        const matchedIds = new Set((variantMatchRes.data || []).map((v) => v.product_id).filter(Boolean));
        const catIds = (catMatchRes.data || []).map((c) => c.id);
        if (catIds.length > 0) {
          const pcRes = await supabase.from('product_categories').select('product_id').in('category_id', catIds);
          (pcRes.data || []).forEach((pc) => pc.product_id && matchedIds.add(pc.product_id));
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

    const rawProducts = assertSupabaseOk(await query, 'Failed to fetch products');
    let products = rawProducts
      .map((p) => formatStoreProduct(supabase, p))
      .filter((p) => hasAvailableStock(p) && isWithinSeasonalWindow(p, localDate));

    // Apply variant-level price & stock filters cleanly
    const minP = min_price !== undefined && min_price !== '' ? Number(min_price) : null;
    const maxP = max_price !== undefined && max_price !== '' ? Number(max_price) : null;
    const onlyInStock = in_stock === 'true';

    if (minP !== null && maxP !== null && minP > maxP) {
      throw new AppError('Minimum price cannot exceed maximum price', 400);
    }

    products = products.filter((p) => {
      const variants = p.product_variants || [];
      if (onlyInStock && !hasAvailableStock(p)) return false;
      if (minP !== null || maxP !== null) {
        if (variants.length === 0) return false;
        const minVarPrice = Math.min(...variants.map((v) => Number(v.selling_price)));
        if (minP !== null && minVarPrice < minP) return false;
        if (maxP !== null && minVarPrice > maxP) return false;
      }
      return true;
    });

    const getSortPrice = (p) => {
      const variants = p.product_variants || [];
      const def = variants.find((v) => v.is_default) || variants[0];
      return def ? Number(def.selling_price) : null;
    };

    if (sort === 'price_asc') {
      products.sort((a, b) => (getSortPrice(a) ?? Infinity) - (getSortPrice(b) ?? Infinity));
    } else if (sort === 'price_desc') {
      products.sort((a, b) => (getSortPrice(b) ?? -Infinity) - (getSortPrice(a) ?? -Infinity));
    } else if (sort === 'name_asc') {
      products.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === 'name_desc') {
      products.sort((a, b) => b.name.localeCompare(a.name));
    } else if (sort === 'oldest') {
      products.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    } else {
      products.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(48, Math.max(1, Number(limit) || 12));
    const total = products.length;
    const paginated = await attachReviewSummaries(
      supabase,
      products.slice((pageNum - 1) * limitNum, pageNum * limitNum)
    );

    res.json({ products: paginated, total, page: pageNum, limit: limitNum });
  })
);

router.get(
  '/products/:slug',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const localDate = resolveLocalDate(req.query.local_date);
    const { data: rawProduct, error } = await supabase
      .from('products')
      .select(STORE_PRODUCT_SELECT)
      .eq('slug', req.params.slug)
      .eq('status', 'active')
      .maybeSingle();

    if (error) throw new AppError(error.message, 400);
    if (!rawProduct) throw new AppError('Product not found', 404);

    const product = formatStoreProduct(supabase, rawProduct);

    // Fetch approved reviews if table exists
    let reviews = [];
    const reviewsRes = await supabase
      .from('product_reviews')
      .select('id, rating, title, comment, is_verified_purchase, created_at, customers:customer_id ( full_name )')
      .eq('product_id', product.id)
      .eq('moderation_status', 'approved')
      .order('created_at', { ascending: false });

    if (!reviewsRes.error && Array.isArray(reviewsRes.data)) {
      reviews = reviewsRes.data;
    }

    const reviewCount = reviews.length;
    const averageRating =
      reviewCount > 0
        ? Number((reviews.reduce((s, r) => s + Number(r.rating), 0) / reviewCount).toFixed(1))
        : null;

    // Fetch related active, in-stock products
    const { data: relatedRaw } = await supabase
      .from('products')
      .select(STORE_PRODUCT_SELECT)
      .eq('status', 'active')
      .neq('id', product.id)
      .order('created_at', { ascending: false })
      .limit(24);

    const relatedEligible = (relatedRaw || [])
      .map((p) => formatStoreProduct(supabase, p))
      .filter((p) => hasAvailableStock(p) && isWithinSeasonalWindow(p, localDate))
      .slice(0, 4);

    const relatedProducts = await attachReviewSummaries(supabase, relatedEligible);

    res.json({
      product,
      reviews,
      reviewSummary: { count: reviewCount, averageRating },
      relatedProducts,
    });
  })
);

router.get(
  '/ingredients',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseAdmin();
    const ingredients = assertSupabaseOk(
      await supabase
        .from('ingredients')
        .select('id, name, description, allergen_flag, allergen_note')
        .eq('is_active', true)
        .order('name', { ascending: true }),
      'Failed to fetch ingredients'
    );
    res.json({ ingredients: ingredients || [] });
  })
);

router.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseAdmin();
    const [brandRes, bizRes, shipRes, zonesRes] = await Promise.all([
      supabase
        .from('brand_profile')
        .select('brand_name, tagline, description, support_email, support_phone, city, state, country, website_url, instagram_url, facebook_url')
        .limit(1)
        .maybeSingle(),
      supabase
        .from('business_settings')
        .select('store_display_name, currency_code, timezone, announcement_text, announcement_is_active')
        .limit(1)
        .maybeSingle(),
      supabase
        .from('shipping_settings')
        .select('is_home_delivery_enabled, is_store_pickup_enabled, default_delivery_charge, free_delivery_threshold, delivery_time_slots, delivery_notes, is_configured')
        .limit(1)
        .maybeSingle(),
      supabase
        .from('serviceable_zones')
        .select('id, area_name, postal_code, city, state, delivery_charge_override')
        .eq('is_active', true)
        .order('area_name', { ascending: true }),
    ]);

    res.json({
      brand: brandRes.data || null,
      business: bizRes.data || null,
      shipping: shipRes.error ? null : shipRes.data || null,
      serviceableZones: zonesRes.error ? [] : zonesRes.data || [],
    });
  })
);

router.post(
  '/newsletter',
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new AppError('Please enter a valid email address', 400);
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from('newsletter_subscribers')
      .upsert({ email, is_subscribed: true }, { onConflict: 'email' });

    if (error) {
      throw new AppError(error.message || 'Could not subscribe right now', 400);
    }
    res.status(201).json({ subscribed: true, email });
  })
);

const ALLOWED_CONTACT_SUBJECTS = new Set([
  'Product Enquiry',
  'Bulk or Party Orders',
  'Order Support',
  'Delivery Question',
  'Feedback',
  'Other',
]);

router.post(
  '/contact',
  optionalCustomer,
  asyncHandler(async (req, res) => {
    const fullName = String(req.body?.full_name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const rawPhone = req.body?.phone ? String(req.body.phone).trim() : '';
    const subject = String(req.body?.subject || '').trim();
    const message = String(req.body?.message || '').trim();

    if (fullName.length < 2 || fullName.length > 120) {
      throw new AppError('Please enter your full name (2–120 characters).', 400);
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new AppError('Please enter a valid email address.', 400);
    }
    if (rawPhone) {
      const digits = rawPhone.replace(/\D/g, '');
      if (!/^[\d\s+\-()]{7,20}$/.test(rawPhone) || digits.length < 7 || digits.length > 15) {
        throw new AppError('Please enter a valid phone number.', 400);
      }
    }
    if (!ALLOWED_CONTACT_SUBJECTS.has(subject)) {
      throw new AppError('Please select a valid subject.', 400);
    }
    if (message.length < 10 || message.length > 2000) {
      throw new AppError('Please enter a message between 10 and 2000 characters.', 400);
    }

    const fingerprint = crypto
      .createHash('sha256')
      .update(`${email}|${subject}|${message.toLowerCase()}`)
      .digest('hex');

    const supabase = getSupabaseAdmin();
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();

    const { data: recentDuplicate, error: dupErr } = await supabase
      .from('contact_messages')
      .select('id')
      .eq('submission_fingerprint', fingerprint)
      .gte('created_at', fiveMinutesAgo)
      .limit(1)
      .maybeSingle();

    if (dupErr) {
      throw new AppError('Could not verify your submission. Please try again.', 500);
    }
    if (recentDuplicate) {
      throw new AppError('We already received this message recently. Our team will get back to you soon.', 409);
    }

    const inserted = assertSupabaseOk(
      await supabase
        .from('contact_messages')
        .insert({
          customer_id: req.customer?.id || null,
          full_name: fullName,
          email,
          phone: rawPhone || null,
          subject,
          message,
          status: 'new',
          submission_fingerprint: fingerprint,
        })
        .select('id, created_at')
        .single(),
      'Failed to send your message. Please try again.'
    );

    res.status(201).json({
      submitted: true,
      id: inserted.id,
      created_at: inserted.created_at,
    });
  })
);

export default router;
