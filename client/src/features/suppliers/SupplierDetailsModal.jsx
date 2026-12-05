import { Building2, Mail, MapPin, Package, Phone, User } from 'lucide-react';
import { Button, LoadingSpinner, Modal, StatusBadge } from '../../components/UI';
import { getSupplierTypeLabel } from './supplierConstants';

export default function SupplierDetailsModal({ open, onClose, supplier, linkedProducts = [], loading }) {
  return (
    <Modal open={open} onClose={onClose} title="Supplier Details" maxWidth="max-w-2xl">
      {loading ? (
        <LoadingSpinner label="Loading supplier details..." />
      ) : !supplier ? null : (
        <div className="space-y-5 text-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-soft-border pb-4">
            <div>
              <h3 className="text-xl font-semibold text-heading-ink">{supplier.name}</h3>
              <p className="mt-1 text-xs font-medium text-leaf-green">
                {getSupplierTypeLabel(supplier.supplier_type)}
              </p>
            </div>
            <StatusBadge status={supplier.is_active ? 'active' : 'inactive'} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 rounded-lg border border-soft-border bg-warm-cream/60 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-text">Contact Information</p>
              <div className="flex items-center gap-2 text-charcoal">
                <User className="h-4 w-4 text-leaf-green" />
                <span>{supplier.contact_person || '—'}</span>
              </div>
              <div className="flex items-center gap-2 text-charcoal">
                <Phone className="h-4 w-4 text-leaf-green" />
                <span>{supplier.phone || '—'}</span>
              </div>
              <div className="flex items-center gap-2 text-charcoal">
                <Mail className="h-4 w-4 text-leaf-green" />
                <span>{supplier.email || '—'}</span>
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-soft-border bg-warm-cream/60 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-text">Address & Tax</p>
              <div className="flex items-start gap-2 text-charcoal">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-leaf-green" />
                <span>
                  {[supplier.address, supplier.city, supplier.state, supplier.postal_code].filter(Boolean).join(', ') || '—'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-charcoal">
                <Building2 className="h-4 w-4 text-leaf-green" />
                <span className="font-mono text-xs">GSTIN: {supplier.gstin || 'Not provided'}</span>
              </div>
            </div>
          </div>

          {supplier.notes && (
            <div className="rounded-lg border border-soft-border p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-text">Additional Notes</p>
              <p className="mt-1 whitespace-pre-wrap text-charcoal">{supplier.notes}</p>
            </div>
          )}

          <div className="rounded-lg border border-soft-border p-3.5">
            <div className="mb-2 flex items-center gap-2">
              <Package className="h-4 w-4 text-leaf-green" />
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-text">
                Linked Products ({linkedProducts.length})
              </p>
            </div>
            {linkedProducts.length === 0 ? (
              <p className="text-xs text-muted-text">No products currently use this supplier as their primary supplier.</p>
            ) : (
              <ul className="space-y-1 text-xs">
                {linkedProducts.map((p) => (
                  <li key={p.id} className="flex items-center justify-between py-1">
                    <span className="font-medium text-charcoal">{p.name}</span>
                    <StatusBadge status={p.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex justify-end">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
