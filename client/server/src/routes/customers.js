import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';
import {
  assertDeleteAllConfirmed,
  deleteAllFromTable,
  deleteOrderDependentRows,
} from '../utils/deleteAllHelper.js';

const router = Router();
router.use(requireAdmin);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search } = req.query;
    const supabase = getSupabaseAdmin();

    let query = supabase
      .from('customers')
      .select('id, full_name, email, phone, account_status, created_at, updated_at')
      .order('created_at', { ascending: false });

    if (search && String(search).trim()) {
      const term = String(search).trim();
      query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%,phone.ilike.%${term}%`);
    }

    const customers = assertSupabaseOk(await query, 'Failed to fetch customers');
    res.json({ customers });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const customer = assertSupabaseOk(
      await supabase
        .from('customers')
        .select('id, full_name, email, phone, account_status, admin_notes, created_at, updated_at, customer_addresses ( * )')
        .eq('id', req.params.id)
        .maybeSingle(),
      'Failed to fetch customer'
    );
    if (!customer) throw new AppError('Customer not found', 404);

    const orders = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('id, order_number, order_status, payment_status, grand_total, placed_at')
        .eq('customer_id', customer.id)
        .order('placed_at', { ascending: false }),
      'Failed to fetch customer orders'
    );

    res.json({ customer, orders });
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { account_status, admin_notes } = req.body;
    if (account_status && !['active', 'inactive', 'blocked'].includes(account_status)) {
      throw new AppError('Invalid account_status', 400);
    }

    const supabase = getSupabaseAdmin();
    const customer = assertSupabaseOk(
      await supabase
        .from('customers')
        .update({
          ...(account_status ? { account_status } : {}),
          ...(admin_notes !== undefined ? { admin_notes } : {}),
        })
        .eq('id', id)
        .select('id, full_name, email, phone, account_status, admin_notes, created_at, updated_at')
        .single(),
      'Failed to update customer'
    );

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'customer.update',
      entityType: 'customers',
      entityId: id,
      summary: `Updated customer ${customer.full_name}`,
      afterData: { account_status: customer.account_status },
    });

    res.json({ customer });
  })
);

// DELETE /api/customers — Delete all customer records and dependent customer/order data
router.delete(
  '/',
  asyncHandler(async (req, res) => {
    assertDeleteAllConfirmed(req);
    const supabase = getSupabaseAdmin();

    await deleteAllFromTable(supabase, 'customer_notifications', { ignoreMissingTable: true });
    await deleteAllFromTable(supabase, 'customer_addresses');
    await deleteAllFromTable(supabase, 'wishlists', { ignoreMissingTable: true });
    await deleteAllFromTable(supabase, 'product_reviews', { ignoreMissingTable: true });
    await deleteOrderDependentRows(supabase);
    const deletedCount = await deleteAllFromTable(supabase, 'customers');

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'customers.delete_all',
      entityType: 'customers',
      summary: `Deleted all ${deletedCount} customer record(s)`,
    });

    res.json({ deletedCount, section: 'Customers' });
  })
);

export default router;
