import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  Package,
  Pencil,
  Plus,
  ShieldAlert,
  ShoppingBag,
  Tag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useCart } from '../../context/CartContext';
import { useCustomerAuth } from '../../context/CustomerAuthContext';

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
  is_default: true,
};

export default function CheckoutPage() {
  const { items, subtotal, clearCart, validateWithServer } = useCart();
  const { isAuthenticated, customer, refreshProfile } = useCustomerAuth();
  const navigate = useNavigate();

  // Customer profile edit modal
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({ full_name: '', phone: '' });
  const [savingProfile, setSavingProfile] = useState(false);

  // Addresses state
  const [addresses, setAddresses] = useState([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState('');

  // Address modal (Add / Edit)
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);
  const [addrForm, setAddrForm] = useState(EMPTY_ADDRESS);
  const [addrValidationErr, setAddrValidationErr] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);

  // Coupon & server cart validation
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [serverCart, setServerCart] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (items.length > 0) {
      validateWithServer().then(setServerCart).catch(() => {});
    }
  }, [items]);

  async function loadAddresses() {
    if (!isAuthenticated) return;
    setLoadingAddresses(true);
    try {
      const res = await api.get('/customer/addresses');
      const list = res.addresses || [];
      setAddresses(list);
      setSelectedAddressId((prev) => {
        if (prev && list.some((a) => a.id === prev)) return prev;
        const def = list.find((a) => a.is_default) || list[0];
        return def?.id || '';
      });
    } catch {
      // Ignore
    } finally {
      setLoadingAddresses(false);
    }
  }

  useEffect(() => {
    loadAddresses();
  }, [isAuthenticated]);

  function openEditProfile() {
    setProfileForm({
      full_name: customer?.full_name || '',
      phone: customer?.phone || '',
    });
    setProfileModalOpen(true);
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!profileForm.full_name.trim()) return;
    setSavingProfile(true);
    setError('');
    try {
      await api.put('/customer/profile', {
        full_name: profileForm.full_name.trim(),
        phone: profileForm.phone.trim() || null,
      });
      await refreshProfile();
      setProfileModalOpen(false);
    } catch (err) {
      setError(err.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  }

  function openAddAddress() {
    setEditingAddress(null);
    setAddrForm({
      ...EMPTY_ADDRESS,
      recipient_name: customer?.full_name || '',
      phone: customer?.phone || '',
      is_default: addresses.length === 0,
    });
    setAddrValidationErr('');
    setAddressModalOpen(true);
  }

  function openEditAddress(addr) {
    setEditingAddress(addr);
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
    setAddrValidationErr('');
    setAddressModalOpen(true);
  }

  async function handleSaveAddress(e) {
    e.preventDefault();
    setAddrValidationErr('');

    if (!addrForm.recipient_name.trim()) {
      setAddrValidationErr('Full Name is required.');
      return;
    }
    if (!addrForm.phone.trim() || addrForm.phone.trim().length < 7) {
      setAddrValidationErr('Please enter a valid Phone Number.');
      return;
    }
    if (!addrForm.address_line1.trim()) {
      setAddrValidationErr('House / Flat / Building is required.');
      return;
    }
    if (!addrForm.city.trim() || !addrForm.state.trim()) {
      setAddrValidationErr('City and State are required.');
      return;
    }
    if (!/^[0-9]{4,10}$/.test(addrForm.postal_code.trim())) {
      setAddrValidationErr('PIN Code must be 4 to 10 digits.');
      return;
    }

    setSavingAddress(true);
    try {
      let savedId = editingAddress?.id;
      if (editingAddress) {
        const res = await api.put(`/customer/addresses/${editingAddress.id}`, addrForm);
        savedId = res.address.id;
      } else {
        const res = await api.post('/customer/addresses', addrForm);
        savedId = res.address.id;
      }
      setAddressModalOpen(false);
      await loadAddresses();
      if (savedId) setSelectedAddressId(savedId);
    } catch (err) {
      setAddrValidationErr(err.message || 'Failed to save address.');
    } finally {
      setSavingAddress(false);
    }
  }

  async function handleDeleteAddress(id) {
    setError('');
    try {
      await api.delete(`/customer/addresses/${id}`);
      if (selectedAddressId === id) setSelectedAddressId('');
      await loadAddresses();
    } catch (err) {
      setError(err.message || 'Failed to delete address');
    }
  }

  async function handleApplyCoupon(e) {
    e.preventDefault();
    setCouponError('');
    if (!couponCode.trim()) return;
    try {
      const res = await api.post('/checkout/validate-coupon', {
        code: couponCode,
        items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
      });
      setAppliedCoupon(res);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.message || 'Invalid coupon');
    }
  }

  function loadRazorpayScript() {
    if (window.Razorpay) return Promise.resolve(true);
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async function handlePlaceOrder() {
    setError('');
    if (!selectedAddressId) {
      setError('Please select or add a delivery address.');
      return;
    }
    setPlacing(true);
    try {
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        throw new Error('Unable to load Razorpay Checkout. Please check your internet connection.');
      }

      const res = await api.post('/checkout/place-order', {
        address_id: selectedAddressId,
        items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
        coupon_code: appliedCoupon?.code || null,
      });

      const { order, razorpay } = res;
      if (!razorpay?.order_id || !razorpay?.key_id) {
        throw new Error('Razorpay payment order could not be initialized.');
      }

      const rzp = new window.Razorpay({
        key: razorpay.key_id,
        amount: razorpay.amount,
        currency: razorpay.currency || 'INR',
        name: 'FRESHORA',
        description: `Order ${order.order_number}`,
        order_id: razorpay.order_id,
        prefill: {
          name: customer?.full_name || '',
          email: customer?.email || '',
          contact: customer?.phone || '',
        },
        theme: { color: '#254C2B' },
        handler: async (response) => {
          try {
            const verifyRes = await api.post('/checkout/verify-payment', {
              order_id: order.id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            if (verifyRes.verified) {
              clearCart();
              navigate(`/order-confirmation/${order.id}`, { replace: true });
            }
          } catch (verifyErr) {
            setError(verifyErr.message || 'Payment verification failed. Please contact support.');
            setPlacing(false);
          }
        },
        modal: {
          ondismiss: async () => {
            await api
              .post('/checkout/payment-failed', {
                order_id: order.id,
                razorpay_order_id: razorpay.order_id,
                reason: 'Checkout dismissed by customer',
              })
              .catch(() => {});
            setError('Payment was cancelled. Please complete online payment via Razorpay to place your order.');
            setPlacing(false);
          },
        },
      });

      rzp.on('payment.failed', async (resp) => {
        await api
          .post('/checkout/payment-failed', {
            order_id: order.id,
            razorpay_order_id: razorpay.order_id,
            reason: resp?.error?.description || 'Payment failed',
          })
          .catch(() => {});
        setError(resp?.error?.description || 'Razorpay payment failed. Please try again.');
        setPlacing(false);
      });

      rzp.open();
    } catch (err) {
      setError(err.message || 'Could not initiate payment');
      setPlacing(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <ShoppingBag className="mx-auto h-12 w-12 text-[#6C7167]/40" />
        <h1 className="mt-3 font-serif-store text-3xl text-[#193A22]">Your Cart is Empty</h1>
        <p className="mt-1 text-sm text-[#6C7167]">Add fresh juices before proceeding to checkout.</p>
        <Link
          to="/shop"
          className="mt-5 inline-block rounded-full bg-[#254C2B] px-6 py-2.5 text-sm font-semibold text-white"
        >
          Shop Juices
        </Link>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-3xl border border-[#E7E6DA] bg-white p-8 shadow-xs">
          <h1 className="font-serif-store text-2xl text-[#193A22]">Sign In to Checkout</h1>
          <p className="mt-2 text-sm text-[#6C7167]">
            Please sign in or register an account to manage your delivery address and track your order.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/login?redirect=/checkout"
              className="rounded-full bg-[#254C2B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#193A22]"
            >
              Sign In
            </Link>
            <Link
              to="/register?redirect=/checkout"
              className="rounded-full border border-[#254C2B] px-6 py-2.5 text-sm font-semibold text-[#254C2B] hover:bg-[#EEF2E5]"
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const effectiveSubtotal = serverCart?.subtotal ?? subtotal;
  const discount = appliedCoupon?.discountAmount || 0;
  const estimatedTotal = Math.max(0, effectiveSubtotal - discount);
  const currentStep = selectedAddressId ? 2 : 1; // 0: Cart, 1: Delivery, 2: Review, 3: Confirmation

  const steps = [
    { label: 'Cart', icon: ShoppingBag, to: '/cart' },
    { label: 'Delivery', icon: MapPin },
    { label: 'Review', icon: ClipboardCheck },
    { label: 'Confirmation', icon: CheckCircle2 },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
      {/* Heading & Horizontal Progress Indicator */}
      <div className="mb-8 border-b border-[#E7E6DA] pb-6">
        <h1 className="font-serif-store text-3xl text-[#193A22] sm:text-4xl">Checkout</h1>

        <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            const isCompleted = idx < currentStep;
            const isActive = idx === currentStep;
            const content = (
              <div className="flex shrink-0 items-center gap-2">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs transition-colors ${
                    isActive
                      ? 'border-[#254C2B] bg-[#254C2B] text-white'
                      : isCompleted
                      ? 'border-[#6F963C] bg-[#EEF2E5] text-[#254C2B]'
                      : 'border-[#E7E6DA] bg-white text-[#6C7167]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span
                  className={`text-xs font-semibold ${
                    isActive ? 'text-[#254C2B]' : isCompleted ? 'text-[#292D27]' : 'text-[#6C7167]'
                  }`}
                >
                  {step.label}
                </span>
              </div>
            );

            return (
              <div key={step.label} className="flex shrink-0 items-center gap-2">
                {step.to ? (
                  <Link to={step.to} className="hover:opacity-80">
                    {content}
                  </Link>
                ) : (
                  content
                )}
                {idx < steps.length - 1 && (
                  <div
                    className={`h-[1.5px] w-8 sm:w-14 ${
                      idx < currentStep ? 'bg-[#6F963C]' : 'bg-[#E7E6DA]'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Main 65% / 35% Two-Column Layout */}
      <div className="grid items-start gap-8 lg:grid-cols-[65fr_35fr]">
        {/* LEFT COLUMN (65%) */}
        <div className="space-y-6">
          {/* A. Customer Details Card */}
          <section className="rounded-2xl border border-[#E7E6DA] bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2E5] text-[#254C2B]">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[#193A22]">Customer Details</h2>
                  <p className="mt-1 text-sm font-medium text-[#292D27]">{customer?.full_name}</p>
                  <p className="text-xs text-[#6C7167]">
                    {customer?.email}
                    {customer?.phone ? ` • ${customer.phone}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={openEditProfile}
                className="inline-flex items-center gap-1 rounded-full border border-[#E7E6DA] px-3 py-1.5 text-xs font-semibold text-[#254C2B] hover:bg-[#EEF2E5]"
              >
                <Pencil className="h-3 w-3" />
                Edit
              </button>
            </div>
          </section>

          {/* B. Delivery Address Section */}
          <section className="rounded-2xl border border-[#E7E6DA] bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#193A22]">Delivery Address</h2>
                <p className="text-xs text-[#6C7167]">Select where your fresh beverages should be delivered.</p>
              </div>
              <button
                type="button"
                onClick={openAddAddress}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#254C2B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#193A22]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add New Address
              </button>
            </div>

            {loadingAddresses ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {[1, 2].map((n) => (
                  <div key={n} className="h-32 animate-pulse rounded-2xl bg-[#FAF8F1]" />
                ))}
              </div>
            ) : addresses.length === 0 ? (
              <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E7E6DA] bg-[#FAF8F1] px-6 py-8 text-center">
                <MapPin className="h-8 w-8 text-[#6F963C]" />
                <p className="mt-2 text-sm font-medium text-[#292D27]">No saved delivery addresses</p>
                <p className="mt-1 text-xs text-[#6C7167]">Add an address to continue placing your order.</p>
                <button
                  type="button"
                  onClick={openAddAddress}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#254C2B] bg-white px-4 py-2 text-xs font-semibold text-[#254C2B] hover:bg-[#EEF2E5]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add New Address
                </button>
              </div>
            ) : (
              <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
                {addresses.map((addr) => {
                  const selected = selectedAddressId === addr.id;
                  return (
                    <div
                      key={addr.id}
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={`relative flex cursor-pointer flex-col justify-between rounded-2xl border p-4 transition-all ${
                        selected
                          ? 'border-[#254C2B] bg-[#EEF2E5]/55 ring-1 ring-[#254C2B]'
                          : 'border-[#E7E6DA] bg-[#FAF8F1]/40 hover:border-[#6F963C]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="radio"
                          name="delivery_address"
                          checked={selected}
                          onChange={() => setSelectedAddressId(addr.id)}
                          className="mt-1 h-4 w-4 text-[#254C2B]"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#254C2B] border border-[#E7E6DA]">
                              {addr.label || 'Home'}
                            </span>
                            {addr.is_default && (
                              <span className="rounded-full bg-[#254C2B] px-2 py-0.5 text-[10px] font-semibold text-white">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="pt-1 text-sm font-semibold text-[#292D27]">{addr.recipient_name}</p>
                          <p className="text-xs text-[#6C7167]">
                            {[addr.address_line1, addr.address_line2, addr.landmark ? `Near ${addr.landmark}` : null]
                              .filter(Boolean)
                              .join(', ')}
                          </p>
                          <p className="text-xs text-[#6C7167]">
                            {addr.city}, {addr.state} — {addr.postal_code}
                          </p>
                          <p className="text-xs font-medium text-[#292D27]">{addr.phone}</p>
                        </div>
                      </div>

                      <div
                        className="mt-3 flex items-center justify-end gap-2 border-t border-[#E7E6DA]/80 pt-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => openEditAddress(addr)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#254C2B] hover:underline"
                        >
                          <Pencil className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(addr.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:underline"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* C. Payment Phase Boundary Notice */}
          <section className="flex items-start gap-3 rounded-2xl border border-[#E7E6DA] bg-[#EEF2E5] p-5 text-xs text-[#193A22]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#254C2B]" />
            <div>
              <p className="font-semibold">Payment Gateway Integration (Next Phase)</p>
              <p className="mt-1 leading-relaxed text-[#6C7167]">
                Online payments (Razorpay) will be enabled in the next phase. Orders placed now are saved securely in
                your account with <strong>Pending Payment</strong> status.
              </p>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (35%): Sticky Order Summary */}
        <aside className="lg:sticky lg:top-24">
          <div className="rounded-2xl border border-[#E7E6DA] bg-white p-5 shadow-xs sm:p-6">
            <h2 className="font-serif-store text-xl text-[#193A22]">Order Summary</h2>

            <div className="mt-4 max-h-64 divide-y divide-[#E7E6DA] overflow-y-auto pr-1">
              {items.map((item) => (
                <div key={item.variant_id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] p-1">
                      {item.image_url ? (
                        <img src={item.image_url} alt={item.product_name} className="h-full w-full object-contain" />
                      ) : (
                        <Package className="m-2.5 h-5 w-5 text-[#6C7167]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#292D27]">{item.product_name}</p>
                      <p className="text-[11px] text-[#6C7167]">
                        {item.variant_label} × {item.quantity}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[#193A22] tabular-nums">
                    ₹{(item.unit_price * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            {/* Coupon Box */}
            <form onSubmit={handleApplyCoupon} className="mt-4 flex gap-2 border-t border-[#E7E6DA] pt-4">
              <div className="relative flex-1">
                <Tag className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-[#6C7167]" />
                <input
                  type="text"
                  placeholder="Promo / Coupon code"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  className="h-9 w-full rounded-full border border-[#E7E6DA] bg-[#FAF8F1] pr-3 pl-8 text-xs uppercase focus:border-[#254C2B] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="h-9 rounded-full border border-[#254C2B] px-4 text-xs font-semibold text-[#254C2B] hover:bg-[#EEF2E5]"
              >
                Apply
              </button>
            </form>
            {couponError && <p className="mt-1.5 text-xs text-red-700">{couponError}</p>}
            {appliedCoupon && (
              <div className="mt-2 flex items-center justify-between text-xs text-[#254C2B]">
                <span className="inline-flex items-center gap-1 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {appliedCoupon.code} (-₹{appliedCoupon.discountAmount.toFixed(2)})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAppliedCoupon(null);
                    setCouponCode('');
                  }}
                  className="text-red-700 hover:underline"
                >
                  Remove
                </button>
              </div>
            )}

            {/* Totals Breakdown */}
            <div className="mt-4 space-y-2 border-t border-[#E7E6DA] pt-4 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#6C7167]">Subtotal</span>
                <span className="font-medium">₹{effectiveSubtotal.toFixed(2)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#254C2B]">
                  <span>Coupon Discount</span>
                  <span>-₹{discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs text-[#6C7167]">
                <span>Taxes & Delivery</span>
                <span>Calculated per store config</span>
              </div>
              <div className="flex justify-between border-t border-[#E7E6DA] pt-2.5 text-base font-semibold text-[#193A22]">
                <span>Estimated Total</span>
                <span>₹{estimatedTotal.toFixed(2)}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={placing || !selectedAddressId || (serverCart?.issues || []).length > 0}
              onClick={handlePlaceOrder}
              className="mt-6 flex h-12 w-full items-center justify-center rounded-full bg-[#254C2B] text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#193A22] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {placing ? 'Placing Order...' : 'Place Order'}
            </button>
          </div>
        </aside>
      </div>

      {/* Add / Edit Address Modal */}
      {addressModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="no-scrollbar max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E7E6DA] bg-white shadow-xl">
            <div className="sticky top-0 flex items-center justify-between border-b border-[#E7E6DA] bg-white px-5 py-4">
              <h2 className="font-serif-store text-xl text-[#193A22]">
                {editingAddress ? 'Edit Delivery Address' : 'Add New Address'}
              </h2>
              <button
                type="button"
                onClick={() => setAddressModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-[#6C7167] hover:bg-[#EEF2E5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAddress} className="space-y-4 p-5">
              {addrValidationErr && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {addrValidationErr}
                </div>
              )}

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#6C7167]">Full Name *</label>
                  <input
                    required
                    value={addrForm.recipient_name}
                    onChange={(e) => setAddrForm({ ...addrForm, recipient_name: e.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#6C7167]">Phone Number *</label>
                  <input
                    required
                    type="tel"
                    value={addrForm.phone}
                    onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6C7167]">House / Flat / Building *</label>
                <input
                  required
                  value={addrForm.address_line1}
                  onChange={(e) => setAddrForm({ ...addrForm, address_line1: e.target.value })}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                />
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#6C7167]">Street / Area</label>
                  <input
                    value={addrForm.address_line2}
                    onChange={(e) => setAddrForm({ ...addrForm, address_line2: e.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#6C7167]">Landmark (Optional)</label>
                  <input
                    value={addrForm.landmark}
                    onChange={(e) => setAddrForm({ ...addrForm, landmark: e.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-[#6C7167]">City *</label>
                  <input
                    required
                    value={addrForm.city}
                    onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#6C7167]">State *</label>
                  <input
                    required
                    value={addrForm.state}
                    onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#6C7167]">PIN Code *</label>
                  <input
                    required
                    value={addrForm.postal_code}
                    onChange={(e) => setAddrForm({ ...addrForm, postal_code: e.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm focus:border-[#254C2B] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6C7167]">Address Type</label>
                <div className="mt-1.5 flex gap-2">
                  {['Home', 'Work', 'Other'].map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setAddrForm({ ...addrForm, label: type })}
                      className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                        addrForm.label === type
                          ? 'border-[#254C2B] bg-[#254C2B] text-white'
                          : 'border-[#E7E6DA] bg-white text-[#292D27] hover:bg-[#EEF2E5]'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#292D27]">
                <input
                  type="checkbox"
                  checked={addrForm.is_default}
                  onChange={(e) => setAddrForm({ ...addrForm, is_default: e.target.checked })}
                />
                Set as default delivery address
              </label>

              <div className="flex justify-end gap-2 border-t border-[#E7E6DA] pt-4">
                <button
                  type="button"
                  onClick={() => setAddressModalOpen(false)}
                  className="rounded-full border border-[#E7E6DA] px-5 py-2 text-xs font-semibold text-[#292D27]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAddress}
                  className="rounded-full bg-[#254C2B] px-6 py-2 text-xs font-semibold text-white hover:bg-[#193A22] disabled:opacity-50"
                >
                  {savingAddress ? 'Saving...' : editingAddress ? 'Update Address' : 'Save Address'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Customer Details Modal */}
      {profileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-[#E7E6DA] bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E7E6DA] pb-3">
              <h2 className="font-serif-store text-xl text-[#193A22]">Edit Customer Details</h2>
              <button type="button" onClick={() => setProfileModalOpen(false)} aria-label="Close">
                <X className="h-5 w-5 text-[#6C7167]" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#6C7167]">Full Name *</label>
                <input
                  required
                  value={profileForm.full_name}
                  onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6C7167]">Phone Number</label>
                <input
                  type="tel"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(false)}
                  className="rounded-full border border-[#E7E6DA] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-full bg-[#254C2B] px-5 py-2 text-xs font-semibold text-white"
                >
                  {savingProfile ? 'Saving...' : 'Save Details'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
