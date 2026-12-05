import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, LogOut, MapPin, Package, Plus, Trash2, User } from 'lucide-react';
import { api } from '../../lib/api';
import { useCustomerAuth } from '../../context/CustomerAuthContext';

export default function CustomerAccountPage() {
  const { customer, refreshProfile, signOut } = useCustomerAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState('orders');
  const [orders, setOrders] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [profileMsg, setProfileMsg] = useState('');
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    recipient_name: '',
    phone: '',
    address_line1: '',
    city: 'Udupi',
    state: 'Karnataka',
    postal_code: '',
    is_default: false,
  });
  const [showAddrForm, setShowAddrForm] = useState(false);

  async function loadAccountData() {
    try {
      const [ordRes, addrRes, notifRes] = await Promise.all([
        api.get('/customer/orders'),
        api.get('/customer/addresses'),
        api.get('/customer/notifications').catch(() => ({ notifications: [] })),
      ]);
      setOrders(ordRes.orders || []);
      setAddresses(addrRes.addresses || []);
      setNotifications(notifRes.notifications || []);
    } catch {
      // Ignore
    }
  }

  useEffect(() => {
    if (customer) {
      setFullName(customer.full_name || '');
      setPhone(customer.phone || '');
      loadAccountData();
    }
  }, [customer]);

  async function handleProfileSave(e) {
    e.preventDefault();
    setProfileMsg('');
    await api.put('/customer/profile', { full_name: fullName, phone });
    await refreshProfile();
    setProfileMsg('Profile updated.');
  }

  async function handleAddAddress(e) {
    e.preventDefault();
    await api.post('/customer/addresses', addrForm);
    setShowAddrForm(false);
    setAddrForm({
      label: 'Home',
      recipient_name: '',
      phone: '',
      address_line1: '',
      city: 'Udupi',
      state: 'Karnataka',
      postal_code: '',
      is_default: false,
    });
    await loadAccountData();
  }

  async function handleDeleteAddress(id) {
    await api.delete(`/customer/addresses/${id}`);
    await loadAccountData();
  }

  async function handleLogout() {
    await signOut();
    navigate('/', { replace: true });
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#E7E6DA] pb-5">
        <div>
          <h1 className="font-serif-store text-3xl text-[#193A22]">My Account</h1>
          <p className="mt-1 text-sm text-[#6C7167]">
            {customer?.full_name} • {customer?.email}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 rounded-full border border-[#E7E6DA] bg-white px-4 py-2 text-xs font-semibold text-[#292D27] hover:bg-[#EEF2E5]"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {[
          { id: 'orders', label: 'My Orders', icon: Package },
          { id: 'notifications', label: `Notifications (${notifications.filter((n) => !n.is_read).length})`, icon: Bell },
          { id: 'addresses', label: 'Saved Addresses', icon: MapPin },
          { id: 'profile', label: 'Profile Settings', icon: User },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold ${
                tab === t.id
                  ? 'bg-[#254C2B] text-white'
                  : 'border border-[#E7E6DA] bg-white text-[#292D27] hover:bg-[#EEF2E5]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E7E6DA] bg-white p-10 text-center text-sm text-[#6C7167]">
              You haven&apos;t placed any orders yet.{' '}
              <Link to="/shop" className="font-semibold text-[#254C2B] underline">Start shopping</Link>
            </div>
          ) : (
            orders.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E7E6DA] bg-white p-5 text-sm">
                <div>
                  <Link to={`/account/orders/${o.id}`} className="font-mono font-semibold text-[#254C2B] hover:underline">
                    {o.order_number}
                  </Link>
                  <p className="mt-0.5 text-xs text-[#6C7167]">
                    {new Date(o.placed_at).toLocaleString('en-IN')} • {(o.order_items || []).length} item(s)
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="rounded-full bg-[#EEF2E5] px-3 py-1 text-xs font-medium capitalize text-[#193A22]">
                    {o.order_status.replace(/_/g, ' ')}
                  </span>
                  <span className="font-semibold tabular-nums">₹{Number(o.grand_total).toFixed(2)}</span>
                  <Link to={`/account/orders/${o.id}`} className="text-xs font-semibold text-[#254C2B] hover:underline">
                    Track / Details →
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'notifications' && (
        <div className="space-y-3">
          {notifications.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E7E6DA] bg-white p-10 text-center text-sm text-[#6C7167]">
              No order or payment notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4 text-sm ${
                  n.is_read
                    ? 'border-[#E7E6DA] bg-white'
                    : 'border-[#6F963C]/40 bg-[#EEF2E5]/70'
                }`}
              >
                <div>
                  <p className="font-semibold text-[#193A22]">{n.title}</p>
                  <p className="mt-0.5 text-xs text-[#292D27]">{n.message}</p>
                  <p className="mt-1 text-[11px] text-[#6C7167]">
                    {new Date(n.created_at).toLocaleString('en-IN')}
                  </p>
                </div>
                {!n.is_read && (
                  <button
                    type="button"
                    onClick={async () => {
                      await api.patch(`/customer/notifications/${n.id}/read`, {}).catch(() => {});
                      setNotifications((prev) =>
                        prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x))
                      );
                    }}
                    className="rounded-full border border-[#E7E6DA] bg-white px-3 py-1 text-xs font-medium text-[#254C2B] hover:bg-[#FAF8F1]"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowAddrForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#254C2B] px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Address
            </button>
          </div>

          {showAddrForm && (
            <form onSubmit={handleAddAddress} className="space-y-3 rounded-2xl border border-[#E7E6DA] bg-white p-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  placeholder="Label (Home / Office)"
                  value={addrForm.label}
                  onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                  className="h-10 rounded-xl border border-[#E7E6DA] px-3 text-sm"
                />
                <input
                  required
                  placeholder="Recipient Name"
                  value={addrForm.recipient_name}
                  onChange={(e) => setAddrForm({ ...addrForm, recipient_name: e.target.value })}
                  className="h-10 rounded-xl border border-[#E7E6DA] px-3 text-sm"
                />
                <input
                  required
                  placeholder="Phone"
                  value={addrForm.phone}
                  onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                  className="h-10 rounded-xl border border-[#E7E6DA] px-3 text-sm"
                />
              </div>
              <input
                required
                placeholder="Address Line 1"
                value={addrForm.address_line1}
                onChange={(e) => setAddrForm({ ...addrForm, address_line1: e.target.value })}
                className="h-10 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm"
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  required
                  placeholder="City"
                  value={addrForm.city}
                  onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                  className="h-10 rounded-xl border border-[#E7E6DA] px-3 text-sm"
                />
                <input
                  required
                  placeholder="State"
                  value={addrForm.state}
                  onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                  className="h-10 rounded-xl border border-[#E7E6DA] px-3 text-sm"
                />
                <input
                  required
                  placeholder="PIN Code"
                  value={addrForm.postal_code}
                  onChange={(e) => setAddrForm({ ...addrForm, postal_code: e.target.value })}
                  className="h-10 rounded-xl border border-[#E7E6DA] px-3 text-sm"
                />
              </div>
              <button type="submit" className="rounded-full bg-[#254C2B] px-5 py-2 text-xs font-semibold text-white">
                Save Address
              </button>
            </form>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {addresses.map((a) => (
              <div key={a.id} className="flex items-start justify-between rounded-2xl border border-[#E7E6DA] bg-white p-5 text-sm">
                <div>
                  <p className="font-semibold text-[#193A22]">
                    {a.label || 'Address'} {a.is_default && <span className="ml-1 text-xs text-[#6F963C]">(Default)</span>}
                  </p>
                  <p className="mt-1">{a.recipient_name} • {a.phone}</p>
                  <p className="text-xs text-[#6C7167]">
                    {a.address_line1}, {a.city}, {a.state} {a.postal_code}
                  </p>
                </div>
                <button type="button" onClick={() => handleDeleteAddress(a.id)} className="text-red-700 hover:opacity-75">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={handleProfileSave} className="max-w-lg space-y-4 rounded-2xl border border-[#E7E6DA] bg-white p-6">
          <div>
            <label className="block text-xs font-semibold text-[#6C7167]">Full Name</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6C7167]">Phone Number</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm"
            />
          </div>
          {profileMsg && <p className="text-xs font-medium text-[#254C2B]">{profileMsg}</p>}
          <button type="submit" className="rounded-full bg-[#254C2B] px-6 py-2.5 text-xs font-semibold text-white">
            Save Profile
          </button>
        </form>
      )}
    </div>
  );
}
