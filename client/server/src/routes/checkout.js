import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { optionalCustomer, requireCustomer } from '../middleware/customerAuth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { createAdminNotification, recordAuditLog } from '../utils/audit.js';
import { createCustomerNotification } from '../utils/customerNotifications.js';
import { computeEstimatedDeliveryWindow } from '../utils/deliveryEstimate.js';

const router = Router();

async function computeCartValidation(supabase, rawItems = []) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { items: [], subtotal: 0, issues: ['Your cart is empty. Add products before checkout.'] };
  }

  // Merge duplicate variant_id lines before validating stock
  const mergedMap = new Map();
  for (const raw of rawItems) {
    if (!raw?.variant_id) continue;
    const qty = Math.floor(Number(raw.quantity) || 0);
    if (qty < 1) {
      return { items: [], subtotal: 0, issues: ['Quantity must be at least 1.'] };
    }
    const prev = mergedMap.get(raw.variant_id);
    mergedMap.set(raw.variant_id, {
      variant_id: raw.variant_id,
      quantity: (prev?.quantity || 0) + qty,
      client_price: raw.unit_price !== undefined ? Number(raw.unit_price) : prev?.client_price,
    });
  }

  const variantIds = Array.from(mergedMap.keys());
  if (variantIds.length === 0) {
    return { items: [], subtotal: 0, issues: ['Your cart is empty. Add products before checkout.'] };
  }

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

  for (const reqItem of mergedMap.values()) {
    const qty = reqItem.quantity;
    const v = byId[reqItem.variant_id];
    if (!v || !v.is_active || v.products?.status !== 'active') {
      issues.push('This product is currently unavailable.');
      continue;
    }
    if (v.stock_quantity <= 0) {
      issues.push('This product is currently unavailable.');
      continue;
    }
    if (v.stock_quantity < qty) {
      issues.push(`Only ${v.stock_quantity} units are available.`);
    }

    const unitPrice = Number(v.selling_price);
    if (
      reqItem.client_price !== undefined &&
      Number.isFinite(reqItem.client_price) &&
      Math.abs(reqItem.client_price - unitPrice) > 0.01
    ) {
      issues.push('The product price has changed. Please review your cart.');
    }

    const media = (v.products.product_media || []).slice().sort((a, b) => a.display_order - b.display_order);
    const primary = media.find((m) => m.is_primary) || media[0];
    const image_url = primary?.object_path
      ? supabase.storage.from(primary.bucket_name || 'product-media').getPublicUrl(primary.object_path).data?.publicUrl
      : null;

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
    const rawIdemKey = req.body?.idempotency_key || req.headers['x-idempotency-key'] || '';
    const idempotencyKey = String(rawIdemKey).trim().slice(0, 128) || null;

    if (!address_id) throw new AppError('Please select a valid delivery address.', 400);
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      throw new AppError('Your cart is empty. Add products before checkout.', 400);
    }

    const supabase = getSupabaseAdmin();

    // Idempotent replay check before creating any new order or Razorpay order
    if (idempotencyKey) {
      const { data: existingOrder } = await supabase
        .from('orders')
        .select('*, payment_records ( gateway_order_id, amount, currency, status )')
        .eq('customer_id', req.customer.id)
        .eq('idempotency_key', idempotencyKey)
        .is('deleted_at', null)
        .maybeSingle();

      if (existingOrder) {
        return res.status(200).json({
          order: existingOrder,
          idempotent_replay: true,
          payment_available: false,
        });
      }
    }

    const address = assertSupabaseOk(
      await supabase
        .from('customer_addresses')
        .select('*')
        .eq('id', address_id)
        .eq('customer_id', req.customer.id)
        .maybeSingle(),
      'Please select a valid delivery address.'
    );
    if (!address) throw new AppError('Please select a valid delivery address.', 404);

    // Serviceable delivery check when shipping & zones are configured
    const { data: shipCfg } = await supabase.from('shipping_settings').select('*').limit(1).maybeSingle();
    if (shipCfg?.is_configured) {
      const { data: activeZones } = await supabase
        .from('serviceable_zones')
        .select('postal_code, city, area_name')
        .eq('is_active', true);

      if (Array.isArray(activeZones) && activeZones.length > 0) {
        const addrPin = String(address.postal_code || '').trim();
        const addrCity = String(address.city || '').trim().toLowerCase();
        const isServiceable = activeZones.some(
          (z) =>
            (z.postal_code && String(z.postal_code).trim() === addrPin) ||
            (z.city && String(z.city).trim().toLowerCase() === addrCity)
        );
        if (!isServiceable) {
          throw new AppError('Sorry, delivery is not available at this location.', 400);
        }
      }
    }

    const { items, subtotal, issues } = await computeCartValidation(supabase, rawItems || []);
    if (issues.length > 0) throw new AppError(issues[0], 400);
    if (items.length === 0) throw new AppError('Your cart is empty. Add products before checkout.', 400);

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
    if (shipCfg && shipCfg.is_configured) {
      if (shipCfg.default_delivery_charge !== null) {
        deliveryCharge = Number(shipCfg.default_delivery_charge);
      }
      if (shipCfg.free_delivery_threshold !== null && subtotal - discountAmount >= Number(shipCfg.free_delivery_threshold)) {
        deliveryCharge = 0;
      }
    }

    const grandTotal = Number(Math.max(0, subtotal - discountAmount + taxAmount + deliveryCharge).toFixed(2));
    if (grandTotal <= 0) {
      throw new AppError('Order total must be greater than ₹0.00', 400);
    }
    const orderNumber = `FR-${Date.now().toString().slice(-8)}-${Math.floor(100 + Math.random() * 900)}`;

    const atomicItems = items.map((item) => ({
      product_id: item.product_id,
      variant_id: item.variant_id,
      product_name: item.product_name,
      variant_label: item.variant_label,
      sku: item.sku,
      hsn_code: taxConfig?.hsn_code || '',
      quantity: item.quantity,
      unit_mrp: item.unit_mrp,
      unit_price: item.unit_price,
      line_total: item.line_total,
    }));

    const { data: order, error: rpcErr } = await supabase.rpc('create_order_atomic', {
      p_customer_id: req.customer.id,
      p_idempotency_key: idempotencyKey,
      p_order_number: orderNumber,
      p_subtotal: subtotal,
      p_discount: discountAmount,
      p_coupon_code: coupon?.code || null,
      p_tax_amount: taxAmount,
      p_delivery_charge: deliveryCharge,
      p_grand_total: grandTotal,
      p_tax_configuration_id: taxConfig?.id || null,
      p_tax_snapshot: taxConfig || null,
      p_delivery_address_snapshot: address,
      p_customer_snapshot: {
        id: req.customer.id,
        full_name: req.customer.full_name,
        email: req.customer.email,
        phone: req.customer.phone,
      },
      p_gateway_order_id: null,
      p_items: atomicItems,
    });

    if (rpcErr) {
      // Concurrent duplicate idempotency race: return the existing order
      if (rpcErr.code === '23505' && idempotencyKey) {
        const { data: raceOrder } = await supabase
          .from('orders')
          .select('*, payment_records ( gateway_order_id, amount, currency, status )')
          .eq('customer_id', req.customer.id)
          .eq('idempotency_key', idempotencyKey)
          .is('deleted_at', null)
          .maybeSingle();

        if (raceOrder) {
          return res.status(200).json({
            order: raceOrder,
            idempotent_replay: true,
            payment_available: false,
          });
        }
      }
      throw new AppError(rpcErr.message || 'Unable to process checkout right now.', 400);
    }

    if (coupon) {
      await supabase
        .from('coupons')
        .update({ usage_count: (coupon.usage_count || 0) + 1 })
        .eq('id', coupon.id);
    }

    // Only after order + order_items creation succeeds in Supabase, mark order confirmed
    const confirmedAt = new Date().toISOString();
    const deliveryWindow = await computeEstimatedDeliveryWindow(supabase, {
      address,
      baseDate: confirmedAt,
    });

    const confirmedOrder = assertSupabaseOk(
      await supabase
        .from('orders')
        .update({
          order_status: 'confirmed',
          confirmed_at: confirmedAt,
          ...(deliveryWindow.estimated_delivery_start
            ? { estimated_delivery_start: deliveryWindow.estimated_delivery_start }
            : {}),
          ...(deliveryWindow.estimated_delivery_end
            ? { estimated_delivery_end: deliveryWindow.estimated_delivery_end }
            : {}),
        })
        .eq('id', order.id)
        .select()
        .single(),
      'Failed to confirm created order'
    );

    await supabase.from('order_status_history').insert({
      order_id: order.id,
      previous_status: order.order_status,
      new_status: 'confirmed',
      note: 'Order confirmed upon successful checkout',
    });

    await createCustomerNotification({
      customerId: req.customer.id,
      orderId: order.id,
      title: 'Order Confirmed',
      message: `Your order ${confirmedOrder.order_number} (₹${grandTotal.toFixed(2)}) has been confirmed!`,
      type: 'success',
    });

    await createAdminNotification({
      title: 'New Confirmed Order',
      message: `Order ${confirmedOrder.order_number} (₹${grandTotal.toFixed(2)}) has been placed and confirmed.`,
      severity: 'info',
      entityType: 'orders',
      entityId: order.id,
    });

    await recordAuditLog({
      action: 'order.created_and_confirmed',
      entityType: 'orders',
      entityId: order.id,
      summary: `Customer placed and confirmed order ${confirmedOrder.order_number} (₹${grandTotal.toFixed(2)})`,
    });

    res.status(201).json({
      order: confirmedOrder,
      payment_available: false,
    });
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
    order.order_status === 'awaiting_payment' ||
    order.order_status === 'pending' ||
    order.order_status === 'awaiting_admin_approval'
      ? 'confirmed'
      : order.order_status;

  const confirmedAt =
    order.confirmed_at || (nextOrderStatus === 'confirmed' ? new Date().toISOString() : null);

  let estimatedStart = order.estimated_delivery_start || null;
  let estimatedEnd = order.estimated_delivery_end || null;
  if (!estimatedStart && nextOrderStatus === 'confirmed') {
    const window = await computeEstimatedDeliveryWindow(supabase, {
      address: order.delivery_address_snapshot,
      baseDate: confirmedAt || order.placed_at,
    });
    estimatedStart = window.estimated_delivery_start;
    estimatedEnd = window.estimated_delivery_end;
  }

  const updatedOrder = assertSupabaseOk(
    await supabase
      .from('orders')
      .update({
        payment_status: 'paid',
        order_status: nextOrderStatus,
        ...(confirmedAt ? { confirmed_at: confirmedAt } : {}),
        ...(estimatedStart ? { estimated_delivery_start: estimatedStart } : {}),
        ...(estimatedEnd ? { estimated_delivery_end: estimatedEnd } : {}),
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
      note: `Razorpay payment ${rzpPayment.id} verified via ${source}; order confirmed automatically`,
    });
  }

  await createCustomerNotification({
    customerId: order.customer_id,
    orderId: order.id,
    title: 'Payment Confirmed',
    message: `Payment of ₹${Number(order.grand_total).toFixed(2)} for order ${order.order_number} was verified.`,
    type: 'success',
  });

  if (nextOrderStatus === 'confirmed') {
    await createCustomerNotification({
      customerId: order.customer_id,
      orderId: order.id,
      title: 'Order Confirmed',
      message: `Your order ${order.order_number} is confirmed! We are preparing your fresh juices.`,
      type: 'success',
    });
  }

  await createAdminNotification({
    title: 'New Confirmed Order',
    message: `Order ${order.order_number} (₹${Number(order.grand_total).toFixed(2)}) has been paid via Razorpay and automatically confirmed.`,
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
  asyncHandler(async (_req, _res) => {
    throw new AppError('Online payment verification is currently unavailable.', 503);
  })
);

async function releaseOrderStockOnce(supabase, orderId, orderNumber, reasonText) {
  const { data: pr } = await supabase
    .from('payment_records')
    .select('id, status, metadata')
    .eq('order_id', orderId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!pr || pr.status === 'paid' || pr.metadata?.stock_released === true) {
    return;
  }

  const { data: orderItems } = await supabase
    .from('order_items')
    .select('variant_id, quantity')
    .eq('order_id', orderId);

  for (const item of orderItems || []) {
    await supabase.rpc('record_stock_movement', {
      p_variant_id: item.variant_id,
      p_quantity_delta: item.quantity,
      p_reason: 'order_cancelled',
      p_reference_type: 'payment_failed_release',
      p_notes: `Released reserved stock for ${orderNumber}: ${reasonText}`,
    });
  }

  await supabase
    .from('payment_records')
    .update({
      metadata: { ...(pr.metadata || {}), stock_released: true },
    })
    .eq('id', pr.id);
}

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

    await releaseOrderStockOnce(supabase, order.id, order.order_number, reason || 'payment_failed');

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

export const razorpayWebhookHandler = asyncHandler(async (_req, res) => {
  res.status(503).json({
    success: false,
    message: 'Online payment webhook is currently unavailable.',
  });
});

export default router;
