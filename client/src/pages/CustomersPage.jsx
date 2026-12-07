import { useEffect, useState } from 'react';
import { Eye, Search, Users } from 'lucide-react';
import { api } from '../lib/api';
import DeleteAllButton from '../components/DeleteAllButton';
import {
  Button,
  Card,
  EmptyState,
  InlineAlert,
  LoadingSpinner,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '../components/UI';

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState(null);
  const [status, setStatus] = useState('active');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await api.get(`/customers${qs}`);
      setCustomers(res.customers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function openDetail(id) {
    try {
      const res = await api.get(`/customers/${id}`);
      setDetail(res);
      setStatus(res.customer.account_status);
      setNotes(res.customer.admin_notes || '');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdate(e) {
    e.preventDefault();
    if (!detail) return;
    setSaving(true);
    try {
      await api.patch(`/customers/${detail.customer.id}`, {
        account_status: status,
        admin_notes: notes,
      });
      setDetail(null);
      setStatus('active');
      setNotes('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        subtitle="View customer profiles, saved addresses, and order history summaries."
        actions={
          <DeleteAllButton
            sectionName="Customers"
            endpoint="/customers"
            onSuccess={async (count) => {
              setSuccessMsg(`Deleted ${count} customer record(s).`);
              await load();
            }}
            onError={setError}
          />
        }
      />
      {error && <InlineAlert type="error" message={error} />}
      {successMsg && <InlineAlert type="success" message={successMsg} />}

      <Card>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          className="flex items-center gap-2"
        >
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-text" />
            <input
              type="search"
              placeholder="Search name, email, or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full rounded-lg border border-soft-border bg-soft-white pr-3 pl-9 text-sm focus:border-forest-green focus:outline-none"
            />
          </div>
          <Button type="submit" variant="secondary" size="sm">
            Search
          </Button>
        </form>
      </Card>

      {loading ? (
        <LoadingSpinner />
      ) : customers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers yet"
          description="Customer profiles will appear here once customers register in later phases."
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-soft-border bg-pale-sage/60 text-xs uppercase text-muted-text">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Registered</th>
                <th className="px-4 py-3 text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-soft-border">
              {customers.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-medium">{c.full_name}</td>
                  <td className="px-4 py-3 text-xs text-muted-text">
                    <div>{c.email || '—'}</div>
                    <div>{c.phone || ''}</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={c.account_status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-text">{new Date(c.created_at).toLocaleDateString('en-IN')}</td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="ghost" size="sm" onClick={() => openDetail(c.id)}>
                      <Eye className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.customer?.full_name || 'Customer Details'}
        maxWidth="max-w-2xl"
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="rounded-lg border border-soft-border p-3">
              <p className="text-xs text-muted-text">Email: {detail.customer.email || '—'} • Phone: {detail.customer.phone || '—'}</p>
              <p className="mt-1 text-xs text-muted-text">Saved Addresses: {(detail.customer.customer_addresses || []).length}</p>
            </div>
            <form onSubmit={handleUpdate} className="space-y-3 rounded-lg border border-soft-border bg-warm-cream/60 p-4">
              <Select label="Account Status" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="blocked">Blocked</option>
              </Select>
              <Textarea label="Admin Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
              <div className="flex justify-end">
                <Button type="submit" size="sm" loading={saving}>
                  Save Customer
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}
