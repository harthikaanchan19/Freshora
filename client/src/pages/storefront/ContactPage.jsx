import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CupSoda,
  Leaf,
  Loader2,
  Mail,
  MapPin,
  MessageSquareText,
  PackageCheck,
  Phone,
  Sparkles,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useCustomerAuth } from '../../context/CustomerAuthContext';

const SUBJECT_OPTIONS = [
  'Product Enquiry',
  'Order Support',
  'Delivery Question',
  'Feedback',
  'Other',
];

const EXPERIENCE_CARDS = [
  {
    icon: CupSoda,
    title: 'Product Questions',
    description: 'Need information about our beverages? Send us your questions.',
    subject: 'Product Enquiry',
  },
  {
    icon: PackageCheck,
    title: 'Order Assistance',
    description: 'Need help with an order? Contact our support team.',
    subject: 'Order Support',
  },
  {
    icon: MessageSquareText,
    title: 'Share Your Feedback',
    description: 'Your feedback helps us improve our products and service.',
    subject: 'Feedback',
  },
];

export default function ContactPage() {
  const { customer } = useCustomerAuth();
  const [settings, setSettings] = useState({
    brand: null,
    shipping: null,
    serviceableZones: [],
  });

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    subject: 'Product Enquiry',
    message: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    api
      .get('/store/settings')
      .then((res) =>
        setSettings({
          brand: res.brand || null,
          shipping: res.shipping || null,
          serviceableZones: res.serviceableZones || [],
        })
      )
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!customer) return;
    setForm((prev) => ({
      ...prev,
      full_name: prev.full_name || customer.full_name || '',
      email: prev.email || customer.email || '',
      phone: prev.phone || customer.phone || '',
    }));
  }, [customer]);

  const { brand, shipping, serviceableZones } = settings;
  const locationText = [brand?.city || 'Udupi', brand?.state || 'Karnataka', brand?.country || 'India']
    .filter(Boolean)
    .join(', ');

  const validSocialLinks = [
    brand?.instagram_url ? { label: 'Instagram', href: brand.instagram_url } : null,
    brand?.facebook_url ? { label: 'Facebook', href: brand.facebook_url } : null,
    brand?.website_url ? { label: 'Website', href: brand.website_url } : null,
  ].filter(Boolean);

  function validateForm() {
    const errors = {};
    const name = form.full_name.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();
    const message = form.message.trim();

    if (name.length < 2) {
      errors.full_name = 'Please enter your full name.';
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (phone) {
      const digits = phone.replace(/\D/g, '');
      if (!/^[\d\s+\-()]{7,20}$/.test(phone) || digits.length < 7 || digits.length > 15) {
        errors.phone = 'Please enter a valid phone number (7–15 digits).';
      }
    }
    if (!SUBJECT_OPTIONS.includes(form.subject)) {
      errors.subject = 'Please select a subject.';
    }
    if (message.length < 10) {
      errors.message = 'Please enter a message of at least 10 characters.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setSubmitSuccess('');
    setSubmitError('');

    if (!validateForm()) return;

    setSubmitting(true);
    try {
      await api.post('/store/contact', {
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        subject: form.subject,
        message: form.message.trim(),
      });
      setSubmitSuccess('Thank you for reaching out! Your message has been received by our team.');
      setForm((prev) => ({
        ...prev,
        subject: 'Product Enquiry',
        message: '',
      }));
      setFieldErrors({});
    } catch (err) {
      setSubmitError(err.message || 'Unable to send your message right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleQuickTopic(subject) {
    setForm((prev) => ({ ...prev, subject }));
    const el = document.getElementById('contact-form-card');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  const deliveryAnswer =
    serviceableZones.length > 0
      ? `FRESHORA currently delivers to configured zones in ${locationText}: ${serviceableZones
          .map((z) => z.area_name)
          .join(', ')}.`
      : shipping?.is_configured
        ? `FRESHORA operates in ${locationText}. Delivery options and charges are displayed during checkout.`
        : `FRESHORA operates in ${locationText}. Specific serviceable delivery areas and schedules are being configured by our store team.`;

  const supportAnswer = [
    brand?.support_email ? `Email us at ${brand.support_email}` : null,
    brand?.support_phone ? `call us at ${brand.support_phone}` : null,
  ].filter(Boolean);

  const faqs = [
    {
      q: 'How can I place an order?',
      a: 'Browse our juices on Shop All, select your preferred bottle size, add items to your cart, and complete checkout with your delivery address.',
    },
    {
      q: 'How can I track my order?',
      a: 'Sign in to your FRESHORA account and open My Orders to view your latest order status and details.',
    },
    {
      q: 'How can I contact support?',
      a:
        supportAnswer.length > 0
          ? `You can ${supportAnswer.join(' or ')}, or submit your enquiry directly using the Send Us a Message form above.`
          : 'You can reach our team anytime by submitting the Send Us a Message form on this page.',
    },
    {
      q: 'Where does FRESHORA deliver?',
      a: deliveryAnswer,
    },
    {
      q: 'How can I share feedback?',
      a: 'Select "Feedback" as your subject in the contact form above and share your thoughts with our team.',
    },
  ];

  return (
    <div className="overflow-x-clip bg-[#FAF8F1] pb-20">
      {/* 1. Contact Hero Section */}
      <section className="relative border-b border-[#E7E6DA] bg-[#FAF8F1]">
        <div className="mx-auto grid max-w-7xl items-start gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16">
          {/* Left Column */}
          <div className="space-y-6 lg:col-span-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#6F963C]/30 bg-[#EEF2E5] px-3.5 py-1.5 text-[11px] font-semibold tracking-wider text-[#254C2B] uppercase">
              <Leaf className="h-3.5 w-3.5 text-[#6F963C]" />
              WE&apos;D LOVE TO HEAR FROM YOU
            </span>

            <h1 className="font-serif-store text-4xl leading-[1.08] tracking-tight text-[#193A22] sm:text-5xl">
              Let&apos;s Talk Freshness.
            </h1>

            <p className="text-base leading-relaxed text-[#6C7167]">
              Have a question about our juices, your order or anything else? We&apos;re here to help.
              Send us a message and we&apos;ll be happy to assist.
            </p>

            {/* Three Pale-Sage Contact Information Cards */}
            <div className="space-y-3.5 pt-1">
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
                <div>
                  <h2 className="text-sm font-semibold text-[#193A22]">Email Support</h2>
                  {brand?.support_email ? (
                    <a
                      href={`mailto:${brand.support_email}`}
                      className="mt-0.5 inline-block text-sm font-medium text-[#254C2B] hover:underline"
                    >
                      {brand.support_email}
                    </a>
                  ) : (
                    <p className="mt-0.5 text-sm text-[#6C7167]">
                      Support email coming soon — use the message form to reach us.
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
                    <p className="mt-0.5 text-sm text-[#6C7167]">Contact details coming soon</p>
                  )}
                </div>
              </div>
            </div>

            {validSocialLinks.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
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

          {/* Right Column: Contact Form */}
          <div id="contact-form-card" className="relative lg:col-span-7">
            <img
              src="/hero-fruits/leaves.png"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute -top-5 -right-4 z-0 hidden h-20 w-20 rotate-12 object-contain opacity-65 sm:block"
            />
            <div className="relative z-10 rounded-3xl border border-[#E7E6DA] bg-white p-6 shadow-sm sm:p-9">
              <div className="mb-6">
                <h2 className="font-serif-store text-2xl text-[#193A22] sm:text-3xl">
                  Send Us a Message
                </h2>
                <p className="mt-1 text-sm text-[#6C7167]">We&apos;d love to hear from you.</p>
              </div>

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-full-name"
                      className="mb-1.5 block text-xs font-semibold text-[#292D27]"
                    >
                      Full Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="contact-full-name"
                      type="text"
                      required
                      value={form.full_name}
                      onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
                      placeholder="Your full name"
                      className="h-11 w-full rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] px-3.5 text-sm text-[#292D27] transition-colors focus:border-[#254C2B] focus:bg-white focus:outline-none"
                    />
                    {fieldErrors.full_name && (
                      <p className="mt-1 text-xs text-red-700">{fieldErrors.full_name}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="contact-email"
                      className="mb-1.5 block text-xs font-semibold text-[#292D27]"
                    >
                      Email Address <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                      placeholder="you@example.com"
                      className="h-11 w-full rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] px-3.5 text-sm text-[#292D27] transition-colors focus:border-[#254C2B] focus:bg-white focus:outline-none"
                    />
                    {fieldErrors.email && (
                      <p className="mt-1 text-xs text-red-700">{fieldErrors.email}</p>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-phone"
                      className="mb-1.5 block text-xs font-semibold text-[#292D27]"
                    >
                      Phone Number <span className="font-normal text-[#6C7167]">(optional)</span>
                    </label>
                    <input
                      id="contact-phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="+91 98765 43210"
                      className="h-11 w-full rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] px-3.5 text-sm text-[#292D27] transition-colors focus:border-[#254C2B] focus:bg-white focus:outline-none"
                    />
                    {fieldErrors.phone && (
                      <p className="mt-1 text-xs text-red-700">{fieldErrors.phone}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="contact-subject"
                      className="mb-1.5 block text-xs font-semibold text-[#292D27]"
                    >
                      Subject <span className="text-red-600">*</span>
                    </label>
                    <select
                      id="contact-subject"
                      value={form.subject}
                      onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
                      className="h-11 w-full rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] px-3.5 text-sm text-[#292D27] transition-colors focus:border-[#254C2B] focus:bg-white focus:outline-none"
                    >
                      {SUBJECT_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.subject && (
                      <p className="mt-1 text-xs text-red-700">{fieldErrors.subject}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="mb-1.5 block text-xs font-semibold text-[#292D27]"
                  >
                    Message <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    required
                    value={form.message}
                    onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                    placeholder="How can we help you today?"
                    className="w-full rounded-xl border border-[#E7E6DA] bg-[#FAF8F1] p-3.5 text-sm text-[#292D27] transition-colors focus:border-[#254C2B] focus:bg-white focus:outline-none"
                  />
                  {fieldErrors.message && (
                    <p className="mt-1 text-xs text-red-700">{fieldErrors.message}</p>
                  )}
                </div>

                {submitSuccess && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-2xl border border-[#6F963C]/40 bg-[#EEF2E5] p-3.5 text-xs font-medium text-[#193A22]"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#6F963C]" />
                    <span>{submitSuccess}</span>
                  </div>
                )}

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-800"
                  >
                    {submitError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#254C2B] px-6 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#193A22] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending Message...
                    </>
                  ) : (
                    <>
                      Send Message
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Contact Information / Support Highlights Section */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="mb-9 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2E5] px-3.5 py-1 text-xs font-semibold text-[#254C2B]">
            <Sparkles className="h-3.5 w-3.5 text-[#6F963C]" />
            Dedicated Customer Care
          </span>
          <h2 className="font-serif-store mt-3 text-3xl text-[#193A22] sm:text-4xl">
            Here to Make Your Experience Better
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {EXPERIENCE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                type="button"
                onClick={() => handleQuickTopic(card.subject)}
                className="group flex h-full flex-col rounded-2xl border border-[#E7E6DA] bg-white p-6 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6F963C]/40 hover:shadow-md"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2E5] text-[#254C2B] transition-colors group-hover:bg-[#254C2B] group-hover:text-white">
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#193A22]">{card.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#6C7167]">{card.description}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Location Section */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-[#E7E6DA] bg-[#EEF2E5] p-8 sm:p-10">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div className="space-y-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#254C2B]">
                <MapPin className="h-3.5 w-3.5 text-[#6F963C]" />
                Our Home
              </span>
              <h2 className="font-serif-store text-3xl text-[#193A22] sm:text-4xl">
                Find Us in Udupi
              </h2>
              <p className="text-base font-medium text-[#292D27]">{locationText}</p>
            </div>

            <div className="flex items-center gap-4">
              <img
                src="/hero-fruits/orange-slice.png"
                alt=""
                aria-hidden="true"
                className="h-16 w-16 object-contain opacity-90 drop-shadow-sm sm:h-20 sm:w-20"
              />
              <img
                src="/hero-fruits/leaves.png"
                alt=""
                aria-hidden="true"
                className="h-14 w-14 -rotate-12 object-contain opacity-90 sm:h-16 sm:w-16"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4. FAQ Section */}
      <section className="mx-auto max-w-4xl px-4 pt-16 sm:px-6">
        <div className="mb-8 text-center">
          <span className="inline-block rounded-full bg-[#EEF2E5] px-3.5 py-1 text-xs font-semibold text-[#254C2B]">
            Quick Answers
          </span>
          <h2 className="font-serif-store mt-3 text-3xl text-[#193A22] sm:text-4xl">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
          {faqs.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-2xl border border-[#E7E6DA] bg-white shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#FAF8F1]"
                >
                  <span className="text-sm font-semibold text-[#193A22] sm:text-base">{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#254C2B] transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-[#E7E6DA] px-5 py-4 text-sm leading-relaxed text-[#6C7167]">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
