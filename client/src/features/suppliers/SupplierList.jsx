import { ChevronLeft, ChevronRight, Eye, Pencil, Power, Trash2 } from 'lucide-react';
import { Button, Card, StatusBadge } from '../../components/UI';
import { getSupplierTypeLabel } from './supplierConstants';

export default function SupplierList({
  suppliers,
  page,
  total,
  limit,
  onPageChange,
  onView,
  onEdit,
  onToggleStatus,
  onDelete,
}) {
  const totalPages = Math.max(1, Math.ceil((total || 0) / limit));

  return (
    <Card className="overflow-hidden p-0">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-soft-border bg-pale-sage/60 text-xs uppercase text-muted-text">
            <tr>
              <th className="px-4 py-3">Supplier Name</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-soft-border">
            {suppliers.map((s) => (
              <tr key={s.id} className="hover:bg-warm-cream/60">
                <td className="px-4 py-3">
                  <div className="font-medium text-charcoal">{s.name}</div>
                  {s.gstin && <div className="font-mono text-[11px] text-muted-text">GSTIN: {s.gstin}</div>}
                </td>
                <td className="px-4 py-3 text-xs text-muted-text">{getSupplierTypeLabel(s.supplier_type)}</td>
                <td className="px-4 py-3 text-xs text-muted-text">
                  <div className="text-charcoal">{s.contact_person || '—'}</div>
                  <div>{s.phone || s.email || '—'}</div>
                </td>
                <td className="px-4 py-3 text-xs text-muted-text">
                  {[s.city, s.state].filter(Boolean).join(', ') || '—'}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={s.is_active ? 'active' : 'inactive'} />
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    <Button variant="ghost" size="sm" title="View Details" onClick={() => onView(s)}>
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="sm" title="Edit Supplier" onClick={() => onEdit(s)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      title={s.is_active ? 'Deactivate Supplier' : 'Activate Supplier'}
                      onClick={() => onToggleStatus(s)}
                    >
                      <Power className={`h-3.5 w-3.5 ${s.is_active ? 'text-amber-600 dark:text-amber-400' : 'text-leaf-green'}`} />
                    </Button>
                    <Button variant="ghost" size="sm" title="Delete Supplier" onClick={() => onDelete(s)}>
                      <Trash2 className="h-3.5 w-3.5 text-red-700" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-soft-border bg-warm-cream/40 px-4 py-3 text-xs text-muted-text">
        <span>
          Showing {suppliers.length} of {total} suppliers (Page {page} of {totalPages})
        </span>
        <div className="flex items-center gap-1">
          <Button
            variant="secondary"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
