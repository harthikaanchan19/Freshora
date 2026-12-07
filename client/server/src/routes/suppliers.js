import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';

const router = Router();
router.use(requireAdmin);

export const SUPPLIER_TYPES = [
  'fruits',
  'vegetables_herbs',
  'dairy_products',
  'sweeteners',
  'beverage_ingredients',
  'bottles',
  'bottle_caps_closures',
  'labels_seals',
  'packaging_materials',
  'processing_supplies',
  // Legacy types preserved for backwards compatibility
  'ingredient',
  'bottle',
  'cap',
  'label',
  'packaging',
  'other',
];

function validateSupplierPayload(body, { isCreate = false } = {}) {
  const { name, supplier_type, email, phone, postal_code } = body;

  if (isCreate && (!name || !String(name).trim())) {
    throw new AppError('Supplier Name is required', 400);
  }
  if (name !== undefined && !String(name).trim()) {
    throw new AppError('Supplier Name cannot be empty', 400);
  }
  if (isCreate && (!supplier_type || !SUPPLIER_TYPES.includes(supplier_type))) {
    throw new AppError('Valid Supplier Type is required', 400);
  }
  if (supplier_type !== undefined && !SUPPLIER_TYPES.includes(supplier_type)) {
    throw new AppError(`Invalid supplier_type. Allowed: ${SUPPLIER_TYPES.join(', ')}`, 400);
  }
  if (email && String(email).trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
    throw new AppError('Please enter a valid Email Address', 400);
  }
  if (phone && String(phone).trim() && String(phone).trim().length < 7) {
    throw new AppError('Please enter a valid Phone Number', 400);
  }
  if (postal_code && String(postal_code).trim() && !/^[0-9]{4,10}$/.test(String(postal_code).trim())) {
    throw new AppError('PIN Code must be 4 to 10 digits', 400);
  }
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search, supplier_type, status, page, limit } = req.query;
    const supabase = getSupabaseAdmin();

    let query = supabase
      .from('suppliers')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false });

    if (search && String(search).trim()) {
      const term = String(search).trim();
      query = query.or(`name.ilike.%${term}%,contact_person.ilike.%${term}%,city.ilike.%${term}%`);
    }
    if (supplier_type && SUPPLIER_TYPES.includes(supplier_type)) {
      query = query.eq('supplier_type', supplier_type);
    }
    if (status === 'active') {
      query = query.eq('is_active', true);
    } else if (status === 'inactive') {
      query = query.eq('is_active', false);
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = limit ? Math.min(100, Math.max(1, Number(limit))) : null;
    if (limitNum) {
      const from = (pageNum - 1) * limitNum;
      query = query.range(from, from + limitNum - 1);
    }

    const { data, error, count } = await query;
    if (error) {
      throw new AppError(error.message || 'Failed to fetch suppliers', 400);
    }

    res.json({
      suppliers: data || [],
      total: count ?? (data || []).length,
      page: pageNum,
      limit: limitNum,
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const supplier = assertSupabaseOk(
      await supabase.from('suppliers').select('*').eq('id', req.params.id).maybeSingle(),
      'Failed to fetch supplier'
    );
    if (!supplier) throw new AppError('Supplier not found', 404);

    const linkedProducts = assertSupabaseOk(
      await supabase.from('products').select('id, name, status').eq('primary_supplier_id', supplier.id),
      'Failed to fetch linked products'
    );

    res.json({ supplier, linkedProducts: linkedProducts || [] });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    validateSupplierPayload(req.body, { isCreate: true });

    const {
      name,
      supplier_type,
      contact_person,
      email,
      phone,
      address,
      city,
      state,
      postal_code,
      gstin,
      notes,
      is_active = true,
    } = req.body;

    const supabase = getSupabaseAdmin();
    const result = await supabase
      .from('suppliers')
      .insert({
        name: String(name).trim(),
        supplier_type,
        contact_person: contact_person?.trim() || null,
        email: email?.trim() || null,
        phone: phone?.trim() || null,
        address: address?.trim() || null,
        city: city?.trim() || null,
        state: state?.trim() || null,
        postal_code: postal_code?.trim() || null,
        gstin: gstin?.trim().toUpperCase() || null,
        notes: notes?.trim() || null,
        is_active: Boolean(is_active),
      })
      .select()
      .single();

    const supplier = assertSupabaseOk(result, 'Failed to create supplier');
    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'supplier.create',
      entityType: 'suppliers',
      entityId: supplier.id,
      summary: `Created supplier ${supplier.name}`,
      afterData: supplier,
    });

    res.status(201).json({ supplier });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    validateSupplierPayload(req.body, { isCreate: false });

    const supabase = getSupabaseAdmin();
    const existing = assertSupabaseOk(
      await supabase.from('suppliers').select('*').eq('id', id).maybeSingle(),
      'Failed to look up supplier'
    );
    if (!existing) throw new AppError('Supplier not found', 404);

    const {
      name,
      supplier_type,
      contact_person,
      email,
      phone,
      address,
      city,
      state,
      postal_code,
      gstin,
      notes,
      is_active,
    } = req.body;

    const result = await supabase
      .from('suppliers')
      .update({
        name: name !== undefined ? String(name).trim() : existing.name,
        supplier_type: supplier_type || existing.supplier_type,
        contact_person: contact_person !== undefined ? contact_person?.trim() || null : existing.contact_person,
        email: email !== undefined ? email?.trim() || null : existing.email,
        phone: phone !== undefined ? phone?.trim() || null : existing.phone,
        address: address !== undefined ? address?.trim() || null : existing.address,
        city: city !== undefined ? city?.trim() || null : existing.city,
        state: state !== undefined ? state?.trim() || null : existing.state,
        postal_code: postal_code !== undefined ? postal_code?.trim() || null : existing.postal_code,
        gstin: gstin !== undefined ? gstin?.trim().toUpperCase() || null : existing.gstin,
        notes: notes !== undefined ? notes?.trim() || null : existing.notes,
        is_active: is_active !== undefined ? Boolean(is_active) : existing.is_active,
      })
      .eq('id', id)
      .select()
      .single();

    const supplier = assertSupabaseOk(result, 'Failed to update supplier');
    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'supplier.update',
      entityType: 'suppliers',
      entityId: id,
      summary: `Updated supplier ${supplier.name}`,
      beforeData: existing,
      afterData: supplier,
    });

    res.json({ supplier });
  })
);

router.patch(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { is_active } = req.body;
    if (typeof is_active !== 'boolean') {
      throw new AppError('is_active boolean is required', 400);
    }

    const supabase = getSupabaseAdmin();
    const existing = assertSupabaseOk(
      await supabase.from('suppliers').select('*').eq('id', id).maybeSingle(),
      'Failed to look up supplier'
    );
    if (!existing) throw new AppError('Supplier not found', 404);

    const supplier = assertSupabaseOk(
      await supabase.from('suppliers').update({ is_active }).eq('id', id).select().single(),
      'Failed to update supplier status'
    );

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: is_active ? 'supplier.activate' : 'supplier.deactivate',
      entityType: 'suppliers',
      entityId: id,
      summary: `${is_active ? 'Activated' : 'Deactivated'} supplier ${supplier.name}`,
      beforeData: { is_active: existing.is_active },
      afterData: { is_active },
    });

    res.json({ supplier });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const supabase = getSupabaseAdmin();

    const existing = assertSupabaseOk(
      await supabase.from('suppliers').select('*').eq('id', id).maybeSingle(),
      'Failed to look up supplier'
    );
    if (!existing) throw new AppError('Supplier not found', 404);

    const delRes = await supabase.from('suppliers').delete().eq('id', id);
    if (delRes.error) {
      throw new AppError(delRes.error.message || 'Failed to delete supplier', 400);
    }

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'supplier.delete',
      entityType: 'suppliers',
      entityId: id,
      summary: `Deleted supplier ${existing.name}`,
      beforeData: existing,
    });

    res.json({ deleted: true });
  })
);

export default router;
