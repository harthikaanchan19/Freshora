import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';
import { createCustomerNotification } from '../utils/customerNotifications.js';
import { refundRazorpayPayment } from '../utils/razorpay.js';

const router = Router();
router.use(requireAdmin);

const ORDER_STATUSES = [
  'awaiting_payment',
  'awaiting_admin_approval',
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
  awaiting_admin_approval: ['confirmed', 'rejected'],
  pending: ['confirmed', 'rejected', 'cancelled'],
  confirmed: ['processing', 'preparing', 'cancelled'],
  processing: ['shipped', 'packed', 'cancelled'],
  preparing: ['packed', 'shipped', 'cancelled'],
  packed: ['shipped', 'out_for_delivery', 'cancelled'],
  shipped: ['delivered'],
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
      await supabase.from('orders').select('*').eq('id', id).maybeSingle(),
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
      if (
        ['confirmed', 'processing', 'preparing', 'packed', 'shipped', 'out_for_delivery', 'delivered'].includes(
          order_status
        ) &&
        existing.payment_status !== 'paid'
      ) {
        throw new AppError('Cannot advance an unpaid order', 400);
      }
    }

    const updated = assertSupabaseOk(
      await supabase
        .from('orders')
        .update({
          order_status,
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
      beforeData: { order_status: existing.order_status },
      afterData: { order_status },
    });

    if (order_status === 'shipped' || order_status === 'out_for_delivery') {
      await createCustomerNotification({
        customerId: existing.customer_id,
        orderId: id,
        title: 'Order Shipped',
        message: `Great news! Your order ${existing.order_number} is on its way.`,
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
    }

    res.json({ order: updated });
  })
);

router.post(
  '/:id/approve',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const supabase = getSupabaseAdmin();

    const existing = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('*, order_items ( id, product_id, variant_id, product_name_snapshot, quantity )')
        .eq('id', id)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to load order'
    );
    if (!existing) throw new AppError('Order not found', 404);
    if (existing.payment_status !== 'paid') {
      throw new AppError('Cannot approve an unpaid order. Verified Razorpay payment is required.', 400);
    }
    if (existing.order_status !== 'awaiting_admin_approval') {
      throw new AppError(`Order cannot be approved from status '${existing.order_status}'`, 400);
    }

    // Re-check variant availability & stock
    const variantIds = Array.from(
      new Set((existing.order_items || []).map((i) => i.variant_id).filter(Boolean))
    );
    if (variantIds.length > 0) {
      const { data: variants, error: varErr } = await supabase
        .from('product_variants')
        .select('id, is_active, stock_quantity')
        .in('id', variantIds);
      if (varErr) throw new AppError('Failed to verify stock', 500);
      const varMap = new Map((variants || []).map((v) => [v.id, v]));
      for (const item of existing.order_items || []) {
        const v = varMap.get(item.variant_id);
        if (!v || !v.is_active || v.stock_quantity < 0) {
          throw new AppError(`Stock verification failed for ${item.product_name_snapshot}`, 400);
        }
      }
    }

    const approvedAt = new Date().toISOString();
    const updated = assertSupabaseOk(
      await supabase
        .from('orders')
        .update({
          order_status: 'confirmed',
          approved_by: req.admin.id,
          approved_at: approvedAt,
        })
        .eq('id', id)
        .select()
        .single(),
      'Failed to approve order'
    );

    await supabase.from('order_status_history').insert({
      order_id: id,
      previous_status: existing.order_status,
      new_status: 'confirmed',
      note: req.body?.note ? String(req.body.note).trim() : 'Approved by admin',
      changed_by: req.admin.id,
    });

    await createCustomerNotification({
      customerId: existing.customer_id,
      orderId: id,
      title: 'Order Confirmed',
      message: `Your order ${existing.order_number} has been approved and confirmed!`,
      type: 'success',
    });

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'order.approved',
      entityType: 'orders',
      entityId: id,
      summary: `Approved paid order ${existing.order_number}`,
      afterData: { order_status: 'confirmed', approved_by: req.admin.id, approved_at: approvedAt },
    });

    res.json({ order: updated });
  })
);

router.post(
  '/:id/reject',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 3) {
      throw new AppError('A rejection reason (at least 3 characters) is required.', 400);
    }

    const supabase = getSupabaseAdmin();
    const existing = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('*, order_items ( id, variant_id, quantity ), payment_records ( * )')
        .eq('id', id)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to load order'
    );
    if (!existing) throw new AppError('Order not found', 404);
    if (existing.order_status !== 'awaiting_admin_approval') {
      throw new AppError(`Order cannot be rejected from status '${existing.order_status}'`, 400);
    }
    if (existing.payment_status !== 'paid') {
      throw new AppError('Only paid orders awaiting approval can be rejected with refund', 400);
    }

    const paidRecord = (existing.payment_records || []).find(
      (r) => r.status === 'paid' && r.gateway_payment_id
    );
    if (!paidRecord) {
      throw new AppError('No verified Razorpay payment record found to refund', 400);
    }

    // Initiate Razorpay refund via secure backend integration
    const refundRes = await refundRazorpayPayment(paidRecord.gateway_payment_id, {
      amountPaise: Math.round(Number(existing.grand_total) * 100),
      notes: {
        order_id: existing.id,
        order_number: existing.order_number,
        reason,
      },
    });

    const isRefundProcessed = refundRes?.status === 'processed';
    const nextPaymentStatus = isRefundProcessed ? 'refunded' : 'refund_pending';
    const rejectedAt = new Date().toISOString();

    await supabase
      .from('payment_records')
      .update({
        status: nextPaymentStatus,
        gateway_refund_id: refundRes?.id || null,
        metadata: {
          ...(paidRecord.metadata || {}),
          refund_status: refundRes?.status || 'pending',
          rejection_reason: reason,
        },
      })
      .eq('id', paidRecord.id);

    const updated = assertSupabaseOk(
      await supabase
        .from('orders')
        .update({
          order_status: 'rejected',
          payment_status: nextPaymentStatus,
          rejected_by: req.admin.id,
          rejected_at: rejectedAt,
          rejection_reason: reason,
        })
        .eq('id', id)
        .select()
        .single(),
      'Failed to reject order'
    );

    // Restore reserved stock
    for (const item of existing.order_items || []) {
      await supabase.rpc('record_stock_movement', {
        p_variant_id: item.variant_id,
        p_quantity_delta: item.quantity,
        p_reason: 'order_cancelled',
        p_reference_type: 'order_rejected',
        p_notes: `Stock restored for rejected order ${existing.order_number}`,
      });
    }

    await supabase.from('order_status_history').insert({
      order_id: id,
      previous_status: existing.order_status,
      new_status: 'rejected',
      note: `Rejected by admin: ${reason}`,
      changed_by: req.admin.id,
    });

    await createCustomerNotification({
      customerId: existing.customer_id,
      orderId: id,
      title: 'Order Rejected',
      message: `Order ${existing.order_number} was rejected (${reason}). A refund has been initiated.`,
      type: 'warning',
    });

    if (isRefundProcessed) {
      await createCustomerNotification({
        customerId: existing.customer_id,
        orderId: id,
        title: 'Refund Completed',
        message: `Refund for order ${existing.order_number} has been processed.`,
        type: 'success',
      });
    }

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'order.rejected_refund_initiated',
      entityType: 'orders',
      entityId: id,
      summary: `Rejected order ${existing.order_number} and initiated Razorpay refund`,
      afterData: {
        order_status: 'rejected',
        payment_status: nextPaymentStatus,
        rejection_reason: reason,
        gateway_refund_id: refundRes?.id || null,
      },
    });

    res.json({ order: updated, refund: { id: refundRes?.id || null, status: nextPaymentStatus } });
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

export default router;
