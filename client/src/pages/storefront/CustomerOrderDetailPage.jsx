import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  HelpCircle,
  Home,
  MapPin,
  Package,
  Pencil,
  Receipt,
  RotateCcw,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../../lib/api';
import InvoiceModal from '../../components/InvoiceModal';
import { useCart } from '../../context/CartContext';

const PRE_SHIPMENT_STATUSES = new Set([
  'awaiting_payment',
  'pending',
  'confirmed',
  'processing',
  'preparing',
  'packed',
]);

function formatCurrency(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateOnly(val) {
  if (!val) return null;
  const raw = String(val).slice(0, 10);
  const parts = raw.split('-').map(Number);
  if (parts.length === 3 && parts.every(Number.isFinite)) {
    const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    return dt.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }
  return new Date(val).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatEstimatedDelivery(order) {
  if (!order?.estimated_delivery_start) return null;
  const start = formatDateOnly(order.estimated_delivery_start);
  const end = order.estimated_delivery_end ? formatDateOnly(order.estimated_delivery_end) : null;
  if (!start) return null;
  if (end && end !== start) return `${start} – ${end}`;
  return start;
}

function formatDateTime(val) {
  if (!val) return null;
  return new Date(val).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getPaymentBadgeMeta(paymentStatus) {
  switch (paymentStatus) {
    case 'paid':
      return {
        label: 'Payment Paid',
        cls: 'bg-white text-[#254C2B] border-[#6F963C]/40',
      };
    case 'failed':
      return {
        label: 'Payment Failed',
        cls: 'bg-red-50 text-red-700 border-red-200',
      };
    case 'refund_pending':
      return {
        label: 'Refund Pending',
        cls: 'bg-purple-50 text-purple-700 border-purple-200',
      };
    case 'refunded':
      return {
        label: 'Refunded',
        cls: 'bg-purple-50 text-purple-700 border-purple-200',
      };
    default:
      return {
        label: 'Payment Pending',
        cls: 'bg-amber-50 text-amber-800 border-amber-200',
      };
  }
}

function getStatusBannerMeta(order) {
  const os = order.order_status;
  const ps = order.payment_status;

  if (os === 'cancelled') {
    return {
      title: 'Order Cancelled',
      subtitle:
        ps === 'refunded'
          ? 'This order was cancelled and your refund has been processed.'
          : ps === 'refund_pending'
            ? 'This order was cancelled and your refund is being processed.'
            : 'This order has been cancelled.',
      bg: 'bg-red-50 border-red-200',
      iconBg: 'bg-red-600 text-white',
      titleColor: 'text-red-800',
      Icon: XCircle,
    };
  }
  if (os === 'rejected') {
    return {
      title: 'Order Rejected',
      subtitle: order.rejection_reason
        ? `Reason: ${order.rejection_reason}. ${ps === 'refunded' ? 'Refund completed.' : 'Refund has been initiated.'}`
        : 'This order was rejected and a refund has been initiated.',
      bg: 'bg-red-50 border-red-200',
      iconBg: 'bg-red-600 text-white',
      titleColor: 'text-red-800',
      Icon: XCircle,
    };
  }
  if ((os === 'awaiting_payment' || os === 'pending') && ps === 'failed') {
    return {
      title: 'Payment Failed',
      subtitle: 'Payment was unsuccessful. You can place a new order or retry.',
      bg: 'bg-red-50 border-red-200',
      iconBg: 'bg-red-600 text-white',
      titleColor: 'text-red-800',
      Icon: AlertCircle,
    };
  }
  if (os === 'awaiting_payment' || os === 'pending') {
    return {
      title: 'Order Pending',
      subtitle: 'Your order is awaiting confirmation.',
      bg: 'bg-amber-50 border-amber-200',
      iconBg: 'bg-amber-500 text-white',
      titleColor: 'text-amber-900',
      Icon: Clock,
    };
  }
  if (os === 'confirmed') {
    return {
      title: 'Order Confirmed',
      subtitle: 'Your order has been confirmed and will be processed soon.',
      bg: 'bg-[#EEF2E5] border-[#6F963C]/40',
      iconBg: 'bg-[#254C2B] text-white',
      titleColor: 'text-[#193A22]',
      Icon: CheckCircle2,
    };
  }
  if (os === 'processing' || os === 'preparing' || os === 'packed') {
    return {
      title: 'Order Processing',
      subtitle: 'Your fresh juices are being prepared and packed carefully.',
      bg: 'bg-[#EEF2E5] border-[#B8D66B]',
      iconBg: 'bg-[#6F963C] text-white',
      titleColor: 'text-[#193A22]',
      Icon: Package,
    };
  }
  if (os === 'shipped') {
    return {
      title: 'Order Shipped',
      subtitle: 'Your order has been dispatched and is on the way.',
      bg: 'bg-[#EEF2E5] border-[#6F963C]/50',
      iconBg: 'bg-[#254C2B] text-white',
      titleColor: 'text-[#193A22]',
      Icon: Package,
    };
  }
  if (os === 'out_for_delivery') {
    return {
      title: 'Out for Delivery',
      subtitle: 'Your order is out for delivery to your address.',
      bg: 'bg-[#EEF2E5] border-[#6F963C]/50',
      iconBg: 'bg-[#254C2B] text-white',
      titleColor: 'text-[#193A22]',
      Icon: Package,
    };
  }
  if (os === 'delivered') {
    return {
      title: 'Delivered',
      subtitle: 'Your order has been delivered. Enjoy your fresh juices!',
      bg: 'bg-[#EEF2E5] border-[#6F963C]/50',
      iconBg: 'bg-[#254C2B] text-white',
      titleColor: 'text-[#193A22]',
      Icon: CheckCircle2,
    };
  }
  return {
    title: String(os || '').replace(/_/g, ' '),
    subtitle: 'Order status updated.',
    bg: 'bg-[#EEF2E5] border-[#E7E6DA]',
    iconBg: 'bg-[#254C2B] text-white',
    titleColor: 'text-[#193A22]',
    Icon: Package,
  };
}

export default function CustomerOrderDetailPage({ isConfirmation = false }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const trackingRef = useRef(null);

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState({ type: '', text: '' });
  const [copied, setCopied] = useState(false);

  // Modals
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [invoice, setInvoice] = useState(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const [editAddrOpen, setEditAddrOpen] = useState(false);
  const [addrForm, setAddrForm] = useState({
    recipient_name: '',
    phone: '',
    address_line1: '',
    address_line2: '',
    landmark: '',
    city: '',
    state: '',
    postal_code: '',
  });
  const [savingAddr, setSavingAddr] = useState(false);

  async function fetchOrder() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/customer/orders/${id}`);
      setOrder(res.order);
    } catch (err) {
      setError(err.message || 'Order not found');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchOrder();
  }, [id]);

  const timelineSteps = useMemo(() => {
    if (!order) return [];
    const history = order.order_status_history || [];
    const findTime = (statuses) => {
      const match = history.find((h) => statuses.includes(h.new_status));
      return match ? formatDateTime(match.created_at) : null;
    };

    const os = order.order_status;

    const orderRankMap = {
      awaiting_payment: 0,
      pending: 0,
      confirmed: 1,
      processing: 2,
      preparing: 2,
      packed: 2,
      shipped: 3,
      out_for_delivery: 4,
      delivered: 5,
    };

    const confirmedTime =
      formatDateTime(order.confirmed_at) ||
      findTime(['confirmed']) ||
      (orderRankMap[os] >= 1 ? formatDateTime(order.placed_at || order.created_at) : null);

    if (os === 'cancelled' || os === 'rejected') {
      const wasConfirmed = Boolean(order.confirmed_at || findTime(['confirmed']));
      return [
        {
          label: wasConfirmed ? 'Order Confirmed' : 'Order Pending',
          done: wasConfirmed,
          current: false,
          time: wasConfirmed ? confirmedTime : formatDateTime(order.placed_at || order.created_at),
        },
        {
          label: os === 'rejected' ? 'Order Rejected' : 'Order Cancelled',
          done: true,
          current: true,
          danger: true,
          time: findTime([os]) || formatDateTime(order.rejected_at || order.updated_at),
        },
      ];
    }

    const rank = orderRankMap[os] ?? 0;

    const base = [
      {
        label: 'Order Confirmed',
        stepRank: 1,
        time: confirmedTime,
      },
      {
        label: 'Processing',
        stepRank: 2,
        time: findTime(['processing', 'preparing', 'packed']),
      },
      {
        label: 'Shipped',
        stepRank: 3,
        time: findTime(['shipped']),
      },
      {
        label: 'Out for Delivery',
        stepRank: 4,
        time: findTime(['out_for_delivery']),
      },
      {
        label: 'Delivered',
        stepRank: 5,
        time: findTime(['delivered']),
      },
    ];

    return base.map((s) => ({
      ...s,
      done: rank >= s.stepRank,
      current: rank === s.stepRank,
    }));
  }, [order]);

  async function handleCopyOrderId() {
    if (!order?.order_number) return;
    try {
      await navigator.clipboard.writeText(order.order_number);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  }

  function handleTrackOrder() {
    trackingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function handleRepeatOrder() {
    if (!order?.order_items?.length) return;
    let addedCount = 0;
    const skipped = [];
    const priceChangedItems = [];

    for (const item of order.order_items) {
      const v = item.current_variant;
      const isActive = item.current_product_status === 'active' && v && v.is_active !== false;
      const stock = Number(v?.stock_quantity || 0);

      if (!isActive || stock <= 0) {
        skipped.push(item.product_name_snapshot);
        continue;
      }

      if (Math.abs(Number(v.selling_price) - Number(item.unit_price_snapshot)) > 0.01) {
        priceChangedItems.push(item.product_name_snapshot);
      }

      const res = addItem(
        {
          id: item.product_id,
          slug: item.product_slug,
          name: item.product_name_snapshot,
          status: item.current_product_status,
          product_media: item.product_image_url ? [{ public_url: item.product_image_url, is_primary: true }] : [],
        },
        v,
        Math.min(item.quantity, stock)
      );
      if (res?.ok) addedCount += 1;
    }

    if (addedCount === 0) {
      setNotice({
        type: 'error',
        text: 'None of the items from this order are currently available.',
      });
    } else if (skipped.length > 0 || priceChangedItems.length > 0) {
      const parts = [];
      if (skipped.length > 0) parts.push(`Unavailable: ${skipped.join(', ')}`);
      if (priceChangedItems.length > 0) parts.push(`Updated prices applied for: ${priceChangedItems.join(', ')}`);
      setNotice({
        type: 'info',
        text: `Added ${addedCount} item(s) to cart. ${parts.join(' • ')}`,
      });
    } else {
      setNotice({
        type: 'success',
        text: `Added ${addedCount} item(s) to your cart at current prices.`,
      });
    }
  }

  async function handleConfirmCancel(e) {
    e.preventDefault();
    if (!order || cancelling) return;
    setCancelling(true);
    setNotice({ type: '', text: '' });
    try {
      await api.post(`/customer/orders/${order.id}/cancel`, {
        reason: cancelReason.trim() || 'Cancelled by customer',
      });
      setCancelOpen(false);
      setCancelReason('');
      await fetchOrder();
      setNotice({
        type: 'success',
        text:
          order.payment_status === 'paid'
            ? 'Order cancelled and refund initiated.'
            : 'Order cancelled successfully.',
      });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Unable to cancel order.' });
    } finally {
      setCancelling(false);
    }
  }

  function openEditAddress() {
    const a = order?.delivery_address_snapshot || {};
    setAddrForm({
      recipient_name: a.recipient_name || '',
      phone: a.phone || '',
      address_line1: a.address_line1 || '',
      address_line2: a.address_line2 || '',
      landmark: a.landmark || '',
      city: a.city || '',
      state: a.state || '',
      postal_code: a.postal_code || '',
    });
    setEditAddrOpen(true);
  }

  async function handleSaveAddress(e) {
    e.preventDefault();
    if (!order || savingAddr) return;
    setSavingAddr(true);
    setNotice({ type: '', text: '' });
    try {
      await api.patch(`/customer/orders/${order.id}/address`, addrForm);
      setEditAddrOpen(false);
      await fetchOrder();
      setNotice({ type: 'success', text: 'Delivery address updated.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not update delivery address.' });
    } finally {
      setSavingAddr(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-[75vh] bg-[#FAF8F1] px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-7xl space-y-5">
          <div className="h-10 w-64 animate-pulse rounded-xl bg-white" />
          <div className="h-24 animate-pulse rounded-2xl bg-white" />
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="h-80 animate-pulse rounded-2xl bg-white lg:col-span-3" />
            <div className="h-80 animate-pulse rounded-2xl bg-white lg:col-span-5" />
            <div className="h-80 animate-pulse rounded-2xl bg-white lg:col-span-4" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-[70vh] bg-[#FAF8F1] px-4 py-16 text-center">
        <div className="mx-auto max-w-md rounded-2xl border border-[#E7E6DA] bg-white p-8 shadow-xs">
          <AlertCircle className="mx-auto h-10 w-10 text-red-600" />
          <h1 className="font-serif-store mt-3 text-2xl text-[#193A22]">Order Not Found</h1>
          <p className="mt-1.5 text-sm text-[#6C7167]">{error}</p>
          <Link
            to="/account"
            className="mt-5 inline-flex items-center justify-center rounded-full bg-[#254C2B] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#193A22]"
          >
            Go to My Orders
          </Link>
        </div>
      </div>
    );
  }

  const banner = getStatusBannerMeta(order);
  const BannerIcon = banner.Icon;
  const paymentBadge = getPaymentBadgeMeta(order.payment_status);
  const canModifyPreShipment = PRE_SHIPMENT_STATUSES.has(order.order_status);
  const totalQty = (order.order_items || []).reduce((sum, i) => sum + Number(i.quantity || 0), 0);
  const addr = order.delivery_address_snapshot || {};
  const latestPr = (order.payment_records || [])[0];
  const estimatedDeliveryText =
    !['cancelled', 'rejected', 'delivered', 'awaiting_payment', 'pending'].includes(order.order_status)
      ? formatEstimatedDelivery(order)
      : null;

  return (
    <div className="min-h-[80vh] bg-[#FAF8F1] pt-6 pb-16 text-[#292D27]">
      <div className="mx-auto max-w-7xl space-y-4 px-4 sm:px-6">
        {/* Minimal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E6DA] pb-4">
          <div className="space-y-1.5">
            <Link
              to="/account"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#254C2B] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to My Orders
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-mono text-xl font-bold text-[#193A22] sm:text-2xl">
                {order.order_number}
              </h1>
              <button
                type="button"
                onClick={handleCopyOrderId}
                title="Copy Order ID"
                aria-label="Copy Order ID"
                className="inline-flex items-center gap-1 rounded-full border border-[#E7E6DA] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#254C2B] hover:bg-[#EEF2E5]"
              >
                {copied ? <Check className="h-3 w-3 text-[#6F963C]" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <span className="inline-flex rounded-full border border-[#6F963C]/30 bg-[#EEF2E5] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#193A22]">
                {order.shipment?.current_status || order.order_status.replace(/_/g, ' ')}
              </span>
              <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${paymentBadge.cls}`}>
                {paymentBadge.label}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#6C7167]">
            <span>
              Placed on:{' '}
              <strong className="font-medium text-[#292D27]">
                {formatDateTime(order.placed_at || order.created_at)}
              </strong>
            </span>
          </div>
        </div>

        {/* Inline Feedback Notice */}
        {notice.text && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium ${
              notice.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-[#6F963C]/40 bg-[#EEF2E5] text-[#193A22]'
            }`}
          >
            <span>{notice.text}</span>
            <button type="button" onClick={() => setNotice({ type: '', text: '' })}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Three-Column Desktop Layout */}
        <div className="grid items-start gap-5 lg:grid-cols-12">
          {/* Left Column: Vertical Order Tracking Timeline */}
          <div
            ref={trackingRef}
            className="rounded-2xl border border-[#E7E6DA] bg-white p-5 shadow-2xs lg:col-span-3"
          >
            <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-[#193A22]">
              <Truck className="h-4 w-4 text-[#6F963C]" />
              Order Tracking
            </h2>

            {order.shipment && (
              <div className="mb-5 space-y-2 rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6C7167]">Status</span>
                  <span className="rounded-full bg-[#EEF2E5] px-2.5 py-0.5 text-[11px] font-semibold text-[#193A22]">
                    {order.shipment.current_status}
                  </span>
                </div>
                {order.shipment.courier_name && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#6C7167]">Courier</span>
                    <span className="font-semibold text-[#193A22]">{order.shipment.courier_name}</span>
                  </div>
                )}
                {order.shipment.tracking_number && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#6C7167]">Tracking ID</span>
                    <span className="font-mono font-semibold text-[#292D27]">{order.shipment.tracking_number}</span>
                  </div>
                )}
                {order.shipment.estimated_delivery_date && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#6C7167]">Est. Delivery</span>
                    <span className="font-medium text-[#254C2B]">
                      {new Date(order.shipment.estimated_delivery_date).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                )}
                {order.shipment.tracking_url && (
                  <a
                    href={order.shipment.tracking_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#254C2B] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#193A22]"
                  >
                    Track Shipment <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}

            {Array.isArray(order.shipment_events) && order.shipment_events.length > 0 ? (
              <ol className="relative space-y-5">
                {order.shipment_events.map((ev, idx) => {
                  const isLast = idx === order.shipment_events.length - 1;
                  const isFailed = ev.status === 'Delivery Failed' || ev.status === 'Returned';
                  return (
                    <li key={ev.id} className="relative flex items-start gap-3">
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className="absolute top-6 left-[11px] h-[calc(100%-4px)] w-0.5 bg-[#6F963C]"
                        />
                      )}
                      <span
                        className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                          isFailed
                            ? 'border-red-600 bg-red-600 text-white'
                            : 'border-[#254C2B] bg-[#254C2B] text-white'
                        }`}
                      >
                        {isFailed ? <X className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0 pt-0.5">
                        <p className={`text-xs font-semibold ${isFailed ? 'text-red-700' : 'text-[#254C2B]'}`}>
                          {ev.status}
                        </p>
                        {ev.description && (
                          <p className="mt-0.5 text-[11px] text-[#292D27]">{ev.description}</p>
                        )}
                        <p className="mt-0.5 text-[11px] text-[#6C7167]">
                          {formatDateTime(ev.event_timestamp || ev.created_at)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <ol className="relative space-y-5">
              {timelineSteps.map((step, idx) => {
                const isLast = idx === timelineSteps.length - 1;
                return (
                  <li key={step.label} className="relative flex items-start gap-3">
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className={`absolute top-6 left-[11px] h-[calc(100%-4px)] w-0.5 ${
                          step.done ? 'bg-[#6F963C]' : 'bg-[#E7E6DA]'
                        }`}
                      />
                    )}
                    <span
                      className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                        step.danger
                          ? 'border-red-600 bg-red-600 text-white'
                          : step.done
                            ? 'border-[#254C2B] bg-[#254C2B] text-white'
                            : 'border-[#E7E6DA] bg-white'
                      }`}
                    >
                      {step.danger ? (
                        <X className="h-3.5 w-3.5" />
                      ) : step.done ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : null}
                    </span>

                    <div className="min-w-0 pt-0.5">
                      <p
                        className={`text-xs font-semibold ${
                          step.danger
                            ? 'text-red-700'
                            : step.done
                              ? 'text-[#254C2B]'
                              : 'text-[#6C7167]'
                        }`}
                      >
                        {step.label}
                      </p>
                      {step.time && (
                        <p className="mt-0.5 text-[11px] text-[#6C7167]">
                          {step.time}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
              </ol>
            )}
          </div>

          {/* Middle Column: Ordered Items + Delivery Address */}
          <div className="space-y-5 lg:col-span-5">
            {/* Ordered Items Card */}
            <div className="rounded-2xl border border-[#E7E6DA] bg-white p-5 shadow-2xs">
              <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-[#193A22]">
                <Package className="h-4 w-4 text-[#6F963C]" />
                Ordered Items ({order.order_items?.length || 0})
              </h2>

              <div className="divide-y divide-[#E7E6DA]">
                {(order.order_items || []).map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] p-1">
                        {item.product_image_url ? (
                          <img
                            src={item.product_image_url}
                            alt={item.product_name_snapshot}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <Package className="h-6 w-6 text-[#6C7167]/50" />
                        )}
                      </div>
                      <div className="min-w-0">
                        {item.product_slug ? (
                          <Link
                            to={`/product/${item.product_slug}`}
                            className="line-clamp-1 text-sm font-semibold text-[#193A22] hover:text-[#254C2B] hover:underline"
                          >
                            {item.product_name_snapshot}
                          </Link>
                        ) : (
                          <p className="line-clamp-1 text-sm font-semibold text-[#193A22]">
                            {item.product_name_snapshot}
                          </p>
                        )}
                        <p className="mt-0.5 text-xs font-medium text-[#6F963C]">
                          {item.variant_label_snapshot}
                        </p>
                        <p className="mt-0.5 text-xs text-[#6C7167]">
                          Qty: {item.quantity}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right tabular-nums">
                      <p className="text-sm font-bold text-[#193A22]">
                        {formatCurrency(item.line_total)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#6C7167]">
                        ({formatCurrency(item.unit_price_snapshot)} × {item.quantity})
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Delivery Address Card */}
            <div className="rounded-2xl border border-[#E7E6DA] bg-[#EEF2E5]/60 p-5 shadow-2xs">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#193A22]">
                  <MapPin className="h-4 w-4 text-[#6F963C]" />
                  Delivery Address
                </h2>
                {canModifyPreShipment && (
                  <button
                    type="button"
                    onClick={openEditAddress}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#254C2B] hover:underline"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                )}
              </div>

              <div className="space-y-1 text-xs leading-relaxed text-[#292D27] sm:text-sm">
                <p className="font-bold text-[#193A22]">
                  {addr.recipient_name || order.customer_snapshot?.full_name || '—'}
                </p>
                <p className="text-[#6C7167]">
                  {addr.address_line1 || '—'}
                  {addr.address_line2 ? `, ${addr.address_line2}` : ''}
                  {addr.landmark ? ` (${addr.landmark})` : ''}
                </p>
                <p className="text-[#6C7167]">
                  {addr.city || '—'}, {addr.state || '—'} {addr.postal_code || ''}
                </p>
                <p className="font-medium text-[#292D27]">
                  {addr.phone || order.customer_snapshot?.phone || '—'}
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Price Details + Action Buttons */}
          <div className="space-y-5 lg:col-span-4">
            <div className="rounded-2xl border border-[#E7E6DA] bg-white p-5 shadow-2xs">
              <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-[#193A22]">
                <Receipt className="h-4 w-4 text-[#6F963C]" />
                Price Details
              </h2>

              <div className="space-y-2.5 text-xs sm:text-sm tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#6C7167]">
                    Subtotal ({totalQty} {totalQty === 1 ? 'item' : 'items'})
                  </span>
                  <span className="font-medium text-[#292D27]">{formatCurrency(order.subtotal_amount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6C7167]">Discount</span>
                  <span className="font-medium text-[#6F963C]">
                    - {formatCurrency(order.discount_amount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6C7167]">Tax</span>
                  <span className="font-medium text-[#292D27]">{formatCurrency(order.tax_amount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6C7167]">Delivery Charge</span>
                  <span className="font-medium text-[#292D27]">{formatCurrency(order.delivery_charge)}</span>
                </div>

                <div className="flex items-center justify-between border-t border-dashed border-[#E7E6DA] pt-3 text-base font-bold">
                  <span className="text-[#193A22]">Grand Total</span>
                  <span className="text-[#254C2B]">
                    {formatCurrency(order.grand_total)}
                  </span>
                </div>

                {latestPr?.gateway_payment_id && (
                  <div className="border-t border-[#E7E6DA] pt-2.5 text-[11px] text-[#6C7167]">
                    Razorpay Payment ID:{' '}
                    <span className="font-mono font-medium text-[#292D27]">
                      {latestPr.gateway_payment_id}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 rounded-2xl border border-[#E7E6DA] bg-white p-4 shadow-2xs">
              {(order.payment_status === 'paid' ||
                order.payment_status === 'refunded' ||
                order.payment_status === 'partially_refunded' ||
                order.invoice_number) && (
                <button
                  type="button"
                  disabled={loadingInvoice}
                  onClick={async () => {
                    setLoadingInvoice(true);
                    try {
                      await api.download(
                        `/customer/orders/${order.id}/invoice/pdf`,
                        `FRESHORA-Invoice-${order.order_number}.pdf`
                      );
                    } catch (err) {
                      setNotice({ type: 'error', text: err.message || 'Failed to download invoice PDF.' });
                    } finally {
                      setLoadingInvoice(false);
                    }
                  }}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-[#254C2B] bg-white text-xs font-semibold text-[#254C2B] transition-colors hover:bg-[#EEF2E5] disabled:opacity-60"
                >
                  <Receipt className="h-4 w-4" />
                  {loadingInvoice ? 'Preparing PDF...' : 'Download Invoice'}
                </button>
              )}

              <button
                type="button"
                onClick={handleRepeatOrder}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#254C2B] text-xs font-semibold text-white transition-colors hover:bg-[#193A22]"
              >
                <RotateCcw className="h-4 w-4" />
                Repeat Order
              </button>

              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-[#254C2B]/25 bg-[#FAF8F1] text-xs font-semibold text-[#254C2B] transition-colors hover:bg-[#EEF2E5]"
              >
                <HelpCircle className="h-4 w-4 text-[#6F963C]" />
                Need Help?
              </button>

              {canModifyPreShipment && (
                <button
                  type="button"
                  onClick={() => setCancelOpen(true)}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-red-200 bg-white text-xs font-semibold text-red-700 transition-colors hover:bg-red-50"
                >
                  <XCircle className="h-4 w-4" />
                  Cancel Order
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Cancel Order Confirmation Dialog */}
      {cancelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-[#E7E6DA] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif-store text-xl text-[#193A22]">Cancel This Order?</h3>
              <button type="button" onClick={() => !cancelling && setCancelOpen(false)} aria-label="Close">
                <X className="h-5 w-5 text-[#6C7167]" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#6C7167] sm:text-sm">
              Are you sure you want to cancel order <strong className="font-mono text-[#292D27]">{order.order_number}</strong>?
              {order.payment_status === 'paid'
                ? ' A Razorpay refund will be initiated to your original payment method.'
                : ''}
            </p>
            <form onSubmit={handleConfirmCancel} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#292D27]">
                  Reason (optional)
                </label>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g., Ordered by mistake or need to change items"
                  className="h-9 w-full rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] px-3 text-xs text-[#292D27] focus:border-[#254C2B] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => setCancelOpen(false)}
                  className="h-9 rounded-full border border-[#E7E6DA] px-4 text-xs font-semibold text-[#292D27] hover:bg-[#EEF2E5]"
                >
                  Keep Order
                </button>
                <button
                  type="submit"
                  disabled={cancelling}
                  className="h-9 rounded-full bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Delivery Address Modal (Pre-shipment only) */}
      {editAddrOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl border border-[#E7E6DA] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif-store text-xl text-[#193A22]">Edit Delivery Address</h3>
              <button type="button" onClick={() => !savingAddr && setEditAddrOpen(false)} aria-label="Close">
                <X className="h-5 w-5 text-[#6C7167]" />
              </button>
            </div>
            <form onSubmit={handleSaveAddress} className="mt-4 space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  placeholder="Full Name"
                  value={addrForm.recipient_name}
                  onChange={(e) => setAddrForm((p) => ({ ...p, recipient_name: e.target.value }))}
                  className="h-9 rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] px-3 focus:border-[#254C2B] focus:outline-none"
                />
                <input
                  required
                  placeholder="Phone Number"
                  value={addrForm.phone}
                  onChange={(e) => setAddrForm((p) => ({ ...p, phone: e.target.value }))}
                  className="h-9 rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] px-3 focus:border-[#254C2B] focus:outline-none"
                />
              </div>
              <input
                required
                placeholder="House / Flat / Building"
                value={addrForm.address_line1}
                onChange={(e) => setAddrForm((p) => ({ ...p, address_line1: e.target.value }))}
                className="h-9 w-full rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] px-3 focus:border-[#254C2B] focus:outline-none"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  placeholder="Street / Area (optional)"
                  value={addrForm.address_line2}
                  onChange={(e) => setAddrForm((p) => ({ ...p, address_line2: e.target.value }))}
                  className="h-9 rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] px-3 focus:border-[#254C2B] focus:outline-none"
                />
                <input
                  placeholder="Landmark (optional)"
                  value={addrForm.landmark}
                  onChange={(e) => setAddrForm((p) => ({ ...p, landmark: e.target.value }))}
                  className="h-9 rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] px-3 focus:border-[#254C2B] focus:outline-none"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  required
                  placeholder="City"
                  value={addrForm.city}
                  onChange={(e) => setAddrForm((p) => ({ ...p, city: e.target.value }))}
                  className="h-9 rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] px-3 focus:border-[#254C2B] focus:outline-none"
                />
                <input
                  required
                  placeholder="State"
                  value={addrForm.state}
                  onChange={(e) => setAddrForm((p) => ({ ...p, state: e.target.value }))}
                  className="h-9 rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] px-3 focus:border-[#254C2B] focus:outline-none"
                />
                <input
                  required
                  placeholder="PIN Code"
                  value={addrForm.postal_code}
                  onChange={(e) => setAddrForm((p) => ({ ...p, postal_code: e.target.value }))}
                  className="h-9 rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] px-3 focus:border-[#254C2B] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={savingAddr}
                  onClick={() => setEditAddrOpen(false)}
                  className="h-9 rounded-full border border-[#E7E6DA] px-4 font-semibold text-[#292D27] hover:bg-[#EEF2E5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAddr}
                  className="h-9 rounded-full bg-[#254C2B] px-5 font-semibold text-white hover:bg-[#193A22] disabled:opacity-60"
                >
                  {savingAddr ? 'Saving...' : 'Save Address'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {invoice && (
        <InvoiceModal
          invoice={invoice}
          onClose={() => setInvoice(null)}
          onDownloadPdf={() =>
            api.download(
              `/customer/orders/${order.id}/invoice/pdf`,
              `FRESHORA-Invoice-${order.order_number}.pdf`
            )
          }
        />
      )}
    </div>
  );
}
