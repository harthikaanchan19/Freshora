import { useEffect, useState } from 'react';
import { Leaf, Mail, MapPin, Phone } from 'lucide-react';
import { api } from '../../lib/api';
import ContactWizard from '../../components/storefront/ContactWizard';

export default function ContactPage() {
  const [brand, setBrand] = useState(null);

  useEffect(() => {
    api
      .get('/store/settings')
      .then((res) => setBrand(res.brand || null))
      .catch(() => {});
  }, []);

  const locationText = [brand?.city || 'Udupi', brand?.state || 'Karnataka', brand?.country || 'India']
    .filter(Boolean)
    .join(', ');

  const validSocialLinks = [
    brand?.instagram_url ? { label: 'Instagram', href: brand.instagram_url } : null,
    brand?.facebook_url ? { label: 'Facebook', href: brand.facebook_url } : null,
    brand?.website_url ? { label: 'Website', href: brand.website_url } : null,
  ].filter(Boolean);

  return (
    <div className="overflow-x-clip bg-[#FAF8F1] pb-10">
      {/* Centered Conversational Contact Wizard */}
      <section className="bg-[#FAF8F1]">
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="mx-auto mb-8 max-w-xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#6F963C]/30 bg-[#EEF2E5] px-3.5 py-1.5 text-[11px] font-semibold tracking-wider text-[#254C2B] uppercase">
              <Leaf className="h-3.5 w-3.5 text-[#6F963C]" />
              We&apos;d Love to Hear From You
            </span>
            <h1 className="mt-3 font-serif-store text-4xl leading-[1.08] tracking-tight text-[#193A22] sm:text-5xl">
              Let&apos;s Talk Freshness.
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#6C7167] sm:text-base">
              Answer a few quick questions and our team will take care of the rest.
            </p>
          </div>

          <div id="contact-form-card" className="relative">
            <img
              src="/hero-fruits/leaves.png"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute -top-5 right-6 z-0 hidden h-20 w-20 rotate-12 object-contain opacity-55 sm:block"
            />
            <div className="relative z-10">
              <ContactWizard />
            </div>
          </div>

          {/* Preserved Customer Support Contact Information */}
          <div className="mx-auto mt-10 grid max-w-4xl gap-4 sm:grid-cols-3">
            <div className="flex items-start gap-3.5 rounded-2xl border border-[#E7E6DA] bg-[#EEF2E5] p-4 shadow-xs">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#254C2B] shadow-xs">
                <MapPin className="h-4.5 w-4.5 text-[#6F963C]" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#193A22]">Our Location</h2>
                <p className="mt-0.5 text-sm text-[#292D27]">{locationText}</p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl border border-[#E7E6DA] bg-[#EEF2E5] p-4 shadow-xs">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#254C2B] shadow-xs">
                <Mail className="h-4.5 w-4.5 text-[#6F963C]" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#193A22]">Email Support</h2>
                {brand?.support_email ? (
                  <a
                    href={`mailto:${brand.support_email}`}
                    className="mt-0.5 inline-block break-all text-sm font-medium text-[#254C2B] hover:underline"
                  >
                    {brand.support_email}
                  </a>
                ) : (
                  <p className="mt-0.5 text-xs text-[#6C7167]">
                    Use the guided enquiry form above to reach us.
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl border border-[#E7E6DA] bg-[#EEF2E5] p-4 shadow-xs">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#254C2B] shadow-xs">
                <Phone className="h-4.5 w-4.5 text-[#6F963C]" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#193A22]">Phone Support</h2>
                {brand?.support_phone ? (
                  <a
                    href={`tel:${brand.support_phone}`}
                    className="mt-0.5 inline-block text-sm font-medium text-[#254C2B] hover:underline"
                  >
                    {brand.support_phone}
                  </a>
                ) : (
                  <p className="mt-0.5 text-xs text-[#6C7167]">Contact details coming soon</p>
                )}
              </div>
            </div>
          </div>

          {validSocialLinks.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <span className="text-xs font-medium text-[#6C7167]">Follow us:</span>
              {validSocialLinks.map((soc) => (
                <a
                  key={soc.label}
                  href={soc.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-[#E7E6DA] bg-white px-3.5 py-1 text-xs font-semibold text-[#254C2B] transition-colors hover:bg-[#EEF2E5]"
                >
                  {soc.label}
                </a>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
