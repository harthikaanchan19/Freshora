import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Cherry,
  Citrus,
  Droplets,
  GlassWater,
  Leaf,
  Package,
  ShieldCheck,
  Sprout,
  Truck,
  Zap,
} from 'lucide-react';
import { api } from '../../lib/api';
import HeroSection from '../../components/storefront/HeroSection';
import FloatingFruit from '../../components/storefront/FloatingFruit';
import ProductCard from '../../components/storefront/ProductCard';

function getCategoryIcon(category) {
  const key = `${category?.slug || ''} ${category?.name || ''}`.toLowerCase();
  if (key.includes('fruit')) return Citrus;
  if (key.includes('green')) return Leaf;
  if (key.includes('berry')) return Cherry;
  if (key.includes('cold-pressed') || key.includes('cold pressed')) return Droplets;
  if (key.includes('smoothie')) return GlassWater;
  if (key.includes('detox')) return Sprout;
  if (key.includes('energy')) return Zap;
  if (key.includes('combo') || key.includes('pack')) return Package;
  return Citrus;
}

export default function HomePage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [trustVisible, setTrustVisible] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
  const trustStripRef = useRef(null);

  useEffect(() => {
    if (trustVisible) return;
    const el = trustStripRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setTrustVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setTrustVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [trustVisible]);

  useEffect(() => {
    const now = new Date();
    const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    api
      .get(`/store/home?local_date=${localDate}`)
      .then((res) => setData(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const categories = (data?.categories || []).filter((c) => !c.parent_id);
  const bestsellers = data?.bestsellers || [];
  const featured = data?.featured || [];

  return (
    <div className="space-y-16 overflow-x-clip pb-16">
      <HeroSection />

      {/* Trust / Promise Strip */}
      <section
        id="trust-strip"
        ref={trustStripRef}
        className={`relative mx-auto max-w-7xl px-4 transition-all duration-700 ease-out sm:px-6 ${
          trustVisible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
        }`}
      >
        <FloatingFruit
          fruit="leaves"
          animation="sway"
          duration="6.2s"
          className="-top-6 left-0 hidden h-14 w-14 opacity-75 lg:block"
          imgClassName="-rotate-12"
        />
        <FloatingFruit
          fruit="orange"
          animation="rotate"
          duration="7.4s"
          delay="0.8s"
          className="-right-2 -bottom-7 hidden h-16 w-16 opacity-75 md:block"
        />
        <div className="relative z-10 grid gap-4 rounded-2xl border border-[#E7E6DA] bg-[#EEF2E5] p-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Leaf, title: 'Ingredient Transparency', text: 'Clear ingredient & allergen details on every bottle' },
            { icon: Droplets, title: 'Fresh Preparation', text: 'Small-batch fruit, green, and berry blends' },
            { icon: ShieldCheck, title: 'Hygienic Packaging', text: 'Sealed bottles with storage guidance' },
            { icon: Truck, title: 'Local Serviceability', text: 'Transparent delivery & pickup configuration' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#254C2B]">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#193A22]">{item.title}</h2>
                  <p className="mt-0.5 text-xs text-[#6C7167]">{item.text}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Shop By Category */}
      {categories.length > 0 && (
        <section className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <FloatingFruit
            fruit="mango"
            animation="diagonal"
            duration="6.6s"
            delay="0.4s"
            className="-top-7 right-6 hidden h-16 w-16 opacity-80 lg:block"
          />
          <FloatingFruit
            fruit="leaves"
            animation="sway"
            duration="5.8s"
            delay="1.1s"
            className="-bottom-6 -left-2 hidden h-14 w-14 opacity-70 md:block"
            imgClassName="rotate-45"
          />
          <div className="relative z-10 mb-6 flex items-end justify-between">
            <div>
              <h2 className="font-serif-store text-3xl text-[#193A22]">Shop by Category</h2>
              <p className="mt-1 text-sm text-[#6C7167]">Explore our fresh beverage families.</p>
            </div>
            <Link to="/shop" className="text-sm font-semibold text-[#254C2B] hover:underline">
              View all
            </Link>
          </div>

          <div className="no-scrollbar flex gap-5 overflow-x-auto pb-2 md:grid md:grid-cols-4 md:gap-6 md:overflow-visible lg:grid-cols-8 lg:gap-4">
            {categories.map((cat) => {
              const CategoryIcon = getCategoryIcon(cat);
              return (
                <Link
                  key={cat.id}
                  to={`/shop?category=${encodeURIComponent(cat.slug)}`}
                  className="group flex w-28 shrink-0 flex-col items-center text-center md:w-auto"
                >
                  <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border border-[#E7E6DA] bg-white p-2 shadow-xs transition-all duration-250 group-hover:scale-105 group-hover:border-[#6F963C]/40 group-hover:bg-[#EEF2E5] group-hover:shadow-md">
                    {cat.image_url ? (
                      <img src={cat.image_url} alt={cat.name} className="h-full w-full rounded-full object-cover" />
                    ) : (
                      <CategoryIcon
                        strokeWidth={1.75}
                        className="h-8 w-8 text-[#6F963C] transition-colors duration-250 group-hover:text-[#254C2B]"
                      />
                    )}
                  </div>
                  <span className="mt-3 text-sm font-medium leading-snug text-[#292D27] transition-colors duration-250 group-hover:text-[#254C2B]">
                    {cat.name}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Best Sellers / Product Collection */}
      <section className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <FloatingFruit
          fruit="strawberry"
          animation="vertical"
          duration="5.8s"
          delay="0.5s"
          className="-top-6 -left-3 hidden h-14 w-14 opacity-80 lg:block"
        />
        <FloatingFruit
          fruit="berries"
          animation="diagonal"
          duration="6.9s"
          delay="1.2s"
          className="-right-2 -bottom-7 hidden h-16 w-16 opacity-80 md:block"
        />
        <div className="relative z-10 mb-6 flex items-end justify-between">
          <div>
            <h2 className="font-serif-store text-3xl text-[#193A22]">Fresh Favourites</h2>
            <p className="mt-1 text-sm text-[#6C7167]">Popular juices and blends from our catalogue.</p>
          </div>
          <Link to="/shop" className="text-sm font-semibold text-[#254C2B] hover:underline">
            Shop all →
          </Link>
        </div>

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-80 animate-pulse rounded-2xl border border-[#E7E6DA] bg-white" />
            ))}
          </div>
        ) : bestsellers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E7E6DA] bg-white p-10 text-center text-sm text-[#6C7167]">
            Active products will appear here once published in the Admin Panel.
          </div>
        ) : (
          <div className="grid grid-cols-2 justify-items-center gap-4 md:grid-cols-3 xl:grid-cols-4 xl:justify-items-start">
            {bestsellers.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Business Concept: Fresh From Our Kitchen to Your Doorstep */}
      <section className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-[#E7E6DA] bg-gradient-to-br from-[#FAF8F1] via-white to-[#EEF2E5]/70 p-6 shadow-2xs sm:p-10 lg:p-12">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F39A35]/35 bg-[#F39A35]/10 px-3 py-1 text-xs font-semibold text-[#9A5810]">
                <GlassWater className="h-3.5 w-3.5 text-[#F39A35]" />
                Our Kitchen &amp; Craft
              </span>
              <h2 className="font-serif-store text-3xl leading-tight text-[#193A22] sm:text-4xl">
                Fresh From Our Kitchen to Your Doorstep
              </h2>
              <p className="text-sm leading-relaxed text-[#6C7167] sm:text-base">
                FRESHORA is a home-based fresh juice business dedicated to bringing refreshing fruit juices, healthy blends, and delicious smoothies directly to our customers.
              </p>
              <p className="text-sm leading-relaxed text-[#6C7167]">
                We prepare our juices in small batches, focusing on freshness, quality ingredients, and great taste. Customers can explore our juice collection, place orders through our website, and enjoy convenient local delivery.
              </p>
              <div className="pt-2">
                <Link
                  to="/shop"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-[#254C2B] px-6 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#193A22]"
                >
                  Explore Our Juices
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="relative flex items-center justify-center rounded-2xl border border-[#E7E6DA] bg-[#EEF2E5]/55 p-6 lg:col-span-5">
              <img
                src="/hero-fruits/orange-slice.png"
                alt=""
                aria-hidden="true"
                loading="lazy"
                className="pointer-events-none absolute top-3 left-4 h-12 w-12 object-contain opacity-80"
              />
              <img
                src="/hero-fruits/strawberry.png"
                alt=""
                aria-hidden="true"
                loading="lazy"
                className="pointer-events-none absolute right-4 bottom-3 h-11 w-11 object-contain opacity-80"
              />
              <div className="relative z-10 flex items-center justify-center">
                <img
                  src="/hero-bottles-trio.jpg"
                  alt="FRESHORA Fresh Juice Bottles — Mango Splash, Berry Blast, and Green Detox"
                  loading="lazy"
                  className="max-h-64 w-full rounded-xl object-contain shadow-sm"
                />
              </div>
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: Droplets,
                title: 'Made Fresh in Small Batches',
                text: 'Our juices are prepared in small batches to focus on freshness and quality.',
                accent: 'bg-[#EEF2E5] text-[#254C2B]',
              },
              {
                icon: Citrus,
                title: 'Quality Ingredients',
                text: 'We select fruits and ingredients carefully to create delicious and refreshing beverages.',
                accent: 'bg-[#F39A35]/15 text-[#B45309]',
              },
              {
                icon: Truck,
                title: 'Delivered to Your Doorstep',
                text: 'Order your favourite juices online and enjoy convenient local delivery.',
                accent: 'bg-[#EEF2E5] text-[#254C2B]',
              },
            ].map((card) => {
              const CardIcon = card.icon;
              return (
                <div
                  key={card.title}
                  className="group rounded-2xl border border-[#E7E6DA] bg-white p-5 shadow-2xs transition-all duration-200 hover:-translate-y-1 hover:border-[#6F963C]/45 hover:shadow-md"
                >
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.accent}`}>
                    <CardIcon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3.5 text-sm font-semibold text-[#193A22] group-hover:text-[#254C2B]">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#6C7167]">
                    {card.text}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Campaign Panel */}
      <section className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <FloatingFruit
          fruit="mango"
          animation="diagonal"
          duration="6.5s"
          delay="0.3s"
          className="-top-6 -left-3 hidden h-16 w-16 opacity-85 lg:block"
        />
        <FloatingFruit
          fruit="strawberry"
          animation="vertical"
          duration="5.6s"
          delay="1.3s"
          className="-right-2 -bottom-6 hidden h-14 w-14 opacity-85 md:block"
        />
        <div className="relative z-10 grid items-center gap-8 overflow-hidden rounded-3xl bg-[#254C2B] p-8 text-[#FAF8F1] lg:grid-cols-12 lg:p-12">
          <div className="space-y-4 lg:col-span-7">
            <span className="inline-block rounded-full bg-[#B8D66B]/20 px-3 py-1 text-xs font-semibold text-[#B8D66B]">
              FRESHORA Craft
            </span>
            <h2 className="font-serif-store text-3xl sm:text-4xl">
              Honest Ingredients. Pure Refreshment.
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-[#FAF8F1]/85">
              Every bottle lists its exact ingredients, net volume, and storage instructions—so you know precisely what goes into your daily routine.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/shop"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#FAF8F1] px-6 text-xs font-semibold text-[#193A22] transition-colors hover:bg-[#EEF2E5]"
              >
                Browse All Flavours
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/benefits"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-[#B8D66B]/40 px-6 text-xs font-semibold text-[#FAF8F1] transition-colors hover:bg-[#193A22]"
              >
                Explore Ingredients
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:col-span-5">
            {featured.slice(0, 2).map((p) => {
              const img = p.product_media?.find((m) => m.is_primary) || p.product_media?.[0];
              return (
                <Link
                  key={p.id}
                  to={`/product/${p.slug}`}
                  className="overflow-hidden rounded-2xl bg-[#193A22] p-3 transition-all hover:ring-1 hover:ring-[#B8D66B]"
                >
                  <div className="aspect-[4/5] overflow-hidden rounded-xl bg-white">
                    {img?.public_url ? (
                      <img src={img.public_url} alt={p.name} className="h-full w-full object-cover" />
                    ) : (
                      <Package className="m-auto h-8 w-8 text-[#6C7167]" />
                    )}
                  </div>
                  <p className="mt-2 truncate text-xs font-medium text-white">{p.name}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
