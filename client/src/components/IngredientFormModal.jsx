import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Loader2, Search } from 'lucide-react';
import { api } from '../lib/api';
import { Button, InlineAlert, Input, Modal, Textarea } from './UI';

const EMPTY_FORM = {
  name: '',
  description: '',
  allergen_flag: false,
  allergen_note: '',
  is_active: true,
};

export default function IngredientFormModal({
  open,
  onClose,
  editing = null,
  onSaved,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  async function loadProducts() {
    setProductsLoading(true);
    setProductsError('');
    try {
      const res = await api.get('/products?limit=200');
      setProducts(res.products || []);
    } catch (err) {
      setProductsError(err.message || 'Failed to load products');
    } finally {
      setProductsLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    setError('');
    setDropdownOpen(false);
    if (editing) {
      setSelectedProduct(null);
      setSearchQuery(editing.name || '');
      setForm({
        name: editing.name || '',
        description: editing.description || '',
        allergen_flag: Boolean(editing.allergen_flag),
        allergen_note: editing.allergen_note || '',
        is_active: editing.is_active !== false,
      });
    } else {
      setSelectedProduct(null);
      setSearchQuery('');
      setForm(EMPTY_FORM);
      loadProducts();
    }
  }, [open, editing]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name?.toLowerCase().includes(q));
  }, [products, searchQuery]);

  function handleSelectProduct(product) {
    setSelectedProduct(product);
    setSearchQuery(product.name);
    setDropdownOpen(false);
    setError('');
    setForm((prev) => ({
      ...prev,
      name: product.name,
    }));
  }

  async function handleSave(e) {
    e.preventDefault();
    if (editing) {
      if (!form.name.trim()) {
        setError('Ingredient name is required.');
        return;
      }
    } else if (!selectedProduct) {
      setError('Please search and select a product from the dropdown.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const res = editing
        ? await api.put(`/ingredients/${editing.id}`, form)
        : await api.post('/ingredients', {
            ...form,
            name: selectedProduct.name,
            product_id: selectedProduct.id,
          });
      onSaved?.(res.ingredient);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save ingredient');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => !saving && onClose()}
      title={editing ? 'Edit Ingredient' : 'New Ingredient'}
    >
      <form onSubmit={handleSave} className="space-y-4">
        {error && <InlineAlert type="error" message={error} />}

        {editing ? (
          <Input
            label="Ingredient Name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        ) : (
          <div ref={dropdownRef} className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wide text-muted-text">
              Ingredient Name <span className="text-red-600">*</span>
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-text" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  setDropdownOpen(true);
                  if (selectedProduct && selectedProduct.name !== val) {
                    setSelectedProduct(null);
                    setForm((prev) => ({ ...prev, name: '' }));
                  }
                }}
                placeholder="Search products (e.g. Berry Blast, Mango, Orange)..."
                className="h-9 w-full rounded-lg border border-soft-border bg-soft-white pr-9 pl-9 text-sm text-charcoal focus:border-forest-green focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setDropdownOpen((v) => !v)}
                aria-label="Toggle product dropdown"
                className="absolute top-1.5 right-2 rounded p-1 text-muted-text hover:bg-pale-sage"
              >
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`}
                />
              </button>
            </div>

            {selectedProduct && (
              <p className="text-[11px] font-medium text-forest-green">
                Selected product: <strong>{selectedProduct.name}</strong>
              </p>
            )}

            {dropdownOpen && (
              <div className="overflow-hidden rounded-xl border border-soft-border bg-soft-white shadow-md">
                {productsLoading ? (
                  <div className="flex items-center gap-2 px-3.5 py-3 text-xs text-muted-text">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-forest-green dark:text-fresh-lime" />
                    Loading products...
                  </div>
                ) : productsError ? (
                  <div className="flex items-center justify-between gap-2 bg-red-50 px-3.5 py-3 text-xs text-red-700 dark:bg-red-950/60 dark:text-red-300">
                    <span>{productsError}</span>
                    <button
                      type="button"
                      onClick={loadProducts}
                      className="font-semibold underline"
                    >
                      Retry
                    </button>
                  </div>
                ) : (
                  <div className="max-h-52 overflow-y-auto divide-y divide-soft-border/60">
                    {filteredProducts.length === 0 ? (
                      <div className="px-3.5 py-3 text-xs text-muted-text">
                        {searchQuery.trim()
                          ? `No products found matching "${searchQuery.trim()}".`
                          : 'No products found in the Products section.'}
                      </div>
                    ) : (
                      filteredProducts.map((product) => (
                        <button
                          key={product.id}
                          type="button"
                          onClick={() => handleSelectProduct(product)}
                          className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-pale-sage/60"
                        >
                          <span className="font-medium text-heading-ink">{product.name}</span>
                          {product.status && product.status !== 'active' && (
                            <span className="rounded-full bg-soft-border px-2 py-0.5 text-[10px] capitalize text-muted-text">
                              {product.status}
                            </span>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <Textarea
          label="Description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <label className="flex items-center gap-2 text-sm text-charcoal">
          <input
            type="checkbox"
            checked={form.allergen_flag}
            onChange={(e) => setForm({ ...form, allergen_flag: e.target.checked })}
            className="h-4 w-4 rounded border-soft-border text-forest-green"
          />
          Contains / is an allergen
        </label>
        {form.allergen_flag && (
          <Input
            label="Allergen Note"
            value={form.allergen_note}
            onChange={(e) => setForm({ ...form, allergen_note: e.target.value })}
          />
        )}
        <label className="flex items-center gap-2 text-sm text-charcoal">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
            className="h-4 w-4 rounded border-soft-border text-forest-green"
          />
          Active
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}
