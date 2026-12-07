import { useEffect, useState } from 'react';
import { Plus, Tag, Trash2 } from 'lucide-react';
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
  Select,
  StatusBadge,
  Textarea,
} from '../components/UI';

const emptyForm = {
  name: '',
  description: '',
  product_id: '',
  discount_type: 'percentage',
  discount_value: '',
  starts_at: '',
  ends_at: '',
  is_active: false,
};

export default function PromotionsPage() {
  const [promotions, setPromotions] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  async function load() {
    setLoading(true);
    try {
      const [promoRes, prodRes] = await Promise.all([api.get('/promotions'), api.get('/products')]);
      setPromotions(promoRes.promotions || []);
      setProducts(prodRes.products || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/promotions', form);
      setModalOpen(false);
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
      await api.delete(`/promotions/${id}`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pricing & Promotions"
        subtitle="Configure scheduled promotional discounts on products or variants."
        actions={
          <>
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" />
              New Promotion
            </Button>
            <DeleteAllButton
              sectionName="Pricing & Promotions"
              endpoint="/promotions"
              onSuccess={async (count) => {
                setSuccessMsg(`Deleted ${count} promotion record(s).`);
                await load();
              }}
              onError={setError}
            />
          </>
        }
      />
      {error && <InlineAlert type="error" message={error} />}
      {successMsg && <InlineAlert type="success" message={successMsg} />}

      {loading ? (
        <LoadingSpinner />
      ) : promotions.length === 0 ? (
        <EmptyState
          icon={Tag}
          title="No price promotions"
          description="Create scheduled product or storewide promotional discounts when approved."
          action={<Button onClick={() => setModalOpen(true)}>New Promotion</Button>}
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-soft-border bg-pale-sage/60 text-xs uppercase text-muted-text">
              <tr>
                <th className="px-4 py-3">Promotion</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Discount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-soft-border">
              {promotions.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-medium">{p.name}</td>
                  <td className="px-4 py-3 text-muted-text">{p.products?.name || 'All / Configurable'}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {p.discount_type === 'percentage' ? `${p.discount_value}%` : `₹${Number(p.discount_value).toFixed(2)}`}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={p.is_active ? 'active' : 'inactive'} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(p.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-red-700 dark:text-red-400" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Price Promotion">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input label="Promotion Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Select label="Product (Optional)" value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })}>
            <option value="">Storewide / Any Product</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Discount Type" value={form.discount_type} onChange={(e) => setForm({ ...form, discount_type: e.target.value })}>
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount (INR)</option>
            </Select>
            <Input
              label="Discount Value"
              type="number"
              step="0.01"
              min="0"
              required
              value={form.discount_value}
              onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
            />
          </div>
          <Textarea label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            Active immediately
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Promotion
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
