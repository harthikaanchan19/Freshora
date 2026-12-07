import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, Leaf, ShieldCheck, Truck } from 'lucide-react';
import './HeroSection.css';

export default function HeroSection() {
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  const sectionRef = useRef(null);
  const ambientBgRef = useRef(null);
  const bottlesLayerRef = useRef(null);
  const textLayerRef = useRef(null);
  const scrollCueRef = useRef(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    let rafId = 0;

    const updateScrollParallax = () => {
      rafId = 0;
      const section = sectionRef.current;
      if (!section) return;

      const rect = section.getBoundingClientRect();
      const height = Math.max(rect.height, 1);
      const progress = Math.max(0, Math.min(1.2, -rect.top / height));

      if (ambientBgRef.current) {
        ambientBgRef.current.style.transform = `translate3d(0, ${(progress * 32).toFixed(1)}px, 0) scale(${(1 + progress * 0.04).toFixed(4)})`;
      }
      if (bottlesLayerRef.current) {
        bottlesLayerRef.current.style.transform = `translate3d(0, ${(-progress * 44).toFixed(1)}px, 0)`;
      }
      if (textLayerRef.current) {
        textLayerRef.current.style.transform = `translate3d(0, ${(-progress * 30).toFixed(1)}px, 0)`;
        textLayerRef.current.style.opacity = String(Math.max(0, 1 - progress * 1.35).toFixed(3));
      }
      if (scrollCueRef.current) {
        scrollCueRef.current.style.opacity = String(Math.max(0, 1 - progress * 4).toFixed(3));
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScrollParallax);
    };

    updateScrollParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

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

  const parallaxStyle = (depth) => ({
    transform: `translate3d(${(parallax.x * depth).toFixed(1)}px, ${(parallax.y * depth).toFixed(1)}px, 0)`,
    transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
  });

  function handleScrollDown() {
    const next = document.getElementById('trust-strip');
    if (next) next.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <section
      ref={sectionRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative flex min-h-[calc(100vh-4.5rem)] w-full items-center overflow-hidden border-b border-[#E7E6DA] bg-[#FAF8F1]"
    >
      {/* Subtle Ambient Warm Cream / Sage Depth */}
      <div
        ref={ambientBgRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 will-change-transform bg-[radial-gradient(circle_at_74%_50%,rgba(238,242,229,0.68)_0%,rgba(250,248,241,0)_60%)]"
      />

      {/* Two-Part Hero Composition: 42% Left Text / 58% Right Bottles */}
      <div className="relative z-20 mx-auto flex w-full max-w-7xl flex-col items-center gap-8 px-4 py-8 sm:px-6 lg:flex-row lg:items-center lg:gap-8 lg:py-8">
        {/* LEFT SIDE – ~43% width */}
        <div
          ref={textLayerRef}
          className="w-full space-y-6 will-change-transform lg:w-[43%] lg:shrink-0"
        >
          <span className="hero-text-stagger-1 inline-flex items-center gap-2 rounded-full border border-[#6F963C]/35 bg-[#EEF2E5] px-3.5 py-1.5 text-xs font-semibold tracking-wide text-[#254C2B]">
            <Leaf className="h-3.5 w-3.5 text-[#6F963C]" />
            Freshness In Every Sip
          </span>

          <h1 className="hero-text-stagger-2 font-serif-store text-4xl leading-[1.06] tracking-tight text-[#193A22] sm:text-5xl lg:text-[58px] xl:text-[62px]">
            Fresh Juice.
            <br />
            <span className="text-[#254C2B]">Real Goodness.</span>
          </h1>

          <p className="hero-text-stagger-3 max-w-md text-base leading-relaxed text-[#292D27]/85 sm:text-lg">
            Freshly crafted juices made with real fruits and natural goodness.
          </p>

          <div className="hero-text-stagger-4 flex flex-wrap items-center gap-3.5 pt-1">
            <Link
              to="/shop"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-[#254C2B] px-8 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#193A22] hover:shadow-md"
            >
              Shop Juices
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/benefits"
              className="inline-flex h-12 items-center rounded-full border border-[#254C2B]/40 bg-white px-7 text-sm font-semibold text-[#254C2B] transition-colors hover:bg-[#EEF2E5]"
            >
              Explore Ingredients
            </Link>
          </div>

          <div className="hero-text-stagger-5 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-[#E7E6DA] pt-5 text-xs font-medium text-[#292D27]">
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

        {/* RIGHT SIDE – ~57% width (borderless transparent artwork, ~90% container height) */}
        <div className="flex w-full items-center justify-center lg:w-[57%] lg:justify-end">
          <div
            ref={bottlesLayerRef}
            className="relative flex h-[340px] w-full items-center justify-center will-change-transform sm:h-[440px] lg:h-[82vh] lg:max-h-[760px] lg:min-h-[480px] lg:justify-end"
            style={parallaxStyle(-4)}
          >
            <img
              src="/assets/hero-juice-splash.png"
              alt="FRESHORA Mango Splash, Berry Blast, and Green Detox juice bottles with fresh fruit splashes"
              className="hero-media-enter h-[90%] w-full object-contain object-center lg:object-right"
            />
            {/* Soft Warm Cream fade at the bottom of the bottles */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#FAF8F1] via-[#FAF8F1]/55 to-transparent sm:h-16"
            />
          </div>
        </div>
      </div>

      {/* Scroll-Down Indicator */}
      <button
        ref={scrollCueRef}
        type="button"
        onClick={handleScrollDown}
        aria-label="Scroll down to explore FRESHORA"
        className="absolute bottom-4 left-1/2 z-30 hidden -translate-x-1/2 flex-col items-center gap-1 rounded-full bg-white/85 px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-[#254C2B] shadow-2xs backdrop-blur-xs transition-colors hover:bg-[#EEF2E5] sm:inline-flex"
      >
        <span>Scroll</span>
        <ChevronDown className="hero-scroll-cue h-3.5 w-3.5 text-[#6F963C]" />
      </button>
    </section>
  );
}
