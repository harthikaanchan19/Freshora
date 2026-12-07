import { useEffect, useState } from 'react';
import { Plus, Trash2, Truck } from 'lucide-react';
import { api } from '../lib/api';
import {
  Button,
  Card,
  EmptyState,
  InlineAlert,
  Input,
  LoadingSpinner,
  PageHeader,
  StatusBadge,
  Textarea,
} from '../components/UI';

export default function ShippingPage() {
  const [shipping, setShipping] = useState({
    is_home_delivery_enabled: false,
    is_store_pickup_enabled: false,
    default_delivery_charge: '',
    free_delivery_threshold: '',
    estimated_delivery_min_days: '',
    estimated_delivery_max_days: '',
    delivery_notes: '',
    is_configured: false,
  });
  const [zones, setZones] = useState([]);
  const [zoneForm, setZoneForm] = useState({
    area_name: '',
    postal_code: '',
    delivery_charge_override: '',
    estimated_delivery_days_override: '',
    is_active: false,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  async function load() {
    setLoading(true);
    try {
      const res = await api.get('/settings/shipping');
      if (res.shipping) {
        setShipping({
          ...res.shipping,
          default_delivery_charge: res.shipping.default_delivery_charge ?? '',
          free_delivery_threshold: res.shipping.free_delivery_threshold ?? '',
          estimated_delivery_min_days: res.shipping.estimated_delivery_min_days ?? '',
          estimated_delivery_max_days: res.shipping.estimated_delivery_max_days ?? '',
          delivery_notes: res.shipping.delivery_notes ?? '',
        });
      }
      setZones(res.zones || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSaveShipping(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSavedMsg('');
    try {
      await api.put('/settings/shipping', shipping);
      setSavedMsg('Shipping settings updated.');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddZone(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/settings/shipping/zones', zoneForm);
      setZoneForm({
        area_name: '',
        postal_code: '',
        delivery_charge_override: '',
        estimated_delivery_days_override: '',
        is_active: false,
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteZone(id) {
    try {
      await api.delete(`/settings/shipping/zones/${id}`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Shipping Configuration"
        subtitle="Prepare Udupi delivery zones and charges. Keep unconfigured until business rules are confirmed."
      />

      <InlineAlert
        type="info"
        message="Delivery method, serviceable Udupi areas, fees, and time slots remain To Be Confirmed. Do not activate unapproved delivery rules."
      />

      {error && <InlineAlert type="error" message={error} />}
      {savedMsg && <InlineAlert type="success" message={savedMsg} />}

      <Card>
        <form onSubmit={handleSaveShipping} className="space-y-4">
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={shipping.is_home_delivery_enabled}
                onChange={(e) => setShipping({ ...shipping, is_home_delivery_enabled: e.target.checked })}
              />
              Home Delivery Enabled
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={shipping.is_store_pickup_enabled}
                onChange={(e) => setShipping({ ...shipping, is_store_pickup_enabled: e.target.checked })}
              />
              Store Pickup Enabled
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={shipping.is_configured}
                onChange={(e) => setShipping({ ...shipping, is_configured: e.target.checked })}
              />
              Mark Shipping Rules Configured
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Default Delivery Charge (INR)"
              type="number"
              step="0.01"
              min="0"
              value={shipping.default_delivery_charge}
              onChange={(e) => setShipping({ ...shipping, default_delivery_charge: e.target.value })}
            />
            <Input
              label="Free Delivery Threshold (INR)"
              type="number"
              step="0.01"
              min="0"
              value={shipping.free_delivery_threshold}
              onChange={(e) => setShipping({ ...shipping, free_delivery_threshold: e.target.value })}
            />
            <Input
              label="Estimated Delivery Min Days"
              type="number"
              step="1"
              min="0"
              placeholder="e.g., 1"
              value={shipping.estimated_delivery_min_days}
              onChange={(e) => setShipping({ ...shipping, estimated_delivery_min_days: e.target.value })}
            />
            <Input
              label="Estimated Delivery Max Days"
              type="number"
              step="1"
              min="0"
              placeholder="e.g., 2"
              value={shipping.estimated_delivery_max_days}
              onChange={(e) => setShipping({ ...shipping, estimated_delivery_max_days: e.target.value })}
            />
          </div>

          <Textarea
            label="Delivery Notes"
            value={shipping.delivery_notes}
            onChange={(e) => setShipping({ ...shipping, delivery_notes: e.target.value })}
          />

          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              Save Shipping Settings
            </Button>
          </div>
        </form>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-semibold text-heading-ink">Serviceable Zones (Udupi)</h2>
        <form onSubmit={handleAddZone} className="grid gap-3 sm:grid-cols-5 sm:items-end">
          <Input
            label="Area Name"
            required
            placeholder="e.g., Manipal"
            value={zoneForm.area_name}
            onChange={(e) => setZoneForm({ ...zoneForm, area_name: e.target.value })}
          />
          <Input
            label="Postal Code"
            required
            placeholder="576104"
            value={zoneForm.postal_code}
            onChange={(e) => setZoneForm({ ...zoneForm, postal_code: e.target.value })}
          />
          <Input
            label="Fee Override (Optional)"
            type="number"
            step="0.01"
            min="0"
            value={zoneForm.delivery_charge_override}
            onChange={(e) => setZoneForm({ ...zoneForm, delivery_charge_override: e.target.value })}
          />
          <Input
            label="Delivery Days (Optional)"
            type="number"
            step="1"
            min="0"
            placeholder="e.g., 1"
            value={zoneForm.estimated_delivery_days_override}
            onChange={(e) => setZoneForm({ ...zoneForm, estimated_delivery_days_override: e.target.value })}
          />
          <Button type="submit">
            <Plus className="h-4 w-4" />
            Add Zone
          </Button>
        </form>

        {zones.length === 0 ? (
          <EmptyState icon={Truck} title="No serviceable zones added" description="Add confirmed Udupi delivery areas above." />
        ) : (
          <div className="divide-y divide-soft-border">
            {zones.map((z) => (
              <div key={z.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <span className="font-medium">{z.area_name}</span> ({z.postal_code}) — {z.city}
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={z.is_active ? 'active' : 'inactive'} />
                  <Button variant="ghost" size="sm" onClick={() => handleDeleteZone(z.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-red-700 dark:text-red-400" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
