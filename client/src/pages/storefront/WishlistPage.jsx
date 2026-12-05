import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Eye, Heart, Package, ShoppingBag, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useWishlist } from '../../context/WishlistContext';
import { useCart } from '../../context/CartContext';
import { useCustomerAuth } from '../../context/CustomerAuthContext';

export default function WishlistPage() {
  const { isAuthenticated } = useCustomerAuth();
  const { wishlistedIds, serverItems, toggleWishlist } = useWishlist();
  const { addItem, setDrawerOpen } = useCart();
  const [guestProducts, setGuestProducts] = useState([]);
  const [loadingGuest, setLoadingGuest] = useState(false);

  useEffect(() => {
    if (!isAuthenticated && wishlistedIds.length > 0) {
      setLoadingGuest(true);
      api
        .get('/store/products?limit=100')
        .then((res) => {
          const all = res.products || [];
          setGuestProducts(all.filter((p) => wishlistedIds.includes(p.id)));
        })
        .catch(() => {})
        .finally(() => setLoadingGuest(false));
    } else if (!isAuthenticated) {
      setGuestProducts([]);
    }
  }, [isAuthenticated, wishlistedIds.join(',')]);

  const items = isAuthenticated
    ? serverItems
        .map((row) => ({
          product: row.products,
          preferredVariantId: row.variant_id || null,
        }))
        .filter((entry) => Boolean(entry.product))
    : guestProducts.map((product) => ({ product, preferredVariantId: null }));

  function handleAddToCart(product, variant) {
    if (!variant || variant.stock_quantity <= 0) return;
    const media = product.product_media || [];
    const primary = media.find((m) => m.is_primary) || media[0];
    addItem({
      product_id: product.id,
      variant_id: variant.id,
      product_name: product.name,
      slug: product.slug,
      variant_label: variant.variant_label,
      unit_price: Number(variant.selling_price),
      image_url: primary?.public_url || product.image_url || null,
      quantity: 1,
      stock_quantity: variant.stock_quantity,
    });
    setDrawerOpen(true);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#E7E6DA] pb-5">
        <div>
          <h1 className="font-serif-store text-3xl text-[#193A22] sm:text-4xl">My Wishlist</h1>
          <p className="mt-1 text-sm text-[#6C7167]">
            Your saved FRESHORA juices and cold-pressed favourites.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-[#E7E6DA] bg-[#EEF2E5] px-4 py-1.5 text-xs font-semibold text-[#254C2B]">
          <Heart className="h-3.5 w-3.5 fill-[#C94D62] text-[#C94D62]" />
          {items.length} {items.length === 1 ? 'saved product' : 'saved products'}
        </span>
      </div>

      {loadingGuest && items.length === 0 ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-88 animate-pulse rounded-2xl border border-[#E7E6DA] bg-white" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#E7E6DA] bg-white px-6 py-16 text-center shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EEF2E5] text-[#254C2B]">
            <Heart className="h-7 w-7 text-[#6F963C]" />
          </div>
          <h2 className="font-serif-store mt-4 text-2xl text-[#193A22]">
            Your wishlist is waiting for something fresh!
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#6C7167]">
            Tap the heart icon on any juice or smoothie to save it here for quick ordering later.
          </p>
          <Link
            to="/shop"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-[#254C2B] px-7 text-xs font-semibold text-white transition-colors hover:bg-[#193A22]"
          >
            Shop Juices
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {items.map(({ product: p, preferredVariantId }) => {
            const variants = (p.product_variants || []).filter((v) => v.is_active !== false);
            const activeVariant =
              variants.find((v) => v.id === preferredVariantId) ||
              variants.find((v) => v.is_default) ||
              variants[0];
            const media = p.product_media || [];
            const primary = media.find((m) => m.is_primary) || media[0];
            const imgUrl = primary?.public_url || p.image_url || null;

            const sellingPrice = activeVariant ? Number(activeVariant.selling_price) : null;
            const mrp = activeVariant?.mrp ? Number(activeVariant.mrp) : null;
            const hasDiscount = mrp !== null && sellingPrice !== null && mrp > sellingPrice;
            const inStock = activeVariant ? activeVariant.stock_quantity > 0 : false;

            return (
              <article
                key={p.id}
                className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E7E6DA] bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                {/* Product Image + Availability Badge */}
                <div className="relative h-52 w-full overflow-hidden bg-[#FAF8F1] p-3">
                  <Link to={`/product/${p.slug}`} className="flex h-full w-full items-center justify-center">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={primary?.alt_text || p.name}
                        className="h-full w-full object-contain transition-transform duration-300 hover:scale-[1.03]"
                      />
                    ) : (
                      <Package className="h-10 w-10 text-[#6C7167]/40" />
                    )}
                  </Link>

                  <span
                    className={`absolute top-3 left-3 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      inStock
                        ? 'bg-[#EEF2E5] text-[#254C2B]'
                        : 'bg-[#292D27]/85 text-white'
                    }`}
                  >
                    {inStock ? 'In Stock' : 'Out of Stock'}
                  </span>

                  <button
                    type="button"
                    onClick={() => toggleWishlist(p.id)}
                    aria-label="Remove from wishlist"
                    title="Remove from wishlist"
                    className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full border border-[#E7E6DA] bg-white/95 text-[#6C7167] shadow-xs transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Product Info & Actions */}
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <Link to={`/product/${p.slug}`} className="block">
                      <h2 className="line-clamp-1 text-base font-semibold text-[#193A22] hover:text-[#254C2B]">
                        {p.name}
                      </h2>
                    </Link>

                    {activeVariant?.variant_label && (
                      <p className="mt-1 text-xs font-medium text-[#6F963C]">
                        {activeVariant.variant_label}
                      </p>
                    )}

                    <div className="mt-2.5 flex items-baseline gap-2 tabular-nums">
                      {sellingPrice !== null ? (
                        <>
                          <span className="text-lg font-semibold text-[#193A22]">
                            ₹{sellingPrice.toFixed(2)}
                          </span>
                          {hasDiscount && (
                            <span className="text-xs text-[#6C7167] line-through">
                              ₹{mrp.toFixed(2)}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-[#6C7167]">Unavailable</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 space-y-2 border-t border-[#E7E6DA] pt-3.5">
                    <button
                      type="button"
                      disabled={!inStock}
                      onClick={() => handleAddToCart(p, activeVariant)}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#254C2B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#193A22] disabled:cursor-not-allowed disabled:bg-[#E7E6DA] disabled:text-[#6C7167]"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      {inStock ? 'Add to Cart' : 'Out of Stock'}
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        to={`/product/${p.slug}`}
                        className="flex h-9 items-center justify-center gap-1.5 rounded-full border border-[#E7E6DA] bg-[#FAF8F1] text-xs font-medium text-[#292D27] transition-colors hover:bg-[#EEF2E5]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View Details
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(p.id)}
                        className="flex h-9 items-center justify-center gap-1.5 rounded-full border border-[#E7E6DA] bg-white text-xs font-medium text-red-700 transition-colors hover:border-red-200 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
