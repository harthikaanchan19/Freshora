import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BadgePercent,
  Bell,
  Boxes,
  ChevronDown,
  CreditCard,
  FolderTree,
  Image,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptIndianRupee,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Tag,
  Truck,
  User,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Button, Modal, StatusBadge } from '../components/UI';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/admin/notifications', label: 'Notifications', icon: Bell },
      { to: '/admin/audit-logs', label: 'Activity Logs', icon: Activity },
    ],
  },
  {
    label: 'Catalogue & Stock',
    items: [
      { to: '/admin/products', label: 'Products', icon: Package },
      { to: '/admin/categories', label: 'Categories', icon: FolderTree },
      { to: '/admin/ingredients', label: 'Ingredients', icon: Leaf },
      { to: '/admin/inventory', label: 'Inventory & Stock', icon: Boxes },
      { to: '/admin/suppliers', label: 'Suppliers', icon: Warehouse },
    ],
  },
  {
    label: 'Sales & Pricing',
    items: [
      { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
      { to: '/admin/shipments', label: 'Shipment Tracking', icon: Truck },
      { to: '/admin/payments', label: 'Payments & Refunds', icon: CreditCard },
      { to: '/admin/customers', label: 'Customers', icon: Users },
      { to: '/admin/promotions', label: 'Pricing & Promotions', icon: Tag },
      { to: '/admin/coupons', label: 'Coupons', icon: BadgePercent },
      { to: '/admin/taxes', label: 'GST & Tax Config', icon: ReceiptIndianRupee },
    ],
  },
  {
    label: 'Brand & Settings',
    items: [
      { to: '/admin/content', label: 'Brand & Banners', icon: Image },
      { to: '/admin/shipping', label: 'Shipping Config', icon: Truck },
      { to: '/admin/settings', label: 'Business Settings', icon: Settings },
    ],
  },
];

function getInitials(name, email) {
  const source = (name || email || 'AD').trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export default function AdminLayout() {
  const { admin, signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const profileRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  async function handleSignOut() {
    setProfileMenuOpen(false);
    await signOut();
    navigate('/admin/login', { replace: true });
  }

  const initials = getInitials(admin?.fullName, admin?.email);

  const renderSidebar = (isMobile = false) => {
    const isCompact = !isMobile && collapsed;
    return (
      <div className="flex h-full flex-col bg-[#193A22] text-[#FAF8F1] dark:bg-[#101A14]">
        {/* Brand Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-white/10 ${
            isCompact ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {isCompact ? (
            <div
              title="FRESHORA Admin"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAF8F1] text-[#254C2B] shadow-xs"
            >
              <Leaf className="h-5 w-5" />
            </div>
          ) : (
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-10 items-center justify-center rounded-xl bg-[#FAF8F1] px-2.5 py-1 shadow-xs">
                <img
                  src="/logo.png"
                  alt="FRESHORA"
                  className="h-7 w-auto max-w-[126px] object-contain"
                />
              </div>
              <span className="rounded-md bg-[#B8D66B]/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#B8D66B]">
                Admin
              </span>
            </div>
          )}

          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="rounded-lg p-1.5 text-white/80 hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav
          className="no-scrollbar flex-1 space-y-5 overflow-y-auto scroll-smooth px-2.5 py-4"
          aria-label="Admin Navigation"
        >
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {!isCompact && (
                <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-white/45">
                  {group.label}
                </p>
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      title={isCompact ? item.label : undefined}
                      onClick={() => isMobile && setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center rounded-xl text-sm font-medium transition-all duration-150 ${
                          isCompact ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2.5'
                        } ${
                          isActive
                            ? 'bg-[#254C2B] text-white shadow-xs ring-1 ring-[#B8D66B]/35'
                            : 'text-white/75 hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Collapse Toggle (Desktop) */}
        {!isMobile && (
          <div className="border-t border-white/10 p-2.5">
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`flex w-full items-center rounded-xl py-2 text-xs font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white ${
                isCompact ? 'justify-center px-2' : 'gap-2 px-3'
              }`}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4 shrink-0" />
              ) : (
                <>
                  <PanelLeftClose className="h-4 w-4 shrink-0" />
                  <span>Collapse Sidebar</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-screen overflow-hidden bg-warm-cream text-charcoal">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-soft-border transition-all duration-300 ease-in-out lg:block ${
          collapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {/* Mobile Slide-Out Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-68 max-w-[82vw] shadow-2xl">
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Navbar */}
        <header className="z-30 flex h-16 shrink-0 items-center justify-between border-b border-soft-border bg-soft-white/95 px-4 backdrop-blur-xs transition-colors lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="rounded-xl p-2 text-charcoal hover:bg-pale-sage lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden rounded-xl p-2 text-muted-text transition-colors hover:bg-pale-sage hover:text-charcoal lg:inline-flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <div className="hidden sm:block">
              <p className="text-sm font-semibold text-heading-ink">FRESHORA Operations</p>
              <p className="text-[11px] text-muted-text">Fresh Juice. Real Goodness.</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Light / Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-soft-border bg-warm-cream text-charcoal transition-colors hover:bg-pale-sage"
            >
              {isDark ? <Sun className="h-4 w-4 text-citrus-orange" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-xl border border-soft-border bg-warm-cream py-1.5 pr-2.5 pl-1.5 text-left transition-colors hover:bg-pale-sage"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-forest-green text-xs font-semibold text-white">
                  {initials}
                </div>
                <div className="hidden text-xs md:block">
                  <p className="max-w-[130px] truncate font-semibold text-charcoal">
                    {admin?.fullName || 'Admin'}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-muted-text" />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 rounded-2xl border border-soft-border bg-soft-white p-2 shadow-xl"
                >
                  <div className="flex items-center gap-3 border-b border-soft-border px-3 py-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest-green text-sm font-semibold text-white">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-charcoal">
                        {admin?.fullName || 'FRESHORA Admin'}
                      </p>
                      <p className="truncate text-xs text-muted-text">{admin?.email}</p>
                    </div>
                  </div>

                  <div className="mt-1.5 space-y-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setProfileModalOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-charcoal transition-colors hover:bg-pale-sage"
                    >
                      <User className="h-4 w-4 text-muted-text" />
                      <span>Profile Details</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Content Area (Hidden Scrollbar, Smooth Scrolling) */}
        <main className="no-scrollbar flex-1 overflow-y-auto scroll-smooth p-4 sm:p-6">
          <div className="mx-auto max-w-7xl pb-8">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Admin Profile Details Modal */}
      <Modal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        title="Admin Profile Details"
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-sm">
          <div className="flex items-center gap-3.5 rounded-xl border border-soft-border bg-warm-cream/70 p-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-forest-green text-base font-semibold text-white">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-charcoal">
                {admin?.fullName || 'FRESHORA Administrator'}
              </p>
              <p className="truncate text-xs text-muted-text">{admin?.email}</p>
            </div>
          </div>

          <div className="space-y-2.5 rounded-xl border border-soft-border p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-text">Account Status</span>
              <StatusBadge status="active" label="Active" />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-text">Assigned Roles</span>
              <div className="flex flex-wrap justify-end gap-1">
                {(admin?.roleCodes || []).map((code) => (
                  <span
                    key={code}
                    className="inline-flex items-center gap-1 rounded-full bg-pale-sage px-2.5 py-0.5 text-xs font-medium text-heading-ink"
                  >
                    <ShieldCheck className="h-3 w-3" />
                    {code}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs font-medium text-muted-text">User ID</span>
              <span className="truncate font-mono text-[11px] text-muted-text">{admin?.id}</span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => setProfileModalOpen(false)}>
              Close
            </Button>
            <Button variant="danger" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
