import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BadgePercent,
  Bell,
  Boxes,
  FolderTree,
  Package,
  RefreshCw,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import OrdersAnalyticsChart from '../components/OrdersAnalyticsChart';
import {
  Button,
  Card,
  EmptyState,
  InlineAlert,
  LoadingSpinner,
  PageHeader,
  StatCard,
  StatusBadge,
} from '../components/UI';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard');
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <LoadingSpinner label="Loading business statistics..." />;

  const m = data?.metrics || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        subtitle="Live operational overview derived directly from Supabase records."
        actions={
          <Button variant="secondary" size="sm" onClick={loadDashboard}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        }
      />

      {error && <InlineAlert type="error" message={error} />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active Products"
          value={m.activeProducts ?? 0}
          hint={`${m.totalProducts ?? 0} total (${m.draftProducts ?? 0} draft)`}
          icon={Package}
        />
        <StatCard
          label="Active Categories"
          value={m.activeCategories ?? 0}
          hint={`${m.totalCategories ?? 0} total categories`}
          icon={FolderTree}
        />
        <StatCard
          label="Stock Alerts"
          value={(m.lowStockCount ?? 0) + (m.outOfStockCount ?? 0)}
          hint={`${m.outOfStockCount ?? 0} out of stock • ${m.lowStockCount ?? 0} low`}
          icon={m.outOfStockCount > 0 ? AlertTriangle : Boxes}
          tone={m.outOfStockCount > 0 ? 'red' : 'amber'}
        />
        <StatCard
          label="Paid Revenue (INR)"
          value={`₹${Number(m.paidRevenue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
          hint={`${m.totalOrders ?? 0} total orders (pending excluded from revenue)`}
          icon={ShoppingBag}
          tone="orange"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Customers" value={m.totalCustomers ?? 0} icon={Users} />
        <StatCard
          label="Active Coupons"
          value={m.activeCoupons ?? 0}
          hint={`${m.totalCouponRedemptions ?? 0} total redemptions`}
          icon={BadgePercent}
        />
        <StatCard label="Unread Notifications" value={m.unreadNotifications ?? 0} icon={Bell} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-heading-ink">Recent Orders</h2>
            <Link to="/admin/orders" className="text-xs font-medium text-leaf-green hover:underline">
              View all
            </Link>
          </div>
          {!data?.recentOrders?.length ? (
            <EmptyState
              icon={ShoppingBag}
              title="No orders yet"
              description="Orders will appear here once order records exist in the database."
            />
          ) : (
            <div className="divide-y divide-soft-border">
              {data.recentOrders.map((order) => (
                <div key={order.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <Link to={`/admin/orders/${order.id}`} className="font-medium text-leaf-green hover:underline">
                      {order.order_number}
                    </Link>
                    <p className="text-xs text-muted-text">
                      {order.customer_snapshot?.full_name || 'Customer'} •{' '}
                      {new Date(order.placed_at).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={order.order_status} />
                    <span className="font-medium tabular-nums">
                      ₹{Number(order.grand_total).toFixed(2)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <OrdersAnalyticsChart />
      </div>
    </div>
  );
}
