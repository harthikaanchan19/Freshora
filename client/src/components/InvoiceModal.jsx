import { useState } from 'react';
import { Download, Printer, X } from 'lucide-react';

function formatMoney(v) {
  return `₹${Number(v || 0).toFixed(2)}`;
}

export default function InvoiceModal({ invoice, onClose, onDownloadPdf }) {
  const [downloading, setDownloading] = useState(false);
  const [downloadErr, setDownloadErr] = useState('');
  if (!invoice) return null;

  const seller = invoice.seller_snapshot || {};
  const customer = invoice.customer_snapshot || {};
  const address = invoice.delivery_address_snapshot || {};
  const items = Array.isArray(invoice.items_snapshot) ? invoice.items_snapshot : [];
  const isTaxInvoice = invoice.invoice_type === 'tax_invoice';
  const hasIgst = Number(invoice.igst_amount || 0) > 0;
  const hasCgstSgst = Number(invoice.cgst_amount || 0) > 0 || Number(invoice.sgst_amount || 0) > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E7E6DA] bg-white shadow-xl print:max-h-none print:overflow-visible print:border-0 print:shadow-none">
        {/* Toolbar (hidden on print) */}
        <div className="sticky top-0 flex items-center justify-between border-b border-[#E7E6DA] bg-white px-6 py-3.5 print:hidden">
          <h2 className="text-base font-semibold text-[#193A22]">
            {isTaxInvoice ? 'Tax Invoice' : 'Order Invoice / Bill of Supply'} — {invoice.invoice_number}
          </h2>
          <div className="flex items-center gap-2">
            {onDownloadPdf && (
              <button
                type="button"
                disabled={downloading}
                onClick={async () => {
                  setDownloadErr('');
                  setDownloading(true);
                  try {
                    await onDownloadPdf();
                  } catch (err) {
                    setDownloadErr(err.message || 'Failed to download PDF');
                  } finally {
                    setDownloading(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#254C2B] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#193A22] disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" />
                {downloading ? 'Downloading...' : 'Download PDF'}
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#254C2B] bg-white px-4 py-1.5 text-xs font-semibold text-[#254C2B] hover:bg-[#EEF2E5]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              className="rounded-lg p-1.5 text-[#6C7167] hover:bg-[#EEF2E5]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        {downloadErr && (
          <div className="mx-6 mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 print:hidden">
            {downloadErr}
          </div>
        )}

        {/* Printable Invoice Content */}
        <div className="space-y-6 p-6 text-xs text-[#292D27] sm:p-8 sm:text-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E7E6DA] pb-5">
            <div>
              <img src="/logo.png" alt="FRESHORA" className="h-10 w-auto object-contain" />
              <p className="mt-2 font-semibold text-[#193A22]">
                {seller.legal_name || seller.store_name || 'FRESHORA'}
              </p>
              {seller.address && <p className="mt-0.5 max-w-xs text-xs text-[#6C7167]">{seller.address}</p>}
              {seller.registered_state && (
                <p className="text-xs text-[#6C7167]">State: {seller.registered_state}</p>
              )}
              {isTaxInvoice && seller.gstin && (
                <p className="mt-0.5 font-mono text-xs text-[#292D27]">GSTIN: {seller.gstin}</p>
              )}
              {(seller.support_email || seller.support_phone) && (
                <p className="mt-0.5 text-xs text-[#6C7167]">
                  {[seller.support_email, seller.support_phone].filter(Boolean).join(' • ')}
                </p>
              )}
            </div>

            <div className="text-right">
              <p className="text-lg font-bold uppercase tracking-wide text-[#193A22]">
                {isTaxInvoice ? 'Tax Invoice' : 'Bill of Supply'}
              </p>
              <p className="mt-1 font-mono text-xs font-semibold text-[#254C2B]">
                {invoice.invoice_number}
              </p>
              <p className="mt-1 text-xs text-[#6C7167]">
                Issued: {new Date(invoice.issued_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
              </p>
              <p className="mt-0.5 text-xs text-[#6C7167]">
                Payment: <span className="font-semibold uppercase">{invoice.payment_status}</span>
                {invoice.payment_method ? ` (${invoice.payment_method})` : ''}
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6C7167]">Billed To</p>
              <p className="mt-1 font-semibold text-[#193A22]">{customer.full_name || address.recipient_name || 'Customer'}</p>
              {customer.email && <p className="text-xs text-[#6C7167]">{customer.email}</p>}
              {(customer.phone || address.phone) && (
                <p className="text-xs text-[#6C7167]">{customer.phone || address.phone}</p>
              )}
            </div>
            <div className="rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6C7167]">Delivery Address</p>
              <p className="mt-1 font-semibold text-[#193A22]">{address.recipient_name || customer.full_name}</p>
              <p className="text-xs text-[#6C7167]">
                {[address.address_line1, address.address_line2, address.landmark].filter(Boolean).join(', ')}
              </p>
              <p className="text-xs text-[#6C7167]">
                {[address.city, address.state, address.postal_code].filter(Boolean).join(', ')}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E7E6DA]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E7E6DA] bg-[#EEF2E5]/60 text-[#6C7167]">
                <tr>
                  <th className="px-3 py-2.5">Item</th>
                  <th className="px-3 py-2.5">HSN</th>
                  <th className="px-3 py-2.5 text-center">Qty</th>
                  <th className="px-3 py-2.5 text-right">Unit Price</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E6DA]">
                {items.map((it) => (
                  <tr key={it.id || it.variant_id}>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-[#193A22]">{it.product_name_snapshot}</p>
                      {it.variant_label_snapshot && (
                        <p className="text-[11px] text-[#6C7167]">{it.variant_label_snapshot}</p>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-[#6C7167]">
                      {it.hsn_code_snapshot || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-center tabular-nums">{it.quantity}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(it.unit_price_snapshot)}</td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{formatMoney(it.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="ml-auto max-w-xs space-y-1.5 text-xs tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#6C7167]">Subtotal</span>
              <span>{formatMoney(invoice.subtotal)}</span>
            </div>
            {Number(invoice.discount_amount || 0) > 0 && (
              <div className="flex justify-between text-[#254C2B]">
                <span>Discount</span>
                <span>-{formatMoney(invoice.discount_amount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#6C7167]">Taxable Value</span>
              <span>{formatMoney(invoice.taxable_value)}</span>
            </div>
            {hasCgstSgst && (
              <>
                <div className="flex justify-between">
                  <span className="text-[#6C7167]">CGST</span>
                  <span>{formatMoney(invoice.cgst_amount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6C7167]">SGST</span>
                  <span>{formatMoney(invoice.sgst_amount)}</span>
                </div>
              </>
            )}
            {hasIgst && (
              <div className="flex justify-between">
                <span className="text-[#6C7167]">IGST</span>
                <span>{formatMoney(invoice.igst_amount)}</span>
              </div>
            )}
            {!hasCgstSgst && !hasIgst && Number(invoice.tax_amount || 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-[#6C7167]">GST</span>
                <span>{formatMoney(invoice.tax_amount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#6C7167]">Delivery Charge</span>
              <span>{formatMoney(invoice.delivery_charge)}</span>
            </div>
            <div className="flex justify-between border-t border-[#E7E6DA] pt-2 text-sm font-bold text-[#193A22]">
              <span>Grand Total</span>
              <span>{formatMoney(invoice.grand_total)}</span>
            </div>
          </div>

          {invoice.notes && (
            <p className="border-t border-[#E7E6DA] pt-4 text-center text-[11px] text-[#6C7167]">
              {invoice.notes}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
