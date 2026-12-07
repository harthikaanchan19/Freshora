import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Package,
  PackageCheck,
  Pencil,
  Phone,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  Route as RouteIcon,
  Search,
  Truck,
  User,
} from 'lucide-react';
import { api } from '../lib/api';
import DeleteAllButton from '../components/DeleteAllButton';
import {
  Button,
  Card,
  EmptyState,
  InlineAlert,
  Input,
  LoadingSpinner,
  Modal,
  PageHeader,
  StatusBadge,
  Textarea,
} from '../components/UI';

const SHIPMENT_STATUSES = [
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

const PROGRESS_STEPS = [
  { key: 'Order Confirmed', label: 'Order Confirmed', icon: ClipboardCheck },
  { key: 'Processing', label: 'Processing', icon: PlayCircle },
  { key: 'Packed', label: 'Packed', icon: PackageCheck },
  { key: 'Shipped', label: 'Shipped', icon: Truck },
  { key: 'In Transit', label: 'In Transit', icon: RouteIcon },
  { key: 'Out for Delivery', label: 'Out for Delivery', icon: MapPin },
  { key: 'Delivered', label: 'Delivered', icon: CheckCircle2 },
];

const NEXT_ACTION_MAP = {
  'Order Confirmed': {
    nextStatus: 'Processing',
    label: 'Start Processing',
    icon: PlayCircle,
    tooltip: 'Move shipment to Processing',
    confirmRequired: false,
  },
  Processing: {
    nextStatus: 'Packed',
    label: 'Mark Packed',
    icon: PackageCheck,
    tooltip: 'Mark order as Packed',
    confirmRequired: false,
  },
  Packed: {
    nextStatus: 'Shipped',
    label: 'Mark Shipped',
    icon: Truck,
    tooltip: 'Mark order as Shipped',
    confirmRequired: true,
  },
  Shipped: {
    nextStatus: 'In Transit',
    label: 'Mark In Transit',
    icon: RouteIcon,
    tooltip: 'Update status to In Transit',
    confirmRequired: false,
  },
  'In Transit': {
    nextStatus: 'Out for Delivery',
    label: 'Out for Delivery',
    icon: MapPin,
    tooltip: 'Mark shipment Out for Delivery',
    confirmRequired: true,
  },
  'Out for Delivery': {
    nextStatus: 'Delivered',
    label: 'Mark Delivered',
    icon: CheckCircle2,
    tooltip: 'Confirm order Delivered to customer',
    confirmRequired: true,
  },
  'Delivery Failed': {
    nextStatus: 'Out for Delivery',
    label: 'Out for Delivery',
    icon: MapPin,
    tooltip: 'Re-attempt delivery (Out for Delivery)',
    confirmRequired: true,
  },
};

const ALLOWED_TRANSITIONS = {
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

const STATUS_ICON_MAP = {
  'Order Confirmed': ClipboardCheck,
  Processing: PlayCircle,
  Packed: PackageCheck,
  Shipped: Truck,
  'In Transit': RouteIcon,
  'Out for Delivery': MapPin,
  Delivered: CheckCircle2,
  'Delivery Failed': AlertTriangle,
  Returned: RotateCcw,
};

function toInputDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDateTime(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function formatShortDateTime(d) {
  if (!d) return null;
  return new Date(d).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatCurrency(v) {
  return `₹${Number(v || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getStatusPillClass(status) {
  switch (status) {
    case 'Delivered':
      return 'bg-pale-sage text-forest-green border-leaf-green/40';
    case 'Delivery Failed':
    case 'Returned':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'Shipped':
    case 'In Transit':
    case 'Out for Delivery':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    default:
      return 'bg-amber-50 text-amber-800 border-amber-200';
  }
}

const GHOST_BTN_CLASS =
  'inline-flex items-center gap-1.5 rounded-lg border border-soft-border bg-transparent px-3 py-1.5 text-xs font-medium text-forest-green transition-colors hover:border-leaf-green/40 hover:bg-pale-sage/70 disabled:cursor-not-allowed disabled:opacity-45';

export default function ShipmentTrackingPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();

  // List state
  const [orders, setOrders] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [shippingFilter, setShippingFilter] = useState('all');

  // Detail state
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [shipment, setShipment] = useState(null);
  const [events, setEvents] = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Edit Tracking Modal & Confirmation Modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null); // { nextStatus, label }
  const [confirmNote, setConfirmNote] = useState('');

  const [form, setForm] = useState({
    courier_name: '',
    tracking_number: '',
    tracking_url: '',
    shipping_date: '',
    estimated_delivery_date: '',
    current_status: 'Order Confirmed',
    admin_remarks: '',
    event_description: '',
  });

  async function loadOrders() {
    setLoadingList(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (paymentFilter !== 'all') qs.set('payment_status', paymentFilter);
      if (shippingFilter !== 'all') qs.set('shipping_status', shippingFilter);
      const res = await api.get(`/shipments?${qs.toString()}`);
      setOrders(res.orders || []);
    } catch (err) {
      setError(err.message || 'Failed to load orders for shipment tracking');
    } finally {
      setLoadingList(false);
    }
  }

  function syncFormFromData(ord, ship) {
    setForm({
      courier_name: ship?.courier_name || '',
      tracking_number: ship?.tracking_number || '',
      tracking_url: ship?.tracking_url || '',
      shipping_date: toInputDateTime(ship?.shipping_date),
      estimated_delivery_date: toInputDateTime(ship?.estimated_delivery_date || ord?.estimated_delivery_end),
      current_status: ship?.current_status || 'Order Confirmed',
      admin_remarks: ship?.admin_remarks || '',
      event_description: '',
    });
  }

  async function loadOrderTracking(id) {
    if (!id) {
      setSelectedOrder(null);
      setShipment(null);
      setEvents([]);
      return;
    }
    setLoadingDetail(true);
    setError('');
    try {
      const res = await api.get(`/shipments/${id}`);
      setSelectedOrder(res.order);
      setShipment(res.shipment || null);
      setEvents(res.events || []);
      syncFormFromData(res.order, res.shipment || null);
    } catch (err) {
      setError(err.message || 'Failed to load shipment details');
    } finally {
      setLoadingDetail(false);
    }
  }

  useEffect(() => {
    if (!orderId) {
      loadOrders();
    }
  }, [orderId, paymentFilter, shippingFilter]);

  useEffect(() => {
    if (orderId) {
      setSuccessMsg('');
      loadOrderTracking(orderId);
    } else {
      setSelectedOrder(null);
      setShipment(null);
      setEvents([]);
    }
  }, [orderId]);

  async function executeStatusUpdate(nextStatus, note = '') {
    if (!orderId) return;
    setSaving(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.put(`/shipments/${orderId}`, {
        current_status: nextStatus,
        ...(note.trim() ? { event_description: note.trim() } : {}),
      });
      setShipment(res.shipment);
      setEvents(res.events || []);
      if (res.order) setSelectedOrder(res.order);
      syncFormFromData(res.order || selectedOrder, res.shipment);
      setConfirmAction(null);
      setConfirmNote('');
      setSuccessMsg(`Shipment status updated to "${nextStatus}".`);
    } catch (err) {
      setError(err.message || 'Failed to update shipment status');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveTrackingModal(e) {
    e.preventDefault();
    if (!orderId) return;
    setSaving(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.put(`/shipments/${orderId}`, {
        courier_name: form.courier_name,
        tracking_number: form.tracking_number,
        tracking_url: form.tracking_url,
        shipping_date: form.shipping_date ? new Date(form.shipping_date).toISOString() : null,
        estimated_delivery_date: form.estimated_delivery_date
          ? new Date(form.estimated_delivery_date).toISOString()
          : null,
        current_status: form.current_status,
        admin_remarks: form.admin_remarks,
        event_description: form.event_description,
      });
      setShipment(res.shipment);
      setEvents(res.events || []);
      if (res.order) setSelectedOrder(res.order);
      syncFormFromData(res.order || selectedOrder, res.shipment);
      setEditModalOpen(false);
      setSuccessMsg('Shipment tracking details saved.');
    } catch (err) {
      setError(err.message || 'Failed to save shipment tracking');
    } finally {
      setSaving(false);
    }
  }

  const currentStatus = shipment?.current_status || 'Order Confirmed';
  const nextAction = NEXT_ACTION_MAP[currentStatus] || null;

  // Map earliest/latest timestamp reached per progress status
  const statusTimestamps = useMemo(() => {
    const map = {};
    if (selectedOrder?.confirmed_at || selectedOrder?.placed_at) {
      map['Order Confirmed'] = selectedOrder.confirmed_at || selectedOrder.placed_at;
    }
    for (const ev of events) {
      if (ev.status) {
        map[ev.status] = ev.event_timestamp || ev.created_at;
      }
    }
    return map;
  }, [events, selectedOrder]);

  const currentProgressIndex = useMemo(() => {
    const idx = PROGRESS_STEPS.findIndex((s) => s.key === currentStatus);
    if (idx !== -1) return idx;
    // For Delivery Failed / Returned, highlight up to the furthest normal step reached
    let furthest = 0;
    for (const ev of events) {
      const i = PROGRESS_STEPS.findIndex((s) => s.key === ev.status);
      if (i > furthest) furthest = i;
    }
    return furthest;
  }, [currentStatus, events]);

  const newestFirstEvents = useMemo(() => [...events].reverse(), [events]);

  const validModalStatuses = useMemo(() => {
    const allowedNext = ALLOWED_TRANSITIONS[currentStatus] || [];
    return [currentStatus, ...allowedNext.filter((s) => s !== currentStatus)];
  }, [currentStatus]);

  // Detail Management View (/admin/shipments/:orderId)
  if (orderId) {
    const cust = selectedOrder?.customer_snapshot || {};
    const addr = selectedOrder?.delivery_address_snapshot || {};
    const NextIcon = nextAction?.icon;

    return (
      <div className="space-y-5">
        <PageHeader
          title={selectedOrder ? `Shipment ${selectedOrder.order_number}` : 'Shipment Details'}
          subtitle="Track logistics progress, courier details, and delivery updates."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {nextAction && (
                <button
                  type="button"
                  disabled={saving || loadingDetail}
                  title={nextAction.tooltip}
                  onClick={() => {
                    if (nextAction.confirmRequired) {
                      setConfirmNote('');
                      setConfirmAction(nextAction);
                    } else {
                      executeStatusUpdate(nextAction.nextStatus);
                    }
                  }}
                  className={GHOST_BTN_CLASS}
                >
                  <NextIcon className="h-4 w-4" />
                  <span>{nextAction.label}</span>
                </button>
              )}

              <button
                type="button"
                disabled={saving || loadingDetail || !selectedOrder}
                title="Edit courier, tracking ID, dates, or remarks"
                onClick={() => {
                  syncFormFromData(selectedOrder, shipment);
                  setEditModalOpen(true);
                }}
                className={GHOST_BTN_CLASS}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit Tracking</span>
              </button>

              <button
                type="button"
                disabled={loadingDetail || saving}
                title="Refresh shipment data"
                onClick={() => loadOrderTracking(orderId)}
                className={GHOST_BTN_CLASS}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingDetail ? 'animate-spin' : ''}`} />
                <span className="sr-only sm:not-sr-only">Refresh</span>
              </button>

              <Button variant="secondary" size="sm" onClick={() => navigate('/admin/shipments')}>
                <ArrowLeft className="h-3.5 w-3.5" />
                All Shipments
              </Button>
            </div>
          }
        />

        {error && <InlineAlert type="error" message={error} />}
        {successMsg && <InlineAlert type="success" message={successMsg} />}

        {loadingDetail ? (
          <LoadingSpinner />
        ) : !selectedOrder ? (
          <EmptyState
            icon={Truck}
            title="Order not found"
            description="Select another order from Shipment Tracking."
          />
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-12">
            {/* Main Column */}
            <div className="space-y-5 lg:col-span-8">
              {/* Shipment Progress Card */}
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-soft-border pb-3">
                  <div>
                    <h2 className="text-sm font-semibold text-heading-ink">Shipment Progress</h2>
                    <p className="text-xs text-muted-text">
                      Current stage:{' '}
                      <span className="font-semibold text-forest-green">{currentStatus}</span>
                    </p>
                  </div>
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getStatusPillClass(
                      currentStatus
                    )}`}
                  >
                    {currentStatus}
                  </span>
                </div>

                {(currentStatus === 'Delivery Failed' || currentStatus === 'Returned') && (
                  <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      Shipment is currently marked as <strong>{currentStatus}</strong>.
                      {nextAction ? ` Use "${nextAction.label}" when re-dispatching.` : ''}
                    </span>
                  </div>
                )}

                {/* Desktop Horizontal Stepper */}
                <div className="hidden md:grid md:grid-cols-7 md:gap-2 md:pt-2">
                  {PROGRESS_STEPS.map((step, idx) => {
                    const StepIcon = step.icon;
                    const isCompleted =
                      idx < currentProgressIndex ||
                      (currentStatus === 'Delivered' && idx === PROGRESS_STEPS.length - 1);
                    const isCurrent =
                      idx === currentProgressIndex &&
                      currentStatus !== 'Delivered' &&
                      currentStatus !== 'Delivery Failed' &&
                      currentStatus !== 'Returned';
                    const reachedAt = formatShortDateTime(statusTimestamps[step.key]);

                    return (
                      <div key={step.key} className="relative flex flex-col items-center text-center">
                        {idx < PROGRESS_STEPS.length - 1 && (
                          <span
                            aria-hidden="true"
                            className={`absolute top-4 left-1/2 h-0.5 w-full ${
                              idx < currentProgressIndex ? 'bg-forest-green' : 'bg-soft-border'
                            }`}
                          />
                        )}
                        <span
                          className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border text-xs transition-colors ${
                            isCompleted
                              ? 'border-forest-green bg-forest-green text-white'
                              : isCurrent
                                ? 'border-forest-green bg-pale-sage text-forest-green ring-4 ring-pale-sage/60'
                                : 'border-soft-border bg-soft-white text-muted-text'
                          }`}
                        >
                          <StepIcon className="h-4 w-4" />
                        </span>
                        <span
                          className={`mt-2 text-[11px] leading-tight font-medium ${
                            isCompleted || isCurrent ? 'text-heading-ink' : 'text-muted-text'
                          }`}
                        >
                          {step.label}
                        </span>
                        <span className="mt-0.5 text-[10px] text-muted-text">
                          {reachedAt || 'Pending'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Mobile Vertical Stepper */}
                <ol className="space-y-3 md:hidden">
                  {PROGRESS_STEPS.map((step, idx) => {
                    const StepIcon = step.icon;
                    const isCompleted =
                      idx < currentProgressIndex ||
                      (currentStatus === 'Delivered' && idx === PROGRESS_STEPS.length - 1);
                    const isCurrent =
                      idx === currentProgressIndex &&
                      currentStatus !== 'Delivered' &&
                      currentStatus !== 'Delivery Failed' &&
                      currentStatus !== 'Returned';
                    const reachedAt = formatShortDateTime(statusTimestamps[step.key]);
                    const isLast = idx === PROGRESS_STEPS.length - 1;

                    return (
                      <li key={step.key} className="relative flex items-start gap-3">
                        {!isLast && (
                          <span
                            aria-hidden="true"
                            className={`absolute top-7 left-[13px] h-[calc(100%-6px)] w-0.5 ${
                              idx < currentProgressIndex ? 'bg-forest-green' : 'bg-soft-border'
                            }`}
                          />
                        )}
                        <span
                          className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
                            isCompleted
                              ? 'border-forest-green bg-forest-green text-white'
                              : isCurrent
                                ? 'border-forest-green bg-pale-sage text-forest-green'
                                : 'border-soft-border bg-soft-white text-muted-text'
                          }`}
                        >
                          <StepIcon className="h-3.5 w-3.5" />
                        </span>
                        <div className="flex flex-1 items-center justify-between gap-2 pt-1 text-xs">
                          <span className={isCompleted || isCurrent ? 'font-semibold text-heading-ink' : 'text-muted-text'}>
                            {step.label}
                          </span>
                          <span className="text-[11px] text-muted-text">{reachedAt || 'Pending'}</span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </Card>

              {/* Tracking Activity Timeline */}
              <Card className="space-y-4">
                <div className="flex items-center justify-between border-b border-soft-border pb-3">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-heading-ink">
                    <Clock className="h-4 w-4 text-forest-green" />
                    Tracking Activity Timeline ({events.length})
                  </h2>
                  <span className="text-[11px] text-muted-text">Newest first</span>
                </div>

                {newestFirstEvents.length === 0 ? (
                  <p className="py-2 text-xs text-muted-text">
                    No tracking events recorded yet. Use the status action or Edit Tracking to log the first update.
                  </p>
                ) : (
                  <ol className="relative space-y-4">
                    {newestFirstEvents.map((ev, idx) => {
                      const EvIcon = STATUS_ICON_MAP[ev.status] || CheckCircle2;
                      const isLast = idx === newestFirstEvents.length - 1;
                      const isException = ev.status === 'Delivery Failed' || ev.status === 'Returned';
                      const adminName = ev.profiles?.full_name || ev.profiles?.email || null;

                      return (
                        <li key={ev.id} className="relative flex items-start gap-3">
                          {!isLast && (
                            <span
                              aria-hidden="true"
                              className="absolute top-7 left-[13px] h-[calc(100%-4px)] w-0.5 bg-soft-border"
                            />
                          )}
                          <span
                            className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
                              isException
                                ? 'border-red-200 bg-red-50 text-red-700'
                                : idx === 0
                                  ? 'border-forest-green bg-forest-green text-white'
                                  : 'border-leaf-green/30 bg-pale-sage text-forest-green'
                            }`}
                          >
                            <EvIcon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0 flex-1 rounded-xl border border-soft-border bg-warm-cream/40 px-3.5 py-2.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className={`font-semibold ${isException ? 'text-red-700' : 'text-heading-ink'}`}>
                                {ev.status}
                              </span>
                              <span className="text-[11px] text-muted-text">
                                {formatDateTime(ev.event_timestamp || ev.created_at)}
                              </span>
                            </div>
                            {ev.description && (
                              <p className="mt-1 text-charcoal">{ev.description}</p>
                            )}
                            {adminName && (
                              <p className="mt-1 text-[11px] text-muted-text">Updated by: {adminName}</p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </Card>

              {/* Order Items */}
              <Card className="space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-heading-ink">
                  <Package className="h-4 w-4 text-forest-green" />
                  Order Items ({selectedOrder.order_items?.length || 0})
                </h2>
                <div className="overflow-x-auto rounded-xl border border-soft-border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-soft-border bg-pale-sage/40 text-muted-text">
                      <tr>
                        <th className="px-3 py-2">Product</th>
                        <th className="px-3 py-2">Variant</th>
                        <th className="px-3 py-2 text-center">Qty</th>
                        <th className="px-3 py-2 text-right">Unit Price</th>
                        <th className="px-3 py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-soft-border">
                      {(selectedOrder.order_items || []).map((item) => (
                        <tr key={item.id}>
                          <td className="px-3 py-2.5 font-medium text-heading-ink">
                            {item.product_name_snapshot}
                            {item.sku_snapshot && (
                              <span className="block font-mono text-[10px] text-muted-text">{item.sku_snapshot}</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-charcoal">{item.variant_label_snapshot || '—'}</td>
                          <td className="px-3 py-2.5 text-center tabular-nums">{item.quantity}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">
                            {formatCurrency(item.unit_price_snapshot)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                            {formatCurrency(item.line_total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Delivery Address */}
              <Card className="space-y-1.5 bg-pale-sage/25 text-xs">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-heading-ink">
                  <MapPin className="h-4 w-4 text-forest-green" />
                  Delivery Address
                </h2>
                <p className="font-semibold text-charcoal">
                  {addr.recipient_name || cust.full_name || '—'}
                </p>
                <p className="text-muted-text">
                  {[addr.address_line1, addr.address_line2, addr.landmark].filter(Boolean).join(', ') || '—'}
                </p>
                <p className="text-muted-text">
                  {[addr.city, addr.state, addr.postal_code].filter(Boolean).join(', ') || '—'}
                </p>
                <p className="font-medium text-charcoal">Phone: {addr.phone || cust.phone || '—'}</p>
              </Card>
            </div>

            {/* Side Column */}
            <div className="space-y-5 lg:col-span-4">
              {/* Order & Customer Card */}
              <Card className="space-y-3 text-xs">
                <h2 className="border-b border-soft-border pb-2.5 text-sm font-semibold text-heading-ink">
                  Order &amp; Customer
                </h2>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-text">Order ID</span>
                  <span className="font-mono font-semibold text-forest-green">{selectedOrder.order_number}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-text">Payment Status</span>
                  <StatusBadge status={selectedOrder.payment_status} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-text">Grand Total</span>
                  <span className="font-semibold text-heading-ink tabular-nums">
                    {formatCurrency(selectedOrder.grand_total)}
                  </span>
                </div>
                <hr className="border-soft-border" />
                <div className="space-y-1.5">
                  <p className="flex items-center gap-2 font-medium text-heading-ink">
                    <User className="h-3.5 w-3.5 text-forest-green" />
                    {cust.full_name || addr.recipient_name || 'Customer'}
                  </p>
                  {cust.email && (
                    <p className="flex items-center gap-2 text-muted-text">
                      <Mail className="h-3.5 w-3.5 text-muted-text" />
                      {cust.email}
                    </p>
                  )}
                  {(cust.phone || addr.phone) && (
                    <p className="flex items-center gap-2 text-muted-text">
                      <Phone className="h-3.5 w-3.5 text-muted-text" />
                      {cust.phone || addr.phone}
                    </p>
                  )}
                </div>
              </Card>

              {/* Shipment Details Card */}
              <Card className="space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-soft-border pb-2.5">
                  <h2 className="text-sm font-semibold text-heading-ink">Shipment Details</h2>
                  <button
                    type="button"
                    title="Edit tracking details"
                    onClick={() => {
                      syncFormFromData(selectedOrder, shipment);
                      setEditModalOpen(true);
                    }}
                    className={GHOST_BTN_CLASS}
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Edit</span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-text">Current Status</span>
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusPillClass(
                      currentStatus
                    )}`}
                  >
                    {currentStatus}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-text">Courier Partner</span>
                  <span className="font-medium text-heading-ink">{shipment?.courier_name || 'Not assigned'}</span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-text">Tracking ID / AWB</span>
                  <span className="font-mono font-medium text-heading-ink">
                    {shipment?.tracking_number || '—'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-text">Shipping Date</span>
                  <span className="text-charcoal">{formatDateTime(shipment?.shipping_date)}</span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-text">Est. Delivery</span>
                  <span className="text-charcoal">
                    {formatDateTime(shipment?.estimated_delivery_date || selectedOrder.estimated_delivery_end)}
                  </span>
                </div>

                {shipment?.tracking_url && (
                  <div className="pt-1">
                    <a
                      href={shipment.tracking_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open external courier tracking page"
                      className={`${GHOST_BTN_CLASS} w-full justify-center`}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Open Tracking</span>
                    </a>
                  </div>
                )}

                {shipment?.admin_remarks && (
                  <div className="rounded-xl border border-soft-border bg-warm-cream/60 p-3">
                    <p className="text-[11px] font-semibold text-muted-text">Admin Remarks</p>
                    <p className="mt-1 text-charcoal">{shipment.admin_remarks}</p>
                  </div>
                )}
              </Card>
            </div>
          </div>
        )}

        {/* Confirmation Modal for Important Status Changes */}
        <Modal
          open={Boolean(confirmAction)}
          onClose={() => !saving && setConfirmAction(null)}
          title={`Confirm: ${confirmAction?.label || ''}`}
          maxWidth="max-w-md"
        >
          {confirmAction && (
            <div className="space-y-4 text-sm">
              <p className="text-charcoal">
                Update shipment for <strong className="font-mono">{selectedOrder?.order_number}</strong> to{' '}
                <strong className="text-forest-green">{confirmAction.nextStatus}</strong>?
                {confirmAction.nextStatus === 'Delivered' &&
                  ' This will mark the order as delivered and notify the customer.'}
              </p>
              <Input
                label="Timeline Note (Optional)"
                placeholder={`e.g., ${confirmAction.nextStatus} confirmed`}
                value={confirmNote}
                onChange={(e) => setConfirmNote(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" disabled={saving} onClick={() => setConfirmAction(null)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  loading={saving}
                  onClick={() => executeStatusUpdate(confirmAction.nextStatus, confirmNote)}
                >
                  Confirm {confirmAction.nextStatus}
                </Button>
              </div>
            </div>
          )}
        </Modal>

        {/* Edit Tracking Details Modal */}
        <Modal
          open={editModalOpen}
          onClose={() => !saving && setEditModalOpen(false)}
          title={`Edit Tracking — ${selectedOrder?.order_number || ''}`}
          maxWidth="max-w-xl"
        >
          <form onSubmit={handleSaveTrackingModal} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Courier / Delivery Partner"
                placeholder="e.g., Delhivery, Blue Dart, FRESHORA Local"
                value={form.courier_name}
                onChange={(e) => setForm({ ...form, courier_name: e.target.value })}
              />
              <Input
                label="Tracking ID / AWB Number"
                placeholder="e.g., AWB123456789"
                value={form.tracking_number}
                onChange={(e) => setForm({ ...form, tracking_number: e.target.value })}
              />
            </div>

            <Input
              label="Tracking URL"
              type="url"
              placeholder="https://www.delhivery.com/track/package/..."
              value={form.tracking_url}
              onChange={(e) => setForm({ ...form, tracking_url: e.target.value })}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Shipping Date"
                type="datetime-local"
                value={form.shipping_date}
                onChange={(e) => setForm({ ...form, shipping_date: e.target.value })}
              />
              <Input
                label="Estimated Delivery Date"
                type="datetime-local"
                value={form.estimated_delivery_date}
                onChange={(e) => setForm({ ...form, estimated_delivery_date: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-charcoal">Shipment Status</label>
              <select
                value={form.current_status}
                onChange={(e) => setForm({ ...form, current_status: e.target.value })}
                className="h-10 w-full rounded-lg border border-soft-border bg-soft-white px-3 text-sm text-charcoal focus:border-forest-green focus:outline-none"
              >
                {validModalStatuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Timeline Event Note (Optional)"
              placeholder="e.g., Dispatched from Udupi hub"
              value={form.event_description}
              onChange={(e) => setForm({ ...form, event_description: e.target.value })}
            />

            <Textarea
              label="Admin Remarks"
              placeholder="Delivery instructions or internal notes..."
              value={form.admin_remarks}
              onChange={(e) => setForm({ ...form, admin_remarks: e.target.value })}
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" disabled={saving} onClick={() => setEditModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                Save Tracking Details
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // Orders List View (/admin/shipments)
  return (
    <div className="space-y-6">
      <PageHeader
        title="Shipment Tracking"
        subtitle="Manage couriers, AWB tracking numbers, estimated delivery dates, and live order progress."
        actions={
          <>
            <Button variant="secondary" onClick={loadOrders}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <DeleteAllButton
              sectionName="Shipment Tracking"
              endpoint="/shipments"
              onSuccess={async (count) => {
                setSuccessMsg(`Deleted ${count} shipment tracking record(s).`);
                await loadOrders();
              }}
              onError={setError}
            />
          </>
        }
      />

      {error && <InlineAlert type="error" message={error} />}
      {successMsg && <InlineAlert type="success" message={successMsg} />}

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadOrders();
            }}
            className="flex flex-1 items-center gap-2"
          >
            <Input
              placeholder="Search by Order ID, customer name, email, or tracking number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Button type="submit" variant="secondary">
              <Search className="h-4 w-4" />
              Search
            </Button>
          </form>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="h-10 rounded-lg border border-soft-border bg-soft-white px-3 text-sm text-charcoal"
          >
            <option value="all">All Payments</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>

          <select
            value={shippingFilter}
            onChange={(e) => setShippingFilter(e.target.value)}
            className="h-10 rounded-lg border border-soft-border bg-soft-white px-3 text-sm text-charcoal"
          >
            <option value="all">All Shipping Statuses</option>
            {SHIPMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {loadingList ? (
          <LoadingSpinner />
        ) : orders.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No matching orders"
            description="Adjust your search or filters to view customer shipments."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-soft-border text-muted-text">
                <tr>
                  <th className="px-3 py-2.5">Order ID</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5">Payment</th>
                  <th className="px-3 py-2.5">Courier / Tracking</th>
                  <th className="px-3 py-2.5">Shipping Status</th>
                  <th className="px-3 py-2.5">Est. Delivery</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-soft-border">
                {orders.map((ord) => {
                  const cust = ord.customer_snapshot || {};
                  const ship = ord.shipment;
                  const shipStatus = ord.effective_shipping_status;
                  return (
                    <tr key={ord.id} className="hover:bg-pale-sage/20">
                      <td className="px-3 py-3 font-mono font-semibold text-forest-green">
                        {ord.order_number}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-medium text-heading-ink">{cust.full_name || '—'}</p>
                        <p className="text-[11px] text-muted-text">{cust.email || ''}</p>
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={ord.payment_status} />
                      </td>
                      <td className="px-3 py-3">
                        {ship?.courier_name || ship?.tracking_number ? (
                          <div>
                            <p className="font-medium text-charcoal">{ship.courier_name || 'Courier'}</p>
                            <p className="font-mono text-[11px] text-muted-text">
                              {ship.tracking_number || 'No AWB yet'}
                            </p>
                          </div>
                        ) : (
                          <span className="text-muted-text">Not assigned</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusPillClass(
                            shipStatus
                          )}`}
                        >
                          {shipStatus}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-muted-text">
                        {ship?.estimated_delivery_date
                          ? formatDateTime(ship.estimated_delivery_date)
                          : ord.estimated_delivery_end
                            ? formatDateTime(ord.estimated_delivery_end)
                            : '—'}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Button size="sm" onClick={() => navigate(`/admin/shipments/${ord.id}`)}>
                          <Truck className="h-3.5 w-3.5" />
                          Manage Tracking
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
