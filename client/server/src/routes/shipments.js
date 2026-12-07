import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';
import { createCustomerNotification } from '../utils/customerNotifications.js';
import { assertDeleteAllConfirmed, deleteAllFromTable } from '../utils/deleteAllHelper.js';

const router = Router();
router.use(requireAdmin);

export const SHIPMENT_STATUSES = [
  'Order Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'In Transit',
  'Out for Delivery',
  'Delivered',
  'Delivery Failed',
  'Returned',
];

const SHIPMENT_TO_ORDER_STATUS = {
  'Order Confirmed': 'confirmed',
  Processing: 'preparing',
  Packed: 'packed',
  Shipped: 'out_for_delivery',
  'In Transit': 'out_for_delivery',
  'Out for Delivery': 'out_for_delivery',
  Delivered: 'delivered',
};

export const ALLOWED_SHIPMENT_TRANSITIONS = {
  'Order Confirmed': ['Processing', 'Packed', 'Delivery Failed', 'Returned'],
  Processing: ['Packed', 'Delivery Failed', 'Returned'],
  Packed: ['Shipped', 'Delivery Failed', 'Returned'],
  Shipped: ['In Transit', 'Delivery Failed', 'Returned'],
  'In Transit': ['Out for Delivery', 'Delivery Failed', 'Returned'],
  'Out for Delivery': ['Delivered', 'Delivery Failed', 'Returned'],
  Delivered: ['Returned'],
  'Delivery Failed': ['Out for Delivery', 'Shipped', 'Returned'],
  Returned: [],
};

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

// GET /api/shipments — List all orders with their shipment status & filters
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search = '', payment_status = '', shipping_status = '', limit = 150 } = req.query;
    const supabase = getSupabaseAdmin();

    let query = supabase
      .from('orders')
      .select(
        `id, order_number, customer_id, order_status, payment_status, grand_total, placed_at,
         customer_snapshot, delivery_address_snapshot, estimated_delivery_start, estimated_delivery_end,
         shipments ( * )`
      )
      .is('deleted_at', null)
      .order('placed_at', { ascending: false })
      .limit(Math.min(300, Math.max(1, Number(limit) || 150)));

    if (payment_status && payment_status !== 'all') {
      query = query.eq('payment_status', payment_status);
    }

    const { data, error } = await query;
    if (error) {
      throw new AppError(error.message || 'Failed to fetch orders for shipment tracking', 500);
    }

    const term = String(search || '').trim().toLowerCase();
    const shipFilter = String(shipping_status || '').trim();

    const rows = (data || [])
      .map((order) => {
        const shipment = Array.isArray(order.shipments) ? order.shipments[0] || null : order.shipments || null;
        return {
          ...order,
          shipment,
          effective_shipping_status: shipment?.current_status || 'Order Confirmed',
        };
      })
      .filter((row) => {
        if (shipFilter && shipFilter !== 'all' && row.effective_shipping_status !== shipFilter) {
          return false;
        }
        if (!term) return true;
        const cust = row.customer_snapshot || {};
        return (
          String(row.order_number || '').toLowerCase().includes(term) ||
          String(row.id || '').toLowerCase().includes(term) ||
          String(cust.full_name || '').toLowerCase().includes(term) ||
          String(cust.email || '').toLowerCase().includes(term) ||
          String(row.shipment?.tracking_number || '').toLowerCase().includes(term) ||
          String(row.shipment?.courier_name || '').toLowerCase().includes(term)
        );
      });

    res.json({ orders: rows, statuses: SHIPMENT_STATUSES });
  })
);

// GET /api/shipments/:orderId — Get full shipment details & chronological events for an order
router.get(
  '/:orderId',
  asyncHandler(async (req, res) => {
    const { orderId } = req.params;
    const supabase = getSupabaseAdmin();

    const order = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('*, order_items ( * )')
        .eq('id', orderId)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to load order'
    );
    if (!order) throw new AppError('Order not found', 404);

    const { data: shipment } = await supabase
      .from('shipments')
      .select('*')
      .eq('order_id', orderId)
      .maybeSingle();

    let events = [];
    if (shipment) {
      const { data: evRows } = await supabase
        .from('shipment_events')
        .select('*, profiles:created_by ( id, full_name, email )')
        .eq('shipment_id', shipment.id)
        .order('event_timestamp', { ascending: true })
        .order('created_at', { ascending: true });
      events = evRows || [];
    }

    res.json({
      order,
      shipment: shipment || null,
      events,
      statuses: SHIPMENT_STATUSES,
      allowed_transitions: ALLOWED_SHIPMENT_TRANSITIONS,
    });
  })
);

// PUT /api/shipments/:orderId — Create or update shipment tracking & record event
router.put(
  '/:orderId',
  asyncHandler(async (req, res) => {
    const { orderId } = req.params;
    const {
      courier_name,
      tracking_number,
      tracking_url,
      shipping_date,
      estimated_delivery_date,
      current_status,
      admin_remarks,
      event_description,
    } = req.body || {};

    if (!current_status || !SHIPMENT_STATUSES.includes(current_status)) {
      throw new AppError(`Invalid shipment status. Allowed: ${SHIPMENT_STATUSES.join(', ')}`, 400);
    }

    const cleanUrl = tracking_url ? String(tracking_url).trim() : null;
    if (cleanUrl && !isValidHttpUrl(cleanUrl)) {
      throw new AppError('Tracking URL must be a valid http:// or https:// URL', 400);
    }

    const parseDateOrNull = (val, label) => {
      if (!val || !String(val).trim()) return null;
      const d = new Date(val);
      if (Number.isNaN(d.getTime())) {
        throw new AppError(`Invalid ${label}`, 400);
      }
      return d.toISOString();
    };

    const parsedShippingDate = parseDateOrNull(shipping_date, 'shipping date');
    const parsedEstDeliveryDate = parseDateOrNull(estimated_delivery_date, 'estimated delivery date');

    const supabase = getSupabaseAdmin();
    const order = assertSupabaseOk(
      await supabase
        .from('orders')
        .select('id, order_number, customer_id, order_status')
        .eq('id', orderId)
        .is('deleted_at', null)
        .maybeSingle(),
      'Failed to load order'
    );
    if (!order) throw new AppError('Order not found', 404);

    const { data: existingShipment } = await supabase
      .from('shipments')
      .select('*')
      .eq('order_id', order.id)
      .maybeSingle();

    const prevStatus = existingShipment?.current_status || 'Order Confirmed';
    if (existingShipment && prevStatus !== current_status) {
      const allowed = ALLOWED_SHIPMENT_TRANSITIONS[prevStatus] || [];
      if (!allowed.includes(current_status)) {
        throw new AppError(
          `Invalid status transition from "${prevStatus}" to "${current_status}".`,
          400
        );
      }
    }

    const shipmentPayload = {
      order_id: order.id,
      courier_name:
        courier_name !== undefined
          ? courier_name
            ? String(courier_name).trim()
            : null
          : existingShipment?.courier_name ?? null,
      tracking_number:
        tracking_number !== undefined
          ? tracking_number
            ? String(tracking_number).trim()
            : null
          : existingShipment?.tracking_number ?? null,
      tracking_url: tracking_url !== undefined ? cleanUrl : existingShipment?.tracking_url ?? null,
      shipping_date:
        shipping_date !== undefined ? parsedShippingDate : existingShipment?.shipping_date ?? null,
      estimated_delivery_date:
        estimated_delivery_date !== undefined
          ? parsedEstDeliveryDate
          : existingShipment?.estimated_delivery_date ?? null,
      current_status,
      admin_remarks:
        admin_remarks !== undefined
          ? admin_remarks
            ? String(admin_remarks).trim()
            : null
          : existingShipment?.admin_remarks ?? null,
      updated_at: new Date().toISOString(),
    };

    const shipment = assertSupabaseOk(
      await supabase
        .from('shipments')
        .upsert(shipmentPayload, { onConflict: 'order_id' })
        .select()
        .single(),
      'Failed to save shipment tracking'
    );

    // Avoid duplicate events: insert only if status changed or a distinct description was provided
    const { data: lastEvent } = await supabase
      .from('shipment_events')
      .select('id, status, description')
      .eq('shipment_id', shipment.id)
      .order('event_timestamp', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const resolvedDescription =
      (event_description && String(event_description).trim()) ||
      (admin_remarks && String(admin_remarks).trim()) ||
      `Shipment status updated to ${current_status}`;

    const shouldInsertEvent =
      !lastEvent ||
      lastEvent.status !== current_status ||
      (Boolean(event_description && String(event_description).trim()) &&
        lastEvent.description !== resolvedDescription);

    if (shouldInsertEvent) {
      assertSupabaseOk(
        await supabase.from('shipment_events').insert({
          shipment_id: shipment.id,
          status: current_status,
          description: resolvedDescription,
          event_timestamp: new Date().toISOString(),
          created_by: req.admin.id,
        }),
        'Failed to record shipment event'
      );
    }

    // Sync orders.order_status & estimated delivery window where applicable
    const mappedOrderStatus = SHIPMENT_TO_ORDER_STATUS[current_status] || null;
    const orderUpdates = {};
    if (mappedOrderStatus && order.order_status !== mappedOrderStatus && order.order_status !== 'cancelled') {
      orderUpdates.order_status = mappedOrderStatus;
    }
    if (parsedEstDeliveryDate) {
      orderUpdates.estimated_delivery_end = parsedEstDeliveryDate;
    }

    if (Object.keys(orderUpdates).length > 0) {
      await supabase.from('orders').update(orderUpdates).eq('id', order.id);
      if (orderUpdates.order_status) {
        await supabase.from('order_status_history').insert({
          order_id: order.id,
          previous_status: order.order_status,
          new_status: orderUpdates.order_status,
          note: `Shipment update: ${current_status}`,
          changed_by: req.admin.id,
        });
      }
    }

    if (order.customer_id && shouldInsertEvent) {
      await createCustomerNotification({
        customerId: order.customer_id,
        orderId: order.id,
        title: `Shipment Update: ${current_status}`,
        message: shipment.tracking_number
          ? `Order ${order.order_number} is now "${current_status}" (${shipment.courier_name || 'Courier'} • ${shipment.tracking_number}).`
          : `Order ${order.order_number} is now "${current_status}".`,
        type: current_status === 'Delivery Failed' ? 'warning' : 'info',
      });
    }

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'shipment.update',
      entityType: 'shipments',
      entityId: shipment.id,
      summary: `Updated shipment for ${order.order_number} to "${current_status}"`,
    });

    const { data: events } = await supabase
      .from('shipment_events')
      .select('*, profiles:created_by ( id, full_name, email )')
      .eq('shipment_id', shipment.id)
      .order('event_timestamp', { ascending: true })
      .order('created_at', { ascending: true });

    const { data: refreshedOrder } = await supabase
      .from('orders')
      .select('*, order_items ( * )')
      .eq('id', order.id)
      .maybeSingle();

    res.json({ shipment, events: events || [], order: refreshedOrder || order });
  })
);

// DELETE /api/shipments — Delete all shipment tracking records & events
router.delete(
  '/',
  asyncHandler(async (req, res) => {
    assertDeleteAllConfirmed(req);
    const supabase = getSupabaseAdmin();

    await deleteAllFromTable(supabase, 'shipment_events', { ignoreMissingTable: true });
    const deletedCount = await deleteAllFromTable(supabase, 'shipments', { ignoreMissingTable: true });

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'shipments.delete_all',
      entityType: 'shipments',
      summary: `Deleted all ${deletedCount} shipment tracking record(s)`,
    });

    res.json({ deletedCount, section: 'Shipment Tracking' });
  })
);

export default router;
