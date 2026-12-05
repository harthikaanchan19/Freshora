import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireCustomer } from '../middleware/customerAuth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';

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
    const phone = req.body?.phone ? String(req.body.phone).trim() : null;
    if (!fullName) throw new AppError('Full name is required', 400);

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
          phone: phone.trim(),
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
        .select('id, order_number, order_status, payment_status, grand_total, placed_at, order_items ( id, product_name_snapshot, variant_label_snapshot, quantity )')
        .eq('customer_id', req.customer.id)
        .is('deleted_at', null)
        .order('placed_at', { ascending: false }),
      'Failed to fetch orders'
    );
    res.json({ orders: orders || [] });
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
          '*, order_items ( * ), order_status_history ( id, previous_status, new_status, note, created_at ), payment_records ( id, gateway, amount, currency, status, method, recorded_at, created_at )'
        )
        .eq('id', req.params.id)
        .eq('customer_id', req.customer.id)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to fetch order'
    );
    if (!order) throw new AppError('Order not found', 404);
    res.json({ order });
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
