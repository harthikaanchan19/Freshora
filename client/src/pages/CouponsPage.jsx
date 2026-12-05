import { useEffect, useState } from 'react';
import { BadgePercent, Pencil, Plus, Trash2 } from 'lucide-react';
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
  Select,
  StatusBadge,
  Textarea,
} from '../components/UI';

const emptyForm = {
  code: '',
  description: '',
  discount_type: 'percentage',
  discount_value: '',
  min_order_amount: 0,
  max_discount_cap: '',
  usage_limit: '',
  per_customer_limit: '',
  is_active: false,
};

export default function CouponsPage() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get('/coupons');
      setCoupons(res.coupons || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openNew() {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(c) {
    setEditing(c);
    setForm({
      code: c.code || '',
      description: c.description || '',
      discount_type: c.discount_type || 'percentage',
      discount_value: c.discount_value ?? '',
      min_order_amount: c.min_order_amount ?? 0,
      max_discount_cap: c.max_discount_cap ?? '',
      usage_limit: c.usage_limit ?? '',
      per_customer_limit: c.per_customer_limit ?? '',
      is_active: Boolean(c.is_active),
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await api.put(`/coupons/${editing.id}`, form);
      } else {
        await api.post('/coupons', form);
      }
      setModalOpen(false);
      setEditing(null);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    try {
      await api.delete(`/coupons/${id}`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Coupons & Promo Codes"
        subtitle="Create and manage server-validated discount codes."
        actions={
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" />
            Create Coupon
          </Button>
        }
      />
      {error && <InlineAlert type="error" message={error} />}

      {loading ? (
        <LoadingSpinner />
      ) : coupons.length === 0 ? (
        <EmptyState
          icon={BadgePercent}
          title="No coupons created"
          description="Create promotional coupon codes when approved by business rules."
          action={<Button onClick={openNew}>Create Coupon</Button>}
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-soft-border bg-pale-sage/60 text-xs uppercase text-muted-text">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Discount</th>
                <th className="px-4 py-3">Min Order</th>
                <th className="px-4 py-3">Usage</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-soft-border">
              {coupons.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-mono font-semibold text-leaf-green">{c.code}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {c.discount_type === 'percentage' ? `${c.discount_value}%` : `₹${Number(c.discount_value).toFixed(2)}`}
                  </td>
                  <td className="px-4 py-3 tabular-nums">₹{Number(c.min_order_amount || 0).toFixed(2)}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {c.usage_count} / {c.usage_limit || '∞'}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={c.is_active ? 'active' : 'inactive'} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(c)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(c.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-red-700 dark:text-red-400" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit ${editing.code}` : 'New Coupon'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Coupon Code"
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            />
            <Select label="Discount Type" value={form.discount_type} onChange={(e) => setForm({ ...form, discount_type: e.target.value })}>
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount (INR)</option>
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Discount Value"
              type="number"
              step="0.01"
              min="0"
              required
              value={form.discount_value}
              onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
            />
            <Input
              label="Min Order (INR)"
              type="number"
              step="0.01"
              min="0"
              value={form.min_order_amount}
              onChange={(e) => setForm({ ...form, min_order_amount: e.target.value })}
            />
            <Input
              label="Max Discount Cap"
              type="number"
              step="0.01"
              min="0"
              value={form.max_discount_cap}
              onChange={(e) => setForm({ ...form, max_discount_cap: e.target.value })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Total Usage Limit"
              type="number"
              min="1"
              value={form.usage_limit}
              onChange={(e) => setForm({ ...form, usage_limit: e.target.value })}
            />
            <Input
              label="Per-Customer Limit"
              type="number"
              min="1"
              value={form.per_customer_limit}
              onChange={(e) => setForm({ ...form, per_customer_limit: e.target.value })}
            />
          </div>
          <Textarea label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            Active coupon
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Coupon
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
