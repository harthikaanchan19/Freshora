import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Package, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { api } from '../../lib/api';
import ProductCard from '../../components/storefront/ProductCard';

export default function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [seasonalProducts, setSeasonalProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const search = searchParams.get('search') || '';
  const category = searchParams.get('category') || '';
  const sort = searchParams.get('sort') || 'newest';
  const minPrice = searchParams.get('min_price') || '';
  const maxPrice = searchParams.get('max_price') || '';
  const inStock = searchParams.get('in_stock') === 'true';
  const page = Number(searchParams.get('page') || 1);

  const [searchInput, setSearchInput] = useState(search);
  const [minInput, setMinInput] = useState(minPrice);
  const [maxInput, setMaxInput] = useState(maxPrice);
  const [priceError, setPriceError] = useState('');

  // Keep local inputs synced when URL changes (e.g., Back/Forward or Clear Filters)
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    setMinInput(minPrice);
    setMaxInput(maxPrice);
  }, [minPrice, maxPrice]);

  function getLocalDateYYYYMMDD() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  useEffect(() => {
    const localDate = getLocalDateYYYYMMDD();
    api.get(`/store/categories?local_date=${localDate}`).then((res) => setCategories(res.categories || [])).catch(() => {});
    api
      .get(`/store/seasonal?local_date=${localDate}`)
      .then((res) => setSeasonalProducts(res.seasonalProducts || []))
      .catch(() => setSeasonalProducts([]));
  }, []);

  // Debounce search input -> URL param (300ms)
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return;
    const timer = setTimeout(() => {
      updateParam('search', trimmed);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Debounce & validate price range -> URL params (350ms)
  useEffect(() => {
    if (minInput === minPrice && maxInput === maxPrice) {
      setPriceError('');
      return;
    }
    const minVal = minInput !== '' ? Number(minInput) : null;
    const maxVal = maxInput !== '' ? Number(maxInput) : null;

    if ((minVal !== null && minVal < 0) || (maxVal !== null && maxVal < 0)) {
      setPriceError('Price cannot be negative.');
      return;
    }
    if (minVal !== null && maxVal !== null && minVal > maxVal) {
      setPriceError('Min price cannot exceed Max price.');
      return;
    }
    setPriceError('');

    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (minInput === '') next.delete('min_price');
      else next.set('min_price', minInput);
      if (maxInput === '') next.delete('max_price');
      else next.set('max_price', maxInput);
      next.delete('page');
      setSearchParams(next);
    }, 350);

    return () => clearTimeout(timer);
  }, [minInput, maxInput]);

  function fetchProducts(signal) {
    setLoading(true);
    setError('');
    const qs = new URLSearchParams();
    if (search) qs.set('search', search);
    if (category) qs.set('category', category);
    if (sort) qs.set('sort', sort);
    if (minPrice) qs.set('min_price', minPrice);
    if (maxPrice) qs.set('max_price', maxPrice);
    if (inStock) qs.set('in_stock', 'true');
    qs.set('page', String(page));
    qs.set('limit', '12');
    qs.set('local_date', getLocalDateYYYYMMDD());

    api
      .get(`/store/products?${qs.toString()}`, { signal })
      .then((res) => {
        setProducts(res.products || []);
        setTotal(res.total || 0);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Failed to load products');
          setProducts([]);
          setTotal(0);
        }
      })
      .finally(() => {
        if (!signal?.aborted) setLoading(false);
      });
  }

  useEffect(() => {
    const controller = new AbortController();
    fetchProducts(controller.signal);
    return () => controller.abort();
  }, [search, category, sort, minPrice, maxPrice, inStock, page]);

  function updateParam(key, value) {
    const next = new URLSearchParams(searchParams);
    if (!value) next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  }

  function clearFilters() {
    setSearchInput('');
    setMinInput('');
    setMaxInput('');
    setPriceError('');
    setSearchParams({});
  }

  const totalPages = Math.max(1, Math.ceil(total / 12));
  const activeCategoryObj = categories.find((c) => c.slug === category || c.id === category);

  const filterControls = (
    <div className="space-y-5">
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6C7167]">Categories</h3>
        <div className="mt-2.5 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => {
              updateParam('category', '');
              setMobileFiltersOpen(false);
            }}
            className={`rounded-lg px-3 py-1.5 text-left text-sm transition-colors ${
              !category ? 'bg-[#254C2B] font-medium text-white' : 'text-[#292D27] hover:bg-[#EEF2E5]'
            }`}
          >
            All Beverages
          </button>
          {categories.map((c) => {
            const isSelected = category === c.slug || category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  updateParam('category', c.slug);
                  setMobileFiltersOpen(false);
                }}
                className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-left text-sm transition-colors ${
                  isSelected
                    ? 'bg-[#254C2B] font-medium text-white'
                    : 'text-[#292D27] hover:bg-[#EEF2E5]'
                }`}
              >
                <span>{c.name}</span>
                <span className="text-xs opacity-75 tabular-nums">{c.product_count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6C7167]">Price Range (₹)</h3>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            placeholder="Min"
            aria-label="Minimum price"
            value={minInput}
            onChange={(e) => setMinInput(e.target.value)}
            className="h-9 rounded-lg border border-[#E7E6DA] bg-white px-2.5 text-sm focus:border-[#254C2B] focus:outline-none"
          />
          <input
            type="number"
            min="0"
            placeholder="Max"
            aria-label="Maximum price"
            value={maxInput}
            onChange={(e) => setMaxInput(e.target.value)}
            className="h-9 rounded-lg border border-[#E7E6DA] bg-white px-2.5 text-sm focus:border-[#254C2B] focus:outline-none"
          />
        </div>
        {priceError && <p className="mt-1.5 text-xs text-red-700">{priceError}</p>}
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-[#292D27]">
        <input
          type="checkbox"
          checked={inStock}
          onChange={(e) => updateParam('in_stock', e.target.checked ? 'true' : '')}
          className="h-4 w-4 rounded border-[#E7E6DA] text-[#254C2B]"
        />
        In Stock Only
      </label>

      {(search || category || minPrice || maxPrice || inStock) && (
        <button
          type="button"
          onClick={clearFilters}
          className="w-full rounded-full border border-[#254C2B] py-2 text-xs font-semibold text-[#254C2B] transition-colors hover:bg-[#EEF2E5]"
        >
          Clear Filters
        </button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-col gap-4 border-b border-[#E7E6DA] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif-store text-3xl text-[#193A22] sm:text-4xl">
            {activeCategoryObj?.name || 'Shop All Beverages'}
          </h1>
          <p className="mt-1 text-sm text-[#6C7167]">
            {total} {total === 1 ? 'product' : 'products'} available
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#6C7167]" />
            <input
              type="text"
              placeholder="Search juices..."
              aria-label="Search products"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="h-9 w-52 rounded-full border border-[#E7E6DA] bg-white pr-8 pl-9 text-sm focus:border-[#254C2B] focus:outline-none sm:w-60"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchInput('');
                  updateParam('search', '');
                }}
                className="absolute inset-y-0 right-2.5 flex items-center text-[#6C7167] hover:text-[#292D27]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="h-9 rounded-full border border-[#E7E6DA] bg-white px-3.5 text-sm text-[#292D27] focus:border-[#254C2B] focus:outline-none"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
            <option value="name_desc">Name: Z to A</option>
          </select>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E7E6DA] bg-white px-3.5 text-sm lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchProducts()}
            className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-red-800 shadow-xs"
          >
            Retry
          </button>
        </div>
      )}

      {/* Seasonal Juices Section (shown when active seasonal juices are in season) */}
      {seasonalProducts.length > 0 && (
        <section className="mb-8 rounded-3xl border border-[#E7E6DA] bg-gradient-to-br from-[#FAF8F1] via-white to-[#EEF2E5]/65 p-5 shadow-2xs sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6F963C]/30 bg-[#EEF2E5] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#254C2B]">
                <Sparkles className="h-3 w-3 text-[#6F963C]" />
                Limited Harvest
              </span>
              <h2 className="mt-1.5 font-serif-store text-2xl text-[#193A22] sm:text-3xl">
                Seasonal Juices
              </h2>
              <p className="text-xs text-[#6C7167]">
                Freshly pressed seasonal favourites available for a limited time.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 justify-items-center gap-4 md:grid-cols-3 xl:grid-cols-4 xl:justify-items-start">
            {seasonalProducts.map((product) => (
              <ProductCard key={`seasonal-${product.id}`} product={product} />
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <aside className="hidden w-56 shrink-0 lg:block">{filterControls}</aside>

        <div className="min-w-0 flex-1">
          {loading ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div
                  key={n}
                  className="h-[360px] w-full max-w-[260px] animate-pulse rounded-[15px] border border-[#E7E6DA] bg-white"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E7E6DA] bg-white p-12 text-center">
              <Package className="mx-auto h-10 w-10 text-[#6C7167]/50" />
              <h2 className="mt-3 text-base font-semibold text-[#292D27]">No matching beverages found</h2>
              <p className="mt-1 text-sm text-[#6C7167]">
                {category
                  ? 'No active products match this category and your current filters.'
                  : 'Try adjusting your search or filter selections.'}
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-full bg-[#254C2B] px-5 py-2 text-xs font-semibold text-white"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 justify-items-center gap-4 md:grid-cols-3 xl:grid-cols-4 xl:justify-items-start">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateParam('page', String(page - 1))}
                    className="rounded-full border border-[#E7E6DA] bg-white px-4 py-1.5 text-xs font-medium disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="text-xs text-[#6C7167]">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => updateParam('page', String(page + 1))}
                    className="rounded-full border border-[#E7E6DA] bg-white px-4 py-1.5 text-xs font-medium disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex justify-end lg:hidden">
          <div className="fixed inset-0 bg-black/45" onClick={() => setMobileFiltersOpen(false)} />
          <div className="relative z-10 w-80 max-w-[85vw] overflow-y-auto bg-[#FAF8F1] p-5">
            <div className="mb-4 flex items-center justify-between border-b border-[#E7E6DA] pb-3">
              <h2 className="font-serif-store text-lg text-[#193A22]">Filter Beverages</h2>
              <button type="button" onClick={() => setMobileFiltersOpen(false)} aria-label="Close filters">
                <X className="h-5 w-5" />
              </button>
            </div>
            {filterControls}
          </div>
        </div>
      )}
    </div>
  );
}
