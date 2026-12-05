import { Fragment, useEffect, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  CreditCard,
  Eye,
  IndianRupee,
  Mail,
  MapPin,
  Package,
  Phone,
  Search,
  ShoppingBag,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  Button,
  Card,
  EmptyState,
  InlineAlert,
  LoadingSpinner,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '../components/UI';

const PAGE_LIMIT = 10;

const ORDER_FILTER_TABS = [
  { value: '', label: 'All Orders' },
  { value: 'awaiting_admin_approval', label: 'Awaiting Admin Approval' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'processing', label: 'Processing' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'rejected_cancelled', label: 'Rejected / Cancelled' },
];

function formatCurrency(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(val) {
  if (!val) return '—';
  return new Date(val).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(val) {
  if (!val) return '—';
  return new Date(val).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function OrdersPage() {
  const [customers, setCustomers] = useState([]);
  const [summary, setSummary] = useState({
    total_customers: 0,
    total_orders: 0,
    pending_orders: 0,
    total_order_value: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_LIMIT,
    totalCustomers: 0,
    totalPages: 1,
  });

  // Draft filter inputs vs applied filters
  const [fromDateInput, setFromDateInput] = useState('');
  const [toDateInput, setToDateInput] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [appliedFilters, setAppliedFilters] = useState({
    fromDate: '',
    toDate: '',
    search: '',
    status: '',
    page: 1,
  });

  const [expandedCustomerId, setExpandedCustomerId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Order detail modal state
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [nextStatus, setNextStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete order confirmation state
  const [orderToDelete, setOrderToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Admin Approve / Reject state
  const [rejectionReason, setRejectionReason] = useState('');
  const [approvingOrRejecting, setApprovingOrRejecting] = useState(false);

  async function load(filters = appliedFilters) {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (filters.fromDate) qs.set('fromDate', filters.fromDate);
      if (filters.toDate) qs.set('toDate', filters.toDate);
      if (filters.search) qs.set('search', filters.search);
      if (filters.status) qs.set('status', filters.status);
      qs.set('page', String(filters.page || 1));
      qs.set('limit', String(PAGE_LIMIT));

      const res = await api.get(`/orders/customers?${qs.toString()}`);
      setCustomers(res.customers || []);
      setSummary(
        res.summary || {
          total_customers: 0,
          total_orders: 0,
          pending_orders: 0,
          total_order_value: 0,
        }
      );
      setPagination(
        res.pagination || {
          page: filters.page || 1,
          limit: PAGE_LIMIT,
          totalCustomers: 0,
          totalPages: 1,
        }
      );
    } catch (err) {
      setError(err.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(appliedFilters);
  }, [appliedFilters]);

  function handleApplyFilters(e) {
    e?.preventDefault();
    if (fromDateInput && toDateInput && fromDateInput > toDateInput) {
      setError('From Date cannot be later than To Date.');
      return;
    }
    setExpandedCustomerId(null);
    setAppliedFilters((prev) => ({
      ...prev,
      fromDate: fromDateInput,
      toDate: toDateInput,
      search: searchInput.trim(),
      page: 1,
    }));
  }

  function handleClearFilters() {
    setFromDateInput('');
    setToDateInput('');
    setSearchInput('');
    setExpandedCustomerId(null);
    setError('');
    setAppliedFilters({
      fromDate: '',
      toDate: '',
      search: '',
      status: '',
      page: 1,
    });
  }

  async function openOrderDetails(orderId) {
    setLoadingOrder(true);
    setError('');
    try {
      const res = await api.get(`/orders/${orderId}`);
      setSelectedOrder(res.order);
      setNextStatus(res.order.order_status);
      setStatusNote('');
      setRejectionReason('');
    } catch (err) {
      setError(err.message || 'Failed to load order details');
    } finally {
      setLoadingOrder(false);
    }
  }

  async function handleApproveOrder() {
    if (!selectedOrder || approvingOrRejecting) return;
    setApprovingOrRejecting(true);
    setError('');
    setSuccessMsg('');
    try {
      await api.post(`/orders/${selectedOrder.id}/approve`, {});
      const refreshed = await api.get(`/orders/${selectedOrder.id}`);
      setSelectedOrder(refreshed.order);
      setNextStatus(refreshed.order.order_status);
      setSuccessMsg(`Order ${selectedOrder.order_number} approved and confirmed.`);
      await load(appliedFilters);
    } catch (err) {
      setError(err.message || 'Failed to approve order');
    } finally {
      setApprovingOrRejecting(false);
    }
  }

  async function handleRejectOrder(e) {
    e.preventDefault();
    if (!selectedOrder || approvingOrRejecting) return;
    if (rejectionReason.trim().length < 3) {
      setError('Please enter a rejection reason (at least 3 characters).');
      return;
    }
    setApprovingOrRejecting(true);
    setError('');
    setSuccessMsg('');
    try {
      await api.post(`/orders/${selectedOrder.id}/reject`, {
        reason: rejectionReason.trim(),
      });
      const refreshed = await api.get(`/orders/${selectedOrder.id}`);
      setSelectedOrder(refreshed.order);
      setNextStatus(refreshed.order.order_status);
      setRejectionReason('');
      setSuccessMsg(`Order ${selectedOrder.order_number} rejected and Razorpay refund initiated.`);
      await load(appliedFilters);
    } catch (err) {
      setError(err.message || 'Failed to reject order');
    } finally {
      setApprovingOrRejecting(false);
    }
  }

  async function handleStatusUpdate(e) {
    e.preventDefault();
    if (!selectedOrder) return;
    setSaving(true);
    setError('');
    try {
      await api.patch(`/orders/${selectedOrder.id}/status`, {
        order_status: nextStatus,
        note: statusNote,
      });
      setStatusNote('');
      const refreshed = await api.get(`/orders/${selectedOrder.id}`);
      setSelectedOrder(refreshed.order);
      setNextStatus(refreshed.order.order_status);
      await load(appliedFilters);
    } catch (err) {
      setError(err.message || 'Failed to update order status');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!orderToDelete || deleting) return;
    setDeleting(true);
    setError('');
    setSuccessMsg('');
    try {
      await api.delete(`/orders/${orderToDelete.id}`);
      const deletedId = orderToDelete.id;
      const customerRow = customers.find((c) => c.customer_id === orderToDelete.customer_id);
      const customerHadOnlyOneOrder = (customerRow?.orders || []).length <= 1;
      const shouldStepBackPage =
        customerHadOnlyOneOrder && customers.length === 1 && appliedFilters.page > 1;

      setOrderToDelete(null);
      if (selectedOrder?.id === deletedId) setSelectedOrder(null);
      setSuccessMsg('Order deleted successfully.');

      if (shouldStepBackPage) {
        setAppliedFilters((p) => ({ ...p, page: Math.max(1, p.page - 1) }));
      } else {
        await load(appliedFilters);
      }
    } catch (err) {
      setError(err.message || 'Failed to delete order');
    } finally {
      setDeleting(false);
    }
  }

  const summaryCards = [
    {
      label: 'Total Customers',
      value: Number(summary.total_customers || 0),
      icon: Users,
      accent: 'bg-pale-sage text-forest-green dark:text-fresh-lime',
    },
    {
      label: 'Total Orders',
      value: Number(summary.total_orders || 0),
      icon: ShoppingBag,
      accent: 'bg-pale-sage text-forest-green dark:text-fresh-lime',
    },
    {
      label: 'Pending Orders',
      value: Number(summary.pending_orders || 0),
      icon: Clock,
      accent: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    },
    {
      label: 'Total Order Value',
      value: formatCurrency(summary.total_order_value),
      icon: IndianRupee,
      accent: 'bg-pale-sage text-heading-ink',
    },
  ];

  const allowedNextStatuses = selectedOrder
    ? Array.from(new Set([selectedOrder.order_status, ...(selectedOrder.allowed_transitions || [])]))
    : [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Order Management"
        subtitle="Manage customers, orders, payments and delivery status."
      />

      {error && <InlineAlert type="error" message={error} />}
      {successMsg && <InlineAlert type="success" message={successMsg} />}

      {/* Date Filter & Search Bar */}
      <Card className="p-4">
        <form onSubmit={handleApplyFilters} className="grid gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-3">
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-charcoal">
              <Calendar className="h-3.5 w-3.5 text-leaf-green" />
              From Date
            </label>
            <input
              type="date"
              value={fromDateInput}
              onChange={(e) => setFromDateInput(e.target.value)}
              className="h-9 w-full rounded-lg border border-soft-border bg-soft-white px-3 text-sm text-charcoal focus:border-forest-green focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-charcoal">
              <Calendar className="h-3.5 w-3.5 text-leaf-green" />
              To Date
            </label>
            <input
              type="date"
              value={toDateInput}
              onChange={(e) => setToDateInput(e.target.value)}
              className="h-9 w-full rounded-lg border border-soft-border bg-soft-white px-3 text-sm text-charcoal focus:border-forest-green focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <label className="mb-1 block text-xs font-semibold text-charcoal">
              Search Customer
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-text" />
              <input
                type="search"
                placeholder="Name, email, phone or order #..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="h-9 w-full rounded-lg border border-soft-border bg-soft-white pr-3 pl-9 text-sm text-charcoal focus:border-forest-green focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 md:col-span-2 md:justify-end">
            <Button type="submit" size="sm" className="flex-1 md:flex-none">
              Apply Filter
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleClearFilters}
              className="flex-1 md:flex-none"
            >
              Clear
            </Button>
          </div>
        </form>

        {/* Order Status Filter Pills */}
        <div className="mt-3 flex flex-wrap gap-2 border-t border-soft-border pt-3">
          {ORDER_FILTER_TABS.map((tab) => {
            const active = appliedFilters.status === tab.value;
            return (
              <button
                key={tab.value || 'all'}
                type="button"
                onClick={() => {
                  setExpandedCustomerId(null);
                  setAppliedFilters((prev) => ({ ...prev, status: tab.value, page: 1 }));
                }}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-forest-green text-white'
                    : 'border border-soft-border bg-warm-cream text-charcoal hover:bg-pale-sage'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Four Compact Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="flex items-center gap-3 p-4">
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.accent}`}>
                <Icon className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-muted-text">{card.label}</p>
                <p className="mt-0.5 text-lg font-semibold text-heading-ink tabular-nums">
                  {card.value}
                </p>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Customer-wise Order List */}
      {loading ? (
        <LoadingSpinner />
      ) : customers.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="No matching customer orders"
          description="Try adjusting your date range or search query."
        />
      ) : (
        <Card className="overflow-hidden p-0">
          {/* Desktop / Tablet Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-soft-border bg-pale-sage/60 text-xs font-semibold uppercase tracking-wide text-muted-text">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Email / Phone</th>
                  <th className="px-4 py-3 text-center">Total Orders</th>
                  <th className="px-4 py-3 text-right">Total Spent</th>
                  <th className="px-4 py-3">Last Order Date</th>
                  <th className="px-4 py-3 text-center">Pending Orders</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-soft-border">
                {customers.map((cust) => {
                  const isExpanded = expandedCustomerId === cust.customer_id;
                  return (
                    <Fragment key={cust.customer_id}>
                      <tr
                        onClick={() =>
                          setExpandedCustomerId(isExpanded ? null : cust.customer_id)
                        }
                        className={`cursor-pointer transition-colors hover:bg-pale-sage/30 ${
                          isExpanded ? 'bg-pale-sage/40' : 'bg-soft-white'
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-pale-sage text-forest-green dark:text-fresh-lime">
                              <User className="h-4 w-4" />
                            </span>
                            <div>
                              <div className="font-semibold text-heading-ink">
                                {cust.full_name || 'Customer'}
                              </div>
                              <div className="text-[11px] text-muted-text">
                                Registered {formatDate(cust.registered_at)}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-xs text-charcoal">{cust.email || '—'}</div>
                          <div className="text-xs text-muted-text">{cust.phone || '—'}</div>
                        </td>
                        <td className="px-4 py-3 text-center font-semibold text-heading-ink tabular-nums">
                          {cust.total_orders}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-forest-green dark:text-fresh-lime tabular-nums">
                          {formatCurrency(cust.total_spent)}
                        </td>
                        <td className="px-4 py-3 text-xs text-charcoal">
                          {formatDateTime(cust.last_order_date)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {cust.pending_orders > 0 ? (
                            <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 tabular-nums">
                              {cust.pending_orders}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-text tabular-nums">0</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedCustomerId(isExpanded ? null : cust.customer_id);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-soft-border bg-soft-white px-2.5 py-1 text-xs font-medium text-forest-green dark:text-fresh-lime hover:bg-pale-sage"
                          >
                            {isExpanded ? (
                              <>
                                Hide
                                <ChevronUp className="h-3.5 w-3.5" />
                              </>
                            ) : (
                              <>
                                Orders
                                <ChevronDown className="h-3.5 w-3.5" />
                              </>
                            )}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-warm-cream/70">
                          <td colSpan={7} className="px-4 py-4">
                            <div className="space-y-4 rounded-xl border border-soft-border bg-soft-white p-4">
                              {/* Customer Profile Bar */}
                              <div className="grid gap-3 border-b border-soft-border pb-3 text-xs sm:grid-cols-4">
                                <div>
                                  <span className="text-muted-text">Full Name</span>
                                  <p className="mt-0.5 font-semibold text-heading-ink">
                                    {cust.full_name || '—'}
                                  </p>
                                </div>
                                <div>
                                  <span className="text-muted-text">Email</span>
                                  <p className="mt-0.5 font-medium text-charcoal">
                                    {cust.email || '—'}
                                  </p>
                                </div>
                                <div>
                                  <span className="text-muted-text">Phone</span>
                                  <p className="mt-0.5 font-medium text-charcoal">
                                    {cust.phone || '—'}
                                  </p>
                                </div>
                                <div>
                                  <span className="text-muted-text">Customer Since</span>
                                  <p className="mt-0.5 font-medium text-charcoal">
                                    {formatDate(cust.registered_at)}
                                  </p>
                                </div>
                              </div>

                              {/* Customer Order History */}
                              <div>
                                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-text">
                                  Order History ({(cust.orders || []).length})
                                </h3>
                                <div className="overflow-x-auto rounded-lg border border-soft-border">
                                  <table className="w-full text-left text-xs">
                                    <thead className="border-b border-soft-border bg-pale-sage/40 text-muted-text">
                                      <tr>
                                        <th className="px-3 py-2">Order Number</th>
                                        <th className="px-3 py-2">Order Date & Time</th>
                                        <th className="px-3 py-2">Amount</th>
                                        <th className="px-3 py-2">Order Status</th>
                                        <th className="px-3 py-2">Payment Status</th>
                                        <th className="px-3 py-2 text-center">Items</th>
                                        <th className="px-3 py-2 text-right">Details</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-soft-border">
                                      {(cust.orders || []).map((ord) => (
                                        <tr key={ord.id} className="hover:bg-warm-cream/40">
                                          <td className="px-3 py-2 font-mono font-semibold text-forest-green dark:text-fresh-lime">
                                            {ord.order_number}
                                          </td>
                                          <td className="px-3 py-2 text-charcoal">
                                            {formatDateTime(ord.created_at || ord.placed_at)}
                                          </td>
                                          <td className="px-3 py-2 font-semibold text-heading-ink tabular-nums">
                                            {formatCurrency(ord.grand_total)}
                                          </td>
                                          <td className="px-3 py-2">
                                            <StatusBadge status={ord.order_status} />
                                          </td>
                                          <td className="px-3 py-2">
                                            <StatusBadge status={ord.payment_status} />
                                          </td>
                                          <td className="px-3 py-2 text-center font-medium tabular-nums">
                                            {ord.item_count}
                                          </td>
                                          <td className="px-3 py-2 text-right">
                                            <div className="inline-flex items-center justify-end gap-1.5">
                                              <Button
                                                type="button"
                                                variant="secondary"
                                                size="sm"
                                                onClick={() => openOrderDetails(ord.id)}
                                                loading={loadingOrder}
                                              >
                                                <Eye className="h-3.5 w-3.5" />
                                                View Details
                                              </Button>
                                              <button
                                                type="button"
                                                title="Delete Order"
                                                aria-label="Delete Order"
                                                onClick={() =>
                                                  setOrderToDelete({
                                                    id: ord.id,
                                                    order_number: ord.order_number,
                                                    customer_id: cust.customer_id,
                                                  })
                                                }
                                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-soft-white text-red-600 transition-colors hover:bg-red-50 hover:text-red-700 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/50"
                                              >
                                                <Trash2 className="h-3.5 w-3.5" />
                                              </button>
                                            </div>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Layout */}
          <div className="divide-y divide-soft-border md:hidden">
            {customers.map((cust) => {
              const isExpanded = expandedCustomerId === cust.customer_id;
              return (
                <div key={cust.customer_id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-heading-ink">
                        {cust.full_name || 'Customer'}
                      </p>
                      <p className="text-xs text-muted-text">{cust.email || '—'}</p>
                      <p className="text-xs text-muted-text">{cust.phone || '—'}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCustomerId(isExpanded ? null : cust.customer_id)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-soft-border bg-soft-white px-2.5 py-1 text-xs font-medium text-forest-green dark:text-fresh-lime"
                    >
                      {isExpanded ? 'Hide' : 'Orders'}
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-pale-sage/50 p-2.5 text-center text-xs">
                    <div>
                      <span className="text-[11px] text-muted-text">Orders</span>
                      <p className="font-semibold text-heading-ink tabular-nums">
                        {cust.total_orders}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted-text">Spent</span>
                      <p className="font-semibold text-forest-green dark:text-fresh-lime tabular-nums">
                        {formatCurrency(cust.total_spent)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted-text">Pending</span>
                      <p className="font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                        {cust.pending_orders}
                      </p>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 space-y-2.5 border-t border-soft-border pt-3">
                      <p className="text-[11px] text-muted-text">
                        Registered: {formatDate(cust.registered_at)}
                      </p>
                      {(cust.orders || []).map((ord) => (
                        <div
                          key={ord.id}
                          className="rounded-xl border border-soft-border bg-warm-cream/50 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-forest-green dark:text-fresh-lime">
                              {ord.order_number}
                            </span>
                            <span className="font-semibold text-heading-ink tabular-nums">
                              {formatCurrency(ord.grand_total)}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-muted-text">
                            {formatDateTime(ord.created_at || ord.placed_at)} • {ord.item_count} item(s)
                          </p>
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <StatusBadge status={ord.order_status} />
                              <StatusBadge status={ord.payment_status} />
                            </div>
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => openOrderDetails(ord.id)}
                              >
                                <Eye className="h-3.5 w-3.5" />
                                View Details
                              </Button>
                              <button
                                type="button"
                                title="Delete Order"
                                aria-label="Delete Order"
                                onClick={() =>
                                  setOrderToDelete({
                                    id: ord.id,
                                    order_number: ord.order_number,
                                    customer_id: cust.customer_id,
                                  })
                                }
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-soft-white text-red-600 transition-colors hover:bg-red-50 hover:text-red-700 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-soft-border bg-warm-cream/40 px-4 py-3 text-xs">
            <span className="text-muted-text">
              Showing page <strong className="text-charcoal">{pagination.page}</strong> of{' '}
              <strong className="text-charcoal">{pagination.totalPages}</strong> ({pagination.totalCustomers}{' '}
              {pagination.totalCustomers === 1 ? 'customer' : 'customers'})
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() =>
                  setAppliedFilters((p) => ({ ...p, page: Math.max(1, p.page - 1) }))
                }
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() =>
                  setAppliedFilters((p) => ({
                    ...p,
                    page: Math.min(pagination.totalPages, p.page + 1),
                  }))
                }
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Individual Order Details Modal */}
      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={`Order ${selectedOrder?.order_number || ''}`}
        maxWidth="max-w-4xl"
      >
        {selectedOrder && (
          <div className="space-y-5 text-sm">
            {/* Customer Details & Order Information */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-soft-border bg-warm-cream/50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-text">
                  Customer Details
                </p>
                <div className="mt-2 space-y-1.5 text-xs">
                  <p className="flex items-center gap-2 font-semibold text-heading-ink">
                    <User className="h-3.5 w-3.5 text-leaf-green" />
                    {selectedOrder.customer_snapshot?.full_name ||
                      selectedOrder.customers?.full_name ||
                      '—'}
                  </p>
                  <p className="flex items-center gap-2 text-charcoal">
                    <Mail className="h-3.5 w-3.5 text-leaf-green" />
                    {selectedOrder.customer_snapshot?.email ||
                      selectedOrder.customers?.email ||
                      '—'}
                  </p>
                  <p className="flex items-center gap-2 text-charcoal">
                    <Phone className="h-3.5 w-3.5 text-leaf-green" />
                    {selectedOrder.customer_snapshot?.phone ||
                      selectedOrder.customers?.phone ||
                      '—'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-soft-border bg-warm-cream/50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-text">
                  Order Information
                </p>
                <div className="mt-2 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-text">Order Number</span>
                    <span className="font-mono font-semibold text-forest-green dark:text-fresh-lime">
                      {selectedOrder.order_number}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-text">Order Date</span>
                    <span className="text-charcoal">
                      {formatDateTime(selectedOrder.created_at || selectedOrder.placed_at)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-text">Order Status</span>
                    <StatusBadge status={selectedOrder.order_status} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-text">Payment Status</span>
                    <StatusBadge status={selectedOrder.payment_status} />
                  </div>
                </div>
              </div>
            </div>

            {/* Ordered Products */}
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-text">
                Ordered Products
              </h3>
              <div className="overflow-x-auto rounded-xl border border-soft-border">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-soft-border bg-pale-sage/50 text-muted-text">
                    <tr>
                      <th className="px-3 py-2.5">Product</th>
                      <th className="px-3 py-2.5">Variant / Size</th>
                      <th className="px-3 py-2.5 text-center">Qty</th>
                      <th className="px-3 py-2.5 text-right">Unit Price</th>
                      <th className="px-3 py-2.5 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-soft-border">
                    {(selectedOrder.order_items || []).map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-soft-border bg-warm-cream">
                              {item.product_image_url ? (
                                <img
                                  src={item.product_image_url}
                                  alt={item.product_name_snapshot}
                                  className="h-full w-full object-contain"
                                />
                              ) : (
                                <Package className="h-4 w-4 text-muted-text" />
                              )}
                            </div>
                            <div>
                              <p className="font-semibold text-heading-ink">
                                {item.product_name_snapshot}
                              </p>
                              <p className="font-mono text-[11px] text-muted-text">
                                {item.sku_snapshot}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-charcoal">
                          {item.variant_label_snapshot || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-center font-medium tabular-nums">
                          {item.quantity}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {formatCurrency(item.unit_price_snapshot)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-heading-ink tabular-nums">
                          {formatCurrency(item.line_total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Delivery Address & Payment Summary */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-soft-border p-4 text-xs">
                <p className="flex items-center gap-1.5 font-semibold uppercase tracking-wide text-muted-text">
                  <MapPin className="h-3.5 w-3.5 text-leaf-green" />
                  Delivery Address
                </p>
                {selectedOrder.delivery_address_snapshot ? (
                  <div className="mt-2 space-y-1 text-charcoal">
                    <p className="font-semibold text-heading-ink">
                      {selectedOrder.delivery_address_snapshot.recipient_name || '—'}
                    </p>
                    <p>Phone: {selectedOrder.delivery_address_snapshot.phone || '—'}</p>
                    <p>
                      House / Building: {selectedOrder.delivery_address_snapshot.address_line1 || '—'}
                    </p>
                    {selectedOrder.delivery_address_snapshot.address_line2 && (
                      <p>Street / Area: {selectedOrder.delivery_address_snapshot.address_line2}</p>
                    )}
                    {selectedOrder.delivery_address_snapshot.landmark && (
                      <p>Landmark: {selectedOrder.delivery_address_snapshot.landmark}</p>
                    )}
                    <p>
                      {selectedOrder.delivery_address_snapshot.city || '—'},{' '}
                      {selectedOrder.delivery_address_snapshot.state || '—'} —{' '}
                      {selectedOrder.delivery_address_snapshot.postal_code || '—'}
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 text-muted-text">No delivery address recorded.</p>
                )}
              </div>

              <div className="rounded-xl border border-soft-border p-4 text-xs tabular-nums">
                <p className="flex items-center gap-1.5 font-semibold uppercase tracking-wide text-muted-text">
                  <CreditCard className="h-3.5 w-3.5 text-leaf-green" />
                  Payment Summary
                </p>
                <div className="mt-2 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-muted-text">Subtotal</span>
                    <span>{formatCurrency(selectedOrder.subtotal_amount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-text">Discount</span>
                    <span>-{formatCurrency(selectedOrder.discount_amount)}</span>
                  </div>
                  {Number(selectedOrder.tax_amount || 0) > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-text">Tax</span>
                      <span>{formatCurrency(selectedOrder.tax_amount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-text">Delivery Charge</span>
                    <span>{formatCurrency(selectedOrder.delivery_charge)}</span>
                  </div>
                  <div className="flex justify-between border-t border-soft-border pt-1.5 text-sm font-semibold text-heading-ink">
                    <span>Final Total</span>
                    <span>{formatCurrency(selectedOrder.grand_total)}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1.5">
                    <span className="text-muted-text">Razorpay Payment ID</span>
                    <span className="font-mono font-medium text-charcoal">
                      {selectedOrder.payment_records?.[0]?.gateway_payment_id || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-text">Payment Method</span>
                    <span className="font-medium text-charcoal">
                      {selectedOrder.payment_records?.[0]?.method || 'Razorpay Online'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-text">Payment Verification</span>
                    <StatusBadge status={selectedOrder.payment_status} />
                  </div>
                </div>
              </div>
            </div>

            {/* Admin Approve / Reject Panel for Paid Orders Awaiting Approval */}
            {selectedOrder.order_status === 'awaiting_admin_approval' &&
              selectedOrder.payment_status === 'paid' && (
                <div className="space-y-3 rounded-xl border border-leaf-green/40 bg-pale-sage/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-heading-ink">
                        Admin Order Approval Required
                      </h3>
                      <p className="text-[11px] text-muted-text">
                        Payment verified via Razorpay. Approve to confirm or reject to initiate an automatic Razorpay refund.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      loading={approvingOrRejecting}
                      onClick={handleApproveOrder}
                    >
                      Approve Order
                    </Button>
                  </div>

                  <form onSubmit={handleRejectOrder} className="flex flex-col gap-2 border-t border-soft-border pt-3 sm:flex-row sm:items-end">
                    <div className="flex-1">
                      <label className="mb-1 block text-xs font-semibold text-charcoal">
                        Rejection Reason (required to reject & refund)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g., Out of stock for selected batch or unserviceable area"
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        className="h-9 w-full rounded-lg border border-soft-border bg-soft-white px-3 text-xs text-charcoal focus:border-red-500 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={approvingOrRejecting}
                      className="inline-flex h-9 items-center justify-center rounded-lg bg-red-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
                    >
                      {approvingOrRejecting ? 'Processing...' : 'Reject Order'}
                    </button>
                  </form>
                </div>
              )}

            {/* Order Status Transition Form (Payment Status is strictly read-only) */}
            <form
              onSubmit={handleStatusUpdate}
              className="space-y-3 rounded-xl border border-soft-border bg-pale-sage/40 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-heading-ink">
                  Update Order Status
                </h3>
                <span className="text-[11px] text-muted-text">
                  Payment status is governed only by verified payment records.
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Select
                  label="Order Status"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  disabled={allowedNextStatuses.length <= 1}
                >
                  {allowedNextStatuses.map((s) => (
                    <option key={s} value={s}>
                      {s.replace(/_/g, ' ')}
                    </option>
                  ))}
                </Select>
                <Textarea
                  label="Status Note (Optional)"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                />
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  loading={saving}
                  disabled={nextStatus === selectedOrder.order_status && !statusNote.trim()}
                >
                  Save Order Status
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* Delete Order Confirmation Modal */}
      <Modal
        open={Boolean(orderToDelete)}
        onClose={() => !deleting && setOrderToDelete(null)}
        title="Delete This Order?"
        maxWidth="max-w-md"
      >
        {orderToDelete && (
          <div className="space-y-5 text-sm">
            <p className="leading-relaxed text-charcoal">
              Are you sure you want to permanently delete order{' '}
              <strong className="font-mono text-heading-ink">{orderToDelete.order_number}</strong>?
              This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={deleting}
                onClick={() => setOrderToDelete(null)}
              >
                Cancel
              </Button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex h-9 items-center justify-center rounded-lg bg-red-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Delete Order'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
