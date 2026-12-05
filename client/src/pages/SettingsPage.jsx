import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Button, Card, InlineAlert, Input, LoadingSpinner, PageHeader, Textarea } from '../components/UI';

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    store_display_name: 'FRESHORA',
    currency_code: 'INR',
    timezone: 'Asia/Kolkata',
    announcement_text: '',
    announcement_is_active: false,
    invoice_prefix: '',
    invoice_legal_name: '',
    invoice_address: '',
    invoice_footer_note: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    api
      .get('/settings/business')
      .then((res) => {
        if (res.settings) setSettings(res.settings);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSavedMsg('');
    try {
      const res = await api.put('/settings/business', settings);
      setSettings(res.settings);
      setSavedMsg('Business settings saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Website & Business Settings"
        subtitle="Typed configuration for store identity, announcement bar, and verified invoice details."
      />
      {error && <InlineAlert type="error" message={error} />}
      {savedMsg && <InlineAlert type="success" message={savedMsg} />}

      <Card>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Store Display Name"
              required
              value={settings.store_display_name || ''}
              onChange={(e) => setSettings({ ...settings, store_display_name: e.target.value })}
            />
            <Input
              label="Currency Code"
              required
              value={settings.currency_code || 'INR'}
              onChange={(e) => setSettings({ ...settings, currency_code: e.target.value })}
            />
            <Input
              label="Timezone"
              required
              value={settings.timezone || 'Asia/Kolkata'}
              onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
            />
          </div>

          <Input
            label="Announcement Bar Text"
            value={settings.announcement_text || ''}
            onChange={(e) => setSettings({ ...settings, announcement_text: e.target.value })}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={Boolean(settings.announcement_is_active)}
              onChange={(e) => setSettings({ ...settings, announcement_is_active: e.target.checked })}
            />
            Show announcement bar on storefront
          </label>

          <hr className="border-soft-border" />
          <h2 className="text-lg font-semibold text-heading-ink">Invoice Business Details (Only Verified Values)</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Invoice Prefix"
              placeholder="e.g., FR-26-"
              value={settings.invoice_prefix || ''}
              onChange={(e) => setSettings({ ...settings, invoice_prefix: e.target.value })}
            />
            <Input
              label="Legal Business Name"
              value={settings.invoice_legal_name || ''}
              onChange={(e) => setSettings({ ...settings, invoice_legal_name: e.target.value })}
            />
          </div>
          <Textarea
            label="Registered Business Address"
            value={settings.invoice_address || ''}
            onChange={(e) => setSettings({ ...settings, invoice_address: e.target.value })}
          />
          <Input
            label="Invoice Footer Note"
            value={settings.invoice_footer_note || ''}
            onChange={(e) => setSettings({ ...settings, invoice_footer_note: e.target.value })}
          />

          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              Save Settings
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
