import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  HeartHandshake,
  Leaf,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Target,
} from 'lucide-react';
import { api } from '../../lib/api';

const MISSION_VISION_VALUES = [
  {
    type: 'text',
    icon: Target,
    title: 'Our Mission',
    description:
      'To make delicious and refreshing fruit beverages accessible and convenient for everyone.',
  },
  {
    type: 'text',
    icon: Eye,
    title: 'Our Vision',
    description:
      'To become a trusted beverage brand known for quality, great taste and a refreshing customer experience.',
  },
  {
    type: 'list',
    icon: HeartHandshake,
    title: 'Our Values',
    items: [
      'Quality Ingredients',
      'Customer Satisfaction',
      'Freshness and Care',
      'Continuous Improvement',
    ],
  },
];

const WHY_CHOOSE_ITEMS = [
  {
    icon: Leaf,
    title: 'Natural Ingredients',
    description:
      'Every blend starts with carefully selected fruits and botanicals chosen for authentic taste.',
  },
  {
    icon: Sparkles,
    title: 'Great Taste',
    description:
      'Balanced, vibrant flavour profiles crafted to make every sip bright and refreshing.',
  },
  {
    icon: ShieldCheck,
    title: 'Quality Focused',
    description:
      'Consistent attention to preparation, clean packaging, and clear ingredient transparency.',
  },
  {
    icon: ShoppingBag,
    title: 'Convenient Ordering',
    description:
      'Browse flavours online, pick your bottle size, and order effortlessly in just a few clicks.',
  },
];

function UdupiIllustration() {
  return (
    <svg
      viewBox="0 0 360 260"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Botanical and coastal illustration inspired by Udupi"
      className="h-auto w-full max-w-[340px]"
    >
      {/* Warm Sun */}
      <circle cx="258" cy="74" r="34" fill="#B8D66B" fillOpacity="0.45" />
      <circle cx="258" cy="74" r="22" fill="#F39A35" fillOpacity="0.75" />

      {/* Soft Botanical Hills */}
      <path
        d="M18 194C64 148 128 144 188 176C236 200 292 178 342 152V222H18V194Z"
        fill="#6F963C"
        fillOpacity="0.22"
      />
      <path
        d="M18 206C88 176 156 184 224 202C272 214 312 198 342 186V226H18V206Z"
        fill="#254C2B"
        fillOpacity="0.16"
      />

      {/* Coastal Palm Tree */}
      <path
        d="M112 204C116 164 126 126 144 92"
        stroke="#254C2B"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M144 92C122 80 96 86 78 102C102 98 124 98 144 92Z"
        fill="#6F963C"
      />
      <path
        d="M144 92C128 66 106 54 84 56C106 66 126 78 144 92Z"
        fill="#254C2B"
      />
      <path
        d="M144 92C162 66 188 58 212 66C188 74 166 82 144 92Z"
        fill="#6F963C"
      />
      <path
        d="M144 92C168 86 192 96 208 116C186 106 164 100 144 92Z"
        fill="#254C2B"
      />

      {/* Coastal Waves */}
      <path
        d="M36 226C62 216 88 216 114 226C140 236 166 236 192 226C218 216 244 216 270 226C294 235 316 235 338 226"
        stroke="#254C2B"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeOpacity="0.55"
      />
      <path
        d="M58 242C82 234 106 234 130 242C154 250 178 250 202 242C226 234 250 234 274 242C294 249 312 249 328 242"
        stroke="#6F963C"
        strokeWidth="2"
        strokeLinecap="round"
        strokeOpacity="0.6"
      />

      {/* Fresh Botanical Leaves & Fruit Accent */}
      <circle cx="242" cy="184" r="14" fill="#F39A35" fillOpacity="0.85" />
      <path
        d="M254 174C266 164 280 166 286 176C274 184 260 182 254 174Z"
        fill="#6F963C"
      />
    </svg>
  );
}

export default function AboutPage() {
  const [brand, setBrand] = useState(null);

  useEffect(() => {
    api
      .get('/store/settings')
      .then((res) => setBrand(res.brand))
      .catch(() => {});
  }, []);

  const brandName = brand?.brand_name || 'FRESHORA';

  return (
    <div className="overflow-x-clip bg-[#FAF8F1] pb-20">
      {/* 1. About FRESHORA Hero Section */}
      <section className="border-b border-[#E7E6DA] bg-[#FAF8F1]">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16">
          {/* Left Column */}
          <div className="space-y-6 lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#6F963C]/30 bg-[#EEF2E5] px-3.5 py-1.5 text-xs font-semibold tracking-wide text-[#254C2B]">
              <Leaf className="h-3.5 w-3.5 text-[#6F963C]" />
              About Us
            </span>

            <h1 className="font-serif-store text-4xl leading-[1.08] tracking-tight text-[#193A22] sm:text-5xl lg:text-[54px]">
              About {brandName}
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#6C7167] sm:text-lg">
              {brand?.description ||
                'FRESHORA is a fresh beverage brand based in Udupi, Karnataka, crafted to bring vibrant fruit juices, cold-pressed blends, and refreshing smoothies into everyday life.'}
            </p>

            {/* Three Compact Feature Indicators */}
            <div className="grid gap-3 pt-1 sm:grid-cols-3">
              {[
                { icon: Sparkles, label: 'Fresh & Flavorful Beverages' },
                { icon: Leaf, label: 'Carefully Selected Ingredients' },
                { icon: ShoppingBag, label: 'Convenient Ordering' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="flex items-center gap-2.5 rounded-2xl border border-[#E7E6DA] bg-white px-3.5 py-3 shadow-xs"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF2E5] text-[#254C2B]">
                      <Icon className="h-4 w-4 text-[#6F963C]" />
                    </span>
                    <span className="text-xs font-semibold leading-snug text-[#292D27]">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/shop"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#254C2B] px-6 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#193A22]"
              >
                Explore Our Juices
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/benefits"
                className="inline-flex h-11 items-center rounded-full border border-[#254C2B] bg-white px-6 text-sm font-semibold text-[#254C2B] transition-colors hover:bg-[#EEF2E5]"
              >
                View Ingredients
              </Link>
            </div>
          </div>

          {/* Right Column: Three-Bottle Botanical Trio */}
          <div className="relative flex items-center justify-center lg:col-span-6">
            <div
              aria-hidden="true"
              className="animate-backdrop-breathe pointer-events-none absolute h-[290px] w-[300px] rounded-[46%_54%_52%_48%/48%_44%_56%_52%] bg-[#EEF2E5] sm:h-[390px] sm:w-[430px] lg:h-[430px] lg:w-[490px]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute h-[240px] w-[260px] rounded-full border border-[#B8D66B]/45 sm:h-[330px] sm:w-[360px]"
            />

            <img
              src="/hero-fruits/strawberry.png"
              alt=""
              aria-hidden="true"
              className="animate-float-vertical pointer-events-none absolute top-2 left-2 z-20 h-12 w-12 object-contain drop-shadow-md sm:top-4 sm:left-4 sm:h-18 sm:w-18"
            />
            <img
              src="/hero-fruits/leaves.png"
              alt=""
              aria-hidden="true"
              className="animate-sway-gentle pointer-events-none absolute top-4 right-2 z-20 h-14 w-14 rotate-12 object-contain opacity-90 drop-shadow-sm sm:right-4 sm:h-18 sm:w-18"
            />
            <img
              src="/hero-fruits/mango-pieces.png"
              alt=""
              aria-hidden="true"
              className="animate-float-diagonal pointer-events-none absolute bottom-2 left-3 z-20 h-12 w-12 object-contain drop-shadow-md sm:bottom-4 sm:h-18 sm:w-18"
              style={{ animationDelay: '0.8s' }}
            />
            <img
              src="/hero-fruits/berries.png"
              alt=""
              aria-hidden="true"
              className="animate-float-vertical pointer-events-none absolute right-3 bottom-2 z-20 h-12 w-12 object-contain drop-shadow-md sm:bottom-4 sm:h-18 sm:w-18"
              style={{ animationDelay: '1.2s' }}
            />

            <div className="relative z-10 w-full max-w-[360px] sm:max-w-[460px] lg:max-w-[540px]">
              <img
                src="/hero-bottles-trio.jpg"
                alt="FRESHORA Mango Splash, Berry Blast, and Green Detox bottles surrounded by fresh fruits and green leaves"
                className="hero-photo-blend animate-hero-bottle mx-auto h-auto w-full rounded-3xl object-contain drop-shadow-[0_22px_32px_rgba(25,58,34,0.14)]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Our Mission, Vision and Values */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="mb-10 text-center">
          <span className="inline-block rounded-full bg-[#EEF2E5] px-3.5 py-1 text-xs font-semibold text-[#254C2B]">
            What Guides Us
          </span>
          <h2 className="font-serif-store mt-3 text-3xl text-[#193A22] sm:text-4xl">
            Mission, Vision & Values
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {MISSION_VISION_VALUES.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="flex h-full flex-col rounded-3xl border border-[#E7E6DA] bg-[#EEF2E5] p-7 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#254C2B] shadow-xs">
                  <Icon className="h-6 w-6 text-[#6F963C]" strokeWidth={1.75} />
                </div>
                <h3 className="font-serif-store mt-5 text-2xl text-[#193A22]">{card.title}</h3>
                {card.type === 'text' ? (
                  <p className="mt-3 text-sm leading-relaxed text-[#292D27] sm:text-base">
                    {card.description}
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {card.items.map((val) => (
                      <li key={val} className="flex items-center gap-2.5 text-sm font-medium text-[#292D27]">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6F963C]" />
                        <span>{val}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Why Choose Freshora? */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="mb-10 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <span className="inline-block rounded-full bg-[#EEF2E5] px-3.5 py-1 text-xs font-semibold text-[#254C2B]">
              The Freshora Experience
            </span>
            <h2 className="font-serif-store mt-3 text-3xl text-[#193A22] sm:text-4xl">
              Why Choose Freshora?
            </h2>
          </div>
          <Link to="/shop" className="text-sm font-semibold text-[#254C2B] hover:underline">
            Browse all flavours →
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {WHY_CHOOSE_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex h-full flex-col rounded-2xl border border-[#E7E6DA] bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6F963C]/40 hover:shadow-md"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2E5] text-[#254C2B]">
                  <Icon className="h-5 w-5 text-[#6F963C]" strokeWidth={1.75} />
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#193A22]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#6C7167]">{item.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Our Journey */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="grid items-center gap-8 rounded-3xl border border-[#E7E6DA] bg-[#EEF2E5] p-8 sm:p-10 lg:grid-cols-12 lg:p-12">
          <div className="space-y-4 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-xs font-semibold text-[#254C2B]">
              <MapPin className="h-3.5 w-3.5 text-[#6F963C]" />
              Rooted in {brand?.city || 'Udupi'}
            </span>
            <h2 className="font-serif-store text-3xl text-[#193A22] sm:text-4xl">Our Journey</h2>
            <p className="max-w-2xl text-base leading-relaxed text-[#292D27]">
              Freshora started with a simple idea — to bring the goodness of fruits into everyday
              life. From our home in Udupi, we&apos;re working to make fresh and flavourful beverages
              accessible to more people.
            </p>
            <div className="pt-2">
              <Link
                to="/contact"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#254C2B] px-6 text-xs font-semibold text-white transition-colors hover:bg-[#193A22]"
              >
                Connect With Us
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="flex items-center justify-center lg:col-span-5">
            <div className="rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] p-5 shadow-xs">
              <UdupiIllustration />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
