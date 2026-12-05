import { useEffect, useState } from 'react';
import { Leaf, Pencil, Plus } from 'lucide-react';
import { api } from '../lib/api';
import IngredientFormModal from '../components/IngredientFormModal';
import {
  Button,
  Card,
  EmptyState,
  InlineAlert,
  LoadingSpinner,
  PageHeader,
  StatusBadge,
} from '../components/UI';

export default function IngredientsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get('/ingredients');
      setItems(res.ingredients || []);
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
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditing(item);
    setModalOpen(true);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ingredients"
        subtitle="Manage verified juice ingredients and allergen disclosures."
        actions={
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" />
            Add Ingredient
          </Button>
        }
      />

      {error && <InlineAlert type="error" message={error} />}

      {loading ? (
        <LoadingSpinner />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Leaf}
          title="No ingredients added"
          description="Add verified fruits, vegetables, and botanicals used in FRESHORA beverages."
          action={<Button onClick={openNew}>Add Ingredient</Button>}
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-soft-border bg-pale-sage/60 text-xs uppercase text-muted-text">
              <tr>
                <th className="px-4 py-3">Ingredient</th>
                <th className="px-4 py-3">Allergen</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-soft-border">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-warm-cream/60">
                  <td className="px-4 py-3">
                    <div className="font-medium text-charcoal">{item.name}</div>
                    {item.description && <div className="text-xs text-muted-text">{item.description}</div>}
                  </td>
                  <td className="px-4 py-3">
                    {item.allergen_flag ? (
                      <StatusBadge status="warning" label={item.allergen_note || 'Allergen'} />
                    ) : (
                      <span className="text-xs text-muted-text">None flagged</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={item.is_active ? 'active' : 'inactive'} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(item)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <IngredientFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        editing={editing}
        existingIngredients={items}
        onSaved={load}
      />
    </div>
  );
}
