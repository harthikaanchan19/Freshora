import { Router } from 'express';
import { env } from '../config/env.js';
import { getSupabaseAdmin } from '../config/supabase.js';
import { optionalCustomer, requireCustomer } from '../middleware/customerAuth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { createAdminNotification, recordAuditLog } from '../utils/audit.js';
import { createCustomerNotification } from '../utils/customerNotifications.js';
import {
  createRazorpayOrder,
  fetchRazorpayPayment,
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
} from '../utils/razorpay.js';

const router = Router();

async function computeCartValidation(supabase, rawItems = []) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { items: [], subtotal: 0, issues: [] };
  }

  const variantIds = [...new Set(rawItems.map((i) => i.variant_id).filter(Boolean))];
  const { data: variants, error } = await supabase
    .from('product_variants')
    .select(
      `id, product_id, variant_label, volume_ml, pack_quantity, sku, selling_price, mrp, stock_quantity, is_active,
       products:product_id ( id, name, slug, status, product_categories ( category_id ), product_media ( bucket_name, object_path, is_primary, display_order ) )`
    )
    .in('id', variantIds);

  if (error) throw new AppError(error.message, 400);

  const byId = Object.fromEntries((variants || []).map((v) => [v.id, v]));
  const validatedItems = [];
  const issues = [];
  let subtotal = 0;

  for (const reqItem of rawItems) {
    const qty = Math.max(1, Math.floor(Number(reqItem.quantity) || 1));
    const v = byId[reqItem.variant_id];
    if (!v || !v.is_active || v.products?.status !== 'active') {
      issues.push(`One or more selected items are no longer available.`);
      continue;
    }
    if (v.stock_quantity < qty) {
      issues.push(`Insufficient stock for ${v.products.name} (${v.variant_label}): only ${v.stock_quantity} left.`);
    }

    const media = (v.products.product_media || []).slice().sort((a, b) => a.display_order - b.display_order);
    const primary = media.find((m) => m.is_primary) || media[0];
    const image_url = primary?.object_path
      ? supabase.storage.from(primary.bucket_name || 'product-media').getPublicUrl(primary.object_path).data?.publicUrl
      : null;

    const unitPrice = Number(v.selling_price);
    const lineTotal = Number((unitPrice * qty).toFixed(2));
    subtotal += lineTotal;

    validatedItems.push({
      product_id: v.product_id,
      variant_id: v.id,
      product_name: v.products.name,
      slug: v.products.slug,
      variant_label: v.variant_label,
      sku: v.sku,
      quantity: qty,
      unit_price: unitPrice,
      unit_mrp: v.mrp !== null ? Number(v.mrp) : null,
      stock_quantity: v.stock_quantity,
      line_total: lineTotal,
      image_url,
      category_ids: (v.products.product_categories || []).map((pc) => pc.category_id),
    });
  }

  return {
    items: validatedItems,
    subtotal: Number(subtotal.toFixed(2)),
    issues,
  };
}

async function computeCouponDiscount(supabase, code, items, subtotal, customerId = null) {
  if (!code || !String(code).trim()) return { coupon: null, discountAmount: 0 };

  const normalized = String(code).trim().toUpperCase();
  const { data: coupon, error } = await supabase
    .from('coupons')
    .select('*')
    .eq('code', normalized)
    .eq('is_active', true)
    .maybeSingle();

  if (error) throw new AppError(error.message, 400);
  if (!coupon) throw new AppError('Invalid or inactive coupon code', 400);

  const now = new Date();
  if (coupon.starts_at && new Date(coupon.starts_at) > now) {
    throw new AppError('This coupon is not active yet', 400);
  }
  if (coupon.ends_at && new Date(coupon.ends_at) < now) {
    throw new AppError('This coupon has expired', 400);
  }
  if (coupon.usage_limit && coupon.usage_count >= coupon.usage_limit) {
    throw new AppError('This coupon has reached its usage limit', 400);
  }
  if (subtotal < Number(coupon.min_order_amount || 0)) {
    throw new AppError(`Minimum order amount of ₹${Number(coupon.min_order_amount).toFixed(2)} required for this coupon`, 400);
  }

  if (customerId && coupon.per_customer_limit) {
    const { count } = await supabase
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('customer_id', customerId)
      .eq('coupon_code_snapshot', normalized)
      .neq('order_status', 'cancelled');
    if ((count || 0) >= coupon.per_customer_limit) {
      throw new AppError('You have reached the usage limit for this coupon', 400);
    }
  }

  // Eligible subtotal
  let eligibleSubtotal = subtotal;
  if (
    (Array.isArray(coupon.eligible_product_ids) && coupon.eligible_product_ids.length > 0) ||
    (Array.isArray(coupon.eligible_category_ids) && coupon.eligible_category_ids.length > 0)
  ) {
    eligibleSubtotal = items
      .filter((item) => {
        const matchProd = coupon.eligible_product_ids?.includes(item.product_id);
        const matchCat = item.category_ids?.some((cid) => coupon.eligible_category_ids?.includes(cid));
        return matchProd || matchCat;
      })
      .reduce((s, item) => s + item.line_total, 0);

    if (eligibleSubtotal <= 0) {
      throw new AppError('Coupon does not apply to items in your cart', 400);
    }
  }

  let discountAmount =
    coupon.discount_type === 'percentage'
      ? (eligibleSubtotal * Number(coupon.discount_value)) / 100
      : Number(coupon.discount_value);

  if (coupon.max_discount_cap !== null && coupon.max_discount_cap !== undefined) {
    discountAmount = Math.min(discountAmount, Number(coupon.max_discount_cap));
  }
  discountAmount = Math.min(eligibleSubtotal, Math.max(0, Number(discountAmount.toFixed(2))));

  return { coupon, discountAmount };
}

router.post(
  '/validate-cart',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const validation = await computeCartValidation(supabase, req.body?.items || []);
    res.json(validation);
  })
);

router.post(
  '/validate-coupon',
  optionalCustomer,
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const { items, subtotal, issues } = await computeCartValidation(supabase, req.body?.items || []);
    if (items.length === 0) throw new AppError('Your cart is empty', 400);

    const { coupon, discountAmount } = await computeCouponDiscount(
      supabase,
      req.body?.code,
      items,
      subtotal,
      req.customer?.id || null
    );

    res.json({
      valid: true,
      code: coupon.code,
      discountAmount,
      issues,
    });
  })
);

router.post(
  '/place-order',
  requireCustomer,
  asyncHandler(async (req, res) => {
    const { address_id, items: rawItems, coupon_code } = req.body;
    if (!address_id) throw new AppError('Delivery address is required', 400);

    const supabase = getSupabaseAdmin();
    const address = assertSupabaseOk(
      await supabase
        .from('customer_addresses')
        .select('*')
        .eq('id', address_id)
        .eq('customer_id', req.customer.id)
        .maybeSingle(),
      'Failed to verify delivery address'
    );
    if (!address) throw new AppError('Selected delivery address not found', 404);

    const { items, subtotal, issues } = await computeCartValidation(supabase, rawItems || []);
    if (items.length === 0) throw new AppError('Cart is empty or contains unavailable items', 400);
    if (issues.length > 0) throw new AppError(issues[0], 400);

    const { coupon, discountAmount } = await computeCouponDiscount(
      supabase,
      coupon_code,
      items,
      subtotal,
      req.customer.id
    );

    // Check active tax configuration if configured & readable
    let taxConfig = null;
    let taxAmount = 0;
    const taxRes = await supabase
      .from('tax_configurations')
      .select('*')
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    if (!taxRes.error && taxRes.data && taxRes.data.is_gst_registered && taxRes.data.gst_rate_percent) {
      taxConfig = taxRes.data;
      const taxableBase = Math.max(0, subtotal - discountAmount);
      if (!taxConfig.is_tax_inclusive) {
        taxAmount = Number(((taxableBase * Number(taxConfig.gst_rate_percent)) / 100).toFixed(2));
      }
    }

    // Check shipping configuration if configured & readable
    let deliveryCharge = 0;
    const shipRes = await supabase.from('shipping_settings').select('*').limit(1).maybeSingle();
    if (!shipRes.error && shipRes.data && shipRes.data.is_configured) {
      const s = shipRes.data;
      if (s.default_delivery_charge !== null) {
        deliveryCharge = Number(s.default_delivery_charge);
      }
      if (s.free_delivery_threshold !== null && subtotal - discountAmount >= Number(s.free_delivery_threshold)) {
        deliveryCharge = 0;
      }
    }

    const grandTotal = Number(Math.max(0, subtotal - discountAmount + taxAmount + deliveryCharge).toFixed(2));
    if (grandTotal <= 0) {
      throw new AppError('Order total must be greater than ₹0.00 for online payment', 400);
    }
    const orderNumber = `FR-${Date.now().toString().slice(-8)}-${Math.floor(100 + Math.random() * 900)}`;

    // Reserve stock atomically for each variant
    const reserved = [];
    try {
      for (const item of items) {
        const mvRes = await supabase.rpc('record_stock_movement', {
          p_variant_id: item.variant_id,
          p_quantity_delta: -item.quantity,
          p_reason: 'order_reserved',
          p_reference_type: 'order',
          p_notes: `Reserved for order ${orderNumber}`,
        });
        if (mvRes.error) {
          throw new AppError(mvRes.error.message || `Insufficient stock for ${item.product_name}`, 400);
        }
        reserved.push(item);
      }

      // Create Razorpay order before persisting the order so unpayable orders are never created
      const amountPaise = Math.round(grandTotal * 100);
      const rzpOrder = await createRazorpayOrder({
        amountPaise,
        currency: 'INR',
        receipt: orderNumber,
        notes: {
          customer_id: req.customer.id,
          order_number: orderNumber,
        },
      });

      const order = assertSupabaseOk(
        await supabase
          .from('orders')
          .insert({
            order_number: orderNumber,
            customer_id: req.customer.id,
            order_status: 'awaiting_payment',
            payment_status: 'pending',
            currency: 'INR',
            subtotal_amount: subtotal,
            discount_amount: discountAmount,
            coupon_code_snapshot: coupon?.code || null,
            tax_amount: taxAmount,
            delivery_charge: deliveryCharge,
            grand_total: grandTotal,
            tax_configuration_id: taxConfig?.id || null,
            tax_snapshot: taxConfig || null,
            delivery_address_snapshot: address,
            customer_snapshot: {
              id: req.customer.id,
              full_name: req.customer.full_name,
              email: req.customer.email,
              phone: req.customer.phone,
            },
          })
          .select()
          .single(),
        'Failed to create order'
      );

      const orderItemsRows = items.map((item) => ({
        order_id: order.id,
        product_id: item.product_id,
        variant_id: item.variant_id,
        product_name_snapshot: item.product_name,
        variant_label_snapshot: item.variant_label,
        sku_snapshot: item.sku,
        hsn_code_snapshot: taxConfig?.hsn_code || null,
        quantity: item.quantity,
        unit_mrp_snapshot: item.unit_mrp,
        unit_price_snapshot: item.unit_price,
        line_total: item.line_total,
      }));

      assertSupabaseOk(await supabase.from('order_items').insert(orderItemsRows), 'Failed to save order items');

      await supabase.from('order_status_history').insert({
        order_id: order.id,
        previous_status: null,
        new_status: 'awaiting_payment',
        note: 'Order created; awaiting online Razorpay payment',
      });

      assertSupabaseOk(
        await supabase.from('payment_records').insert({
          order_id: order.id,
          gateway: 'razorpay',
          gateway_order_id: rzpOrder.id,
          amount: grandTotal,
          currency: 'INR',
          status: 'pending',
          method: null,
          metadata: { razorpay_receipt: orderNumber },
        }),
        'Failed to initialize payment record'
      );

      if (coupon) {
        await supabase
          .from('coupons')
          .update({ usage_count: (coupon.usage_count || 0) + 1 })
          .eq('id', coupon.id);
      }

      await recordAuditLog({
        action: 'order.created_awaiting_payment',
        entityType: 'orders',
        entityId: order.id,
        summary: `Customer initiated Razorpay order ${order.order_number} (₹${grandTotal.toFixed(2)})`,
      });

      res.status(201).json({
        order,
        razorpay: {
          key_id: env.razorpayKeyId,
          order_id: rzpOrder.id,
          amount: rzpOrder.amount,
          currency: rzpOrder.currency,
        },
      });
    } catch (err) {
      // Compensate reserved stock if order or Razorpay creation failed
      for (const item of reserved) {
        await supabase.rpc('record_stock_movement', {
          p_variant_id: item.variant_id,
          p_quantity_delta: item.quantity,
          p_reason: 'order_cancelled',
          p_reference_type: 'order_rollback',
          p_notes: `Rollback for failed order ${orderNumber}`,
        });
      }
      throw err;
    }
  })
);

async function finalizePaidOrder({ supabase, order, paymentRecord, rzpPayment, source }) {
  // Idempotent guard: already paid with same gateway payment ID
  if (order.payment_status === 'paid' && paymentRecord.status === 'paid') {
    return { alreadyProcessed: true, order };
  }

  const expectedPaise = Math.round(Number(order.grand_total) * 100);
  if (Number(rzpPayment.amount) !== expectedPaise) {
    throw new AppError('Payment amount does not match order total', 400);
  }
  if (String(rzpPayment.currency || '').toUpperCase() !== String(order.currency || 'INR').toUpperCase()) {
    throw new AppError('Payment currency mismatch', 400);
  }
  if (rzpPayment.status !== 'captured') {
    throw new AppError(`Payment is not captured (status: ${rzpPayment.status})`, 400);
  }

  assertSupabaseOk(
    await supabase
      .from('payment_records')
      .update({
        gateway_payment_id: rzpPayment.id,
        status: 'paid',
        method: rzpPayment.method || null,
        recorded_at: new Date().toISOString(),
        metadata: {
          ...(paymentRecord.metadata || {}),
          verified_via: source,
          razorpay_status: rzpPayment.status,
          razorpay_method: rzpPayment.method || null,
        },
      })
      .eq('id', paymentRecord.id),
    'Failed to update payment record'
  );

  const nextOrderStatus =
    order.order_status === 'awaiting_payment' || order.order_status === 'pending'
      ? 'awaiting_admin_approval'
      : order.order_status;

  const updatedOrder = assertSupabaseOk(
    await supabase
      .from('orders')
      .update({
        payment_status: 'paid',
        order_status: nextOrderStatus,
      })
      .eq('id', order.id)
      .select()
      .single(),
    'Failed to update order payment status'
  );

  if (order.order_status !== nextOrderStatus) {
    await supabase.from('order_status_history').insert({
      order_id: order.id,
      previous_status: order.order_status,
      new_status: nextOrderStatus,
      note: `Razorpay payment ${rzpPayment.id} verified via ${source}`,
    });
  }

  await createCustomerNotification({
    customerId: order.customer_id,
    orderId: order.id,
    title: 'Payment Successful',
    message: `Payment of ₹${Number(order.grand_total).toFixed(2)} for order ${order.order_number} was verified.`,
    type: 'success',
  });

  await createCustomerNotification({
    customerId: order.customer_id,
    orderId: order.id,
    title: 'Order Awaiting Approval',
    message: `Order ${order.order_number} is paid and awaiting admin approval.`,
    type: 'info',
  });

  await createAdminNotification({
    title: 'Paid Order Awaiting Approval',
    message: `Order ${order.order_number} (₹${Number(order.grand_total).toFixed(2)}) has been paid via Razorpay and awaits approval.`,
    severity: 'info',
    entityType: 'orders',
    entityId: order.id,
  });

  await recordAuditLog({
    action: 'payment.verified',
    entityType: 'orders',
    entityId: order.id,
    summary: `Verified Razorpay payment ${rzpPayment.id} for ${order.order_number} (${source})`,
  });

  return { alreadyProcessed: false, order: updatedOrder };
}

router.post(
  '/verify-payment',
  requireCustomer,
  asyncHandler(async (req, res) => {
    const { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!order_id || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new AppError('Missing Razorpay payment verification parameters', 400);
    }

    const supabase = getSupabaseAdmin();
    const order = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('*')
        .eq('id', order_id)
        .eq('customer_id', req.customer.id)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to load order'
    );
    if (!order) throw new AppError('Order not found', 404);

    const paymentRecord = assertSupabaseOk(
      await supabase
        .from('payment_records')
        .select('*')
        .eq('order_id', order.id)
        .eq('gateway_order_id', razorpay_order_id)
        .maybeSingle(),
      'Failed to load payment record'
    );
    if (!paymentRecord) {
      throw new AppError('Payment order does not match this order', 400);
    }

    if (order.payment_status === 'paid' && paymentRecord.status === 'paid') {
      return res.json({ verified: true, already_processed: true, order });
    }

    const isSignatureValid = verifyRazorpaySignature({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    if (!isSignatureValid) {
      await supabase
        .from('payment_records')
        .update({ status: 'failed', metadata: { ...(paymentRecord.metadata || {}), failure_reason: 'invalid_signature' } })
        .eq('id', paymentRecord.id)
        .neq('status', 'paid');
      await supabase
        .from('orders')
        .update({ payment_status: 'failed' })
        .eq('id', order.id)
        .neq('payment_status', 'paid');
      throw new AppError('Invalid Razorpay payment signature', 400);
    }

    const rzpPayment = await fetchRazorpayPayment(razorpay_payment_id);
    if (rzpPayment.order_id !== razorpay_order_id) {
      throw new AppError('Payment does not belong to this Razorpay order', 400);
    }

    const result = await finalizePaidOrder({
      supabase,
      order,
      paymentRecord,
      rzpPayment,
      source: 'checkout_verify',
    });

    res.json({
      verified: true,
      already_processed: result.alreadyProcessed,
      order: result.order,
    });
  })
);

router.post(
  '/payment-failed',
  requireCustomer,
  asyncHandler(async (req, res) => {
    const { order_id, razorpay_order_id, reason } = req.body || {};
    if (!order_id) throw new AppError('order_id is required', 400);

    const supabase = getSupabaseAdmin();
    const order = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('id, customer_id, order_number, payment_status, order_status')
        .eq('id', order_id)
        .eq('customer_id', req.customer.id)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to load order'
    );
    if (!order) throw new AppError('Order not found', 404);
    if (order.payment_status === 'paid') {
      return res.json({ updated: false, order });
    }

    if (razorpay_order_id) {
      await supabase
        .from('payment_records')
        .update({
          status: 'failed',
          metadata: { failure_reason: String(reason || 'payment_cancelled_or_failed').slice(0, 200) },
        })
        .eq('order_id', order.id)
        .eq('gateway_order_id', razorpay_order_id)
        .neq('status', 'paid');
    }

    const updatedOrder = assertSupabaseOk(
      await supabase
        .from('orders')
        .update({ payment_status: 'failed' })
        .eq('id', order.id)
        .neq('payment_status', 'paid')
        .select()
        .single(),
      'Failed to record payment failure'
    );

    res.json({ updated: true, order: updatedOrder });
  })
);

export const razorpayWebhookHandler = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));

  if (!verifyRazorpayWebhookSignature({ rawBody, signature })) {
    throw new AppError('Invalid Razorpay webhook signature', 401);
  }

  const event = JSON.parse(rawBody.toString('utf8'));
  const eventType = event?.event;
  const supabase = getSupabaseAdmin();

  if (eventType === 'payment.captured') {
    const entity = event?.payload?.payment?.entity;
    if (entity?.order_id && entity?.id) {
      const { data: paymentRecord } = await supabase
        .from('payment_records')
        .select('*')
        .eq('gateway_order_id', entity.order_id)
        .maybeSingle();

      if (paymentRecord) {
        const { data: order } = await supabase
          .from('orders')
          .select('*')
          .eq('id', paymentRecord.order_id)
          .is('deleted_at', null)
          .maybeSingle();

        if (order) {
          await finalizePaidOrder({
            supabase,
            order,
            paymentRecord,
            rzpPayment: entity,
            source: 'webhook',
          });
        }
      }
    }
  } else if (eventType === 'payment.failed') {
    const entity = event?.payload?.payment?.entity;
    if (entity?.order_id) {
      const { data: paymentRecord } = await supabase
        .from('payment_records')
        .select('*')
        .eq('gateway_order_id', entity.order_id)
        .maybeSingle();

      if (paymentRecord && paymentRecord.status !== 'paid') {
        await supabase
          .from('payment_records')
          .update({
            status: 'failed',
            gateway_payment_id: entity.id || paymentRecord.gateway_payment_id,
            metadata: { ...(paymentRecord.metadata || {}), failure_reason: entity.error_description || 'webhook_payment_failed' },
          })
          .eq('id', paymentRecord.id);

        await supabase
          .from('orders')
          .update({ payment_status: 'failed' })
          .eq('id', paymentRecord.order_id)
          .neq('payment_status', 'paid');
      }
    }
  } else if (eventType === 'refund.processed') {
    const refundEntity = event?.payload?.refund?.entity;
    if (refundEntity?.payment_id) {
      const { data: paymentRecord } = await supabase
        .from('payment_records')
        .select('*')
        .eq('gateway_payment_id', refundEntity.payment_id)
        .maybeSingle();

      if (paymentRecord && paymentRecord.status !== 'refunded') {
        await supabase
          .from('payment_records')
          .update({
            status: 'refunded',
            gateway_refund_id: refundEntity.id || paymentRecord.gateway_refund_id,
          })
          .eq('id', paymentRecord.id);

        const { data: order } = await supabase
          .from('orders')
          .update({ payment_status: 'refunded' })
          .eq('id', paymentRecord.order_id)
          .select('id, customer_id, order_number')
          .maybeSingle();

        if (order) {
          await createCustomerNotification({
            customerId: order.customer_id,
            orderId: order.id,
            title: 'Refund Completed',
            message: `Refund for order ${order.order_number} has been processed to your original payment method.`,
            type: 'success',
          });
        }
      }
    }
  }

  res.json({ received: true });
});

export default router;
