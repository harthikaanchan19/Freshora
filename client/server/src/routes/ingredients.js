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
    const result = await supabase.from('ingredients').select('*').order('name', { ascending: true });
    res.json({ ingredients: assertSupabaseOk(result, 'Failed to fetch ingredients') });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const {
      name,
      product_id = null,
      description,
      allergen_flag = false,
      allergen_note,
      is_active = true,
    } = req.body;
    const trimmedName = String(name || '').trim();
    if (!trimmedName) throw new AppError('Ingredient name is required', 400);

    const supabase = getSupabaseAdmin();

    if (product_id) {
      const { data: productRow, error: prodErr } = await supabase
        .from('products')
        .select('id, name')
        .eq('id', product_id)
        .maybeSingle();
      if (prodErr || !productRow) {
        throw new AppError('Selected product was not found', 404);
      }
    }

    const { data: dup } = await supabase
      .from('ingredients')
      .select('id, name')
      .ilike('name', trimmedName)
      .limit(1)
      .maybeSingle();
    if (dup) {
      throw new AppError(`Ingredient "${dup.name}" already exists.`, 409);
    }

    const result = await supabase
      .from('ingredients')
      .insert({
        name: trimmedName,
        description: description || null,
        allergen_flag: Boolean(allergen_flag),
        allergen_note: allergen_note || null,
        is_active: Boolean(is_active),
      })
      .select()
      .single();

    const ingredient = assertSupabaseOk(result, 'Failed to create ingredient');

    if (product_id) {
      assertSupabaseOk(
        await supabase
          .from('product_ingredients')
          .upsert(
            {
              product_id,
              ingredient_id: ingredient.id,
              percentage_or_note: null,
              display_order: 0,
            },
            { onConflict: 'product_id,ingredient_id', ignoreDuplicates: true }
          ),
        'Failed to link ingredient to selected product'
      );
    }

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'ingredient.create',
      entityType: 'ingredients',
      entityId: ingredient.id,
      summary: `Created ingredient ${ingredient.name}${product_id ? ` (linked to product ${product_id})` : ''}`,
      afterData: { ...ingredient, product_id },
    });

    res.status(201).json({ ingredient });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { name, description, allergen_flag, allergen_note, is_active } = req.body;
    if (!name?.trim()) throw new AppError('Ingredient name is required', 400);

    const supabase = getSupabaseAdmin();
    const result = await supabase
      .from('ingredients')
      .update({
        name: name.trim(),
        description: description ?? null,
        allergen_flag: allergen_flag !== undefined ? Boolean(allergen_flag) : false,
        allergen_note: allergen_note ?? null,
        is_active: is_active !== undefined ? Boolean(is_active) : true,
      })
      .eq('id', id)
      .select()
      .single();

    const ingredient = assertSupabaseOk(result, 'Failed to update ingredient');
    res.json({ ingredient });
  })
);

export default router;
