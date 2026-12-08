import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Heart,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Package,
  Pencil,
  Phone,
  Plus,
  Star,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';
import { api } from '../../lib/api';
import {
  normalizeIndianPhone,
  validateAddressLine,
  validateCityOrState,
  validateConfirmPassword,
  validateFullName,
  validateIndianPhone,
  validateIndianPincode,
  validatePassword,
} from '../../lib/validation';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { useWishlist } from '../../context/WishlistContext';

const EMPTY_ADDRESS = {
  label: 'Home',
  recipient_name: '',
  phone: '',
  address_line1: '',
  address_line2: '',
  landmark: '',
  city: 'Udupi',
  state: 'Karnataka',
  postal_code: '',
  is_default: false,
};

function getInitials(name, email) {
  const source = String(name || email || 'F').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function getFirstName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return parts[0] || 'there';
}

export default function CustomerAccountPage() {
  const { customer, refreshProfile, signOut, updatePassword } = useCustomerAuth();
  const { serverItems: wishlistItems, toggleWishlist } = useWishlist();
  const navigate = useNavigate();

  const [tab, setTab] = useState('profile');
  const [orders, setOrders] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [ordersError, setOrdersError] = useState('');

  // Profile form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState({ type: '', text: '' });

  // Address form state (add + edit)
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [editingAddrId, setEditingAddrId] = useState(null);
  const [addrForm, setAddrForm] = useState(EMPTY_ADDRESS);
  const [savingAddr, setSavingAddr] = useState(false);
  const [addrError, setAddrError] = useState('');

  // Order item rating & review state
  const [activeReviewKey, setActiveReviewKey] = useState(''); // `${orderId}:${itemId}`
  const [reviewRating, setReviewRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState({ type: '', text: '' });

  // Change Password state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdNotice, setPwdNotice] = useState({ type: '', text: '' });

  async function loadAccountData() {
    setLoadingData(true);
    setOrdersError('');
    try {
      const [ordRes, addrRes] = await Promise.all([
        api.get('/customer/orders'),
        api.get('/customer/addresses'),
      ]);
      setOrders(ordRes.orders || []);
      setAddresses(addrRes.addresses || []);
    } catch (err) {
      setOrdersError(err.message || 'Failed to load your orders. Please refresh.');
    } finally {
      setLoadingData(false);
    }
  }

  useEffect(() => {
    if (customer?.id) {
      setFullName(customer.full_name || '');
      setPhone(customer.phone || '');
      loadAccountData();
    } else {
      setOrders([]);
      setAddresses([]);
      setLoadingData(false);
    }
  }, [customer?.id]);

  async function handleProfileSave(e) {
    e.preventDefault();
    setProfileNotice({ type: '', text: '' });
    const profileErr =
      validateFullName(fullName) || validateIndianPhone(phone, { required: false });
    if (profileErr) {
      setProfileNotice({ type: 'error', text: profileErr });
      return;
    }
    setSavingProfile(true);
    try {
      await api.put('/customer/profile', {
        full_name: fullName.trim(),
        phone: phone.trim() ? normalizeIndianPhone(phone) : null,
      });
      await refreshProfile();
      setProfileNotice({ type: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      setProfileNotice({ type: 'error', text: err.message || 'Failed to update profile.' });
    } finally {
      setSavingProfile(false);
    }
  }

  function openAddAddress() {
    setEditingAddrId(null);
    setAddrForm({
      ...EMPTY_ADDRESS,
      recipient_name: customer?.full_name || '',
      phone: customer?.phone || '',
    });
    setAddrError('');
    setShowAddrForm(true);
  }

  function openEditAddress(addr) {
    setEditingAddrId(addr.id);
    setAddrForm({
      label: addr.label || 'Home',
      recipient_name: addr.recipient_name || '',
      phone: addr.phone || '',
      address_line1: addr.address_line1 || '',
      address_line2: addr.address_line2 || '',
      landmark: addr.landmark || '',
      city: addr.city || 'Udupi',
      state: addr.state || 'Karnataka',
      postal_code: addr.postal_code || '',
      is_default: Boolean(addr.is_default),
    });
    setAddrError('');
    setShowAddrForm(true);
  }

  async function handleSaveAddress(e) {
    e.preventDefault();
    const addrValidation =
      validateFullName(addrForm.recipient_name) ||
      validateIndianPhone(addrForm.phone, { required: true }) ||
      validateAddressLine(addrForm.address_line1) ||
      validateCityOrState(addrForm.city, 'City') ||
      validateCityOrState(addrForm.state, 'State') ||
      validateIndianPincode(addrForm.postal_code);
    if (addrValidation) {
      setAddrError(addrValidation);
      return;
    }
    setAddrError('');
    setSavingAddr(true);
    try {
      if (editingAddrId) {
        await api.put(`/customer/addresses/${editingAddrId}`, addrForm);
      } else {
        await api.post('/customer/addresses', addrForm);
      }
      setShowAddrForm(false);
      setEditingAddrId(null);
      setAddrForm(EMPTY_ADDRESS);
      await loadAccountData();
    } catch (err) {
      setAddrError(err.message || 'Unable to save address.');
    } finally {
      setSavingAddr(false);
    }
  }

  async function handleDeleteAddress(id) {
    try {
      await api.delete(`/customer/addresses/${id}`);
      if (editingAddrId === id) {
        setShowAddrForm(false);
        setEditingAddrId(null);
      }
      await loadAccountData();
    } catch (err) {
      setAddrError(err.message || 'Unable to delete address.');
    }
  }

  async function handlePasswordSave(e) {
    e.preventDefault();
    setPwdNotice({ type: '', text: '' });
    const pwdErr = validatePassword(newPassword) || validateConfirmPassword(newPassword, confirmPassword);
    if (pwdErr) {
      setPwdNotice({ type: 'error', text: pwdErr });
      return;
    }
    setSavingPwd(true);
    try {
      await updatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPwdNotice({ type: 'success', text: 'Your password has been updated.' });
    } catch (err) {
      setPwdNotice({ type: 'error', text: err.message || 'Failed to update password.' });
    } finally {
      setSavingPwd(false);
    }
  }

  async function handleLogout() {
    await signOut();
    navigate('/', { replace: true });
  }

  const navItems = [
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'orders', label: 'My Orders', icon: Package, badge: orders.length || null },
    { id: 'addresses', label: 'My Addresses', icon: MapPin, badge: addresses.length || null },
    { id: 'wishlist', label: 'Wishlist', icon: Heart, badge: wishlistItems.length || null },
    { id: 'password', label: 'Change Password', icon: Lock },
  ];

  return (
    <div className="min-h-[75vh] bg-[#FAF8F1] py-8 sm:py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Simple Page Heading */}
        <div className="mb-7">
          <h1 className="font-serif-store text-3xl text-[#193A22] sm:text-4xl">My Account</h1>
          <p className="mt-1 text-sm text-[#6C7167]">
            Welcome back, {getFirstName(customer?.full_name)}. Manage your profile, orders and addresses.
          </p>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left Column: Compact Profile Card + Account Navigation */}
          <aside className="space-y-4 lg:col-span-4">
            {/* Compact Profile Card */}
            <div className="rounded-2xl border border-[#E7E6DA] bg-white p-5 shadow-2xs">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EEF2E5] font-serif-store text-lg font-semibold text-[#254C2B]">
                  {getInitials(customer?.full_name, customer?.email)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-[#193A22]">
                    {customer?.full_name || 'FRESHORA Customer'}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[#6C7167]">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-[#6F963C]" />
                    <span className="truncate">{customer?.email || '—'}</span>
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#6C7167]">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-[#6F963C]" />
                    <span>{customer?.phone || 'Phone not added'}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Account Navigation */}
            <nav
              aria-label="Account navigation"
              className="rounded-2xl border border-[#E7E6DA] bg-white p-2 shadow-2xs"
            >
              <div className="flex flex-col gap-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[#254C2B] text-white'
                          : 'text-[#292D27] hover:bg-[#EEF2E5]/70'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className={`h-4 w-4 ${active ? 'text-[#B8D66B]' : 'text-[#6F963C]'}`} />
                        <span>{item.label}</span>
                      </span>
                      {item.badge !== null && item.badge !== undefined && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                            active
                              ? 'bg-white/15 text-white'
                              : 'bg-[#EEF2E5] text-[#254C2B]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}

                <div className="my-1 border-t border-[#E7E6DA]" />

                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </button>
              </div>
            </nav>
          </aside>

          {/* Right Column: Spacious Content Card */}
          <section className="rounded-2xl border border-[#E7E6DA] bg-white p-5 shadow-2xs sm:p-7 lg:col-span-8">
            {/* 1. My Profile */}
            {tab === 'profile' && (
              <div>
                <div className="mb-5 border-b border-[#E7E6DA] pb-4">
                  <h2 className="font-serif-store text-2xl text-[#193A22]">My Profile</h2>
                  <p className="mt-0.5 text-xs text-[#6C7167]">
                    Update your name and contact number.
                  </p>
                </div>

                <form onSubmit={handleProfileSave} className="max-w-lg space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#292D27]">Full Name</label>
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="mt-1.5 h-10 w-full rounded-xl border border-[#E7E6DA] bg-[#FAF8F1]/60 px-3.5 text-sm text-[#292D27] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#292D27]">Email Address</label>
                    <input
                      disabled
                      value={customer?.email || ''}
                      className="mt-1.5 h-10 w-full cursor-not-allowed rounded-xl border border-[#E7E6DA] bg-[#EEF2E5]/50 px-3.5 text-sm text-[#6C7167]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#292D27]">Phone Number</label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g., +91 9876543210"
                      className="mt-1.5 h-10 w-full rounded-xl border border-[#E7E6DA] bg-[#FAF8F1]/60 px-3.5 text-sm text-[#292D27] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {profileNotice.text && (
                    <div
                      role="status"
                      className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                        profileNotice.type === 'error'
                          ? 'border-red-200 bg-red-50 text-red-700'
                          : 'border-[#6F963C]/40 bg-[#EEF2E5] text-[#193A22]'
                      }`}
                    >
                      {profileNotice.type === 'success' && <CheckCircle2 className="h-4 w-4 text-[#254C2B]" />}
                      <span>{profileNotice.text}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="inline-flex h-10 items-center justify-center rounded-full bg-[#254C2B] px-6 text-xs font-semibold text-white transition-colors hover:bg-[#193A22] disabled:opacity-60"
                  >
                    {savingProfile ? 'Saving...' : 'Save Changes'}
                  </button>
                </form>
              </div>
            )}

            {/* 2. My Orders */}
            {tab === 'orders' && (
              <div>
                <div className="mb-5 border-b border-[#E7E6DA] pb-4">
                  <h2 className="font-serif-store text-2xl text-[#193A22]">My Orders</h2>
                  <p className="mt-0.5 text-xs text-[#6C7167]">
                    Track your fresh juice deliveries and view order details.
                  </p>
                </div>

                {ordersError && (
                  <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
                    {ordersError}
                  </div>
                )}

                {reviewNotice.text && (
                  <div
                    className={`mb-4 rounded-xl border px-4 py-2.5 text-xs font-medium ${
                      reviewNotice.type === 'error'
                        ? 'border-red-200 bg-red-50 text-red-700'
                        : 'border-[#6F963C]/40 bg-[#EEF2E5] text-[#193A22]'
                    }`}
                  >
                    {reviewNotice.text}
                  </div>
                )}

                {loadingData ? (
                  <p className="py-8 text-center text-sm text-[#6C7167]">Loading orders...</p>
                ) : orders.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#E7E6DA] bg-[#FAF8F1]/60 p-10 text-center text-sm text-[#6C7167]">
                    You haven&apos;t placed any orders yet.{' '}
                    <Link to="/shop" className="font-semibold text-[#254C2B] underline">
                      Start shopping
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {orders.map((o) => {
                      const itemsList = o.order_items || [];
                      const firstItem = itemsList[0] || null;
                      const extraCount = Math.max(0, itemsList.length - 1);
                      const itemCount = itemsList.reduce(
                        (sum, item) => sum + Number(item.quantity || 0),
                        0
                      );
                      const isDelivered =
                        Boolean(o.is_delivered) ||
                        o.order_status === 'delivered' ||
                        o.shipment?.current_status === 'Delivered';

                      return (
                        <div
                          key={o.id}
                          className="rounded-xl border border-[#E7E6DA] bg-[#FAF8F1]/50 p-4 text-sm transition-colors hover:bg-[#EEF2E5]/35"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex min-w-0 items-center gap-3.5">
                              <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E7E6DA] bg-[#EEF2E5]/60 p-1">
                                {firstItem?.product_image_url ? (
                                  <img
                                    src={firstItem.product_image_url}
                                    alt={firstItem.product_name_snapshot || 'FRESHORA product'}
                                    loading="lazy"
                                    className="h-full w-full object-contain"
                                  />
                                ) : (
                                  <Package className="h-5 w-5 text-[#254C2B]/60" />
                                )}
                                {extraCount > 0 && (
                                  <span
                                    title={`${extraCount} more product${extraCount > 1 ? 's' : ''}`}
                                    className="absolute right-0.5 bottom-0.5 rounded-md bg-[#254C2B] px-1.5 py-0.5 text-[10px] leading-none font-bold text-white"
                                  >
                                    +{extraCount}
                                  </span>
                                )}
                              </div>

                              <div className="min-w-0">
                                <Link
                                  to={`/account/orders/${o.id}`}
                                  className="font-mono font-semibold text-[#254C2B] hover:underline"
                                >
                                  {o.order_number}
                                </Link>
                                {firstItem?.product_name_snapshot && (
                                  <p className="mt-0.5 truncate text-xs font-medium text-[#193A22]">
                                    {firstItem.product_name_snapshot}
                                    {extraCount > 0 ? ` + ${extraCount} more` : ''}
                                  </p>
                                )}
                                <p className="mt-0.5 text-xs text-[#6C7167]">
                                  {new Date(o.placed_at).toLocaleDateString('en-IN', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                  })}{' '}
                                  • Qty: {itemCount}
                                </p>
                                {(o.shipment?.courier_name || o.shipment?.tracking_number) && (
                                  <p className="mt-1 text-xs text-[#254C2B]">
                                    {o.shipment.courier_name || 'Courier'}
                                    {o.shipment.tracking_number ? ` • Tracking: ${o.shipment.tracking_number}` : ''}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                                  ['cancelled', 'rejected'].includes(o.order_status) ||
                                  ['Delivery Failed', 'Returned'].includes(o.shipment?.current_status)
                                    ? 'bg-red-50 text-red-700'
                                    : ['awaiting_payment', 'pending'].includes(o.order_status)
                                      ? 'bg-amber-50 text-amber-800'
                                      : 'bg-[#EEF2E5] text-[#193A22]'
                                }`}
                              >
                                {o.shipment?.current_status || o.order_status.replace(/_/g, ' ')}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${
                                  o.payment_status === 'paid'
                                    ? 'bg-emerald-50 text-emerald-800'
                                    : o.payment_status === 'failed' || o.payment_status === 'cancelled'
                                      ? 'bg-red-50 text-red-700'
                                      : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                {String(o.payment_status || 'pending').replace(/_/g, ' ')}
                              </span>
                              <span className="font-semibold tabular-nums text-[#292D27]">
                                ₹{Number(o.grand_total).toFixed(2)}
                              </span>
                              {!['cancelled', 'rejected'].includes(o.order_status) && (
                                <Link
                                  to={`/account/orders/${o.id}`}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-[#254C2B]/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#254C2B] transition-colors hover:bg-[#EEF2E5]"
                                >
                                  <Truck className="h-3.5 w-3.5" />
                                  Track Order
                                </Link>
                              )}
                            </div>
                          </div>

                          {/* 5-Star Product Rating Section (Delivered Orders Only) */}
                          {isDelivered && itemsList.length > 0 && (
                            <div className="mt-3.5 space-y-2.5 border-t border-[#E7E6DA] pt-3">
                              {itemsList.map((item) => {
                                const itemKey = `${o.id}:${item.id}`;
                                const isEditingThis = activeReviewKey === itemKey;
                                const savedReview = item.review;

                                return (
                                  <div
                                    key={item.id}
                                    className="rounded-xl border border-[#E7E6DA]/80 bg-white px-3.5 py-2.5 text-xs"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="min-w-0">
                                        <p className="truncate font-semibold text-[#193A22]">
                                          {item.product_name_snapshot}
                                        </p>
                                        <p className="text-[11px] text-[#6C7167]">
                                          {savedReview ? 'You rated this product' : 'Rate Product'}
                                        </p>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-2.5">
                                        <div className="flex items-center gap-0.5" role="group" aria-label={`Rate ${item.product_name_snapshot}`}>
                                          {[1, 2, 3, 4, 5].map((starVal) => {
                                            const activeVal = isEditingThis
                                              ? hoverRating || reviewRating
                                              : savedReview?.rating || 0;
                                            const filled = starVal <= activeVal;
                                            return (
                                              <button
                                                key={starVal}
                                                type="button"
                                                title={`${starVal} star${starVal > 1 ? 's' : ''}`}
                                                onMouseEnter={() => {
                                                  if (isEditingThis) setHoverRating(starVal);
                                                }}
                                                onMouseLeave={() => {
                                                  if (isEditingThis) setHoverRating(0);
                                                }}
                                                onClick={() => {
                                                  setReviewNotice({ type: '', text: '' });
                                                  setActiveReviewKey(itemKey);
                                                  setReviewRating(starVal);
                                                  setHoverRating(0);
                                                  setReviewText(savedReview?.comment || '');
                                                  setEditingReviewId(savedReview?.id || null);
                                                }}
                                                className="p-0.5 transition-transform hover:scale-110"
                                              >
                                                <Star
                                                  className={`h-4 w-4 ${
                                                    filled
                                                      ? 'fill-amber-400 text-amber-400'
                                                      : 'text-[#C5C7C0]'
                                                  }`}
                                                />
                                              </button>
                                            );
                                          })}
                                        </div>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            setReviewNotice({ type: '', text: '' });
                                            if (isEditingThis) {
                                              setActiveReviewKey('');
                                              setEditingReviewId(null);
                                            } else {
                                              setActiveReviewKey(itemKey);
                                              setReviewRating(savedReview?.rating || 5);
                                              setHoverRating(0);
                                              setReviewText(savedReview?.comment || '');
                                              setEditingReviewId(savedReview?.id || null);
                                            }
                                          }}
                                          className="rounded-full border border-[#254C2B]/25 bg-transparent px-3 py-1 text-[11px] font-semibold text-[#254C2B] transition-colors hover:bg-[#EEF2E5]"
                                        >
                                          {savedReview ? 'Edit Review' : 'Write a Review'}
                                        </button>
                                      </div>
                                    </div>

                                    {savedReview?.comment && !isEditingThis && (
                                      <p className="mt-1.5 text-[11px] italic text-[#6C7167]">
                                        &ldquo;{savedReview.comment}&rdquo;
                                      </p>
                                    )}

                                    {isEditingThis && (
                                      <form
                                        onSubmit={async (e) => {
                                          e.preventDefault();
                                          if (!reviewRating || reviewRating < 1) {
                                            setReviewNotice({ type: 'error', text: 'Please select 1 to 5 stars.' });
                                            return;
                                          }
                                          setSubmittingReview(true);
                                          setReviewNotice({ type: '', text: '' });
                                          try {
                                            const res = editingReviewId
                                              ? await api.put(`/customer/order-reviews/${editingReviewId}`, {
                                                  rating: reviewRating,
                                                  review_text: reviewText,
                                                })
                                              : await api.post('/customer/order-reviews', {
                                                  order_id: o.id,
                                                  order_item_id: item.id,
                                                  rating: reviewRating,
                                                  review_text: reviewText,
                                                });

                                            const saved = res.review;
                                            setOrders((prev) =>
                                              prev.map((ord) =>
                                                ord.id !== o.id
                                                  ? ord
                                                  : {
                                                      ...ord,
                                                      order_items: (ord.order_items || []).map((it) =>
                                                        it.id === item.id ? { ...it, review: saved } : it
                                                      ),
                                                    }
                                              )
                                            );
                                            setActiveReviewKey('');
                                            setEditingReviewId(null);
                                            setReviewNotice({
                                              type: 'success',
                                              text: editingReviewId
                                                ? `Updated your ${reviewRating}-star review for ${item.product_name_snapshot}.`
                                                : `Thank you! Submitted your ${reviewRating}-star rating for ${item.product_name_snapshot}.`,
                                            });
                                          } catch (err) {
                                            setReviewNotice({
                                              type: 'error',
                                              text: err.message || 'Could not save your review.',
                                            });
                                          } finally {
                                            setSubmittingReview(false);
                                          }
                                        }}
                                        className="mt-3 space-y-2.5 border-t border-[#E7E6DA] pt-2.5"
                                      >
                                        <div className="flex items-center justify-between text-[11px] text-[#6C7167]">
                                          <span>Selected rating: <strong className="text-[#193A22]">{reviewRating} / 5 stars</strong></span>
                                        </div>
                                        <textarea
                                          rows={2}
                                          placeholder="Share your feedback on taste, freshness, or packaging (optional)..."
                                          value={reviewText}
                                          onChange={(e) => setReviewText(e.target.value)}
                                          className="w-full rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] px-3 py-2 text-xs text-[#292D27] focus:border-[#254C2B] focus:outline-none"
                                        />
                                        <div className="flex justify-end gap-2">
                                          <button
                                            type="button"
                                            disabled={submittingReview}
                                            onClick={() => {
                                              setActiveReviewKey('');
                                              setEditingReviewId(null);
                                            }}
                                            className="rounded-full border border-[#E7E6DA] bg-white px-3.5 py-1 text-[11px] font-medium text-[#6C7167] hover:bg-[#FAF8F1]"
                                          >
                                            Cancel
                                          </button>
                                          <button
                                            type="submit"
                                            disabled={submittingReview}
                                            className="rounded-full bg-[#254C2B] px-4 py-1 text-[11px] font-semibold text-white hover:bg-[#193A22] disabled:opacity-60"
                                          >
                                            {submittingReview ? 'Submitting...' : editingReviewId ? 'Update Review' : 'Submit Review'}
                                          </button>
                                        </div>
                                      </form>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 3. My Addresses */}
            {tab === 'addresses' && (
              <div>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E6DA] pb-4">
                  <div>
                    <h2 className="font-serif-store text-2xl text-[#193A22]">My Addresses</h2>
                    <p className="mt-0.5 text-xs text-[#6C7167]">
                      Manage your saved delivery addresses.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openAddAddress}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#254C2B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#193A22]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Address
                  </button>
                </div>

                {addrError && (
                  <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                    {addrError}
                  </div>
                )}

                {showAddrForm && (
                  <form
                    onSubmit={handleSaveAddress}
                    className="mb-5 space-y-3 rounded-xl border border-[#E7E6DA] bg-[#EEF2E5]/45 p-4 sm:p-5"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-[#193A22]">
                        {editingAddrId ? 'Edit Address' : 'Add New Address'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddrForm(false);
                          setEditingAddrId(null);
                          setAddrError('');
                        }}
                        aria-label="Close address form"
                        className="rounded-lg p-1 text-[#6C7167] hover:bg-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        placeholder="Label (Home / Office)"
                        value={addrForm.label}
                        onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                        className="h-10 rounded-xl border border-[#E7E6DA] bg-white px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                      />
                      <input
                        required
                        placeholder="Recipient Name *"
                        value={addrForm.recipient_name}
                        onChange={(e) => setAddrForm({ ...addrForm, recipient_name: e.target.value })}
                        className="h-10 rounded-xl border border-[#E7E6DA] bg-white px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                      />
                      <input
                        required
                        placeholder="Phone *"
                        value={addrForm.phone}
                        onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                        className="h-10 rounded-xl border border-[#E7E6DA] bg-white px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                      />
                    </div>

                    <input
                      required
                      placeholder="Address Line 1 *"
                      value={addrForm.address_line1}
                      onChange={(e) => setAddrForm({ ...addrForm, address_line1: e.target.value })}
                      className="h-10 w-full rounded-xl border border-[#E7E6DA] bg-white px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                    />

                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        placeholder="Address Line 2 (Optional)"
                        value={addrForm.address_line2}
                        onChange={(e) => setAddrForm({ ...addrForm, address_line2: e.target.value })}
                        className="h-10 rounded-xl border border-[#E7E6DA] bg-white px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                      />
                      <input
                        placeholder="Landmark (Optional)"
                        value={addrForm.landmark}
                        onChange={(e) => setAddrForm({ ...addrForm, landmark: e.target.value })}
                        className="h-10 rounded-xl border border-[#E7E6DA] bg-white px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                      />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        required
                        placeholder="City *"
                        value={addrForm.city}
                        onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                        className="h-10 rounded-xl border border-[#E7E6DA] bg-white px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                      />
                      <input
                        required
                        placeholder="State *"
                        value={addrForm.state}
                        onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                        className="h-10 rounded-xl border border-[#E7E6DA] bg-white px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                      />
                      <input
                        required
                        placeholder="PIN Code *"
                        value={addrForm.postal_code}
                        onChange={(e) => setAddrForm({ ...addrForm, postal_code: e.target.value })}
                        className="h-10 rounded-xl border border-[#E7E6DA] bg-white px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                      />
                    </div>

                    <label className="flex items-center gap-2 text-xs text-[#292D27]">
                      <input
                        type="checkbox"
                        checked={addrForm.is_default}
                        onChange={(e) => setAddrForm({ ...addrForm, is_default: e.target.checked })}
                        className="rounded border-[#E7E6DA] text-[#254C2B]"
                      />
                      Set as default delivery address
                    </label>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddrForm(false);
                          setEditingAddrId(null);
                        }}
                        className="h-9 rounded-full border border-[#E7E6DA] bg-white px-4 text-xs font-semibold text-[#292D27]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingAddr}
                        className="h-9 rounded-full bg-[#254C2B] px-5 text-xs font-semibold text-white hover:bg-[#193A22] disabled:opacity-60"
                      >
                        {savingAddr ? 'Saving...' : editingAddrId ? 'Update Address' : 'Save Address'}
                      </button>
                    </div>
                  </form>
                )}

                {addresses.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#E7E6DA] bg-[#FAF8F1]/60 p-10 text-center text-sm text-[#6C7167]">
                    No saved addresses yet. Add one for faster checkout.
                  </div>
                ) : (
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    {addresses.map((a) => (
                      <div
                        key={a.id}
                        className="flex flex-col justify-between rounded-xl border border-[#E7E6DA] bg-[#FAF8F1]/50 p-4 text-sm"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#193A22]">{a.label || 'Address'}</span>
                            {a.is_default && (
                              <span className="rounded-full bg-[#EEF2E5] px-2.5 py-0.5 text-[11px] font-semibold text-[#254C2B]">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-xs font-medium text-[#292D27]">
                            {a.recipient_name} • {a.phone}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#6C7167]">
                            {a.address_line1}
                            {a.address_line2 ? `, ${a.address_line2}` : ''}
                            {a.landmark ? `, ${a.landmark}` : ''}, {a.city}, {a.state} {a.postal_code}
                          </p>
                        </div>

                        <div className="mt-3 flex items-center gap-3 border-t border-[#E7E6DA] pt-2.5">
                          <button
                            type="button"
                            onClick={() => openEditAddress(a)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#254C2B] hover:underline"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAddress(a.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 4. Wishlist */}
            {tab === 'wishlist' && (
              <div>
                <div className="mb-5 border-b border-[#E7E6DA] pb-4">
                  <h2 className="font-serif-store text-2xl text-[#193A22]">Wishlist</h2>
                  <p className="mt-0.5 text-xs text-[#6C7167]">
                    Your saved juices and smoothies.
                  </p>
                </div>

                {wishlistItems.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#E7E6DA] bg-[#FAF8F1]/60 p-10 text-center text-sm text-[#6C7167]">
                    Your wishlist is empty.{' '}
                    <Link to="/shop" className="font-semibold text-[#254C2B] underline">
                      Explore juices
                    </Link>
                  </div>
                ) : (
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    {wishlistItems.map((item) => {
                      const p = item.products;
                      if (!p) return null;
                      const defaultVar =
                        (p.product_variants || []).find((v) => v.is_default) ||
                        p.product_variants?.[0];

                      return (
                        <div
                          key={item.id || p.id}
                          className="flex items-center gap-3.5 rounded-xl border border-[#E7E6DA] bg-[#FAF8F1]/50 p-3.5"
                        >
                          <Link
                            to={`/product/${p.slug}`}
                            className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[#E7E6DA] bg-white"
                          >
                            {p.image_url ? (
                              <img
                                src={p.image_url}
                                alt={p.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-[#EEF2E5] text-[#254C2B]">
                                <Heart className="h-5 w-5" />
                              </div>
                            )}
                          </Link>

                          <div className="min-w-0 flex-1">
                            <Link
                              to={`/product/${p.slug}`}
                              className="block truncate text-sm font-semibold text-[#193A22] hover:underline"
                            >
                              {p.name}
                            </Link>
                            {defaultVar && (
                              <p className="mt-0.5 text-xs font-medium text-[#254C2B]">
                                ₹{Number(defaultVar.selling_price).toFixed(2)}{' '}
                                <span className="text-[#6C7167]">• {defaultVar.variant_label}</span>
                              </p>
                            )}
                            <div className="mt-2 flex items-center gap-3">
                              <Link
                                to={`/product/${p.slug}`}
                                className="text-xs font-semibold text-[#254C2B] hover:underline"
                              >
                                View
                              </Link>
                              <button
                                type="button"
                                onClick={() => toggleWishlist(p.id)}
                                className="text-xs font-semibold text-red-700 hover:underline"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 5. Change Password */}
            {tab === 'password' && (
              <div>
                <div className="mb-5 border-b border-[#E7E6DA] pb-4">
                  <h2 className="font-serif-store text-2xl text-[#193A22]">Change Password</h2>
                  <p className="mt-0.5 text-xs text-[#6C7167]">
                    Choose a strong password with at least 6 characters.
                  </p>
                </div>

                <form onSubmit={handlePasswordSave} className="max-w-md space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#292D27]">New Password</label>
                    <div className="relative mt-1.5">
                      <input
                        required
                        minLength={6}
                        type={showNewPwd ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Enter new password"
                        className="h-10 w-full rounded-xl border border-[#E7E6DA] bg-[#FAF8F1]/60 pr-10 pl-3.5 text-sm text-[#292D27] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPwd((v) => !v)}
                        aria-label={showNewPwd ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-3 flex items-center text-[#6C7167]"
                      >
                        {showNewPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#292D27]">
                      Confirm New Password
                    </label>
                    <input
                      required
                      minLength={6}
                      type={showNewPwd ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="mt-1.5 h-10 w-full rounded-xl border border-[#E7E6DA] bg-[#FAF8F1]/60 px-3.5 text-sm text-[#292D27] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {pwdNotice.text && (
                    <div
                      role="status"
                      className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                        pwdNotice.type === 'error'
                          ? 'border-red-200 bg-red-50 text-red-700'
                          : 'border-[#6F963C]/40 bg-[#EEF2E5] text-[#193A22]'
                      }`}
                    >
                      {pwdNotice.type === 'success' && <CheckCircle2 className="h-4 w-4 text-[#254C2B]" />}
                      <span>{pwdNotice.text}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={savingPwd}
                    className="inline-flex h-10 items-center justify-center rounded-full bg-[#254C2B] px-6 text-xs font-semibold text-white transition-colors hover:bg-[#193A22] disabled:opacity-60"
                  >
                    {savingPwd ? 'Updating...' : 'Update Password'}
                  </button>
                </form>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
