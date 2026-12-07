-- ============================================================================
-- FRESHORA Migration 003: Razorpay Payments, Webhooks, Refunds, GST & Invoices
-- Review before applying in Supabase SQL Editor.
-- ============================================================================

-- 1. Ensure payment_status enum includes 'cancelled'
ALTER TYPE public.payment_status ADD VALUE IF NOT EXISTS 'cancelled';

-- 2. Per-product configurable HSN & GST classification (optional overrides)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS hsn_code TEXT,
  ADD COLUMN IF NOT EXISTS gst_rate_percent NUMERIC(5, 2)
    CHECK (gst_rate_percent IS NULL OR (gst_rate_percent >= 0 AND gst_rate_percent <= 100)),
  ADD COLUMN IF NOT EXISTS is_tax_inclusive BOOLEAN;

-- 3. Business settings: seller registered state, GSTIN, contact & shipping tax flag
ALTER TABLE public.business_settings
  ADD COLUMN IF NOT EXISTS is_gst_registered BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS gstin TEXT,
  ADD COLUMN IF NOT EXISTS registered_state TEXT,
  ADD COLUMN IF NOT EXISTS support_email TEXT,
  ADD COLUMN IF NOT EXISTS support_phone TEXT,
  ADD COLUMN IF NOT EXISTS shipping_is_taxable BOOLEAN NOT NULL DEFAULT FALSE;

-- 4. Razorpay Webhook Events (idempotency & audit log)
CREATE TABLE IF NOT EXISTS public.razorpay_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  razorpay_refund_id TEXT,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'processed', 'ignored', 'failed')),
  error_message TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rzp_webhook_order_id ON public.razorpay_webhook_events (razorpay_order_id);
CREATE INDEX IF NOT EXISTS idx_rzp_webhook_payment_id ON public.razorpay_webhook_events (razorpay_payment_id);
CREATE INDEX IF NOT EXISTS idx_rzp_webhook_created_at ON public.razorpay_webhook_events (created_at DESC);

-- 5. Refund Records (full & partial refunds)
CREATE TABLE IF NOT EXISTS public.refund_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  payment_record_id UUID REFERENCES public.payment_records(id) ON DELETE SET NULL,
  razorpay_payment_id TEXT,
  razorpay_refund_id TEXT UNIQUE,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed')),
  reason TEXT,
  initiated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refund_records_order_id ON public.refund_records (order_id);
CREATE INDEX IF NOT EXISTS idx_refund_records_created_at ON public.refund_records (created_at DESC);

-- 6. Invoices (immutable historical snapshots)
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  invoice_number TEXT NOT NULL UNIQUE,
  invoice_type TEXT NOT NULL DEFAULT 'bill_of_supply' CHECK (invoice_type IN ('tax_invoice', 'bill_of_supply')),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  seller_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  customer_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  delivery_address_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  items_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  tax_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  delivery_charge NUMERIC(12, 2) NOT NULL DEFAULT 0,
  taxable_value NUMERIC(12, 2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  cgst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  sgst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  igst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  grand_total NUMERIC(12, 2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'INR',
  payment_method TEXT,
  payment_status public.payment_status NOT NULL DEFAULT 'paid',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_customer_id ON public.invoices (customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_issued_at ON public.invoices (issued_at DESC);

-- 7. Enable RLS on new tables
ALTER TABLE public.razorpay_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refund_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

-- Customer read-own policy for invoices
DROP POLICY IF EXISTS "Customers can view own invoices" ON public.invoices;
CREATE POLICY "Customers can view own invoices"
  ON public.invoices
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = invoices.customer_id AND c.auth_user_id = auth.uid()
    )
  );

-- Customer read-own policy for refund_records
DROP POLICY IF EXISTS "Customers can view own refunds" ON public.refund_records;
CREATE POLICY "Customers can view own refunds"
  ON public.refund_records
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customers c ON c.id = o.customer_id
      WHERE o.id = refund_records.order_id AND c.auth_user_id = auth.uid()
    )
  );

-- Grants for backend service_role
GRANT ALL ON public.razorpay_webhook_events TO service_role;
GRANT ALL ON public.refund_records TO service_role;
GRANT ALL ON public.invoices TO service_role;
GRANT SELECT ON public.invoices TO authenticated;
GRANT SELECT ON public.refund_records TO authenticated;
