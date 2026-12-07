import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Cherry,
  Citrus,
  Clock,
  Droplets,
  GlassWater,
  Leaf,
  Mail,
  MapPin,
  Package,
  ShieldCheck,
  Sparkles,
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
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState('');
  const [newsletterErr, setNewsletterErr] = useState('');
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
    api
      .get('/store/home')
      .then((res) => setData(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleNewsletter(e) {
    e.preventDefault();
    setNewsletterMsg('');
    setNewsletterErr('');
    try {
      await api.post('/store/newsletter', { email: newsletterEmail });
      setNewsletterMsg('Thank you for subscribing to FRESHORA updates.');
      setNewsletterEmail('');
    } catch (err) {
      setNewsletterErr(err.message || 'Subscription failed.');
    }
  }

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

      {/* About Us / Brand Story */}
      <section className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <FloatingFruit
          fruit="leaves"
          animation="sway"
          duration="6.0s"
          delay="0.6s"
          className="-top-6 right-2 hidden h-14 w-14 opacity-75 lg:block"
          imgClassName="rotate-12"
        />
        <FloatingFruit
          fruit="orange"
          animation="rotate"
          duration="7.6s"
          delay="1.0s"
          className="-bottom-7 -left-3 hidden h-16 w-16 opacity-75 md:block"
        />
        <div className="relative z-10 grid items-center gap-8 rounded-3xl border border-[#E7E6DA] bg-white p-7 sm:p-10 lg:grid-cols-12 lg:p-12">
          <div className="space-y-5 lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6F963C]/30 bg-[#EEF2E5] px-3 py-1 text-xs font-semibold text-[#254C2B]">
              <Sparkles className="h-3.5 w-3.5 text-[#6F963C]" />
              About FRESHORA
            </span>
            <h2 className="font-serif-store text-3xl leading-tight text-[#193A22] sm:text-4xl">
              Crafted from Real Fruit, Never Concentrates.
            </h2>
            <p className="text-sm leading-relaxed text-[#6C7167] sm:text-base">
              We press ripe orchards and fresh botanicals in small batches so every bottle delivers vibrant natural flavour, honest nutrition, and zero artificial shortcuts.
            </p>
            <div className="grid gap-3 pt-1 sm:grid-cols-3">
              {[
                { label: '100% Real Fruit', sub: 'Whole-produce blends' },
                { label: 'Small-Batch', sub: 'Pressed fresh daily' },
                { label: 'Zero Shortcuts', sub: 'No artificial colours' },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] p-3.5">
                  <p className="text-xs font-semibold text-[#193A22]">{stat.label}</p>
                  <p className="mt-0.5 text-[11px] text-[#6C7167]">{stat.sub}</p>
                </div>
              ))}
            </div>
            <div className="pt-1">
              <Link
                to="/about"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-[#254C2B] bg-white px-6 text-xs font-semibold text-[#254C2B] transition-colors hover:bg-[#EEF2E5]"
              >
                Read Our Story
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
            <div className="flex flex-col justify-between rounded-2xl bg-[#EEF2E5] p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#254C2B] shadow-xs">
                <Leaf className="h-5 w-5" />
              </div>
              <div className="mt-6">
                <h3 className="font-serif-store text-xl text-[#193A22]">Pure Botanical Sourcing</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#6C7167]">
                  Selected seasonal mangoes, wild berries, citrus, and leafy greens bottled with clear ingredient labels.
                </p>
              </div>
            </div>
            <div className="flex flex-col justify-between rounded-2xl bg-[#254C2B] p-6 text-[#FAF8F1]">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#193A22] text-[#B8D66B]">
                <Droplets className="h-5 w-5" />
              </div>
              <div className="mt-6">
                <h3 className="font-serif-store text-xl text-white">Chilled & Hygienic</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#FAF8F1]/80">
                  Sealed in clean glass bottles with cold-chain handling guidance to lock in crispness and taste.
                </p>
              </div>
            </div>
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

      {/* Contact Us & Newsletter */}
      <section className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <FloatingFruit
          fruit="berries"
          animation="vertical"
          duration="6.4s"
          delay="0.7s"
          className="-top-7 left-1 hidden h-16 w-16 opacity-80 lg:block"
        />
        <FloatingFruit
          fruit="leaves"
          animation="sway"
          duration="5.9s"
          delay="1.4s"
          className="-right-2 -bottom-9 hidden h-16 w-16 opacity-75 sm:block"
          imgClassName="-rotate-12"
        />
        <div className="relative z-10 grid gap-6 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-3xl border border-[#E7E6DA] bg-[#EEF2E5] p-8 lg:col-span-5">
            <div className="space-y-3">
              <span className="inline-block rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#254C2B]">
                Contact Us
              </span>
              <h2 className="font-serif-store text-2xl text-[#193A22] sm:text-3xl">
                Questions or Bulk Orders?
              </h2>
              <p className="text-sm leading-relaxed text-[#6C7167]">
                Reach our team for delivery queries, custom juice packs, or wholesale enquiries.
              </p>
              <div className="space-y-2.5 pt-2 text-xs text-[#292D27]">
                <div className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 text-[#254C2B]" />
                  <span>Udupi, Karnataka, India</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 text-[#254C2B]" />
                  <span>care@freshora.in</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 text-[#254C2B]" />
                  <span>Mon – Sat, 8:00 AM – 8:00 PM</span>
                </div>
              </div>
            </div>
            <div className="pt-6">
              <Link
                to="/contact"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#254C2B] px-6 text-xs font-semibold text-white transition-colors hover:bg-[#193A22]"
              >
                Send a Message
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="flex flex-col justify-center rounded-3xl border border-[#E7E6DA] bg-white p-8 text-center sm:p-10 lg:col-span-7">
            <span className="mx-auto inline-block rounded-full bg-[#EEF2E5] px-3 py-1 text-xs font-semibold text-[#254C2B]">
              Fresh Updates
            </span>
            <h2 className="font-serif-store mt-3 text-2xl text-[#193A22] sm:text-3xl">
              Stay Fresh with FRESHORA
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#6C7167]">
              Receive seasonal juice launches, botanical recipes, and store updates directly in your inbox.
            </p>
            <form onSubmit={handleNewsletter} className="mx-auto mt-6 flex w-full max-w-md flex-col gap-2.5 sm:flex-row">
              <input
                type="email"
                required
                placeholder="Enter your email address"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                className="h-11 flex-1 rounded-full border border-[#E7E6DA] bg-[#FAF8F1] px-4 text-sm focus:border-[#254C2B] focus:outline-none"
              />
              <button
                type="submit"
                className="h-11 rounded-full bg-[#254C2B] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#193A22]"
              >
                Subscribe
              </button>
            </form>
            {newsletterMsg && (
              <p className="mt-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#254C2B]">
                <CheckCircle2 className="h-4 w-4" />
                {newsletterMsg}
              </p>
            )}
            {newsletterErr && <p className="mt-3 text-xs text-red-700">{newsletterErr}</p>}
          </div>
        </div>
      </section>
    </div>
  );
}
