import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  CupSoda,
  HelpCircle,
  Loader2,
  MessageSquareHeart,
  PackageCheck,
  Pencil,
  Send,
  Users,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import {
  normalizeIndianPhone,
  validateEmail,
  validateFullName,
  validateIndianPhone,
} from '../../lib/validation';

const TOTAL_STEPS = 5;

const ENQUIRY_TYPES = [
  {
    id: 'product',
    label: 'Juice and product enquiry',
    hint: 'Flavours, ingredients, shelf life, or availability',
    subject: 'Product Enquiry',
    icon: CupSoda,
  },
  {
    id: 'bulk',
    label: 'Bulk or party orders',
    hint: 'Events, celebrations, offices, or custom quantities',
    subject: 'Bulk or Party Orders',
    icon: Users,
  },
  {
    id: 'support',
    label: 'Order and delivery support',
    hint: 'Order status, delivery timing, or an existing order',
    subject: 'Order Support',
    icon: PackageCheck,
  },
  {
    id: 'feedback',
    label: 'Feedback or suggestions',
    hint: 'Tell us what you loved or how we can improve',
    subject: 'Feedback',
    icon: MessageSquareHeart,
  },
  {
    id: 'other',
    label: 'Something else',
    hint: 'Partnerships, general questions, or anything else',
    subject: 'Other',
    icon: HelpCircle,
  },
];

const BULK_QUANTITY_PRESETS = ['10–25 bottles', '25–50 bottles', '50–100 bottles', '100+ bottles'];
const PRODUCT_VARIETY_PRESETS = [
  'Fruit Juices',
  'Green Detox & Wellness',
  'Seasonal Juices',
  'Smoothies & Blends',
  'Combo Packs',
];
const FEEDBACK_AREAS = ['Taste & Freshness', 'Bottling & Packaging', 'Delivery Experience', 'Website & Ordering'];
const CALLBACK_PREFERENCES = ['Email only', 'Morning (9 AM – 12 PM)', 'Afternoon (12 PM – 5 PM)', 'Evening (5 PM – 8 PM)'];

const INITIAL_DATA = {
  enquiryType: '',
  // Step 2
  productInterest: '',
  bulkQuantity: '',
  orderNumber: '',
  noOrderNumber: false,
  feedbackExperience: '',
  otherTopic: '',
  // Step 3
  productVariety: '',
  productNotes: '',
  bulkDate: '',
  bulkRequirements: '',
  supportIssue: '',
  feedbackArea: '',
  feedbackSuggestion: '',
  otherContext: '',
  // Step 4
  fullName: '',
  email: '',
  phone: '',
};

export default function ContactWizard({ preselectedSubject = '' }) {
  const { customer } = useCustomerAuth();
  const [step, setStep] = useState(1);
  const [data, setData] = useState(INITIAL_DATA);
  const [contactTouched, setContactTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedRecord, setSubmittedRecord] = useState(null);
  const isAdvancingRef = useRef(false);
  const transitionTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!customer) return;
    setData((prev) => ({
      ...prev,
      fullName: prev.fullName || customer.full_name || '',
      email: prev.email || customer.email || '',
      phone: prev.phone || customer.phone || '',
    }));
  }, [customer]);

  useEffect(() => {
    if (!preselectedSubject) return;
    const match = ENQUIRY_TYPES.find((t) => t.subject === preselectedSubject);
    if (match) {
      setData((prev) => ({ ...prev, enquiryType: match.id }));
      setSubmittedRecord(null);
      setSubmitError('');
      setStep(2);
    }
  }, [preselectedSubject]);

  const selectedType = useMemo(
    () => ENQUIRY_TYPES.find((t) => t.id === data.enquiryType) || null,
    [data.enquiryType]
  );

  const contactErrors = useMemo(
    () => ({
      fullName: validateFullName(data.fullName),
      email: validateEmail(data.email),
      phone: validateIndianPhone(data.phone, { required: true }),
    }),
    [data.fullName, data.email, data.phone]
  );

  const isStepValid = useMemo(() => {
    if (step === 1) return Boolean(selectedType);
    if (step === 2) {
      switch (data.enquiryType) {
        case 'product':
          return data.productInterest.trim().length >= 2;
        case 'bulk':
          return data.bulkQuantity.trim().length >= 1;
        case 'support':
          return data.noOrderNumber || data.orderNumber.trim().length >= 3;
        case 'feedback':
          return data.feedbackExperience.trim().length >= 10;
        case 'other':
          return data.otherTopic.trim().length >= 10;
        default:
          return false;
      }
    }
    if (step === 3) {
      switch (data.enquiryType) {
        case 'product':
          return Boolean(data.productVariety.trim() || data.productNotes.trim().length >= 5);
        case 'bulk':
          return Boolean(data.bulkDate) && data.bulkRequirements.trim().length >= 5;
        case 'support':
          return data.supportIssue.trim().length >= 10;
        case 'feedback':
          return Boolean(data.feedbackArea || data.feedbackSuggestion.trim().length >= 5);
        case 'other':
          return Boolean(data.otherContext.trim());
        default:
          return false;
      }
    }
    if (step === 4) {
      return !contactErrors.fullName && !contactErrors.email && !contactErrors.phone;
    }
    return true;
  }, [step, selectedType, data, contactErrors]);

  function updateField(field, value) {
    setData((prev) => ({ ...prev, [field]: value }));
    if (submitError) setSubmitError('');
  }

  function selectAndAdvance(field, value, nextStep) {
    if (isAdvancingRef.current) return;
    isAdvancingRef.current = true;
    updateField(field, value);
    if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = setTimeout(() => {
      setStep(nextStep);
      isAdvancingRef.current = false;
      transitionTimerRef.current = null;
    }, 220);
  }

  function handleNext() {
    if (!isStepValid || step >= TOTAL_STEPS || isAdvancingRef.current) return;
    setStep((s) => Math.min(TOTAL_STEPS, s + 1));
  }

  function handleBack() {
    if (step <= 1) return;
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    isAdvancingRef.current = false;
    setSubmitError('');
    setStep((s) => Math.max(1, s - 1));
  }

  function buildSummaryItems() {
    const items = [
      { label: 'Enquiry Type', value: selectedType?.label || '-', editStep: 1 },
    ];
    if (data.enquiryType === 'product') {
      items.push({ label: 'Juice / Product', value: data.productInterest.trim(), editStep: 2 });
      items.push({
        label: 'Variety & Notes',
        value: [data.productVariety, data.productNotes.trim()].filter(Boolean).join(' — '),
        editStep: 3,
      });
    } else if (data.enquiryType === 'bulk') {
      items.push({ label: 'Bottles Needed', value: data.bulkQuantity.trim(), editStep: 2 });
      items.push({
        label: 'Date & Requirements',
        value: `${data.bulkDate} — ${data.bulkRequirements.trim()}`,
        editStep: 3,
      });
    } else if (data.enquiryType === 'support') {
      items.push({
        label: 'Order Number',
        value: data.noOrderNumber ? 'Not provided' : data.orderNumber.trim(),
        editStep: 2,
      });
      items.push({ label: 'Issue Details', value: data.supportIssue.trim(), editStep: 3 });
    } else if (data.enquiryType === 'feedback') {
      items.push({ label: 'Your Experience', value: data.feedbackExperience.trim(), editStep: 2 });
      items.push({
        label: 'Focus & Suggestions',
        value: [data.feedbackArea, data.feedbackSuggestion.trim()].filter(Boolean).join(' — '),
        editStep: 3,
      });
    } else if (data.enquiryType === 'other') {
      items.push({ label: 'Topic', value: data.otherTopic.trim(), editStep: 2 });
      items.push({ label: 'Additional Info', value: data.otherContext.trim(), editStep: 3 });
    }
    items.push({
      label: 'Contact Details',
      value: `${data.fullName.trim()} • ${data.email.trim()} • ${normalizeIndianPhone(data.phone)}`,
      editStep: 4,
    });
    return items;
  }

  function buildBackendMessage() {
    const lines = [`Enquiry Type: ${selectedType?.label || 'General'}`];
    if (data.enquiryType === 'product') {
      lines.push(`Product / Juice Interest: ${data.productInterest.trim()}`);
      if (data.productVariety) lines.push(`Preferred Variety: ${data.productVariety}`);
      if (data.productNotes.trim()) lines.push(`Notes: ${data.productNotes.trim()}`);
    } else if (data.enquiryType === 'bulk') {
      lines.push(`Quantity Needed: ${data.bulkQuantity.trim()}`);
      lines.push(`Preferred Date: ${data.bulkDate}`);
      lines.push(`Special Requirements: ${data.bulkRequirements.trim()}`);
    } else if (data.enquiryType === 'support') {
      lines.push(`Order Number: ${data.noOrderNumber ? 'Not provided' : data.orderNumber.trim()}`);
      lines.push(`Issue Details: ${data.supportIssue.trim()}`);
    } else if (data.enquiryType === 'feedback') {
      lines.push(`Experience: ${data.feedbackExperience.trim()}`);
      if (data.feedbackArea) lines.push(`Area: ${data.feedbackArea}`);
      if (data.feedbackSuggestion.trim()) lines.push(`Suggestions: ${data.feedbackSuggestion.trim()}`);
    } else {
      lines.push(`Topic: ${data.otherTopic.trim()}`);
      if (data.otherContext.trim()) lines.push(`Additional Details: ${data.otherContext.trim()}`);
    }
    return lines.join('\n').slice(0, 2000);
  }

  async function handleSubmit() {
    if (submitting || !selectedType) return;
    if (contactErrors.fullName || contactErrors.email || contactErrors.phone) {
      setStep(4);
      setContactTouched({ fullName: true, email: true, phone: true });
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await api.post('/store/contact', {
        full_name: data.fullName.trim(),
        email: data.email.trim(),
        phone: normalizeIndianPhone(data.phone),
        subject: selectedType.subject,
        message: buildBackendMessage(),
      });
      setSubmittedRecord({
        id: res?.id,
        createdAt: res?.created_at,
        name: data.fullName.trim(),
        email: data.email.trim(),
        topic: selectedType.label,
      });
    } catch (err) {
      setSubmitError(err?.message || 'Unable to send your enquiry right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setData({
      ...INITIAL_DATA,
      fullName: customer?.full_name || '',
      email: customer?.email || '',
      phone: customer?.phone || '',
    });
    setContactTouched({});
    setSubmitError('');
    setSubmittedRecord(null);
    setStep(1);
  }

  const progressPercent = Math.round((step / TOTAL_STEPS) * 100);
  const todayStr = new Date().toISOString().split('T')[0];

  if (submittedRecord) {
    return (
      <div className="mx-auto w-full max-w-2xl rounded-3xl border border-[#E7E6DA] bg-white p-6 shadow-xs sm:p-10">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EEF2E5] text-[#254C2B]">
            <CheckCircle2 className="h-7 w-7 text-[#6F963C]" />
          </div>
          <p className="mt-4 text-[11px] font-semibold tracking-widest text-[#6F963C] uppercase">
            Enquiry Received
          </p>
          <h2 className="mt-2 font-serif-store text-3xl text-[#193A22] sm:text-4xl">
            Thank you, {submittedRecord.name}.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#6C7167]">
            Your <span className="font-medium text-[#193A22]">{submittedRecord.topic.toLowerCase()}</span> has
            been saved. Our FRESHORA team will reply to{' '}
            <span className="font-medium text-[#193A22]">{submittedRecord.email}</span> shortly.
          </p>
          {submittedRecord.id && (
            <p className="mt-4 inline-block rounded-full border border-[#E7E6DA] bg-[#FAF8F1] px-4 py-1 text-xs text-[#6C7167]">
              Reference ID: <span className="font-mono text-[#193A22]">{submittedRecord.id.slice(0, 8)}</span>
            </p>
          )}
          <div className="mt-7">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-[#254C2B] px-6 text-xs font-semibold text-[#254C2B] transition-colors hover:bg-[#EEF2E5]"
            >
              Send Another Enquiry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl rounded-3xl border border-[#E7E6DA] bg-white p-6 shadow-xs sm:p-10">
      {/* Header Label + Progress Indicator */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6F963C]/30 bg-[#EEF2E5] px-3 py-1 text-[11px] font-semibold tracking-wider text-[#254C2B] uppercase">
            FRESHORA Contact
          </span>
          <span className="text-xs font-semibold text-[#6C7167]">
            Step {step} of {TOTAL_STEPS}
          </span>
        </div>

        {/* Animated Progress Bar */}
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF2E5]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#254C2B] via-[#6F963C] to-[#F39A35] transition-all duration-500 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Completed Steps Dots */}
        <div className="flex items-center justify-between gap-2">
          {[1, 2, 3, 4, 5].map((num) => {
            const isCompleted = num < step;
            const isCurrent = num === step;
            return (
              <div key={num} className="flex flex-1 items-center gap-1.5">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition-colors ${
                    isCompleted
                      ? 'bg-[#6F963C] text-white'
                      : isCurrent
                        ? 'bg-[#254C2B] text-white'
                        : 'bg-[#FAF8F1] text-[#6C7167] ring-1 ring-[#E7E6DA]'
                  }`}
                >
                  {isCompleted ? <Check className="h-3.5 w-3.5" /> : num}
                </span>
                {num < 5 && (
                  <span
                    className={`h-0.5 flex-1 rounded-full transition-colors duration-300 ${
                      isCompleted ? 'bg-[#6F963C]/60' : 'bg-[#E7E6DA]'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      <style>{`@keyframes fadeSlideIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }`}</style>
      <div key={step} style={{ animation: 'fadeSlideIn 220ms ease-out' }} className="mt-8">
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-serif-store text-2xl leading-snug text-[#193A22] sm:text-3xl">
                What do you need help with today?
              </h2>
              <p className="mt-1.5 text-sm text-[#6C7167]">
                Choose the option that best matches your enquiry.
              </p>
            </div>

            <div className="grid gap-3">
              {ENQUIRY_TYPES.map((option) => {
                const Icon = option.icon;
                const active = data.enquiryType === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => selectAndAdvance('enquiryType', option.id, 2)}
                    className={`group flex w-full items-center gap-3.5 rounded-2xl border p-4 text-left transition-all duration-200 active:scale-[0.99] ${
                      active
                        ? 'scale-[1.01] border-[#254C2B] bg-[#EEF2E5]/75 ring-1 ring-[#254C2B]'
                        : 'border-[#E7E6DA] bg-[#FAF8F1]/60 hover:border-[#6F963C]/60 hover:bg-[#FAF8F1]'
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        active
                          ? 'bg-[#254C2B] text-white'
                          : 'bg-white text-[#254C2B] ring-1 ring-[#E7E6DA] group-hover:text-[#F39A35]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-[#193A22]">{option.label}</p>
                      <p className="mt-0.5 text-xs text-[#6C7167]">{option.hint}</p>
                    </div>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        active ? 'border-[#254C2B] bg-[#254C2B] text-white' : 'border-[#D5D3C4] bg-white'
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            {data.enquiryType === 'product' && (
              <>
                <div>
                  <h2 className="font-serif-store text-2xl leading-snug text-[#193A22] sm:text-3xl">
                    Which juice or product are you interested in?
                  </h2>
                  <p className="mt-1.5 text-sm text-[#6C7167]">
                    Tell us the drink name or flavour you&apos;d like to know more about.
                  </p>
                </div>
                <input
                  type="text"
                  value={data.productInterest}
                  onChange={(e) => updateField('productInterest', e.target.value)}
                  placeholder="e.g., Mango Splash, Berry Blast, or Seasonal Juice"
                  className="h-12 w-full rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] px-4 text-sm text-[#193A22] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                />
              </>
            )}

            {data.enquiryType === 'bulk' && (
              <>
                <div>
                  <h2 className="font-serif-store text-2xl leading-snug text-[#193A22] sm:text-3xl">
                    How many bottles do you need?
                  </h2>
                  <p className="mt-1.5 text-sm text-[#6C7167]">
                    Pick an estimate or enter your exact bottle count.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {BULK_QUANTITY_PRESETS.map((preset) => {
                    const active = data.bulkQuantity === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => selectAndAdvance('bulkQuantity', preset, 3)}
                        className={`min-h-[46px] rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition-all duration-200 active:scale-[0.98] ${
                          active
                            ? 'scale-[1.01] border-[#254C2B] bg-[#EEF2E5] text-[#193A22] ring-1 ring-[#254C2B]'
                            : 'border-[#E7E6DA] bg-[#FAF8F1] text-[#292D27] hover:border-[#6F963C]/60'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={data.bulkQuantity}
                  onChange={(e) => updateField('bulkQuantity', e.target.value)}
                  placeholder="Or type exact quantity (e.g., 40 bottles)"
                  className="h-12 w-full rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] px-4 text-sm text-[#193A22] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                />
              </>
            )}

            {data.enquiryType === 'support' && (
              <>
                <div>
                  <h2 className="font-serif-store text-2xl leading-snug text-[#193A22] sm:text-3xl">
                    What is your order number?
                  </h2>
                  <p className="mt-1.5 text-sm text-[#6C7167]">
                    You can find this in your My Orders page or confirmation summary.
                  </p>
                </div>
                <input
                  type="text"
                  disabled={data.noOrderNumber}
                  value={data.orderNumber}
                  onChange={(e) => updateField('orderNumber', e.target.value)}
                  placeholder="e.g., FRS-1024"
                  className="h-12 w-full rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] px-4 text-sm text-[#193A22] focus:border-[#254C2B] focus:bg-white focus:outline-none disabled:opacity-50"
                />
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#6C7167]">
                  <input
                    type="checkbox"
                    checked={data.noOrderNumber}
                    onChange={(e) => updateField('noOrderNumber', e.target.checked)}
                    className="h-4 w-4 rounded border-[#D5D3C4] text-[#254C2B] focus:ring-[#254C2B]"
                  />
                  I don&apos;t have my order number right now
                </label>
              </>
            )}

            {data.enquiryType === 'feedback' && (
              <>
                <div>
                  <h2 className="font-serif-store text-2xl leading-snug text-[#193A22] sm:text-3xl">
                    Tell us about your experience.
                  </h2>
                  <p className="mt-1.5 text-sm text-[#6C7167]">
                    Share what stood out to you about our juices or service (at least 10 characters).
                  </p>
                </div>
                <textarea
                  rows={4}
                  value={data.feedbackExperience}
                  onChange={(e) => updateField('feedbackExperience', e.target.value)}
                  placeholder="Write your feedback here..."
                  className="w-full rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] p-4 text-sm text-[#193A22] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                />
              </>
            )}

            {data.enquiryType === 'other' && (
              <>
                <div>
                  <h2 className="font-serif-store text-2xl leading-snug text-[#193A22] sm:text-3xl">
                    What would you like help with?
                  </h2>
                  <p className="mt-1.5 text-sm text-[#6C7167]">
                    Briefly describe your question (at least 10 characters).
                  </p>
                </div>
                <textarea
                  rows={4}
                  value={data.otherTopic}
                  onChange={(e) => updateField('otherTopic', e.target.value)}
                  placeholder="Tell us how we can assist you..."
                  className="w-full rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] p-4 text-sm text-[#193A22] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                />
              </>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            {data.enquiryType === 'product' && (
              <>
                <div>
                  <h2 className="font-serif-store text-2xl leading-snug text-[#193A22] sm:text-3xl">
                    Which variety or details matter most?
                  </h2>
                  <p className="mt-1.5 text-sm text-[#6C7167]">
                    Select a category or add any ingredient/dietary questions.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRODUCT_VARIETY_PRESETS.map((variety) => {
                    const active = data.productVariety === variety;
                    return (
                      <button
                        key={variety}
                        type="button"
                        onClick={() => selectAndAdvance('productVariety', variety, 4)}
                        className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition-all duration-200 active:scale-[0.98] ${
                          active
                            ? 'scale-[1.02] border-[#254C2B] bg-[#254C2B] text-white'
                            : 'border-[#E7E6DA] bg-[#FAF8F1] text-[#292D27] hover:border-[#6F963C]'
                        }`}
                      >
                        {variety}
                      </button>
                    );
                  })}
                </div>
                <textarea
                  rows={3}
                  value={data.productNotes}
                  onChange={(e) => updateField('productNotes', e.target.value)}
                  placeholder="Any questions on sweetness, bottle size, or ingredients? (optional if variety selected)"
                  className="w-full rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] p-4 text-sm text-[#193A22] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                />
              </>
            )}

            {data.enquiryType === 'bulk' && (
              <>
                <div>
                  <h2 className="font-serif-store text-2xl leading-snug text-[#193A22] sm:text-3xl">
                    When do you need them, and any special requests?
                  </h2>
                  <p className="mt-1.5 text-sm text-[#6C7167]">
                    Help us plan fresh small-batch preparation for your date.
                  </p>
                </div>
                <div>
                  <label htmlFor="bulk-date" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#193A22]">
                    <Calendar className="h-3.5 w-3.5 text-[#F39A35]" />
                    Preferred Delivery / Event Date *
                  </label>
                  <input
                    id="bulk-date"
                    type="date"
                    min={todayStr}
                    value={data.bulkDate}
                    onChange={(e) => updateField('bulkDate', e.target.value)}
                    className="h-12 w-full rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] px-4 text-sm text-[#193A22] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="bulk-req" className="mb-1.5 block text-xs font-semibold text-[#193A22]">
                    Special Requirements *
                  </label>
                  <textarea
                    id="bulk-req"
                    rows={3}
                    value={data.bulkRequirements}
                    onChange={(e) => updateField('bulkRequirements', e.target.value)}
                    placeholder="Preferred flavours, delivery location, or custom notes..."
                    className="w-full rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] p-4 text-sm text-[#193A22] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                  />
                </div>
              </>
            )}

            {data.enquiryType === 'support' && (
              <>
                <div>
                  <h2 className="font-serif-store text-2xl leading-snug text-[#193A22] sm:text-3xl">
                    What issue can we resolve for you?
                  </h2>
                  <p className="mt-1.5 text-sm text-[#6C7167]">
                    Share the delivery or order details so our support team can look into it right away.
                  </p>
                </div>
                <textarea
                  rows={4}
                  value={data.supportIssue}
                  onChange={(e) => updateField('supportIssue', e.target.value)}
                  placeholder="Describe the issue or delivery question (at least 10 characters)..."
                  className="w-full rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] p-4 text-sm text-[#193A22] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                />
              </>
            )}

            {data.enquiryType === 'feedback' && (
              <>
                <div>
                  <h2 className="font-serif-store text-2xl leading-snug text-[#193A22] sm:text-3xl">
                    Which part of FRESHORA is your feedback about?
                  </h2>
                  <p className="mt-1.5 text-sm text-[#6C7167]">
                    Choose an area and add any suggestions for our team.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {FEEDBACK_AREAS.map((area) => {
                    const active = data.feedbackArea === area;
                    return (
                      <button
                        key={area}
                        type="button"
                        onClick={() => selectAndAdvance('feedbackArea', area, 4)}
                        className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition-all duration-200 active:scale-[0.98] ${
                          active
                            ? 'scale-[1.02] border-[#254C2B] bg-[#254C2B] text-white'
                            : 'border-[#E7E6DA] bg-[#FAF8F1] text-[#292D27] hover:border-[#6F963C]'
                        }`}
                      >
                        {area}
                      </button>
                    );
                  })}
                </div>
                <textarea
                  rows={3}
                  value={data.feedbackSuggestion}
                  onChange={(e) => updateField('feedbackSuggestion', e.target.value)}
                  placeholder="Any additional suggestions? (optional)"
                  className="w-full rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] p-4 text-sm text-[#193A22] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                />
              </>
            )}

            {data.enquiryType === 'other' && (
              <>
                <div>
                  <h2 className="font-serif-store text-2xl leading-snug text-[#193A22] sm:text-3xl">
                    How would you prefer we get back to you?
                  </h2>
                  <p className="mt-1.5 text-sm text-[#6C7167]">
                    Select a preferred response option or add extra context.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {CALLBACK_PREFERENCES.map((pref) => {
                    const active = data.otherContext === pref;
                    return (
                      <button
                        key={pref}
                        type="button"
                        onClick={() => selectAndAdvance('otherContext', pref, 4)}
                        className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition-all duration-200 active:scale-[0.98] ${
                          active
                            ? 'scale-[1.02] border-[#254C2B] bg-[#254C2B] text-white'
                            : 'border-[#E7E6DA] bg-[#FAF8F1] text-[#292D27] hover:border-[#6F963C]'
                        }`}
                      >
                        {pref}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={data.otherContext}
                  onChange={(e) => updateField('otherContext', e.target.value)}
                  placeholder="Or add a quick note..."
                  className="h-12 w-full rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] px-4 text-sm text-[#193A22] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                />
              </>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-serif-store text-2xl leading-snug text-[#193A22] sm:text-3xl">
                Where can we reach you?
              </h2>
              <p className="mt-1.5 text-sm text-[#6C7167]">
                Enter your contact details so our team can respond promptly.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="wizard-name" className="mb-1.5 block text-xs font-semibold text-[#193A22]">
                  Full Name *
                </label>
                <input
                  id="wizard-name"
                  type="text"
                  value={data.fullName}
                  onChange={(e) => {
                    updateField('fullName', e.target.value);
                    setContactTouched((t) => ({ ...t, fullName: true }));
                  }}
                  placeholder="e.g., Aarav Sharma"
                  className="h-12 w-full rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] px-4 text-sm text-[#193A22] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                />
                {contactTouched.fullName && contactErrors.fullName && (
                  <p className="mt-1 text-xs font-medium text-red-700">{contactErrors.fullName}</p>
                )}
              </div>

              <div>
                <label htmlFor="wizard-email" className="mb-1.5 block text-xs font-semibold text-[#193A22]">
                  Email Address *
                </label>
                <input
                  id="wizard-email"
                  type="email"
                  value={data.email}
                  onChange={(e) => {
                    updateField('email', e.target.value);
                    setContactTouched((t) => ({ ...t, email: true }));
                  }}
                  placeholder="you@example.com"
                  className="h-12 w-full rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] px-4 text-sm text-[#193A22] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                />
                {contactTouched.email && contactErrors.email && (
                  <p className="mt-1 text-xs font-medium text-red-700">{contactErrors.email}</p>
                )}
              </div>

              <div>
                <label htmlFor="wizard-phone" className="mb-1.5 block text-xs font-semibold text-[#193A22]">
                  Mobile Number (10-digit Indian) *
                </label>
                <input
                  id="wizard-phone"
                  type="tel"
                  value={data.phone}
                  onChange={(e) => {
                    updateField('phone', e.target.value);
                    setContactTouched((t) => ({ ...t, phone: true }));
                  }}
                  placeholder="9876543210"
                  className="h-12 w-full rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1] px-4 text-sm text-[#193A22] focus:border-[#254C2B] focus:bg-white focus:outline-none"
                />
                {contactTouched.phone && contactErrors.phone && (
                  <p className="mt-1 text-xs font-medium text-red-700">{contactErrors.phone}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-serif-store text-2xl leading-snug text-[#193A22] sm:text-3xl">
                Review your enquiry
              </h2>
              <p className="mt-1.5 text-sm text-[#6C7167]">
                Check your details below. You can edit any step before sending.
              </p>
            </div>

            <div className="divide-y divide-[#E7E6DA] rounded-2xl border border-[#E7E6DA] bg-[#FAF8F1]/65">
              {buildSummaryItems().map((item) => (
                <div key={item.label} className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold tracking-wide text-[#6C7167] uppercase">
                      {item.label}
                    </p>
                    <p className="mt-1 break-words text-sm font-medium text-[#193A22]">
                      {item.value || '-'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(item.editStep)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E7E6DA] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#254C2B] transition-colors hover:bg-[#EEF2E5]"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                </div>
              ))}
            </div>

            {submitError && (
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-800"
              >
                {submitError}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navigation Buttons */}
      <div className="mt-8 flex flex-col-reverse gap-3 border-t border-[#E7E6DA] pt-5 sm:flex-row sm:items-center sm:justify-between">
        {step > 1 ? (
          <button
            type="button"
            onClick={handleBack}
            disabled={submitting}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#E7E6DA] bg-white px-5 text-xs font-semibold text-[#193A22] transition-colors hover:bg-[#FAF8F1] disabled:opacity-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
        ) : (
          <div />
        )}

        {step > 1 && step < TOTAL_STEPS && (
          <button
            type="button"
            onClick={handleNext}
            disabled={!isStepValid}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#254C2B] px-7 text-xs font-semibold text-white transition-colors hover:bg-[#193A22] disabled:cursor-not-allowed disabled:opacity-45"
          >
            Continue
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
        {step === TOTAL_STEPS && (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#254C2B] px-7 text-xs font-semibold text-white transition-colors hover:bg-[#193A22] disabled:cursor-not-allowed disabled:opacity-65"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending Enquiry...
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                Send Enquiry
              </>
            )}
          </button>
        )}
      </div>

      {/* Reassuring Footer Note */}
      <p className="mt-5 text-center text-xs text-[#6C7167]">
        We&apos;re happy to help you enjoy something fresh.
      </p>
    </div>
  );
}
