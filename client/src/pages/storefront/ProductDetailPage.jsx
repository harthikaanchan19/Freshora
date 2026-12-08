import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Heart,
  Leaf,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Star,
  Zap,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import ProductCard from '../../components/storefront/ProductCard';

const INFO_TABS = [
  { id: 'description', label: 'Description' },
  { id: 'ingredients', label: 'Ingredients' },
  { id: 'nutrition', label: 'Nutrition Information' },
  { id: 'storage', label: 'Storage Instructions' },
];

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addItem, setDrawerOpen } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { isAuthenticated } = useCustomerAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [activeInfoTab, setActiveInfoTab] = useState('description');

  // Review form
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');
  const [reviewErr, setReviewErr] = useState('');

  async function loadProduct() {
    setLoading(true);
    setError('');
    try {
      const now = new Date();
      const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')}`;
      const res = await api.get(`/store/products/${slug}?local_date=${localDate}`);
      setData(res);
      const variants = res.product?.product_variants || [];
      const def =
        variants.find((v) => v.is_default && Number(v.stock_quantity) > 0) ||
        variants.find((v) => Number(v.stock_quantity) > 0) ||
        variants.find((v) => v.is_default) ||
        variants[0];
      setSelectedVariantId(def?.id || null);
      setSelectedImageIdx(0);
      setQuantity(1);
      setActiveInfoTab('description');
    } catch (err) {
      setError(err.message || 'Product not found');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProduct();
  }, [slug]);

  async function handleReviewSubmit(e) {
    e.preventDefault();
    setReviewMsg('');
    setReviewErr('');
    try {
      await api.post('/customer/reviews', {
        product_id: data.product.id,
        rating,
        title: reviewTitle,
        comment: reviewComment,
      });
      setReviewMsg('Thank you! Your review has been submitted for moderation.');
      setReviewTitle('');
      setReviewComment('');
    } catch (err) {
      setReviewErr(err.message || 'Could not submit review');
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="mb-6 h-4 w-48 animate-pulse rounded bg-[#E7E6DA]" />
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="h-[440px] animate-pulse rounded-[20px] bg-[#EEF2E5] lg:col-span-6" />
          <div className="h-[440px] animate-pulse rounded-[20px] bg-white lg:col-span-6" />
        </div>
      </div>
    );
  }

  if (error || !data?.product) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="font-serif-store text-3xl text-[#193A22]">Product Not Found</h1>
        <p className="mt-2 text-sm text-[#6C7167]">{error}</p>
        <Link
          to="/shop"
          className="mt-6 inline-block rounded-full bg-[#254C2B] px-6 py-2.5 text-sm font-semibold text-white"
        >
          Back to Shop All
        </Link>
      </div>
    );
  }

  const { product, reviews = [], reviewSummary, relatedProducts = [] } = data;
  const media = product.product_media || [];
  const variants = product.product_variants || [];
  const selectedVariant = variants.find((v) => v.id === selectedVariantId) || variants[0];
  const activeImg = media[selectedImageIdx] || media[0];
  const wishlisted = isWishlisted(product.id);

  const sellingPrice = selectedVariant ? Number(selectedVariant.selling_price) : null;
  const mrp = selectedVariant?.mrp ? Number(selectedVariant.mrp) : null;
  const hasDiscount = mrp !== null && sellingPrice !== null && mrp > sellingPrice;
  const discountPct = hasDiscount ? Math.round(((mrp - sellingPrice) / mrp) * 100) : 0;
  const inStock = selectedVariant && selectedVariant.stock_quantity > 0;

  const categoryNames = (product.product_categories || [])
    .map((pc) => pc.categories?.name)
    .filter(Boolean);

  const ingredientsList = (product.product_ingredients || [])
    .map((pi) => pi.ingredients?.name)
    .filter(Boolean);

  const hasNutrition =
    product.nutrition_info &&
    (typeof product.nutrition_info === 'string'
      ? product.nutrition_info.trim().length > 0
      : Object.keys(product.nutrition_info).length > 0);

  const filteredRelated = relatedProducts
    .filter((p) => p.id !== product.id && (p.product_variants || []).some((v) => v.stock_quantity > 0))
    .slice(0, 4);

  function handleBuyNow() {
    if (!inStock) return;
    addItem(product, selectedVariant, quantity);
    setDrawerOpen(false);
    navigate('/checkout');
  }

  return (
    <div className="animate-hero-bottle mx-auto max-w-7xl space-y-12 px-4 py-6 sm:px-6 lg:py-10">
      {/* 1. Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#6C7167]">
        <Link to="/" className="transition-colors hover:text-[#254C2B]">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link to="/shop" className="transition-colors hover:text-[#254C2B]">
          Shop All
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-medium text-[#292D27]">{product.name}</span>
      </nav>

      {/* 2. Main Two-Column Product Section */}
      <div className="grid items-start gap-8 md:grid-cols-12 lg:gap-12">
        {/* Left: Product Image Gallery */}
        <div className="space-y-3 md:col-span-5 lg:col-span-6">
          <div className="flex h-[340px] items-center justify-center overflow-hidden rounded-[20px] border border-[#E7E6DA] bg-[#EEF2E5] p-6 shadow-xs sm:h-[430px] lg:h-[500px]">
            {activeImg?.public_url ? (
              <img
                src={activeImg.public_url}
                alt={activeImg.alt_text || product.name}
                className="h-full w-full object-contain drop-shadow-[0_20px_28px_rgba(25,58,34,0.14)] transition-opacity duration-200"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-[#6C7167]">
                <Package className="h-16 w-16 opacity-35" />
              </div>
            )}
          </div>

          {media.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {media.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 bg-[#EEF2E5] p-1.5 transition-colors ${
                    idx === selectedImageIdx ? 'border-[#254C2B]' : 'border-[#E7E6DA] hover:border-[#6F963C]'
                  }`}
                >
                  <img
                    src={m.public_url}
                    alt={m.alt_text || product.name}
                    className="h-full w-full object-contain"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Product Information (Exact Ordered Hierarchy) */}
        <div className="space-y-5 md:col-span-7 lg:col-span-6">
          {/* 1. Category label */}
          {categoryNames.length > 0 && (
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6F963C]">
              {categoryNames.join(' • ')}
            </p>
          )}

          {/* 2. Product name */}
          <h1 className="font-serif-store text-3xl leading-tight text-[#193A22] sm:text-4xl lg:text-[42px]">
            {product.name}
          </h1>

          {/* 3. Rating and review count only if actual review data exists */}
          {reviewSummary?.count > 0 && (
            <div className="flex items-center gap-1.5 text-sm">
              <Star className="h-4 w-4 fill-[#F39A35] text-[#F39A35]" />
              <span className="font-semibold text-[#292D27]">{reviewSummary.averageRating}</span>
              <span className="text-[#6C7167]">
                ({reviewSummary.count} {reviewSummary.count === 1 ? 'review' : 'reviews'})
              </span>
            </div>
          )}

          {/* 4. Short product description */}
          {product.short_description && (
            <p className="text-sm leading-relaxed text-[#6C7167] sm:text-base">
              {product.short_description}
            </p>
          )}

          {/* 5, 6, 7. Selling price, MRP strikethrough, Discount % */}
          <div className="flex flex-wrap items-baseline gap-3 pt-1 tabular-nums">
            {sellingPrice !== null && (
              <span className="text-3xl font-semibold text-[#254C2B]">
                ₹{sellingPrice.toFixed(2)}
              </span>
            )}
            {hasDiscount && (
              <>
                <span className="text-lg text-[#6C7167] line-through">₹{mrp.toFixed(2)}</span>
                <span className="rounded-full bg-[#EEF2E5] px-3 py-0.5 text-xs font-semibold text-[#254C2B]">
                  {discountPct}% OFF
                </span>
              </>
            )}
          </div>

          {/* 8. Stock availability badge */}
          {selectedVariant && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold ${
                  inStock ? 'bg-[#EEF2E5] text-[#254C2B]' : 'bg-red-50 text-red-700'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${inStock ? 'bg-[#6F963C]' : 'bg-red-600'}`} />
                {inStock ? `In Stock (${selectedVariant.stock_quantity} available)` : 'Out of Stock'}
              </span>
              <span className="font-mono text-[#6C7167]">SKU: {selectedVariant.sku}</span>
            </div>
          )}

          {/* 9. Available bottle-size / variant selection */}
          {variants.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#6C7167]">
                Select Bottle Size
              </p>
              <div className="flex flex-wrap gap-2">
                {variants.map((v) => {
                  const selected = v.id === selectedVariant?.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(v.id);
                        setQuantity(1);
                      }}
                      className={`rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                        selected
                          ? 'border-[#254C2B] bg-[#254C2B] text-white'
                          : 'border-[#E7E6DA] bg-white text-[#292D27] hover:bg-[#EEF2E5]'
                      } ${v.stock_quantity === 0 ? 'opacity-50' : ''}`}
                    >
                      {v.variant_label}
                      {v.volume_ml ? ` (${v.volume_ml} ml)` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 10, 11, 12, 13. Quantity Selector + Add to Cart + Buy Now + Wishlist */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-3">
              <div className="inline-flex h-12 items-center rounded-full border border-[#E7E6DA] bg-white px-2">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2 text-[#292D27] hover:text-[#254C2B]"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-sm font-semibold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() =>
                    setQuantity((q) =>
                      selectedVariant ? Math.min(selectedVariant.stock_quantity || 1, q + 1) : q + 1
                    )
                  }
                  className="p-2 text-[#292D27] hover:text-[#254C2B]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={!inStock}
                onClick={() => addItem(product, selectedVariant, quantity)}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#254C2B] px-6 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#193A22] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ShoppingCart className="h-4 w-4" />
                {inStock ? 'Add to Cart' : 'Out of Stock'}
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id, { product, variantId: selectedVariant?.id || null })}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border transition-colors ${
                  wishlisted
                    ? 'border-[#C94D62]/40 bg-[#C94D62]/10 text-[#C94D62]'
                    : 'border-[#E7E6DA] bg-white text-[#254C2B] hover:bg-[#EEF2E5]'
                }`}
              >
                <Heart className={`h-5 w-5 ${wishlisted ? 'fill-[#C94D62]' : ''}`} />
              </button>
            </div>

            {inStock && (
              <button
                type="button"
                onClick={handleBuyNow}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[#254C2B] bg-white px-6 text-sm font-semibold text-[#254C2B] transition-colors hover:bg-[#EEF2E5]"
              >
                <Zap className="h-4 w-4" />
                Buy Now
              </button>
            )}
          </div>

          {/* 4. Compact Product Highlights */}
          <div className="grid grid-cols-3 gap-2.5 border-t border-[#E7E6DA] pt-4 text-center text-xs text-[#292D27]">
            <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-[#EEF2E5]/70 px-2 py-3">
              <Leaf className="h-4 w-4 text-[#6F963C]" />
              <span className="font-medium">Fresh Ingredients</span>
            </div>
            <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-[#EEF2E5]/70 px-2 py-3">
              <ShieldCheck className="h-4 w-4 text-[#6F963C]" />
              <span className="font-medium">Quality Packaging</span>
            </div>
            <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-[#EEF2E5]/70 px-2 py-3">
              <Clock className="h-4 w-4 text-[#6F963C]" />
              <span className="font-medium">Freshness Information</span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Product Information Tabs */}
      <section className="rounded-[20px] border border-[#E7E6DA] bg-white p-5 shadow-xs sm:p-8">
        <div className="no-scrollbar flex gap-2 overflow-x-auto border-b border-[#E7E6DA] pb-3">
          {INFO_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveInfoTab(tab.id)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                activeInfoTab === tab.id
                  ? 'bg-[#254C2B] text-white'
                  : 'text-[#6C7167] hover:bg-[#EEF2E5] hover:text-[#254C2B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="pt-5 text-sm leading-relaxed text-[#292D27]">
          {activeInfoTab === 'description' && (
            <p className="whitespace-pre-line text-[#6C7167]">
              {product.full_description || product.short_description || 'Information coming soon.'}
            </p>
          )}

          {activeInfoTab === 'ingredients' && (
            <div className="space-y-2">
              {ingredientsList.length > 0 ? (
                <p className="text-[#6C7167]">{ingredientsList.join(', ')}</p>
              ) : (
                <p className="text-[#6C7167]">Information coming soon.</p>
              )}
              {product.allergen_info && (
                <p className="text-xs font-medium text-amber-800">
                  Allergen Information: {product.allergen_info}
                </p>
              )}
            </div>
          )}

          {activeInfoTab === 'nutrition' && (
            <div>
              {!hasNutrition ? (
                <p className="text-[#6C7167]">Information coming soon.</p>
              ) : typeof product.nutrition_info === 'string' ? (
                <p className="text-[#6C7167]">{product.nutrition_info}</p>
              ) : (
                <dl className="max-w-md divide-y divide-[#E7E6DA]">
                  {Object.entries(product.nutrition_info).map(([k, v]) => (
                    <div key={k} className="flex justify-between py-2">
                      <dt className="capitalize text-[#6C7167]">{k.replace(/_/g, ' ')}</dt>
                      <dd className="font-medium text-[#193A22] tabular-nums">{String(v)}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          )}

          {activeInfoTab === 'storage' && (
            <div className="space-y-2 text-[#6C7167]">
              {product.storage_instructions || product.shelf_life_info || product.freshness_info ? (
                <>
                  {product.storage_instructions && (
                    <p>
                      <strong className="text-[#292D27]">Storage:</strong> {product.storage_instructions}
                    </p>
                  )}
                  {product.shelf_life_info && (
                    <p>
                      <strong className="text-[#292D27]">Shelf Life:</strong> {product.shelf_life_info}
                    </p>
                  )}
                  {product.freshness_info && (
                    <p>
                      <strong className="text-[#292D27]">Freshness:</strong> {product.freshness_info}
                    </p>
                  )}
                </>
              ) : (
                <p>Information coming soon.</p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Customer Reviews Section */}
      <section className="border-t border-[#E7E6DA] pt-8">
        <h2 className="font-serif-store text-2xl text-[#193A22]">Customer Reviews</h2>
        <div className="mt-5 grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {reviews.length === 0 ? (
              <p className="text-sm text-[#6C7167]">No approved reviews for this beverage yet.</p>
            ) : (
              reviews.map((r) => (
                <div key={r.id} className="rounded-2xl border border-[#E7E6DA] bg-white p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      {Array.from({ length: r.rating }).map((_, i) => (
                        <Star key={i} className="h-4 w-4 fill-[#F39A35] text-[#F39A35]" />
                      ))}
                    </div>
                    {r.is_verified_purchase && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#254C2B]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Verified Purchase
                      </span>
                    )}
                  </div>
                  {r.title && <h3 className="mt-2 text-sm font-semibold text-[#292D27]">{r.title}</h3>}
                  {r.comment && <p className="mt-1 text-sm text-[#6C7167]">{r.comment}</p>}
                  <p className="mt-2 text-xs text-[#6C7167]">
                    {r.customers?.full_name || 'Customer'} •{' '}
                    {new Date(r.created_at).toLocaleDateString('en-IN')}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#E7E6DA] bg-white p-5">
              <h3 className="text-base font-semibold text-[#193A22]">Write a Review</h3>
              {!isAuthenticated ? (
                <p className="mt-2 text-sm text-[#6C7167]">
                  Please{' '}
                  <Link to="/login" className="font-semibold text-[#254C2B] underline">
                    sign in
                  </Link>{' '}
                  to submit a review.
                </p>
              ) : (
                <form onSubmit={handleReviewSubmit} className="mt-4 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#6C7167]">Rating</label>
                    <select
                      value={rating}
                      onChange={(e) => setRating(Number(e.target.value))}
                      className="mt-1 h-10 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} Stars
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    placeholder="Review title (optional)"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm"
                  />
                  <textarea
                    placeholder="Share your experience..."
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    className="min-h-[80px] w-full rounded-xl border border-[#E7E6DA] p-3 text-sm"
                  />
                  {reviewMsg && <p className="text-xs text-[#254C2B]">{reviewMsg}</p>}
                  {reviewErr && <p className="text-xs text-red-700">{reviewErr}</p>}
                  <button
                    type="submit"
                    className="h-10 w-full rounded-full bg-[#254C2B] text-xs font-semibold text-white hover:bg-[#193A22]"
                  >
                    Submit Review
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Related Products ("You May Also Like") */}
      {filteredRelated.length > 0 && (
        <section className="border-t border-[#E7E6DA] pt-8">
          <h2 className="mb-6 font-serif-store text-2xl text-[#193A22]">You May Also Like</h2>
          <div className="grid grid-cols-2 justify-items-center gap-4 md:grid-cols-4 md:justify-items-start">
            {filteredRelated.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
