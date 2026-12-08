import crypto from 'crypto';
import { Router } from 'express';
import { env } from '../config/env.js';
import { getSupabaseAdmin } from '../config/supabase.js';
import { optionalCustomer, requireCustomer } from '../middleware/customerAuth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { createAdminNotification, recordAuditLog } from '../utils/audit.js';
import { createCustomerNotification } from '../utils/customerNotifications.js';
import { computeEstimatedDeliveryWindow } from '../utils/deliveryEstimate.js';
import { calculateOrderTax } from '../utils/gst.js';
import { isValidIndianPhone, isValidIndianPincode } from '../utils/validation.js';
import { ensureOrderInvoice } from '../utils/invoice.js';
import { buildOrderConfirmationEmail, sendTransactionalEmail } from '../utils/email.js';
import {
  createRazorpayOrder,
  fetchRazorpayPayment,
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
} from '../utils/razorpay.js';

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
      `id, product_id, variant_id:id, variant_label, volume_ml, pack_quantity, sku, selling_price, mrp, stock_quantity, is_active,
       products:product_id ( *, product_categories ( category_id ), product_media ( bucket_name, object_path, is_primary, display_order ) )`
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
      hsn_code: v.products?.hsn_code || null,
      gst_rate_percent: v.products?.gst_rate_percent ?? null,
      is_tax_inclusive: v.products?.is_tax_inclusive ?? null,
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
  '/preview',
  optionalCustomer,
  asyncHandler(async (req, res) => {
    const { items: rawItems = [], coupon_code, address_id } = req.body || {};
    const supabase = getSupabaseAdmin();

    const { items, subtotal, issues } = await computeCartValidation(supabase, rawItems);
    if (items.length === 0) {
      return res.json({
        items: [],
        subtotal: 0,
        discount_amount: 0,
        delivery_charge: 0,
        tax_amount: 0,
        cgst_amount: 0,
        sgst_amount: 0,
        igst_amount: 0,
        grand_total: 0,
        is_gst_registered: false,
        supply_type: 'unconfigured',
        issues,
      });
    }

    let discountAmount = 0;
    if (coupon_code) {
      try {
        const couponRes = await computeCouponDiscount(
          supabase,
          coupon_code,
          items,
          subtotal,
          req.customer?.id || null
        );
        discountAmount = couponRes.discountAmount;
      } catch {
        discountAmount = 0;
      }
    }

    let deliveryState = '';
    if (address_id && req.customer?.id) {
      const { data: addr } = await supabase
        .from('customer_addresses')
        .select('state')
        .eq('id', address_id)
        .eq('customer_id', req.customer.id)
        .maybeSingle();
      deliveryState = addr?.state || '';
    }

    const [shipRes, taxRes, bizRes] = await Promise.all([
      supabase.from('shipping_settings').select('*').limit(1).maybeSingle(),
      supabase.from('tax_configurations').select('*').eq('is_active', true).limit(1).maybeSingle(),
      supabase.from('business_settings').select('*').limit(1).maybeSingle(),
    ]);

    const shipCfg = shipRes.data;
    let deliveryCharge = 0;
    if (shipCfg?.is_configured) {
      if (shipCfg.default_delivery_charge !== null) {
        deliveryCharge = Number(shipCfg.default_delivery_charge);
      }
      if (
        shipCfg.free_delivery_threshold !== null &&
        subtotal - discountAmount >= Number(shipCfg.free_delivery_threshold)
      ) {
        deliveryCharge = 0;
      }
    }

    const taxSummary = calculateOrderTax({
      items,
      discountAmount,
      deliveryCharge,
      taxConfig: !taxRes.error ? taxRes.data : null,
      businessSettings: !bizRes.error ? bizRes.data : null,
      deliveryState,
    });

    res.json({
      ...taxSummary,
      issues,
      payment_available: env.isRazorpayConfigured,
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
        const pr = existingOrder.payment_records?.[0];
        const canResumePay =
          env.isRazorpayConfigured &&
          existingOrder.payment_status !== 'paid' &&
          pr?.gateway_order_id;
        return res.status(200).json({
          order: existingOrder,
          idempotent_replay: true,
          payment_available: Boolean(canResumePay),
          razorpay: canResumePay
            ? {
                key_id: env.razorpayKeyId,
                order_id: pr.gateway_order_id,
                amount: Math.round(Number(existingOrder.grand_total) * 100),
                currency: existingOrder.currency || 'INR',
              }
            : null,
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
    if (!isValidIndianPhone(address.phone)) {
      throw new AppError('Selected delivery address must have a valid 10-digit Indian mobile number.', 400);
    }
    if (!isValidIndianPincode(address.postal_code)) {
      throw new AppError('Selected delivery address must have a valid 6-digit Indian PIN code.', 400);
    }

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

    // Load active tax configuration & business settings
    const [taxRes, bizRes] = await Promise.all([
      supabase.from('tax_configurations').select('*').eq('is_active', true).limit(1).maybeSingle(),
      supabase.from('business_settings').select('*').limit(1).maybeSingle(),
    ]);
    const taxConfig = !taxRes.error ? taxRes.data : null;
    const businessSettings = !bizRes.error ? bizRes.data : null;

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

    const taxSummary = calculateOrderTax({
      items,
      discountAmount,
      deliveryCharge,
      taxConfig,
      businessSettings,
      deliveryState: address.state,
    });

    const taxAmount = taxSummary.tax_amount;
    const grandTotal = taxSummary.grand_total;
    if (grandTotal <= 0) {
      throw new AppError('Order total must be greater than ₹0.00', 400);
    }
    const orderNumber = `FR-${Date.now().toString().slice(-8)}-${Math.floor(100 + Math.random() * 900)}`;

    const atomicItems = items.map((item, idx) => ({
      product_id: item.product_id,
      variant_id: item.variant_id,
      product_name: item.product_name,
      variant_label: item.variant_label,
      sku: item.sku,
      hsn_code: taxSummary.items[idx]?.hsn_code || taxConfig?.hsn_code || '',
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
      p_tax_snapshot: taxSummary,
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

    // Persist CGST / SGST / IGST breakdown on order
    await supabase
      .from('orders')
      .update({
        cgst_amount: taxSummary.cgst_amount,
        sgst_amount: taxSummary.sgst_amount,
        igst_amount: taxSummary.igst_amount,
      })
      .eq('id', order.id);

    // If Razorpay is configured, create a Razorpay Order and await payment verification
    if (env.isRazorpayConfigured) {
      const amountPaise = Math.round(grandTotal * 100);
      const rzpOrder = await createRazorpayOrder({
        amountPaise,
        currency: 'INR',
        receipt: orderNumber,
        notes: {
          order_id: order.id,
          order_number: orderNumber,
          customer_id: req.customer.id,
        },
      });

      await supabase
        .from('payment_records')
        .update({
          gateway_order_id: rzpOrder.id,
          status: 'pending',
        })
        .eq('order_id', order.id);

      const awaitingOrder = assertSupabaseOk(
        await supabase
          .from('orders')
          .update({ order_status: 'awaiting_payment', payment_status: 'pending' })
          .eq('id', order.id)
          .select()
          .single(),
        'Failed to update order awaiting payment'
      );

      await recordAuditLog({
        action: 'order.razorpay_order_created',
        entityType: 'orders',
        entityId: order.id,
        summary: `Created Razorpay order ${rzpOrder.id} for ${orderNumber} (₹${grandTotal.toFixed(2)})`,
      });

      return res.status(201).json({
        order: awaitingOrder,
        payment_available: true,
        razorpay: {
          key_id: env.razorpayKeyId,
          order_id: rzpOrder.id,
          amount: rzpOrder.amount,
          currency: rzpOrder.currency || 'INR',
        },
      });
    }

    // Fallback when Razorpay is not configured: confirm order directly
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

    const invoice = await ensureOrderInvoice(supabase, {
      orderId: order.id,
      paymentMethod: 'offline',
      paymentStatus: confirmedOrder.payment_status,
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
      invoice,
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

  const invoice = await ensureOrderInvoice(supabase, {
    orderId: order.id,
    paymentMethod: rzpPayment.method || 'razorpay',
    paymentStatus: 'paid',
  });

  const customerEmail = order.customer_snapshot?.email;
  if (customerEmail) {
    const emailPayload = buildOrderConfirmationEmail({ order: updatedOrder, invoice });
    await sendTransactionalEmail({ to: customerEmail, ...emailPayload });
  }

  return { alreadyProcessed: false, order: updatedOrder, invoice };
}

router.post(
  '/verify-payment',
  requireCustomer,
  asyncHandler(async (req, res) => {
    const {
      order_id,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body || {};

    if (!order_id || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new AppError(
        'order_id, razorpay_order_id, razorpay_payment_id, and razorpay_signature are required',
        400
      );
    }

    const isValidSig = verifyRazorpaySignature({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });
    if (!isValidSig) {
      throw new AppError('Invalid Razorpay payment signature', 400);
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
      throw new AppError('Payment record does not match this order', 400);
    }

    const rzpPayment = await fetchRazorpayPayment(razorpay_payment_id);
    if (rzpPayment.order_id && rzpPayment.order_id !== razorpay_order_id) {
      throw new AppError('Razorpay payment does not belong to this order', 400);
    }

    const result = await finalizePaidOrder({
      supabase,
      order,
      paymentRecord,
      rzpPayment,
      source: 'verify_payment_endpoint',
    });

    res.json({
      verified: true,
      already_processed: result.alreadyProcessed,
      order: result.order,
      invoice: result.invoice || null,
    });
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

export const razorpayWebhookHandler = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));

  if (!env.razorpayWebhookSecret) {
    return res.status(503).json({
      success: false,
      message: 'Razorpay webhook secret is not configured.',
    });
  }

  const isValid = verifyRazorpayWebhookSignature({ rawBody, signature });
  if (!isValid) {
    return res.status(400).json({ success: false, message: 'Invalid webhook signature' });
  }

  let payload = {};
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return res.status(400).json({ success: false, message: 'Invalid webhook JSON payload' });
  }

  const eventType = payload.event || 'unknown';
  const paymentEntity = payload.payload?.payment?.entity || null;
  const orderEntity = payload.payload?.order?.entity || null;
  const refundEntity = payload.payload?.refund?.entity || null;

  const rzpOrderId = paymentEntity?.order_id || orderEntity?.id || null;
  const rzpPaymentId = paymentEntity?.id || refundEntity?.payment_id || null;
  const rzpRefundId = refundEntity?.id || null;

  const fallbackHash = crypto.createHash('sha256').update(rawBody).digest('hex');
  const eventId = String(req.headers['x-razorpay-event-id'] || payload.id || `${eventType}:${fallbackHash}`);

  const supabase = getSupabaseAdmin();

  // Deduplicate webhook delivery
  const { data: existingEvent } = await supabase
    .from('razorpay_webhook_events')
    .select('id, status')
    .eq('event_id', eventId)
    .maybeSingle();

  if (existingEvent && existingEvent.status === 'processed') {
    return res.status(200).json({ received: true, duplicate: true, event_id: eventId });
  }

  if (!existingEvent) {
    await supabase.from('razorpay_webhook_events').insert({
      event_id: eventId,
      event_type: eventType,
      razorpay_order_id: rzpOrderId,
      razorpay_payment_id: rzpPaymentId,
      razorpay_refund_id: rzpRefundId,
      status: 'received',
      payload,
    });
  }

  try {
    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      if (rzpOrderId) {
        const { data: pr } = await supabase
          .from('payment_records')
          .select('*')
          .eq('gateway_order_id', rzpOrderId)
          .maybeSingle();

        if (pr) {
          const { data: order } = await supabase
            .from('orders')
            .select('*')
            .eq('id', pr.order_id)
            .is('deleted_at', null)
            .maybeSingle();

          if (order) {
            const paymentObj = paymentEntity || (rzpPaymentId ? await fetchRazorpayPayment(rzpPaymentId) : null);
            if (paymentObj && paymentObj.status === 'captured') {
              await finalizePaidOrder({
                supabase,
                order,
                paymentRecord: pr,
                rzpPayment: paymentObj,
                source: `webhook:${eventType}`,
              });
            }
          }
        }
      }
    } else if (eventType === 'payment.failed') {
      if (rzpOrderId) {
        const { data: pr } = await supabase
          .from('payment_records')
          .select('*')
          .eq('gateway_order_id', rzpOrderId)
          .maybeSingle();

        if (pr && pr.status !== 'paid') {
          await supabase
            .from('payment_records')
            .update({
              gateway_payment_id: rzpPaymentId || pr.gateway_payment_id,
              status: 'failed',
              metadata: {
                ...(pr.metadata || {}),
                failure_reason: paymentEntity?.error_description || 'payment.failed',
              },
            })
            .eq('id', pr.id);

          const { data: order } = await supabase
            .from('orders')
            .select('id, order_number, payment_status')
            .eq('id', pr.order_id)
            .maybeSingle();

          if (order && order.payment_status !== 'paid') {
            await releaseOrderStockOnce(supabase, order.id, order.order_number, 'webhook:payment.failed');
            await supabase
              .from('orders')
              .update({ payment_status: 'failed' })
              .eq('id', order.id)
              .neq('payment_status', 'paid');
          }
        }
      }
    } else if (eventType === 'refund.created' || eventType === 'refund.processed' || eventType === 'refund.failed') {
      if (rzpRefundId) {
        const nextStatus =
          eventType === 'refund.processed' ? 'processed' : eventType === 'refund.failed' ? 'failed' : 'pending';
        await supabase
          .from('refund_records')
          .update({
            status: nextStatus,
            ...(nextStatus === 'processed' ? { processed_at: new Date().toISOString() } : {}),
            updated_at: new Date().toISOString(),
          })
          .eq('razorpay_refund_id', rzpRefundId);

        if (nextStatus === 'processed' && rzpPaymentId) {
          const { data: pr } = await supabase
            .from('payment_records')
            .select('id, order_id, amount')
            .eq('gateway_payment_id', rzpPaymentId)
            .maybeSingle();

          if (pr) {
            const { data: refunds } = await supabase
              .from('refund_records')
              .select('amount, status')
              .eq('order_id', pr.order_id)
              .eq('status', 'processed');
            const totalRefunded = (refunds || []).reduce((s, r) => s + Number(r.amount || 0), 0);
            const paymentStatus = totalRefunded >= Number(pr.amount || 0) ? 'refunded' : 'partially_refunded';
            await supabase.from('orders').update({ payment_status: paymentStatus }).eq('id', pr.order_id);
            await supabase.from('payment_records').update({ status: paymentStatus }).eq('id', pr.id);
          }
        }
      }
    }

    await supabase
      .from('razorpay_webhook_events')
      .update({ status: 'processed', processed_at: new Date().toISOString() })
      .eq('event_id', eventId);

    return res.status(200).json({ received: true, event_id: eventId, event_type: eventType });
  } catch (err) {
    await supabase
      .from('razorpay_webhook_events')
      .update({ status: 'failed', error_message: err.message })
      .eq('event_id', eventId);
    throw err;
  }
});

export default router;
