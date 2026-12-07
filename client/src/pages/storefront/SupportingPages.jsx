import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Leaf } from 'lucide-react';
import { api } from '../../lib/api';
export { default as AboutPage } from './AboutPage';

export function BenefitsPage() {
  const [ingredients, setIngredients] = useState([]);
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  useEffect(() => {
    api.get('/store/ingredients').then((res) => setIngredients(res.ingredients || [])).catch(() => {});
    api
      .get('/store/products?limit=24')
      .then((res) => setProducts(res.products || []))
      .catch(() => {})
      .finally(() => setLoadingProducts(false));
  }, []);

  return (
    <div className="bg-[#FAF8F1]">
      {/* Cinematic Ingredient Bottle Showcase */}
      <section className="border-b border-[#E7E6DA] bg-gradient-to-b from-[#FAF8F1] to-[#EEF2E5]/45 py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6F963C]/30 bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#254C2B]">
              <Leaf className="h-3.5 w-3.5 text-[#6F963C]" />
              Fresh Juice. Real Goodness.
            </span>
            <h1 className="mt-3 font-serif-store text-3xl text-[#193A22] sm:text-5xl">
              Fresh Ingredients. Beautifully Bottled.
            </h1>
            <p className="mt-3 text-sm text-[#6C7167] sm:text-base">
              Discover the fresh ingredients behind your favourite FRESHORA drinks.
            </p>
          </div>

          {loadingProducts ? (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-88 animate-pulse rounded-3xl border border-[#E7E6DA] bg-white/70"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="mt-10 rounded-3xl border border-dashed border-[#E7E6DA] bg-white p-10 text-center text-sm text-[#6C7167]">
              Our fresh bottled collection will appear here soon.
            </div>
          ) : (
            <div className="mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-3">
              {products.map((product) => {
                const primaryMedia =
                  (product.product_media || []).find((m) => m.is_primary) || product.product_media?.[0];
                const imageUrl = primaryMedia?.public_url || '/assets/bottle-mango.png';
                const linkedIngredients = (product.product_ingredients || [])
                  .map((pi) => pi.ingredients?.name)
                  .filter(Boolean);
                const description =
                  product.short_description?.trim() ||
                  (linkedIngredients.length > 0
                    ? `Crafted with ${linkedIngredients.join(', ')}.`
                    : 'Freshly bottled FRESHORA beverage.');

                return (
                  <Link
                    key={product.id}
                    to={`/product/${product.slug}`}
                    className="group relative flex min-w-[265px] snap-center flex-col overflow-hidden rounded-3xl border border-[#E7E6DA] bg-white p-5 shadow-2xs transition-all duration-300 hover:-translate-y-1.5 hover:border-[#6F963C]/40 hover:shadow-lg sm:min-w-0"
                  >
                    {/* Studio Stage with Subtle Spotlight */}
                    <div className="relative flex h-56 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-[#FAF8F1] via-[#EEF2E5]/60 to-[#E7E6DA]/40 p-4">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(111,150,60,0.18),transparent_68%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                      />
                      <img
                        src={imageUrl}
                        alt={product.name}
                        loading="lazy"
                        decoding="async"
                        className="relative z-10 h-44 w-auto object-contain drop-shadow-[0_12px_18px_rgba(25,58,34,0.18)] transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-105"
                      />
                    </div>

                    <div className="mt-4 flex flex-1 flex-col justify-between">
                      <div>
                        <h2 className="font-serif-store text-xl text-[#193A22] group-hover:text-[#254C2B]">
                          {product.name}
                        </h2>
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#6C7167]">
                          {description}
                        </p>
                      </div>

                      <div className="mt-4 pt-1">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#254C2B]/25 bg-transparent px-4 py-1.5 text-xs font-semibold text-[#254C2B] transition-colors group-hover:border-[#254C2B] group-hover:bg-[#EEF2E5]">
                          Explore Product
                          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Existing Verified Ingredients & Transparency Section */}
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-12 sm:px-6">
        <div>
          <h2 className="font-serif-store text-3xl text-[#193A22]">Ingredients &amp; Transparency</h2>
          <p className="mt-2 text-sm text-[#6C7167]">
            Verified ingredients used across our fresh beverage range.
          </p>
        </div>
        {ingredients.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E7E6DA] bg-white p-10 text-center text-sm text-[#6C7167]">
            Ingredient details will appear here as they are published by our team.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ingredients.map((ing) => (
              <div key={ing.id} className="rounded-2xl border border-[#E7E6DA] bg-white p-5">
                <div className="flex items-center gap-2 text-[#254C2B]">
                  <Leaf className="h-4 w-4" />
                  <h3 className="font-semibold">{ing.name}</h3>
                </div>
                {ing.description && <p className="mt-2 text-xs text-[#6C7167]">{ing.description}</p>}
                {ing.allergen_flag && (
                  <p className="mt-2 text-xs font-medium text-amber-800">
                    Allergen note: {ing.allergen_note || 'Contains allergen'}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export { default as ContactPage } from './ContactPage';

export function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <h1 className="font-serif-store text-4xl text-[#193A22]">Frequently Asked Questions</h1>
      <div className="space-y-4">
        {[
          {
            q: 'Where does FRESHORA currently operate?',
            a: 'FRESHORA is initially launching in Udupi, Karnataka, India, with serviceable areas configured by the store team.',
          },
          {
            q: 'How should fresh juices be stored?',
            a: 'Please follow the storage and shelf-life instructions listed on each product detail page and bottle label.',
          },
        ].map((item) => (
          <div key={item.q} className="rounded-2xl border border-[#E7E6DA] bg-white p-5">
            <h2 className="text-sm font-semibold text-[#193A22]">{item.q}</h2>
            <p className="mt-1 text-sm text-[#6C7167]">{item.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PolicyPage({ title }) {
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-12 sm:px-6">
      <h1 className="font-serif-store text-4xl text-[#193A22]">{title}</h1>
      <div className="rounded-2xl border border-[#E7E6DA] bg-white p-6 text-sm text-[#6C7167]">
        Official {title.toLowerCase()} terms will be published here once finalized by the FRESHORA business team.
      </div>
    </div>
  );
}
