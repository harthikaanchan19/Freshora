import { useEffect, useState } from 'react';
import { CreditCard, FileText, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { api } from '../lib/api';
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
} from '../components/UI';
import InvoiceModal from '../components/InvoiceModal';
import DeleteAllButton from '../components/DeleteAllButton';

function formatMoney(v) {
  return `₹${Number(v || 0).toFixed(2)}`;
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function PaymentsPage() {
  const [tab, setTab] = useState('transactions');
  const [payments, setPayments] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [webhooks, setWebhooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [refundTarget, setRefundTarget] = useState(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refunding, setRefunding] = useState(false);
  const [refundMsg, setRefundMsg] = useState('');

  const [activeInvoice, setActiveInvoice] = useState(null);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter !== 'all') qs.set('status', statusFilter);

      const [payRes, refRes, whRes] = await Promise.all([
        api.get(`/payments?${qs.toString()}`),
        api.get('/payments/refunds'),
        api.get('/payments/webhooks'),
      ]);
      setPayments(payRes.payments || []);
      setRefunds(refRes.refunds || []);
      setWebhooks(whRes.events || []);
    } catch (err) {
      setError(err.message || 'Failed to load payment records');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  async function handleViewInvoice(orderId) {
    setError('');
    try {
      const res = await api.get(`/orders/${orderId}/invoice`);
      setActiveInvoice(res.invoice);
    } catch (err) {
      setError(err.message || 'Failed to load invoice');
    }
  }

  async function handleRefundSubmit(e) {
    e.preventDefault();
    if (!refundTarget) return;
    setRefunding(true);
    setError('');
    setRefundMsg('');
    try {
      const res = await api.post(`/payments/orders/${refundTarget.order_id}/refund`, {
        amount: refundAmount ? Number(refundAmount) : undefined,
        reason: refundReason.trim() || 'Admin initiated refund',
      });
      setRefundMsg(
        `Refund ${res.refund?.razorpay_refund_id || ''} initiated (${formatMoney(res.refund?.amount)}).`
      );
      setRefundTarget(null);
      setRefundAmount('');
      setRefundReason('');
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to process refund');
    } finally {
      setRefunding(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments, Refunds & Webhooks"
        subtitle="Inspect Razorpay transactions, initiate verified refunds, and monitor webhook processing."
        actions={
          <>
            <Button variant="secondary" onClick={loadData}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <DeleteAllButton
              sectionName="Payments & Refunds"
              endpoint="/payments"
              onSuccess={async (count) => {
                setRefundMsg(`Deleted ${count} payment, refund, and webhook record(s).`);
                await loadData();
              }}
              onError={setError}
            />
          </>
        }
      />

      {error && <InlineAlert type="error" message={error} />}
      {refundMsg && <InlineAlert type="success" message={refundMsg} />}

      <div className="flex flex-wrap gap-2 border-b border-soft-border pb-3">
        {[
          { id: 'transactions', label: `Transactions (${payments.length})` },
          { id: 'refunds', label: `Refunds (${refunds.length})` },
          { id: 'webhooks', label: `Webhook Logs (${webhooks.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === t.id
                ? 'bg-forest-green text-white'
                : 'bg-soft-white text-charcoal hover:bg-pale-sage/50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : tab === 'transactions' ? (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadData();
              }}
              className="flex flex-1 items-center gap-2"
            >
              <Input
                placeholder="Search by Order #, Customer, Razorpay Order ID or Payment ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Button type="submit" variant="secondary">
                <Search className="h-4 w-4" />
                Search
              </Button>
            </form>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 rounded-lg border border-soft-border bg-soft-white px-3 text-sm text-charcoal"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
              <option value="failed">Failed</option>
              <option value="refund_pending">Refund Pending</option>
              <option value="partially_refunded">Partially Refunded</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>

          {payments.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="No transactions found"
              description="Transactions will appear here once customers initiate checkout."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-soft-border text-muted-text">
                  <tr>
                    <th className="px-3 py-2.5">Order</th>
                    <th className="px-3 py-2.5">Customer</th>
                    <th className="px-3 py-2.5">Razorpay IDs</th>
                    <th className="px-3 py-2.5">Method</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-soft-border">
                  {payments.map((p) => {
                    const ord = p.orders || {};
                    const cust = ord.customer_snapshot || {};
                    const canRefund =
                      p.gateway_payment_id &&
                      ['paid', 'partially_refunded', 'refund_pending'].includes(p.status);
                    return (
                      <tr key={p.id}>
                        <td className="px-3 py-2.5 font-mono font-semibold text-forest-green">
                          {ord.order_number || p.order_id}
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-medium text-heading-ink">{cust.full_name || '—'}</p>
                          <p className="text-[11px] text-muted-text">{cust.email || ''}</p>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px]">
                          <div>Order: {p.gateway_order_id || '—'}</div>
                          <div className="text-muted-text">Pay: {p.gateway_payment_id || '—'}</div>
                        </td>
                        <td className="px-3 py-2.5 uppercase">{p.method || '—'}</td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                          {formatMoney(p.amount)}
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status={p.status} />
                        </td>
                        <td className="px-3 py-2.5 text-muted-text">{formatDate(p.recorded_at || p.created_at)}</td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleViewInvoice(p.order_id)}
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Invoice
                            </Button>
                            {canRefund && (
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => {
                                  setRefundTarget(p);
                                  setRefundAmount(String(p.amount));
                                  setRefundReason('');
                                }}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Refund
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : tab === 'refunds' ? (
        <Card>
          {refunds.length === 0 ? (
            <EmptyState
              icon={RotateCcw}
              title="No refunds recorded"
              description="Initiated full and partial Razorpay refunds will appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-soft-border text-muted-text">
                  <tr>
                    <th className="px-3 py-2.5">Order</th>
                    <th className="px-3 py-2.5">Razorpay Refund ID</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Reason</th>
                    <th className="px-3 py-2.5">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-soft-border">
                  {refunds.map((r) => (
                    <tr key={r.id}>
                      <td className="px-3 py-2.5 font-mono font-semibold text-forest-green">
                        {r.orders?.order_number || r.order_id}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">{r.razorpay_refund_id || '—'}</td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                        {formatMoney(r.amount)}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="px-3 py-2.5 text-muted-text">{r.reason || '—'}</td>
                      <td className="px-3 py-2.5 text-muted-text">{formatDate(r.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <Card>
          {webhooks.length === 0 ? (
            <EmptyState
              icon={RefreshCw}
              title="No webhook events yet"
              description="Incoming Razorpay webhook deliveries will be logged here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-soft-border text-muted-text">
                  <tr>
                    <th className="px-3 py-2.5">Event ID</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5">Order / Payment</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Received</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-soft-border">
                  {webhooks.map((w) => (
                    <tr key={w.id}>
                      <td className="px-3 py-2.5 font-mono text-[11px]">{w.event_id}</td>
                      <td className="px-3 py-2.5 font-medium">{w.event_type}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-muted-text">
                        {w.razorpay_order_id || '—'} / {w.razorpay_payment_id || '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={w.status} />
                      </td>
                      <td className="px-3 py-2.5 text-muted-text">{formatDate(w.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {refundTarget && (
        <Modal
          open={Boolean(refundTarget)}
          onClose={() => setRefundTarget(null)}
          title={`Initiate Refund — ${refundTarget.orders?.order_number || ''}`}
        >
          <form onSubmit={handleRefundSubmit} className="space-y-4">
            <Input
              label="Refund Amount (INR)"
              type="number"
              step="0.01"
              min="0.01"
              max={refundTarget.amount}
              required
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
            />
            <Input
              label="Reason"
              placeholder="e.g., Customer cancelled perishable order prior to dispatch"
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setRefundTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" loading={refunding}>
                Confirm Razorpay Refund
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {activeInvoice && (
        <InvoiceModal
          invoice={activeInvoice}
          onClose={() => setActiveInvoice(null)}
          onDownloadPdf={() =>
            api.download(
              `/orders/${activeInvoice.order_id}/invoice/pdf`,
              `FRESHORA-Invoice-${activeInvoice.order_number || activeInvoice.order_id}.pdf`
            )
          }
        />
      )}
    </div>
  );
}
