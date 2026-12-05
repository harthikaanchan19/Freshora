import { useEffect, useState } from 'react';
import { Image, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import {
  Button,
  Card,
  EmptyState,
  InlineAlert,
  Input,
  LoadingSpinner,
  Modal,
  PageHeader,
  StatusBadge,
  Textarea,
} from '../components/UI';

const emptyBanner = {
  title: '',
  subtitle: '',
  cta_label: '',
  cta_url: '',
  desktop_image_path: '',
  mobile_image_path: '',
  display_order: 0,
  is_active: false,
};

export default function ContentPage() {
  const [brand, setBrand] = useState({
    brand_name: 'FRESHORA',
    tagline: 'Fresh Juice. Real Goodness.',
    description: '',
    support_email: '',
    support_phone: '',
    city: 'Udupi',
    state: 'Karnataka',
    country: 'India',
    website_url: '',
    instagram_url: '',
  });
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [savingBrand, setSavingBrand] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [bannerForm, setBannerForm] = useState(emptyBanner);
  const [savingBanner, setSavingBanner] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [brandRes, bannerRes] = await Promise.all([api.get('/content/brand'), api.get('/content/banners')]);
      if (brandRes.brand) setBrand(brandRes.brand);
      setBanners(bannerRes.banners || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSaveBrand(e) {
    e.preventDefault();
    setSavingBrand(true);
    setError('');
    setSavedMsg('');
    try {
      const res = await api.put('/content/brand', brand);
      setBrand(res.brand);
      setSavedMsg('FRESHORA brand profile saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingBrand(false);
    }
  }

  async function handleCreateBanner(e) {
    e.preventDefault();
    setSavingBanner(true);
    setError('');
    try {
      await api.post('/content/banners', bannerForm);
      setModalOpen(false);
      setBannerForm(emptyBanner);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingBanner(false);
    }
  }

  async function handleDeleteBanner(id) {
    try {
      await api.delete(`/content/banners/${id}`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Brand Profile & Homepage Banners"
        subtitle="Manage the single-brand FRESHORA profile and upcoming storefront hero banners."
      />

      {error && <InlineAlert type="error" message={error} />}
      {savedMsg && <InlineAlert type="success" message={savedMsg} />}

      <Card>
        <h2 className="mb-4 text-lg font-semibold text-heading-ink">FRESHORA Brand Profile</h2>
        <form onSubmit={handleSaveBrand} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Brand Name"
              required
              value={brand.brand_name || ''}
              onChange={(e) => setBrand({ ...brand, brand_name: e.target.value })}
            />
            <Input
              label="Tagline"
              value={brand.tagline || ''}
              onChange={(e) => setBrand({ ...brand, tagline: e.target.value })}
            />
          </div>
          <Textarea
            label="Brand Description"
            value={brand.description || ''}
            onChange={(e) => setBrand({ ...brand, description: e.target.value })}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Support Email"
              type="email"
              value={brand.support_email || ''}
              onChange={(e) => setBrand({ ...brand, support_email: e.target.value })}
            />
            <Input
              label="Support Phone"
              value={brand.support_phone || ''}
              onChange={(e) => setBrand({ ...brand, support_phone: e.target.value })}
            />
            <Input
              label="Instagram URL"
              value={brand.instagram_url || ''}
              onChange={(e) => setBrand({ ...brand, instagram_url: e.target.value })}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={savingBrand}>
              Save Brand Profile
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-heading-ink">Homepage Banners</h2>
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Banner
          </Button>
        </div>

        {banners.length === 0 ? (
          <EmptyState
            icon={Image}
            title="No homepage banners"
            description="Prepare hero/promotional banners for the future customer storefront."
          />
        ) : (
          <div className="divide-y divide-soft-border">
            {banners.map((b) => (
              <div key={b.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <div className="font-medium text-charcoal">{b.title}</div>
                  <div className="text-xs text-muted-text">
                    {b.subtitle || 'No subtitle'} • Order: {b.display_order}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={b.is_active ? 'active' : 'inactive'} />
                  <Button variant="ghost" size="sm" onClick={() => handleDeleteBanner(b.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-red-700 dark:text-red-400" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Homepage Banner">
        <form onSubmit={handleCreateBanner} className="space-y-4">
          <Input label="Banner Title" required value={bannerForm.title} onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })} />
          <Input label="Subtitle" value={bannerForm.subtitle} onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="CTA Label" value={bannerForm.cta_label} onChange={(e) => setBannerForm({ ...bannerForm, cta_label: e.target.value })} />
            <Input label="CTA URL" value={bannerForm.cta_url} onChange={(e) => setBannerForm({ ...bannerForm, cta_url: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={bannerForm.is_active} onChange={(e) => setBannerForm({ ...bannerForm, is_active: e.target.checked })} />
            Active
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingBanner}>
              Save Banner
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
