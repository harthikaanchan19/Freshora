import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Leaf, ShieldCheck, Truck } from 'lucide-react';

export default function HeroSection() {
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  function handleMouseMove(e) {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    setParallax({
      x: Math.max(-1, Math.min(1, relX * 2)),
      y: Math.max(-1, Math.min(1, relY * 2)),
    });
  }

  function handleMouseLeave() {
    setParallax({ x: 0, y: 0 });
  }

  const layerStyle = (depth) => ({
    transform: `translate3d(${(parallax.x * depth).toFixed(1)}px, ${(parallax.y * depth).toFixed(1)}px, 0)`,
    transition: 'transform 350ms cubic-bezier(0.22, 1, 0.36, 1)',
  });

  return (
    <section
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative flex items-center overflow-x-clip border-b border-[#E7E6DA] bg-[#FAF8F1] lg:min-h-[calc(100vh-4.5rem)]"
    >
      <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:py-12">
        {/* Left Column: Brand Copy, CTAs & Trust Indicators */}
        <div className="relative z-10 space-y-6 lg:col-span-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#6F963C]/30 bg-[#EEF2E5] px-3.5 py-1.5 text-xs font-semibold tracking-wide text-[#254C2B]">
            <Leaf className="h-3.5 w-3.5 text-[#6F963C]" />
            Freshness in Every Sip
          </span>

          <h1 className="font-serif-store text-4xl leading-[1.06] tracking-tight text-[#193A22] sm:text-5xl lg:text-[64px]">
            Fresh Juice.
            <br />
            <span className="text-[#254C2B]">Real Goodness.</span>
          </h1>

          <p className="max-w-lg text-base leading-relaxed text-[#6C7167] sm:text-lg">
            Freshly crafted juices, vibrant fruits and wholesome goodness delivered to your doorstep.
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            <Link
              to="/shop"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-[#254C2B] px-7 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#193A22]"
            >
              Shop Juices
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/benefits"
              className="inline-flex h-12 items-center rounded-full border border-[#254C2B] bg-white px-7 text-sm font-semibold text-[#254C2B] transition-colors hover:bg-[#EEF2E5]"
            >
              Explore Ingredients
            </Link>
          </div>

          {/* Three Trust Indicators */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-[#E7E6DA] pt-5 text-xs font-medium text-[#292D27]">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EEF2E5] text-[#254C2B]">
                <Leaf className="h-3.5 w-3.5" />
              </span>
              <span>Fresh Ingredients</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EEF2E5] text-[#254C2B]">
                <ShieldCheck className="h-3.5 w-3.5" />
              </span>
              <span>Made with Care</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EEF2E5] text-[#254C2B]">
                <Truck className="h-3.5 w-3.5" />
              </span>
              <span>Delivered Fresh</span>
            </div>
          </div>
        </div>

        {/* Right Column: Three-Bottle Hero Trio (Mango Splash, Berry Blast, Green Detox) + Floating Fruits */}
        <div className="relative flex min-h-[360px] items-center justify-center sm:min-h-[450px] lg:col-span-6 lg:min-h-[540px]">
          {/* Soft Pale-Sage Organic Botanical Backdrop */}
          <div
            aria-hidden="true"
            className="animate-backdrop-breathe pointer-events-none absolute h-[300px] w-[320px] rounded-[46%_54%_52%_48%/48%_44%_56%_52%] bg-[#EEF2E5] sm:h-[400px] sm:w-[440px] lg:h-[450px] lg:w-[500px]"
            style={layerStyle(4)}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-[250px] w-[270px] rounded-full border border-[#B8D66B]/45 sm:h-[340px] sm:w-[370px] lg:h-[390px] lg:w-[430px]"
            style={layerStyle(-3)}
          />

          {/* Floating Fruit: Strawberry (Upper-Left) */}
          <div
            className="pointer-events-none absolute top-2 left-1 z-20 sm:top-4 sm:left-3 lg:left-0"
            style={layerStyle(12)}
          >
            <img
              src="/hero-fruits/strawberry.png"
              alt=""
              aria-hidden="true"
              className="animate-float-vertical h-14 w-14 object-contain drop-shadow-md sm:h-20 sm:w-20 lg:h-24 lg:w-24"
            />
          </div>

          {/* Floating Fruit: Orange Slice (Upper-Right) */}
          <div
            className="pointer-events-none absolute top-1 right-1 z-20 sm:top-3 sm:right-3 lg:right-0"
            style={layerStyle(-11)}
          >
            <img
              src="/hero-fruits/orange-slice.png"
              alt=""
              aria-hidden="true"
              className="animate-float-rotate h-16 w-16 object-contain drop-shadow-md sm:h-22 sm:w-22 lg:h-26 lg:w-26"
              style={{ animationDelay: '0.6s' }}
            />
          </div>

          {/* Floating Botanical Leaves */}
          <div
            className="pointer-events-none absolute top-1/2 -left-2 z-10 hidden -translate-y-16 sm:block lg:-left-3"
            style={layerStyle(7)}
          >
            <img
              src="/hero-fruits/leaves.png"
              alt=""
              aria-hidden="true"
              className="animate-sway-gentle h-16 w-16 -rotate-12 object-contain opacity-95 drop-shadow-sm lg:h-20 lg:w-20"
            />
          </div>
          <div
            className="pointer-events-none absolute right-1 bottom-24 z-10 hidden sm:block lg:right-0"
            style={layerStyle(-8)}
          >
            <img
              src="/hero-fruits/leaves.png"
              alt=""
              aria-hidden="true"
              className="animate-sway-gentle h-16 w-16 rotate-45 object-contain opacity-90 drop-shadow-sm lg:h-20 lg:w-20"
              style={{ animationDelay: '1.4s' }}
            />
          </div>

          {/* Floating Fruit: Mango Pieces (Lower-Left) */}
          <div
            className="pointer-events-none absolute bottom-3 left-1 z-20 sm:bottom-5 sm:left-3 lg:left-0"
            style={layerStyle(10)}
          >
            <img
              src="/hero-fruits/mango-pieces.png"
              alt=""
              aria-hidden="true"
              className="animate-float-diagonal h-16 w-16 object-contain drop-shadow-md sm:h-20 sm:w-20 lg:h-24 lg:w-24"
              style={{ animationDelay: '0.9s' }}
            />
          </div>

          {/* Floating Fruit: Blueberries & Raspberries (Bottom-Right) */}
          <div
            className="pointer-events-none absolute right-2 bottom-2 z-20 sm:right-4 sm:bottom-4 lg:right-1"
            style={layerStyle(-10)}
          >
            <img
              src="/hero-fruits/berries.png"
              alt=""
              aria-hidden="true"
              className="animate-float-vertical h-14 w-14 object-contain drop-shadow-md sm:h-20 sm:w-20 lg:h-24 lg:w-24"
              style={{ animationDelay: '1.3s' }}
            />
          </div>

          {/* Subtle Decorative Juice Droplets */}
          <span
            aria-hidden="true"
            className="animate-float-droplet pointer-events-none absolute top-20 left-20 hidden h-3 w-3 rounded-full bg-gradient-to-br from-[#F39A35] to-[#E8C94D] shadow-xs sm:block"
            style={{ animationDelay: '0.3s' }}
          />
          <span
            aria-hidden="true"
            className="animate-float-droplet pointer-events-none absolute top-28 right-20 hidden h-2.5 w-2.5 rounded-full bg-gradient-to-br from-[#B8D66B] to-[#6F963C] shadow-xs sm:block"
            style={{ animationDelay: '1.6s' }}
          />
          <span
            aria-hidden="true"
            className="animate-float-droplet pointer-events-none absolute bottom-20 left-24 hidden h-2 w-2 rounded-full bg-gradient-to-br from-[#F39A35] to-[#C94D62] shadow-xs lg:block"
            style={{ animationDelay: '2.1s' }}
          />

          {/* Three Juice Bottles Trio: Mango Splash, Berry Blast & Green Detox */}
          <div className="relative z-15 flex w-full items-center justify-center" style={layerStyle(5)}>
            <Link
              to="/shop"
              aria-label="Shop Mango Splash, Berry Blast, and Green Detox juices"
              className="animate-hero-bottle block w-full max-w-[360px] focus:outline-none sm:max-w-[460px] lg:max-w-[560px]"
            >
              <img
                src="/hero-bottles-trio.jpg"
                alt="FRESHORA Mango Splash, Berry Blast, and Green Detox juice bottles surrounded by fresh fruits and green leaves"
                className="hero-photo-blend mx-auto h-auto w-full rounded-3xl object-contain drop-shadow-[0_22px_32px_rgba(25,58,34,0.14)] transition-transform duration-300 hover:scale-[1.015]"
              />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
