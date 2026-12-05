import { useEffect, useState } from 'react';
import { Button, InlineAlert, Input, Modal, Select, Textarea } from '../../components/UI';
import { SUPPLIER_TYPE_OPTIONS } from './supplierConstants';

const EMPTY_FORM = {
  name: '',
  supplier_type: '',
  contact_person: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  state: '',
  postal_code: '',
  gstin: '',
  is_active: true,
  notes: '',
};

export default function SupplierFormModal({ open, onClose, supplier, onSave, saving }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    setValidationError('');
    if (supplier) {
      setForm({
        name: supplier.name || '',
        supplier_type: supplier.supplier_type || '',
        contact_person: supplier.contact_person || '',
        phone: supplier.phone || '',
        email: supplier.email || '',
        address: supplier.address || '',
        city: supplier.city || '',
        state: supplier.state || '',
        postal_code: supplier.postal_code || '',
        gstin: supplier.gstin || '',
        is_active: supplier.is_active ?? true,
        notes: supplier.notes || '',
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [supplier, open]);

  async function handleSubmit(e) {
    e.preventDefault();
    setValidationError('');

    if (!form.name.trim()) {
      setValidationError('Supplier Name is required.');
      return;
    }
    if (!form.supplier_type) {
      setValidationError('Please select a Supplier Type.');
      return;
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setValidationError('Please enter a valid Email Address.');
      return;
    }
    if (form.postal_code.trim() && !/^[0-9]{4,10}$/.test(form.postal_code.trim())) {
      setValidationError('PIN Code must be 4 to 10 digits.');
      return;
    }

    try {
      await onSave(form);
      setForm(EMPTY_FORM);
      setValidationError('');
    } catch (err) {
      setValidationError(err.message || 'Failed to save supplier.');
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={supplier ? `Edit Supplier: ${supplier.name}` : 'Add New Supplier'}
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {validationError && <InlineAlert type="error" message={validationError} />}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            id="supplier-name"
            label="Supplier Name *"
            required
            placeholder="e.g., Malnad Fresh Orchards"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Select
            id="supplier-type"
            label="Supplier Type *"
            required
            value={form.supplier_type}
            onChange={(e) => setForm({ ...form, supplier_type: e.target.value })}
          >
            <option value="">Select supplier type...</option>
            {SUPPLIER_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            id="supplier-contact"
            label="Contact Person"
            placeholder="Full name"
            value={form.contact_person}
            onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
          />
          <Input
            id="supplier-phone"
            label="Phone Number"
            type="tel"
            placeholder="+91 98765 43210"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <Input
            id="supplier-email"
            label="Email Address"
            type="email"
            placeholder="vendor@example.com"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>

        <Input
          id="supplier-address"
          label="Address"
          placeholder="Street address, industrial area, or market"
          value={form.address}
          onChange={(e) => setForm({ ...form, address: e.target.value })}
        />

        <div className="grid gap-4 sm:grid-cols-4">
          <Input
            id="supplier-city"
            label="City"
            placeholder="Udupi"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
          />
          <Input
            id="supplier-state"
            label="State"
            placeholder="Karnataka"
            value={form.state}
            onChange={(e) => setForm({ ...form, state: e.target.value })}
          />
          <Input
            id="supplier-pin"
            label="PIN Code"
            placeholder="576101"
            value={form.postal_code}
            onChange={(e) => setForm({ ...form, postal_code: e.target.value })}
          />
          <Input
            id="supplier-gstin"
            label="GST Number (Optional)"
            placeholder="29ABCDE1234F1Z5"
            value={form.gstin}
            onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            id="supplier-status"
            label="Supplier Status"
            value={form.is_active ? 'active' : 'inactive'}
            onChange={(e) => setForm({ ...form, is_active: e.target.value === 'active' })}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>

        <Textarea
          id="supplier-notes"
          label="Additional Notes"
          placeholder="Supply schedule, minimum order notes, or delivery remarks..."
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
        />

        <div className="flex justify-end gap-2 border-t border-soft-border pt-4">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {supplier ? 'Update Supplier' : 'Save Supplier'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
