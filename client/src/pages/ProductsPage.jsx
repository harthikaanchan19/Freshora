import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ImagePlus,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { getSupplierTypeLabel } from '../features/suppliers/supplierConstants';
import {
  Button,
  Card,
  ConfirmDialog,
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

const toSlug = (val) =>
  val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

const emptyProduct = {
  name: '',
  slug: '',
  sku: '',
  short_description: '',
  full_description: '',
  flavour_color_hex: '',
  status: 'draft',
  is_featured: false,
  is_bestseller: false,
  storage_instructions: '',
  shelf_life_info: '',
  freshness_info: '',
  allergen_info: '',
  primary_supplier_id: '',
  seo_title: '',
  seo_description: '',
  season_start_date: '',
  season_end_date: '',
  category_ids: [],
  ingredients: [],
};

const emptyVariant = {
  variant_label: '',
  volume_ml: '',
  pack_quantity: 1,
  sku: '',
  selling_price: '',
  mrp: '',
  stock_quantity: 0,
  reorder_threshold: 5,
  is_default: false,
  is_active: true,
};

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Editor modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('general');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyProduct);
  const [saving, setSaving] = useState(false);

  // Variant form inside editor
  const [variantForm, setVariantForm] = useState(emptyVariant);
  const [savingVariant, setSavingVariant] = useState(false);

  // Media upload inside editor
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [mediaAlt, setMediaAlt] = useState('');

  // Archive confirm
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Live search / autocomplete state
  const [suggestions, setSuggestions] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const searchContainerRef = useRef(null);

  async function loadAll(overrideSearch) {
    setLoading(true);
    setError('');
    try {
      const effectiveSearch = overrideSearch !== undefined ? overrideSearch : search;
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (effectiveSearch.trim()) qs.set('search', effectiveSearch.trim());

      const [prodRes, catRes, supRes] = await Promise.all([
        api.get(`/products?${qs.toString()}`),
        api.get('/categories'),
        api.get('/suppliers'),
      ]);
      setProducts(prodRes.products || []);
      setCategories(catRes.categories || []);
      setSuppliers(supRes.suppliers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [statusFilter]);

  // Close autocomplete dropdown on outside click or Escape
  useEffect(() => {
    function handleOutsideClick(e) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Debounced live search (300ms, >= 2 chars)
  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearchError('');
      setSearchLoading(false);
      setDropdownOpen(false);
      return;
    }

    const controller = new AbortController();
    setSearchLoading(true);
    setSearchError('');
    setDropdownOpen(true);

    const timer = setTimeout(async () => {
      try {
        const qs = new URLSearchParams();
        qs.set('search', trimmed);
        qs.set('limit', '10');
        if (statusFilter) qs.set('status', statusFilter);

        const res = await api.get(`/products?${qs.toString()}`, { signal: controller.signal });
        setSuggestions(res.products || []);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setSearchError(err.message || 'Search failed');
          setSuggestions([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearchLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, statusFilter]);

  function resetProductModal() {
    setEditing(null);
    setForm(emptyProduct);
    setVariantForm(emptyVariant);
    setMediaAlt('');
    setActiveTab('general');
    setModalOpen(false);
  }

  function openCreate() {
    setEditing(null);
    setForm(emptyProduct);
    setVariantForm(emptyVariant);
    setMediaAlt('');
    setActiveTab('general');
    setModalOpen(true);
  }

  function openEdit(product) {
    setEditing(product);
    setForm({
      name: product.name || '',
      slug: product.slug || '',
      sku: product.sku || '',
      short_description: product.short_description || '',
      full_description: product.full_description || '',
      flavour_color_hex: product.flavour_color_hex || '',
      status: product.status || 'draft',
      is_featured: Boolean(product.is_featured),
      is_bestseller: Boolean(product.is_bestseller),
      storage_instructions: product.storage_instructions || '',
      shelf_life_info: product.shelf_life_info || '',
      freshness_info: product.freshness_info || '',
      allergen_info: product.allergen_info || '',
      primary_supplier_id: product.primary_supplier_id || '',
      seo_title: product.seo_title || '',
      seo_description: product.seo_description || '',
      season_start_date: product.season_start_date || '',
      season_end_date: product.season_end_date || '',
      category_ids: (product.product_categories || []).map((pc) => pc.category_id),
      ingredients: (product.product_ingredients || []).map((pi) => ({
        ingredient_id: pi.ingredient_id,
        percentage_or_note: pi.percentage_or_note || '',
      })),
    });
    setVariantForm(emptyVariant);
    setActiveTab('general');
    setModalOpen(true);
  }

  async function refreshEditingProduct(productId) {
    const res = await api.get(`/products/${productId}`);
    setEditing(res.product);
    await loadAll();
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    if (form.season_start_date && form.season_end_date && form.season_end_date < form.season_start_date) {
      setError('Season End Date cannot be earlier than Season Start Date.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await api.put(`/products/${editing.id}`, form);
      } else {
        await api.post('/products', form);
      }
      resetProductModal();
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddVariant(e) {
    e.preventDefault();
    if (!editing) return;
    setSavingVariant(true);
    setError('');
    try {
      await api.post(`/products/${editing.id}/variants`, variantForm);
      setVariantForm(emptyVariant);
      await refreshEditingProduct(editing.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingVariant(false);
    }
  }

  async function handleDeleteVariant(variantId) {
    if (!editing) return;
    setError('');
    try {
      await api.delete(`/products/${editing.id}/variants/${variantId}`);
      await refreshEditingProduct(editing.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUploadMedia(e) {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadingMedia(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      fd.append('alt_text', mediaAlt || editing.name);
      fd.append('is_primary', String((editing.product_media || []).length === 0));
      await api.upload(`/products/${editing.id}/media`, fd);
      setMediaAlt('');
      await refreshEditingProduct(editing.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingMedia(false);
      e.target.value = '';
    }
  }

  async function handleSetPrimaryMedia(mediaId) {
    if (!editing) return;
    try {
      await api.patch(`/products/${editing.id}/media/${mediaId}`, { is_primary: true });
      await refreshEditingProduct(editing.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteMedia(mediaId) {
    if (!editing) return;
    try {
      await api.delete(`/products/${editing.id}/media/${mediaId}`);
      await refreshEditingProduct(editing.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleArchiveToggle() {
    if (!archiveTarget) return;
    try {
      const isArchived = archiveTarget.status === 'archived';
      await api.patch(`/products/${archiveTarget.id}/archive`, { restore: isArchived });
      setArchiveTarget(null);
      await loadAll();
    } catch (err) {
      setError(err.message);
      setArchiveTarget(null);
    }
  }

  async function handleDeleteProduct() {
    if (!deleteTarget) return;
    try {
      await api.delete(`/products/${deleteTarget.id}`);
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    }
  }

  function toggleCategory(catId) {
    setForm((f) => ({
      ...f,
      category_ids: f.category_ids.includes(catId)
        ? f.category_ids.filter((id) => id !== catId)
        : [...f.category_ids, catId],
    }));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products & Variants"
        subtitle="Manage FRESHORA juices, smoothies, bottle sizes, gallery images, and ingredients."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New Product
          </Button>
        }
      />

      {error && <InlineAlert type="error" message={error} />}

      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div ref={searchContainerRef} className="relative flex-1 max-w-md">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setDropdownOpen(false);
              loadAll();
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-text" />
              <input
                type="text"
                role="combobox"
                aria-expanded={dropdownOpen}
                aria-autocomplete="list"
                placeholder="Search products by name, SKU, slug, or category..."
                value={search}
                onFocus={() => {
                  if (search.trim().length >= 2) setDropdownOpen(true);
                }}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  setSearch(nextVal);
                  if (nextVal.trim() === '') {
                    setDropdownOpen(false);
                    loadAll('');
                  }
                }}
                className="h-9 w-full rounded-xl border border-soft-border bg-soft-white pr-8 pl-9 text-sm text-charcoal placeholder:text-muted-text/70 focus:border-leaf-green focus:outline-none focus:ring-2 focus:ring-leaf-green/20"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearch('');
                    setSuggestions([]);
                    setDropdownOpen(false);
                    loadAll('');
                  }}
                  className="absolute inset-y-0 right-2 flex items-center text-muted-text hover:text-charcoal"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <Button type="submit" variant="secondary" size="sm">
              Filter
            </Button>
          </form>

          {dropdownOpen && (
            <div className="no-scrollbar absolute left-0 right-0 z-40 mt-1.5 max-h-80 overflow-y-auto rounded-2xl border border-soft-border bg-soft-white p-1.5 shadow-xl">
              {searchLoading ? (
                <div className="flex items-center gap-2 px-3 py-3 text-xs text-muted-text">
                  <Loader2 className="h-4 w-4 animate-spin text-leaf-green" />
                  <span>Searching products...</span>
                </div>
              ) : searchError ? (
                <div className="px-3 py-2.5 text-xs text-red-600 dark:text-red-400">
                  {searchError}
                </div>
              ) : suggestions.length === 0 ? (
                <div className="px-3 py-3 text-xs text-muted-text">
                  No products found for "{search.trim()}"
                </div>
              ) : (
                <ul role="listbox" className="divide-y divide-soft-border">
                  {suggestions.map((item) => {
                    const thumb =
                      item.product_media?.find((m) => m.is_primary) || item.product_media?.[0];
                    const defaultVariant =
                      item.product_variants?.find((v) => v.is_default) ||
                      item.product_variants?.[0];
                    const categoryLabel =
                      (item.product_categories || [])
                        .map((pc) => pc.categories?.name)
                        .filter(Boolean)
                        .join(', ') || null;
                    const displaySku = item.sku || defaultVariant?.sku || null;

                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setDropdownOpen(false);
                            openEdit(item);
                          }}
                          className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-pale-sage/70"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-soft-border bg-pale-sage/40">
                              {thumb?.public_url ? (
                                <img
                                  src={thumb.public_url}
                                  alt={thumb.alt_text || item.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-muted-text">
                                  <Package className="h-4 w-4" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-charcoal">
                                {item.name}
                              </p>
                              <p className="truncate text-xs text-muted-text">
                                {[displaySku ? `SKU: ${displaySku}` : null, categoryLabel]
                                  .filter(Boolean)
                                  .join(' • ') || item.slug}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2.5">
                            {defaultVariant?.selling_price !== undefined && (
                              <span className="text-xs font-semibold text-charcoal tabular-nums">
                                ₹{Number(defaultVariant.selling_price).toFixed(2)}
                              </span>
                            )}
                            <StatusBadge status={item.status} />
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full sm:w-44"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </Select>
      </Card>

      {loading ? (
        <LoadingSpinner />
      ) : products.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No products found"
          description="Create your first FRESHORA beverage product and configure its bottle size variants."
          action={<Button onClick={openCreate}>New Product</Button>}
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-soft-border bg-pale-sage/60 text-xs uppercase text-muted-text">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Categories</th>
                <th className="px-4 py-3">Variants & Stock</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-soft-border">
              {products.map((p) => {
                const primaryImg = p.product_media?.find((m) => m.is_primary) || p.product_media?.[0];
                const totalStock = (p.product_variants || []).reduce((s, v) => s + (v.stock_quantity || 0), 0);
                return (
                  <tr key={p.id} className="hover:bg-warm-cream/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-soft-border bg-pale-sage/40">
                          {primaryImg?.public_url ? (
                            <img
                              src={primaryImg.public_url}
                              alt={primaryImg.alt_text || p.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-muted-text">
                              <Package className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                        <div>
                          <div className="font-medium text-charcoal">{p.name}</div>
                          <div className="font-mono text-xs text-muted-text">{p.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-text">
                      {(p.product_categories || []).map((pc) => pc.categories?.name).filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums">
                      <div>{(p.product_variants || []).length} variants</div>
                      <div className="text-muted-text">{totalStock} total units</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={p.status} />
                        {(p.season_start_date || p.season_end_date) && (() => {
                          const today = new Date().toLocaleDateString('en-CA');
                          const isExpired = p.season_end_date && today > p.season_end_date;
                          const isUpcoming = p.season_start_date && today < p.season_start_date;
                          return (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                isExpired
                                  ? 'bg-red-50 text-red-700'
                                  : isUpcoming
                                    ? 'bg-amber-50 text-amber-800'
                                    : 'bg-pale-sage text-forest-green'
                              }`}
                            >
                              {isExpired ? 'Season Ended' : isUpcoming ? 'Upcoming Season' : 'In Season'}
                            </span>
                          );
                        })()}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(p)} title="Edit product">
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setArchiveTarget(p)} title={p.status === 'archived' ? 'Restore product' : 'Archive product'}>
                          {p.status === 'archived' ? (
                            <ArchiveRestore className="h-3.5 w-3.5 text-leaf-green" />
                          ) : (
                            <Archive className="h-3.5 w-3.5 text-muted-text" />
                          )}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(p)} title="Delete product">
                          <Trash2 className="h-3.5 w-3.5 text-red-600" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {/* Product Editor Modal */}
      <Modal
        open={modalOpen}
        onClose={resetProductModal}
        title={editing ? `Edit: ${editing.name}` : 'Create New Product'}
        maxWidth="max-w-4xl"
      >
        <div className="mb-5 flex flex-wrap gap-2 border-b border-soft-border pb-3">
          {['general', 'variants', 'media'].map((tab) => (
            <button
              key={tab}
              type="button"
              disabled={!editing && tab !== 'general'}
              onClick={() => setActiveTab(tab)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                activeTab === tab
                  ? 'bg-forest-green text-white'
                  : 'text-charcoal hover:bg-pale-sage disabled:opacity-40'
              }`}
            >
              {tab === 'media' ? 'Images & Gallery' : tab}
            </button>
          ))}
        </div>

        {activeTab === 'general' && (
          <form onSubmit={handleSaveProduct} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label="Product Name"
                required
                value={form.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setForm((f) => ({ ...f, name, slug: editing ? f.slug : toSlug(name) }));
                }}
              />
              <Input
                label="Slug"
                required
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: toSlug(e.target.value) }))}
              />
              <Input
                label="Base SKU (Optional)"
                value={form.sku}
                onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Select
                label="Status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="draft">Draft</option>
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </Select>
              <Select
                label="Primary Supplier"
                value={form.primary_supplier_id}
                onChange={(e) => setForm({ ...form, primary_supplier_id: e.target.value })}
              >
                <option value="">None selected</option>
                {suppliers
                  .filter((s) => s.is_active || s.id === form.primary_supplier_id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({getSupplierTypeLabel(s.supplier_type)}){!s.is_active ? ' [Inactive]' : ''}
                    </option>
                  ))}
              </Select>
              <Input
                label="Flavour Accent HEX (Visual Only)"
                placeholder="#F39A35"
                value={form.flavour_color_hex}
                onChange={(e) => setForm({ ...form, flavour_color_hex: e.target.value })}
              />
            </div>

            <Input
              label="Short Description"
              value={form.short_description}
              onChange={(e) => setForm({ ...form, short_description: e.target.value })}
            />
            <Textarea
              label="Full Description"
              value={form.full_description}
              onChange={(e) => setForm({ ...form, full_description: e.target.value })}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Storage Instructions"
                value={form.storage_instructions}
                onChange={(e) => setForm({ ...form, storage_instructions: e.target.value })}
              />
              <Input
                label="Shelf Life / Freshness Info"
                value={form.freshness_info}
                onChange={(e) => setForm({ ...form, freshness_info: e.target.value })}
              />
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-charcoal">Categories</p>
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => {
                  const selected = form.category_ids.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCategory(c.id)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-forest-green bg-forest-green text-white'
                          : 'border-soft-border bg-warm-cream text-charcoal hover:bg-pale-sage'
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {categories.some(
              (c) =>
                form.category_ids.includes(c.id) &&
                (c.slug === 'seasonal-juice' || c.name.toLowerCase() === 'seasonal juice')
            ) && (
              <div className="rounded-xl border border-leaf-green/30 bg-pale-sage/35 p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-forest-green">
                  Seasonal Availability Dates
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Season Start Date"
                    type="date"
                    value={form.season_start_date}
                    onChange={(e) => setForm({ ...form, season_start_date: e.target.value })}
                  />
                  <Input
                    label="Season End Date"
                    type="date"
                    min={form.season_start_date || undefined}
                    value={form.season_end_date}
                    onChange={(e) => setForm({ ...form, season_end_date: e.target.value })}
                  />
                </div>
                <p className="mt-2 text-[11px] text-muted-text">
                  Product will appear in Shop → Seasonal Juices only when today&apos;s local date is within this window and stock is available.
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="flex items-center gap-2 text-sm text-charcoal">
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                />
                Featured
              </label>
              <label className="flex items-center gap-2 text-sm text-charcoal">
                <input
                  type="checkbox"
                  checked={form.is_bestseller}
                  onChange={(e) => setForm({ ...form, is_bestseller: e.target.checked })}
                />
                Best Seller
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={resetProductModal}>
                Close
              </Button>
              <Button type="submit" loading={saving}>
                {editing ? 'Save Product' : 'Save Product'}
              </Button>
            </div>
          </form>
        )}

        {activeTab === 'variants' && editing && (
          <div className="space-y-5">
            <div className="overflow-x-auto rounded-lg border border-soft-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-soft-border bg-pale-sage/50 text-xs uppercase text-muted-text">
                  <tr>
                    <th className="px-3 py-2">Variant</th>
                    <th className="px-3 py-2">SKU</th>
                    <th className="px-3 py-2">Price / MRP</th>
                    <th className="px-3 py-2">Stock</th>
                    <th className="px-3 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-soft-border">
                  {(editing.product_variants || []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-4 text-center text-xs text-muted-text">
                        No variants yet. Add bottle size or pack options below.
                      </td>
                    </tr>
                  ) : (
                    editing.product_variants.map((v) => (
                      <tr key={v.id}>
                        <td className="px-3 py-2 font-medium">
                          {v.variant_label}
                          {v.is_default && (
                            <span className="ml-2 rounded bg-pale-sage px-1.5 py-0.5 text-[10px] text-heading-ink">
                              Default
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs">{v.sku}</td>
                        <td className="px-3 py-2 tabular-nums">
                          ₹{Number(v.selling_price).toFixed(2)}
                          {v.mrp ? <span className="ml-1 text-xs text-muted-text line-through">₹{Number(v.mrp).toFixed(2)}</span> : null}
                        </td>
                        <td className="px-3 py-2 tabular-nums">{v.stock_quantity}</td>
                        <td className="px-3 py-2 text-right">
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteVariant(v.id)}>
                            <Trash2 className="h-3.5 w-3.5 text-red-700 dark:text-red-400" />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleAddVariant} className="space-y-3 rounded-lg border border-soft-border bg-warm-cream/60 p-4">
              <h3 className="text-sm font-semibold text-heading-ink">Add Bottle / Pack Variant</h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  label="Variant Label"
                  required
                  placeholder="e.g., 250 ml Bottle"
                  value={variantForm.variant_label}
                  onChange={(e) => setVariantForm({ ...variantForm, variant_label: e.target.value })}
                />
                <Input
                  label="SKU"
                  required
                  placeholder="FR-OJ-250"
                  value={variantForm.sku}
                  onChange={(e) => setVariantForm({ ...variantForm, sku: e.target.value })}
                />
                <Input
                  label="Volume (ml, optional)"
                  type="number"
                  min="1"
                  value={variantForm.volume_ml}
                  onChange={(e) => setVariantForm({ ...variantForm, volume_ml: e.target.value })}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-4">
                <Input
                  label="Selling Price (INR)"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={variantForm.selling_price}
                  onChange={(e) => setVariantForm({ ...variantForm, selling_price: e.target.value })}
                />
                <Input
                  label="MRP (Optional)"
                  type="number"
                  step="0.01"
                  min="0"
                  value={variantForm.mrp}
                  onChange={(e) => setVariantForm({ ...variantForm, mrp: e.target.value })}
                />
                <Input
                  label="Initial Stock"
                  type="number"
                  min="0"
                  value={variantForm.stock_quantity}
                  onChange={(e) => setVariantForm({ ...variantForm, stock_quantity: Number(e.target.value) })}
                />
                <Input
                  label="Reorder Threshold"
                  type="number"
                  min="0"
                  value={variantForm.reorder_threshold}
                  onChange={(e) => setVariantForm({ ...variantForm, reorder_threshold: Number(e.target.value) })}
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 text-sm text-charcoal">
                  <input
                    type="checkbox"
                    checked={variantForm.is_default}
                    onChange={(e) => setVariantForm({ ...variantForm, is_default: e.target.checked })}
                  />
                  Set as default variant
                </label>
                <Button type="submit" size="sm" loading={savingVariant}>
                  <Plus className="h-4 w-4" />
                  Add Variant
                </Button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'media' && editing && (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 rounded-lg border border-dashed border-soft-border bg-warm-cream/60 p-4 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Input
                  label="Alt Text (for accessibility)"
                  placeholder="e.g., FRESHORA Cold-Pressed Orange Juice 250ml bottle"
                  value={mediaAlt}
                  onChange={(e) => setMediaAlt(e.target.value)}
                />
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-forest-green px-4 py-2.5 text-sm font-medium text-white hover:bg-deep-forest">
                <ImagePlus className="h-4 w-4" />
                <span>{uploadingMedia ? 'Uploading...' : 'Upload Image'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={uploadingMedia}
                  onChange={handleUploadMedia}
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {(editing.product_media || []).map((m) => (
                <div key={m.id} className="overflow-hidden rounded-lg border border-soft-border bg-soft-white">
                  <div className="aspect-[4/5] bg-pale-sage/40">
                    {m.public_url && (
                      <img src={m.public_url} alt={m.alt_text || editing.name} className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="flex items-center justify-between p-2.5 text-xs">
                    <button
                      type="button"
                      onClick={() => handleSetPrimaryMedia(m.id)}
                      className={`inline-flex items-center gap-1 font-medium ${
                        m.is_primary ? 'text-citrus-orange' : 'text-muted-text hover:text-charcoal'
                      }`}
                    >
                      <Star className="h-3.5 w-3.5" />
                      {m.is_primary ? 'Primary' : 'Set Primary'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMedia(m.id)}
                      className="text-red-700 hover:underline dark:text-red-400"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchiveToggle}
        title={archiveTarget?.status === 'archived' ? 'Restore Product' : 'Archive Product'}
        message={
          archiveTarget?.status === 'archived'
            ? `Restore "${archiveTarget?.name}" back to draft status?`
            : `Archive "${archiveTarget?.name}"? Historical order records remain preserved.`
        }
        confirmLabel={archiveTarget?.status === 'archived' ? 'Restore' : 'Archive'}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteProduct}
        title="Delete Product"
        message={`Permanently delete "${deleteTarget?.name}"? If this product has historical orders, archive it instead.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
