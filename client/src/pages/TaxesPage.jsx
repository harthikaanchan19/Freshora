import { useEffect, useState } from 'react';
import { CheckCircle2, Plus, ReceiptIndianRupee } from 'lucide-react';
import { api } from '../lib/api';
import {
  Button,
  Card,
  InlineAlert,
  Input,
  LoadingSpinner,
  Modal,
  PageHeader,
  StatusBadge,
  Textarea,
} from '../components/UI';

const emptyForm = {
  config_name: '',
  is_gst_registered: false,
  gstin: '',
  hsn_code: '',
  is_tax_inclusive: false,
  gst_rate_percent: '',
  cgst_rate_percent: '',
  sgst_rate_percent: '',
  igst_rate_percent: '',
  is_active: false,
  notes: '',
};

export default function TaxesPage() {
  const [configs, setConfigs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get('/taxes');
      setConfigs(res.configurations || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/taxes', form);
      setModalOpen(false);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleActivate(id) {
    try {
      await api.patch(`/taxes/${id}/activate`, {});
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="GST & Tax Configuration"
        subtitle="Versioned tax configuration. No GST rates or GSTIN are hard-coded; configure only verified business details."
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            New Tax Version
          </Button>
        }
      />

      <InlineAlert
        type="info"
        message="GST registration status, GSTIN, HSN codes, and CGST/SGST/IGST rates remain To Be Confirmed until verified by FRESHORA's tax advisor."
      />

      {error && <InlineAlert type="error" message={error} />}

      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="grid gap-4">
          {configs.map((c) => (
            <Card key={c.id} className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <ReceiptIndianRupee className="h-4 w-4 text-leaf-green" />
                  <h3 className="font-semibold text-charcoal">
                    v{c.version_number}: {c.config_name}
                  </h3>
                  <StatusBadge status={c.is_active ? 'active' : 'inactive'} label={c.is_active ? 'Active' : 'Inactive'} />
                </div>
                <p className="text-xs text-muted-text">
                  GST Registered: <strong>{c.is_gst_registered ? 'Yes' : 'No / Unconfirmed'}</strong> • GSTIN:{' '}
                  <span className="font-mono">{c.gstin || 'Not configured'}</span> • HSN:{' '}
                  <span className="font-mono">{c.hsn_code || 'Not configured'}</span>
                </p>
                <p className="text-xs text-muted-text tabular-nums">
                  Rates — GST: {c.gst_rate_percent ?? '—'}% | CGST: {c.cgst_rate_percent ?? '—'}% | SGST:{' '}
                  {c.sgst_rate_percent ?? '—'}% | IGST: {c.igst_rate_percent ?? '—'}% ({c.is_tax_inclusive ? 'Inclusive' : 'Exclusive'})
                </p>
                {c.notes && <p className="text-xs text-muted-text">{c.notes}</p>}
              </div>
              {!c.is_active && (
                <Button variant="secondary" size="sm" onClick={() => handleActivate(c.id)}>
                  <CheckCircle2 className="h-4 w-4" />
                  Set Active
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Tax Configuration Version">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Configuration Name"
            required
            placeholder="e.g., FY 2026-27 Beverage GST"
            value={form.config_name}
            onChange={(e) => setForm({ ...form, config_name: e.target.value })}
          />
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.is_gst_registered}
                onChange={(e) => setForm({ ...form, is_gst_registered: e.target.checked })}
              />
              FRESHORA is GST Registered
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.is_tax_inclusive}
                onChange={(e) => setForm({ ...form, is_tax_inclusive: e.target.checked })}
              />
              Prices are tax-inclusive
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="GSTIN (if registered)" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} />
            <Input label="Default HSN Code" value={form.hsn_code} onChange={(e) => setForm({ ...form, hsn_code: e.target.value })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <Input
              label="GST %"
              type="number"
              step="0.01"
              min="0"
              max="100"
              value={form.gst_rate_percent}
              onChange={(e) => setForm({ ...form, gst_rate_percent: e.target.value })}
            />
            <Input
              label="CGST %"
              type="number"
              step="0.01"
              min="0"
              max="100"
              value={form.cgst_rate_percent}
              onChange={(e) => setForm({ ...form, cgst_rate_percent: e.target.value })}
            />
            <Input
              label="SGST %"
              type="number"
              step="0.01"
              min="0"
              max="100"
              value={form.sgst_rate_percent}
              onChange={(e) => setForm({ ...form, sgst_rate_percent: e.target.value })}
            />
            <Input
              label="IGST %"
              type="number"
              step="0.01"
              min="0"
              max="100"
              value={form.igst_rate_percent}
              onChange={(e) => setForm({ ...form, igst_rate_percent: e.target.value })}
            />
          </div>
          <Textarea label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            Activate this version immediately
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Version
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
