import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Package } from 'lucide-react';
import { api } from '../../lib/api';

export default function CustomerOrderDetailPage({ isConfirmation = false }) {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/customer/orders/${id}`)
      .then((res) => setOrder(res.order))
      .catch((err) => setError(err.message || 'Order not found'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14">
        <div className="h-64 animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="font-serif-store text-2xl text-[#193A22]">Order Not Found</h1>
        <p className="mt-2 text-sm text-[#6C7167]">{error}</p>
        <Link to="/account" className="mt-5 inline-block rounded-full bg-[#254C2B] px-6 py-2.5 text-xs font-semibold text-white">
          Go to My Account
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      {isConfirmation && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#6F963C]/40 bg-[#EEF2E5] p-5">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#254C2B]" />
          <div>
            <h1 className="font-serif-store text-2xl text-[#193A22]">Order Placed!</h1>
            <p className="mt-1 text-sm text-[#292D27]">
              Order <strong>{order.order_number}</strong> has been recorded with status{' '}
              <strong className="capitalize">{order.payment_status}</strong> payment.
            </p>
          </div>
        </div>
      )}

      {!isConfirmation && (
        <div className="flex items-center justify-between">
          <h1 className="font-serif-store text-3xl text-[#193A22]">Order {order.order_number}</h1>
          <Link to="/account" className="text-xs font-semibold text-[#254C2B] hover:underline">
            ← Back to Orders
          </Link>
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#E7E6DA] bg-white p-5 text-sm">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6C7167]">Delivery Address</h2>
          <p className="mt-2 font-semibold">{order.delivery_address_snapshot?.recipient_name}</p>
          <p className="text-[#6C7167]">{order.delivery_address_snapshot?.address_line1}</p>
          <p className="text-[#6C7167]">
            {order.delivery_address_snapshot?.city}, {order.delivery_address_snapshot?.state}{' '}
            {order.delivery_address_snapshot?.postal_code}
          </p>
          <p className="text-[#6C7167]">{order.delivery_address_snapshot?.phone}</p>
        </div>

        <div className="rounded-2xl border border-[#E7E6DA] bg-white p-5 text-sm tabular-nums">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6C7167]">Price Summary</h2>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between"><span>Subtotal</span><span>₹{Number(order.subtotal_amount).toFixed(2)}</span></div>
            <div className="flex justify-between"><span>Discount</span><span>-₹{Number(order.discount_amount).toFixed(2)}</span></div>
            <div className="flex justify-between"><span>Tax</span><span>₹{Number(order.tax_amount).toFixed(2)}</span></div>
            <div className="flex justify-between"><span>Delivery</span><span>₹{Number(order.delivery_charge).toFixed(2)}</span></div>
            <div className="flex justify-between border-t border-[#E7E6DA] pt-1 font-semibold text-[#193A22]">
              <span>Grand Total</span><span>₹{Number(order.grand_total).toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Items */}
      <div className="rounded-2xl border border-[#E7E6DA] bg-white p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#193A22]">
          <Package className="h-4 w-4" />
          Ordered Items
        </h2>
        <div className="divide-y divide-[#E7E6DA] text-sm">
          {(order.order_items || []).map((item) => (
            <div key={item.id} className="flex justify-between py-2.5">
              <div>
                <p className="font-medium">{item.product_name_snapshot}</p>
                <p className="text-xs text-[#6C7167]">
                  {item.variant_label_snapshot} • Qty: {item.quantity}
                </p>
              </div>
              <span className="font-semibold tabular-nums">₹{Number(item.line_total).toFixed(2)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Status Timeline */}
      <div className="rounded-2xl border border-[#E7E6DA] bg-white p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#193A22]">
          <Clock className="h-4 w-4" />
          Order Tracking Timeline
        </h2>
        <div className="space-y-3">
          {(order.order_status_history || []).map((h) => (
            <div key={h.id} className="flex items-start justify-between border-l-2 border-[#254C2B] pl-3 text-xs">
              <div>
                <p className="font-semibold capitalize text-[#292D27]">{h.new_status.replace(/_/g, ' ')}</p>
                {h.note && <p className="text-[#6C7167]">{h.note}</p>}
              </div>
              <span className="text-[#6C7167]">{new Date(h.created_at).toLocaleString('en-IN')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
