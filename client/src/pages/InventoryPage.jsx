import { useEffect, useState } from 'react';
import { ArrowUpDown, Boxes } from 'lucide-react';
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

export default function InventoryPage() {
  const [inventory, setInventory] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [delta, setDelta] = useState(0);
  const [reason, setReason] = useState('restock');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [invRes, movRes] = await Promise.all([api.get('/inventory'), api.get('/inventory/movements?limit=30')]);
      setInventory(invRes.inventory || []);
      setMovements(movRes.movements || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAdjust(e) {
    e.preventDefault();
    if (!adjustTarget) return;
    setSaving(true);
    setError('');
    try {
      await api.post('/inventory/adjust', {
        variant_id: adjustTarget.id,
        quantity_delta: Number(delta),
        reason,
        notes,
      });
      setAdjustTarget(null);
      setDelta(0);
      setReason('restock');
      setNotes('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory & Stock Ledger"
        subtitle="Track finished bottled product stock levels and atomic stock movement history."
      />

      {error && <InlineAlert type="error" message={error} />}

      {loading ? (
        <LoadingSpinner />
      ) : inventory.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="No product variants in inventory"
          description="Create products and bottle-size variants first to manage stock."
        />
      ) : (
        <div className="space-y-6">
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-soft-border bg-pale-sage/60 text-xs uppercase text-muted-text">
                <tr>
                  <th className="px-4 py-3">Product / Variant</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Current Stock</th>
                  <th className="px-4 py-3">Threshold</th>
                  <th className="px-4 py-3">Health</th>
                  <th className="px-4 py-3 text-right">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-soft-border">
                {inventory.map((v) => {
                  const health =
                    v.stock_quantity === 0
                      ? { status: 'alert', label: 'Out of Stock' }
                      : v.stock_quantity <= v.reorder_threshold
                      ? { status: 'warning', label: 'Low Stock' }
                      : { status: 'active', label: 'In Stock' };
                  return (
                    <tr key={v.id} className="hover:bg-warm-cream/60">
                      <td className="px-4 py-3">
                        <div className="font-medium text-charcoal">{v.products?.name || 'Product'}</div>
                        <div className="text-xs text-muted-text">{v.variant_label}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{v.sku}</td>
                      <td className="px-4 py-3 font-semibold tabular-nums">{v.stock_quantity}</td>
                      <td className="px-4 py-3 tabular-nums text-muted-text">{v.reorder_threshold}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={health.status} label={health.label} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setAdjustTarget(v);
                            setDelta(0);
                            setReason('restock');
                            setNotes('');
                          }}
                        >
                          <ArrowUpDown className="h-3.5 w-3.5" />
                          Adjust
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          <Card>
            <h2 className="mb-4 text-lg font-semibold text-heading-ink">Recent Stock Movements</h2>
            {movements.length === 0 ? (
              <p className="text-sm text-muted-text">No stock movements recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-soft-border text-muted-text">
                    <tr>
                      <th className="py-2 pr-3">Time</th>
                      <th className="py-2 pr-3">Variant</th>
                      <th className="py-2 pr-3">Delta</th>
                      <th className="py-2 pr-3">Prev → New</th>
                      <th className="py-2 pr-3">Reason</th>
                      <th className="py-2">By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-soft-border">
                    {movements.map((m) => (
                      <tr key={m.id}>
                        <td className="py-2 pr-3 text-muted-text">{new Date(m.created_at).toLocaleString('en-IN')}</td>
                        <td className="py-2 pr-3 font-medium">
                          {m.product_variants?.products?.name} ({m.product_variants?.sku})
                        </td>
                        <td
                          className={`py-2 pr-3 font-semibold tabular-nums ${
                            m.quantity_delta > 0 ? 'text-leaf-green' : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {m.quantity_delta > 0 ? `+${m.quantity_delta}` : m.quantity_delta}
                        </td>
                        <td className="py-2 pr-3 tabular-nums">
                          {m.previous_quantity} → {m.new_quantity}
                        </td>
                        <td className="py-2 pr-3 capitalize">{m.reason.replace(/_/g, ' ')}</td>
                        <td className="py-2 text-muted-text">{m.profiles?.email || 'System'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`Adjust Stock: ${adjustTarget?.sku || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAdjust} className="space-y-4">
          <p className="text-sm text-muted-text">
            Current stock: <strong className="text-charcoal">{adjustTarget?.stock_quantity}</strong> units
          </p>
          <Input
            label="Quantity Change (+ to add, - to deduct)"
            type="number"
            required
            value={delta}
            onChange={(e) => setDelta(Number(e.target.value))}
          />
          <Select label="Reason" value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="restock">Restock</option>
            <option value="manual_adjustment">Manual Adjustment</option>
            <option value="damaged_expired">Damaged / Expired</option>
            <option value="return_restocked">Return Restocked</option>
          </Select>
          <Textarea label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setAdjustTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Apply Movement
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
