import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';
import { ensureOrderInvoice, renderInvoicePdfBuffer } from '../utils/invoice.js';
import { assertDeleteAllConfirmed, deleteOrderDependentRows } from '../utils/deleteAllHelper.js';
import { createCustomerNotification } from '../utils/customerNotifications.js';

const router = Router();
router.use(requireAdmin);

const ORDER_STATUSES = [
  'awaiting_payment',
  'pending',
  'confirmed',
  'processing',
  'preparing',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'rejected',
  'cancelled',
  'refunded',
];

const ALLOWED_ORDER_TRANSITIONS = {
  awaiting_payment: ['cancelled'],
  pending: ['cancelled'],
  confirmed: ['processing', 'preparing', 'packed', 'shipped', 'cancelled'],
  processing: ['packed', 'shipped', 'out_for_delivery', 'cancelled'],
  preparing: ['packed', 'processing', 'shipped', 'cancelled'],
  packed: ['shipped', 'out_for_delivery', 'cancelled'],
  shipped: ['out_for_delivery', 'delivered'],
  out_for_delivery: ['delivered'],
  delivered: ['refunded'],
  rejected: [],
  cancelled: [],
  refunded: [],
};

router.get(
  '/customers',
  asyncHandler(async (req, res) => {
    const { fromDate, toDate, search, status } = req.query;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    let pFromDate = null;
    if (fromDate && /^\d{4}-\d{2}-\d{2}$/.test(String(fromDate))) {
      pFromDate = new Date(`${fromDate}T00:00:00.000Z`).toISOString();
    }
    let pToDate = null;
    if (toDate && /^\d{4}-\d{2}-\d{2}$/.test(String(toDate))) {
      pToDate = new Date(`${toDate}T23:59:59.999Z`).toISOString();
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc('admin_get_customer_orders_summary', {
      p_from_date: pFromDate,
      p_to_date: pToDate,
      p_search: search ? String(search).trim() : null,
      p_limit: limit,
      p_offset: offset,
      p_order_status: status ? String(status).trim() : null,
    });

    if (error) {
      throw new AppError(error.message || 'Failed to fetch customer orders summary', 500);
    }

    const summary = data?.summary || {
      total_customers: 0,
      total_orders: 0,
      pending_orders: 0,
      total_order_value: 0,
    };
    const customers = data?.customers || [];
    const totalCustomers = Number(summary.total_customers || 0);
    const totalPages = Math.max(1, Math.ceil(totalCustomers / limit));

    res.json({
      summary,
      customers,
      pagination: {
        page,
        limit,
        totalCustomers,
        totalPages,
      },
    });
  })
);

router.get(
  '/incomplete',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('orders')
      .select('id, order_number, customer_id, order_status, payment_status, grand_total, created_at, order_items ( id )')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) throw new AppError(error.message, 500);
    const incomplete = (data || []).filter((o) => !o.order_items || o.order_items.length === 0);
    res.json({ incompleteOrders: incomplete });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { status, search } = req.query;
    const supabase = getSupabaseAdmin();

    let query = supabase
      .from('orders')
      .select('*, customers:customer_id ( id, full_name, email, phone )')
      .is('deleted_at', null)
      .order('placed_at', { ascending: false });

    if (status && ORDER_STATUSES.includes(status)) {
      query = query.eq('order_status', status);
    }
    if (search && String(search).trim()) {
      query = query.ilike('order_number', `%${String(search).trim()}%`);
    }

    const orders = assertSupabaseOk(await query, 'Failed to fetch orders');
    res.json({ orders });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const order = assertSupabaseOk(
      await supabase
        .from('orders')
        .select(
          `*,
          customers:customer_id ( id, full_name, email, phone, account_status ),
          order_items ( * ),
          order_status_history ( *, profiles:changed_by ( email, full_name ) ),
          payment_records ( * )`
        )
        .eq('id', req.params.id)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to fetch order details'
    );
    if (!order) throw new AppError('Order not found', 404);

    // Enrich order_items with primary product image URL
    const productIds = Array.from(
      new Set((order.order_items || []).map((item) => item.product_id).filter(Boolean))
    );
    const imageMap = {};
    if (productIds.length > 0) {
      const { data: mediaRows } = await supabase
        .from('product_media')
        .select('product_id, bucket_name, object_path, is_primary, display_order')
        .in('product_id', productIds)
        .order('is_primary', { ascending: false })
        .order('display_order', { ascending: true });

      for (const m of mediaRows || []) {
        if (!imageMap[m.product_id] && m.object_path) {
          imageMap[m.product_id] = supabase.storage
            .from(m.bucket_name || 'product-media')
            .getPublicUrl(m.object_path).data?.publicUrl || null;
        }
      }
    }

    order.order_items = (order.order_items || []).map((item) => ({
      ...item,
      product_image_url: imageMap[item.product_id] || null,
    }));
    order.allowed_transitions = ALLOWED_ORDER_TRANSITIONS[order.order_status] || [];

    res.json({ order });
  })
);

router.patch(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { order_status, note, admin_notes } = req.body;

    if (!ORDER_STATUSES.includes(order_status)) {
      throw new AppError(`Invalid order_status. Allowed: ${ORDER_STATUSES.join(', ')}`, 400);
    }

    const supabase = getSupabaseAdmin();
    const existing = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('*, order_items ( id, variant_id, quantity ), payment_records ( * )')
        .eq('id', id)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to look up order'
    );
    if (!existing) throw new AppError('Order not found', 404);

    if (order_status !== existing.order_status) {
      const allowed = ALLOWED_ORDER_TRANSITIONS[existing.order_status] || [];
      if (!allowed.includes(order_status)) {
        throw new AppError(
          `Cannot transition order from '${existing.order_status}' to '${order_status}'`,
          400
        );
      }
    }

    let nextPaymentStatus = existing.payment_status;
    if (order_status === 'cancelled' && existing.payment_status === 'paid') {
      const paidRecord = (existing.payment_records || []).find((r) => r.status === 'paid');
      nextPaymentStatus = 'refund_pending';
      if (paidRecord) {
        await supabase
          .from('payment_records')
          .update({
            status: 'refund_pending',
            metadata: {
              ...(paidRecord.metadata || {}),
              refund_status: 'manual_pending',
              cancel_reason: note ? String(note).trim() : 'Cancelled by admin',
            },
          })
          .eq('id', paidRecord.id);
      }
    }

    if (order_status === 'cancelled') {
      const latestPr = (existing.payment_records || [])[0];
      if (!latestPr?.metadata?.stock_released) {
        for (const item of existing.order_items || []) {
          await supabase.rpc('record_stock_movement', {
            p_variant_id: item.variant_id,
            p_quantity_delta: item.quantity,
            p_reason: 'order_cancelled',
            p_reference_type: 'admin_cancel',
            p_notes: `Admin cancelled order ${existing.order_number}`,
          });
        }
        if (latestPr) {
          await supabase
            .from('payment_records')
            .update({ metadata: { ...(latestPr.metadata || {}), stock_released: true } })
            .eq('id', latestPr.id);
        }
      }
    }

    const updated = assertSupabaseOk(
      await supabase
        .from('orders')
        .update({
          order_status,
          payment_status: nextPaymentStatus,
          ...(order_status === 'confirmed' && !existing.confirmed_at ? { confirmed_at: new Date().toISOString() } : {}),
          ...(admin_notes !== undefined ? { admin_notes } : {}),
        })
        .eq('id', id)
        .select()
        .single(),
      'Failed to update order status'
    );

    if (existing.order_status !== order_status || note) {
      await supabase.from('order_status_history').insert({
        order_id: id,
        previous_status: existing.order_status,
        new_status: order_status,
        note: note || null,
        changed_by: req.admin.id,
      });
    }

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'order.status_update',
      entityType: 'orders',
      entityId: id,
      summary: `Order ${existing.order_number}: ${existing.order_status} -> ${order_status}`,
      beforeData: { order_status: existing.order_status, payment_status: existing.payment_status },
      afterData: { order_status, payment_status: nextPaymentStatus },
    });

    if (order_status === 'processing' || order_status === 'preparing' || order_status === 'packed') {
      await createCustomerNotification({
        customerId: existing.customer_id,
        orderId: id,
        title: 'Order Processing',
        message: `Your order ${existing.order_number} is now being prepared and packed.`,
        type: 'info',
      });
    } else if (order_status === 'shipped') {
      await createCustomerNotification({
        customerId: existing.customer_id,
        orderId: id,
        title: 'Order Shipped',
        message: `Great news! Your order ${existing.order_number} has been shipped.`,
        type: 'info',
      });
    } else if (order_status === 'out_for_delivery') {
      await createCustomerNotification({
        customerId: existing.customer_id,
        orderId: id,
        title: 'Out for Delivery',
        message: `Your order ${existing.order_number} is out for delivery today!`,
        type: 'info',
      });
    } else if (order_status === 'delivered') {
      await createCustomerNotification({
        customerId: existing.customer_id,
        orderId: id,
        title: 'Order Delivered',
        message: `Your order ${existing.order_number} has been delivered. Enjoy your fresh juices!`,
        type: 'success',
      });
    } else if (order_status === 'cancelled') {
      await createCustomerNotification({
        customerId: existing.customer_id,
        orderId: id,
        title: 'Order Cancelled',
        message:
          existing.payment_status === 'paid'
            ? `Order ${existing.order_number} has been cancelled and a refund has been initiated.`
            : `Order ${existing.order_number} has been cancelled.`,
        type: 'warning',
      });
    }

    res.json({ order: updated });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
      throw new AppError('Invalid order ID', 400);
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc('admin_delete_order', {
      p_order_id: id,
    });

    if (error) {
      throw new AppError(error.message || 'Failed to delete order', 500);
    }
    if (!data?.deleted) {
      throw new AppError('Order not found', 404);
    }

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'order.deleted',
      entityType: 'orders',
      entityId: id,
      summary: `Order ${data.order_number} deleted (${data.mode})`,
      beforeData: {
        order_number: data.order_number,
        customer_id: data.customer_id,
      },
      afterData: {
        mode: data.mode,
        retained_payment_records: data.retained_payment_records,
        deleted_at: data.deleted_at,
      },
    });

    res.json({
      deleted: true,
      mode: data.mode,
      order_id: data.order_id,
      order_number: data.order_number,
      deleted_at: data.deleted_at,
    });
  })
);

router.get(
  '/:id/invoice',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const { data: order } = await supabase
      .from('orders')
      .select('id, payment_status')
      .eq('id', req.params.id)
      .is('deleted_at', null)
      .maybeSingle();

    if (!order) throw new AppError('Order not found', 404);

    const invoice = await ensureOrderInvoice(supabase, {
      orderId: order.id,
      paymentStatus: order.payment_status,
    });

    if (!invoice) throw new AppError('Unable to generate invoice for this order', 500);
    res.json({ invoice });
  })
);

router.get(
  '/:id/invoice/pdf',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const { data: order } = await supabase
      .from('orders')
      .select('id, order_number, payment_status')
      .eq('id', req.params.id)
      .is('deleted_at', null)
      .maybeSingle();

    if (!order) throw new AppError('Order not found', 404);

    const invoice = await ensureOrderInvoice(supabase, {
      orderId: order.id,
      paymentStatus: order.payment_status,
    });
    if (!invoice) throw new AppError('Unable to generate invoice PDF', 500);

    const pdfBuffer = await renderInvoicePdfBuffer(invoice);
    const safeOrderNum = String(order.order_number || order.id).replace(/[^A-Za-z0-9_-]/g, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="FRESHORA-Invoice-${safeOrderNum}.pdf"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);
  })
);

router.delete(
  '/',
  asyncHandler(async (req, res) => {
    assertDeleteAllConfirmed(req);
    const supabase = getSupabaseAdmin();
    const deletedCount = await deleteOrderDependentRows(supabase);

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'orders.delete_all',
      entityType: 'orders',
      summary: `Deleted all ${deletedCount} order record(s)`,
    });

    res.json({ deletedCount, section: 'Orders' });
  })
);

export default router;
