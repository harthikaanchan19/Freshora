import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';
import { createCustomerNotification } from '../utils/customerNotifications.js';
import { buildRefundConfirmationEmail, sendTransactionalEmail } from '../utils/email.js';
import { refundRazorpayPayment } from '../utils/razorpay.js';
import { assertDeleteAllConfirmed, deleteAllFromTable } from '../utils/deleteAllHelper.js';

const router = Router();
router.use(requireAdmin);

// GET /api/payments — List payment transactions with search & status filters
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search = '', status = '', limit = 100 } = req.query;
    const supabase = getSupabaseAdmin();

    let query = supabase
      .from('payment_records')
      .select(
        '*, orders:order_id ( id, order_number, order_status, payment_status, grand_total, customer_snapshot, placed_at )'
      )
      .order('created_at', { ascending: false })
      .limit(Math.min(250, Math.max(1, Number(limit) || 100)));

    if (status && status !== 'all') {
      query = query.eq('status', status);
    }

    const rows = assertSupabaseOk(await query, 'Failed to fetch payment records') || [];
    const term = String(search || '').trim().toLowerCase();

    const filtered = term
      ? rows.filter((r) => {
          const ord = r.orders || {};
          const cust = ord.customer_snapshot || {};
          return (
            String(ord.order_number || '').toLowerCase().includes(term) ||
            String(r.gateway_order_id || '').toLowerCase().includes(term) ||
            String(r.gateway_payment_id || '').toLowerCase().includes(term) ||
            String(cust.full_name || '').toLowerCase().includes(term) ||
            String(cust.email || '').toLowerCase().includes(term)
          );
        })
      : rows;

    res.json({ payments: filtered });
  })
);

// GET /api/payments/webhooks — List Razorpay webhook events
router.get(
  '/webhooks',
  asyncHandler(async (req, res) => {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('razorpay_webhook_events')
      .select('id, event_id, event_type, razorpay_order_id, razorpay_payment_id, razorpay_refund_id, status, error_message, processed_at, created_at')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      return res.json({ events: [], warning: error.message });
    }
    res.json({ events: data || [] });
  })
);

// GET /api/payments/refunds — List refund records
router.get(
  '/refunds',
  asyncHandler(async (req, res) => {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('refund_records')
      .select('*, orders:order_id ( id, order_number, grand_total, payment_status, customer_snapshot )')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      return res.json({ refunds: [], warning: error.message });
    }
    res.json({ refunds: data || [] });
  })
);

// POST /api/payments/orders/:orderId/refund — Initiate full or partial Razorpay refund
router.post(
  '/orders/:orderId/refund',
  asyncHandler(async (req, res) => {
    const { orderId } = req.params;
    const { amount, reason } = req.body || {};
    const supabase = getSupabaseAdmin();

    const order = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('*, payment_records ( * )')
        .eq('id', orderId)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to load order'
    );
    if (!order) throw new AppError('Order not found', 404);

    const paidPr = (order.payment_records || []).find(
      (p) => p.gateway_payment_id && ['paid', 'partially_refunded', 'refund_pending'].includes(p.status)
    );
    if (!paidPr || !paidPr.gateway_payment_id) {
      throw new AppError('No captured Razorpay payment found for this order', 400);
    }

    const { data: existingRefunds } = await supabase
      .from('refund_records')
      .select('amount, status')
      .eq('order_id', order.id)
      .in('status', ['pending', 'processed']);

    const alreadyRefunded = (existingRefunds || []).reduce((s, r) => s + Number(r.amount || 0), 0);
    const maxRefundable = Math.max(0, Number((Number(paidPr.amount) - alreadyRefunded).toFixed(2)));
    if (maxRefundable <= 0) {
      throw new AppError('This order has already been fully refunded', 400);
    }

    const refundAmount =
      amount !== undefined && amount !== null && amount !== ''
        ? Number(Number(amount).toFixed(2))
        : maxRefundable;

    if (!Number.isFinite(refundAmount) || refundAmount <= 0) {
      throw new AppError('Refund amount must be greater than ₹0.00', 400);
    }
    if (refundAmount > maxRefundable) {
      throw new AppError(`Refund amount exceeds remaining refundable balance (₹${maxRefundable.toFixed(2)})`, 400);
    }

    const rzpRefund = await refundRazorpayPayment(paidPr.gateway_payment_id, {
      amountPaise: Math.round(refundAmount * 100),
      notes: {
        order_id: order.id,
        order_number: order.order_number,
        reason: String(reason || 'Admin initiated refund').slice(0, 200),
      },
    });

    const refundStatus = rzpRefund.status === 'processed' ? 'processed' : 'pending';
    const { data: refundRow, error: refErr } = await supabase
      .from('refund_records')
      .insert({
        order_id: order.id,
        payment_record_id: paidPr.id,
        razorpay_payment_id: paidPr.gateway_payment_id,
        razorpay_refund_id: rzpRefund.id,
        amount: refundAmount,
        currency: rzpRefund.currency || order.currency || 'INR',
        status: refundStatus,
        reason: reason ? String(reason).trim() : null,
        initiated_by: req.admin.id,
        metadata: { razorpay_status: rzpRefund.status },
        ...(refundStatus === 'processed' ? { processed_at: new Date().toISOString() } : {}),
      })
      .select()
      .single();

    if (refErr) {
      throw new AppError(`Razorpay refund created (${rzpRefund.id}), but failed to save record: ${refErr.message}`, 500);
    }

    const totalAfter = Number((alreadyRefunded + refundAmount).toFixed(2));
    const nextPaymentStatus = totalAfter >= Number(paidPr.amount) ? 'refunded' : 'partially_refunded';

    await supabase
      .from('orders')
      .update({
        payment_status: nextPaymentStatus,
        ...(nextPaymentStatus === 'refunded' && order.order_status !== 'cancelled'
          ? { order_status: 'refunded' }
          : {}),
      })
      .eq('id', order.id);

    await supabase
      .from('payment_records')
      .update({ status: nextPaymentStatus })
      .eq('id', paidPr.id);

    if (order.customer_id) {
      await createCustomerNotification({
        customerId: order.customer_id,
        orderId: order.id,
        title: 'Refund Initiated',
        message: `A refund of ₹${refundAmount.toFixed(2)} for order ${order.order_number} has been initiated.`,
        type: 'info',
      });
    }

    const customerEmail = order.customer_snapshot?.email;
    if (customerEmail) {
      const emailPayload = buildRefundConfirmationEmail({ order, refund: refundRow });
      await sendTransactionalEmail({ to: customerEmail, ...emailPayload });
    }

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'payment.refund_initiated',
      entityType: 'orders',
      entityId: order.id,
      summary: `Initiated ₹${refundAmount.toFixed(2)} refund (${rzpRefund.id}) for ${order.order_number}`,
    });

    res.status(201).json({
      refund: refundRow,
      payment_status: nextPaymentStatus,
    });
  })
);

// DELETE /api/payments — Delete all payment, refund, and webhook log records (does not call Razorpay)
router.delete(
  '/',
  asyncHandler(async (req, res) => {
    assertDeleteAllConfirmed(req);
    const supabase = getSupabaseAdmin();

    const refCount = await deleteAllFromTable(supabase, 'refund_records', { ignoreMissingTable: true });
    const whCount = await deleteAllFromTable(supabase, 'razorpay_webhook_events', { ignoreMissingTable: true });
    const payCount = await deleteAllFromTable(supabase, 'payment_records');
    const deletedCount = payCount + refCount + whCount;

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'payments.delete_all',
      entityType: 'payment_records',
      summary: `Deleted ${payCount} payment(s), ${refCount} refund(s), and ${whCount} webhook event(s)`,
    });

    res.json({ deletedCount, section: 'Payments & Refunds' });
  })
);

export default router;
