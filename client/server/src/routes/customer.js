import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireCustomer } from '../middleware/customerAuth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';
import { createCustomerNotification } from '../utils/customerNotifications.js';
import { computeEstimatedDeliveryWindow } from '../utils/deliveryEstimate.js';
import { ensureOrderInvoice, renderInvoicePdfBuffer } from '../utils/invoice.js';
import {
  isValidFullName,
  isValidIndianPhone,
  isValidIndianPincode,
  normalizeIndianPhone,
} from '../utils/validation.js';

const router = Router();
router.use(requireCustomer);

// --- Profile ---
router.get('/profile', (req, res) => {
  res.json({ customer: req.customer });
});

router.put(
  '/profile',
  asyncHandler(async (req, res) => {
    const fullName = String(req.body?.full_name || '').trim();
    const rawPhone = req.body?.phone ? String(req.body.phone).trim() : '';
    if (!isValidFullName(fullName)) {
      throw new AppError('Full name is required and must contain letters and spaces only', 400);
    }
    if (rawPhone && !isValidIndianPhone(rawPhone)) {
      throw new AppError('Enter a valid 10-digit Indian mobile number', 400);
    }
    const phone = rawPhone ? normalizeIndianPhone(rawPhone) : null;

    const supabase = getSupabaseAdmin();
    const customer = assertSupabaseOk(
      await supabase
        .from('customers')
        .update({ full_name: fullName, phone })
        .eq('id', req.customer.id)
        .select('id, auth_user_id, full_name, email, phone, account_status, created_at')
        .single(),
      'Failed to update profile'
    );
    res.json({ customer });
  })
);

// --- Addresses ---
router.get(
  '/addresses',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const addresses = assertSupabaseOk(
      await supabase
        .from('customer_addresses')
        .select('*')
        .eq('customer_id', req.customer.id)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: false }),
      'Failed to fetch addresses'
    );
    res.json({ addresses: addresses || [] });
  })
);

router.post(
  '/addresses',
  asyncHandler(async (req, res) => {
    const {
      label,
      recipient_name,
      phone,
      address_line1,
      address_line2,
      landmark,
      city,
      state,
      postal_code,
      country = 'India',
      is_default = false,
    } = req.body;

    if (!recipient_name?.trim() || !phone?.trim() || !address_line1?.trim() || !city?.trim() || !state?.trim() || !postal_code?.trim()) {
      throw new AppError('Recipient name, phone, address line 1, city, state, and PIN code are required', 400);
    }
    if (!isValidFullName(recipient_name)) {
      throw new AppError('Recipient name must contain letters and spaces only', 400);
    }
    if (!isValidIndianPhone(phone)) {
      throw new AppError('Enter a valid 10-digit Indian mobile number', 400);
    }
    if (address_line1.trim().length < 5) {
      throw new AppError('Please enter a complete street address', 400);
    }
    if (!isValidIndianPincode(postal_code)) {
      throw new AppError('PIN code must be a valid 6-digit Indian PIN code', 400);
    }
    const cleanPhone = normalizeIndianPhone(phone);

    const supabase = getSupabaseAdmin();
    if (is_default) {
      await supabase
        .from('customer_addresses')
        .update({ is_default: false })
        .eq('customer_id', req.customer.id);
    }

    const address = assertSupabaseOk(
      await supabase
        .from('customer_addresses')
        .insert({
          customer_id: req.customer.id,
          label: label?.trim() || null,
          recipient_name: recipient_name.trim(),
          phone: cleanPhone,
          address_line1: address_line1.trim(),
          address_line2: address_line2?.trim() || null,
          landmark: landmark?.trim() || null,
          city: city.trim(),
          state: state.trim(),
          postal_code: postal_code.trim(),
          country: country.trim(),
          is_default: Boolean(is_default),
        })
        .select()
        .single(),
      'Failed to save address'
    );

    res.status(201).json({ address });
  })
);

router.put(
  '/addresses/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const supabase = getSupabaseAdmin();
    const existing = assertSupabaseOk(
      await supabase
        .from('customer_addresses')
        .select('*')
        .eq('id', id)
        .eq('customer_id', req.customer.id)
        .maybeSingle()
    );
    if (!existing) throw new AppError('Address not found', 404);

    if (req.body.is_default) {
      await supabase
        .from('customer_addresses')
        .update({ is_default: false })
        .eq('customer_id', req.customer.id);
    }

    const address = assertSupabaseOk(
      await supabase
        .from('customer_addresses')
        .update({
          label: req.body.label?.trim() ?? existing.label,
          recipient_name: req.body.recipient_name?.trim() || existing.recipient_name,
          phone: req.body.phone?.trim() || existing.phone,
          address_line1: req.body.address_line1?.trim() || existing.address_line1,
          address_line2: req.body.address_line2 !== undefined ? req.body.address_line2?.trim() || null : existing.address_line2,
          landmark: req.body.landmark !== undefined ? req.body.landmark?.trim() || null : existing.landmark,
          city: req.body.city?.trim() || existing.city,
          state: req.body.state?.trim() || existing.state,
          postal_code: req.body.postal_code?.trim() || existing.postal_code,
          is_default: req.body.is_default !== undefined ? Boolean(req.body.is_default) : existing.is_default,
        })
        .eq('id', id)
        .eq('customer_id', req.customer.id)
        .select()
        .single(),
      'Failed to update address'
    );

    res.json({ address });
  })
);

router.delete(
  '/addresses/:id',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    assertSupabaseOk(
      await supabase
        .from('customer_addresses')
        .delete()
        .eq('id', req.params.id)
        .eq('customer_id', req.customer.id),
      'Failed to delete address'
    );
    res.json({ deleted: true });
  })
);

// --- Wishlist ---
router.get(
  '/wishlist',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('wishlists')
      .select(
        `id, product_id, variant_id, created_at,
         products:product_id (
           id, name, slug, status, short_description,
           product_variants ( id, variant_label, selling_price, mrp, stock_quantity, is_default, is_active ),
           product_media ( bucket_name, object_path, alt_text, is_primary, display_order )
         )`
      )
      .eq('customer_id', req.customer.id)
      .order('created_at', { ascending: false });

    if (error) throw new AppError(error.message, 400);

    const items = (data || []).map((row) => {
      const p = row.products;
      const media = (p?.product_media || [])
        .slice()
        .sort((a, b) => a.display_order - b.display_order)
        .map((m) => ({
          ...m,
          public_url: m.object_path
            ? supabase.storage.from(m.bucket_name || 'product-media').getPublicUrl(m.object_path).data?.publicUrl
            : null,
        }));
      const primary = media.find((m) => m.is_primary) || media[0];
      const image_url = primary?.public_url || null;
      return {
        ...row,
        products: p ? { ...p, product_media: media, image_url } : null,
      };
    });

    res.json({ items });
  })
);

router.post(
  '/wishlist',
  asyncHandler(async (req, res) => {
    const { product_id, variant_id = null } = req.body;
    if (!product_id) throw new AppError('product_id is required', 400);

    const supabase = getSupabaseAdmin();
    const item = assertSupabaseOk(
      await supabase
        .from('wishlists')
        .upsert(
          { customer_id: req.customer.id, product_id, variant_id },
          { onConflict: 'customer_id,product_id' }
        )
        .select()
        .single(),
      'Failed to add to wishlist'
    );
    res.status(201).json({ item });
  })
);

router.post(
  '/wishlist/merge',
  asyncHandler(async (req, res) => {
    const rawIds = Array.isArray(req.body?.product_ids) ? req.body.product_ids : [];
    const productIds = Array.from(new Set(rawIds.filter(Boolean))).slice(0, 50);
    if (productIds.length > 0) {
      const supabase = getSupabaseAdmin();
      const rows = productIds.map((pid) => ({
        customer_id: req.customer.id,
        product_id: pid,
      }));
      assertSupabaseOk(
        await supabase
          .from('wishlists')
          .upsert(rows, { onConflict: 'customer_id,product_id', ignoreDuplicates: true }),
        'Failed to merge wishlist'
      );
    }
    res.json({ merged: true });
  })
);

router.delete(
  '/wishlist/:productId',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    assertSupabaseOk(
      await supabase
        .from('wishlists')
        .delete()
        .eq('customer_id', req.customer.id)
        .eq('product_id', req.params.productId),
      'Failed to remove from wishlist'
    );
    res.json({ deleted: true });
  })
);

// --- Customer Orders ---
router.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const orders = assertSupabaseOk(
      await supabase
        .from('orders')
        .select(
          'id, order_number, order_status, payment_status, grand_total, placed_at, estimated_delivery_start, estimated_delivery_end, order_items ( id, product_id, product_name_snapshot, variant_label_snapshot, quantity )'
        )
        .eq('customer_id', req.customer.id)
        .is('deleted_at', null)
        .order('placed_at', { ascending: false }),
      'Failed to fetch orders'
    );

    const orderIds = (orders || []).map((o) => o.id);
    const productIds = Array.from(
      new Set(
        (orders || [])
          .flatMap((o) => o.order_items || [])
          .map((it) => it.product_id)
          .filter(Boolean)
      )
    );

    let shipmentsByOrder = {};
    const imageByProduct = {};
    let reviewsByItemId = {};
    let reviewsByOrderProd = {};

    const [shipRes, mediaRes, revRes] = await Promise.all([
      orderIds.length > 0
        ? supabase
            .from('shipments')
            .select('id, order_id, courier_name, tracking_number, tracking_url, shipping_date, estimated_delivery_date, current_status, updated_at')
            .in('order_id', orderIds)
        : Promise.resolve({ data: [] }),
      productIds.length > 0
        ? supabase
            .from('product_media')
            .select('product_id, bucket_name, object_path, is_primary, display_order')
            .in('product_id', productIds)
            .order('is_primary', { ascending: false })
            .order('display_order', { ascending: true })
        : Promise.resolve({ data: [] }),
      orderIds.length > 0
        ? supabase
            .from('product_reviews')
            .select('*')
            .eq('customer_id', req.customer.id)
        : Promise.resolve({ data: [] }),
    ]);

    if (shipRes.error) {
      console.error('[CustomerOrders] shipments lookup error:', {
        route: 'GET /api/customer/orders',
        customerId: req.customer.id,
        code: shipRes.error.code || null,
        message: shipRes.error.message,
      });
    }
    if (mediaRes.error) {
      console.error('[CustomerOrders] product_media lookup error:', {
        route: 'GET /api/customer/orders',
        customerId: req.customer.id,
        code: mediaRes.error.code || null,
        message: mediaRes.error.message,
      });
    }
    if (revRes.error) {
      console.error('[CustomerOrders] product_reviews lookup error:', {
        route: 'GET /api/customer/orders',
        customerId: req.customer.id,
        code: revRes.error.code || null,
        message: revRes.error.message,
      });
    }

    shipmentsByOrder = Object.fromEntries((shipRes.data || []).map((s) => [s.order_id, s]));
    for (const r of revRes.data || []) {
      if (r.order_item_id) {
        reviewsByItemId[r.order_item_id] = r;
      }
      if (r.order_id && r.product_id) {
        reviewsByOrderProd[`${r.order_id}:${r.product_id}`] = r;
      } else if (r.product_id && !reviewsByOrderProd[`*:${r.product_id}`]) {
        reviewsByOrderProd[`*:${r.product_id}`] = r;
      }
    }

    for (const m of mediaRes.data || []) {
      if (!imageByProduct[m.product_id] && m.object_path) {
        imageByProduct[m.product_id] =
          supabase.storage.from(m.bucket_name || 'product-media').getPublicUrl(m.object_path).data?.publicUrl || null;
      }
    }

    res.json({
      orders: (orders || []).map((o) => {
        const ship = shipmentsByOrder[o.id] || null;
        return {
          ...o,
          is_delivered: o.order_status === 'delivered' || ship?.current_status === 'Delivered',
          order_items: (o.order_items || []).map((it) => ({
            ...it,
            product_image_url: imageByProduct[it.product_id] || null,
            review:
              reviewsByItemId[it.id] ||
              reviewsByOrderProd[`${o.id}:${it.product_id}`] ||
              reviewsByOrderProd[`*:${it.product_id}`] ||
              null,
          })),
          shipment: ship,
        };
      }),
    });
  })
);

router.get(
  '/orders/:id/invoice',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const order = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('id, customer_id, order_number, payment_status, invoice_number')
        .eq('id', req.params.id)
        .eq('customer_id', req.customer.id)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to load order'
    );
    if (!order) throw new AppError('Order not found', 404);

    const eligibleForInvoice =
      ['paid', 'refunded', 'partially_refunded', 'refund_pending'].includes(order.payment_status) ||
      Boolean(order.invoice_number);

    if (!eligibleForInvoice) {
      throw new AppError('Invoice is not available until payment is confirmed.', 404);
    }

    const invoice = await ensureOrderInvoice(supabase, {
      orderId: order.id,
      paymentStatus: order.payment_status,
    });

    if (!invoice) {
      throw new AppError('Unable to generate invoice for this order.', 500);
    }

    res.json({ invoice });
  })
);

router.get(
  '/orders/:id/invoice/pdf',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const order = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('id, customer_id, order_number, payment_status, invoice_number')
        .eq('id', req.params.id)
        .eq('customer_id', req.customer.id)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to load order'
    );
    if (!order) throw new AppError('Order not found', 404);

    const eligibleForInvoice =
      ['paid', 'refunded', 'partially_refunded', 'refund_pending'].includes(order.payment_status) ||
      Boolean(order.invoice_number);

    if (!eligibleForInvoice) {
      throw new AppError('Invoice is not available until payment is confirmed.', 404);
    }

    const invoice = await ensureOrderInvoice(supabase, {
      orderId: order.id,
      paymentStatus: order.payment_status,
    });
    if (!invoice) {
      throw new AppError('Unable to generate invoice PDF.', 500);
    }

    const pdfBuffer = await renderInvoicePdfBuffer(invoice);
    const safeOrderNum = String(order.order_number || order.id).replace(/[^A-Za-z0-9_-]/g, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="FRESHORA-Invoice-${safeOrderNum}.pdf"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);
  })
);

router.get(
  '/payments',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const { data: orders } = await supabase
      .from('orders')
      .select('id, order_number, grand_total, payment_status, placed_at, payment_records ( * )')
      .eq('customer_id', req.customer.id)
      .is('deleted_at', null)
      .order('placed_at', { ascending: false });

    const payments = (orders || []).flatMap((o) =>
      (o.payment_records || []).map((pr) => ({
        ...pr,
        order_number: o.order_number,
        order_payment_status: o.payment_status,
        placed_at: o.placed_at,
      }))
    );

    res.json({ payments });
  })
);

router.get(
  '/orders/:id/tracking',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const order = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('id, order_number, order_status, payment_status, placed_at, estimated_delivery_start, estimated_delivery_end')
        .eq('id', req.params.id)
        .eq('customer_id', req.customer.id)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to fetch order tracking'
    );
    if (!order) throw new AppError('Order not found', 404);

    const { data: shipment } = await supabase
      .from('shipments')
      .select('id, order_id, courier_name, tracking_number, tracking_url, shipping_date, estimated_delivery_date, current_status, updated_at')
      .eq('order_id', order.id)
      .maybeSingle();

    let events = [];
    if (shipment) {
      const { data: evRows } = await supabase
        .from('shipment_events')
        .select('id, status, description, event_timestamp, created_at')
        .eq('shipment_id', shipment.id)
        .order('event_timestamp', { ascending: true })
        .order('created_at', { ascending: true });
      events = evRows || [];
    }

    res.json({ order, shipment: shipment || null, events });
  })
);

router.get(
  '/orders/:id',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const order = assertSupabaseOk(
      await supabase
        .from('orders')
        .select(
          '*, order_items ( * ), order_status_history ( id, previous_status, new_status, note, created_at ), payment_records ( id, gateway, gateway_order_id, gateway_payment_id, gateway_refund_id, amount, currency, status, method, recorded_at, created_at )'
        )
        .eq('id', req.params.id)
        .eq('customer_id', req.customer.id)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to fetch order'
    );
    if (!order) throw new AppError('Order not found', 404);

    // Sort status history chronologically
    order.order_status_history = (order.order_status_history || [])
      .slice()
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

    // Enrich order_items with product image, slug, and current variant/stock state for Repeat Order
    const productIds = Array.from(new Set((order.order_items || []).map((i) => i.product_id).filter(Boolean)));
    const variantIds = Array.from(new Set((order.order_items || []).map((i) => i.variant_id).filter(Boolean)));

    const [mediaRes, prodRes, varRes] = await Promise.all([
      productIds.length > 0
        ? supabase
            .from('product_media')
            .select('product_id, bucket_name, object_path, is_primary, display_order')
            .in('product_id', productIds)
            .order('is_primary', { ascending: false })
            .order('display_order', { ascending: true })
        : Promise.resolve({ data: [] }),
      productIds.length > 0
        ? supabase.from('products').select('id, slug, status').in('id', productIds)
        : Promise.resolve({ data: [] }),
      variantIds.length > 0
        ? supabase
            .from('product_variants')
            .select('id, variant_label, sku, selling_price, mrp, stock_quantity, is_active')
            .in('id', variantIds)
        : Promise.resolve({ data: [] }),
    ]);

    const imageMap = {};
    for (const m of mediaRes.data || []) {
      if (!imageMap[m.product_id] && m.object_path) {
        imageMap[m.product_id] =
          supabase.storage.from(m.bucket_name || 'product-media').getPublicUrl(m.object_path).data?.publicUrl || null;
      }
    }
    const prodMap = Object.fromEntries((prodRes.data || []).map((p) => [p.id, p]));
    const varMap = Object.fromEntries((varRes.data || []).map((v) => [v.id, v]));

    order.order_items = (order.order_items || []).map((item) => {
      const p = prodMap[item.product_id];
      const v = varMap[item.variant_id];
      return {
        ...item,
        product_image_url: imageMap[item.product_id] || null,
        product_slug: p?.slug || null,
        current_product_status: p?.status || null,
        current_variant: v || null,
      };
    });

    if (
      !order.estimated_delivery_start &&
      !['cancelled', 'rejected', 'awaiting_payment', 'pending'].includes(order.order_status)
    ) {
      const window = await computeEstimatedDeliveryWindow(supabase, {
        address: order.delivery_address_snapshot,
        baseDate: order.confirmed_at || order.placed_at || order.created_at,
      });
      order.estimated_delivery_start = window.estimated_delivery_start;
      order.estimated_delivery_end = window.estimated_delivery_end;
    }

    const { data: shipment } = await supabase
      .from('shipments')
      .select('id, order_id, courier_name, tracking_number, tracking_url, shipping_date, estimated_delivery_date, current_status, updated_at')
      .eq('order_id', order.id)
      .maybeSingle();

    let shipmentEvents = [];
    if (shipment) {
      const { data: evRows } = await supabase
        .from('shipment_events')
        .select('id, status, description, event_timestamp, created_at')
        .eq('shipment_id', shipment.id)
        .order('event_timestamp', { ascending: true })
        .order('created_at', { ascending: true });
      shipmentEvents = evRows || [];
    }

    order.shipment = shipment || null;
    order.shipment_events = shipmentEvents;

    res.json({ order });
  })
);

const PRE_SHIPMENT_STATUSES = new Set([
  'awaiting_payment',
  'pending',
  'confirmed',
  'processing',
  'preparing',
  'packed',
]);

router.post(
  '/orders/:id/cancel',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const order = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('*, order_items ( id, variant_id, quantity ), payment_records ( * )')
        .eq('id', req.params.id)
        .eq('customer_id', req.customer.id)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to verify order'
    );
    if (!order) throw new AppError('Order not found', 404);

    if (!PRE_SHIPMENT_STATUSES.has(order.order_status)) {
      throw new AppError('This order can no longer be cancelled because it has already been shipped or completed.', 400);
    }

    const cancelReason = String(req.body?.reason || 'Cancelled by customer').trim().slice(0, 200);
    let nextPaymentStatus = order.payment_status;
    let refundId = null;

    if (order.payment_status === 'paid') {
      const paidRecord = (order.payment_records || []).find((r) => r.status === 'paid');
      nextPaymentStatus = 'refund_pending';
      if (paidRecord) {
        await supabase
          .from('payment_records')
          .update({
            status: 'refund_pending',
            metadata: { ...(paidRecord.metadata || {}), refund_status: 'manual_pending', cancel_reason: cancelReason },
          })
          .eq('id', paidRecord.id);
      }
    }

    // Restore reserved stock once if not already released
    const latestPr = (order.payment_records || [])[0];
    if (!latestPr?.metadata?.stock_released) {
      for (const item of order.order_items || []) {
        await supabase.rpc('record_stock_movement', {
          p_variant_id: item.variant_id,
          p_quantity_delta: item.quantity,
          p_reason: 'order_cancelled',
          p_reference_type: 'customer_cancel',
          p_notes: `Customer cancelled order ${order.order_number}`,
        });
      }
      if (latestPr) {
        await supabase
          .from('payment_records')
          .update({ metadata: { ...(latestPr.metadata || {}), stock_released: true } })
          .eq('id', latestPr.id);
      }
    }

    const updated = assertSupabaseOk(
      await supabase
        .from('orders')
        .update({
          order_status: 'cancelled',
          payment_status: nextPaymentStatus,
        })
        .eq('id', order.id)
        .select()
        .single(),
      'Failed to cancel order'
    );

    await supabase.from('order_status_history').insert({
      order_id: order.id,
      previous_status: order.order_status,
      new_status: 'cancelled',
      note: cancelReason,
    });

    await createCustomerNotification({
      customerId: req.customer.id,
      orderId: order.id,
      title: 'Order Cancelled',
      message:
        order.payment_status === 'paid'
          ? `Order ${order.order_number} has been cancelled and your refund has been initiated.`
          : `Order ${order.order_number} has been cancelled.`,
      type: 'warning',
    });

    await recordAuditLog({
      action: 'order.customer_cancelled',
      entityType: 'orders',
      entityId: order.id,
      summary: `Customer cancelled order ${order.order_number}`,
      afterData: { order_status: 'cancelled', payment_status: nextPaymentStatus, refund_id: refundId },
    });

    res.json({ order: updated });
  })
);

router.patch(
  '/orders/:id/address',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const order = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('id, order_number, customer_id, order_status, delivery_address_snapshot')
        .eq('id', req.params.id)
        .eq('customer_id', req.customer.id)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to verify order'
    );
    if (!order) throw new AppError('Order not found', 404);

    if (!PRE_SHIPMENT_STATUSES.has(order.order_status)) {
      throw new AppError('Delivery address cannot be changed after shipment.', 400);
    }

    const recipient_name = String(req.body?.recipient_name || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const address_line1 = String(req.body?.address_line1 || '').trim();
    const address_line2 = req.body?.address_line2 ? String(req.body.address_line2).trim() : null;
    const landmark = req.body?.landmark ? String(req.body.landmark).trim() : null;
    const city = String(req.body?.city || '').trim();
    const state = String(req.body?.state || '').trim();
    const postal_code = String(req.body?.postal_code || '').trim();

    if (!recipient_name || !phone || !address_line1 || !city || !state || !/^[0-9]{4,10}$/.test(postal_code)) {
      throw new AppError('Please provide a complete valid delivery address and PIN code.', 400);
    }

    const { data: shipCfg } = await supabase.from('shipping_settings').select('is_configured').limit(1).maybeSingle();
    if (shipCfg?.is_configured) {
      const { data: activeZones } = await supabase
        .from('serviceable_zones')
        .select('postal_code, city')
        .eq('is_active', true);
      if (Array.isArray(activeZones) && activeZones.length > 0) {
        const ok = activeZones.some(
          (z) =>
            (z.postal_code && String(z.postal_code).trim() === postal_code) ||
            (z.city && String(z.city).trim().toLowerCase() === city.toLowerCase())
        );
        if (!ok) {
          throw new AppError('Sorry, delivery is not available at this location.', 400);
        }
      }
    }

    const nextSnapshot = {
      ...(order.delivery_address_snapshot || {}),
      recipient_name,
      phone,
      address_line1,
      address_line2,
      landmark,
      city,
      state,
      postal_code,
    };

    const updated = assertSupabaseOk(
      await supabase
        .from('orders')
        .update({ delivery_address_snapshot: nextSnapshot })
        .eq('id', order.id)
        .select()
        .single(),
      'Failed to update delivery address'
    );

    res.json({ order: updated });
  })
);

router.get(
  '/orders/:id/payment',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const order = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('id, order_number, customer_id, grand_total, currency, payment_status, order_status')
        .eq('id', req.params.id)
        .eq('customer_id', req.customer.id)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to verify order'
    );
    if (!order) throw new AppError('Order not found', 404);

    const records = assertSupabaseOk(
      await supabase
        .from('payment_records')
        .select('id, order_id, gateway, amount, currency, status, method, recorded_at, created_at, updated_at')
        .eq('order_id', order.id)
        .order('created_at', { ascending: false }),
      'Failed to fetch payment records'
    );

    res.json({
      order_id: order.id,
      order_number: order.order_number,
      payment_status: order.payment_status,
      amount: Number(order.grand_total),
      currency: order.currency || 'INR',
      payment_records: records || [],
    });
  })
);

router.post(
  '/orders/:id/payment',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const order = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('id, customer_id, grand_total, currency, payment_status, order_status')
        .eq('id', req.params.id)
        .eq('customer_id', req.customer.id)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to verify order'
    );
    if (!order) throw new AppError('Order not found', 404);

    if (order.order_status === 'cancelled' || order.order_status === 'refunded') {
      throw new AppError('Cannot create payment record for a cancelled or refunded order', 400);
    }

    // Validate backend order amount (reject mismatched client-supplied amount if passed)
    const serverAmount = Number(order.grand_total);
    if (!Number.isFinite(serverAmount) || serverAmount < 0) {
      throw new AppError('Invalid order amount', 400);
    }
    if (req.body?.amount !== undefined && Math.abs(Number(req.body.amount) - serverAmount) > 0.01) {
      throw new AppError('Order amount mismatch', 400);
    }

    const existingRecords = assertSupabaseOk(
      await supabase
        .from('payment_records')
        .select('*')
        .eq('order_id', order.id)
        .order('created_at', { ascending: false }),
      'Failed to check existing payment records'
    );

    const paidRecord = (existingRecords || []).find((r) => r.status === 'paid');
    if (paidRecord || order.payment_status === 'paid') {
      throw new AppError('This order has already been paid', 409);
    }

    const method = req.body?.method ? String(req.body.method).trim().slice(0, 50) : null;
    const pendingRecord = (existingRecords || []).find((r) => r.status === 'pending');

    let paymentRecord;
    if (pendingRecord) {
      paymentRecord = assertSupabaseOk(
        await supabase
          .from('payment_records')
          .update({
            amount: serverAmount,
            currency: order.currency || 'INR',
            ...(method !== null ? { method } : {}),
          })
          .eq('id', pendingRecord.id)
          .select()
          .single(),
        'Failed to update payment record'
      );
    } else {
      paymentRecord = assertSupabaseOk(
        await supabase
          .from('payment_records')
          .insert({
            order_id: order.id,
            gateway: 'razorpay',
            amount: serverAmount,
            currency: order.currency || 'INR',
            status: 'pending',
            method,
            metadata: { phase: 'phase2_pending_integration' },
          })
          .select()
          .single(),
        'Failed to create payment record'
      );
    }

    res.status(pendingRecord ? 200 : 201).json({
      payment_status: order.payment_status,
      payment_record: paymentRecord,
    });
  })
);

// --- Per-Order-Item Ratings & Reviews (Delivered Orders Only) ---
router.post(
  '/order-reviews',
  asyncHandler(async (req, res) => {
    const { order_id, order_item_id, rating, review_text } = req.body || {};
    const numericRating = Number(rating);

    if (!order_id || !order_item_id) {
      throw new AppError('order_id and order_item_id are required', 400);
    }
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      throw new AppError('Rating must be a whole number between 1 and 5', 400);
    }

    const supabase = getSupabaseAdmin();
    const order = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('id, customer_id, order_status')
        .eq('id', order_id)
        .eq('customer_id', req.customer.id)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to verify order'
    );
    if (!order) throw new AppError('Order not found', 404);

    const { data: shipment } = await supabase
      .from('shipments')
      .select('current_status')
      .eq('order_id', order.id)
      .maybeSingle();

    const isDelivered = order.order_status === 'delivered' || shipment?.current_status === 'Delivered';
    if (!isDelivered) {
      throw new AppError('You can rate products only after the order is delivered.', 403);
    }

    const orderItem = assertSupabaseOk(
      await supabase
        .from('order_items')
        .select('id, order_id, product_id')
        .eq('id', order_item_id)
        .eq('order_id', order.id)
        .maybeSingle(),
      'Failed to verify purchased item'
    );
    if (!orderItem || !orderItem.product_id) {
      throw new AppError('Purchased product item not found in this order', 404);
    }

    // Prevent duplicate review for the same customer and order_item_id
    const { data: existingItemRev } = await supabase
      .from('product_reviews')
      .select('id')
      .eq('customer_id', req.customer.id)
      .eq('order_item_id', orderItem.id)
      .maybeSingle();

    if (existingItemRev) {
      throw new AppError('You have already rated this purchased item.', 409);
    }

    const cleanComment = review_text ? String(review_text).trim().slice(0, 1000) : null;
    const insertPayload = {
      product_id: orderItem.product_id,
      customer_id: req.customer.id,
      order_id: order.id,
      order_item_id: orderItem.id,
      rating: numericRating,
      comment: cleanComment,
      is_verified_purchase: true,
      moderation_status: 'approved',
    };

    let reviewRes = await supabase.from('product_reviews').insert(insertPayload).select().single();

    // Graceful fallback if migration 005 (order_item_id column) is not yet applied
    if (reviewRes.error && String(reviewRes.error.message || '').includes('order_item_id')) {
      const { order_item_id: _omit, ...fallbackPayload } = insertPayload;
      reviewRes = await supabase.from('product_reviews').insert(fallbackPayload).select().single();
    }

    if (reviewRes.error) {
      if (reviewRes.error.code === '23505') {
        throw new AppError('You have already rated this product.', 409);
      }
      throw new AppError(reviewRes.error.message || 'Failed to save review', 400);
    }

    res.status(201).json({ review: reviewRes.data });
  })
);

router.put(
  '/order-reviews/:reviewId',
  asyncHandler(async (req, res) => {
    const { reviewId } = req.params;
    const { rating, review_text } = req.body || {};
    const numericRating = Number(rating);

    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      throw new AppError('Rating must be a whole number between 1 and 5', 400);
    }

    const supabase = getSupabaseAdmin();
    const existing = assertSupabaseOk(
      await supabase
        .from('product_reviews')
        .select('id, customer_id')
        .eq('id', reviewId)
        .eq('customer_id', req.customer.id)
        .maybeSingle(),
      'Failed to load review'
    );
    if (!existing) throw new AppError('Review not found', 404);

    const cleanComment = review_text !== undefined ? (String(review_text).trim().slice(0, 1000) || null) : undefined;
    const updated = assertSupabaseOk(
      await supabase
        .from('product_reviews')
        .update({
          rating: numericRating,
          ...(cleanComment !== undefined ? { comment: cleanComment } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id)
        .eq('customer_id', req.customer.id)
        .select()
        .single(),
      'Failed to update review'
    );

    res.json({ review: updated });
  })
);

// --- Product Reviews ---
router.post(
  '/reviews',
  asyncHandler(async (req, res) => {
    const { product_id, rating, title, comment } = req.body;
    const numericRating = Number(rating);
    if (!product_id || !Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      throw new AppError('Valid product_id and rating (1-5) are required', 400);
    }

    const supabase = getSupabaseAdmin();
    // Check if customer purchased this product in a delivered order
    const { data: purchasedOrders } = await supabase
      .from('orders')
      .select('id, order_items!inner(product_id)')
      .eq('customer_id', req.customer.id)
      .eq('order_items.product_id', product_id)
      .eq('order_status', 'delivered')
      .limit(1);

    const verifiedOrderId = purchasedOrders?.[0]?.id || null;

    const reviewRes = await supabase
      .from('product_reviews')
      .insert({
        product_id,
        customer_id: req.customer.id,
        order_id: verifiedOrderId,
        rating: numericRating,
        title: title?.trim() || null,
        comment: comment?.trim() || null,
        is_verified_purchase: Boolean(verifiedOrderId),
        moderation_status: 'pending',
      })
      .select()
      .single();

    if (reviewRes.error) {
      if (reviewRes.error.code === '23505') {
        throw new AppError('You have already submitted a review for this product', 409);
      }
      throw new AppError(reviewRes.error.message, 400);
    }

    res.status(201).json({ review: reviewRes.data });
  })
);

// --- Customer Notifications ---
router.get(
  '/notifications',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const notifications = assertSupabaseOk(
      await supabase
        .from('customer_notifications')
        .select('id, order_id, title, message, type, is_read, created_at')
        .eq('customer_id', req.customer.id)
        .order('created_at', { ascending: false })
        .limit(30),
      'Failed to load notifications'
    );
    res.json({ notifications: notifications || [] });
  })
);

router.patch(
  '/notifications/:id/read',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const updated = assertSupabaseOk(
      await supabase
        .from('customer_notifications')
        .update({ is_read: true })
        .eq('id', req.params.id)
        .eq('customer_id', req.customer.id)
        .select()
        .maybeSingle(),
      'Failed to mark notification as read'
    );
    res.json({ notification: updated });
  })
);

export default router;
