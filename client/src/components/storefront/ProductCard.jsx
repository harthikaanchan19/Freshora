import { Heart, Package, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useWishlist } from '../../context/WishlistContext';

export default function ProductCard({ product }) {
  const { isWishlisted, toggleWishlist } = useWishlist();

  const variants = product.product_variants || [];
  const defaultVariant = variants.find((v) => v.is_default) || variants[0];
  const thumb = product.product_media?.find((m) => m.is_primary) || product.product_media?.[0];

  const sellingPrice = defaultVariant ? Number(defaultVariant.selling_price) : null;
  const mrp = defaultVariant?.mrp ? Number(defaultVariant.mrp) : null;
  const hasDiscount = mrp !== null && sellingPrice !== null && mrp > sellingPrice;
  const discountPct = hasDiscount ? Math.round(((mrp - sellingPrice) / mrp) * 100) : 0;
  const inStock = variants.some((v) => v.stock_quantity > 0);
  const wishlisted = isWishlisted(product.id);

  return (
    <article className="group flex h-full w-full max-w-[260px] flex-col overflow-hidden rounded-[15px] border border-[#E7E6DA] bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* Compact Image Area (195px) */}
      <div className="relative h-[195px] w-full overflow-hidden bg-[#FAF8F1] p-2">
        <Link to={`/product/${product.slug}`} className="flex h-full w-full items-center justify-center">
          {thumb?.public_url ? (
            <img
              src={thumb.public_url}
              alt={thumb.alt_text || product.name}
              loading="lazy"
              className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[#6C7167]">
              <Package className="h-9 w-9 opacity-40" />
            </div>
          )}
        </Link>

        {/* Out-of-Stock Badge (Top-Left) */}
        {!inStock && (
          <span className="absolute top-2.5 left-2.5 rounded-full bg-[#292D27]/85 px-2.5 py-0.5 text-[10px] font-semibold text-white">
            Out of Stock
          </span>
        )}

        {/* Wishlist Heart (Top-Right) */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.id, { product, variantId: defaultVariant?.id || null })}
          aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full border border-[#E7E6DA] bg-white/95 text-[#254C2B] shadow-xs transition-colors hover:bg-[#EEF2E5]"
        >
          <Heart className={`h-3.5 w-3.5 ${wishlisted ? 'fill-[#C94D62] text-[#C94D62]' : ''}`} />
        </button>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div className="space-y-1">
          <Link to={`/product/${product.slug}`} className="block">
            <h3 className="line-clamp-1 text-sm font-semibold text-[#254C2B] group-hover:text-[#193A22]">
              {product.name}
            </h3>
          </Link>

          <p className="line-clamp-2 min-h-[32px] text-xs leading-snug text-[#6C7167]">
            {product.short_description || ''}
          </p>

          {defaultVariant && (
            <p className="pt-0.5 text-[11px] font-medium text-[#6F963C]">
              {defaultVariant.variant_label}
              {variants.length > 1 ? ` • +${variants.length - 1} sizes` : ''}
            </p>
          )}
          {Number(product.review_count) > 0 && product.average_rating !== null && (
            <div className="flex items-center gap-1 pt-0.5 text-[11px]">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span className="font-semibold text-[#292D27]">{product.average_rating}</span>
              <span className="text-[#6C7167]">({product.review_count})</span>
            </div>
          )}
        </div>

        <div className="mt-3 space-y-2.5">
          {/* Price, MRP & Discount */}
          <div className="flex flex-wrap items-baseline gap-1.5 tabular-nums">
            {sellingPrice !== null ? (
              <>
                <span className="text-base font-semibold text-[#193A22]">
                  ₹{sellingPrice.toFixed(2)}
                </span>
                {hasDiscount && (
                  <>
                    <span className="text-xs text-[#6C7167] line-through">₹{mrp.toFixed(2)}</span>
                    <span className="rounded-full bg-[#EEF2E5] px-2 py-0.5 text-[10px] font-semibold text-[#254C2B]">
                      {discountPct}% OFF
                    </span>
                  </>
                )}
              </>
            ) : (
              <span className="text-xs text-[#6C7167]">Unavailable</span>
            )}
          </div>

          {/* Full-width View Details */}
          <Link
            to={`/product/${product.slug}`}
            className="flex h-9 w-full items-center justify-center rounded-full bg-[#254C2B] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#193A22]"
          >
            View Details
          </Link>
        </div>
      </div>
    </article>
  );
}
