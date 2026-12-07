import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';

const router = Router();
router.use(requireAdmin);

function formatIstDateKey(date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function buildDateWindow({ range = '7d', fromDate, toDate }) {
  const now = new Date();
  const todayKey = formatIstDateKey(now);
  const [yr, mo, dy] = todayKey.split('-').map(Number);

  // IST midnight in UTC = Date.UTC(yr, mo - 1, dy) - 5.5h
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const istStartOfDay = (y, m, d) => new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - IST_OFFSET_MS);
  const istEndOfDay = (y, m, d) => new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - IST_OFFSET_MS);

  let start;
  let end = istEndOfDay(yr, mo, dy);
  let granularity = 'day';

  if (range === 'today') {
    start = istStartOfDay(yr, mo, dy);
  } else if (range === '30d') {
    start = istStartOfDay(yr, mo, dy - 29);
  } else if (range === '12m') {
    start = istStartOfDay(yr, mo - 11, 1);
    granularity = 'month';
  } else if (range === 'custom') {
    if (!fromDate || !toDate || !/^\d{4}-\d{2}-\d{2}$/.test(fromDate) || !/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
      throw new AppError('Valid From Date and To Date are required for custom range', 400);
    }
    if (fromDate > toDate) {
      throw new AppError('From Date cannot be later than To Date', 400);
    }
    const [fy, fm, fd] = fromDate.split('-').map(Number);
    const [ty, tm, td] = toDate.split('-').map(Number);
    start = istStartOfDay(fy, fm, fd);
    end = istEndOfDay(ty, tm, td);
    const diffDays = Math.ceil((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
    granularity = diffDays > 90 ? 'month' : 'day';
  } else {
    // Default: last 7 days
    start = istStartOfDay(yr, mo, dy - 6);
  }

  return { start, end, granularity, istOffsetMs: IST_OFFSET_MS };
}

function fillBuckets({ rows, start, end, granularity, istOffsetMs }) {
  const rowMap = new Map((rows || []).map((r) => [r.bucket_key, r]));
  const buckets = [];

  if (granularity === 'month') {
    const startIst = new Date(start.getTime() + istOffsetMs);
    const endIst = new Date(end.getTime() + istOffsetMs);
    let y = startIst.getUTCFullYear();
    let m = startIst.getUTCMonth();
    const endY = endIst.getUTCFullYear();
    const endM = endIst.getUTCMonth();

    while (y < endY || (y === endY && m <= endM)) {
      const key = `${y}-${String(m + 1).padStart(2, '0')}`;
      const label = new Date(Date.UTC(y, m, 1)).toLocaleDateString('en-IN', {
        month: 'short',
        year: '2-digit',
        timeZone: 'UTC',
      });
      const fullLabel = new Date(Date.UTC(y, m, 1)).toLocaleDateString('en-IN', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      });
      const found = rowMap.get(key);
      buckets.push({
        key,
        label,
        fullLabel,
        total_orders: Number(found?.total_orders || 0),
        total_sales: Number(found?.total_sales || 0),
        successful_payments: Number(found?.successful_payments || 0),
        pending_orders: Number(found?.pending_orders || 0),
      });
      m += 1;
      if (m > 11) {
        m = 0;
        y += 1;
      }
    }
  } else {
    const cursor = new Date(start.getTime() + istOffsetMs);
    const endIst = new Date(end.getTime() + istOffsetMs);
    cursor.setUTCHours(0, 0, 0, 0);
    endIst.setUTCHours(0, 0, 0, 0);

    while (cursor.getTime() <= endIst.getTime()) {
      const y = cursor.getUTCFullYear();
      const m = cursor.getUTCMonth() + 1;
      const d = cursor.getUTCDate();
      const key = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const label = cursor.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        timeZone: 'UTC',
      });
      const fullLabel = cursor.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      });
      const found = rowMap.get(key);
      buckets.push({
        key,
        label,
        fullLabel,
        total_orders: Number(found?.total_orders || 0),
        total_sales: Number(found?.total_sales || 0),
        successful_payments: Number(found?.successful_payments || 0),
        pending_orders: Number(found?.pending_orders || 0),
      });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  return buckets;
}

router.get(
  '/orders-analytics',
  asyncHandler(async (req, res) => {
    const { range = '7d', fromDate, toDate } = req.query;
    const { start, end, granularity, istOffsetMs } = buildDateWindow({
      range: String(range),
      fromDate: fromDate ? String(fromDate) : undefined,
      toDate: toDate ? String(toDate) : undefined,
    });

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc('admin_get_orders_analytics', {
      p_start: start.toISOString(),
      p_end: end.toISOString(),
      p_granularity: granularity,
    });

    if (error) {
      throw new AppError(error.message || 'Failed to load orders analytics', 500);
    }

    const buckets = fillBuckets({ rows: data || [], start, end, granularity, istOffsetMs });
    const totals = buckets.reduce(
      (acc, b) => ({
        total_orders: acc.total_orders + b.total_orders,
        total_sales: Number((acc.total_sales + b.total_sales).toFixed(2)),
        successful_payments: acc.successful_payments + b.successful_payments,
        pending_orders: acc.pending_orders + b.pending_orders,
      }),
      { total_orders: 0, total_sales: 0, successful_payments: 0, pending_orders: 0 }
    );

    res.json({
      range: String(range),
      granularity,
      buckets,
      totals,
    });
  })
);

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseAdmin();

    const [
      productsRes,
      categoriesRes,
      variantsRes,
      ordersRes,
      customersRes,
      couponsRes,
      recentOrdersRes,
      recentActivityRes,
      unreadNotifRes,
    ] = await Promise.all([
      supabase.from('products').select('id, status'),
      supabase.from('categories').select('id, is_active'),
      supabase.from('product_variants').select('id, stock_quantity, reorder_threshold, is_active'),
      supabase.from('orders').select('id, order_status, payment_status, grand_total, placed_at').is('deleted_at', null),
      supabase.from('customers').select('id', { count: 'exact', head: true }),
      supabase.from('coupons').select('id, is_active, usage_count'),
      supabase
        .from('orders')
        .select('id, order_number, order_status, payment_status, grand_total, placed_at, customer_snapshot')
        .is('deleted_at', null)
        .order('placed_at', { ascending: false })
        .limit(5),
      supabase
        .from('audit_logs')
        .select('id, actor_email, action, entity_type, summary, created_at')
        .order('created_at', { ascending: false })
        .limit(8),
      supabase
        .from('admin_notifications')
        .select('id', { count: 'exact', head: true })
        .eq('is_read', false),
    ]);

    const products = assertSupabaseOk(productsRes, 'Failed to load products');
    const categories = assertSupabaseOk(categoriesRes, 'Failed to load categories');
    const variants = assertSupabaseOk(variantsRes, 'Failed to load variants');
    const orders = assertSupabaseOk(ordersRes, 'Failed to load orders');
    const coupons = assertSupabaseOk(couponsRes, 'Failed to load coupons');
    const recentOrders = assertSupabaseOk(recentOrdersRes, 'Failed to load recent orders');
    const recentActivity = assertSupabaseOk(recentActivityRes, 'Failed to load recent activity');

    const activeProducts = products.filter((p) => p.status === 'active').length;
    const draftProducts = products.filter((p) => p.status === 'draft').length;
    const activeCategories = categories.filter((c) => c.is_active).length;

    const activeVariants = variants.filter((v) => v.is_active);
    const outOfStockCount = activeVariants.filter((v) => v.stock_quantity === 0).length;
    const lowStockCount = activeVariants.filter(
      (v) => v.stock_quantity > 0 && v.stock_quantity <= v.reorder_threshold
    ).length;

    const orderStatusCounts = orders.reduce((acc, o) => {
      acc[o.order_status] = (acc[o.order_status] || 0) + 1;
      return acc;
    }, {});

    // Strictly separate paid revenue from pending/failed order totals
    const paidRevenue = orders
      .filter((o) => o.payment_status === 'paid')
      .reduce((sum, o) => sum + Number(o.grand_total || 0), 0);

    const activeCoupons = coupons.filter((c) => c.is_active).length;
    const totalCouponRedemptions = coupons.reduce((sum, c) => sum + Number(c.usage_count || 0), 0);

    res.json({
      metrics: {
        totalProducts: products.length,
        activeProducts,
        draftProducts,
        totalCategories: categories.length,
        activeCategories,
        lowStockCount,
        outOfStockCount,
        totalOrders: orders.length,
        paidRevenue: Number(paidRevenue.toFixed(2)),
        totalCustomers: customersRes.count || 0,
        activeCoupons,
        totalCouponRedemptions,
        unreadNotifications: unreadNotifRes.count || 0,
      },
      orderStatusCounts,
      recentOrders,
      recentActivity,
    });
  })
);

export default router;
