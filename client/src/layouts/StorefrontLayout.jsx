import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Heart,
  Loader2,
  Menu,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useCustomerAuth } from '../context/CustomerAuthContext';

export default function StorefrontLayout() {
  const { items, itemCount, subtotal, drawerOpen, setDrawerOpen, updateQuantity, removeItem } = useCart();
  const { wishlistCount } = useWishlist();
  const { isAuthenticated, customer } = useCustomerAuth();
  const navigate = useNavigate();

  const [storeMeta, setStoreMeta] = useState({ brand: null, business: null });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Live header search
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const searchRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    api
      .get('/store/settings')
      .then((res) => setStoreMeta({ brand: res.brand, business: res.business }))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }
    const controller = new AbortController();
    setSearchLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(
          `/store/products?search=${encodeURIComponent(trimmed)}&limit=6`,
          { signal: controller.signal }
        );
        setSearchResults(res.products || []);
      } catch {
        // Ignore abort
      } finally {
        if (!controller.signal.aborted) setSearchLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchTerm]);

  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setDrawerOpen(false);
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [setDrawerOpen]);

  const navLinks = [
    { to: '/', label: 'Home', end: true },
    { to: '/shop', label: 'Shop All' },
    { to: '/about', label: 'About Us' },
    { to: '/benefits', label: 'Ingredients' },
    { to: '/contact', label: 'Contact' },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F1] text-[#292D27]">
      {/* Announcement Bar */}
      {storeMeta.business?.announcement_is_active && storeMeta.business?.announcement_text && (
        <div className="bg-[#193A22] px-4 py-2 text-center text-xs font-medium text-[#FAF8F1]">
          {storeMeta.business.announcement_text}
        </div>
      )}

      {/* Main Header */}
      <header
        className={`sticky top-0 z-40 border-b border-[#E7E6DA] transition-all duration-300 ${
          scrolled
            ? 'bg-[#FAF8F1]/98 shadow-[0_4px_20px_rgba(25,58,34,0.06)] backdrop-blur-md'
            : 'bg-[#FAF8F1]/90 backdrop-blur-xs'
        }`}
      >
        <div className="mx-auto grid h-18 max-w-7xl grid-cols-2 items-center gap-4 px-4 sm:px-6 lg:grid-cols-[1fr_auto_1fr]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="rounded-lg p-2 text-[#292D27] transition-colors hover:bg-[#EEF2E5] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/" className="flex items-center">
              <img
                src="/logo.png"
                alt="FRESHORA — Fresh Juice. Real Goodness."
                className="h-10 w-auto max-w-[160px] object-contain"
              />
            </Link>
          </div>

          <nav className="hidden items-center justify-center gap-8 lg:flex" aria-label="Storefront Navigation">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `relative py-1 text-sm font-medium tracking-tight transition-colors ${
                    isActive
                      ? 'text-[#254C2B] after:absolute after:right-0 after:bottom-0 after:left-0 after:h-0.5 after:rounded-full after:bg-[#6F963C]'
                      : 'text-[#292D27] hover:text-[#254C2B]'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center justify-end gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search juices"
              className="rounded-full p-2 text-[#292D27] transition-colors hover:bg-[#EEF2E5]"
            >
              <Search className="h-5 w-5" />
            </button>

            <Link
              to="/wishlist"
              aria-label="Wishlist"
              className="relative rounded-full p-2 text-[#292D27] transition-colors hover:bg-[#EEF2E5]"
            >
              <Heart className="h-5 w-5" />
              {wishlistCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#6F963C] px-1 text-[10px] font-semibold text-white">
                  {wishlistCount}
                </span>
              )}
            </Link>

            <Link
              to={isAuthenticated ? '/account' : '/login'}
              aria-label={isAuthenticated ? customer?.full_name || 'My Account' : 'Sign In'}
              className="rounded-full p-2 text-[#292D27] transition-colors hover:bg-[#EEF2E5]"
            >
              <User className="h-5 w-5" />
            </Link>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open cart"
              className="relative rounded-full p-2 text-[#292D27] transition-colors hover:bg-[#EEF2E5]"
            >
              <ShoppingBag className="h-5 w-5" />
              {itemCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#254C2B] px-1 text-[10px] font-semibold text-white tabular-nums">
                  {itemCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Expandable Search Bar */}
        {searchOpen && (
          <div ref={searchRef} className="border-t border-[#E7E6DA] bg-white px-4 py-3 sm:px-6">
            <div className="mx-auto max-w-2xl">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearchOpen(false);
                  navigate(`/shop?search=${encodeURIComponent(searchTerm.trim())}`);
                }}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-[#6C7167]" />
                  <input
                    type="text"
                    autoFocus
                    placeholder="Search fresh juices, smoothies, categories..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="h-10 w-full rounded-full border border-[#E7E6DA] bg-[#FAF8F1] pr-4 pl-10 text-sm focus:border-[#254C2B] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="rounded-full p-2 text-[#6C7167] hover:bg-[#EEF2E5]"
                >
                  <X className="h-4 w-4" />
                </button>
              </form>

              {searchTerm.trim().length >= 2 && (
                <div className="mt-2 rounded-xl border border-[#E7E6DA] bg-white p-2 shadow-sm">
                  {searchLoading ? (
                    <div className="flex items-center gap-2 px-3 py-2 text-xs text-[#6C7167]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#254C2B]" />
                      Searching...
                    </div>
                  ) : searchResults.length === 0 ? (
                    <p className="px-3 py-2 text-xs text-[#6C7167]">No matching beverages found.</p>
                  ) : (
                    <div className="divide-y divide-[#E7E6DA]">
                      {searchResults.map((p) => {
                        const img = p.product_media?.find((m) => m.is_primary) || p.product_media?.[0];
                        const v = p.product_variants?.find((x) => x.is_default) || p.product_variants?.[0];
                        return (
                          <Link
                            key={p.id}
                            to={`/product/${p.slug}`}
                            onClick={() => setSearchOpen(false)}
                            className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-[#EEF2E5]/60"
                          >
                            <div className="flex items-center gap-3">
                              <div className="h-9 w-9 overflow-hidden rounded-md bg-[#FAF8F1]">
                                {img?.public_url ? (
                                  <img src={img.public_url} alt={p.name} className="h-full w-full object-cover" />
                                ) : (
                                  <Package className="m-2 h-5 w-5 text-[#6C7167]" />
                                )}
                              </div>
                              <span className="text-sm font-medium text-[#292D27]">{p.name}</span>
                            </div>
                            {v && (
                              <span className="text-xs font-semibold text-[#254C2B] tabular-nums">
                                ₹{Number(v.selling_price).toFixed(2)}
                              </span>
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobile Nav Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/45" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 flex w-72 max-w-[82vw] flex-col bg-[#FAF8F1] p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E7E6DA] pb-4">
              <img src="/logo.png" alt="FRESHORA" className="h-9 w-auto object-contain" />
              <button type="button" onClick={() => setMobileMenuOpen(false)} aria-label="Close menu">
                <X className="h-5 w-5 text-[#292D27]" />
              </button>
            </div>
            <nav className="mt-5 flex flex-col gap-3">
              {navLinks.map((l) => (
                <Link
                  key={l.to}
                  to={l.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3 py-2 text-base font-medium text-[#292D27] hover:bg-[#EEF2E5]"
                >
                  {l.label}
                </Link>
              ))}
              <Link
                to={isAuthenticated ? '/account' : '/login'}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2 text-base font-medium text-[#254C2B] hover:bg-[#EEF2E5]"
              >
                {isAuthenticated ? 'My Account' : 'Sign In / Register'}
              </Link>
            </nav>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Mini-Cart Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/45" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E7E6DA] px-5 py-4">
              <h2 className="font-serif-store text-xl text-[#193A22]">Your Cart ({itemCount})</h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close cart"
                className="rounded-lg p-1.5 text-[#6C7167] hover:bg-[#EEF2E5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="no-scrollbar flex-1 overflow-y-auto p-5">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <ShoppingBag className="h-12 w-12 text-[#6C7167]/40" />
                  <p className="mt-3 text-base font-medium text-[#292D27]">Your cart is empty</p>
                  <p className="mt-1 text-xs text-[#6C7167]">Explore our fresh juices and smoothies.</p>
                  <Link
                    to="/shop"
                    onClick={() => setDrawerOpen(false)}
                    className="mt-4 rounded-full bg-[#254C2B] px-5 py-2.5 text-xs font-semibold text-white"
                  >
                    Shop Juices
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-[#E7E6DA]">
                  {items.map((item) => (
                    <div key={item.variant_id} className="flex gap-3.5 py-4">
                      <div className="h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-[#E7E6DA] bg-[#FAF8F1]">
                        {item.image_url ? (
                          <img src={item.image_url} alt={item.product_name} className="h-full w-full object-cover" />
                        ) : (
                          <Package className="m-5 h-6 w-6 text-[#6C7167]" />
                        )}
                      </div>
                      <div className="flex flex-1 flex-col justify-between">
                        <div>
                          <Link
                            to={`/product/${item.slug}`}
                            onClick={() => setDrawerOpen(false)}
                            className="text-sm font-semibold text-[#292D27] hover:text-[#254C2B]"
                          >
                            {item.product_name}
                          </Link>
                          <p className="text-xs text-[#6C7167]">{item.variant_label}</p>
                        </div>
                        <div className="flex items-center justify-between pt-2">
                          <div className="inline-flex items-center rounded-full border border-[#E7E6DA]">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() => updateQuantity(item.variant_id, item.quantity - 1)}
                              className="p-1.5 text-[#292D27] hover:text-[#254C2B]"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="px-2.5 text-xs font-medium tabular-nums">{item.quantity}</span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() => updateQuantity(item.variant_id, item.quantity + 1)}
                              className="p-1.5 text-[#292D27] hover:text-[#254C2B]"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-[#193A22] tabular-nums">
                              ₹{(item.unit_price * item.quantity).toFixed(2)}
                            </span>
                            <button
                              type="button"
                              aria-label="Remove item"
                              onClick={() => removeItem(item.variant_id)}
                              className="text-[#6C7167] hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-[#E7E6DA] bg-[#FAF8F1] p-5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#6C7167]">Estimated Subtotal</span>
                  <span className="text-lg font-semibold text-[#193A22] tabular-nums">
                    ₹{subtotal.toFixed(2)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#6C7167]">
                  Final discounts, taxes, and delivery fees are calculated at checkout.
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <Link
                    to="/cart"
                    onClick={() => setDrawerOpen(false)}
                    className="flex h-11 items-center justify-center rounded-full border border-[#254C2B] text-xs font-semibold text-[#254C2B] hover:bg-[#EEF2E5]"
                  >
                    View Cart
                  </Link>
                  <Link
                    to="/checkout"
                    onClick={() => setDrawerOpen(false)}
                    className="flex h-11 items-center justify-center rounded-full bg-[#254C2B] text-xs font-semibold text-white hover:bg-[#193A22]"
                  >
                    Checkout
                  </Link>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Storefront Footer */}
      <footer className="relative mt-6 bg-[#193A22] text-[#FAF8F1]">
        {/* Decorative Organic Botanical Wave Top Edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none -mt-10 w-full overflow-hidden leading-none sm:-mt-14 lg:-mt-16"
        >
          <svg
            viewBox="0 0 1440 96"
            preserveAspectRatio="none"
            className="block h-10 w-full sm:h-14 lg:h-16"
          >
            <path
              d="M0,48 C220,92 460,8 720,44 C980,80 1220,14 1440,46 L1440,96 L0,96 Z"
              fill="#6F963C"
              fillOpacity="0.22"
            />
            <path
              d="M0,62 C260,16 520,90 800,48 C1060,10 1280,72 1440,36 L1440,96 L0,96 Z"
              fill="#193A22"
            />
          </svg>
        </div>
        <div className="mx-auto grid max-w-7xl gap-10 px-4 pt-8 pb-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <Link to="/" className="inline-flex rounded-xl bg-[#FAF8F1] px-3.5 py-2 shadow-xs">
              <img src="/logo.png" alt="FRESHORA" className="h-8 w-auto object-contain" />
            </Link>
            <p className="font-serif-store text-lg text-[#FAF8F1]">
              {storeMeta.brand?.tagline || 'Fresh Juice. Real Goodness.'}
            </p>
            <p className="max-w-xs text-xs leading-relaxed text-[#FAF8F1]/75">
              Small-batch, cold-pressed juices and botanical blends crafted daily from honest ingredients and delivered fresh.
            </p>
            <p className="text-xs text-[#B8D66B]/90">
              {storeMeta.brand?.city || 'Udupi'}, {storeMeta.brand?.state || 'Karnataka'},{' '}
              {storeMeta.brand?.country || 'India'}
            </p>
          </div>

          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B8D66B]">Shop</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#FAF8F1]/80">
              <li><Link to="/shop" className="transition-colors hover:text-white">Shop All Juices</Link></li>
              <li><Link to="/benefits" className="transition-colors hover:text-white">Ingredients & Benefits</Link></li>
              <li><Link to="/wishlist" className="transition-colors hover:text-white">Wishlist</Link></li>
              <li><Link to="/cart" className="transition-colors hover:text-white">Shopping Cart</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B8D66B]">Company & Support</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#FAF8F1]/80">
              <li><Link to="/about" className="transition-colors hover:text-white">About Us</Link></li>
              <li><Link to="/contact" className="transition-colors hover:text-white">Contact Us</Link></li>
              <li><Link to="/faq" className="transition-colors hover:text-white">FAQ</Link></li>
              <li><Link to="/admin" className="transition-colors hover:text-white">Admin Portal</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B8D66B]">Policies</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#FAF8F1]/80">
              <li><Link to="/policies/shipping" className="transition-colors hover:text-white">Shipping Policy</Link></li>
              <li><Link to="/policies/refund" className="transition-colors hover:text-white">Cancellation & Refund</Link></li>
              <li><Link to="/policies/privacy" className="transition-colors hover:text-white">Privacy Policy</Link></li>
              <li><Link to="/policies/terms" className="transition-colors hover:text-white">Terms & Conditions</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 px-4 py-5 text-xs text-[#FAF8F1]/65 sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 sm:flex-row">
            <span>© {new Date().getFullYear()} {storeMeta.brand?.brand_name || 'FRESHORA'}. All rights reserved.</span>
            <span>Crafted with 100% real fruit & botanicals</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
