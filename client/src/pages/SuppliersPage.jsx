import { useEffect, useState } from 'react';
import { Plus, Search, Warehouse } from 'lucide-react';
import { api } from '../lib/api';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  InlineAlert,
  LoadingSpinner,
  PageHeader,
  Select,
} from '../components/UI';
import { SUPPLIER_TYPE_OPTIONS } from '../features/suppliers/supplierConstants';
import SupplierFormModal from '../features/suppliers/SupplierFormModal';
import SupplierDetailsModal from '../features/suppliers/SupplierDetailsModal';
import SupplierList from '../features/suppliers/SupplierList';

const PAGE_SIZE = 10;

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Add/Edit modal
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  // Details modal
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsData, setDetailsData] = useState({ supplier: null, linkedProducts: [] });
  const [detailsLoading, setDetailsLoading] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function load(targetPage = page) {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      qs.set('page', String(targetPage));
      qs.set('limit', String(PAGE_SIZE));
      if (search.trim()) qs.set('search', search.trim());
      if (typeFilter) qs.set('supplier_type', typeFilter);
      if (statusFilter) qs.set('status', statusFilter);

      const res = await api.get(`/suppliers?${qs.toString()}`);
      setSuppliers(res.suppliers || []);
      setTotal(res.total ?? (res.suppliers || []).length);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(page);
  }, [page, typeFilter, statusFilter]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    setPage(1);
    load(1);
  }

  function openNew() {
    setEditing(null);
    setSuccessMsg('');
    setFormModalOpen(true);
  }

  function openEdit(supplier) {
    setEditing(supplier);
    setSuccessMsg('');
    setFormModalOpen(true);
  }

  async function openView(supplier) {
    setDetailsOpen(true);
    setDetailsLoading(true);
    try {
      const res = await api.get(`/suppliers/${supplier.id}`);
      setDetailsData({
        supplier: res.supplier,
        linkedProducts: res.linkedProducts || [],
      });
    } catch (err) {
      setError(err.message);
      setDetailsOpen(false);
    } finally {
      setDetailsLoading(false);
    }
  }

  async function handleSave(formData) {
    setSaving(true);
    setError('');
    setSuccessMsg('');
    try {
      if (editing) {
        await api.put(`/suppliers/${editing.id}`, formData);
        setSuccessMsg(`Supplier "${formData.name}" updated.`);
      } else {
        await api.post('/suppliers', formData);
        setSuccessMsg(`Supplier "${formData.name}" added.`);
        setPage(1);
      }
      setFormModalOpen(false);
      setEditing(null);
      await load(editing ? page : 1);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(supplier) {
    setError('');
    setSuccessMsg('');
    try {
      const nextActive = !supplier.is_active;
      await api.patch(`/suppliers/${supplier.id}/status`, { is_active: nextActive });
      setSuccessMsg(`Supplier "${supplier.name}" ${nextActive ? 'activated' : 'deactivated'}.`);
      await load(page);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    setSuccessMsg('');
    try {
      await api.delete(`/suppliers/${deleteTarget.id}`);
      setSuccessMsg(`Supplier "${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
      await load(page);
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Suppliers & Vendors"
        subtitle="Manage fruit, herb, dairy, sweetener, bottle, cap, label, and packaging vendors for FRESHORA."
        actions={
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" />
            Add Supplier
          </Button>
        }
      />

      {error && <InlineAlert type="error" message={error} />}
      {successMsg && <InlineAlert type="success" message={successMsg} />}

      <Card className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <form onSubmit={handleSearchSubmit} className="flex flex-1 items-center gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-text" />
            <input
              type="search"
              placeholder="Search suppliers by name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full rounded-lg border border-soft-border bg-soft-white pr-3 pl-9 text-sm focus:border-forest-green focus:outline-none"
            />
          </div>
          <Button type="submit" variant="secondary" size="sm">
            Search
          </Button>
        </form>

        <div className="flex flex-wrap gap-2">
          <Select
            aria-label="Filter by supplier type"
            value={typeFilter}
            onChange={(e) => {
              setPage(1);
              setTypeFilter(e.target.value);
            }}
            className="w-full sm:w-52"
          >
            <option value="">All Supplier Types</option>
            {SUPPLIER_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by supplier status"
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="w-full sm:w-40"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>
      </Card>

      {loading ? (
        <LoadingSpinner label="Loading suppliers..." />
      ) : suppliers.length === 0 ? (
        <EmptyState
          icon={Warehouse}
          title="No suppliers found"
          description="Add your first FRESHORA ingredient, bottle, cap, label, or packaging supplier."
          action={<Button onClick={openNew}>Add Supplier</Button>}
        />
      ) : (
        <SupplierList
          suppliers={suppliers}
          page={page}
          total={total}
          limit={PAGE_SIZE}
          onPageChange={setPage}
          onView={openView}
          onEdit={openEdit}
          onToggleStatus={handleToggleStatus}
          onDelete={setDeleteTarget}
        />
      )}

      <SupplierFormModal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        supplier={editing}
        onSave={handleSave}
        saving={saving}
      />

      <SupplierDetailsModal
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        supplier={detailsData.supplier}
        linkedProducts={detailsData.linkedProducts}
        loading={detailsLoading}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Supplier"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? Any products referencing this supplier will have their primary supplier cleared.`}
        confirmLabel="Delete Supplier"
      />
    </div>
  );
}
