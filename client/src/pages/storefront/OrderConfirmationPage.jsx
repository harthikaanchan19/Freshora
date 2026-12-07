import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  LayoutDashboard,
  Package,
  Truck,
  X,
} from 'lucide-react';
import { api } from '../../lib/api';

function formatCurrency(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getPaymentPresentation(paymentStatus) {
  switch (paymentStatus) {
    case 'paid':
      return {
        heading: 'Your Order Is Confirmed!',
        subtitle: 'Thank you for choosing FRESHORA. Fresh goodness is on its way!',
        badge: 'Payment Successful',
        badgeCls: 'border-[#6F963C]/35 bg-[#EEF2E5] text-[#254C2B]',
        iconBg: 'bg-[#EEF2E5] text-[#254C2B]',
        Icon: CheckCircle2,
        animate: true,
      };
    case 'failed':
    case 'cancelled':
      return {
        heading: paymentStatus === 'cancelled' ? 'Payment Cancelled' : 'Payment Failed',
        subtitle: 'We could not confirm payment for this order. No successful capture was recorded.',
        badge: paymentStatus === 'cancelled' ? 'Payment Cancelled' : 'Payment Failed',
        badgeCls: 'border-red-200 bg-red-50 text-red-700',
        iconBg: 'bg-red-50 text-red-600',
        Icon: AlertCircle,
        animate: false,
      };
    default:
      return {
        heading: 'Order Received — Payment Pending',
        subtitle: 'We are awaiting payment confirmation for your FRESHORA order.',
        badge: paymentStatus === 'authorized' ? 'Payment Processing' : 'Payment Pending',
        badgeCls: 'border-amber-200 bg-amber-50 text-amber-800',
        iconBg: 'bg-amber-50 text-amber-700',
        Icon: Clock,
        animate: false,
      };
  }
}

export default function OrderConfirmationPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .get(`/customer/orders/${id}`)
      .then((res) => {
        if (!active) return;
        setOrder(res.order || null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load order details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#FAF8F1] px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-[#E7E6DA] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto h-12 w-12 animate-pulse rounded-full bg-[#EEF2E5]" />
          <div className="mx-auto mt-4 h-6 w-48 animate-pulse rounded-lg bg-[#EEF2E5]" />
          <div className="mx-auto mt-2 h-4 w-64 animate-pulse rounded-lg bg-[#FAF8F1]" />
          <p className="mt-5 text-xs text-[#6C7167]">Verifying your order details...</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#FAF8F1] px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-[#E7E6DA] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-serif-store text-2xl text-[#193A22]">Order Not Available</h1>
          <p className="mt-2 text-xs leading-relaxed text-[#6C7167]">
            {error || 'We could not find this order under your account.'}
          </p>
          <div className="mt-6 flex justify-center">
            <Link
              to="/account"
              className="inline-flex items-center gap-2 rounded-full bg-[#254C2B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#193A22]"
            >
              <LayoutDashboard className="h-4 w-4" />
              Back to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const meta = getPaymentPresentation(order.payment_status);
  const StatusIcon = meta.Icon;
  const items = order.order_items || [];
  const firstItem = items[0] || null;
  const totalQty = items.reduce((sum, i) => sum + Number(i.quantity || 0), 0);
  const latestPr = (order.payment_records || [])[0] || null;
  const addr = order.delivery_address_snapshot || {};
  const estDelivery =
    order.shipment?.estimated_delivery_date || order.estimated_delivery_end || order.estimated_delivery_start || null;

  return (
    <div className="flex min-h-[78vh] items-center justify-center overflow-x-hidden bg-[#FAF8F1] px-4 py-10 sm:py-14">
      <div className="w-full max-w-lg [perspective:1200px]">
        <div
          className={`relative grid w-full transition-transform duration-500 ease-out [transform-style:preserve-3d] motion-reduce:transition-none ${
            flipped ? '[transform:rotateY(180deg)]' : ''
          }`}
        >
          {/* FRONT FACE */}
          <div
            aria-hidden={flipped}
            className="col-start-1 row-start-1 rounded-3xl border border-[#E7E6DA] bg-white p-6 shadow-md [backface-visibility:hidden] sm:p-8"
          >
            {/* Status Header */}
            <div className="text-center">
              <div
                className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${meta.iconBg} ${
                  meta.animate ? 'animate-bounce motion-reduce:animate-none' : ''
                }`}
                style={meta.animate ? { animationIterationCount: 1, animationDuration: '700ms' } : undefined}
              >
                <StatusIcon className="h-7 w-7" />
              </div>

              <span
                className={`mt-4 inline-flex rounded-full border px-3 py-1 text-[11px] font-semibold ${meta.badgeCls}`}
              >
                {meta.badge}
              </span>

              <h1 className="mt-3 font-serif-store text-2xl text-[#193A22] sm:text-3xl">
                {meta.heading}
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-[#6C7167] sm:text-sm">
                {meta.subtitle}
              </p>
            </div>

            {/* Order ID & Date */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] px-4 py-3 text-xs">
              <div>
                <span className="text-[#6C7167]">Order ID</span>
                <p className="font-mono font-bold text-[#193A22]">{order.order_number}</p>
              </div>
              <div className="text-right">
                <span className="text-[#6C7167]">Order Date</span>
                <p className="font-medium text-[#292D27]">{formatDate(order.placed_at || order.created_at)}</p>
              </div>
            </div>

            {/* Compact Order Summary */}
            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#E7E6DA] bg-white p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] p-1">
                  {firstItem?.product_image_url ? (
                    <img
                      src={firstItem.product_image_url}
                      alt={firstItem.product_name_snapshot}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <Package className="h-5 w-5 text-[#6C7167]/60" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#193A22]">
                    {firstItem?.product_name_snapshot || 'FRESHORA Order'}
                    {items.length > 1 ? ` + ${items.length - 1} more` : ''}
                  </p>
                  <p className="mt-0.5 text-xs text-[#6C7167]">
                    Qty: {totalQty} {latestPr?.method ? `• Paid via ${latestPr.method.toUpperCase()}` : ''}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right tabular-nums">
                <p className="text-[11px] text-[#6C7167]">Total Paid</p>
                <p className="text-base font-bold text-[#254C2B]">{formatCurrency(order.grand_total)}</p>
              </div>
            </div>

            {/* Two Main Action Buttons */}
            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                title="View live shipment status and timeline"
                onClick={() => navigate(`/account/orders/${order.id}`)}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#254C2B] px-5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#193A22]"
              >
                <Truck className="h-4 w-4" />
                Track Your Order
              </button>

              <button
                type="button"
                title="Return to your customer account dashboard"
                onClick={() => navigate('/account')}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#254C2B]/25 bg-[#FAF8F1] px-5 text-xs font-semibold text-[#254C2B] transition-colors hover:bg-[#EEF2E5]"
              >
                <LayoutDashboard className="h-4 w-4" />
                Back to Dashboard
              </button>
            </div>

            {/* Subtle Flip Trigger */}
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6C7167] transition-colors hover:text-[#254C2B]"
              >
                <Info className="h-3.5 w-3.5" />
                View delivery &amp; payment reference
              </button>
            </div>
          </div>

          {/* BACK FACE */}
          <div
            aria-hidden={!flipped}
            className="col-start-1 row-start-1 flex flex-col justify-between rounded-3xl border border-[#E7E6DA] bg-white p-6 shadow-md [backface-visibility:hidden] [transform:rotateY(180deg)] sm:p-8"
          >
            <div>
              <div className="flex items-center justify-between border-b border-[#E7E6DA] pb-3.5">
                <div>
                  <h2 className="font-serif-store text-xl text-[#193A22]">Order Details</h2>
                  <p className="font-mono text-xs text-[#6C7167]">{order.order_number}</p>
                </div>
                <button
                  type="button"
                  title="Return to confirmation summary"
                  onClick={() => setFlipped(false)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E7E6DA] bg-[#FAF8F1] px-3 py-1 text-xs font-medium text-[#254C2B] hover:bg-[#EEF2E5]"
                >
                  <X className="h-3.5 w-3.5" />
                  Close
                </button>
              </div>

              <div className="mt-4 space-y-3.5 text-xs">
                <div className="rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6C7167]">
                    Delivery Address
                  </p>
                  <p className="mt-1 font-semibold text-[#193A22]">
                    {addr.recipient_name || order.customer_snapshot?.full_name || '—'}
                  </p>
                  <p className="mt-0.5 text-[#6C7167]">
                    {[addr.address_line1, addr.address_line2, addr.landmark].filter(Boolean).join(', ') || '—'}
                  </p>
                  <p className="text-[#6C7167]">
                    {[addr.city, addr.state, addr.postal_code].filter(Boolean).join(', ') || '—'}
                  </p>
                  {(addr.phone || order.customer_snapshot?.phone) && (
                    <p className="mt-0.5 font-medium text-[#292D27]">
                      Phone: {addr.phone || order.customer_snapshot?.phone}
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-[#E7E6DA] bg-[#EEF2E5]/45 p-3.5 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6C7167]">
                    Payment Reference
                  </p>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6C7167]">Payment Status</span>
                    <span className="font-semibold uppercase text-[#193A22]">{order.payment_status}</span>
                  </div>
                  {latestPr?.gateway_payment_id && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6C7167]">Razorpay Payment ID</span>
                      <span className="font-mono font-medium text-[#292D27]">{latestPr.gateway_payment_id}</span>
                    </div>
                  )}
                  {latestPr?.gateway_order_id && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6C7167]">Gateway Order ID</span>
                      <span className="font-mono font-medium text-[#292D27]">{latestPr.gateway_order_id}</span>
                    </div>
                  )}
                </div>

                {estDelivery && (
                  <div className="flex items-center justify-between rounded-2xl border border-[#E7E6DA] bg-white px-3.5 py-2.5">
                    <span className="text-[#6C7167]">Estimated Delivery</span>
                    <span className="font-semibold text-[#254C2B]">
                      {new Date(estDelivery).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setFlipped(false)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#254C2B]/25 bg-white px-4 py-1.5 text-xs font-semibold text-[#254C2B] hover:bg-[#EEF2E5]"
              >
                <X className="h-3.5 w-3.5" />
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
