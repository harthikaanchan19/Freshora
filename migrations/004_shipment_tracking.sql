-- ============================================================================
-- FRESHORA Migration 004: Admin Shipment Tracking & Live Customer Timeline
-- Review and run in Supabase SQL Editor.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  courier_name TEXT,
  tracking_number TEXT,
  tracking_url TEXT,
  shipping_date TIMESTAMPTZ,
  estimated_delivery_date TIMESTAMPTZ,
  current_status TEXT NOT NULL DEFAULT 'Order Confirmed' CHECK (
    current_status IN (
      'Order Confirmed',
      'Processing',
      'Packed',
      'Shipped',
      'In Transit',
      'Out for Delivery',
      'Delivered',
      'Delivery Failed',
      'Returned'
    )
  ),
  admin_remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shipments_order_id ON public.shipments (order_id);
CREATE INDEX IF NOT EXISTS idx_shipments_status ON public.shipments (current_status);
CREATE INDEX IF NOT EXISTS idx_shipments_tracking_number ON public.shipments (tracking_number);

CREATE TABLE IF NOT EXISTS public.shipment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (
    status IN (
      'Order Confirmed',
      'Processing',
      'Packed',
      'Shipped',
      'In Transit',
      'Out for Delivery',
      'Delivered',
      'Delivery Failed',
      'Returned'
    )
  ),
  description TEXT,
  event_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shipment_events_shipment_ts
  ON public.shipment_events (shipment_id, event_timestamp ASC);

-- Enable Row Level Security
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipment_events ENABLE ROW LEVEL SECURITY;

-- Customers can only read shipments for their own orders
DROP POLICY IF EXISTS "Customers can view own shipments" ON public.shipments;
CREATE POLICY "Customers can view own shipments"
  ON public.shipments
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders o
      JOIN public.customers c ON c.id = o.customer_id
      WHERE o.id = shipments.order_id
        AND c.auth_user_id = auth.uid()
    )
  );

-- Customers can only read shipment events for their own orders
DROP POLICY IF EXISTS "Customers can view own shipment events" ON public.shipment_events;
CREATE POLICY "Customers can view own shipment events"
  ON public.shipment_events
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.shipments s
      JOIN public.orders o ON o.id = s.order_id
      JOIN public.customers c ON c.id = o.customer_id
      WHERE s.id = shipment_events.shipment_id
        AND c.auth_user_id = auth.uid()
    )
  );

-- Grants: backend service_role has full access; authenticated customers have read-only (RLS-enforced)
GRANT ALL ON public.shipments TO service_role;
GRANT ALL ON public.shipment_events TO service_role;
GRANT SELECT ON public.shipments TO authenticated;
GRANT SELECT ON public.shipment_events TO authenticated;
